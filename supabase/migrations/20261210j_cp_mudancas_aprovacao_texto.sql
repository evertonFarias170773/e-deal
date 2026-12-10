-- 20261210j_cp_mudancas_aprovacao_texto (Contas a Pagar, etapa 1, P6 - correcao)
--
-- Achado na prova A02 (10/12/2026): em cp__mudancas_aprovacao (20261210i), "r := r || 'valor total'"
-- com r text[] faz o Postgres ler o literal como array ("malformed array literal: valor total"). Com
-- isso, salvar um titulo APROVADO mudando empresa, fornecedor, valor total, forma de pagamento ou
-- quantidade de parcelas dava erro e nada era gravado (o titulo continuava aprovado, sem a mudanca).
-- Correcao: os literais passam a ::text. Mesmo corpo, mesma assinatura, mesmo ACL.

SET LOCAL lock_timeout = '5s';

CREATE OR REPLACE FUNCTION public.cp__mudancas_aprovacao(a jsonb, b jsonb)
RETURNS text[]
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
  r text[] := '{}';
  v_campo record;
BEGIN
  IF a->'empresa_id' IS DISTINCT FROM b->'empresa_id' THEN r := r || 'empresa'::text; END IF;
  IF a->'fornecedor_id' IS DISTINCT FROM b->'fornecedor_id' THEN r := r || 'fornecedor'::text; END IF;
  IF (a->>'valor_total')::numeric IS DISTINCT FROM (b->>'valor_total')::numeric THEN r := r || 'valor total'::text; END IF;
  IF a->'forma_pagamento' IS DISTINCT FROM b->'forma_pagamento' THEN r := r || 'forma de pagamento'::text; END IF;
  IF jsonb_array_length(coalesce(a->'parcelas', '[]')) IS DISTINCT FROM jsonb_array_length(coalesce(b->'parcelas', '[]')) THEN
    r := r || 'quantidade de parcelas'::text;
  END IF;
  FOR v_campo IN
    SELECT * FROM (VALUES ('vencimento'::text, 'vencimento'::text, false), ('valor', 'valor da parcela', true),
                          ('desconto', 'desconto', true), ('acrescimo', 'acréscimo', true),
                          ('codigo_barras', 'código de barras', false), ('pix_copia_cola', 'PIX', false)) AS c(chave, rotulo, numerico)
  LOOP
    IF EXISTS (
      SELECT 1
        FROM jsonb_array_elements(coalesce(a->'parcelas', '[]')) x
        JOIN jsonb_array_elements(coalesce(b->'parcelas', '[]')) y ON (x->>'numero') = (y->>'numero')
       WHERE CASE WHEN v_campo.numerico THEN (x->>v_campo.chave)::numeric IS DISTINCT FROM (y->>v_campo.chave)::numeric
                  ELSE (x->>v_campo.chave) IS DISTINCT FROM (y->>v_campo.chave) END
    ) THEN
      r := r || v_campo.rotulo;
    END IF;
  END LOOP;
  RETURN r;
END;
$$;

-- ROLLBACK: reaplicar cp__mudancas_aprovacao de 20261210i_cp_aprovacao (com o defeito).
