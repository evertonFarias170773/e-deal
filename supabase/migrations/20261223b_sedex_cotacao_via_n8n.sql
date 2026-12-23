-- 20261223b_sedex_cotacao_via_n8n
--
-- Chave de reserva da cotacao do SEDEX (23/12/2026). A cotacao passou a sair
-- direto dos Correios pelo Vibe. Com esta linha LIGADA ela volta ao webhook
-- `sedex_vibe` do n8n, sem publicar de novo.
--
-- O QUE FAZ: uma linha em public.fretes_config_servicos, nascendo DESLIGADA.
--   Nao muda estrutura, margem, servico nem cotacao gravada. Nao e um servico de
--   frete: lib/config-frete.ts le a chave a parte. A troca e feita em
--   Configuracoes > Fretes, por fretes_config_alterar (permissao
--   fretes.configurar), com historico pelo gatilho que ja existe.
--   Sem a linha, o Vibe cota direto e o quadro nao aparece na tela.
--
-- ROLLBACK
--   delete from public.fretes_config_servicos where chave = 'sedex.via_n8n';

insert into public.fretes_config_servicos (chave, fonte, rotulo, ativo, margem_percentual, ordem)
values ('sedex.via_n8n', 'CORREIOS', 'SEDEX: cotar pelo n8n (reserva)', false, null, 120)
on conflict (chave) do nothing;
