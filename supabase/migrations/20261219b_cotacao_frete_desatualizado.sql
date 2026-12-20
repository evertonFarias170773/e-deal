-- 20261219b_cotacao_frete_desatualizado
--
-- Frete "Preservado" com o peso antigo passa a ficar marcado na cotação
-- (19/12/2026, pedido do Everton, caso 26717).
--
-- O 26717 foi cotado para 366,7 g (100 TexBand + 10 Bracelete), cresceu para
-- 5.000 + 1.500 (19,7 kg) pela aba Pedido, e a recotação não trouxe o serviço
-- escolhido de volta: a tela "Preservou" o card com o peso e o valor antigos
-- (R$ 140,28) e o Salvar o regravou. O cliente gerou o PIX pela área do
-- cliente, que não conferia o frete, e o pedido foi liberado e despachado.
--
-- Duas colunas, nada mais:
--   desatualizado  o card escolhido ficou "Preservado" com o peso antigo. O
--                  Salvar grava; a cobrança (vendedor e área do cliente) e a
--                  liberação para produção recusam enquanto estiver ligado.
--                  Escolher um frete novo grava a linha de novo, sem a marca.
--   observacao     o porquê, com os pesos e a hora do Salvar. Só rastreio.
--
-- Não mexe em linha existente (todas nascem false/null), em gatilho, em
-- política nem em permissão: as permissões de cotacao_frete são da tabela e
-- valem para as colunas novas. Nenhuma função lê as colunas no banco.

alter table public.cotacao_frete
  add column if not exists desatualizado boolean not null default false,
  add column if not exists observacao text;

comment on column public.cotacao_frete.desatualizado is
  'Frete escolhido "Preservado" com o peso antigo numa recotacao por mudanca de peso (19/12/2026, caso 26717). Trava cobranca e liberacao para producao ate escolher um frete novo.';
comment on column public.cotacao_frete.observacao is
  'Por que o frete ficou desatualizado (pesos e hora do Salvar). So rastreio.';
