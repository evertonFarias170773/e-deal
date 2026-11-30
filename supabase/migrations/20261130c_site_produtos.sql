-- Catalogo do site de vendas, rodada 1: 3 tabelas, RLS e 2 funcoes publicas (autorizacao
-- nominal do dono, 30/11/2026). produtos nao muda; nada e populado aqui.
--   * fotosProdutos nao e reaproveitada: Maestro, orcamento, ficha e Imposition leem dela
--     (e a foto que o pedido de prateleira usa), e ela nao tem ordem nem enquadramento.
--   * anon nao toca nas tabelas: le so por site_catalogo() e site_produto(slug), que devolvem
--     produto ATIVO e VISIVEL, coluna a coluna. Nunca custo, fiscal ou preco fixo de cliente.
--   * Preco: preco_site, ou produtos."valorUnt" quando nulo. A conta e a do orcamento
--     (calculateItemSubtotal): quantidade x (preco_unitario + soma dos extras) + valor_fixo.
--     Preco fixo e bonus sao por cliente e nao entram. Os grupos e opcoes saem como em
--     listProdutoVariacaoVinculos: opcao inativa fora; grupo obrigatorio sem opcao fica (vazio),
--     porque o orcamento tambem o exige.
-- ROLLBACK: DROP FUNCTION public.site_catalogo(), public.site_produto(text);
--           DROP TABLE public.site_produtos_relacionados, public.site_produtos_fotos, public.site_produtos;

SET LOCAL lock_timeout = '5s';

CREATE TABLE public.site_produtos (
    id_produto smallint PRIMARY KEY
        REFERENCES public.produtos (id_produto) ON UPDATE CASCADE ON DELETE CASCADE,
    visivel_site boolean NOT NULL DEFAULT false,
    destaque boolean NOT NULL DEFAULT false,
    ordem integer NOT NULL DEFAULT 0,
    categoria_site text NOT NULL
        CHECK (categoria_site IN ('ingressos', 'fichas', 'pulseiras', 'cordoes', 'credenciais', 'impressos')),
    slug text NOT NULL UNIQUE
        CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length(slug) <= 80),
    titulo text,
    subtitulo text,
    descricao_curta text,
    descricao text,
    material text,
    preco_site numeric(12,4) CHECK (preco_site > 0),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.site_produtos_fotos (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    id_produto smallint NOT NULL
        REFERENCES public.site_produtos (id_produto) ON UPDATE CASCADE ON DELETE CASCADE,
    -- Caminho no bucket e-deal. A URL publica e montada por quem le.
    caminho text NOT NULL UNIQUE
        CHECK (caminho ~ ('^produtos/' || id_produto::text || '/site/[^/]+$')),
    ordem integer NOT NULL DEFAULT 0,
    -- Enquadramento no quadrado: object-position em %, e zoom a partir do mesmo ponto.
    foco_x numeric(5,2) NOT NULL DEFAULT 50 CHECK (foco_x BETWEEN 0 AND 100),
    foco_y numeric(5,2) NOT NULL DEFAULT 50 CHECK (foco_y BETWEEN 0 AND 100),
    zoom numeric(4,2) NOT NULL DEFAULT 1 CHECK (zoom BETWEEN 1 AND 3),
    texto_alternativo text,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX site_produtos_fotos_produto_idx ON public.site_produtos_fotos (id_produto, ordem);

CREATE TABLE public.site_produtos_relacionados (
    id_produto smallint NOT NULL
        REFERENCES public.site_produtos (id_produto) ON UPDATE CASCADE ON DELETE CASCADE,
    id_relacionado smallint NOT NULL
        REFERENCES public.produtos (id_produto) ON UPDATE CASCADE ON DELETE CASCADE,
    ordem integer NOT NULL DEFAULT 0,
    PRIMARY KEY (id_produto, id_relacionado),
    CHECK (id_produto <> id_relacionado)
);

-- RLS: usuario logado le e grava; perfil consulta so le; anon nada.
ALTER TABLE public.site_produtos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_produtos_fotos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_produtos_relacionados ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.site_produtos, public.site_produtos_fotos, public.site_produtos_relacionados
    FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE
    ON public.site_produtos, public.site_produtos_fotos, public.site_produtos_relacionados TO authenticated;

CREATE POLICY site_produtos_logado ON public.site_produtos FOR ALL TO authenticated
    USING (auth.uid() IS NOT NULL) WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY consulta_nao_insere ON public.site_produtos AS RESTRICTIVE FOR INSERT TO authenticated
    WITH CHECK (NOT usuario_eh_perfil_consulta());
CREATE POLICY consulta_nao_altera ON public.site_produtos AS RESTRICTIVE FOR UPDATE TO authenticated
    USING (NOT usuario_eh_perfil_consulta()) WITH CHECK (NOT usuario_eh_perfil_consulta());
CREATE POLICY consulta_nao_apaga ON public.site_produtos AS RESTRICTIVE FOR DELETE TO authenticated
    USING (NOT usuario_eh_perfil_consulta());

CREATE POLICY site_produtos_fotos_logado ON public.site_produtos_fotos FOR ALL TO authenticated
    USING (auth.uid() IS NOT NULL) WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY consulta_nao_insere ON public.site_produtos_fotos AS RESTRICTIVE FOR INSERT TO authenticated
    WITH CHECK (NOT usuario_eh_perfil_consulta());
CREATE POLICY consulta_nao_altera ON public.site_produtos_fotos AS RESTRICTIVE FOR UPDATE TO authenticated
    USING (NOT usuario_eh_perfil_consulta()) WITH CHECK (NOT usuario_eh_perfil_consulta());
CREATE POLICY consulta_nao_apaga ON public.site_produtos_fotos AS RESTRICTIVE FOR DELETE TO authenticated
    USING (NOT usuario_eh_perfil_consulta());

CREATE POLICY site_produtos_relacionados_logado ON public.site_produtos_relacionados FOR ALL TO authenticated
    USING (auth.uid() IS NOT NULL) WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY consulta_nao_insere ON public.site_produtos_relacionados AS RESTRICTIVE FOR INSERT TO authenticated
    WITH CHECK (NOT usuario_eh_perfil_consulta());
CREATE POLICY consulta_nao_altera ON public.site_produtos_relacionados AS RESTRICTIVE FOR UPDATE TO authenticated
    USING (NOT usuario_eh_perfil_consulta()) WITH CHECK (NOT usuario_eh_perfil_consulta());
CREATE POLICY consulta_nao_apaga ON public.site_produtos_relacionados AS RESTRICTIVE FOR DELETE TO authenticated
    USING (NOT usuario_eh_perfil_consulta());

-- Lista para Loja e Home.
CREATE FUNCTION public.site_catalogo()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
    SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id_produto', s.id_produto,
        'slug', s.slug,
        'categoria', s.categoria_site,
        'destaque', s.destaque,
        'ordem', s.ordem,
        'titulo', coalesce(nullif(btrim(s.titulo), ''), btrim(p."nomeReal")),
        'subtitulo', nullif(btrim(s.subtitulo), ''),
        'descricao_curta', nullif(btrim(s.descricao_curta), ''),
        'medidas', nullif(btrim(p.formato), ''),
        'material', nullif(btrim(s.material), ''),
        'preco_unitario', coalesce(s.preco_site, p."valorUnt"::numeric),
        'valor_fixo', coalesce(p."valorFixo", 0)::numeric,
        'quantidade_minima', p.quantidade_minima_venda,
        'tem_variacoes', EXISTS (SELECT 1 FROM public.produto_variacoes pv WHERE pv.id_produto = p.id_produto),
        'foto', (SELECT jsonb_build_object('bucket', 'e-deal', 'caminho', f.caminho, 'foco_x', f.foco_x,
                        'foco_y', f.foco_y, 'zoom', f.zoom, 'texto_alternativo', nullif(btrim(f.texto_alternativo), ''))
                   FROM public.site_produtos_fotos f
                  WHERE f.id_produto = s.id_produto
                  ORDER BY f.ordem, f.created_at, f.id LIMIT 1)
    ) ORDER BY s.ordem, s.id_produto), '[]'::jsonb)
      FROM public.site_produtos s
      JOIN public.produtos p ON p.id_produto = s.id_produto
     WHERE s.visivel_site AND p.ativo IS TRUE;
$function$;

-- Pagina do produto. Slug desconhecido, produto inativo ou oculto: NULL.
CREATE FUNCTION public.site_produto(p_slug text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
    SELECT jsonb_build_object(
        'id_produto', s.id_produto,
        'slug', s.slug,
        'categoria', s.categoria_site,
        'destaque', s.destaque,
        'titulo', coalesce(nullif(btrim(s.titulo), ''), btrim(p."nomeReal")),
        'subtitulo', nullif(btrim(s.subtitulo), ''),
        'descricao_curta', nullif(btrim(s.descricao_curta), ''),
        'descricao', nullif(btrim(s.descricao), ''),
        'medidas', nullif(btrim(p.formato), ''),
        'material', nullif(btrim(s.material), ''),
        'preco_unitario', coalesce(s.preco_site, p."valorUnt"::numeric),
        'valor_fixo', coalesce(p."valorFixo", 0)::numeric,
        'quantidade_minima', p.quantidade_minima_venda,
        'peso_g', p.peso::numeric,
        'prazo', nullif(btrim(p.prazo), ''),
        'prazo_dias_uteis', p.prazo_dias_uteis,
        'fotos', coalesce((
            SELECT jsonb_agg(jsonb_build_object('bucket', 'e-deal', 'caminho', f.caminho, 'foco_x', f.foco_x,
                       'foco_y', f.foco_y, 'zoom', f.zoom, 'texto_alternativo', nullif(btrim(f.texto_alternativo), ''))
                       ORDER BY f.ordem, f.created_at, f.id)
              FROM public.site_produtos_fotos f WHERE f.id_produto = s.id_produto), '[]'::jsonb),
        'variacoes', coalesce((
            SELECT jsonb_agg(jsonb_build_object(
                       'id_variacao', g.id_variacao,
                       'nome', g.nome,
                       'obrigatoria', g.obrigatoria,
                       'multipla', g.multipla,
                       'opcoes', g.opcoes) ORDER BY g.id)
              FROM (SELECT pv.id, pv.id_variacao,
                           coalesce(nullif(btrim(pv.nome), ''), btrim(v.nome)) AS nome,
                           coalesce(pv.is_obrigatorio, false) AS obrigatoria,
                           coalesce(pv.is_multiplo, false) AS multipla,
                           coalesce((SELECT jsonb_agg(jsonb_build_object(
                                        'id', t.id,
                                        'nome', btrim(t.variacao),
                                        'extra', coalesce(t.v_extra, 0)::numeric,
                                        'peso_g', coalesce(t.peso, 0)::numeric) ORDER BY t.id)
                                      FROM public.tipos_variacoes t
                                     WHERE t.id_variacao = pv.id_variacao AND t.is_ativo IS NOT FALSE), '[]'::jsonb) AS opcoes
                      FROM public.produto_variacoes pv
                      JOIN public.variacoes v ON v.id_variacao = pv.id_variacao
                     WHERE pv.id_produto = p.id_produto) g
             WHERE g.obrigatoria OR jsonb_array_length(g.opcoes) > 0), '[]'::jsonb),
        'relacionados', coalesce((
            SELECT jsonb_agg(jsonb_build_object(
                       'id_produto', sr.id_produto,
                       'slug', sr.slug,
                       'categoria', sr.categoria_site,
                       'titulo', coalesce(nullif(btrim(sr.titulo), ''), btrim(pr."nomeReal")),
                       'subtitulo', nullif(btrim(sr.subtitulo), ''),
                       'preco_unitario', coalesce(sr.preco_site, pr."valorUnt"::numeric),
                       'valor_fixo', coalesce(pr."valorFixo", 0)::numeric,
                       'quantidade_minima', pr.quantidade_minima_venda,
                       'foto', (SELECT jsonb_build_object('bucket', 'e-deal', 'caminho', f.caminho, 'foco_x', f.foco_x,
                                       'foco_y', f.foco_y, 'zoom', f.zoom, 'texto_alternativo', nullif(btrim(f.texto_alternativo), ''))
                                  FROM public.site_produtos_fotos f
                                 WHERE f.id_produto = sr.id_produto
                                 ORDER BY f.ordem, f.created_at, f.id LIMIT 1)
                   ) ORDER BY r.ordem, sr.id_produto)
              FROM public.site_produtos_relacionados r
              JOIN public.site_produtos sr ON sr.id_produto = r.id_relacionado AND sr.visivel_site
              JOIN public.produtos pr ON pr.id_produto = sr.id_produto AND pr.ativo IS TRUE
             WHERE r.id_produto = s.id_produto), '[]'::jsonb)
    )
      FROM public.site_produtos s
      JOIN public.produtos p ON p.id_produto = s.id_produto
     WHERE s.slug = lower(btrim(p_slug)) AND s.visivel_site AND p.ativo IS TRUE;
$function$;

REVOKE ALL ON FUNCTION public.site_catalogo(), public.site_produto(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.site_catalogo(), public.site_produto(text) TO anon, authenticated, service_role;

DO $trava$
DECLARE
    t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['site_produtos', 'site_produtos_fotos', 'site_produtos_relacionados'] LOOP
        IF has_table_privilege('anon', 'public.' || t, 'SELECT, INSERT, UPDATE, DELETE') THEN
            RAISE EXCEPTION 'anon ficou com acesso a %; abortado', t;
        END IF;
    END LOOP;
END
$trava$;
