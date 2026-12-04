-- Reativar pedido cancelado pela tela (04/12/2026).
--
-- Até aqui a reativação só se fazia na sessão, com UPDATE manual e auditoria
-- sem autor (casos 24818, 25081, 25710). Esta função é a única porta: a rota
-- /api/orcamentos/reativar-cancelado só a chama, com a sessão de quem clicou,
-- e por isso o audit.logs_v2 grava o autor.
--
-- Regra (decisão do Everton, 04/12/2026):
--   - permissão propostas.reativar_cancelado, conferida AQUI dentro e sem o
--     atalho de usuarios.is_admin (super adm, curinga '*' ou a chave no perfil);
--   - só pedido CANCELADO, que não seja complemento e sem is_prd_aprovado;
--   - sem dinheiro em forma nenhuma, inclusive cancelado: pagamentos_v2,
--     pagamentos, boletos, movimento_credito (pedido, origem ou destino),
--     conta_corrente_pendencias, devolucoes_pagamento, recebimentos_chave_pix,
--     notas_fiscais, notas_fiscais_pagamentos e notas_servico. Recusa dizendo
--     o que encontrou;
--   - sem produção, volume nem expedição (qualquer linha);
--   - volta ao status anterior ao cancelamento, lido da última linha do
--     audit.logs_v2 que levou o pedido a CANCELADO, desde que não haja mudança
--     de status depois dela; destino só NOVO ou NOVO_ARTE_APROVADA;
--   - motivo obrigatório (mínimo 5 caracteres), gravado na conversa do pedido
--     com o autor; quem e quando ficam no audit.logs_v2.
-- Não mexe em cobrança, crédito, arte nem itens. Não muda o cancelamento.
--
-- Retorna jsonb: { ok, code, message, status_anterior?, status_novo?, encontrado? }.
-- Recusa não grava nada.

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

  -- 3. Dinheiro, em qualquer forma e status.
  select count(*) into v_n from public.pagamentos_v2 where id_int = p_id_int;
  if v_n > 0 then v_encontrado := v_encontrado || jsonb_build_object('item', 'cobrança(s)', 'qtd', v_n); end if;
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

revoke all on function public.reativar_pedido_cancelado(bigint, text) from public;
revoke all on function public.reativar_pedido_cancelado(bigint, text) from anon;
revoke all on function public.reativar_pedido_cancelado(bigint, text) from service_role;
grant execute on function public.reativar_pedido_cancelado(bigint, text) to authenticated;

-- Permissão no perfil Administrador (id 2). Idempotente.
update public.perfis
   set permissoes = permissoes || '["propostas.reativar_cancelado"]'::jsonb
 where id = 2 and not (permissoes ? 'propostas.reativar_cancelado');
