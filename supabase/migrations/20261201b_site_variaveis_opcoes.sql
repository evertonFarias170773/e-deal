-- Variaveis do site passam a apontar para as opcoes do Vibe (autorizacao nominal do dono, 01/12/2026).
--   * site_produtos_variaveis guarda so: produto, opcao (tipos_variacoes.id), foto e ordem.
--     Nome, grupo, preco, peso e a regra do grupo saem das tabelas de Variacoes, na leitura.
--   * site_produtos_variaveis_valores (vazia) deixa de existir: a opcao ja e a linha.
--   * A ordem vale dentro do grupo; os grupos saem na ordem do produto, como em 'variacoes'.
--   * Opcao inativa ou grupo desligado do produto nao sai, e a marca fica guardada.
--   * site_produto: so muda o miolo de 'variaveis'. Com tem_variaveis = false continua [].
--   * Variacoes, produto_variacoes, orcamento e 'variacoes' nao mudam. RLS, grants e auditoria
--     de site_produtos_variaveis continuam. A FK nao impede apagar opcao no Vibe (CASCADE).
--   * Nao mexe em site_salvar_variaveis (sem uso pela tela nova) nem em audit.config_v2.
-- Aborta se alguma das duas tabelas tiver linha.
-- ROLLBACK: com a tabela vazia, recriar as duas como em 20261201_site_variaveis.sql e voltar
--           o trecho 'variaveis' de site_produto daquele arquivo.

SET LOCAL lock_timeout = '5s';

LOCK TABLE public.site_produtos_variaveis, public.site_produtos_variaveis_valores IN ACCESS EXCLUSIVE MODE;
DO $vazias$
BEGIN
    IF EXISTS (SELECT 1 FROM public.site_produtos_variaveis)
       OR EXISTS (SELECT 1 FROM public.site_produtos_variaveis_valores) THEN
        RAISE EXCEPTION 'Ha variaveis gravadas; abortado';
    END IF;
END
$vazias$;

DROP TABLE public.site_produtos_variaveis_valores;

ALTER TABLE public.site_produtos_variaveis
    DROP CONSTRAINT site_produtos_variaveis_id_id_produto_key,
    DROP COLUMN nome,
    ADD COLUMN id_tipo_variacao bigint NOT NULL
        REFERENCES public.tipos_variacoes (id) ON DELETE CASCADE,
    -- Caminho no bucket e-deal. A URL publica e montada por quem le.
    ADD COLUMN foto text CHECK (foto ~ ('^produtos/' || id_produto::text || '/site/variaveis/[a-z0-9.-]+$')),
    ADD CONSTRAINT site_produtos_variaveis_opcao_key UNIQUE (id_produto, id_tipo_variacao);
CREATE INDEX site_produtos_variaveis_opcao_idx ON public.site_produtos_variaveis (id_tipo_variacao);

DO $funcao$
DECLARE
    v_def text := pg_get_functiondef('public.site_produto(text)'::regprocedure);
    v_ini integer := position($a$'variaveis', CASE WHEN$a$ IN v_def);
    v_fim integer := position($a$'relacionados', coalesce(($a$ IN v_def);
    v_novo text := replace($a$'variaveis', CASE WHEN s.tem_variaveis THEN coalesce((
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
                                        'peso_g', coalesce(t.peso, 0)::numeric,
                                        'foto', CASE WHEN sv.foto IS NOT NULL THEN
                                            jsonb_build_object('bucket', 'e-deal', 'caminho', sv.foto) END)
                                        ORDER BY sv.ordem, t.id)
                                      FROM public.site_produtos_variaveis sv
                                      JOIN public.tipos_variacoes t ON t.id = sv.id_tipo_variacao
                                     WHERE sv.id_produto = s.id_produto
                                       AND t.id_variacao = pv.id_variacao AND t.is_ativo IS NOT FALSE), '[]'::jsonb) AS opcoes
                      FROM public.produto_variacoes pv
                      JOIN public.variacoes v ON v.id_variacao = pv.id_variacao
                     WHERE pv.id_produto = p.id_produto) g
             WHERE g.obrigatoria OR jsonb_array_length(g.opcoes) > 0), '[]'::jsonb) ELSE '[]'::jsonb END,
        $a$, chr(13), '');
    v_depois text;
BEGIN
    IF (SELECT md5(prosrc) FROM pg_proc WHERE oid = 'public.site_produto(text)'::regprocedure) <> 'abbe7a37f6a468c432302c6eea711b23'
       OR v_ini = 0 OR v_fim < v_ini THEN
        RAISE EXCEPTION 'site_produto diferente do levantamento; abortado';
    END IF;
    EXECUTE left(v_def, v_ini - 1) || v_novo || substr(v_def, v_fim);
    v_depois := pg_get_functiondef('public.site_produto(text)'::regprocedure);
    IF replace(v_depois, v_novo, '') <> left(v_def, v_ini - 1) || substr(v_def, v_fim) THEN
        RAISE EXCEPTION 'site_produto mudou alem de variaveis; abortado';
    END IF;
END
$funcao$;
