-- Opcoes do grupo ativas por produto (autorizacao nominal do dono, 02/12/2026).
--   * produto_variacoes ganha opcoes_desligadas: as opcoes (tipos_variacoes.id) do grupo que ESTE
--     produto nao oferece. Vazia = todas, entao nada muda ate alguem desmarcar, e opcao nova no
--     grupo ja nasce ativa. Some com o vinculo. Nao muda o grupo nem os outros produtos.
--   * Gatilho: tira da lista o que nao e opcao do grupo; grupo obrigatorio precisa de ao menos uma
--     opcao ativa. So confere quando a lista tem algo, para nao recusar os vinculos de hoje.
--   * site_produto deixa de oferecer a opcao desligada em 'variacoes', 'variaveis' e no 'id_opcao'
--     das fotos (a cotacao de frete e o orcamento do site validam por ele).
--   * Nao muda Variacoes, precos, pesos, propostas, site_catalogo nem permissoes.
-- Aborta se site_produto nao for a versao conferida.
-- ROLLBACK: em site_produto, trocar v_para por v_de;
--           DROP TRIGGER produto_variacoes_opcoes ON public.produto_variacoes;
--           DROP FUNCTION public.produto_variacoes_confere_opcoes();
--           ALTER TABLE public.produto_variacoes DROP COLUMN opcoes_desligadas;

SET LOCAL lock_timeout = '5s';

ALTER TABLE public.produto_variacoes
    ADD COLUMN opcoes_desligadas bigint[] NOT NULL DEFAULT '{}'::bigint[];
COMMENT ON COLUMN public.produto_variacoes.opcoes_desligadas IS
    'Opcoes do grupo (tipos_variacoes.id) que este produto nao oferece no orcamento nem no site. Vazia = todas.';

CREATE FUNCTION public.produto_variacoes_confere_opcoes() RETURNS trigger
LANGUAGE plpgsql SET search_path TO '' AS $opcoes$
BEGIN
    IF cardinality(NEW.opcoes_desligadas) = 0 THEN
        RETURN NEW;
    END IF;
    NEW.opcoes_desligadas := coalesce(ARRAY(
        SELECT DISTINCT o FROM unnest(NEW.opcoes_desligadas) AS o
         WHERE EXISTS (SELECT 1 FROM public.tipos_variacoes t WHERE t.id = o AND t.id_variacao = NEW.id_variacao)
         ORDER BY o), '{}'::bigint[]);
    IF coalesce(NEW.is_obrigatorio, false) AND cardinality(NEW.opcoes_desligadas) > 0 AND NOT EXISTS (
        SELECT 1 FROM public.tipos_variacoes t
         WHERE t.id_variacao = NEW.id_variacao AND t.is_ativo IS NOT FALSE AND NOT (t.id = ANY (NEW.opcoes_desligadas))) THEN
        RAISE EXCEPTION 'Grupo obrigatório precisa de ao menos uma opção ativa neste produto.' USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END
$opcoes$;
REVOKE ALL ON FUNCTION public.produto_variacoes_confere_opcoes() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER produto_variacoes_opcoes BEFORE INSERT OR UPDATE OF opcoes_desligadas, is_obrigatorio, id_variacao
    ON public.produto_variacoes FOR EACH ROW EXECUTE FUNCTION public.produto_variacoes_confere_opcoes();

DO $funcoes$
DECLARE
    v_de constant text := 't.is_ativo IS NOT FALSE';
    v_para constant text := 't.is_ativo IS NOT FALSE AND NOT (t.id = ANY (pv.opcoes_desligadas))';
    v_antes text;
BEGIN
    IF (SELECT md5(prosrc) FROM pg_proc WHERE oid = 'public.site_produto(text)'::regprocedure) <> '9dfa02ace08d85e590718855bc04f2bc' THEN
        RAISE EXCEPTION 'site_produto mudou desde a conferencia; abortado';
    END IF;
    v_antes := pg_get_functiondef('public.site_produto(text)'::regprocedure);
    -- Tres trechos, todos com o vinculo pv do produto: opcao da foto, 'variacoes' e 'variaveis'.
    IF (length(v_antes) - length(replace(v_antes, v_de, ''))) / length(v_de) <> 3 OR position(v_para IN v_antes) > 0 THEN
        RAISE EXCEPTION 'site_produto nao tem os tres trechos esperados; abortado';
    END IF;
    EXECUTE replace(v_antes, v_de, v_para);
    IF replace(pg_get_functiondef('public.site_produto(text)'::regprocedure), v_para, v_de) <> v_antes THEN
        RAISE EXCEPTION 'site_produto mudou alem do esperado; abortado';
    END IF;
END
$funcoes$;

NOTIFY pgrst, 'reload schema';
