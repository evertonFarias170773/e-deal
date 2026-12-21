-- ============================================================================
-- expedicoes.azul_base_destino — base da Azul onde o cliente retira
-- 21/12/2026 — APLICADA em producao em 21/12/2026, autorizacao nominal do Everton.
--
-- O QUE E
--   Uma coluna aditiva, nulavel, sem default:
--
--     azul_base_destino  text  sigla da base de retirada enviada na AWB
--                              (UnidadeDestinoSigla), ex.: "GRU03".
--
--   Decisao do Everton (21/12/2026, caso 26869): a Expedicao escolhe a base de
--   retirada no Despachar. A rota /api/expedicao/azul/awb grava esta coluna DEPOIS
--   da AWB gravada, numa escrita separada (como azul_volumes): sem a coluna, a
--   emissao vale igual e so o quadro da AWB emitida deixa de mostrar a base. A
--   etiqueta e a minuta nao dependem dela: trazem a base que a Azul devolve.
--
-- NAO TOCA triggers, views, funcoes nem grants. Coluna nova herda os grants de
-- tabela de expedicoes.
--
-- VERIFICACAO
--   select column_name, data_type, is_nullable from information_schema.columns
--    where table_schema = 'public' and table_name = 'expedicoes' and column_name = 'azul_base_destino';
--   -> azul_base_destino | text | YES
--
-- REVERSAO: alter table public.expedicoes drop column if exists azul_base_destino;
-- ============================================================================

alter table public.expedicoes add column if not exists azul_base_destino text;

comment on column public.expedicoes.azul_base_destino is
  'Sigla da base da Azul onde o cliente retira, escolhida pela Expedicao e enviada na AWB (UnidadeDestinoSigla). Gravada depois da AWB (21/12/2026).';
