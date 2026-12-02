-- Acesso do cliente do site: login por e-mail + codigo (etapa 1 de 3). Autorizacao nominal do dono, 02/12/2026.
--   * O cliente NAO usa Supabase Auth. Tudo passa pelas rotas /api/v1/site/conta/* do Vibe, com service_role.
--   * Tres tabelas novas, RLS ligada e SEM politica: anon e authenticated nao leem nem gravam nada.
--     So a service_role (que ignora RLS) tem GRANT.
--   * Codigo e sessao guardados so como hash (HMAC-SHA256 feito no servidor, 64 hex).
--   * O e-mail nao fica gravado no lado do cliente: a ligacao com clientes e calculada a cada chamada
--     por public.site_cliente_ids_do_email (clientes.email, email_contato, email_financeiro e contatos.e_mail ativos).
--   * Limite por IP e por e-mail reaproveita public.site_frete_consumir (chaves com prefixo login-*), sem alterar nada nela.
--   * Nao toca em nenhuma tabela, politica ou funcao existente.
-- ROLLBACK:
--   DROP FUNCTION public.site_cliente_conferir_codigo(text, text);
--   DROP FUNCTION public.site_cliente_ids_do_email(text);
--   DROP TABLE public.site_cliente_sessoes; DROP TABLE public.site_cliente_codigos; DROP TABLE public.site_cliente_contas;

BEGIN;

SET LOCAL lock_timeout = '5s';

-- Formato aceito de e-mail: minusculo, sem espacos nas pontas, com usuario@dominio.tld, nunca o texto "null".
-- (48 mil clientes tem o texto NULL gravado no campo de e-mail.)

CREATE TABLE public.site_cliente_contas (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email text NOT NULL UNIQUE CHECK (
        length(email) <= 254 AND email = lower(btrim(email)) AND email <> 'null'
        AND email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
    ),
    criada_em timestamptz NOT NULL DEFAULT now(),
    ultimo_acesso_em timestamptz
);

-- Um codigo vivo por e-mail: pedir outro substitui o anterior. Codigo usado ou expirado sai da tabela.
CREATE TABLE public.site_cliente_codigos (
    email text PRIMARY KEY CHECK (
        length(email) <= 254 AND email = lower(btrim(email)) AND email <> 'null'
        AND email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
    ),
    codigo_hash text NOT NULL CHECK (codigo_hash ~ '^[0-9a-f]{64}$'),
    criado_em timestamptz NOT NULL DEFAULT now(),
    expira_em timestamptz NOT NULL,
    tentativas smallint NOT NULL DEFAULT 0 CHECK (tentativas BETWEEN 0 AND 5)
);

CREATE TABLE public.site_cliente_sessoes (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_conta bigint NOT NULL REFERENCES public.site_cliente_contas (id) ON DELETE CASCADE,
    token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
    criada_em timestamptz NOT NULL DEFAULT now(),
    expira_em timestamptz NOT NULL,
    revogada_em timestamptz,
    ultimo_uso_em timestamptz
);
CREATE INDEX site_cliente_sessoes_id_conta_idx ON public.site_cliente_sessoes (id_conta);

ALTER TABLE public.site_cliente_contas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_cliente_codigos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_cliente_sessoes ENABLE ROW LEVEL SECURITY;

-- Os privilegios padrao do schema public dao acesso a authenticated (e a anon, nos objetos do supabase_admin).
REVOKE ALL ON public.site_cliente_contas, public.site_cliente_codigos, public.site_cliente_sessoes FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE public.site_cliente_contas_id_seq, public.site_cliente_sessoes_id_seq FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.site_cliente_contas TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.site_cliente_codigos TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.site_cliente_sessoes TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.site_cliente_contas_id_seq, public.site_cliente_sessoes_id_seq TO service_role;

-- Clientes ligados a um e-mail (comparacao exata, sem curinga). E-mail fora do formato => nenhum.
-- Contato com ativo = false nao liga.
CREATE FUNCTION public.site_cliente_ids_do_email(p_email text)
RETURNS integer[]
LANGUAGE sql STABLE SECURITY INVOKER SET search_path TO '' AS $ids$
    SELECT coalesce(array_agg(DISTINCT x.id_cliente ORDER BY x.id_cliente), '{}'::integer[])
    FROM (
        SELECT c.id_cliente
          FROM public.clientes c
         WHERE lower(btrim(c.email)) = p_email
            OR lower(btrim(c.email_contato)) = p_email
            OR lower(btrim(c.email_financeiro)) = p_email
        UNION
        SELECT c.id_cliente
          FROM public.contatos ct
          JOIN public.clientes c ON c.id_cliente = ct.id_cliente
         WHERE lower(btrim(ct.e_mail)) = p_email
           AND ct.ativo IS DISTINCT FROM false
    ) x
    WHERE x.id_cliente IS NOT NULL
      AND p_email IS NOT NULL
      AND p_email <> 'null'
      AND p_email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$';
$ids$;

-- Confere o codigo com trava de linha (duas tentativas ao mesmo tempo nao passam de 5).
--   ok          => codigo certo; a linha sai da tabela (codigo de uso unico)
--   invalido    => errado; restantes = quantas ainda pode errar
--   bloqueado   => 5 erros; nem o codigo certo passa mais; precisa pedir outro
--   expirado    => passou de expira_em, ou nao ha codigo para o e-mail
CREATE FUNCTION public.site_cliente_conferir_codigo(p_email text, p_codigo_hash text)
RETURNS TABLE (resultado text, restantes integer)
LANGUAGE plpgsql VOLATILE SECURITY INVOKER SET search_path TO '' AS $conferir$
DECLARE
    v public.site_cliente_codigos%ROWTYPE;
BEGIN
    SELECT * INTO v FROM public.site_cliente_codigos WHERE email = p_email FOR UPDATE;
    IF NOT FOUND THEN
        RETURN QUERY SELECT 'expirado'::text, 0; RETURN;
    END IF;
    IF v.expira_em <= now() THEN
        DELETE FROM public.site_cliente_codigos WHERE email = p_email;
        RETURN QUERY SELECT 'expirado'::text, 0; RETURN;
    END IF;
    IF v.tentativas >= 5 THEN
        RETURN QUERY SELECT 'bloqueado'::text, 0; RETURN;
    END IF;
    IF v.codigo_hash = p_codigo_hash THEN
        DELETE FROM public.site_cliente_codigos WHERE email = p_email;
        RETURN QUERY SELECT 'ok'::text, 5 - v.tentativas; RETURN;
    END IF;
    UPDATE public.site_cliente_codigos SET tentativas = tentativas + 1 WHERE email = p_email;
    IF v.tentativas + 1 >= 5 THEN
        RETURN QUERY SELECT 'bloqueado'::text, 0; RETURN;
    END IF;
    RETURN QUERY SELECT 'invalido'::text, 5 - (v.tentativas + 1);
END;
$conferir$;

REVOKE ALL ON FUNCTION public.site_cliente_ids_do_email(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.site_cliente_conferir_codigo(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.site_cliente_ids_do_email(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.site_cliente_conferir_codigo(text, text) TO service_role;

COMMIT;
