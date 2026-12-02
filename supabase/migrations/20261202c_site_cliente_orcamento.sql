-- Area do cliente do site, etapa 2 de 3: criar orcamento. Autorizacao nominal do dono, 02/12/2026
-- (rodizio, ligacao conta x proposta, origem "site" e bucket dos anexos).
--   * A proposta em si entra pelo caminho normal do Vibe (saveProposta, no servidor). Aqui so o que e do site.
--   * Tabelas novas com RLS ligada e SEM politica; sem acesso para anon/authenticated; so service_role.
--   * Bucket privado site-anexos, sem politica em storage.objects: so service_role (links assinados pelas rotas).
--   * Nao toca em nenhuma tabela, politica ou funcao existente (propostas nao ganha coluna nem FK).
-- ROLLBACK:
--   DELETE FROM storage.objects WHERE bucket_id = 'site-anexos'; DELETE FROM storage.buckets WHERE id = 'site-anexos';
--   DROP FUNCTION public.site_cliente_proximo_vendedor();
--   DROP TABLE public.site_cliente_anexos; DROP TABLE public.site_cliente_propostas;
--   DROP TABLE public.site_cliente_rodizio_vez; DROP TABLE public.site_cliente_rodizio;

BEGIN;

SET LOCAL lock_timeout = '5s';

-- Rodizio de vendedores do site (so para cliente novo). A ordem e editavel: posicao + ativo.
CREATE TABLE public.site_cliente_rodizio (
    posicao smallint PRIMARY KEY CHECK (posicao > 0),
    user_id uuid NOT NULL UNIQUE,
    ativo boolean NOT NULL DEFAULT true,
    atualizado_em timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.site_cliente_rodizio (posicao, user_id) VALUES
    (1, 'e35d85ac-fc0f-422d-bb24-98ddf2c4eb3e'),  -- Andre Toniazzo
    (2, '8cc6ce64-01af-4cac-8a31-77c9e16d9fed'),  -- Fabio Almeida
    (3, '61101127-3883-4347-b1c4-45a8b36975d1'),  -- Alexandre Almeida
    (4, '901d011a-d1f0-45ef-9deb-d9e8bea1379e');  -- Emily Boeira

-- De quem foi a ultima vez. Uma linha so.
CREATE TABLE public.site_cliente_rodizio_vez (
    id boolean PRIMARY KEY DEFAULT true CHECK (id),
    ultima_posicao smallint,
    atualizado_em timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.site_cliente_rodizio_vez (id, ultima_posicao) VALUES (true, NULL);

-- Proposta criada pelo site: origem, conta que criou e o que o cliente mandou alem dos itens.
CREATE TABLE public.site_cliente_propostas (
    id_int bigint PRIMARY KEY,
    id_conta bigint NOT NULL REFERENCES public.site_cliente_contas (id),
    id_cliente integer NOT NULL,
    origem text NOT NULL DEFAULT 'site' CHECK (origem = 'site'),
    -- true = o documento ja era de um cliente e o e-mail do login nao esta no cadastro dele.
    email_nao_confirmado boolean NOT NULL DEFAULT false,
    -- true = cliente criado agora, vendedor saiu do rodizio.
    vendedor_do_rodizio boolean NOT NULL DEFAULT false,
    orientacoes_arte text CHECK (orientacoes_arte IS NULL OR length(orientacoes_arte) <= 5000),
    -- Endereco que o cliente digitou quando ele NAO foi gravado no cadastro (cliente de outro login).
    entrega_informada jsonb,
    criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX site_cliente_propostas_id_conta_idx ON public.site_cliente_propostas (id_conta);

CREATE TABLE public.site_cliente_anexos (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_int bigint NOT NULL REFERENCES public.site_cliente_propostas (id_int) ON DELETE CASCADE,
    caminho text NOT NULL UNIQUE CHECK (caminho ~ '^proposta/[0-9]+/[0-9a-f-]{36}\.[a-z0-9]{2,4}$'),
    nome_arquivo text NOT NULL CHECK (length(nome_arquivo) BETWEEN 1 AND 200),
    tipo text NOT NULL,
    tamanho bigint NOT NULL CHECK (tamanho > 0 AND tamanho <= 52428800),
    criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX site_cliente_anexos_id_int_idx ON public.site_cliente_anexos (id_int);

ALTER TABLE public.site_cliente_rodizio ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_cliente_rodizio_vez ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_cliente_propostas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_cliente_anexos ENABLE ROW LEVEL SECURITY;

-- Os privilegios padrao do schema public dao acesso a authenticated: revogados explicitamente.
REVOKE ALL ON public.site_cliente_rodizio, public.site_cliente_rodizio_vez, public.site_cliente_propostas,
    public.site_cliente_anexos FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE public.site_cliente_anexos_id_seq FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.site_cliente_rodizio TO service_role;
GRANT SELECT, UPDATE ON public.site_cliente_rodizio_vez TO service_role;
GRANT SELECT, INSERT ON public.site_cliente_propostas TO service_role;
GRANT SELECT, INSERT ON public.site_cliente_anexos TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.site_cliente_anexos_id_seq TO service_role;

-- Proximo vendedor do rodizio. Atomico: a linha da vez fica travada ate o fim da transacao,
-- entao dois pedidos simultaneos nunca recebem o mesmo vendedor.
CREATE FUNCTION public.site_cliente_proximo_vendedor()
RETURNS uuid
LANGUAGE plpgsql VOLATILE SECURITY INVOKER SET search_path TO '' AS $proximo$
DECLARE
    v_ultima smallint;
    v_posicao smallint;
    v_user uuid;
BEGIN
    SELECT ultima_posicao INTO v_ultima FROM public.site_cliente_rodizio_vez WHERE id FOR UPDATE;

    SELECT r.posicao, r.user_id INTO v_posicao, v_user
      FROM public.site_cliente_rodizio r
     WHERE r.ativo AND r.posicao > coalesce(v_ultima, 0)
     ORDER BY r.posicao LIMIT 1;

    IF v_user IS NULL THEN
        SELECT r.posicao, r.user_id INTO v_posicao, v_user
          FROM public.site_cliente_rodizio r
         WHERE r.ativo
         ORDER BY r.posicao LIMIT 1;
    END IF;

    IF v_user IS NULL THEN
        RAISE EXCEPTION 'rodizio do site sem vendedor ativo' USING ERRCODE = 'P0001';
    END IF;

    UPDATE public.site_cliente_rodizio_vez SET ultima_posicao = v_posicao, atualizado_em = now() WHERE id;
    RETURN v_user;
END;
$proximo$;

REVOKE ALL ON FUNCTION public.site_cliente_proximo_vendedor() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.site_cliente_proximo_vendedor() TO service_role;

-- Bucket privado dos anexos: 50 MB por arquivo, PDF, imagens, AI, CDR e ZIP.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('site-anexos', 'site-anexos', false, 52428800, ARRAY[
    'application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/tiff',
    'application/postscript', 'application/x-cdr', 'application/zip'
]);

COMMIT;
