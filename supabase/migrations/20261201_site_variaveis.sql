-- Variaveis do site que mudam o preco (autorizacao nominal do dono, 01/12/2026).
--   * So do site: opcoes do produto (variacoes, tipos_variacoes, produto_variacoes) e orcamento
--     nao mudam. Cada variavel e escolha unica e obrigatoria no site:
--     preco = quantidade x (preco_unitario + acrescimos escolhidos) + valor_fixo.
--   * RLS, grants e auditoria iguais aos de site_produtos; anon nao toca nas tabelas.
--   * site_produto(slug) ganha so a chave 'variaveis'; o resto sai identico. Com tem_variaveis
--     = false devolve [], mesmo com variaveis guardadas. Variavel sem valor nao sai.
--   * site_salvar_variaveis grava tudo numa transacao, com as permissoes de quem chama
--     (SECURITY INVOKER). p_variaveis nulo = muda so o Sim/Nao.
-- ROLLBACK: reaplicar site_produto sem a chave 'variaveis' (o trecho inserido abaixo);
--           DROP FUNCTION public.site_salvar_variaveis(smallint, boolean, jsonb);
--           DROP TABLE public.site_produtos_variaveis_valores, public.site_produtos_variaveis;
--           ALTER TABLE public.site_produtos DROP COLUMN tem_variaveis;
--           DELETE FROM audit.config_v2 WHERE schema_name = 'public' AND table_name LIKE 'site\_produtos\_variaveis%';

SET LOCAL lock_timeout = '5s';

ALTER TABLE public.site_produtos ADD COLUMN tem_variaveis boolean NOT NULL DEFAULT false;

CREATE TABLE public.site_produtos_variaveis (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    id_produto smallint NOT NULL
        REFERENCES public.site_produtos (id_produto) ON UPDATE CASCADE ON DELETE CASCADE,
    nome text NOT NULL CHECK (btrim(nome) <> '' AND length(nome) <= 60),
    ordem integer NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (id, id_produto)
);
CREATE INDEX site_produtos_variaveis_produto_idx ON public.site_produtos_variaveis (id_produto, ordem);

CREATE TABLE public.site_produtos_variaveis_valores (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    id_variavel uuid NOT NULL,
    id_produto smallint NOT NULL,
    nome text NOT NULL CHECK (btrim(nome) <> '' AND length(nome) <= 60),
    -- R$ por unidade, somado ao preco unitario do site.
    acrescimo numeric(12,4) NOT NULL DEFAULT 0 CHECK (acrescimo >= 0),
    -- Caminho no bucket e-deal. A URL publica e montada por quem le.
    foto text CHECK (foto ~ ('^produtos/' || id_produto::text || '/site/variaveis/[a-z0-9.-]+$')),
    ordem integer NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (id_variavel, id_produto)
        REFERENCES public.site_produtos_variaveis (id, id_produto) ON UPDATE CASCADE ON DELETE CASCADE
);
CREATE INDEX site_produtos_variaveis_valores_variavel_idx
    ON public.site_produtos_variaveis_valores (id_variavel, ordem);

ALTER TABLE public.site_produtos_variaveis ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_produtos_variaveis_valores ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.site_produtos_variaveis, public.site_produtos_variaveis_valores
    FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE
    ON public.site_produtos_variaveis, public.site_produtos_variaveis_valores TO authenticated;

CREATE POLICY site_produtos_variaveis_logado ON public.site_produtos_variaveis FOR ALL TO authenticated
    USING (auth.uid() IS NOT NULL) WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY consulta_nao_insere ON public.site_produtos_variaveis AS RESTRICTIVE FOR INSERT TO authenticated
    WITH CHECK (NOT usuario_eh_perfil_consulta());
CREATE POLICY consulta_nao_altera ON public.site_produtos_variaveis AS RESTRICTIVE FOR UPDATE TO authenticated
    USING (NOT usuario_eh_perfil_consulta()) WITH CHECK (NOT usuario_eh_perfil_consulta());
CREATE POLICY consulta_nao_apaga ON public.site_produtos_variaveis AS RESTRICTIVE FOR DELETE TO authenticated
    USING (NOT usuario_eh_perfil_consulta());

CREATE POLICY site_produtos_variaveis_valores_logado ON public.site_produtos_variaveis_valores FOR ALL TO authenticated
    USING (auth.uid() IS NOT NULL) WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY consulta_nao_insere ON public.site_produtos_variaveis_valores AS RESTRICTIVE FOR INSERT TO authenticated
    WITH CHECK (NOT usuario_eh_perfil_consulta());
CREATE POLICY consulta_nao_altera ON public.site_produtos_variaveis_valores AS RESTRICTIVE FOR UPDATE TO authenticated
    USING (NOT usuario_eh_perfil_consulta()) WITH CHECK (NOT usuario_eh_perfil_consulta());
CREATE POLICY consulta_nao_apaga ON public.site_produtos_variaveis_valores AS RESTRICTIVE FOR DELETE TO authenticated
    USING (NOT usuario_eh_perfil_consulta());

INSERT INTO audit.config_v2 (schema_name, table_name, enabled, ignored_columns)
VALUES ('public', 'site_produtos_variaveis', true, ARRAY['updated_at']::text[]),
       ('public', 'site_produtos_variaveis_valores', true, ARRAY['updated_at']::text[]);
CREATE TRIGGER trg_audit_site_produtos_variaveis
    AFTER INSERT OR DELETE OR UPDATE ON public.site_produtos_variaveis
    FOR EACH ROW EXECUTE FUNCTION audit.log_row_changes_v2();
CREATE TRIGGER trg_audit_site_produtos_variaveis_valores
    AFTER INSERT OR DELETE OR UPDATE ON public.site_produtos_variaveis_valores
    FOR EACH ROW EXECUTE FUNCTION audit.log_row_changes_v2();

CREATE FUNCTION public.site_salvar_variaveis(p_id_produto smallint, p_tem_variaveis boolean, p_variaveis jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO ''
AS $function$
DECLARE
    n integer;
BEGIN
    UPDATE public.site_produtos SET tem_variaveis = p_tem_variaveis, updated_at = now()
     WHERE id_produto = p_id_produto;
    GET DIAGNOSTICS n = ROW_COUNT;
    IF n <> 1 THEN
        RAISE EXCEPTION 'O produto ainda não está no site ou o seu perfil não pode editar produtos.';
    END IF;
    IF p_variaveis IS NULL THEN
        RETURN;
    END IF;

    DELETE FROM public.site_produtos_variaveis_valores o
     WHERE o.id_produto = p_id_produto
       AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(p_variaveis) g, jsonb_array_elements(g -> 'valores') v
                        WHERE (v ->> 'id')::uuid = o.id);
    DELETE FROM public.site_produtos_variaveis d
     WHERE d.id_produto = p_id_produto
       AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(p_variaveis) g WHERE (g ->> 'id')::uuid = d.id);

    INSERT INTO public.site_produtos_variaveis AS d (id, id_produto, nome, ordem)
    SELECT (g.item ->> 'id')::uuid, p_id_produto, btrim(g.item ->> 'nome'), g.pos
      FROM jsonb_array_elements(p_variaveis) WITH ORDINALITY AS g(item, pos)
    ON CONFLICT (id) DO UPDATE SET nome = excluded.nome, ordem = excluded.ordem
     WHERE d.id_produto = excluded.id_produto;

    INSERT INTO public.site_produtos_variaveis_valores AS d (id, id_variavel, id_produto, nome, acrescimo, foto, ordem)
    SELECT (v.item ->> 'id')::uuid, (g.item ->> 'id')::uuid, p_id_produto, btrim(v.item ->> 'nome'),
           (v.item ->> 'acrescimo')::numeric, nullif(v.item ->> 'foto', ''), v.pos
      FROM jsonb_array_elements(p_variaveis) AS g(item),
           jsonb_array_elements(g.item -> 'valores') WITH ORDINALITY AS v(item, pos)
    ON CONFLICT (id) DO UPDATE SET id_variavel = excluded.id_variavel, nome = excluded.nome,
           acrescimo = excluded.acrescimo, foto = excluded.foto, ordem = excluded.ordem
     WHERE d.id_produto = excluded.id_produto;
END;
$function$;
REVOKE ALL ON FUNCTION public.site_salvar_variaveis(smallint, boolean, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.site_salvar_variaveis(smallint, boolean, jsonb) TO authenticated, service_role;

DO $funcao$
DECLARE
    v_def text := pg_get_functiondef('public.site_produto(text)'::regprocedure);
    v_de text := $a$'relacionados', coalesce(($a$;
    v_para text := $a$'variaveis', CASE WHEN s.tem_variaveis THEN coalesce((
            SELECT jsonb_agg(jsonb_build_object('id', va.id, 'nome', btrim(va.nome), 'valores', vl.valores)
                       ORDER BY va.ordem, va.created_at, va.id)
              FROM public.site_produtos_variaveis va
              CROSS JOIN LATERAL (
                  SELECT jsonb_agg(jsonb_build_object(
                             'id', o.id,
                             'nome', btrim(o.nome),
                             'acrescimo', o.acrescimo,
                             'foto', CASE WHEN o.foto IS NOT NULL THEN
                                 jsonb_build_object('bucket', 'e-deal', 'caminho', o.foto) END)
                             ORDER BY o.ordem, o.created_at, o.id) AS valores
                    FROM public.site_produtos_variaveis_valores o
                   WHERE o.id_variavel = va.id) vl
             WHERE va.id_produto = s.id_produto AND vl.valores IS NOT NULL), '[]'::jsonb) ELSE '[]'::jsonb END,
        'relacionados', coalesce(($a$;
BEGIN
    IF (SELECT md5(prosrc) FROM pg_proc WHERE oid = 'public.site_produto(text)'::regprocedure) <> '9818e0984c057e70b3b2cec334c13863' THEN
        RAISE EXCEPTION 'site_produto diferente do levantamento; abortado';
    END IF;
    EXECUTE replace(v_def, v_de, v_para);
    IF replace(pg_get_functiondef('public.site_produto(text)'::regprocedure), v_para, v_de) <> v_def THEN
        RAISE EXCEPTION 'site_produto mudou alem de variaveis; abortado';
    END IF;
END
$funcao$;
