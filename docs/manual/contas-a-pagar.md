# Contas a Pagar: lançar título (boleto, nota, fatura) e parcelas

> **Última revisão:** 10/12/2026
> **Caminho no menu:** Financeiro → Contas a Pagar
> **Endereço:** `/contas-a-pagar` (lista), `/contas-a-pagar/novo` (novo título), `/contas-a-pagar/<número>` (título)

## Para que serve

Aqui se lança o que a empresa tem a pagar: boleto, NF-e, NFS-e, fatura, recibo, contrato ou despesa sem documento, com as parcelas e os vencimentos. A lista mostra as parcelas por vencimento, com os avisos de vencidos, vence hoje, próximos 3 dias e aguardando aprovação. O sistema recusa lançamento em duplicidade (o mesmo boleto, a mesma nota ou o mesmo número de documento duas vezes).

Nesta etapa o título vai até **Aguardando aprovação**. Aprovar e registrar o pagamento chegam nas próximas etapas.

## Quem acessa

- **Ver** a lista e os títulos: permissão **Visualizar Contas a Pagar**.
- **Lançar, editar e cancelar** título antes da aprovação: permissão **Lançar Contas a Pagar**.
- Hoje (10/12/2026) só o Super Administrador tem essas permissões. O perfil Administrador não tem.

## Botões e ações da tela

Nomes exatamente como aparecem na tela, inclusive maiúsculas, acentos e erros de grafia.

| Nome na tela | Onde fica | O que faz |
|---|---|---|
| **Novo título** | Topo da lista | Abre o formulário de título novo. |
| **Vencidos**, **Vence hoje**, **Próximos 3 dias**, **Aguardando aprovação** | Cards no topo da lista | Mostram quantas parcelas há em cada caso. Clicar filtra a lista; clicar de novo tira o filtro. |
| **Buscar fornecedor, CNPJ ou número** | Filtros da lista | Procura pelo nome, código ou CNPJ do fornecedor, pelo número do documento ou pela descrição. |
| **Todas as empresas** / **Todas as situações** / **De** / **Até** | Filtros da lista | Filtram por empresa, situação do título e período de vencimento. |
| **Limpar filtros** | Filtros da lista | Volta a lista ao normal. |
| Linha da parcela | Lista | Abre o título. |
| **Empresa**, **Fornecedor**, **Tipo de documento**, **Número**, **Série**, **Chave de acesso (NF-e)** | Quadro **Documento** | Identificam o título. O campo acima de **Fornecedor** filtra a lista por nome, CNPJ ou código. |
| **Emissão**, **Competência**, **Valor total**, **Forma de pagamento**, **Conta prevista**, **Categoria (opcional)**, **Descrição**, **Observações** | Quadro **Documento** | Demais dados do título. |
| **Dividir o total em**, **Primeiro vencimento**, **Gerar parcelas** | Quadro **Parcelas** | Cria as parcelas iguais, uma por mês. |
| **Vencimento**, **Valor**, **Desconto**, **Acréscimo**, **Código de barras ou linha digitável**, **PIX copia e cola** | Linha da parcela | Dados de cada parcela. |
| **Adicionar parcela** / lixeira (**Remover parcela**) | Quadro **Parcelas** | Inclui ou tira uma parcela. |
| **Salvar rascunho** | Rodapé do formulário | Grava sem mandar para aprovação. |
| **Enviar para aprovação** | Rodapé do formulário | Grava e deixa o título em **Aguardando aprovação**. |
| **Motivo do cancelamento** e **Cancelar título** | Rodapé do título já gravado | Cancela o título e as parcelas. O motivo é obrigatório. |
| **Motivo**, **Confirmar e salvar**, **Voltar** | Aviso **Título parecido já lançado** | Confirma o lançamento de um título parecido com outro, gravando o motivo. |

## Passo a passo

### Lançar um boleto ou uma nota a pagar

1. Em **Financeiro → Contas a Pagar**, clique em **Novo título**.
2. Escolha a **Empresa** e o **Fornecedor**, o **Tipo de documento**, e preencha **Número** e **Valor total**. Para NF-e, preencha a **Chave de acesso (NF-e)**.
3. Em **Parcelas**, preencha **Vencimento** e **Valor**. No boleto, cole o **Código de barras ou linha digitável**.
4. Clique em **Enviar para aprovação** (ou **Salvar rascunho** para terminar depois).

### Lançar um título em várias parcelas

1. Preencha o **Valor total**.
2. Em **Dividir o total em**, informe o número de parcelas e o **Primeiro vencimento**, e clique em **Gerar parcelas**.
3. As parcelas saem uma por mês, com a diferença de centavos na última. Ajuste vencimentos e valores se precisar: a soma das parcelas tem que ficar igual ao total (a tela mostra a soma em verde quando bate).

### Quando aparece "Título parecido já lançado"

1. O aviso aparece quando o mesmo fornecedor já tem parcela do mesmo valor com vencimento a até 3 dias. Nada foi gravado ainda.
2. Abra o título listado e confira se não é o mesmo pagamento.
3. Se for o mesmo, clique em **Voltar** e não lance. Se não for, escreva o **Motivo** e clique em **Confirmar e salvar**. O motivo fica gravado no título.

### Ver o que vence hoje, nos próximos dias ou está vencido

1. Clique no card **Vence hoje**, **Próximos 3 dias** ou **Vencidos**.
2. A lista mostra só as parcelas abertas daquele caso. Vencimento em vermelho é parcela vencida.

### Corrigir ou cancelar um título lançado

1. Abra o título pela lista.
2. Enquanto estiver em **Rascunho** ou **Aguardando aprovação**, altere e clique de novo em **Salvar rascunho** ou **Enviar para aprovação**.
3. Para desistir dele, escreva o **Motivo do cancelamento** e clique em **Cancelar título**.

## Regras e bloqueios

- **O mesmo boleto não entra duas vezes**: o código de barras é único entre parcelas não canceladas. Vale também colando a linha digitável no lugar do código de barras: o sistema converte e compara o mesmo boleto.
- **A mesma NF-e não entra duas vezes na mesma empresa**: a chave de acesso é única em título não cancelado.
- **O mesmo documento não entra duas vezes**: mesmo fornecedor, tipo, número e série na mesma empresa é recusado. Zeros à esquerda não contam (000123 é o mesmo que 123).
- Título cancelado libera o boleto, a chave e o número para um lançamento novo.
- A soma das parcelas tem que ser igual ao valor total do título.
- Código de barras aceita 44 dígitos (código de barras), 47 (linha digitável de boleto) ou 48 (conta de consumo e tributos), com ou sem pontos e espaços.
- Fornecedor bloqueado não recebe título novo. Transportadora e cadastro inativo recebem, desde que tenham dados de pagamento.
- O fornecedor da lista é qualquer cadastro com dados de pagamento preenchidos (Fornecedor ou Transportadora).
- **Categoria** é opcional por enquanto, até a lista de categorias ser cadastrada.
- A **Conta prevista** tem que ser uma conta ativa da mesma empresa do título.
- Título **Aprovado**, **Quitado** ou **Cancelado** não se altera nesta tela.
- Toda gravação fica no histórico do sistema, com quem fez e quando.

## O que não confundir

- **Valor** da parcela é o valor do documento; **Valor** na lista já desconta o **Desconto** e soma o **Acréscimo**.
- **Cancelar título** desiste do lançamento; não tem relação com pagamento, que ainda não é registrado nesta etapa.
- Os cards contam **parcelas** (um título em 3 parcelas pode aparecer 3 vezes); **Aguardando aprovação** conta as parcelas dos títulos nessa situação.

## Erros comuns

| O que aparece | Por que acontece | O que fazer |
|---|---|---|
| "Este boleto (código de barras) já está lançado no título nº X, parcela Y." | O boleto já foi lançado. | Abra o título X; não lance de novo. |
| "Esta chave de acesso já está lançada nesta empresa, no título nº X." | A nota já foi lançada. | Abra o título X. |
| "Este documento (fornecedor, tipo, número e série) já está lançado nesta empresa, no título nº X." | Mesmo documento do mesmo fornecedor. | Abra o título X; se o número estiver errado, corrija. |
| "A soma das parcelas (R$ ...) é diferente do total do título (R$ ...)." | Parcelas e total não batem. | Ajuste os valores ou use **Gerar parcelas**. |
| "Código de barras ou linha digitável inválido ..." | Faltou ou sobrou dígito. | Cole de novo o código do boleto. |
| "Fornecedor bloqueado: não recebe título novo." | O ADM bloqueou o fornecedor. | Fale com o ADM. |
| "Sem permissão para lançar no Contas a Pagar." | Seu perfil não tem a permissão. | Peça ao ADM. |

## Veja também

- [Fornecedor: dados de pagamento, dados bancários e PIX](cadastros-fornecedor-dados-de-pagamento.md)
- [Contas a Pagar: contas bancárias e categorias](configuracoes-contas-a-pagar.md)

## Arquivos de origem

Arquivos de código de onde esta ficha saiu. O `scripts/checar-manual.mjs` lê esta lista: quando um deles muda e a ficha não, ele avisa. Um caminho por item, entre crases, a partir da raiz do repositório; pasta termina com `/` e vale para tudo dentro dela.

- `src/app/(erp)/contas-a-pagar/`
- `src/features/contas-a-pagar/ContasPagarListaPage.tsx`
- `src/features/contas-a-pagar/TituloFormPage.tsx`
- `src/features/contas-a-pagar/lib/titulos.ts`
- `src/features/contas-a-pagar/services/titulos.service.ts`
- `src/features/contas-a-pagar/components/PortaoContasPagar.tsx`
- `supabase/migrations/20261210d_cp_titulos_parcelas.sql`
