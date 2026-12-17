-- =============================================================================
-- LIMPEZA SEMANAL DE ARQUIVOS (17/12/2026) — autorizada pelo Everton
--
-- O que cria:
--   1. limpeza_arquivos_regras     — as regras aprovadas, cada uma em
--                                    'simulacao' ou 'apagar', com a trava.
--   2. limpeza_arquivos_execucoes  — o relatório de cada execução, por regra.
--   3. limpeza_arquivos_avaliar()  — a regra em SQL: devolve quantos arquivos,
--                                    quanto espaço e a lista do que sairia.
--   4. limpeza_arquivos_conferir_token() e limpeza_arquivos_tick() — o
--      agendador chama a Edge Function `limpeza-arquivos` pelo pg_net, com um
--      token guardado no Vault (`limpeza_arquivos_cron`).
--   5. pg_cron 'limpeza-arquivos-semanal': domingo 06:30 UTC = 03:30 Brasília.
--
-- Quem apaga é a Edge Function, pela API de arquivos (apagar a linha de
-- storage.objects pelo SQL deixaria o arquivo no disco). As duas regras nascem
-- em 'simulacao': registram o que apagariam e não apagam nada até o Everton
-- aprovar o relatório e a regra passar para 'apagar'.
--
-- Trava (por regra): mais de limite_arquivos (500) ou limite_bytes (2 GB) ->
-- não apaga nada daquela regra; registra 'parada_no_limite' com a lista.
--
-- ROLLBACK:
--   select cron.unschedule('limpeza-arquivos-semanal');
--   delete from vault.secrets where name = 'limpeza_arquivos_cron';
--   drop function if exists public.limpeza_arquivos_tick(text, boolean);
--   drop function if exists public.limpeza_arquivos_conferir_token(text);
--   drop function if exists public.limpeza_arquivos_avaliar(text, text[], integer);
--   drop table if exists public.limpeza_arquivos_execucoes;
--   drop table if exists public.limpeza_arquivos_regras;
-- =============================================================================

-- 1. Regras -------------------------------------------------------------------
create table if not exists public.limpeza_arquivos_regras (
  codigo           text primary key,
  descricao        text not null,
  ativa            boolean not null default false,
  modo             text not null default 'simulacao' check (modo in ('simulacao', 'apagar')),
  limite_arquivos  integer not null default 500 check (limite_arquivos > 0),
  limite_bytes     bigint  not null default 2147483648 check (limite_bytes > 0), -- 2 GB (GiB, a unidade do painel)
  aprovada_por     text,
  aprovada_em      timestamptz,
  atualizado_em    timestamptz not null default now()
);

comment on table public.limpeza_arquivos_regras is
  'Regras da limpeza semanal de arquivos (Edge Function limpeza-arquivos). modo=simulacao só registra.';

insert into public.limpeza_arquivos_regras (codigo, descricao, ativa, modo, aprovada_por, aprovada_em) values
  ('instaladores',
   'Instaladores dos agentes (agent-releases e agent-releases-historico-privado). Mantém os 2 Oficiais mais recentes, o último de Teste, o que cada manifesto .json aponta, toda versão usada por agente visto nos últimos 30 dias e, no histórico, o .msi mais recente. Não toca em .json nem em modelos/*.onnx.',
   true, 'simulacao', 'Everton', now()),
  ('amostras_sem_uso',
   'Amostras (amostras_renderizadas) repetidas ou de versão antiga que nenhuma tabela cita, criadas há mais de 30 dias.',
   true, 'simulacao', 'Everton', now())
on conflict (codigo) do nothing;

-- 2. Execuções ----------------------------------------------------------------
create table if not exists public.limpeza_arquivos_execucoes (
  id            bigint generated always as identity primary key,
  lote          uuid not null,
  origem        text not null check (origem in ('agendada', 'manual')),
  regra         text not null,
  modo          text not null check (modo in ('simulacao', 'apagar')),
  situacao      text not null check (situacao in ('simulacao', 'apagou', 'nada_a_apagar', 'parada_no_limite', 'erro')),
  arquivos      integer not null default 0,  -- candidatos (simulação/trava) ou apagados (apagou)
  bytes         bigint  not null default 0,
  lista         jsonb   not null default '[]'::jsonb, -- [{bucket,nome,bytes,criado_em,motivo}], até 1.000 itens
  lista_total   integer not null default 0,
  resumo        jsonb   not null default '{}'::jsonb, -- contagem e bytes por motivo e por pasta
  erro          text,
  iniciada_em   timestamptz not null default now(),
  terminada_em  timestamptz
);

create index if not exists limpeza_arquivos_execucoes_iniciada_idx
  on public.limpeza_arquivos_execucoes (iniciada_em desc);

comment on table public.limpeza_arquivos_execucoes is
  'Relatório da limpeza semanal de arquivos: uma linha por regra por execução. Leitura só Super Admin.';

-- RLS: leitura só Super Admin; escrita só service_role (que ignora RLS).
alter table public.limpeza_arquivos_regras    enable row level security;
alter table public.limpeza_arquivos_execucoes enable row level security;

revoke all on public.limpeza_arquivos_regras    from anon, authenticated;
revoke all on public.limpeza_arquivos_execucoes from anon, authenticated;
grant select on public.limpeza_arquivos_regras    to authenticated;
grant select on public.limpeza_arquivos_execucoes to authenticated;
grant all on public.limpeza_arquivos_regras    to service_role;
grant all on public.limpeza_arquivos_execucoes to service_role;

drop policy if exists limpeza_regras_super_admin_le on public.limpeza_arquivos_regras;
create policy limpeza_regras_super_admin_le on public.limpeza_arquivos_regras
  for select to authenticated using (public.usuario_eh_super_administrador());

drop policy if exists limpeza_execucoes_super_admin_le on public.limpeza_arquivos_execucoes;
create policy limpeza_execucoes_super_admin_le on public.limpeza_arquivos_execucoes
  for select to authenticated using (public.usuario_eh_super_administrador());

-- 3. A regra em SQL -----------------------------------------------------------
-- p_protegidos: nomes de arquivo que os manifestos .json apontam (a Edge
-- Function lê os manifestos e passa aqui). p_max: quantos itens a lista leva.
create or replace function public.limpeza_arquivos_avaliar(
  p_regra text,
  p_protegidos text[] default '{}',
  p_max integer default 1000
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v jsonb;
begin
  if p_regra = 'instaladores' then
    with o as (
      select ob.bucket_id, ob.name, coalesce((ob.metadata->>'size')::bigint, 0) sz, ob.created_at,
             substring(ob.name from 'v(\d+\.\d+\.\d+)\.msi$') ver
        from storage.objects ob
       where ob.bucket_id in ('agent-releases', 'agent-releases-historico-privado')
         and ob.name ~* '\.msi$'
         and position('/' in ob.name) = 0           -- nunca entra em modelos/ nem em subpasta
    ),
    usadas as (
      select distinct substring(a.versao from '^\d+\.\d+\.\d+') v
        from public.print_agents a
       where a.last_seen > now() - interval '30 days' and a.versao is not null
    ),
    canal as (
      select o.*,
             case when o.bucket_id = 'agent-releases-historico-privado' then 'historico'
                  when o.name like 'NewProdPiloto\_Oficial\_%' then 'oficial'
                  when o.name like 'NewProdPiloto\_Teste\_%' then 'teste'
                  else 'outro' end canal
        from o
    ),
    ord as (
      select c.*, row_number() over (
               partition by c.canal
               order by string_to_array(c.ver, '.')::int[] desc nulls last, c.created_at desc) n
        from canal c
    ),
    cand as (
      select ord.bucket_id bucket, ord.name nome, ord.sz bytes, ord.created_at criado_em,
             'instalador antigo (' || ord.canal || ')' motivo
        from ord
       where ord.ver is not null
         and not (ord.canal = 'oficial'   and ord.n <= 2)
         and not (ord.canal = 'teste'     and ord.n <= 1)
         and not (ord.canal = 'historico' and ord.n <= 1)
         and not (ord.name = any (coalesce(p_protegidos, '{}')))
         and ord.ver not in (select u.v from usadas u where u.v is not null)
    )
    select jsonb_build_object(
             'arquivos', count(*),
             'bytes', coalesce(sum(bytes), 0),
             'resumo', coalesce((select jsonb_object_agg(k, jsonb_build_object('arquivos', n, 'bytes', b))
                                   from (select motivo k, count(*) n, sum(bytes) b from cand group by 1) r), '{}'::jsonb),
             'itens', coalesce((select jsonb_agg(to_jsonb(x) order by x.bytes desc, x.nome)
                                  from (select * from cand order by bytes desc, nome limit p_max) x), '[]'::jsonb))
      into v
      from cand;

  elsif p_regra = 'amostras_sem_uso' then
    with refs as (
      select distinct regexp_replace(m[1], '\?.*$', '') p from (
        select regexp_matches(x, 'amostras_renderizadas/([^"''\s,\\]+)', 'g') m from (
          select pm.amostra_arte_base64 x from public.pedidos_modelos pm where pm.amostra_arte_base64 like '%amostras_renderizadas/%'
          union all select pm.verso_amostra_arte_base64 from public.pedidos_modelos pm where pm.verso_amostra_arte_base64 like '%amostras_renderizadas/%'
          union all select pp.amostra_arte_base64 from public.produtos_proposta pp where pp.amostra_arte_base64 like '%amostras_renderizadas/%'
          union all select r::text from public.imposition_tracedraw_revisoes r where r::text like '%amostras_renderizadas/%'
          union all select pa::text from public.pedidos_artes pa where pa::text like '%amostras_renderizadas/%'
        ) a
      ) b
    ),
    o as (
      select ob.name, coalesce((ob.metadata->>'size')::bigint, 0) sz, ob.created_at, ob.metadata->>'eTag' etag
        from storage.objects ob where ob.bucket_id = 'amostras_renderizadas'
    ),
    -- Repetida: mesmo conteúdo e tamanho; a cópia mais nova fica.
    dup as (
      select d.name from (
        select o.name, row_number() over (partition by o.etag, o.sz order by o.created_at desc) rn,
               count(*) over (partition by o.etag, o.sz) c
          from o where o.etag is not null) d
       where d.c > 1 and d.rn > 1
    ),
    -- Versão antiga: TraceDraw (pasta de versão que não é a última do modelo)
    -- e Vibe (não é a última do mesmo pedido, modelo e lado).
    td as (select o.name, split_part(o.name, '/', 5) modelo, split_part(o.name, '/', 6) ver, o.created_at from o where o.name like 'tracedraw/%'),
    tdl as (select distinct on (td.modelo) td.modelo, td.ver from td order by td.modelo, td.created_at desc),
    fl as (
      select f.name from (
        select o.name, row_number() over (
                 partition by substring(o.name from '^amostra_(frente|verso)_'),
                              substring(o.name from '_vibe_(\d+)_'),
                              substring(o.name from '_vibe_\d+_(\d+)_')
                 order by o.created_at desc) rn
          from o where o.name ~ '^amostra_(frente|verso)_vibe_\d+_\d+_') f
       where f.rn > 1
    ),
    ant as (select td.name from td join tdl using (modelo) where td.ver <> tdl.ver union select fl.name from fl),
    cand as (
      select 'amostras_renderizadas'::text bucket, o.name nome, o.sz bytes, o.created_at criado_em,
             case when o.name in (select name from dup) and o.name in (select name from ant) then 'repetida e versão antiga'
                  when o.name in (select name from dup) then 'repetida'
                  else 'versão antiga' end motivo
        from o
       where (o.name in (select name from dup) or o.name in (select name from ant))
         and o.created_at < now() - interval '30 days'
         and o.name not in (select r.p from refs r where r.p is not null)
    )
    select jsonb_build_object(
             'arquivos', count(*),
             'bytes', coalesce(sum(bytes), 0),
             'resumo', coalesce((select jsonb_object_agg(k, jsonb_build_object('arquivos', n, 'bytes', b))
                                   from (select motivo k, count(*) n, sum(bytes) b from cand group by 1) r), '{}'::jsonb),
             'itens', coalesce((select jsonb_agg(to_jsonb(x) order by x.bytes desc, x.nome)
                                  from (select * from cand order by bytes desc, nome limit p_max) x), '[]'::jsonb))
      into v
      from cand;

  else
    raise exception 'Regra de limpeza desconhecida: %', p_regra using errcode = 'P0001';
  end if;

  return v;
end;
$$;

revoke all on function public.limpeza_arquivos_avaliar(text, text[], integer) from public, anon, authenticated;
grant execute on function public.limpeza_arquivos_avaliar(text, text[], integer) to service_role;

-- 4. Token do agendador (Vault) e disparo ------------------------------------
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'limpeza_arquivos_cron') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'limpeza_arquivos_cron',
                                'Token do pg_cron para a Edge Function limpeza-arquivos');
  end if;
end $$;

create or replace function public.limpeza_arquivos_conferir_token(p_token text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(length(p_token) >= 32 and p_token = (
           select s.decrypted_secret from vault.decrypted_secrets s where s.name = 'limpeza_arquivos_cron'), false);
$$;

revoke all on function public.limpeza_arquivos_conferir_token(text) from public, anon, authenticated;
grant execute on function public.limpeza_arquivos_conferir_token(text) to service_role;

-- p_simulacao=true força simulação mesmo em regra com modo 'apagar'.
create or replace function public.limpeza_arquivos_tick(p_origem text default 'agendada', p_simulacao boolean default false)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token text;
  v_req bigint;
begin
  select s.decrypted_secret into strict v_token from vault.decrypted_secrets s where s.name = 'limpeza_arquivos_cron';
  select net.http_post(
           url := 'https://vwbtitjlpelrcnsytzqw.supabase.co/functions/v1/limpeza-arquivos',
           body := jsonb_build_object('origem', p_origem, 'simulacao', p_simulacao),
           headers := jsonb_build_object('Content-Type', 'application/json', 'x-limpeza-token', v_token),
           timeout_milliseconds := 120000)
    into v_req;
  return v_req;
end;
$$;

revoke all on function public.limpeza_arquivos_tick(text, boolean) from public, anon, authenticated;

-- 5. Agendamento: domingo 03:30 em Brasília (06:30 UTC) ------------------------
select cron.schedule('limpeza-arquivos-semanal', '30 6 * * 0', $$select public.limpeza_arquivos_tick('agendada', false)$$);
