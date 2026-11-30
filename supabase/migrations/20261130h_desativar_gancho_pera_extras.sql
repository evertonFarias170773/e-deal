-- Desativa a opcao 109 "Gâncho Pêra" (Extras, grupo 16), duplicada do Acabamento
-- (autorizacao nominal do dono, 30/11/2026). So is_ativo: nome e peso nao mudam, entao
-- nenhum gatilho de recalculo dispara e os itens ja gravados (22602 e 24475) ficam iguais.
-- ROLLBACK: UPDATE public.tipos_variacoes SET is_ativo = true WHERE id = 109;

SET LOCAL lock_timeout = '5s';

DO $opcao$
DECLARE
    n integer;
BEGIN
    UPDATE public.tipos_variacoes SET is_ativo = false
     WHERE id = 109 AND id_variacao = 16 AND variacao = 'Gâncho Pêra' AND is_ativo IS TRUE;
    GET DIAGNOSTICS n = ROW_COUNT;
    IF n <> 1 THEN
        RAISE EXCEPTION 'opcao 109 diferente do levantamento (% linhas); abortado', n;
    END IF;
END
$opcao$;
