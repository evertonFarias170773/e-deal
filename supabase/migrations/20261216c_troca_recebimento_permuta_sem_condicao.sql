-- ============================================================================
-- 20261216c_troca_recebimento_permuta_sem_condicao.sql
--
-- Troca de forma de recebimento (20261216b): a E-Permuta deixa de pedir
-- condição de pagamento (pedido do Everton, 16/12/2026, caso 26187): permuta
-- não tem prazo. A cobrança nasce A_VENCER, sem condição (forma_fatu,
-- forma_pgto, id_modelo_cobranca e p_* nulos) e SEM VENCIMENTO, e segue para a
-- liberação e a Conferência como hoje (a confirmação do financeiro quita a
-- E-Permuta: conferencia-nucleo, quitaNaLiberacao).
--
-- Vencimento nulo já existe em pagamentos_v2 (coluna aceita nulo; 156
-- E-FATURADO A_VENCER sem vencimento em 16/12) e não há rotina que vire
-- A_VENCER em VENCIDO pelo vencimento da cobrança.
--
-- Única mudança na função: o ramo E-PERMUTA. p_id_modelo_cobranca fica na
-- assinatura (mesma função, mesma ACL) e é ignorado. E-Crédito sem mudança.
--
-- create or replace sobre a mesma assinatura: a ACL de 20261216b continua
-- (o replace não mexe em privilégios); os grants abaixo só repetem o estado.
-- ============================================================================

create or replace function public.fin_troca_recebimento_faturado(
  p_id_origem uuid,
  p_destino text,
  p_motivo text,
  p_id_movimento bigint default null,
  p_id_modelo_cobranca uuid default null,
  p_titulos_baixados uuid[] default '{}'::uuid[]
)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_uid uuid := auth.uid();
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_motivo text := btrim(coalesce(p_motivo, ''));
  v_destino text := upper(replace(btrim(coalesce(p_destino, '')), '_', '-'));
  v_ids uuid[] := coalesce(p_titulos_baixados, '{}'::uuid[]);
  v_titulos uuid[];
  v_autor text;
  v_origem public.pagamentos_v2%rowtype;
  v_ref text;
  v_tipo text;
  v_status_prop text;
  v_legado integer;
  v_outras integer;
  v_pago record;
  v_aberto record;
  v_alheio uuid;
  v_baixados integer := 0;
  v_mov public.movimento_credito%rowtype;
  v_usado numeric;
  v_restante numeric;
  v_avulso numeric;
  v_valor numeric;
  v_nova_id uuid;
  v_nova_ref text;
  v_uso_id bigint;
  v_rotulo text;
  v_condicao text;
  v_forma text;
  v_linhas integer;
  v_txt_credito text := '';
  v_txt_titulos text;
begin
  -- 1. Quem.
  perform public.cc__assert_permissao(v_uid, 'conferencia.confirm');
  if v_destino = 'E-CREDITO' then
    perform public.cc__assert_permissao(v_uid, 'credito.usar');
  end if;
  select coalesce(nullif(btrim(nome_usuario), ''), 'Usuário') into v_autor
    from public.usuarios where user_id = v_uid;

  -- 2. Forma dos dados.
  if p_id_origem is null then
    raise exception 'TROCA_PARAMS: cobrança não informada';
  end if;
  if v_destino not in ('E-CREDITO', 'E-PERMUTA') then
    raise exception 'TROCA_DESTINO: a troca de forma de recebimento vale para E-Crédito ou E-Permuta';
  end if;
  if length(v_motivo) < 5 then
    raise exception 'TROCA_PARAMS: descreva o motivo (mínimo 5 caracteres)';
  end if;
  if v_destino = 'E-CREDITO' and p_id_movimento is null then
    raise exception 'TROCA_PARAMS: escolha o lançamento de crédito';
  end if;

  -- 3. A cobrança faturada, travada até o fim.
  select * into v_origem from public.pagamentos_v2 where id = p_id_origem for update;
  if not found then
    raise exception 'TROCA_NAO_ENCONTRADA: cobrança não encontrada';
  end if;
  v_ref := coalesce(nullif(btrim(v_origem.id_pagamento), ''), v_origem.id::text);
  v_tipo := upper(replace(btrim(coalesce(v_origem.tipo_cobranca, '')), '_', '-'));
  if v_tipo not in ('E-FATURADO', 'FATURADO', 'EFATURADO') then
    raise exception 'TROCA_ORIGEM: a cobrança % não é faturada', v_ref;
  end if;
  if upper(coalesce(v_origem.status, '')) not in ('A_VENCER', 'VENCIDO') or v_origem.paid_at is not null then
    raise exception 'TROCA_ORIGEM: a cobrança % não está em aberto (status %)', v_ref, coalesce(v_origem.status, 'vazio');
  end if;
  if v_origem.id_int is null or v_origem.id_cliente is null then
    raise exception 'TROCA_ORIGEM: a cobrança % não está ligada a um pedido e a um pagador', v_ref;
  end if;
  if v_origem.reserva_estado = 'RESERVA_ATIVA' or v_origem.id_pendencia is not null then
    raise exception 'TROCA_CONTA_CORRENTE: a cobrança % está vinculada à Conta Corrente', v_ref;
  end if;
  if v_origem.chave_reenvio is not null or v_origem.id_troca_frete is not null then
    raise exception 'TROCA_FORA_DA_PROPOSTA: a cobrança % é do frete do reenvio ou da troca de transportadora', v_ref;
  end if;
  if coalesce(v_origem.motivo_troca, '') not like 'TROCA EM ANDAMENTO%' then
    raise exception 'TROCA_SEM_MARCA: a troca de forma de recebimento só é feita pela tela da troca';
  end if;
  perform public.cc__assert_escopo_empresa(v_uid, v_origem.id_int);

  -- 4. O pedido: só leitura (nada é gravado em propostas).
  select upper(btrim(coalesce(status_interno, ''))) into v_status_prop
    from public.propostas where id_int = v_origem.id_int;
  if not found then
    raise exception 'TROCA_NAO_ENCONTRADA: pedido % não encontrado', v_origem.id_int;
  end if;
  if v_status_prop = 'CANCELADO' then
    raise exception 'TROCA_PROPOSTA_CANCELADA: o pedido % está cancelado', v_origem.id_int;
  end if;

  -- 5. Títulos da cobrança: os dela (id_pagamento) e os legados do pedido
  --    (sem id_pagamento), estes só quando a cobrança é a única faturada do
  --    pedido — a mesma regra de resolverCobrancaDoTitulo.
  select count(*) into v_legado
    from public.boletos b
   where b.id_int = v_origem.id_int
     and nullif(btrim(coalesce(b.id_pagamento, '')), '') is null
     and b.is_faturado is true;
  if v_legado > 0 then
    select count(*) into v_outras
      from public.pagamentos_v2 o
     where o.id_int = v_origem.id_int
       and o.id <> v_origem.id
       and upper(replace(btrim(coalesce(o.tipo_cobranca, '')), '_', '-'))
           in ('E-FATURADO', 'EFATURADO', 'FATURADO', 'E-RETRABALHO', 'E-PERMUTA', 'E-AMOSTRA');
    if v_outras > 0 then
      raise exception 'TROCA_VINCULO_AMBIGUO: o pedido % tem título antigo sem vínculo gravado e mais de uma cobrança faturada. Conferência manual.', v_origem.id_int;
    end if;
  end if;

  v_titulos := array(
    select b.id
      from public.boletos b
     where btrim(coalesce(b.id_pagamento, '')) = v_ref
        or (v_legado > 0
            and b.id_int = v_origem.id_int
            and nullif(btrim(coalesce(b.id_pagamento, '')), '') is null
            and b.is_faturado is true)
  );
  perform 1 from public.boletos b where b.id = any (v_titulos) for update;

  select b.parcela, b.total_parcelas, b.valor into v_pago
    from public.boletos b
   where b.id = any (v_titulos)
     and (b.paid_at is not null or upper(coalesce(b.status, '')) = 'PAID')
   order by b.parcela nulls first
   limit 1;
  if found then
    raise exception 'TROCA_TITULO_PAGO: o título %/% (R$ %) da cobrança % consta pago. A troca não vale.',
      coalesce(v_pago.parcela, 1), coalesce(v_pago.total_parcelas, 1), to_char(v_pago.valor, 'FM999999990.00'), v_ref;
  end if;

  select x into v_alheio
    from unnest(v_ids) as x
   where exists (select 1 from public.boletos b where b.id = x)
     and not (x = any (v_titulos))
   limit 1;
  if v_alheio is not null then
    raise exception 'TROCA_TITULO_ALHEIO: o título % não é da cobrança %', v_alheio, v_ref;
  end if;

  select b.parcela, b.total_parcelas into v_aberto
    from public.boletos b
   where b.id = any (v_titulos)
     and upper(coalesce(b.status, '')) <> 'CANCELADO'
     and not (b.id = any (v_ids))
   order by b.parcela nulls first
   limit 1;
  if found then
    raise exception 'TROCA_TITULO_EM_ABERTO: o título %/% da cobrança % continua em aberto no banco. Nada foi alterado.',
      coalesce(v_aberto.parcela, 1), coalesce(v_aberto.total_parcelas, 1), v_ref;
  end if;

  -- Os títulos que a rota baixou no banco saem da Carteira (os que o fluxo do
  -- Inter já excluiu não existem mais e não contam).
  update public.boletos b
     set status = 'CANCELADO'
   where b.id = any (v_ids)
     and b.id = any (v_titulos)
     and upper(coalesce(b.status, '')) <> 'CANCELADO'
     and b.paid_at is null;
  select count(*) into v_baixados
    from unnest(v_ids) as x
   where x = any (v_titulos);

  -- 6. A cobrança nova: mesmo pedido, valor e pagador.
  v_valor := round(v_origem.valor::numeric, 2);
  if v_valor is null or v_valor < 0.01 then
    raise exception 'TROCA_ORIGEM: a cobrança % não tem valor', v_ref;
  end if;

  if v_destino = 'E-CREDITO' then
    v_rotulo := 'E-Crédito';
    v_condicao := null;

    select * into v_mov from public.movimento_credito where id = p_id_movimento for update;
    if not found then
      raise exception 'TROCA_CREDITO_LANCAMENTO: lançamento de crédito #% não encontrado', p_id_movimento;
    end if;
    if v_mov.id_cliente is distinct from v_origem.id_cliente::bigint
       or upper(v_mov.tipo) <> 'CREDITO'
       or v_mov.id_pendencia is not null
       or v_mov.cancelado
       or coalesce(v_mov.tipo_evento, '') = 'ESTORNO' then
      raise exception 'TROCA_CREDITO_LANCAMENTO: o lançamento #% não é um crédito avulso deste cliente', p_id_movimento;
    end if;
    if exists (select 1 from public.movimento_credito e
                where e.id_movimento_ref = v_mov.id and e.tipo_evento = 'ESTORNO') then
      raise exception 'TROCA_CREDITO_LANCAMENTO: o lançamento #% foi estornado', p_id_movimento;
    end if;

    -- Mesma trava de mc_usar_credito_avulso: um consumo por cliente por vez.
    perform 1 from public.clientes where id_cliente = v_origem.id_cliente for update;

    select coalesce(sum(u.valor), 0) into v_usado
      from public.movimento_credito u
     where u.id_movimento_ref = v_mov.id
       and upper(u.tipo) = 'DEBITO'
       and u.cancelado = false;
    v_restante := round(v_mov.valor - v_usado, 2);
    if v_restante < v_valor then
      raise exception 'TROCA_CREDITO_INSUFICIENTE: o lançamento #% tem R$ % livres e a cobrança é de R$ %',
        v_mov.id, to_char(greatest(v_restante, 0), 'FM999999990.00'), to_char(v_valor, 'FM999999990.00');
    end if;

    select coalesce(sum(case when upper(tipo) = 'CREDITO' then valor when upper(tipo) = 'DEBITO' then -valor else 0 end), 0)
      into v_avulso
      from public.movimento_credito
     where id_cliente = v_origem.id_cliente
       and id_pendencia is null
       and cancelado = false;
    if round(v_avulso, 2) < v_valor then
      raise exception 'TROCA_CREDITO_INSUFICIENTE: o crédito avulso do cliente (sem as pendências de pedidos) é R$ % e a cobrança é de R$ %',
        to_char(greatest(v_avulso, 0), 'FM999999990.00'), to_char(v_valor, 'FM999999990.00');
    end if;

    insert into public.pagamentos_v2 (
      id_int, id_cliente, cliente, documento, valor, status, tipo_cobranca,
      empresa, id_empresa, os_ideal, atendente, descricao, vencimento, obs_v2,
      confirmado, forma_fatu, forma_pgto, id_modelo_cobranca,
      p_valor_entrada, p_qtd_parcelas, p_dias_pra_inicio, p_intervalo, paid_at
    ) values (
      v_origem.id_int, v_origem.id_cliente, v_origem.cliente, v_origem.documento,
      v_valor, 'PAID', 'E-CREDITO',
      v_origem.empresa, v_origem.id_empresa, v_origem.os_ideal, v_origem.atendente,
      format('Cobrança E-CREDITO da proposta #%s (troca da %s)', v_origem.id_int, v_ref),
      v_hoje, v_origem.obs_v2,
      false, null, null, null,
      null, null, null, null, now()
    ) returning id, id_pagamento into v_nova_id, v_nova_ref;

    insert into public.movimento_credito (
      id_cliente, id_int, valor, tipo, origem, observacao, created_by,
      tipo_evento, id_int_destino, id_pagamento_destino, id_movimento_ref, motivo_evento
    ) values (
      v_origem.id_cliente, v_origem.id_int, v_valor, 'DEBITO', 'SISTEMA',
      format('Crédito do lançamento #%s aplicado como pagamento da proposta #%s (troca da %s por %s), por %s.',
             v_mov.id, v_origem.id_int, v_ref, coalesce(v_nova_ref, v_nova_id::text), v_autor),
      v_uid, 'USO_PEDIDO', v_origem.id_int, v_nova_id, v_mov.id, 'USO_CREDITO_AVULSO'
    ) returning id into v_uso_id;

    v_txt_credito := format(' O valor saiu do crédito avulso #%s (%s), uso #%s; as pendências de outros pedidos não foram tocadas.',
                            v_mov.id, coalesce(nullif(btrim(v_mov.observacao), ''), 'sem observação'), v_uso_id);
  else
    -- Permuta não tem prazo: sem condição e sem vencimento.
    v_rotulo := 'E-Permuta';
    v_condicao := null;

    insert into public.pagamentos_v2 (
      id_int, id_cliente, cliente, documento, valor, status, tipo_cobranca,
      empresa, id_empresa, os_ideal, atendente, descricao, vencimento, obs_v2,
      confirmado, forma_fatu, forma_pgto, id_modelo_cobranca,
      p_valor_entrada, p_qtd_parcelas, p_dias_pra_inicio, p_intervalo, paid_at
    ) values (
      v_origem.id_int, v_origem.id_cliente, v_origem.cliente, v_origem.documento,
      v_valor, 'A_VENCER', 'E-PERMUTA',
      v_origem.empresa, v_origem.id_empresa, v_origem.os_ideal, v_origem.atendente,
      format('Cobrança E-PERMUTA da proposta #%s (troca da %s)', v_origem.id_int, v_ref),
      null, v_origem.obs_v2,
      false, null, null, null,
      null, null, null, null, null
    ) returning id, id_pagamento into v_nova_id, v_nova_ref;
  end if;

  v_nova_ref := coalesce(nullif(btrim(v_nova_ref), ''), v_nova_id::text);
  v_forma := case when v_condicao is not null then format('%s (%s)', v_rotulo, v_condicao) else v_rotulo end;

  -- 7. A faturada sai, só se ainda for a da marca.
  update public.pagamentos_v2
     set status = 'CANCELADO',
         motivo_cancela = format('Troca de forma de recebimento: substituída pela cobrança %s (%s). Motivo: %s', v_nova_ref, v_rotulo, v_motivo),
         motivo_troca = format('Trocada por %s, cobrança %s, por %s. Motivo: %s', v_forma, v_nova_ref, v_autor, v_motivo)
   where id = v_origem.id
     and status = v_origem.status
     and motivo_troca = v_origem.motivo_troca;
  get diagnostics v_linhas = row_count;
  if v_linhas <> 1 then
    raise exception 'TROCA_CONCORRENCIA: a cobrança % mudou durante a troca', v_ref;
  end if;

  -- 8. Histórico do pedido.
  v_txt_titulos := case when v_baixados = 0 then ' Sem título no banco.'
                        else format(' %s título(s) baixado(s) no banco antes da troca.', v_baixados) end;
  insert into public.propostas_chat (id_int, id_cliente, mensagem, tipo, autor_uid, autor_nome, setor, visivel_externo)
  values (
    v_origem.id_int, v_origem.id_cliente,
    format('Forma de recebimento trocada por %s: cobrança %s (Faturado) cancelada e substituída pela %s (%s), mesmo valor R$ %s.%s%s Nota fiscal mantida. Motivo: %s',
           v_autor, v_ref, v_nova_ref, v_forma, replace(to_char(v_valor, 'FM999999990.00'), '.', ','),
           v_txt_titulos, v_txt_credito, v_motivo),
    'SISTEMA', v_uid, v_autor, 'Financeiro', false
  );

  return jsonb_build_object(
    'id', v_nova_id,
    'id_pagamento', v_nova_ref,
    'antiga', v_ref,
    'rotulo', v_rotulo,
    'titulos_baixados', v_baixados,
    'id_uso_credito', v_uso_id
  );
end;
$function$;

revoke all on function public.fin_troca_recebimento_faturado(uuid, text, text, bigint, uuid, uuid[]) from public;
revoke all on function public.fin_troca_recebimento_faturado(uuid, text, text, bigint, uuid, uuid[]) from anon;
grant execute on function public.fin_troca_recebimento_faturado(uuid, text, text, bigint, uuid, uuid[]) to authenticated;
grant execute on function public.fin_troca_recebimento_faturado(uuid, text, text, bigint, uuid, uuid[]) to service_role;

-- Conferência depois de aplicar:
--   select p.prosecdef, p.proconfig, p.proacl from pg_proc p
--    where p.oid = 'public.fin_troca_recebimento_faturado(uuid, text, text, bigint, uuid, uuid[])'::regprocedure;
--   esperado: true, {search_path=public, pg_temp},
--             {postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}
