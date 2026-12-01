-- Modelo/cor no site (autorizacao nominal do dono, 01/12/2026).
--   * site_produtos.tem_modelo_cor: Sim/Nao, comeca em Nao. Sim em 101, 102 e 105.
--   * site_produto envia 'modelos_cores' (id, nome e cor de referencia de producao_cores, do
--     formato do produto) quando Sim; com Nao, []. O resto da funcao e as permissoes nao mudam.
--   * Nao muda preco, variacoes, producao_cores nem site_catalogo.
-- Aborta se site_produto nao for a versao conferida ou se nao achar os 3 produtos com cores.
-- ROLLBACK: tirar de site_produto o trecho 'modelos_cores' (o bloco v_para abaixo);
--           ALTER TABLE public.site_produtos DROP COLUMN tem_modelo_cor;

SET LOCAL lock_timeout = '5s';

ALTER TABLE public.site_produtos ADD COLUMN tem_modelo_cor boolean NOT NULL DEFAULT false;

DO $sim$
DECLARE
    v_linhas integer;
BEGIN
    UPDATE public.site_produtos s SET tem_modelo_cor = true
     WHERE s.id_produto IN (101, 102, 105)
       AND EXISTS (SELECT 1 FROM public.produtos p
                     JOIN public.producao_formatos fo ON fo.id_formato_num = p.id_formato
                     JOIN public.producao_cores co ON co.formato_id = fo.id
                    WHERE p.id_produto = s.id_produto);
    GET DIAGNOSTICS v_linhas = ROW_COUNT;
    IF v_linhas <> 3 THEN
        RAISE EXCEPTION 'Esperava 3 produtos com cores, achou %; abortado', v_linhas;
    END IF;
END
$sim$;

DO $funcao$
DECLARE
    v_def text := pg_get_functiondef('public.site_produto(text)'::regprocedure);
    v_de text := $a$'relacionados', coalesce(($a$;
    v_para text := replace($a$'modelos_cores', CASE WHEN s.tem_modelo_cor THEN coalesce((
            SELECT jsonb_agg(jsonb_build_object(
                       'id', co.id,
                       'nome', btrim(co.name),
                       'cor', nullif(btrim(co.cor_referencia), '')) ORDER BY co.id_modelo_cor_num, co.name)
              FROM public.producao_formatos fo
              JOIN public.producao_cores co ON co.formato_id = fo.id
             WHERE fo.id_formato_num = p.id_formato AND btrim(co.name) <> ''), '[]'::jsonb) ELSE '[]'::jsonb END,
        'relacionados', coalesce(($a$, chr(13), '');
BEGIN
    IF (SELECT md5(prosrc) FROM pg_proc WHERE oid = 'public.site_produto(text)'::regprocedure) <> 'e9185408d58e5f44c05a05315caa8c04' THEN
        RAISE EXCEPTION 'site_produto mudou desde a conferencia; abortado';
    END IF;
    IF (length(v_def) - length(replace(v_def, v_de, ''))) <> length(v_de) THEN
        RAISE EXCEPTION 'Trecho de site_produto nao e unico; abortado';
    END IF;
    EXECUTE replace(v_def, v_de, v_para);
    IF replace(pg_get_functiondef('public.site_produto(text)'::regprocedure), v_para, v_de) <> v_def THEN
        RAISE EXCEPTION 'site_produto mudou alem do esperado; abortado';
    END IF;
END
$funcao$;
