-- 20261210l_cp_baixa_json_volatile (Contas a Pagar, etapa 1, P7 - correcao)
--
-- Achado na prova da P7 (10/12/2026): cp_baixa_registrar e cp_pendencia_complementar fazem
-- "RETURN cp__baixa_json(cp__registrar_baixa(...))". cp__baixa_json era STABLE e, na mesma expressao,
-- le o banco como estava ANTES da gravacao: a baixa era gravada certa, mas a resposta voltava com
-- baixa, parcelas e titulos vazios. VOLATILE faz a leitura ver o que acabou de ser gravado.
-- Mesmo corpo, mesma assinatura, mesmo ACL.

SET LOCAL lock_timeout = '5s';

ALTER FUNCTION public.cp__baixa_json(bigint) VOLATILE;

-- ROLLBACK: ALTER FUNCTION public.cp__baixa_json(bigint) STABLE;
