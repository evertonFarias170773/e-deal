-- 20261220b_fretes_configuracao
--
-- Configuracao de frete pela diretoria, Fase 1 (20/12/2026). Autorizada uma
-- migration "so para isso" (tabela de configuracao, historico, margem gravada
-- na cotacao, permissao); esta e ela.
--
-- O QUE FAZ
--   1. public.fretes_config_servicos: um registro por fonte/servico de frete
--      (Correios SEDEX e PAC, Azul ECOMM/Standard/Expresso/Premium, VEPPO, Sao
--      Miguel, Motoboy, Unesul), com ligado/desligado e a margem em % (so onde
--      ha margem hoje: Azul e VEPPO). Valores iniciais = os do codigo hoje:
--      ECOMM 15%, VEPPO 20%, demais Azul 0%, Unesul desligada, o resto ligado.
--   2. public.fretes_config_hora_corte: hora de corte por categoria de frete,
--      com os valores de src/features/pedidos/hora-entrega.ts.
--   3. cotacao_frete.margem_percentual: a margem aplicada na cotacao. A
--      recotacao de pedido ja cotado usa a margem gravada na cotacao escolhida
--      (nula = cotacao anterior a esta migration: vale a regra antiga do codigo).
--   4. public.fretes_config_historico: toda mudanca (quem, quando, antes e
--      depois), gravada por gatilho nas tabelas acima, em cidades_veppo
--      (is_ativa), azul_unidades (elegivel) e clientes (pode_editar_frete) --
--      inclusive a feita fora da tela (cadastro do cliente).
--   5. public.fretes_config_alterar: a unica porta de escrita da tela. Confere
--      "fretes.configurar" (osqr__has_permissao) e, para "Pode editar valor do
--      frete", tambem o Super Administrador (decisao de 09/12/2026, a mesma do
--      gatilho clientes_trava_preco_fixo_frete).
--   6. Leitura: servicos e horas para usuario interno (cadastro em usuarios);
--      historico e lista de cidades da VEPPO so para quem tem fretes.configurar.
--      A permissao "fretes.configurar" e uma chave de perfil: o Super Admin ja
--      a tem pelo '*'; o Everton distribui pelos perfis.
--
-- O QUE NAO FAZ
--   Nao mexe na tolerancia de 1 g, no CIF nunca zero, na recotacao so barateia,
--   na trava de R$ 4,00 do despacho, nas tarifas de Sao Miguel e Motoboy
--   (tabela transportadoras) nem nos limites fisicos das transportadoras.
--
-- ROLLBACK
--   drop function if exists public.fretes_config_alterar(text, text, text, jsonb);
--   drop trigger if exists fretes_config_historico_cidades on public.cidades_veppo;
--   drop trigger if exists fretes_config_historico_unidades on public.azul_unidades;
--   drop trigger if exists fretes_config_historico_clientes on public.clientes;
--   drop policy if exists cidades_veppo_ler_configuracao on public.cidades_veppo;
--   revoke select on table public.cidades_veppo from authenticated;
--   drop table if exists public.fretes_config_servicos, public.fretes_config_hora_corte, public.fretes_config_historico;
--   drop function if exists public.fretes_config__registrar();
--   drop function if exists public.fretes_config__interno();
--   drop function if exists public.fretes_config__pode_configurar();
--   alter table public.cotacao_frete drop column if exists margem_percentual;

-- ---------------------------------------------------------------- funcoes de acesso

create or replace function public.fretes_config__interno()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select auth.uid() is not null
     and exists (select 1 from public.usuarios u where u.user_id = auth.uid());
$$;

create or replace function public.fretes_config__pode_configurar()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select auth.uid() is not null
     and exists (select 1 from public.usuarios u where u.user_id = auth.uid())
     and public.osqr__has_permissao(auth.uid(), 'fretes.configurar');
$$;

revoke all on function public.fretes_config__interno() from public, anon;
revoke all on function public.fretes_config__pode_configurar() from public, anon;
grant execute on function public.fretes_config__interno() to authenticated;
grant execute on function public.fretes_config__pode_configurar() to authenticated;

-- ---------------------------------------------------------------- servicos

create table if not exists public.fretes_config_servicos (
  chave text primary key,
  fonte text not null,
  rotulo text not null,
  ativo boolean not null,
  margem_percentual numeric(6,2),
  ordem integer not null,
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid,
  constraint fretes_config_servicos_fonte_chk check (fonte in ('CORREIOS', 'AZUL', 'VEPPO', 'SAO_MIGUEL', 'MOTOBOY', 'UNESUL')),
  constraint fretes_config_servicos_margem_chk check (margem_percentual is null or (margem_percentual >= 0 and margem_percentual <= 100))
);

comment on table public.fretes_config_servicos is
  'Fontes e servicos de frete: ligado/desligado e margem em % (20/12/2026). margem_percentual nula = servico sem margem configuravel. Escrita so por fretes_config_alterar.';

insert into public.fretes_config_servicos (chave, fonte, rotulo, ativo, margem_percentual, ordem) values
  ('correios.sedex', 'CORREIOS',   'Correios SEDEX',            true,  null,  10),
  ('correios.pac',   'CORREIOS',   'Correios PAC',              true,  null,  20),
  ('azul.ecomm',     'AZUL',       'Azul Cargo ECOMM',          true,  15.00, 30),
  ('azul.standard',  'AZUL',       'Azul Cargo Standard',       true,  0.00,  40),
  ('azul.expresso',  'AZUL',       'Azul Cargo Expresso',       true,  0.00,  50),
  ('azul.premium',   'AZUL',       'Azul Cargo Premium',        true,  0.00,  60),
  ('veppo',          'VEPPO',      'VEPPO',                     true,  20.00, 70),
  ('sao_miguel',     'SAO_MIGUEL', 'Transportadora São Miguel', true,  null,  80),
  ('motoboy',        'MOTOBOY',    'Motoboy',                   true,  null,  90),
  ('unesul',         'UNESUL',     'Transportadora Unesul',     false, null, 100)
on conflict (chave) do nothing;

-- ---------------------------------------------------------------- hora de corte

create table if not exists public.fretes_config_hora_corte (
  categoria text primary key,
  rotulo text not null,
  hora time not null,
  ordem integer not null,
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid,
  constraint fretes_config_hora_corte_categoria_chk check (categoria in ('CORREIOS', 'MOTOBOY', 'RETIRA', 'RODOVIARIO', 'AEREO', 'VEPPO', 'EXTRAS'))
);

comment on table public.fretes_config_hora_corte is
  'Hora de corte por categoria de frete (antes fixa em src/features/pedidos/hora-entrega.ts), 20/12/2026. Escrita so por fretes_config_alterar.';

insert into public.fretes_config_hora_corte (categoria, rotulo, hora, ordem) values
  ('CORREIOS',   'Correios',      '15:00', 10),
  ('VEPPO',      'Veppo',         '16:00', 20),
  ('MOTOBOY',    'Motoboy',       '15:30', 30),
  ('AEREO',      'Aéreo',         '15:00', 40),
  ('RODOVIARIO', 'Rodoviário',    '14:00', 50),
  ('RETIRA',     'Retira balcão', '16:00', 60),
  ('EXTRAS',     'Extras',        '15:00', 70)
on conflict (categoria) do nothing;

-- ---------------------------------------------------------------- margem gravada

alter table public.cotacao_frete
  add column if not exists margem_percentual numeric(6,2);

comment on column public.cotacao_frete.margem_percentual is
  'Margem em % aplicada nesta cotacao (Azul, VEPPO), 20/12/2026. A recotacao do pedido usa esta, nao a da configuracao atual. Nula = anterior a 20/12/2026 (vale a regra antiga do codigo) ou servico sem margem.';

-- ---------------------------------------------------------------- historico

create table if not exists public.fretes_config_historico (
  id bigint generated always as identity primary key,
  area text not null,
  chave text not null,
  descricao text,
  campo text not null,
  valor_antes jsonb,
  valor_depois jsonb,
  alterado_por uuid,
  alterado_por_nome text,
  alterado_em timestamptz not null default now()
);

create index if not exists fretes_config_historico_em_idx on public.fretes_config_historico (alterado_em desc);

comment on table public.fretes_config_historico is
  'Historico da configuracao de frete (20/12/2026): quem, quando, antes e depois. Gravado por gatilho; ninguem edita.';

create or replace function public.fretes_config__registrar()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_nome text;
  v_area text;
  v_chave text;
  v_desc text;
  v_campos text[];
  v_campo text;
  v_antes jsonb;
  v_depois jsonb;
  v_old jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) else null end;
  v_new jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) else null end;
  v_linha jsonb := coalesce(v_new, v_old);
begin
  select nullif(btrim(u.nome_usuario), '') into v_nome from public.usuarios u where u.user_id = v_uid;

  if tg_table_name = 'fretes_config_servicos' then
    v_area := 'servico'; v_chave := v_linha->>'chave'; v_desc := v_linha->>'rotulo';
    v_campos := array['ativo', 'margem_percentual'];
  elsif tg_table_name = 'fretes_config_hora_corte' then
    v_area := 'hora_corte'; v_chave := v_linha->>'categoria'; v_desc := v_linha->>'rotulo';
    v_campos := array['hora'];
  elsif tg_table_name = 'cidades_veppo' then
    v_area := 'cidade_veppo'; v_chave := v_linha->>'cidade'; v_desc := v_linha->>'cidade';
    v_campos := array['is_ativa'];
  elsif tg_table_name = 'azul_unidades' then
    v_area := 'azul_unidade'; v_chave := v_linha->>'base';
    v_desc := concat_ws(' - ', v_linha->>'base', v_linha->>'nome', nullif(concat_ws('/', v_linha->>'cidade', v_linha->>'uf'), ''));
    v_campos := array['elegivel'];
  elsif tg_table_name = 'clientes' then
    v_area := 'cliente'; v_chave := v_linha->>'id_cliente';
    v_desc := coalesce(nullif(v_linha->>'nome', ''), v_linha->>'id_cliente');
    v_campos := array['pode_editar_frete'];
  else
    return coalesce(new, old);
  end if;

  foreach v_campo in array v_campos loop
    v_antes := v_old -> v_campo;
    v_depois := v_new -> v_campo;
    if tg_op = 'UPDATE' and v_antes is not distinct from v_depois then
      continue;
    end if;
    insert into public.fretes_config_historico (area, chave, descricao, campo, valor_antes, valor_depois, alterado_por, alterado_por_nome)
    values (v_area, coalesce(v_chave, '?'), v_desc, v_campo, v_antes, v_depois, v_uid, coalesce(v_nome, case when v_uid is null then 'Sistema' end));
  end loop;
  return coalesce(new, old);
end;
$$;

revoke all on function public.fretes_config__registrar() from public, anon, authenticated;

drop trigger if exists fretes_config_historico_servicos on public.fretes_config_servicos;
create trigger fretes_config_historico_servicos
  after update on public.fretes_config_servicos
  for each row execute function public.fretes_config__registrar();

drop trigger if exists fretes_config_historico_hora on public.fretes_config_hora_corte;
create trigger fretes_config_historico_hora
  after update on public.fretes_config_hora_corte
  for each row execute function public.fretes_config__registrar();

drop trigger if exists fretes_config_historico_cidades on public.cidades_veppo;
create trigger fretes_config_historico_cidades
  after insert or delete or update of is_ativa on public.cidades_veppo
  for each row execute function public.fretes_config__registrar();

drop trigger if exists fretes_config_historico_unidades on public.azul_unidades;
create trigger fretes_config_historico_unidades
  after update of elegivel on public.azul_unidades
  for each row execute function public.fretes_config__registrar();

drop trigger if exists fretes_config_historico_clientes on public.clientes;
create trigger fretes_config_historico_clientes
  after update of pode_editar_frete on public.clientes
  for each row execute function public.fretes_config__registrar();

-- ---------------------------------------------------------------- acesso

alter table public.fretes_config_servicos enable row level security;
alter table public.fretes_config_hora_corte enable row level security;
alter table public.fretes_config_historico enable row level security;

-- Privilegios padrao do schema public dao ALL a anon e authenticated (TRUNCATE
-- nao passa pelo RLS): so leitura para authenticated; escrita pela funcao.
revoke all on table public.fretes_config_servicos from public, anon, authenticated;
revoke all on table public.fretes_config_hora_corte from public, anon, authenticated;
revoke all on table public.fretes_config_historico from public, anon, authenticated;
grant select on table public.fretes_config_servicos to authenticated;
grant select on table public.fretes_config_hora_corte to authenticated;
grant select on table public.fretes_config_historico to authenticated;
grant all on table public.fretes_config_servicos to service_role;
grant all on table public.fretes_config_hora_corte to service_role;
grant all on table public.fretes_config_historico to service_role;

drop policy if exists fretes_config_servicos_ler on public.fretes_config_servicos;
create policy fretes_config_servicos_ler on public.fretes_config_servicos
  for select to authenticated using (public.fretes_config__interno());

drop policy if exists fretes_config_hora_corte_ler on public.fretes_config_hora_corte;
create policy fretes_config_hora_corte_ler on public.fretes_config_hora_corte
  for select to authenticated using (public.fretes_config__interno());

drop policy if exists fretes_config_historico_ler on public.fretes_config_historico;
create policy fretes_config_historico_ler on public.fretes_config_historico
  for select to authenticated using (public.fretes_config__pode_configurar());

-- cidades_veppo nao tem politica de leitura (a cotacao le com a chave de
-- servico). A tela de configuracao le por esta politica, so com a permissao.
-- A tabela nao tinha nenhum GRANT para authenticated (conferido em 20/12/2026):
-- so SELECT, e o RLS acima do grant deixa ler apenas quem tem a permissao.
grant select on table public.cidades_veppo to authenticated;
drop policy if exists cidades_veppo_ler_configuracao on public.cidades_veppo;
create policy cidades_veppo_ler_configuracao on public.cidades_veppo
  for select to authenticated using (public.fretes_config__pode_configurar());

-- ---------------------------------------------------------------- escrita

create or replace function public.fretes_config_alterar(
  p_area text,
  p_chave text,
  p_campo text,
  p_valor jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_bool boolean;
  v_num numeric;
  v_hora time;
  v_linhas integer;
begin
  if v_uid is null then
    raise exception 'AUTH: usuário não autenticado' using errcode = '28000';
  end if;
  if not public.fretes_config__pode_configurar() then
    raise exception 'PERM: sem permissão fretes.configurar' using errcode = '42501';
  end if;
  if p_chave is null or btrim(p_chave) = '' then
    raise exception 'Informe o item a alterar.' using errcode = '22023';
  end if;

  if p_area = 'servico' and p_campo = 'ativo' then
    v_bool := (p_valor #>> '{}')::boolean;
    update public.fretes_config_servicos
       set ativo = v_bool, atualizado_em = now(), atualizado_por = v_uid
     where chave = p_chave;

  elsif p_area = 'servico' and p_campo = 'margem_percentual' then
    v_num := round((p_valor #>> '{}')::numeric, 2);
    if v_num is null or v_num < 0 or v_num > 100 then
      raise exception 'A margem vai de 0%% a 100%%.' using errcode = '22023';
    end if;
    update public.fretes_config_servicos
       set margem_percentual = v_num, atualizado_em = now(), atualizado_por = v_uid
     where chave = p_chave and margem_percentual is not null;

  elsif p_area = 'hora_corte' and p_campo = 'hora' then
    v_hora := (p_valor #>> '{}')::time;
    update public.fretes_config_hora_corte
       set hora = v_hora, atualizado_em = now(), atualizado_por = v_uid
     where categoria = p_chave;

  elsif p_area = 'cidade_veppo' and p_campo = 'is_ativa' then
    v_bool := (p_valor #>> '{}')::boolean;
    update public.cidades_veppo set is_ativa = v_bool where cidade = p_chave;

  elsif p_area = 'azul_unidade' and p_campo = 'elegivel' then
    v_bool := (p_valor #>> '{}')::boolean;
    update public.azul_unidades set elegivel = v_bool where base = p_chave;

  elsif p_area = 'cliente' and p_campo = 'pode_editar_frete' then
    -- Decisao de 09/12/2026: so o Super Administrador liga ou desliga.
    if not public.usuario_eh_super_administrador() then
      raise exception 'Só o Super Administrador liga ou desliga "Pode editar valor do frete".' using errcode = '42501';
    end if;
    v_bool := (p_valor #>> '{}')::boolean;
    update public.clientes set pode_editar_frete = v_bool where id_cliente = p_chave::integer;

  else
    raise exception 'Alteração não reconhecida: % / %', p_area, p_campo using errcode = '22023';
  end if;

  get diagnostics v_linhas = row_count;
  if v_linhas = 0 then
    raise exception 'Item não encontrado: %', p_chave using errcode = 'P0002';
  end if;
  return jsonb_build_object('ok', true, 'linhas', v_linhas);
end;
$$;

comment on function public.fretes_config_alterar(text, text, text, jsonb) is
  'Unica escrita da tela Configuracoes > Fretes (20/12/2026). Exige fretes.configurar; "Pode editar valor do frete" exige Super Administrador. O historico sai dos gatilhos.';

revoke all on function public.fretes_config_alterar(text, text, text, jsonb) from public, anon;
grant execute on function public.fretes_config_alterar(text, text, text, jsonb) to authenticated;
