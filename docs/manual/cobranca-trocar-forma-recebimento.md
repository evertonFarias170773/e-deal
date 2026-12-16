# Cobrança: Trocar forma de recebimento (faturado para E-Crédito ou E-Permuta)

> **Última revisão:** 16/12/2026 (a **E-Permuta** não pede mais condição de pagamento: nasce sem condição e sem vencimento, porque permuta não tem prazo; e o **E-Crédito** só oferece crédito que não foi estornado). 16/12/2026 (ficha nova: troca de uma cobrança faturada em aberto por E-Crédito ou E-Permuta, pelo mesmo valor, mantendo a nota fiscal, mesmo com o pedido entregue; caso 26187)
> **Caminho no menu:** Financeiro → Conferência → detalhe da cobrança (quadro **Ações Administrativas**)
> **Endereço:** `/cobrancas/[id]`

## Para que serve

Quando um pedido foi vendido faturado, a nota já saiu (e às vezes o pedido até já foi entregue), e o cliente acaba pagando de outro jeito: com crédito que ele tem na Conta Corrente ou em permuta. A troca cancela a cobrança faturada e cria a cobrança nova pelo mesmo valor, sem mexer na venda, na nota fiscal nem no status do pedido.

É diferente do **Trocar forma de pagamento**, que parte de um PIX ou boleto à vista não pago (veja [Proposta: aba Pagamentos](proposta-pagamentos.md)).

## Quem acessa

- Quem confirma pagamento na Conferência (permissão **Confirmar Pagamento**), administrador e super administrador.
- Para trocar por **E-Crédito**, a pessoa também precisa da permissão de usar crédito. Sem ela, só **E-Permuta** aparece.
- Se a cobrança tem título no banco, baixar o título exige também a permissão de cancelar cobrança.

## Botões e ações da tela

| Nome na tela | Onde fica | O que faz |
|---|---|---|
| **Trocar forma de recebimento** | Detalhe da cobrança, quadro **Ações Administrativas**; e aviso **Não é possível cancelar agora** da janela **Cancelar Cobrança**, quando a recusa é por nota autorizada, pedido em produção ou entregue, ou título em aberto | Abre a janela **Trocar forma de recebimento**. Só aparece em cobrança faturada (Faturado) em aberto (a vencer ou vencida) e não paga. |
| **Nova forma de recebimento \*** (**E-Crédito**, **E-Permuta**) | Janela **Trocar forma de recebimento** | Escolhe a forma nova. A janela mostra só as formas que a cobrança aceita; quando **E-Crédito** fica de fora, ela diz por quê. |
| **Lançamento de crédito \*** | Janela, só no **E-Crédito** | Escolhe de qual crédito avulso do cliente o valor sai. Já vem marcado o crédito avulso mais recente do mesmo valor da cobrança. |
| **Motivo da troca \***, **Confirmar troca** e **Voltar** | Janela | Motivo obrigatório (5 caracteres ou mais); confirma ou fecha sem trocar. |

## Passo a passo

### Trocar um faturado por E-Crédito

1. Abra a cobrança faturada na Conferência e clique em **Trocar forma de recebimento** (ou, se tentou cancelar e a janela recusou, clique no mesmo botão no aviso).
2. A janela confere com o servidor se a troca pode ser feita.
3. Escolha **E-Crédito**.
4. Em **Lançamento de crédito \***, confira o crédito sugerido. A lista mostra o número, a data, quanto está livre e a observação de cada crédito avulso que cobre o valor inteiro.
5. Leia o quadro **Ao confirmar**, preencha o **Motivo da troca \*** e clique em **Confirmar troca**.
6. A cobrança faturada passa a CANCELADO, com o motivo. Nasce uma cobrança E-Crédito paga, de mesmo valor e mesmo pagador, e o valor sai do crédito escolhido. A E-Crédito segue para a Conferência.

### Trocar um faturado por E-Permuta

1. Abra a janela como acima e escolha **E-Permuta**. Não há condição de pagamento para escolher: permuta não tem prazo.
2. Se aparecer o aviso amarelo de crédito avulso de mesmo valor, leia antes de seguir (veja **O que não confundir**).
3. Preencha o **Motivo da troca \*** e clique em **Confirmar troca**.
4. A faturada passa a CANCELADO e nasce uma E-Permuta de mesmo valor, sem condição e sem vencimento (o vencimento aparece como **-**). Ela espera a liberação do financeiro (na **Análise de Faturamento**, a condição aparece como **Não informada**) e depois a Conferência, que a quita, como qualquer E-Permuta.

### Quando a cobrança tem título no banco

Se a faturada tem título em aberto na Carteira, o quadro **Ao confirmar** lista os títulos. Ao confirmar, cada título é baixado no banco primeiro e sai da Carteira; só depois a cobrança é trocada. Se o banco não confirmar a baixa de um título, a troca para ali: a cobrança faturada fica como estava, e o **Histórico** registra o que aconteceu (se algum título já tinha sido baixado, ele aparece ali).

## Regras e bloqueios

- A troca vale só para cobrança faturada em aberto e não paga, ligada a um pedido.
- Nesta troca não barram: nota fiscal autorizada, pedido em produção e pedido entregue. A nota continua valendo e o status do pedido não muda.
- Continuam barrando: dinheiro já recebido na cobrança; título da cobrança pago, inteiro ou só uma parcela; título antigo sem vínculo quando o pedido tem mais de uma cobrança faturada (conferência manual); cobrança ligada à Conta Corrente (reserva ou pendência); cobrança do frete do reenvio ou da troca de transportadora; pedido cancelado; troca já em andamento na mesma cobrança.
- O valor, o pedido e o pagador não mudam.
- **E-Crédito** usa só crédito avulso do cliente, que precisa cobrir o valor inteiro: o lançamento escolhido e o saldo avulso do cliente. Pendência aberta por alteração de outro pedido nunca é usada. Crédito estornado na Conta Corrente deixa de existir para a troca: não aparece na lista nem conta para o aviso da permuta.
- **E-Permuta** não tem condição de pagamento nem vencimento.
- Dois cliques seguidos não fazem duas trocas: a segunda é recusada como troca em andamento.

## O que não confundir

- **Trocar forma de recebimento** e **Trocar forma de pagamento**: a primeira parte de um faturado em aberto e vai para E-Crédito ou E-Permuta; a segunda parte de um PIX ou boleto à vista não pago e vai para Faturado, Chave Pix, E-Permuta, E-Amostra, E-Retrabalho ou E-Crédito.
- **E-Crédito** e **E-Permuta** quando a permuta já virou crédito: se a permuta já foi lançada como crédito avulso na Conta Corrente, use **E-Crédito**. Com **E-Permuta**, o crédito continua livre e a permuta conta duas vezes. A janela avisa quando há crédito avulso livre de mesmo valor.
- **Crédito avulso** e **pendência de outro pedido**: o crédito avulso é do cliente e pode ser usado aqui; a pendência é a diferença de um pedido alterado e fica para aquele pedido.

## Erros comuns

| O que aparece | Por que acontece | O que fazer |
|---|---|---|
| "E-Crédito não aparece: Nenhum lançamento de crédito avulso cobre o valor inteiro" | O cliente não tem crédito avulso livre que cubra o valor inteiro: o crédito foi usado, estornado na Conta Corrente, ou só existe pendência de outro pedido. Ou você não tem a permissão de usar crédito. | Confira o extrato do cliente na Conta Corrente. Se o crédito foi estornado por engano, lance de novo e reabra a janela; se a permuta não virou crédito, use **E-Permuta**. |
| "O título ... desta cobrança consta pago. A troca não vale: o cliente já pagou pelo faturado." | Um título da cobrança já foi pago, inteiro ou em parte. | Não troque; confira o recebimento na Carteira. |
| "A forma de recebimento não foi trocada: ..." | O servidor recusou na hora de gravar (por exemplo, o crédito foi usado por outra pessoa no meio). A cobrança fica como estava. | Leia o motivo, reabra a janela e tente de novo. |
| "Sem permissão para trocar a forma de recebimento" | A pessoa não confirma pagamento nem é administrador. | Peça a quem tem a permissão. |

## Veja também

- [Conferência](conferencia.md)
- [Proposta: aba Pagamentos](proposta-pagamentos.md)
- [Relatório: Conta Corrente e créditos](relatorio-conta-corrente-creditos.md)
- [Carteira (contas a receber)](carteira.md)

## Arquivos de origem

Arquivos de código de onde esta ficha saiu. O `scripts/checar-manual.mjs` lê esta lista: quando um deles muda e a ficha não, ele avisa. Um caminho por item, entre crases, a partir da raiz do repositório; pasta termina com `/` e vale para tudo dentro dela.

- `src/features/cobrancas/TrocarFormaRecebimentoModal.tsx`
- `src/features/cobrancas/lib/troca-recebimento-faturado.ts`
- `src/app/api/cobrancas/trocar-forma-recebimento/`
- `src/features/cobrancas/CobrancaDetail.tsx`
- `src/features/cobrancas/CancelCobrancaModal.tsx`
- `supabase/migrations/20261216b_troca_recebimento_faturado.sql`
- `supabase/migrations/20261216c_troca_recebimento_permuta_sem_condicao.sql`
