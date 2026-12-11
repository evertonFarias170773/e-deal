-- 20261211a_link_cliente_entrega_trava_cobranca
--
-- Portal do Imposition (link do cliente): troca de endereço de entrega só em
-- pedido no status NOVO e sem cobrança ativa. Regra do Everton, 11/12/2026.
-- Autorização nominal do Everton para esta migration.
--
-- HISTÓRICO: a primeira versão (aplicada às 10h24 de 11/12/2026, registrada
-- como 20261211132450) contava também a cobrança CANCELADA. Decisão do Everton
-- no mesmo dia: pedido NOVO com todas as cobranças canceladas conta como pedido
-- sem cobrança. Esta versão corrige isso (mesma autorização).
--
-- O portal chama link_cliente_definir_endereco_entrega nos dois caminhos:
--   'criar'                    -> endereço novo, por link_cliente_salvar_entrega
--                                 (sem EXECUTE para anon/authenticated: só por aqui);
--   'selecionar' / 'confirmar' -> endereço já cadastrado, UPDATE do vínculo.
-- A trava fica nos dois, aqui. Pedido fora de NOVO ou com qualquer linha em
-- pagamentos_v2 que não esteja CANCELADO é recusado com mensagem para o cliente
-- falar com o vendedor (HINT ENTREGA_BLOQUEADA_COBRANCA).
-- Confirmar o endereço que já está no pedido (retorno idempotente) não muda.
-- Nada mais muda: mesma assinatura, SECURITY DEFINER, search_path e grants.
--
-- Rollback: reaplicar a definição anterior (md5 eada87b2c6a7b3255b555bbf42e682a8),
-- que é esta mesma função sem os dois blocos "TRAVA DE COBRANÇA".

CREATE OR REPLACE FUNCTION public.link_cliente_definir_endereco_entrega(p_numero text, p_token text, p_acao text, p_endereco_id uuid, p_endereco jsonb, p_anterior jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
    v_link public.pedidos_links_cliente%ROWTYPE;
    v_prop public.propostas%ROWTYPE;
    v_depois public.propostas%ROWTYPE;
    v_endereco public.enderecos%ROWTYPE;
    v_portal jsonb;
    v_atual jsonb;
    v_exibido uuid;
    v_candidato jsonb;
    v_normalizado jsonb;
    v_gravado jsonb;
    v_quantidade integer;
    v_status text;
BEGIN
    IF p_acao IS NULL OR p_acao NOT IN ('selecionar', 'confirmar', 'criar')
       OR (p_acao = 'criar') IS DISTINCT FROM (p_endereco_id IS NULL) THEN
        RAISE EXCEPTION 'ação ou referência de endereço inválida';
    END IF;

    IF p_acao = 'criar' THEN
        -- TRAVA DE COBRANÇA (11/12/2026, regra do Everton): endereço novo só em
        -- pedido NOVO e sem cobrança ativa em pagamentos_v2 (cancelada não conta).
        -- Só com o link conferido; sem ele, segue para a recusa de sempre do gravador.
        IF p_numero ~ '^[1-9][0-9]*$' AND EXISTS (
            SELECT 1 FROM public.pedidos_links_cliente
             WHERE numero_pedido = p_numero AND token = p_token AND ativo IS TRUE) THEN
            -- Sem FOR UPDATE aqui: o gravador trava modelos e artes antes da proposta,
            -- e travar a proposta primeiro inverteria a ordem (risco de deadlock).
            SELECT status_interno INTO v_status FROM public.propostas
             WHERE id_int = p_numero::bigint;
            IF FOUND AND (upper(btrim(coalesce(v_status, ''))) <> 'NOVO'
                OR EXISTS (SELECT 1 FROM public.pagamentos_v2 WHERE id_int = p_numero::bigint
                            AND upper(coalesce(status, '')) <> 'CANCELADO')) THEN
                RAISE EXCEPTION 'Este pedido não permite mais trocar o endereço de entrega pelo link. Fale com o seu vendedor.'
                    USING HINT = 'ENTREGA_BLOQUEADA_COBRANCA';
            END IF;
        END IF;
        -- O gravador validado conserva a criação, o recebedor e o retry existentes.
        v_gravado := public.link_cliente_salvar_entrega(p_numero, p_token, p_endereco, p_anterior);
        v_portal := public.link_cliente_pedido(p_numero, p_token);
        IF v_portal->>'endereco_entrega_id' IS NULL
           OR v_portal->'endereco' IS DISTINCT FROM v_gravado->'endereco' THEN
            RAISE EXCEPTION 'endereço persistido diverge do solicitado';
        END IF;
        RETURN v_gravado || jsonb_build_object('endereco_id', v_portal->'endereco_entrega_id',
                                              'enderecos_entrega', v_portal->'enderecos_entrega');
    END IF;

    SELECT * INTO STRICT v_link FROM public.pedidos_links_cliente
     WHERE numero_pedido = p_numero AND token = p_token AND ativo IS TRUE FOR UPDATE;
    IF p_numero !~ '^[1-9][0-9]*$'
       OR (v_link.id_int IS NOT NULL AND v_link.id_int::text <> p_numero) THEN
        RAISE EXCEPTION 'link incompatível com o pedido';
    END IF;
    PERFORM id FROM public.pedidos_modelos WHERE id_int = p_numero::bigint ORDER BY id FOR UPDATE;
    PERFORM id FROM public.pedidos_artes WHERE id_int = p_numero::bigint ORDER BY id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'pedido sem registro de arte'; END IF;
    SELECT * INTO STRICT v_prop FROM public.propostas WHERE id_int = p_numero::bigint FOR UPDATE;
    IF v_prop.id_cliente IS NULL THEN RAISE EXCEPTION 'pedido sem cliente'; END IF;

    v_portal := public.link_cliente_pedido(p_numero, p_token);
    IF upper(btrim(coalesce(nullif(v_portal->'pedido'->>'frete_escolhido', ''),
        v_portal->'frete'->>'servico', ''))) LIKE 'RETIR%' THEN
        RAISE EXCEPTION 'retirada não utiliza endereço de entrega';
    END IF;
    v_atual := v_portal->'endereco';
    v_exibido := (v_portal->>'endereco_entrega_id')::uuid;
    IF p_acao = 'confirmar' AND v_exibido IS DISTINCT FROM p_endereco_id THEN
        RAISE EXCEPTION 'o endereço mudou; reabra o link antes de salvar';
    END IF;

    SELECT e.* INTO v_endereco FROM public.enderecos e
     WHERE e.id = p_endereco_id
       AND (e.id_cliente = v_prop.id_cliente OR (
            p_acao = 'confirmar' AND e.id = v_exibido
            AND e.id::text = v_prop.id_endereco_ent
            AND v_atual->'do_cadastro' = 'false'::jsonb
       ))
       AND (COALESCE(e.obs, '') NOT LIKE 'portal-entrega-pedido:%'
            OR e.id::text = v_prop.id_endereco_ent)
     FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'endereço indisponível para este pedido'; END IF;

    -- O endereço de outro cadastro já vinculado só segue pelo recibo idempotente.
    IF v_endereco.id_cliente IS DISTINCT FROM v_prop.id_cliente
       AND (v_atual IS DISTINCT FROM p_anterior
            OR (v_atual - 'do_cadastro') IS DISTINCT FROM p_endereco) THEN
        RAISE EXCEPTION 'o endereço mudou; reabra o link antes de salvar';
    END IF;

    v_candidato := jsonb_build_object(
        'recebedor', v_endereco.recebedor, 'cpf_recebedor', v_endereco.cpf_recebedor,
        'cep', v_endereco.cep, 'endereco', v_endereco.endereco, 'numero', v_endereco.numero,
        'complemento', v_endereco.complemento, 'bairro', v_endereco.bairro,
        'cidade', v_endereco.cidade, 'uf', v_endereco.uf);
    IF v_candidato IS DISTINCT FROM p_endereco THEN
        RAISE EXCEPTION 'o endereço mudou; reabra o link antes de salvar';
    END IF;
    SELECT jsonb_object_agg(chave, CASE WHEN chave IN ('cep', 'cpf_recebedor')
               THEN regexp_replace(coalesce(valor, ''), '[^0-9]', '', 'g')
               ELSE regexp_replace(coalesce(valor, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g') END)
      INTO v_normalizado FROM jsonb_each_text(v_candidato) AS campos(chave, valor);
    PERFORM public.link_cliente_validar_endereco_entrega(v_normalizado);

    IF v_prop.id_endereco_ent = p_endereco_id::text AND v_exibido = p_endereco_id
       AND (v_atual - 'do_cadastro') = p_endereco THEN
        RETURN jsonb_build_object('ok', true, 'numero', p_numero, 'endereco', v_atual, 'endereco_id', p_endereco_id,
                                  'enderecos_entrega', v_portal->'enderecos_entrega');
    END IF;
    IF EXISTS (SELECT 1 FROM public.pedidos_artes WHERE id_int = p_numero::bigint AND (
        entrega_dados = 'APROVADO'
        OR observacoes->'confirmacoes_portal'->'entrega' = 'true'::jsonb
        OR observacoes->'confirmacoes_portal'->'finalizado' = 'true'::jsonb
    )) THEN RAISE EXCEPTION 'use Alterar antes de modificar a entrega'; END IF;
    IF v_atual IS DISTINCT FROM coalesce(p_anterior, 'null'::jsonb) THEN
        RAISE EXCEPTION 'o endereço mudou; reabra o link antes de salvar';
    END IF;
    -- TRAVA DE COBRANÇA (11/12/2026): a mesma do caminho 'criar'. Fica depois do
    -- retorno idempotente acima, então confirmar o endereço que já está no pedido
    -- continua respondendo ok; só a troca é recusada. v_prop está travado (FOR UPDATE).
    IF upper(btrim(coalesce(v_prop.status_interno, ''))) <> 'NOVO'
       OR EXISTS (SELECT 1 FROM public.pagamentos_v2 WHERE id_int = p_numero::bigint
                   AND upper(coalesce(status, '')) <> 'CANCELADO') THEN
        RAISE EXCEPTION 'Este pedido não permite mais trocar o endereço de entrega pelo link. Fale com o seu vendedor.'
            USING HINT = 'ENTREGA_BLOQUEADA_COBRANCA';
    END IF;

    UPDATE public.propostas SET id_endereco_ent = p_endereco_id::text WHERE id_int = p_numero::bigint;
    GET DIAGNOSTICS v_quantidade = ROW_COUNT;
    IF v_quantidade <> 1 THEN RAISE EXCEPTION 'vínculo do endereço não confirmado'; END IF;
    SELECT * INTO STRICT v_depois FROM public.propostas WHERE id_int = p_numero::bigint;
    IF (to_jsonb(v_depois) - ARRAY['id_endereco_ent','updated_at'])
       IS DISTINCT FROM (to_jsonb(v_prop) - ARRAY['id_endereco_ent','updated_at']) THEN
        RAISE EXCEPTION 'a atualização afetaria outros dados do pedido; procure o atendimento';
    END IF;

    v_portal := public.link_cliente_pedido(p_numero, p_token);
    v_gravado := v_portal->'endereco';
    IF v_depois.id_endereco_ent IS DISTINCT FROM p_endereco_id::text
       OR (v_portal->>'endereco_entrega_id')::uuid IS DISTINCT FROM p_endereco_id
       OR (v_gravado - 'do_cadastro') IS DISTINCT FROM p_endereco THEN
        RAISE EXCEPTION 'endereço persistido diverge do solicitado';
    END IF;
    RETURN jsonb_build_object('ok', true, 'numero', p_numero, 'endereco', v_gravado, 'endereco_id', p_endereco_id,
                              'enderecos_entrega', v_portal->'enderecos_entrega');
END;
$function$;
