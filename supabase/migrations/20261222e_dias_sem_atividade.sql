-- 20261222e_dias_sem_atividade
--
-- Dias sem expediente no prazo de entrega (pedido do Everton, 22/12/2026).
-- 24/12/2026 e 31/12/2026 nao contam como dia util; dai em diante a diretoria
-- cuida dessas datas na tela Configuracoes > Dias sem expediente.
-- Muda, so para as datas cadastradas, a decisao de 08/09/2026 de contar 24/12.
--
-- O QUE FAZ
--   1. public.feriados aceita a abrangencia 'SEM_ATIVIDADE'.
--   2. public.soma_dias_uteis pula tambem essa abrangencia (antes so NACIONAL).
--   3. public.feriados_historico: toda mudanca na tabela (quem, quando, antes e
--      depois), gravada por gatilho, inclusive a feita fora da tela.
--   4. As tres portas de escrita da tela, so para o Super Administrador
--      (usuario_eh_super_administrador) e so para 'SEM_ATIVIDADE' em data futura:
--      dias_sem_expediente_incluir, _editar e _remover.
--   5. Inclui 24/12/2026 e 31/12/2026.
--
-- O QUE NAO FAZ
--   Nao altera OS existente: a data so e calculada quando a OS nasce.
--   Nao para a conferencia automatica de cobrancas: ela le so 'NACIONAL'
--   (src/features/cobrancas/services/feriado-nacional.server.ts).
--   Nao abre a tabela para nenhum perfil: a escrita direta por authenticated ja
--   era barrada pelo RLS (nenhuma politica permissiva) e perde tambem o privilegio.
--   Feriado nacional nao e criado, editado nem removido pelas funcoes.
--
-- ROLLBACK
--   drop function if exists public.dias_sem_expediente_incluir(date, date, text);
--   drop function if exists public.dias_sem_expediente_editar(bigint, date, text);
--   drop function if exists public.dias_sem_expediente_remover(bigint);
--   delete from public.feriados where abrangencia = 'SEM_ATIVIDADE';
--   drop trigger if exists feriados_historico_registrar on public.feriados;
--   drop function if exists public.feriados__registrar();
--   drop table if exists public.feriados_historico;
--   alter table public.feriados drop constraint feriados_abrangencia_check,
--     add constraint feriados_abrangencia_check check (abrangencia in ('NACIONAL','ESTADUAL','MUNICIPAL'));
--   grant insert, update, delete on public.feriados to authenticated;
--   e recriar soma_dias_uteis como em 20260908_fn_soma_dias_uteis.sql.

-- ---------------------------------------------------------------- abrangencia

alter table public.feriados
  drop constraint feriados_abrangencia_check,
  add constraint feriados_abrangencia_check
    check (abrangencia in ('NACIONAL', 'ESTADUAL', 'MUNICIPAL', 'SEM_ATIVIDADE'));

comment on table public.feriados is
  'Calendario do prazo de entrega em dias uteis. NACIONAL = feriado nacional (tambem para a conferencia automatica de cobrancas). SEM_ATIVIDADE = dia sem expediente da empresa (22/12/2026): so tira o dia do prazo de entrega, escrito pela tela Configuracoes > Dias sem expediente. uf e municipio ficam nulos nos dois.';

comment on column public.feriados.abrangencia is
  'NACIONAL, ESTADUAL, MUNICIPAL ou SEM_ATIVIDADE (dia sem expediente da empresa, 22/12/2026).';

-- ---------------------------------------------------------------- calculo

create or replace function public.soma_dias_uteis(data_base date, dias integer)
returns date
language plpgsql
stable
set search_path to 'pg_catalog', 'public'
as $function$
  declare
    v_data      date;
    v_restantes integer;
    v_voltas    integer := 0;
  begin
    -- Ausencia de prazo, em qualquer das formas. Zero entra aqui de proposito:
    -- ver "A REGRA DE ZERO" no cabecalho da migration 20260908.
    if data_base is null or dias is null or dias < 1 then
      return null;
    end if;

    v_data      := data_base;
    v_restantes := dias;

    while v_restantes > 0 loop
      v_data   := v_data + 1;
      v_voltas := v_voltas + 1;

      -- Guarda contra laco infinito. Nao ha calendario real que a alcance: sao
      -- 10 anos de dias corridos para um unico dia util pedido.
      if v_voltas > 3650 then
        raise exception 'soma_dias_uteis: laco excedeu 3650 dias a partir de % pedindo % dias uteis', data_base, dias;
      end if;

      -- isodow: 1=segunda ... 6=sabado, 7=domingo.
      -- SEM_ATIVIDADE (22/12/2026): dia sem expediente nao conta, como o feriado.
      if extract(isodow from v_data) < 6
         and not exists (
           select 1 from public.feriados f
            where f.data = v_data and f.abrangencia in ('NACIONAL', 'SEM_ATIVIDADE')
         )
      then
        v_restantes := v_restantes - 1;
      end if;
    end loop;

    return v_data;
  end;
  $function$;

-- ---------------------------------------------------------------- historico

create table public.feriados_historico (
  id bigint generated always as identity primary key,
  operacao text not null check (operacao in ('INSERT', 'UPDATE', 'DELETE')),
  id_feriado bigint not null,
  antes jsonb,
  depois jsonb,
  alterado_por uuid,
  alterado_por_nome text,
  alterado_em timestamptz not null default now()
);

create index feriados_historico_em_idx on public.feriados_historico (alterado_em desc);

comment on table public.feriados_historico is
  'Historico de public.feriados (22/12/2026): quem, quando, antes e depois. Gravado por gatilho; ninguem edita.';

create function public.feriados__registrar()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_nome text;
begin
  if tg_op = 'UPDATE' and to_jsonb(old) = to_jsonb(new) then
    return null;
  end if;
  select nullif(btrim(u.nome_usuario), '') into v_nome from public.usuarios u where u.user_id = v_uid;
  insert into public.feriados_historico (operacao, id_feriado, antes, depois, alterado_por, alterado_por_nome)
  values (
    tg_op,
    case when tg_op = 'DELETE' then old.id else new.id end,
    case when tg_op = 'INSERT' then null else to_jsonb(old) end,
    case when tg_op = 'DELETE' then null else to_jsonb(new) end,
    v_uid,
    coalesce(v_nome, case when v_uid is null then 'Sistema' end)
  );
  return null;
end;
$$;

revoke all on function public.feriados__registrar() from public, anon, authenticated;

create trigger feriados_historico_registrar
  after insert or update or delete on public.feriados
  for each row execute function public.feriados__registrar();

-- ---------------------------------------------------------------- acesso

-- Privilegios padrao do schema public dao ALL a anon e authenticated.
alter table public.feriados_historico enable row level security;
revoke all on table public.feriados_historico from public, anon, authenticated;
grant select on table public.feriados_historico to authenticated;
grant all on table public.feriados_historico to service_role;

create policy feriados_historico_ler on public.feriados_historico
  for select to authenticated using (public.usuario_eh_super_administrador());

revoke insert, update, delete on table public.feriados from authenticated;

-- ---------------------------------------------------------------- escrita

create function public.dias_sem_expediente_incluir(p_de date, p_ate date, p_motivo text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_ate date := coalesce(p_ate, p_de);
  v_motivo text := btrim(coalesce(p_motivo, ''));
  v_incluidos jsonb;
  v_n integer;
begin
  if not coalesce(public.usuario_eh_super_administrador(), false) then
    raise exception 'Só o Super Administrador cuida dos dias sem expediente.' using errcode = '42501';
  end if;
  if p_de is null then
    raise exception 'Informe a data.' using errcode = '22023';
  end if;
  if length(v_motivo) < 3 or length(v_motivo) > 120 then
    raise exception 'Informe o motivo (de 3 a 120 caracteres).' using errcode = '22023';
  end if;
  if v_ate < p_de then
    raise exception 'A data final vem antes da inicial.' using errcode = '22023';
  end if;
  if p_de <= v_hoje then
    raise exception 'Só dá para incluir datas futuras.' using errcode = '22023';
  end if;
  if v_ate - p_de > 59 then
    raise exception 'O período vai até 60 dias.' using errcode = '22023';
  end if;

  -- Sabado, domingo, feriado nacional e dia ja cadastrado ficam de fora: ja nao contam.
  with novos as (
    insert into public.feriados (data, descricao, abrangencia)
    select d::date, v_motivo, 'SEM_ATIVIDADE'
      from generate_series(p_de::timestamp, v_ate::timestamp, interval '1 day') d
     where extract(isodow from d) < 6
       and not exists (
         select 1 from public.feriados f
          where f.data = d::date and f.abrangencia in ('NACIONAL', 'SEM_ATIVIDADE')
       )
    on conflict do nothing
    returning data
  )
  select coalesce(jsonb_agg(data order by data), '[]'::jsonb), count(*) into v_incluidos, v_n from novos;

  if v_n = 0 then
    raise exception 'Nenhum dia incluído: as datas já são fim de semana, feriado nacional ou dia sem expediente.' using errcode = '22023';
  end if;
  return jsonb_build_object('ok', true, 'incluidos', v_incluidos, 'fora', (v_ate - p_de + 1) - v_n);
end;
$$;

create function public.dias_sem_expediente_editar(p_id bigint, p_data date, p_motivo text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_motivo text := btrim(coalesce(p_motivo, ''));
  v_atual public.feriados%rowtype;
begin
  if not coalesce(public.usuario_eh_super_administrador(), false) then
    raise exception 'Só o Super Administrador cuida dos dias sem expediente.' using errcode = '42501';
  end if;
  select * into v_atual from public.feriados where id = p_id and abrangencia = 'SEM_ATIVIDADE' for update;
  if not found then
    raise exception 'Dia sem expediente não encontrado. Atualize a tela.' using errcode = 'P0002';
  end if;
  if v_atual.data <= v_hoje or p_data is null or p_data <= v_hoje then
    raise exception 'Só dá para editar datas futuras.' using errcode = '22023';
  end if;
  if length(v_motivo) < 3 or length(v_motivo) > 120 then
    raise exception 'Informe o motivo (de 3 a 120 caracteres).' using errcode = '22023';
  end if;
  if p_data <> v_atual.data and (
       extract(isodow from p_data) > 5
       or exists (
         select 1 from public.feriados f
          where f.data = p_data and f.id <> p_id and f.abrangencia in ('NACIONAL', 'SEM_ATIVIDADE')
       )) then
    raise exception 'A nova data já é fim de semana, feriado nacional ou dia sem expediente.' using errcode = '22023';
  end if;
  update public.feriados set data = p_data, descricao = v_motivo where id = p_id;
  return jsonb_build_object('ok', true);
end;
$$;

create function public.dias_sem_expediente_remover(p_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_data date;
begin
  if not coalesce(public.usuario_eh_super_administrador(), false) then
    raise exception 'Só o Super Administrador cuida dos dias sem expediente.' using errcode = '42501';
  end if;
  select data into v_data from public.feriados where id = p_id and abrangencia = 'SEM_ATIVIDADE' for update;
  if not found then
    raise exception 'Dia sem expediente não encontrado. Atualize a tela.' using errcode = 'P0002';
  end if;
  if v_data <= v_hoje then
    raise exception 'Só dá para remover datas futuras.' using errcode = '22023';
  end if;
  delete from public.feriados where id = p_id;
  return jsonb_build_object('ok', true);
end;
$$;

comment on function public.dias_sem_expediente_incluir(date, date, text) is
  'Tela Configuracoes > Dias sem expediente (22/12/2026): inclui um dia ou periodo futuro. So Super Administrador.';
comment on function public.dias_sem_expediente_editar(bigint, date, text) is
  'Tela Configuracoes > Dias sem expediente (22/12/2026): troca data e motivo de um dia futuro. So Super Administrador.';
comment on function public.dias_sem_expediente_remover(bigint) is
  'Tela Configuracoes > Dias sem expediente (22/12/2026): remove um dia futuro. So Super Administrador.';

revoke all on function public.dias_sem_expediente_incluir(date, date, text) from public, anon;
revoke all on function public.dias_sem_expediente_editar(bigint, date, text) from public, anon;
revoke all on function public.dias_sem_expediente_remover(bigint) from public, anon;
grant execute on function public.dias_sem_expediente_incluir(date, date, text) to authenticated;
grant execute on function public.dias_sem_expediente_editar(bigint, date, text) to authenticated;
grant execute on function public.dias_sem_expediente_remover(bigint) to authenticated;

-- ---------------------------------------------------------------- as duas datas

insert into public.feriados (data, descricao, abrangencia) values
  ('2026-12-24', 'Véspera de Natal', 'SEM_ATIVIDADE'),
  ('2026-12-31', 'Véspera de Ano-Novo', 'SEM_ATIVIDADE');

-- ---------------------------------------------------------------- conferencia

do $$
declare
  v date;
begin
  v := public.soma_dias_uteis('2026-12-23', 1);
  if v is distinct from date '2026-12-28' then
    raise exception 'SAIDA: soma_dias_uteis(2026-12-23, 1) deveria ser 2026-12-28, veio %', v;
  end if;
  v := public.soma_dias_uteis('2026-12-30', 1);
  if v is distinct from date '2027-01-04' then
    raise exception 'SAIDA: soma_dias_uteis(2026-12-30, 1) deveria ser 2027-01-04, veio %', v;
  end if;
  v := public.soma_dias_uteis('2026-09-04', 1);
  if v is distinct from date '2026-09-08' then
    raise exception 'SAIDA: soma_dias_uteis(2026-09-04, 1) deveria ser 2026-09-08, veio %', v;
  end if;
end;
$$;
