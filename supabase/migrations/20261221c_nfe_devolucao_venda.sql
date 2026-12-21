-- =====================================================================
-- 20261221c_nfe_devolucao_venda
--
-- NF-e de DEVOLUCAO DE VENDA DE PRODUCAO PROPRIA (pedido da Edina,
-- Financeiro; autorizada pelo Everton em 21/12/2026, so esta migration).
--
-- E uma NF-e de ENTRADA emitida pela propria empresa quando o cliente
-- devolve mercadoria e nao emite nota dele (ex.: pessoa fisica). Ela nasce
-- da NF-e de venda autorizada (`tipo_nota = 'DEVOLUCAO'`), referencia a
-- chave da venda, vai com finalidade 4, CFOP 1201/2201 pela UF e a
-- tributacao de cada item espelhando a venda.
--
-- Prova em homologacao (21/12/2026): NF 48001 (1201) e NF 48003 (2201)
-- da Ideal autorizadas com exatamente este formato.
--
-- QUATRO COISAS, E SO ELAS:
--   1. coluna `notas_fiscais.chave_nfe_referenciada`;
--   2. CFOP 1201 e 2201 no catalogo, sem tributacao propria (espelha a venda);
--   3. `fn_montar_payload_nfe`: `notas_referenciadas` SO quando
--      `tipo_nota = 'DEVOLUCAO'`;
--   4. `fn_alertas_nfe`: na devolucao, pagamento = uma linha forma 90 com
--      0,00, em vez de pagamento igual ao total.
--
-- POR QUE AS FUNCOES SAO ALTERADAS POR SUBSTITUICAO DE TEXTO
--   As duas funcoes tem centenas de linhas e varias correcoes acumuladas
--   direto no banco. Reescreve-las a mao arriscaria mudar uma virgula no
--   payload de TODAS as notas. Aqui o texto vivo (`pg_get_functiondef`) e
--   lido, UM ponto unico e trocado e o resultado e recriado. Se o ponto nao
--   aparecer exatamente uma vez, a migration ABORTA sem mudar nada.
--   Venda e remessa nao passam por nenhum trecho novo: o bloco do payload
--   devolve `{}` e o do alerta so age com `tipo_nota = 'DEVOLUCAO'`.
--   Prova de que nada mudou: md5 do payload (sem `data_emissao` e
--   `data_entrada_saida`, que sao o relogio) e dos alertas de 4 vendas e 3
--   remessas, antes e depois.
-- =====================================================================

-- 1. A chave da NF-e de venda que a devolucao referencia.
alter table public.notas_fiscais
  add column if not exists chave_nfe_referenciada text;

comment on column public.notas_fiscais.chave_nfe_referenciada is
  'Chave (44 digitos) da NF-e referenciada. Hoje so na devolucao de venda (tipo_nota = DEVOLUCAO), que sai em notas_referenciadas no payload. 20261221c.';

-- 2. Catalogo: 1201 dentro do estado, 2201 fora. Tributacao NULA de
--    proposito, como 5202/6202: devolucao espelha a nota de origem, e o
--    rascunho copia o CSOSN/PIS/COFINS de cada item da venda.
insert into public.nfe_naturezas_operacao
  (cfop, descricao, tipo_operacao, destino_operacao, ativo, observacao, modelo_fiscal,
   icms_situacao_tributaria, pis_situacao_tributaria, cofins_situacao_tributaria, natureza_curta)
values
  ('1201', '1201 - Devolução de venda de produção do estabelecimento', 'DEVOLUCAO', 'INTERNA', true,
   'ENTRADA POR DEVOLUCAO DE VENDA DENTRO DO ESTADO - PRODUCAO PROPRIA. Nota emitida pela propria empresa, referenciando a venda. Tributacao NULA de proposito: espelha a venda, item a item.',
   'NFE', null, null, null, 'Devolução de venda de produção própria'),
  ('2201', '2201 - Devolução de venda de produção do estabelecimento', 'DEVOLUCAO', 'INTERESTADUAL', true,
   'ENTRADA POR DEVOLUCAO DE VENDA FORA DO ESTADO - PRODUCAO PROPRIA. Nota emitida pela propria empresa, referenciando a venda. Tributacao NULA de proposito: espelha a venda, item a item.',
   'NFE', null, null, null, 'Devolução de venda de produção própria')
on conflict (cfop, descricao) do nothing;

-- 3. Payload: `notas_referenciadas` so na devolucao.
do $migracao$
declare
  v_def   text := pg_get_functiondef('public.fn_montar_payload_nfe'::regproc);
  v_ponto text := 'return v_payload;';
  v_qtd   integer;
  v_bloco text;
begin
  if position('notas_referenciadas' in v_def) > 0 then
    raise notice 'fn_montar_payload_nfe ja tem notas_referenciadas; nada a fazer.';
    return;
  end if;

  v_qtd := (length(v_def) - length(replace(v_def, v_ponto, ''))) / length(v_ponto);
  if v_qtd <> 1 then
    raise exception '20261221c: o ponto "%" aparece % vezes em fn_montar_payload_nfe (esperado 1). Nada foi alterado.', v_ponto, v_qtd;
  end if;

  v_bloco := $bloco$-- ===========================================================
  -- Devolucao de venda (21/12/2026, migration 20261221c)
  -- ===========================================================
  -- A NF-e de devolucao referencia a venda pela chave. So a nota com
  -- tipo_nota = 'DEVOLUCAO' e chave de 44 digitos ganha a chave; qualquer
  -- outra recebe {} e sai exatamente como antes.
  if v_payload is not null then
    v_payload := v_payload || coalesce((
      select jsonb_build_object(
               'notas_referenciadas',
               jsonb_build_array(jsonb_build_object(
                 'chave_nfe', regexp_replace(n.chave_nfe_referenciada, '\D', '', 'g'))))
        from public.notas_fiscais n
       where n.ref = p_ref
         and upper(btrim(coalesce(n.tipo_nota, ''))) = 'DEVOLUCAO'
         and length(regexp_replace(coalesce(n.chave_nfe_referenciada, ''), '\D', '', 'g')) = 44
    ), '{}'::jsonb);
  end if;

  return v_payload;$bloco$;

  execute replace(v_def, v_ponto, v_bloco);
end
$migracao$;

-- 4. Alertas: na devolucao, uma linha forma 90 com 0,00.
do $migracao$
declare
  v_def    text := pg_get_functiondef('public.fn_alertas_nfe'::regproc);
  v_ponto1 text := 'elsif abs(v_diferenca_pagamento) > 0.01 then';
  v_ponto2 text := 'if abs(v_diferenca_peso_liquido) > 0.100 then';
  v_qtd1   integer;
  v_qtd2   integer;
  v_novo   text;
begin
  if position('DEVOLUCAO_PAGAMENTO_INVALIDO' in v_def) > 0 then
    raise notice 'fn_alertas_nfe ja trata a devolucao; nada a fazer.';
    return;
  end if;

  v_qtd1 := (length(v_def) - length(replace(v_def, v_ponto1, ''))) / length(v_ponto1);
  v_qtd2 := (length(v_def) - length(replace(v_def, v_ponto2, ''))) / length(v_ponto2);
  if v_qtd1 <> 1 or v_qtd2 <> 1 then
    raise exception '20261221c: pontos em fn_alertas_nfe aparecem % e % vezes (esperado 1 e 1). Nada foi alterado.', v_qtd1, v_qtd2;
  end if;

  -- 4a. A devolucao nao tem pagamento: a divergencia "pagamento x total"
  --     nao vale para ela. Venda e remessa seguem com a regra de sempre.
  v_novo := replace(v_def, v_ponto1,
    $p1$elsif abs(v_diferenca_pagamento) > 0.01
        and upper(btrim(coalesce(v_nf.tipo_nota, ''))) <> 'DEVOLUCAO' then$p1$);

  -- 4b. Em troca, a devolucao EXIGE uma linha so, forma 90, valor 0,00
  --     (finNFe 4 pede tPag 90; NT 2020.006).
  v_novo := replace(v_novo, v_ponto2,
    $p2$-- Devolucao de venda (21/12/2026, migration 20261221c): sem pagamento.
  if upper(btrim(coalesce(v_nf.tipo_nota, ''))) = 'DEVOLUCAO'
     and (
       v_qtd_pagamentos <> 1
       or exists (
            select 1 from public.notas_fiscais_pagamentos p
             where p.ref = p_ref
               and coalesce(p.ativo, true) = true
               and (coalesce(btrim(p.forma_pagamento), '') <> '90'
                    or round(coalesce(p.valor, 0), 2) <> 0))
     ) then
    v_alertas := v_alertas || jsonb_build_array(jsonb_build_object(
      'nivel', 'ERRO',
      'codigo', 'DEVOLUCAO_PAGAMENTO_INVALIDO',
      'mensagem', 'A NF-e de devolução sai sem pagamento: uma linha só, forma 90 (Sem pagamento), valor 0,00.',
      'qtd_pagamentos', v_qtd_pagamentos,
      'total_pagamentos', v_total_pagamentos,
      'bloqueia_envio', true,
      'orientacao', 'Deixe na nota apenas a forma 90 com valor 0,00 e prepare o envio de novo.'
    ));
  end if;

  if abs(v_diferenca_peso_liquido) > 0.100 then$p2$);

  execute v_novo;
end
$migracao$;
