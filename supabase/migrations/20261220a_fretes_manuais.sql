-- 20261220a_fretes_manuais
--
-- Frete manual com rastreio (20/12/2026, decisao do Everton). Autorizada uma
-- migration "so para os campos do frete manual e do anexo"; esta e ela.
--
-- POR QUE TABELA PROPRIA, E NAO COLUNAS EM cotacao_frete
--   O Salvar da proposta apaga e regrava a linha escolhida de cotacao_frete a
--   cada gravacao (DELETE + INSERT). Quem lancou e quando sumiriam no primeiro
--   Salvar seguinte, e o relatorio da diretoria perderia o historico quando o
--   vendedor trocasse o frete. Aqui o lancamento fica gravado uma vez, com autor
--   e hora do BANCO, e a linha de cotacao_frete so aponta para ele.
--
-- O QUE FAZ
--   1. public.fretes_manuais: um lancamento de frete manual. Campos obrigatorios
--      conferidos no banco (transportadora, servico, valor, prazo, peso
--      considerado, contato e numero da cotacao, ou "sem numero" com motivo).
--      lancado_por, lancado_por_nome e lancado_em saem do gatilho (auth.uid(),
--      cadastro do usuario, now()): o navegador nao escolhe o autor nem a hora.
--      RLS (revisao de 20/12/2026: "authenticated" inclui contas que nao sao
--      da equipe, e a primeira versao abria leitura e insercao para todas):
--        - so usuario interno (linha em public.usuarios) passa;
--        - leitura: permissao de ver propostas (propostas.view ou view_all
--          veem todas; so propostas.view_own ve as do proprio vendedor);
--        - insercao: propostas.edit, fora do perfil Consulta, em nome proprio,
--          e so em pedido que o usuario pode editar (view_all, ou view_own no
--          pedido do proprio vendedor: a mesma regra de
--          verificar-escopo-proposta.ts); anexo so da pasta do proprio usuario;
--        - sem UPDATE, DELETE nem TRUNCATE (revogados; TRUNCATE nao passa pelo RLS).
--      A permissao e a de public.osqr__has_permissao, a funcao que ja existe
--      (Super Admin, perfil com "*" ou com a chave; is_admin so sem perfil).
--      Quem pode lancar: quem tem "Editar Propostas" (hoje Vendedor,
--      Administrador e Super Admin).
--   2. cotacao_frete.id_frete_manual: a linha escolhida aponta para o
--      lancamento (nula nos cards automaticos e nos fretes manuais antigos).
--   3. Bucket privado fretes-manuais-anexos (print, PDF ou e-mail, 10 MB), SEM
--      politica em storage.objects: ninguem le nem grava direto pela API. O
--      envio e a leitura passam pelas rotas /api/fretes-manuais/anexo, que
--      conferem a sessao e a permissao e assinam um link curto com a service
--      role (envio: link de upload de uso unico; leitura: 60 s), como nos
--      anexos do Contas a Pagar.
--   4. rpc_relatorio_fretes_manuais: o relatorio Relatorios > Vendas > Fretes
--      manuais, com a permissao relatorios.vendas_pagas (a do relatorio Vendas).
--
-- O QUE NAO FAZ
--   Nao mexe em linha existente, nos gatilhos de cotacao_frete, na recotacao,
--   na regra de cobranca nem nos cards automaticos. A trava de frete
--   desatualizado (20261219b) continua lendo cotacao_frete.peso, que no frete
--   manual e o peso considerado.
--
-- ROLLBACK
--   drop function if exists public.rpc_relatorio_fretes_manuais(date, date, text[]);
--   alter table public.cotacao_frete drop column if exists id_frete_manual;
--   drop table if exists public.fretes_manuais;
--   drop function if exists public.fretes_manuais__pode(bigint, boolean);
--   drop function if exists public.fretes_manuais__carimbar();
--   delete from storage.buckets where id = 'fretes-manuais-anexos';  -- so vazio

create table if not exists public.fretes_manuais (
  id bigint generated always as identity primary key,
  id_int bigint not null references public.propostas(id_int) on update cascade on delete cascade,
  id_transportadora integer not null,
  transportadora_nome text not null,
  servico text not null,
  valor numeric(12,2) not null,
  prazo text not null,
  peso_considerado numeric(12,2) not null,
  contato text not null,
  numero_cotacao text,
  sem_numero_motivo text,
  anexo_caminho text,
  anexo_nome text,
  observacao text,
  lancado_por uuid,
  lancado_por_nome text,
  lancado_em timestamptz not null default now(),
  constraint fretes_manuais_transportadora_chk check (btrim(transportadora_nome) <> ''),
  constraint fretes_manuais_servico_chk check (btrim(servico) <> ''),
  constraint fretes_manuais_valor_chk check (valor >= 0),
  constraint fretes_manuais_prazo_chk check (btrim(prazo) <> ''),
  constraint fretes_manuais_peso_chk check (peso_considerado > 0),
  constraint fretes_manuais_contato_chk check (btrim(contato) <> ''),
  constraint fretes_manuais_numero_chk check (
    (numero_cotacao is not null and btrim(numero_cotacao) <> '' and sem_numero_motivo is null)
    or (numero_cotacao is null and sem_numero_motivo is not null and btrim(sem_numero_motivo) <> '')
  ),
  constraint fretes_manuais_anexo_chk check ((anexo_caminho is null) = (anexo_nome is null))
);

comment on table public.fretes_manuais is
  'Frete manual lancado pelo formulario "Frete manual" da aba Fretes (20/12/2026). Autor e hora vem do gatilho. Sem UPDATE/DELETE pelo app. cotacao_frete.id_frete_manual aponta para o lancamento em uso.';

create index if not exists fretes_manuais_id_int_idx on public.fretes_manuais (id_int);
create index if not exists fretes_manuais_lancado_em_idx on public.fretes_manuais (lancado_em);

create or replace function public.fretes_manuais__carimbar()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Autor e hora do banco. Sem sessao (service role), fica o que veio.
  if auth.uid() is not null then
    new.lancado_por := auth.uid();
  end if;
  new.lancado_em := now();
  new.lancado_por_nome := coalesce(
    (select nullif(btrim(u.nome_usuario), '') from public.usuarios u where u.user_id = new.lancado_por),
    new.lancado_por_nome
  );
  new.transportadora_nome := btrim(new.transportadora_nome);
  new.servico := btrim(new.servico);
  new.prazo := btrim(new.prazo);
  new.contato := btrim(new.contato);
  new.numero_cotacao := nullif(btrim(coalesce(new.numero_cotacao, '')), '');
  new.sem_numero_motivo := nullif(btrim(coalesce(new.sem_numero_motivo, '')), '');
  new.observacao := nullif(btrim(coalesce(new.observacao, '')), '');
  return new;
end;
$$;

drop trigger if exists fretes_manuais_carimbar on public.fretes_manuais;
create trigger fretes_manuais_carimbar
  before insert on public.fretes_manuais
  for each row execute function public.fretes_manuais__carimbar();

revoke all on function public.fretes_manuais__carimbar() from public, anon, authenticated;

-- Quem le (p_editar = false) ou lanca (p_editar = true) frete manual do pedido.
-- Security definer: le usuarios, perfis e propostas sem depender do RLS delas.
create or replace function public.fretes_manuais__pode(p_id_int bigint, p_editar boolean)
returns boolean
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_nome text;
  v_vendedor text;
begin
  if v_uid is null or p_id_int is null then
    return false;
  end if;

  -- Usuario interno do Vibe: tem cadastro em public.usuarios.
  select u.nome_usuario into v_nome from public.usuarios u where u.user_id = v_uid limit 1;
  if not found then
    return false;
  end if;

  if p_editar then
    if not public.osqr__has_permissao(v_uid, 'propostas.edit') then
      return false;
    end if;
    if public.usuario_eh_perfil_consulta() then
      return false;
    end if;
    if public.osqr__has_permissao(v_uid, 'propostas.view_all') then
      return exists (select 1 from public.propostas p where p.id_int = p_id_int);
    end if;
  else
    if public.osqr__has_permissao(v_uid, 'propostas.view_all')
       or public.osqr__has_permissao(v_uid, 'propostas.view') then
      return true;
    end if;
  end if;

  -- So as proprias: o vendedor do pedido e o usuario.
  if not public.osqr__has_permissao(v_uid, 'propostas.view_own') then
    return false;
  end if;
  select p.vendedor into v_vendedor from public.propostas p where p.id_int = p_id_int;
  if v_vendedor is null or nullif(btrim(v_nome), '') is null then
    return false;
  end if;
  return lower(public.unaccent(btrim(v_vendedor))) = lower(public.unaccent(btrim(v_nome)));
end;
$$;

comment on function public.fretes_manuais__pode(bigint, boolean) is
  'RLS de fretes_manuais (20/12/2026): usuario interno com permissao de ver (false) ou de editar (true) o pedido. Usa osqr__has_permissao.';

revoke all on function public.fretes_manuais__pode(bigint, boolean) from public, anon;
grant execute on function public.fretes_manuais__pode(bigint, boolean) to authenticated;

alter table public.fretes_manuais enable row level security;

-- Os privilegios padrao do schema public dao ALL a anon e authenticated.
-- TRUNCATE nao passa pelo RLS: tira tudo e devolve so leitura e insercao.
revoke all on table public.fretes_manuais from public, anon, authenticated;
grant select, insert on table public.fretes_manuais to authenticated;
grant all on table public.fretes_manuais to service_role;

drop policy if exists fretes_manuais_ler on public.fretes_manuais;
create policy fretes_manuais_ler on public.fretes_manuais
  for select to authenticated
  using (public.fretes_manuais__pode(id_int, false));

drop policy if exists fretes_manuais_lancar on public.fretes_manuais;
create policy fretes_manuais_lancar on public.fretes_manuais
  for insert to authenticated
  with check (
    lancado_por = auth.uid()
    and public.fretes_manuais__pode(id_int, true)
    and (anexo_caminho is null or anexo_caminho like auth.uid()::text || '/%')
  );

alter table public.cotacao_frete
  add column if not exists id_frete_manual bigint references public.fretes_manuais(id) on delete set null;

comment on column public.cotacao_frete.id_frete_manual is
  'Lancamento de frete manual (fretes_manuais) da linha escolhida. Nulo em card automatico e em frete manual antigo (20/12/2026).';

create index if not exists cotacao_frete_id_frete_manual_idx on public.cotacao_frete (id_frete_manual);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'fretes-manuais-anexos', 'fretes-manuais-anexos', false, 10485760,
  array['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'message/rfc822', 'application/vnd.ms-outlook']
)
on conflict (id) do nothing;

create or replace function public.rpc_relatorio_fretes_manuais(
  p_data_inicio date,
  p_data_fim date,
  p_vendedores text[] default null
)
returns jsonb
language plpgsql
stable
as $$
#variable_conflict use_column
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is not null then
    perform public.cc__assert_permissao(v_uid, 'relatorios.vendas_pagas');
  elsif coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'AUTH: usuário não autenticado' using errcode = '28000';
  end if;

  return (
    with lancamentos as (
      select
        fm.*,
        pr.vendedor,
        pr.status_interno,
        (
          select coalesce(sum(pp.peso_total), 0)
          from public.produtos_proposta pp
          where pp.id_int = fm.id_int
            and (pp.status_item is null or pp.status_item <> 'CANCELADO')
        ) as peso_atual,
        exists (
          select 1 from public.cotacao_frete cf
          where cf.id_frete_manual = fm.id and cf.escolhido
        ) as em_uso
      from public.fretes_manuais fm
      left join public.propostas pr on pr.id_int = fm.id_int
      where fm.lancado_em >= (p_data_inicio::timestamp at time zone 'America/Sao_Paulo')
        and fm.lancado_em < ((p_data_fim + 1)::timestamp at time zone 'America/Sao_Paulo')
        and (
          p_vendedores is null
          or array_length(p_vendedores, 1) is null
          or exists (
            select 1 from unnest(p_vendedores) vend
            where public.vendedor_nome_do_atendente(pr.vendedor) ilike '%' || vend || '%'
          )
        )
    )
    select jsonb_build_object(
      'ok', true,
      'tipo', 'fretes_manuais',
      'filtros', jsonb_build_object('data_inicio', p_data_inicio, 'data_fim', p_data_fim, 'vendedores', p_vendedores),
      'totais', jsonb_build_object(
        'lancamentos', count(*),
        'pedidos', count(distinct id_int),
        'em_uso', count(*) filter (where em_uso),
        'valor', coalesce(sum(valor), 0),
        'acima_do_considerado', count(*) filter (where em_uso and peso_atual - peso_considerado >= 1)
      ),
      'linhas', coalesce(jsonb_agg(jsonb_build_object(
        'id', id,
        'id_int', id_int,
        'vendedor', vendedor,
        'status', status_interno,
        'lancado_em', lancado_em,
        'lancado_por', lancado_por_nome,
        'transportadora', transportadora_nome,
        'servico', servico,
        'valor', valor,
        'prazo', prazo,
        'contato', contato,
        'numero_cotacao', numero_cotacao,
        'sem_numero_motivo', sem_numero_motivo,
        'peso_considerado', peso_considerado,
        'peso_atual', peso_atual,
        'em_uso', em_uso,
        'tem_anexo', anexo_caminho is not null
      ) order by lancado_em desc, id desc), '[]'::jsonb)
    )
    from lancamentos
  );
end;
$$;

comment on function public.rpc_relatorio_fretes_manuais(date, date, text[]) is
  'Relatorio Fretes manuais (Relatorios > Vendas, 20/12/2026). Permissao relatorios.vendas_pagas.';

-- Funcao nasce com EXECUTE para PUBLIC: so authenticated (e service_role).
-- Security invoker: as linhas passam pelo RLS de fretes_manuais.
revoke all on function public.rpc_relatorio_fretes_manuais(date, date, text[]) from public, anon;
grant execute on function public.rpc_relatorio_fretes_manuais(date, date, text[]) to authenticated, service_role;
