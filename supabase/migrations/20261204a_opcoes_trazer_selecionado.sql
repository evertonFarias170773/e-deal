-- "Trazer selecionado" por produto (autorizacao nominal do dono, 04/12/2026; pedido do Edison).
--   * produto_variacoes ganha opcoes_padrao: as opcoes (tipos_variacoes.id) do grupo que ja vem
--     escolhidas no site e ao adicionar o produto num orcamento do Vibe. Vazia = nenhuma.
--     Mesmo vinculo produto x grupo de opcoes_desligadas; some com o vinculo.
--   * Gatilho (o mesmo, reescrito): alem do que ja fazia com opcoes_desligadas, tira de
--     opcoes_padrao o que nao e do grupo ou esta desligado neste produto; grupo sem multipla
--     escolha aceita no maximo uma. So confere quando a lista tem algo.
--   * site_produto: cada opcao de 'variacoes' ganha 'selecionada' (true/false).
--   * Nao muda Variacoes, precos, pesos, propostas, site_catalogo nem permissoes.
-- Aborta se site_produto ou o gatilho nao forem as versoes conferidas.
-- ROLLBACK: em site_produto, trocar v_para por v_de; recriar o gatilho e a funcao como em
--           20261202b; ALTER TABLE public.produto_variacoes DROP COLUMN opcoes_padrao;

SET LOCAL lock_timeout = '5s';

DO $confere$
BEGIN
    IF (SELECT md5(prosrc) FROM pg_proc WHERE oid = 'public.site_produto(text)'::regprocedure) <> 'bde90521232c9da7f84bc4ce9b11c280'
       OR (SELECT md5(prosrc) FROM pg_proc WHERE oid = 'public.produto_variacoes_confere_opcoes()'::regprocedure) <> '00ea6758f4b5fa1f5f62c664a65b8bc7' THEN
        RAISE EXCEPTION 'site_produto ou o gatilho mudou desde a conferencia; abortado';
    END IF;
END
$confere$;

ALTER TABLE public.produto_variacoes
    ADD COLUMN opcoes_padrao bigint[] NOT NULL DEFAULT '{}'::bigint[];
COMMENT ON COLUMN public.produto_variacoes.opcoes_padrao IS
    'Opcoes do grupo (tipos_variacoes.id) que ja vem escolhidas no site e ao adicionar o produto no orcamento ("Trazer selecionado"). Vazia = nenhuma.';

CREATE OR REPLACE FUNCTION public.produto_variacoes_confere_opcoes() RETURNS trigger
LANGUAGE plpgsql SET search_path TO '' AS $opcoes$
BEGIN
    IF cardinality(NEW.opcoes_desligadas) > 0 THEN
        NEW.opcoes_desligadas := coalesce(ARRAY(
            SELECT DISTINCT o FROM unnest(NEW.opcoes_desligadas) AS o
             WHERE EXISTS (SELECT 1 FROM public.tipos_variacoes t WHERE t.id = o AND t.id_variacao = NEW.id_variacao)
             ORDER BY o), '{}'::bigint[]);
        IF coalesce(NEW.is_obrigatorio, false) AND cardinality(NEW.opcoes_desligadas) > 0 AND NOT EXISTS (
            SELECT 1 FROM public.tipos_variacoes t
             WHERE t.id_variacao = NEW.id_variacao AND t.is_ativo IS NOT FALSE AND NOT (t.id = ANY (NEW.opcoes_desligadas))) THEN
            RAISE EXCEPTION 'Grupo obrigatório precisa de ao menos uma opção ativa neste produto.' USING ERRCODE = 'check_violation';
        END IF;
    END IF;
    IF cardinality(NEW.opcoes_padrao) > 0 THEN
        -- Desligar a opcao neste produto tira a marca de "Trazer selecionado".
        NEW.opcoes_padrao := coalesce(ARRAY(
            SELECT DISTINCT o FROM unnest(NEW.opcoes_padrao) AS o
             WHERE EXISTS (SELECT 1 FROM public.tipos_variacoes t WHERE t.id = o AND t.id_variacao = NEW.id_variacao)
               AND NOT (o = ANY (NEW.opcoes_desligadas))
             ORDER BY o), '{}'::bigint[]);
        IF NOT coalesce(NEW.is_multiplo, false) AND cardinality(NEW.opcoes_padrao) > 1 THEN
            RAISE EXCEPTION 'Trazer selecionado: grupo sem múltipla escolha aceita uma opção só. Ajuste em Cadastro, Variações do produto.' USING ERRCODE = 'check_violation';
        END IF;
    END IF;
    RETURN NEW;
END
$opcoes$;
REVOKE ALL ON FUNCTION public.produto_variacoes_confere_opcoes() FROM PUBLIC, anon, authenticated;
DROP TRIGGER produto_variacoes_opcoes ON public.produto_variacoes;
CREATE TRIGGER produto_variacoes_opcoes BEFORE INSERT OR UPDATE OF opcoes_desligadas, opcoes_padrao, is_obrigatorio, is_multiplo, id_variacao
    ON public.produto_variacoes FOR EACH ROW EXECUTE FUNCTION public.produto_variacoes_confere_opcoes();

DO $funcoes$
DECLARE
    v_de constant text := $a$'peso_g', coalesce(t.peso, 0)::numeric) ORDER BY t.id)$a$;
    v_para constant text := $a$'peso_g', coalesce(t.peso, 0)::numeric,
                                        'selecionada', t.id = ANY (pv.opcoes_padrao)) ORDER BY t.id)$a$;
    v_antes text;
BEGIN
    v_antes := pg_get_functiondef('public.site_produto(text)'::regprocedure);
    -- Um trecho so: as opcoes de 'variacoes' (as de 'variaveis' tem 'foto' depois do peso).
    IF (length(v_antes) - length(replace(v_antes, v_de, ''))) / length(v_de) <> 1 THEN
        RAISE EXCEPTION 'site_produto nao tem o trecho esperado; abortado';
    END IF;
    EXECUTE replace(v_antes, v_de, replace(v_para, chr(13), ''));
    IF replace(pg_get_functiondef('public.site_produto(text)'::regprocedure), replace(v_para, chr(13), ''), v_de) <> v_antes THEN
        RAISE EXCEPTION 'site_produto mudou alem do esperado; abortado';
    END IF;
END
$funcoes$;

NOTIFY pgrst, 'reload schema';
