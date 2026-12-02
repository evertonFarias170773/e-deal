-- Vinculo foto do site x opcao da variacao (autorizacao nominal do dono, 02/12/2026).
--   * site_produtos_fotos ganha id_tipo_variacao: a opcao (tipos_variacoes.id) que a foto mostra.
--     Nula = nenhuma. Uma foto, no maximo uma opcao. Fotos, ordem e enquadramento nao mudam.
--   * site_produto devolve em cada foto 'id_opcao': o vinculo, so quando a opcao esta ativa e
--     ligada ao produto (as mesmas regras de 'variacoes'). Desligada ou inativa: o vinculo fica
--     guardado e sai null.
--   * Nao muda site_catalogo, a foto dos relacionados, Variacoes, orcamento nem permissoes.
-- Aborta se site_produto nao for a versao conferida.
-- ROLLBACK: em site_produto, trocar o trecho 'para' pelo 'de' de v_trocas;
--           ALTER TABLE public.site_produtos_fotos DROP COLUMN id_tipo_variacao;

SET LOCAL lock_timeout = '5s';

ALTER TABLE public.site_produtos_fotos
    ADD COLUMN id_tipo_variacao bigint REFERENCES public.tipos_variacoes(id) ON DELETE SET NULL;
COMMENT ON COLUMN public.site_produtos_fotos.id_tipo_variacao IS
    'Opcao da variacao que a foto mostra no site (aba Site). Nula = nenhuma. So sai no site_produto com a opcao ativa e ligada ao produto.';
CREATE INDEX site_produtos_fotos_id_tipo_variacao_idx ON public.site_produtos_fotos (id_tipo_variacao) WHERE id_tipo_variacao IS NOT NULL;

DO $funcoes$
DECLARE
    v_de constant text := $a$ORDER BY f.ordem, f.created_at, f.id)$a$;
    v_para constant text := $a$|| jsonb_build_object('id_opcao', (
                           SELECT t.id FROM public.tipos_variacoes t
                             JOIN public.produto_variacoes pv ON pv.id_variacao = t.id_variacao AND pv.id_produto = s.id_produto
                            WHERE t.id = f.id_tipo_variacao AND t.is_ativo IS NOT FALSE
                            LIMIT 1))
                       ORDER BY f.ordem, f.created_at, f.id)$a$;
    v_antes text;
    v_def text;
BEGIN
    IF (SELECT md5(prosrc) FROM pg_proc WHERE oid = 'public.site_produto(text)'::regprocedure) <> 'd515282a1e3b21542838aa67ed374d57' THEN
        RAISE EXCEPTION 'site_produto mudou desde a conferencia; abortado';
    END IF;
    v_antes := pg_get_functiondef('public.site_produto(text)'::regprocedure);
    IF length(v_antes) - length(replace(v_antes, v_de, '')) <> length(v_de) THEN
        RAISE EXCEPTION 'Trecho das fotos nao e unico; abortado';
    END IF;
    v_def := replace(v_antes, v_de, replace(v_para, chr(13), ''));
    EXECUTE v_def;
    IF replace(pg_get_functiondef('public.site_produto(text)'::regprocedure), replace(v_para, chr(13), ''), v_de) <> v_antes THEN
        RAISE EXCEPTION 'site_produto mudou alem do esperado; abortado';
    END IF;
END
$funcoes$;
