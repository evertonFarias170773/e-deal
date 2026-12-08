# Relatório: Retrabalhos

> **Última revisão:** 08/12/2026 (relatório novo)
> **Caminho no menu:** Relatórios → Vendas → Retrabalhos
> **Endereço:** `/relatorios/vendas/retrabalhos`

## Para que serve

Mostra quanto se refaz, de quem e de quê: os pedidos de retrabalho criados no período, o valor de cada um, quanto da cortesia (E-Retrabalho) já foi conferido e se ela cobre o total do pedido.

Só registra. Retrabalho é cortesia e continua fora de **Vendas**, **Pagamento de comissão**, **Curva ABC de clientes** e **Dashboard**. O relatório não altera nada em pedido nem em cobrança.

## Quem acessa

- Vê o relatório quem tem a permissão **Relatório: Retrabalhos** no perfil, além de Administrador e Super Admin. Nenhum perfil recebe essa permissão sozinho: um administrador marca em Configurações → Perfis e Permissões.
- Quem não tem a permissão não vê o relatório no menu e, se abrir o endereço, recebe acesso negado. O servidor confere de novo a mesma permissão ao gerar os números.

## O que entra

- O pedido criado pelo **Duplicar proposta → Retrabalho**, ou um pedido antigo com cobrança **E-Retrabalho** que não foi cancelada.
- O período é o da **data de criação do retrabalho**, no horário de Brasília.
- **Retrabalho cancelado** fica fora do resumo, dos cartões e do total. Ele só aparece na lista com o filtro **Incluir cancelados**.

## Botões e ações da tela

Nomes exatamente como aparecem na tela.

| Nome na tela | Onde fica | O que faz |
|---|---|---|
| **Hoje**, **Mês atual**, **Mês anterior**, **Personalizado** | Período | Escolhe o período pela data de criação do retrabalho. |
| **Empresa** | Filtros | **Todas as empresas** ou uma delas (a empresa do pedido). |
| **Vendedor** | Filtros | **Todos os vendedores** ou um; vale o vendedor dono do pedido. |
| **Diferença** | Filtros | **Com e sem diferença** ou **Só com diferença**: o E-Retrabalho conferido não bate com o total (falta ou passou). |
| **Cancelados** | Filtros | **Sem os cancelados** ou **Incluir cancelados** (só na lista). |
| **Limpar filtros** | Filtros | Volta ao padrão. Só aparece quando há filtro ativo. |
| **Baixar PDF** | Topo da tela | Baixa os quatro resumos e a lista, com os filtros da tela. |
| **Imprimir** | Topo da tela | Abre a impressão do mesmo PDF. |
| **Exportar CSV** | Topo da tela | Baixa a lista, com o total no fim. |
| Título de cada coluna | Cabeçalho da lista | Clique para ordenar; clique de novo para inverter. |

## O que a tela mostra

- **Cartões:** **Retrabalhos**, **Valor total**, **E-Retrabalho conferido** e **Com diferença** (com quanto falta e quanto passou).
- **Resumos:** **Por empresa**, **Por vendedor dono**, **Por cliente** e **Por produto**, cada um com a quantidade de retrabalhos, o valor total e o E-Retrabalho conferido. **Por produto** traz também a **Quantidade** de peças.
- **Lista:** **Retrabalho**, **Pedido original**, **Cliente**, **Vendedor dono**, **Empresa**, **Criado em**, **Produtos e quantidades**, **Total do pedido**, **E-Retrabalho conferido**, **Diferença**, **Status atual** e **Despacho**.

## Passo a passo

### Ver os retrabalhos em que a cortesia não fecha com o pedido

1. No menu, abra **Relatórios**, clique em **Vendas** e depois em **Retrabalhos**.
2. Escolha o período.
3. Em **Diferença**, escolha **Só com diferença**.
4. Na coluna **Diferença**, **falta R$ X** quer dizer que a cortesia não cobre o pedido; **a mais R$ X** quer dizer que ela passou do total.

Os filtros ficam no endereço da página: copiar o link leva quem receber aos mesmos filtros.

## Regras e bloqueios

- **E-Retrabalho conferido** é a soma das cobranças E-Retrabalho confirmadas, pagas ou a vencer. É a mesma conta da lista Retrabalhos da Conferência e do quadro do Dashboard. Uma E-Retrabalho ainda não confirmada não entra.
- **Diferença** é o **Total do pedido** menos o **E-Retrabalho conferido**. Aparece em destaque (vermelho e negrito) sempre que não for zero; sem diferença, a célula mostra **—**.
- Retrabalho sem cobrança E-Retrabalho viva entra com conferido zero e diferença igual ao total.
- **Pedido original** é o pedido duplicado. Retrabalho anterior a 19/10/2026, quando o Duplicar passou a gravar o vínculo, aparece como **— sem vínculo (anterior a 19/10)**. Ele entra nos resumos normalmente, e um aviso na tela diz quantos são.
- **Vendedor dono** é o vendedor do pedido, com o mesmo nome do relatório **Vendas**.
- No resumo **Por produto**, o pedido com mais de um produto reparte o total e o conferido pelo valor de cada item. Assim, a soma dos produtos bate com o total. Itens do mesmo produto no pedido (artes diferentes, por exemplo) viram uma linha com a quantidade somada.
- **Despacho** é a data do despacho na Expedição; sem despacho, a célula mostra **—**.

## Erros comuns

| O que aparece | Por que acontece | O que fazer |
|---|---|---|
| Acesso negado | O perfil não tem a permissão **Relatório: Retrabalhos** | Pedir a um administrador. |
| **Nada neste período** | Nenhum retrabalho com esses filtros | Mudar o período ou clicar em **Limpar filtros**. |
| Não foi possível gerar o relatório. | Falha ao consultar o banco | Tentar de novo. |

## Veja também

- [Relatório: Vendas](relatorio-vendas-pagas.md)
- [Relatório: Pagamento de comissão](relatorio-pagamento-comissao.md)

## Arquivos de origem

Arquivos de código de onde esta ficha saiu. O `scripts/checar-manual.mjs` lê esta lista: quando um deles muda e a ficha não, ele avisa. Um caminho por item, entre crases, a partir da raiz do repositório; pasta termina com `/` e vale para tudo dentro dela.

- `src/features/relatorios/definicoes/retrabalhos.ts`
- `src/features/relatorios/ReportPage.tsx`
- `src/features/relatorios/registro.ts`
- `src/lib/retrabalho.ts`
- `src/app/api/relatorios/`
