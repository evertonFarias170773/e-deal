-- Limpeza apos 20261201b (autorizacao nominal do dono, 01/12/2026): remove a funcao sem uso
-- site_salvar_variaveis e a linha de auditoria da tabela que ja nao existe.
-- ROLLBACK: a funcao e a linha estao em 20261201_site_variaveis.sql (dependem da tabela removida).

SET LOCAL lock_timeout = '5s';

DO $limpeza$
DECLARE
    v_linhas integer;
BEGIN
    IF to_regclass('public.site_produtos_variaveis_valores') IS NOT NULL THEN
        RAISE EXCEPTION 'A tabela site_produtos_variaveis_valores ainda existe; abortado';
    END IF;
    DROP FUNCTION public.site_salvar_variaveis(smallint, boolean, jsonb);
    DELETE FROM audit.config_v2
     WHERE schema_name = 'public' AND table_name = 'site_produtos_variaveis_valores';
    GET DIAGNOSTICS v_linhas = ROW_COUNT;
    IF v_linhas <> 1 THEN
        RAISE EXCEPTION 'Esperava 1 linha de auditoria, achou %; abortado', v_linhas;
    END IF;
END
$limpeza$;
