# Notas fiscais: nota de devolução de venda

> **Última revisão:** 21/12/2026 (ficha nova: **Gerar nota de devolução** no menu da NF-e de venda autorizada, pedido da Edina)
> **Caminho no menu:** Fiscal → Notas Fiscais → aba **NF-e** do Histórico → menu da nota de venda
> **Endereço:** `/notas-fiscais`

## Para que serve

Quando o cliente devolve mercadoria e não emite nota dele (por exemplo, pessoa física), a própria empresa emite uma NF-e de **entrada** que diz: esta mercadoria voltou, referente a tal nota de venda. É a "Devolução de venda de produção do estabelecimento": CFOP 1201 quando o cliente é do mesmo estado da empresa, 2201 quando é de outro.

A devolução é só fiscal. Ela não cancela a venda, não mexe em cobrança, em Conta Corrente nem em crédito do cliente. Se houver dinheiro a devolver, isso continua sendo feito pelo Financeiro, como antes.

## Quem acessa

- Quem pode emitir NF-e (perfis Administrador e Financeiro, e o Super Administrador). Sem essa permissão, **Gerar nota de devolução** não aparece no menu.
- O servidor confere a permissão de novo na hora de emitir.

## Botões e ações da tela

| Nome na tela | Onde fica | O que faz |
|---|---|---|
| **Gerar nota de devolução** | Menu da linha de uma NF-e de venda **Autorizada**, de produção, no Histórico | Abre a janela **Nota de devolução de venda**, com os itens da venda. |
| Campo **Volta** | Janela **Nota de devolução de venda**, uma linha por item | Quanto daquele item volta. Vazio ou zero: o item não volta. |
| **Devolver todo o saldo** | Janela, embaixo da tabela | Preenche **Volta** com o saldo de todos os itens. |
| **Criar rascunho da devolução** | Janela, rodapé | Cria o rascunho e abre a tela da nota. Nada é transmitido. |
| **Abrir NFE-...** | Janela, rodapé, quando já existe rascunho de devolução desta venda | Abre o rascunho que já existe, em vez de criar outro. |
| Selo **NOTA DE DEVOLUÇÃO** | Topo da tela da nota | Mostra que a nota é a devolução, não uma venda. |
| Selo **Devolução** | Coluna **Pedido** do Histórico de NF-e | Marca a linha da devolução na lista. |

## Passo a passo

### Emitir uma devolução de venda

1. Em **Notas Fiscais**, aba **NF-e** do Histórico, ache a nota de **venda** que o cliente está devolvendo.
2. No menu da linha, clique em **Gerar nota de devolução**.
3. A janela mostra, para cada item: **Vendido**, **Já devolvido** (em outras devoluções desta venda), **Saldo** e **Unitário**.
4. Em **Volta**, digite quanto volta de cada item. Para devolver tudo o que falta, clique em **Devolver todo o saldo**. O **Total da devolução** é calculado com o valor unitário da venda.
5. Clique em **Criar rascunho da devolução**. A tela da nota abre com o selo **NOTA DE DEVOLUÇÃO**.
6. Confira os itens e as quantidades. Depois emita como qualquer nota: prepare o envio e clique em **Enviar para Focus**.

### Devolver em mais de uma vez

1. Faça a primeira devolução normalmente, só com o que voltou agora.
2. Quando voltar mais mercadoria, gere outra devolução pela mesma nota de venda. A coluna **Já devolvido** mostra o que já voltou e o **Saldo** mostra o que ainda pode voltar.

## Regras e bloqueios

- Só sai de uma NF-e de **venda** **Autorizada**, de **produção**, emitida pelo Vibe e com a chave de acesso gravada. Nota de remessa, nota de homologação, nota cancelada e nota que não foi emitida pelo Vibe não têm a opção.
- A quantidade de cada item nunca passa do **Saldo**: vendido menos o que já voltou em outras devoluções. Devolução cancelada ou denegada não conta, e a quantidade dela volta para o saldo.
- O rascunho da devolução também conta para o saldo. Por isso, enquanto houver um rascunho de devolução da venda, a janela só oferece abrir esse rascunho.
- Na hora de emitir, o Vibe confere tudo de novo pelo que está gravado: se um item foi editado e passou do saldo, se o CFOP não é 1201 ou 2201, ou se a nota perdeu a referência à venda, a emissão é recusada e nada é transmitido.
- A devolução sai **sem frete** e **sem pagamento** (forma "Sem pagamento", R$ 0,00). **Gerar Parcelas Fiscais** não funciona nela, e o **Salvar** mantém a forma "Sem pagamento".
- Os impostos dos itens (situação tributária, PIS, COFINS e origem) são copiados da venda.
- A nota de venda com desconto no total ainda não tem devolução pela tela: fale com o Financeiro.

## O que não confundir

- **Nota de devolução** e **cancelar a NF-e**: cancelar anula a venda na SEFAZ e só pode ser feito dentro do prazo. A devolução não anula nada: a venda continua autorizada, e a devolução registra a mercadoria que voltou.
- **Nota de devolução** e **Registrar devolução e cancelar pedido** do Financeiro: o Financeiro devolve **dinheiro** ao cliente. A nota de devolução só registra a **mercadoria** que voltou. Uma não faz a outra.
- **Nota de devolução** e **nota de remessa**: a remessa acompanha a mercadoria que **sai** para quem recebe. A devolução registra a mercadoria que **entra** de volta.
- A devolução não é a "nota do pedido": DANFE do pedido, Expedição, cobrança e NFS-e continuam olhando a nota de venda.

## Erros comuns

| O que aparece | Por que acontece | O que fazer |
|---|---|---|
| A janela diz "Esta venda já tem um rascunho de devolução aberto" | Já há uma devolução desta venda em rascunho | Clique em **Abrir NFE-...** e ajuste o rascunho que existe, ou descarte ele antes de criar outro. |
| "... é mais do que pode voltar. Vendido ..., já devolvido ..., saldo ..." | A quantidade passa do saldo do item | Diminua a quantidade em **Volta**. |
| "Tudo o que foi vendido nesta nota já voltou." | O saldo de todos os itens é zero | Nada a fazer: a venda já foi devolvida inteira. |
| Emissão recusada com "... só ... pode voltar ..." ou "... CFOP ..." | O rascunho foi editado depois de criado | Corrija o item na tela da nota e emita de novo. |
| "Nota de devolução não tem parcelas" | Clicou em **Gerar Parcelas Fiscais** na devolução | Não precisa de parcela: a devolução sai sem pagamento. |

## Veja também

- [Notas fiscais](notas-fiscais.md)
- [Registro de recebíveis](registro-de-recebiveis.md)
- [Relatório: Notas fiscais (NF-e e NFS-e)](relatorio-notas-fiscais.md)

## Arquivos de origem

- `src/features/fiscal/components/DevolucaoVendaModal.tsx`
- `src/features/nfe/services/devolucao.service.ts`
- `src/features/nfe/services/devolucao-emissao.server.ts`
- `src/lib/fiscal/devolucao-venda.ts`
- `src/lib/fiscal/tipo-nota.ts`
