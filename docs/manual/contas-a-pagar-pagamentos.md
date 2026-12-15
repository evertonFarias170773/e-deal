# Contas a Pagar: registrar pagamento (baixa), estorno e diferença de valor

> **Última revisão:** 15/12/2026 (visual no padrão do Vibe, como a Carteira: faixa azul-escura no topo com **Financeiro / Contas a Pagar**, cards, filtros, abas e tabela iguais às das outras telas, situação em etiqueta colorida; nada mudou nas regras nem no que cada botão faz). 10/12/2026 (criação: baixa com comprovante obrigatório, pagamento de várias parcelas de uma vez, pendência de diferença de valor, estorno)
> **Caminho no menu:** Financeiro → Contas a Pagar
> **Endereço:** `/contas-a-pagar` (lista, para pagar várias parcelas) e `/contas-a-pagar/<número>` (quadro **Pagamentos** do título)

## Para que serve

Registra no Vibe um pagamento **já feito no banco**: qual parcela foi paga, em que data, de qual conta, por qual forma, quanto saiu e o comprovante. O Vibe não manda pagamento para o banco. Um mesmo pagamento pode quitar várias parcelas, de títulos diferentes, da mesma empresa.

Se o valor pago for diferente do valor da parcela, nada é cancelado: a parcela fica **Pendente de conferência** até o ADM decidir. Quando todas as parcelas do título ficam pagas, o título passa a **Quitado**.

## Quem acessa

- **Registrar pagamento** e **Estornar**: permissão **Registrar Pagamento (Baixa)**.
- **Aceitar a diferença** e **Registrar complemento**: permissão **Administrar Contas a Pagar** (o complemento pede também **Registrar Pagamento (Baixa)**).
- **Ver** os pagamentos e o comprovante: permissão **Visualizar Contas a Pagar**.
- Hoje (10/12/2026) só o Super Administrador tem essas permissões.

## Botões e ações da tela

Nomes exatamente como aparecem na tela, inclusive maiúsculas, acentos e erros de grafia.

| Nome na tela | Onde fica | O que faz |
|---|---|---|
| Caixa de seleção na linha da parcela | Lista (parcela aberta de título aprovado) | Marca a parcela para pagar. |
| **Registrar pagamento (N)** e **Desmarcar** | Faixa verde da lista, com parcelas marcadas | Abre o quadro de pagamento com as parcelas marcadas / desmarca todas. |
| **Pendente de conferência** | Card no topo da lista | Conta e filtra as parcelas com pagamento de valor diferente. |
| **Registrar pagamento** | Quadro **Pagamentos** do título aprovado | Abre o quadro de pagamento com as parcelas abertas do título. |
| **Pagar** | Quadro **Registrar pagamento** | Inclui ou tira a parcela deste pagamento. |
| **Valor pago**, **Juros**, **Desconto** | Linha da parcela no quadro **Registrar pagamento** | Quanto saiu para aquela parcela. Juros e desconto ficam registrados para explicar a diferença. |
| **Data do pagamento**, **Conta bancária**, **Forma de pagamento**, **Observações** | Quadro **Registrar pagamento** | Dados do pagamento feito no banco. |
| **Anexar comprovante** / **Trocar comprovante** | Quadro **Registrar pagamento** | Escolhe o PDF ou a imagem do comprovante. Obrigatório. |
| **Confirmar pagamento** / **Cancelar** | Quadro **Registrar pagamento** | Grava a baixa / fecha sem gravar. |
| **Comprovante** | Linha da baixa no quadro **Pagamentos** | Abre o comprovante numa aba nova. |
| **Estornar**, **Motivo do estorno**, **Confirmar**, **Voltar** | Linha da baixa ativa | Desfaz o pagamento inteiro, com motivo. |
| **Aceitar a diferença**, **Motivo para aceitar a diferença** | Faixa **Pendente de conferência** do título (ADM) | Dá a parcela por paga com a diferença. |
| **Registrar complemento** e **Confirmar complemento** | Faixa **Pendente de conferência** (ADM, só quando foi pago a menos) | Registra o pagamento do que faltou, com comprovante. |
| **Estornar a baixa** | Faixa **Pendente de conferência** (ADM) | Desfaz o pagamento que gerou a diferença. |

## Passo a passo

### Registrar o pagamento de um título

1. Abra o título aprovado e, no quadro **Pagamentos**, clique em **Registrar pagamento**.
2. Deixe marcadas em **Pagar** as parcelas que foram pagas e confira o **Valor pago** de cada uma.
3. Preencha **Data do pagamento**, **Conta bancária** e **Forma de pagamento**.
4. Clique em **Anexar comprovante** e escolha o comprovante do banco.
5. Clique em **Confirmar pagamento**. A parcela fica **Paga**; com todas pagas, o título fica **Quitado**.

### Pagar várias parcelas de uma vez (um pagamento só)

1. Na lista, marque as parcelas na primeira coluna (só aparecem caixas em parcela aberta de título aprovado).
2. Clique em **Registrar pagamento (N)** na faixa verde.
3. Siga os passos 2 a 5 acima. O comprovante vale para o pagamento todo e fica anexado ao primeiro título; os outros títulos mostram a baixa com o botão **Comprovante**.

### Quando o valor pago é diferente do valor da parcela

1. Ao digitar um **Valor pago** diferente, o quadro avisa que a parcela vai ficar pendente de conferência.
2. Ao confirmar, a parcela fica **Pendente de conferência** (não aparece como paga) e o card **Pendente de conferência** conta essa parcela.
3. O ADM abre o título e, na faixa **Pendente de conferência**, escolhe:
   - **Aceitar a diferença**: escreve o motivo (por exemplo, juros de atraso conferidos no extrato) e a parcela fica paga;
   - **Registrar complemento** (só quando foi pago a menos): registra o pagamento do que faltou, com o valor exato e o comprovante; a parcela fica paga;
   - **Estornar a baixa**: desfaz o pagamento; a parcela volta a ficar aberta.

### Estornar um pagamento

1. No quadro **Pagamentos** do título, clique em **Estornar** na baixa.
2. Escreva o **Motivo do estorno** e clique em **Confirmar**.
3. O pagamento inteiro é desfeito: todas as parcelas dele voltam a ficar abertas e os títulos voltam para **Aprovado**. A baixa continua na lista, como **Estornada**, com o motivo.

## Regras e bloqueios

- **Sem comprovante não há baixa.** O comprovante fica nos anexos do título como **Comprovante** e não pode ser removido enquanto a baixa estiver ativa.
- Só se paga parcela **aberta** de título **Aprovado**. Parcela paga, pendente de conferência ou cancelada é recusada; título em rascunho, aguardando aprovação ou reprovado também.
- Fornecedor **bloqueado** ou com **troca de dados bancários esperando o ADM confirmar** não recebe baixa.
- Um pagamento junta parcelas da **mesma empresa**, e a **Conta bancária** tem de ser dessa empresa.
- A **Data do pagamento** não pode ser futura.
- Qualquer diferença entre o valor pago e o valor da parcela (já com o desconto e o acréscimo lançados nela) deixa a parcela **Pendente de conferência**. Nada é cancelado.
- O complemento tem de ser **exatamente** o que faltou. Pagamento a mais não tem complemento: o ADM aceita a diferença ou estorna.
- Pagamento com complemento: estorne primeiro o complemento (a parcela volta a pendente de conferência) e depois, se precisar, o pagamento original.
- Título com parcela paga ou pendente não se altera na tela do título; estorne antes.
- Toda gravação fica no histórico do sistema, com quem fez e quando.

## O que não confundir

- **Pendente de conferência** é da parcela (pagamento com valor diferente); **Aguardando aprovação** é do título (falta aprovar a despesa).
- **Estornar** desfaz um pagamento registrado; **Cancelar título** desiste do lançamento (só antes de aprovar, ou reprovado).
- O Vibe **não paga** nada: o pagamento é feito no banco e só registrado aqui.

## Erros comuns

| O que aparece | Por que acontece | O que fazer |
|---|---|---|
| "Anexe o comprovante do pagamento: sem comprovante não há baixa." | Faltou o comprovante. | Clique em **Anexar comprovante**. |
| "Título N, parcela N: já está paga." | A parcela já tem baixa. | Confira o quadro **Pagamentos** do título. |
| "Título N, parcela N: já tem pagamento com pendência de conferência; resolva a pendência." | Há uma diferença esperando o ADM. | Peça ao ADM para resolver a pendência. |
| "Título N está ...: só título aprovado é baixado." | O título não foi aprovado. | Aprove o título antes. |
| "Título N: fornecedor ... está bloqueado." | O ADM bloqueou o fornecedor. | Fale com o ADM. |
| "Título N: o fornecedor ... tem troca de dados bancários esperando o ADM confirmar." | Os dados bancários mudaram e não foram confirmados. | Peça ao ADM para confirmar no cadastro do fornecedor. |
| "Um pagamento só junta parcelas da mesma empresa ..." | Marcou parcelas de empresas diferentes. | Registre um pagamento por empresa. |
| "O complemento tem de ser exatamente o que faltou: R$ ..." | Valor do complemento diferente da falta. | Registre o valor exato, ou aceite a diferença. |
| "A parcela do título N tem o complemento na baixa nº N: estorne o complemento antes." | Tentou estornar o pagamento original com complemento ativo. | Estorne primeiro o complemento. |
| "Este anexo é o comprovante da baixa nº N: para tirá-lo, estorne a baixa." | Tentou remover o comprovante. | Estorne a baixa, se o pagamento não valeu. |
| "Sem permissão para esta ação no Contas a Pagar." | Seu perfil não tem a permissão. | Peça ao ADM. |

## Veja também

- [Contas a Pagar: lançar título (boleto, nota, fatura) e parcelas](contas-a-pagar.md)
- [Contas a Pagar: contas bancárias e categorias](configuracoes-contas-a-pagar.md)
- [Fornecedor: dados de pagamento, dados bancários e PIX](cadastros-fornecedor-dados-de-pagamento.md)

## Arquivos de origem

Arquivos de código de onde esta ficha saiu. O `scripts/checar-manual.mjs` lê esta lista: quando um deles muda e a ficha não, ele avisa. Um caminho por item, entre crases, a partir da raiz do repositório; pasta termina com `/` e vale para tudo dentro dela.

- `src/features/contas-a-pagar/components/RegistrarBaixaPainel.tsx`
- `src/features/contas-a-pagar/components/PagamentosTituloCard.tsx`
- `src/features/contas-a-pagar/lib/baixas.ts`
- `src/features/contas-a-pagar/services/baixas.service.ts`
- `src/features/contas-a-pagar/ContasPagarListaPage.tsx`
- `src/app/api/contas-a-pagar/titulos/[id]/anexos/preparar/route.ts`
- `supabase/migrations/20261210k_cp_baixas.sql`
- `supabase/migrations/20261210l_cp_baixa_json_volatile.sql`
