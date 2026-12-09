-- ============================================================================
-- expedicoes.azul_volumes — medidas dos volumes enviadas na AWB da Azul
-- 09/12/2026 — NAO APLICADA. DDL exige autorizacao nominal do dono.
--
-- O QUE E
--   Uma coluna aditiva, nulavel, sem default:
--
--     azul_volumes  jsonb  lista, na ordem enviada a Azul:
--       [{ "item": 1, "comprimento_cm": 30, "largura_cm": 25, "altura_cm": 15,
--          "peso_kg": 4.855, "quantidade": 1 }]
--
--   O Vibe nao guardava medida de volume em lugar nenhum (nem a cotacao); a Azul
--   exige comprimento, largura e altura por volume. A janela "Emitir AWB Azul" pede
--   as medidas e a rota /api/expedicao/azul/awb grava esta coluna DEPOIS da AWB
--   gravada, numa escrita separada: sem a coluna, a emissao vale igual e so as
--   medidas ficam sem registro (aviso no log). Nao reaproveita `pesos_volumes`
--   (lista de numeros lida pela API da Lisiton e pela revisao da expedicao).
--
-- NAO TOCA triggers, views, funcoes nem grants: os triggers de expedicoes reagem a
-- data_despacho (e trg_exp_trava_frete_despacho, que ja roda nas escritas da AWB).
-- Coluna nova herda os grants de tabela de expedicoes.
--
-- VERIFICACAO
--   select column_name, data_type, is_nullable from information_schema.columns
--    where table_schema = 'public' and table_name = 'expedicoes' and column_name = 'azul_volumes';
--   -> azul_volumes | jsonb | YES
--
-- REVERSAO: alter table public.expedicoes drop column if exists azul_volumes;
-- (so com nenhuma AWB de producao gravada, ou guardando as medidas antes).
-- ============================================================================

alter table public.expedicoes
  add column if not exists azul_volumes jsonb;

comment on column public.expedicoes.azul_volumes is
  'Medidas dos volumes enviadas na AWB da Azul: [{item, comprimento_cm, largura_cm, altura_cm, peso_kg, quantidade}]. Gravada pela rota da AWB depois da emissao.';
