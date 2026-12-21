-- Reativar pedido cancelado: cobrança cancelada sem dinheiro não trava (21/12/2026).
--
-- Caso 24516 (Emily): a única cobrança era um PIX do C6 cancelado, nunca pago,
-- vencido em 06/11, e a regra de 04/12 (20261204a) recusava qualquer linha de
-- pagamentos_v2, até cancelada.
--
-- Regra nova (decisão do Everton, 21/12/2026): reativa quando todas as cobranças
-- estão canceladas e nenhuma teve dinheiro. Continua recusando:
--   - cobrança não cancelada;
--   - cobrança cancelada com paid_at, data_confirmacao ou confirmado;
--   - cobrança cancelada que ainda pode ser paga no banco: com linha digitável
--     (boleto), com checkout de cartão, ou com código no banco que não seja PIX
--     do C6 (empresas 1 e 3) já vencido. O Cancelar proposta não cancela no
--     banco, e só o PIX do C6 tem prazo curto e conhecido (3 dias);
--   - todo o resto como antes, em qualquer status: boletos, pagamentos do sistema
--     antigo, crédito, Conta Corrente, devolução, chave Pix, notas fiscais (NF-e,
--     NFS-e e vínculos), produção, expedição.
-- As cobranças canceladas continuam canceladas: a função não as toca.
-- Só troca o corpo da função; assinatura e permissões ficam como estão.

create or replace function public.reativar_pedido_cancelado(p_id_int bigint, p_motivo text)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  c_permissao constant text := 'propostas.reativar_cancelado';
  v_uid uuid := auth.uid();
  v_usuario record;
  v_perms jsonb;
  v_motivo text := btrim(coalesce(p_motivo, ''));
  v_prop record;
  v_encontrado jsonb := '[]'::jsonb;
  v_n bigint;
  v_cancel_id bigint;
  v_anterior text;
  v_depois bigint;
  v_gravadas int;
  v_autor text;
begin
  -- 1. Permissão.
  if v_uid is null then
    return jsonb_build_object('ok', false, 'code', 'NEGADO', 'message', 'Sessão inválida.');
  end if;
  select u.is_super_adm, u.id_perfil, u.nome_usuario, u.email into v_usuario
    from public.usuarios u where u.user_id = v_uid;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NEGADO', 'message', 'Usuário sem cadastro.');
  end if;
  if not coalesce(v_usuario.is_super_adm, false) then
    select p.permissoes into v_perms from public.perfis p where p.id = v_usuario.id_perfil and p.ativo = true;
    if v_perms is null or not (v_perms ? '*' or v_perms ? c_permissao) then
      return jsonb_build_object('ok', false, 'code', 'NEGADO',
        'message', 'Sem permissão para reativar pedido cancelado (' || c_permissao || ').');
    end if;
  end if;

  if length(v_motivo) < 5 then
    return jsonb_build_object('ok', false, 'code', 'PARAMETRO_INVALIDO', 'message', 'Descreva o motivo (mínimo 5 caracteres).');
  end if;

  -- 2. Pedido, travado até o fim da transação.
  select pr.id_int, pr.id_cliente, pr.status_interno, pr.is_prd_aprovado, pr.id_int_pedido_principal, pr.created_at
    into v_prop
    from public.propostas pr where pr.id_int = p_id_int
    for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NAO_ENCONTRADA', 'message', 'Pedido não encontrado.');
  end if;
  if upper(btrim(coalesce(v_prop.status_interno, ''))) <> 'CANCELADO' then
    return jsonb_build_object('ok', false, 'code', 'STATUS_INVALIDO',
      'message', format('O pedido #%s está %s; só pedido CANCELADO é reativado.', p_id_int, coalesce(v_prop.status_interno, 'sem status')));
  end if;
  if v_prop.id_int_pedido_principal is not null then
    return jsonb_build_object('ok', false, 'code', 'COMPLEMENTO',
      'message', format('O pedido #%s é complemento do pedido #%s. Complemento cancelado não é reativado por aqui.', p_id_int, v_prop.id_int_pedido_principal));
  end if;
  if coalesce(v_prop.is_prd_aprovado, false) then
    return jsonb_build_object('ok', false, 'code', 'PRODUCAO_ATIVA',
      'message', format('O pedido #%s consta liberado para a produção.', p_id_int));
  end if;

  -- 3. Dinheiro. Fora as cobranças (regra acima), qualquer linha trava, em qualquer status.
  -- Cobranças (regra de 21/12/2026): cancelada sem dinheiro não trava. Trava a
  -- que não está cancelada, a cancelada com recebimento registrado e a cancelada
  -- que ainda pode ser paga no banco (boleto, cartão, ou código no banco que não
  -- seja PIX do C6 já vencido; o PIX do C6 é cobrança imediata de 3 dias e o
  -- vencimento gravado é o fim dela).
  select count(*) into v_n from public.pagamentos_v2
   where id_int = p_id_int and upper(btrim(coalesce(status, ''))) <> 'CANCELADO';
  if v_n > 0 then v_encontrado := v_encontrado || jsonb_build_object('item', 'cobrança(s) não cancelada(s)', 'qtd', v_n); end if;
  select count(*) into v_n from public.pagamentos_v2
   where id_int = p_id_int and upper(btrim(coalesce(status, ''))) = 'CANCELADO'
     and (paid_at is not null or data_confirmacao is not null or coalesce(confirmado, false));
  if v_n > 0 then v_encontrado := v_encontrado || jsonb_build_object('item', 'cobrança(s) cancelada(s) com recebimento registrado', 'qtd', v_n); end if;
  select count(*) into v_n from public.pagamentos_v2
   where id_int = p_id_int and upper(btrim(coalesce(status, ''))) = 'CANCELADO'
     and paid_at is null and data_confirmacao is null and not coalesce(confirmado, false)
     and (nullif(btrim(coalesce(linha_digitavel, '')), '') is not null
          or nullif(btrim(coalesce(cartao_checkout_id, '')), '') is not null
          or nullif(btrim(coalesce(cartao_checkout_url, '')), '') is not null
          or (nullif(btrim(coalesce(cod_solicitacao_inter, '')), '') is not null
              and not (upper(btrim(coalesce(tipo_cobranca, ''))) = 'PIX'
                       and id_empresa in (1, 3)
                       and vencimento is not null
                       and vencimento < (now() at time zone 'America/Sao_Paulo')::date)));
  if v_n > 0 then v_encontrado := v_encontrado || jsonb_build_object('item', 'cobrança(s) cancelada(s) que ainda pode(m) estar ativa(s) no banco', 'qtd', v_n); end if;
  select count(*) into v_n from public.pagamentos where id_int = p_id_int;
  if v_n > 0 then v_encontrado := v_encontrado || jsonb_build_object('item', 'pagamento(s) do sistema antigo', 'qtd', v_n); end if;
  select count(*) into v_n from public.boletos where id_int = p_id_int;
  if v_n > 0 then v_encontrado := v_encontrado || jsonb_build_object('item', 'boleto(s)', 'qtd', v_n); end if;
  select count(*) into v_n from public.movimento_credito
    where id_int = p_id_int or id_int_origem = p_id_int or id_int_destino = p_id_int;
  if v_n > 0 then v_encontrado := v_encontrado || jsonb_build_object('item', 'movimento(s) de crédito', 'qtd', v_n); end if;
  select count(*) into v_n from public.conta_corrente_pendencias where id_int = p_id_int;
  if v_n > 0 then v_encontrado := v_encontrado || jsonb_build_object('item', 'pendência(s) de Conta Corrente', 'qtd', v_n); end if;
  select count(*) into v_n from public.devolucoes_pagamento where id_int = p_id_int;
  if v_n > 0 then v_encontrado := v_encontrado || jsonb_build_object('item', 'devolução(ões)', 'qtd', v_n); end if;
  select count(*) into v_n from public.recebimentos_chave_pix where id_int = p_id_int;
  if v_n > 0 then v_encontrado := v_encontrado || jsonb_build_object('item', 'recebimento(s) por chave Pix', 'qtd', v_n); end if;
  select count(*) into v_n from public.notas_fiscais where id_int = p_id_int;
  if v_n > 0 then v_encontrado := v_encontrado || jsonb_build_object('item', 'nota(s) fiscal(is)', 'qtd', v_n); end if;
  select count(*) into v_n from public.notas_fiscais_pagamentos where id_int = p_id_int;
  if v_n > 0 then v_encontrado := v_encontrado || jsonb_build_object('item', 'pagamento(s) de nota fiscal', 'qtd', v_n); end if;
  select count(*) into v_n from public.notas_servico where id_int = p_id_int;
  if v_n > 0 then v_encontrado := v_encontrado || jsonb_build_object('item', 'nota(s) de serviço', 'qtd', v_n); end if;

  if jsonb_array_length(v_encontrado) > 0 then
    return jsonb_build_object('ok', false, 'code', 'DINHEIRO_ENVOLVIDO',
      'message', format('O pedido #%s tem dinheiro envolvido e não é reativado por aqui: %s.', p_id_int,
        (select string_agg((e->>'qtd') || ' ' || (e->>'item'), ', ') from jsonb_array_elements(v_encontrado) e)),
      'encontrado', v_encontrado);
  end if;

  -- 4. Produção e expedição.
  select count(*) into v_n from public.propostas_os_setores where id_int = p_id_int;
  if v_n = 0 then select count(*) into v_n from public.producao_volumes where id_int = p_id_int; end if;
  if v_n > 0 then
    return jsonb_build_object('ok', false, 'code', 'PRODUCAO_ATIVA', 'message', format('O pedido #%s tem produção registrada.', p_id_int));
  end if;
  select count(*) into v_n from public.expedicoes where id_int = p_id_int;
  if v_n > 0 then
    return jsonb_build_object('ok', false, 'code', 'EXPEDICAO_REGISTRADA', 'message', format('O pedido #%s tem expedição registrada.', p_id_int));
  end if;

  -- 5. Status anterior: a última linha que levou a CANCELADO, sem mudança de status depois.
  select l.id, l.old_data->>'status_interno' into v_cancel_id, v_anterior
    from audit.logs_v2 l
   where l.schema_name = 'public' and l.table_name = 'propostas' and l.action = 'UPDATE'
     and l.occurred_at >= coalesce(v_prop.created_at, '-infinity'::timestamptz)
     and l.new_data->>'id_int' = p_id_int::text
     and l.changed_fields ? 'status_interno'
     and l.changed_fields->'status_interno'->>'new' = 'CANCELADO'
   order by l.id desc
   limit 1;
  if v_cancel_id is null then
    return jsonb_build_object('ok', false, 'code', 'SEM_AUDITORIA',
      'message', 'O status anterior ao cancelamento não foi encontrado na auditoria. Peça a reativação ao suporte.');
  end if;
  select count(*) into v_depois
    from audit.logs_v2 l
   where l.schema_name = 'public' and l.table_name = 'propostas' and l.action = 'UPDATE'
     and l.occurred_at >= coalesce(v_prop.created_at, '-infinity'::timestamptz)
     and l.new_data->>'id_int' = p_id_int::text
     and l.changed_fields ? 'status_interno'
     and l.id > v_cancel_id;
  if v_depois > 0 then
    return jsonb_build_object('ok', false, 'code', 'SEM_AUDITORIA',
      'message', 'O status mudou depois do cancelamento; o anterior não é seguro. Peça a reativação ao suporte.');
  end if;
  if coalesce(v_anterior, '') not in ('NOVO', 'NOVO_ARTE_APROVADA') then
    return jsonb_build_object('ok', false, 'code', 'DESTINO_NAO_PERMITIDO',
      'message', format('Este pedido estava em %s antes de cancelar. Peça a reativação ao suporte.', coalesce(v_anterior, 'status vazio')),
      'status_anterior', v_anterior);
  end if;

  -- 6. Gravação, com a trava no status cancelado.
  update public.propostas set status_interno = v_anterior
   where id_int = p_id_int and status_interno = v_prop.status_interno;
  get diagnostics v_gravadas = row_count;
  if v_gravadas <> 1 then
    raise exception 'reativar_pedido_cancelado: esperado 1 linha, veio %', v_gravadas;
  end if;

  -- 7. Conversa do pedido, com autor e motivo.
  v_autor := coalesce(nullif(btrim(v_usuario.nome_usuario), ''), v_usuario.email, 'Usuário');
  insert into public.propostas_chat (id_int, id_cliente, mensagem, tipo, autor_uid, autor_nome, autor_email, setor, visivel_externo)
  values (p_id_int, v_prop.id_cliente,
          format('Pedido reativado de CANCELADO para %s por %s. Motivo: %s', v_anterior, v_autor, v_motivo),
          'SISTEMA', v_uid, v_autor, v_usuario.email, 'Comercial', false);

  return jsonb_build_object('ok', true, 'code', 'REATIVADO',
    'message', format('Pedido #%s reativado para %s.', p_id_int, v_anterior),
    'status_anterior', 'CANCELADO', 'status_novo', v_anterior);
end;
$function$;
