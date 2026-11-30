-- Categorias do site editaveis pelo Vibe (autorizacao nominal do dono, 30/11/2026):
-- tabela site_categorias com auditoria, carga das 6 atuais, site_produtos.categoria_site
-- apontando para ela no lugar da lista fixa, e a funcao publica site_categorias().
--   * Os valores de categoria_site nao mudam: os 6 slugs sao os mesmos da lista fixa.
--   * Quem grava e o mesmo de site_produtos: logado, menos o perfil consulta; a tela pede
--     produtos.edit. Ninguem apaga pelo Vibe (sem DELETE) e a chave estrangeira recusa apagar
--     categoria com produto. O slug nao muda: e endereco de pagina e pasta da capa.
--   * anon nao toca na tabela: le so por site_categorias(), que devolve as visiveis.
--   * site_catalogo() e site_produto() nao mudam: ja devolvem o slug da categoria.
--   * Capa vazia = primeira foto do primeiro destaque visivel com foto (sem destaque, do
--     primeiro produto: e a escolha que o site ja fazia).
-- ROLLBACK: DROP FUNCTION public.site_categorias();
--           ALTER TABLE public.site_produtos DROP CONSTRAINT site_produtos_categoria_site_fkey;
--           ALTER TABLE public.site_produtos ADD CONSTRAINT site_produtos_categoria_site_check
--             CHECK (categoria_site IN ('ingressos','fichas','pulseiras','cordoes','credenciais','impressos'));
--           (so se nenhum produto usar categoria nova)
--           DROP TABLE public.site_categorias;
--           DELETE FROM audit.config_v2 WHERE schema_name = 'public' AND table_name = 'site_categorias';

SET LOCAL lock_timeout = '5s';

CREATE TABLE public.site_categorias (
    slug text PRIMARY KEY
        CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length(slug) <= 80),
    nome text NOT NULL CHECK (btrim(nome) <> '' AND length(nome) <= 60),
    frase text NOT NULL CHECK (btrim(frase) <> '' AND length(frase) <= 120),
    ordem integer NOT NULL DEFAULT 0,
    visivel boolean NOT NULL DEFAULT false,
    -- Caminho no bucket e-deal. Enquadramento como em site_produtos_fotos.
    capa text CHECK (capa ~ ('^site/categorias/' || slug || '/[^/]+$')),
    capa_foco_x numeric(5,2) NOT NULL DEFAULT 50 CHECK (capa_foco_x BETWEEN 0 AND 100),
    capa_foco_y numeric(5,2) NOT NULL DEFAULT 50 CHECK (capa_foco_y BETWEEN 0 AND 100),
    capa_zoom numeric(4,2) NOT NULL DEFAULT 1 CHECK (capa_zoom BETWEEN 1 AND 3),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.site_categorias ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.site_categorias FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.site_categorias TO authenticated;
GRANT UPDATE (nome, frase, ordem, visivel, capa, capa_foco_x, capa_foco_y, capa_zoom, updated_at)
    ON public.site_categorias TO authenticated;

CREATE POLICY site_categorias_le ON public.site_categorias FOR SELECT TO authenticated
    USING (auth.uid() IS NOT NULL);
CREATE POLICY site_categorias_insere ON public.site_categorias FOR INSERT TO authenticated
    WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY site_categorias_altera ON public.site_categorias FOR UPDATE TO authenticated
    USING (auth.uid() IS NOT NULL) WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY consulta_nao_insere ON public.site_categorias AS RESTRICTIVE FOR INSERT TO authenticated
    WITH CHECK (NOT usuario_eh_perfil_consulta());
CREATE POLICY consulta_nao_altera ON public.site_categorias AS RESTRICTIVE FOR UPDATE TO authenticated
    USING (NOT usuario_eh_perfil_consulta()) WITH CHECK (NOT usuario_eh_perfil_consulta());

-- Auditoria antes da carga, para a carga entrar no historico.
INSERT INTO audit.config_v2 (schema_name, table_name, enabled, ignored_columns)
VALUES ('public', 'site_categorias', true, ARRAY['updated_at']::text[]);
CREATE TRIGGER trg_audit_site_categorias
    AFTER INSERT OR DELETE OR UPDATE ON public.site_categorias
    FOR EACH ROW EXECUTE FUNCTION audit.log_row_changes_v2();

INSERT INTO public.site_categorias (slug, nome, frase, ordem, visivel) VALUES
    ('ingressos', 'Ingressos', 'Papel moeda, holografia e numeração', 1, true),
    ('fichas', 'Fichas', 'Tickets de bar numerados e blocados', 2, true),
    ('pulseiras', 'Pulseiras', 'Adesivas, de tecido, de botão e hospitalares', 3, true),
    ('cordoes', 'Cordões', 'Para credencial, caneca e copo', 4, true),
    ('credenciais', 'Credenciais', 'PVC, triplex laminado e polaseal', 5, true),
    ('impressos', 'Impressos', 'Cartazes, flyers e impressos em couchê', 6, true);

ALTER TABLE public.site_produtos DROP CONSTRAINT site_produtos_categoria_site_check;
ALTER TABLE public.site_produtos ADD CONSTRAINT site_produtos_categoria_site_fkey
    FOREIGN KEY (categoria_site) REFERENCES public.site_categorias (slug)
    ON UPDATE RESTRICT ON DELETE RESTRICT;

CREATE FUNCTION public.site_categorias()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
    SELECT coalesce(jsonb_agg(jsonb_build_object(
        'slug', c.slug,
        'nome', btrim(c.nome),
        'frase', btrim(c.frase),
        'ordem', c.ordem,
        'capa', CASE WHEN c.capa IS NOT NULL THEN
            jsonb_build_object('bucket', 'e-deal', 'caminho', c.capa, 'foco_x', c.capa_foco_x,
                'foco_y', c.capa_foco_y, 'zoom', c.capa_zoom, 'texto_alternativo', NULL)
        ELSE (
            SELECT jsonb_build_object('bucket', 'e-deal', 'caminho', f.caminho, 'foco_x', f.foco_x,
                       'foco_y', f.foco_y, 'zoom', f.zoom, 'texto_alternativo', nullif(btrim(f.texto_alternativo), ''))
              FROM public.site_produtos s
              JOIN public.produtos p ON p.id_produto = s.id_produto AND p.ativo IS TRUE
              JOIN public.site_produtos_fotos f ON f.id_produto = s.id_produto
             WHERE s.categoria_site = c.slug AND s.visivel_site
             ORDER BY s.destaque DESC, s.ordem, s.id_produto, f.ordem, f.created_at, f.id
             LIMIT 1)
        END
    ) ORDER BY c.ordem, c.slug), '[]'::jsonb)
      FROM public.site_categorias c
     WHERE c.visivel;
$function$;
REVOKE ALL ON FUNCTION public.site_categorias() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.site_categorias() TO anon, authenticated, service_role;
