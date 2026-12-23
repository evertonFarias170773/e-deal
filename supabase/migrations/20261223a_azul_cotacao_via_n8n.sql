-- 20261223a_azul_cotacao_via_n8n
--
-- Chave de reserva da cotacao da Azul (23/12/2026). A cotacao passou a sair
-- direto do Vibe, pela base que despacha (POA04). Com esta linha LIGADA ela
-- volta ao webhook `cotacao-azul` do n8n (base QNS02), sem publicar de novo.
--
-- O QUE FAZ: uma linha em public.fretes_config_servicos, nascendo DESLIGADA.
--   Nao muda estrutura, margem, servico nem cotacao gravada. Nao e um servico de
--   frete: lib/config-frete.ts le a chave a parte. A troca e feita em
--   Configuracoes > Fretes, por fretes_config_alterar (permissao
--   fretes.configurar), com historico pelo gatilho que ja existe.
--   Sem a linha, o Vibe cota direto e o quadro nao aparece na tela.
--
-- ROLLBACK
--   delete from public.fretes_config_servicos where chave = 'azul.via_n8n';

insert into public.fretes_config_servicos (chave, fonte, rotulo, ativo, margem_percentual, ordem)
values ('azul.via_n8n', 'AZUL', 'Azul Cargo: cotar pelo n8n (reserva)', false, null, 110)
on conflict (chave) do nothing;
