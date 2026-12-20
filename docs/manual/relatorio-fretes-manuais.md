# Relatório: Fretes manuais

> **Última revisão:** 20/12/2026
> **Caminho no menu:** Relatórios → Vendas → Fretes manuais
> **Endereço:** `/relatorios/vendas/fretes-manuais`

## Para que serve

Rastreio, para a diretoria, dos fretes lançados à mão na aba **Fretes** da proposta, pelo botão **Frete manual**: uma linha por lançamento, com o pedido, o vendedor, quem lançou e quando, a transportadora, o valor, o contato na transportadora, o número da cotação, o peso que a transportadora cotou e o peso atual do pedido.

O relatório só mostra; não grava nada. O lançamento em si não pode ser editado nem apagado.

## Quem acessa

- A mesma permissão dos outros relatórios de vendas: **Relatório: Vendas** no perfil, além de Administrador e Super Admin. Não há permissão separada.
- Quem não tem a permissão recebe acesso negado na tela, no PDF e na planilha. O servidor confere de novo a permissão.
- As linhas também seguem a leitura do frete manual: quem tem **Relatório: Vendas** mas só **Ver Apenas Próprias Propostas** vê só os pedidos dele.

## O que entra

- Cada frete manual gravado pelo formulário, desde 20/12/2026, no dia em que foi gravado (o **Salvar alterações** da proposta, horário de Brasília).
- Se o vendedor trocou o frete depois, o lançamento antigo continua no relatório, com **Em uso** "Não". Por isso um pedido pode ter mais de uma linha.
- Frete manual de antes de 20/12/2026 não tem lançamento e não aparece.
- Cards automáticos (SEDEX, PAC, Azul, VEPPO, São Miguel, motoboy) não entram, mesmo com o valor digitado no motoboy ou em cliente com **Pode editar valor do frete**.

## Botões e ações da tela

Nomes exatamente como aparecem na tela.

| Nome na tela | Onde fica | O que faz |
|---|---|---|
| **Hoje** / **Mês atual** / **Mês anterior** | Filtros, período | Escolhe o período pela data do lançamento. Abre em **Mês atual**. |
| **Personalizado** | Filtros, período | Abre os campos de data inicial e final. O período máximo é de 366 dias. |
| **Vendedor** (começa em **Todos os vendedores**) | Filtros | Mostra só os pedidos daquele vendedor (o vendedor dono da proposta, não quem lançou). |
| **Baixar PDF** / **Imprimir** / **Exportar CSV** | Topo da tela | Saem com as linhas do filtro. |

## O que a tela mostra

Cartões no alto: **Lançamentos**, **Pedidos**, **Em uso**, **Valor lançado** e **Peso acima do considerado** (quantos lançamentos têm o pedido mais pesado agora do que o peso cotado).

Colunas: **Pedido**, **Vendedor**, **Data**, **Hora**, **Lançado por**, **Transportadora**, **Serviço**, **Valor**, **Prazo**, **Contato**, **Nº da cotação** (o número, ou "Sem número: motivo"), **Peso considerado**, **Peso atual** (em kg), **Acima do considerado** (Sim/Não), **Em uso** (Sim/Não) e **Anexo** (Sim/Não). O anexo abre no card do frete, na aba **Fretes** do pedido.

## Passo a passo

### Conferir os fretes manuais do mês

1. No menu, abra **Relatórios** e clique em **Vendas**.
2. Clique em **Fretes manuais**. A tela abre no **Mês atual**.
3. Se quiser, escolha o **Vendedor**.
4. Confira **Contato** e **Nº da cotação**. Linha com "Sem número" traz o motivo escrito pelo vendedor.
5. Confira **Acima do considerado**: com "Sim", o pedido ficou mais pesado do que a transportadora cotou, e a cobrança e a liberação desse pedido ficam travadas até o frete ser lançado de novo.
6. Para ver o anexo, abra o pedido, vá à aba **Fretes** e clique no nome do arquivo no card **MANUAL**.

## Regras e bloqueios

- A data é a do lançamento, não a do fechamento do pedido.
- **Peso atual** é a soma dos itens do pedido agora, sem os itens cancelados. Ele muda quando o pedido muda; **Peso considerado** não muda.
- **Em uso** "Sim" quer dizer que o lançamento é o frete escolhido do pedido hoje.
- **Lançado por** e a data vêm do servidor, com o usuário logado no **Salvar alterações**: não são digitados.

## Erros comuns

| O que aparece | Por que acontece | O que fazer |
|---|---|---|
| Acesso negado / Sem permissão para este relatório. | O perfil não tem **Relatório: Vendas** | Pedir a um administrador. |
| Período máximo de 366 dias. | Período personalizado acima de um ano | Escolher um período menor. |
| Nenhuma linha no período | Não houve frete manual lançado pelo formulário no período (ou o período é anterior a 20/12/2026) | Conferir o período e o vendedor. |

## Veja também

- [Proposta: aba Fretes](proposta-fretes.md)
- [Relatório: Vendas](relatorio-vendas-pagas.md)

## Arquivos de origem

Arquivos de código de onde esta ficha saiu. O `scripts/checar-manual.mjs` lê esta lista: quando um deles muda e a ficha não, ele avisa. Um caminho por item, entre crases, a partir da raiz do repositório; pasta termina com `/` e vale para tudo dentro dela.

- `src/features/relatorios/definicoes/fretes-manuais.ts`
- `supabase/migrations/20261220a_fretes_manuais.sql`
- `src/features/relatorios/ReportPage.tsx`
