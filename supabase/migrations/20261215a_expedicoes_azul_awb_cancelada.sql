-- 20261215a_expedicoes_azul_awb_cancelada
--
-- AWB da Azul cancelada fica registrada no pedido. Autorização nominal do
-- Everton (15/12/2026), válida só para esta migration e para a gravação do
-- motivo no pedido 26228 (feita à parte, não neste arquivo).
--
-- Caso: em 15/12/2026 a AWB 577-02916351 foi emitida pelo Despachar para os
-- pedidos 26228/26582, que já tinham a 577-50925173, emitida no portal da Azul.
-- A 02916351 foi cancelada na Azul (CancelamentoMinuta/Cancelar: "AWB Voided").
-- Até aqui o banco só aceitava EMITINDO, EMITIDA e INCERTA, e prendia EMITIDA
-- à AWB gravada: não havia como registrar o cancelamento sem apagar o número.
--
-- O que muda:
--   - azul_status aceita CANCELADA;
--   - a AWB continua gravada quando o status é EMITIDA ou CANCELADA (antes, só EMITIDA);
--   - colunas novas: azul_cancelada_em, azul_cancelada_por e azul_cancelada_motivo;
--   - CANCELADA exige data e motivo preenchidos.
-- Nada mais muda: as linhas atuais continuam válidas (nenhuma está CANCELADA).
--
-- Rollback (só se nenhuma linha estiver CANCELADA):
--   ALTER TABLE public.expedicoes DROP CONSTRAINT expedicoes_azul_cancelada_check,
--     DROP CONSTRAINT expedicoes_azul_awb_coerente_check, DROP CONSTRAINT expedicoes_azul_status_check;
--   ALTER TABLE public.expedicoes
--     ADD CONSTRAINT expedicoes_azul_status_check CHECK (azul_status IS NULL OR azul_status = ANY (ARRAY['EMITINDO','EMITIDA','INCERTA'])),
--     ADD CONSTRAINT expedicoes_azul_awb_coerente_check CHECK ((NOT (azul_status IS DISTINCT FROM 'EMITIDA')) = (azul_awb IS NOT NULL));
--   ALTER TABLE public.expedicoes DROP COLUMN azul_cancelada_em, DROP COLUMN azul_cancelada_por, DROP COLUMN azul_cancelada_motivo;

ALTER TABLE public.expedicoes
    ADD COLUMN IF NOT EXISTS azul_cancelada_em timestamptz,
    ADD COLUMN IF NOT EXISTS azul_cancelada_por text,
    ADD COLUMN IF NOT EXISTS azul_cancelada_motivo text;

COMMENT ON COLUMN public.expedicoes.azul_cancelada_em IS 'Quando a AWB da Azul (azul_awb) foi cancelada na Azul. Preenchido com azul_status CANCELADA.';
COMMENT ON COLUMN public.expedicoes.azul_cancelada_por IS 'Quem cancelou ou autorizou o cancelamento da AWB da Azul.';
COMMENT ON COLUMN public.expedicoes.azul_cancelada_motivo IS 'Motivo do cancelamento da AWB da Azul. Obrigatório com azul_status CANCELADA.';

ALTER TABLE public.expedicoes
    DROP CONSTRAINT IF EXISTS expedicoes_azul_status_check,
    DROP CONSTRAINT IF EXISTS expedicoes_azul_awb_coerente_check;

ALTER TABLE public.expedicoes
    ADD CONSTRAINT expedicoes_azul_status_check
        CHECK (azul_status IS NULL OR azul_status = ANY (ARRAY['EMITINDO'::text, 'EMITIDA'::text, 'INCERTA'::text, 'CANCELADA'::text])),
    ADD CONSTRAINT expedicoes_azul_awb_coerente_check
        CHECK (coalesce(azul_status = ANY (ARRAY['EMITIDA'::text, 'CANCELADA'::text]), false) = (azul_awb IS NOT NULL)),
    ADD CONSTRAINT expedicoes_azul_cancelada_check
        CHECK (azul_status IS DISTINCT FROM 'CANCELADA'
               OR (azul_cancelada_em IS NOT NULL AND btrim(coalesce(azul_cancelada_motivo, '')) <> ''));
