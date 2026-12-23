-- ============================================================================
-- exp_trava_frete_despacho: CEP de entrega diferente do cotado exige recotar
-- 23/12/2026 - decisao do dono (casos 26918, 26638 e 26646).
--
-- O QUE ACONTECIA
--   A trava ja pedia a recotacao quando o CEP de entrega nao era o cotado, mas a
--   liberacao de ADM passava por cima: o pedido saia sem ninguem saber o frete
--   para o CEP certo.
--
-- O QUE MUDA (so em CIF, so com CEP diferente do cotado)
--   1. Sem recotacao para o CEP de entrega: bloqueia sempre, com ou sem liberacao.
--      O retorno leva `exige_recotacao`, e a tela esconde o botao de liberar.
--   2. A liberacao de ADM so vale se foi dada DEPOIS da primeira recotacao para
--      esse CEP. A dada antes nao vale: cancela e libera de novo.
--   3. Recotado, mas sem preco para o transporte escolhido: o ADM pode liberar
--      (senao o pedido ficaria sem saida), com mensagem propria.
--
-- O QUE NAO MUDA
--   CEP igual com transporte diferente, limite de R$ 4,00, valor a mais liberado
--   por ADM, retirada no balcao de pedido CIF, RETIRA, FOB, pedido sem cotacao.
--   Assinatura, STABLE, SECURITY DEFINER, search_path e grants (CREATE OR REPLACE
--   preserva a ACL). Nenhuma linha de tabela e alterada, e pedido ja despachado
--   nao e reavaliado (a trigger so age ao marcar o despacho).
--
-- DESFAZER: rodar so o CREATE OR REPLACE FUNCTION de
--   20260928_trava_despacho_liberacao_mesma_transacao.sql (sem o bloco DO de la).
-- ============================================================================

DO $guard$
DECLARE
  v_md5 text;
BEGIN
  SELECT md5(p.prosrc) INTO v_md5
    FROM pg_proc p
   WHERE p.oid = 'public.exp_trava_frete_despacho(bigint,text,text,text)'::regprocedure;

  IF v_md5 IS DISTINCT FROM 'e1936809e7ebb7a5e57e70dcfdcc688a' THEN
    RAISE EXCEPTION 'exp_trava_frete_despacho: corpo vivo (md5 %) difere do conferido em 23/12/2026; reconfira antes de aplicar', v_md5;
  END IF;
END
$guard$;

CREATE OR REPLACE FUNCTION public.exp_trava_frete_despacho(p_id_int bigint, p_cep_destino text, p_tipo_frete text, p_modalidade text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  c_limite_centavos constant integer := 400;
  v_prop        record;
  v_modalidade  text;
  v_ref_cep     text;
  v_ref_servico text;
  v_ref_tipo    text;
  v_cep_dest    text := nullif(regexp_replace(coalesce(p_cep_destino, ''), '\D', '', 'g'), '');
  v_tipo        text := nullif(upper(btrim(coalesce(p_tipo_frete, ''))), '');
  v_cep_mudou   boolean := false;
  v_transp_mudou boolean := false;
  v_frete       numeric;
  v_consulta    record;
  v_opcao       jsonb;
  v_valor       numeric;
  v_dif_cent    integer;
  v_lib         record;
  v_lib_id      bigint;
  v_recotado_em timestamptz;
  v_base        jsonb;
BEGIN
  SELECT id_int, modalidade_frete, valor_frete, id_int_pedido_principal
    INTO v_prop
    FROM public.propostas WHERE id_int = p_id_int;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('bloqueia', false, 'situacao', 'SEM_PROPOSTA');
  END IF;

  v_modalidade := upper(coalesce(nullif(btrim(p_modalidade), ''),
    (SELECT modalidade_frete FROM public.expedicoes WHERE id_int = p_id_int),
    v_prop.modalidade_frete, ''));
  IF v_modalidade <> 'CIF' THEN
    RETURN jsonb_build_object('bloqueia', false, 'situacao', 'FORA_DE_CIF');
  END IF;

  SELECT cep, servico INTO v_ref_cep, v_ref_servico
    FROM public.expedicao_recotacoes WHERE id_int = p_id_int
   ORDER BY aplicado_em DESC LIMIT 1;
  IF NOT FOUND THEN
    SELECT cep, servico INTO v_ref_cep, v_ref_servico
      FROM public.cotacao_frete WHERE id_int = p_id_int AND escolhido = true
     LIMIT 1;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('bloqueia', false, 'situacao', 'SEM_COTACAO');
    END IF;
  END IF;

  v_ref_cep := nullif(regexp_replace(coalesce(v_ref_cep, ''), '\D', '', 'g'), '');
  v_ref_tipo := public.exp__tipo_frete_do_texto(v_ref_servico);
  IF v_ref_tipo NOT IN ('CORREIOS', 'MOTOBOY', 'TRANSPORTADORA') THEN
    v_ref_tipo := NULL;
  END IF;

  v_cep_mudou := v_ref_cep IS NOT NULL AND v_cep_dest IS NOT NULL AND v_ref_cep <> v_cep_dest;
  v_transp_mudou := v_ref_tipo IS NOT NULL AND v_tipo IS NOT NULL AND v_tipo <> v_ref_tipo;

  v_frete := round(coalesce(v_prop.valor_frete, 0), 2);
  v_base := jsonb_build_object(
    'cep_mudou', v_cep_mudou,
    'transporte_mudou', v_transp_mudou,
    'cep_cotado', v_ref_cep,
    'cep_destino', v_cep_dest,
    'transporte_cotado', v_ref_tipo,
    'frete_proposta', v_frete,
    'limite', c_limite_centavos / 100.0
  );

  IF NOT v_cep_mudou AND NOT v_transp_mudou THEN
    RETURN v_base || jsonb_build_object('bloqueia', false, 'situacao', 'SEM_DIVERGENCIA');
  END IF;

  SELECT id, consultado_em, opcoes INTO v_consulta
    FROM public.expedicao_recotacao_consultas
   WHERE id_int = p_id_int
     AND (v_cep_dest IS NULL OR cep = v_cep_dest)
   ORDER BY consultado_em DESC
   LIMIT 1;

  IF FOUND AND v_tipo IS NOT NULL THEN
    SELECT o INTO v_opcao
      FROM jsonb_array_elements(v_consulta.opcoes) o
     WHERE public.exp__tipo_frete_do_texto(coalesce(nullif(o->>'servico', ''), o->>'transportadora')) = v_tipo
       AND (o->>'valor') ~ '^-?[0-9]+(\.[0-9]+)?$'
     ORDER BY (upper(btrim(coalesce(o->>'servico', ''))) = upper(btrim(coalesce(v_ref_servico, '')))) DESC,
              (o->>'valor')::numeric ASC
     LIMIT 1;
  END IF;

  SELECT id, liberado_em, liberado_por_nome, motivo INTO v_lib
    FROM public.expedicao_despacho_liberacoes
   WHERE id_int = p_id_int AND (consumida_em IS NULL OR consumida_em = now()) AND revogada_em IS NULL;
  IF FOUND THEN
    v_base := v_base || jsonb_build_object('liberacao', jsonb_build_object(
      'id', v_lib.id, 'liberado_em', v_lib.liberado_em,
      'liberado_por_nome', v_lib.liberado_por_nome, 'motivo', v_lib.motivo));
  END IF;

  v_lib_id := v_lib.id;

  -- CEP de entrega diferente do cotado: a recotacao para o CEP certo e obrigatoria,
  -- e a liberacao de ADM so vale se foi dada depois dela (23/12/2026). Retirada no
  -- balcao fica fora: nao ha frete a cotar, e ela continua exigindo a liberacao.
  IF v_cep_mudou AND v_tipo IS DISTINCT FROM 'RETIRA_BALCAO' THEN
    SELECT min(consultado_em) INTO v_recotado_em
      FROM public.expedicao_recotacao_consultas
     WHERE id_int = p_id_int AND cep = v_cep_dest;
    IF v_recotado_em IS NULL THEN
      RETURN v_base || jsonb_build_object(
        'bloqueia', true,
        'situacao', 'PRECISA_RECOTAR',
        'precisa_recotar', true,
        'exige_recotacao', true,
        'mensagem', 'O CEP de entrega não é o CEP cotado: recote o frete para o CEP de entrega antes de despachar. A liberação de ADM não dispensa a recotação.');
    END IF;
    IF v_lib.liberado_em < v_recotado_em THEN
      v_lib_id := NULL;
    END IF;
  END IF;

  IF v_opcao IS NULL THEN
    RETURN v_base || jsonb_build_object(
      'bloqueia', v_lib_id IS NULL,
      'situacao', CASE WHEN v_lib_id IS NULL THEN 'PRECISA_RECOTAR' ELSE 'LIBERADO_ADM' END,
      'precisa_recotar', true,
      'mensagem', CASE WHEN v_recotado_em IS NULL
        THEN 'Recote o frete para o CEP de entrega antes de despachar.'
        ELSE 'A recotação para o CEP de entrega não trouxe preço para este transporte: escolha outro transporte ou peça a liberação de um ADM.' END);
  END IF;

  v_valor := round((v_opcao->>'valor')::numeric, 2);
  v_dif_cent := round((v_valor - v_frete) * 100)::integer;
  v_base := v_base || jsonb_build_object(
    'id_consulta', v_consulta.id,
    'consultado_em', v_consulta.consultado_em,
    'opcao', v_opcao,
    'valor_recotado', v_valor,
    'diferenca', v_dif_cent / 100.0);

  IF v_dif_cent <= c_limite_centavos THEN
    RETURN v_base || jsonb_build_object('bloqueia', false, 'situacao', 'DENTRO_DO_LIMITE');
  END IF;

  RETURN v_base || jsonb_build_object(
    'bloqueia', v_lib_id IS NULL,
    'situacao', CASE WHEN v_lib_id IS NULL THEN 'ACIMA_DO_LIMITE' ELSE 'LIBERADO_ADM' END,
    'mensagem', format('A recotação (R$ %s) passa R$ %s do frete da proposta (R$ %s): acima de R$ 4,00 só com liberação de ADM.',
      replace(to_char(v_valor, 'FM999999990.00'), '.', ','),
      replace(to_char(v_dif_cent / 100.0, 'FM999999990.00'), '.', ','),
      replace(to_char(v_frete, 'FM999999990.00'), '.', ',')));
END;
$function$;
