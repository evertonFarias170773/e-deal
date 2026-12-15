# Contas a Pagar: contas bancárias e categorias (plano de contas)

> **Última revisão:** 15/12/2026 (visual no padrão do Vibe: faixa azul-escura **Configurações / Contas a Pagar** no topo, tabelas como as das outras telas, situação da conta em etiqueta **Ativa**/**Inativa** e **Editar** como botão; nada mudou nas regras). 15/12/2026 (a escolha de empresa da conta bancária mostra só Ideal Gráfica, Ideal Birô e E3 Brindes; a DSEG IMPRESSOS, da Lisiton, saiu). 11/12/2026 (quadro **Notas recebidas pela Focus (automação)**, só Ideal Gráfica, Ideal Birô e E3 Brindes: **Ligar**, **Desligar** e **Simular** por empresa; na simulação, nota emitida antes da ligação aparece como **Filtro Anteriores à automação**)
> **Caminho no menu:** Configurações → Contas a Pagar
> **Endereço:** `/configuracoes/contas-a-pagar`

## Para que serve

Aqui ficam as contas bancárias de onde as empresas **pagam** (com o uso de cada uma e o saldo inicial) e as categorias das despesas, em árvore. O Contas a Pagar usa essas contas e categorias nos títulos. A conta de **recebimento** de cada empresa continua no cadastro da empresa e não muda nesta tela.

## Quem acessa

- Só quem tem a permissão **Administrar Contas a Pagar** (o ADM). Hoje, só o Super Administrador.
- Sem a permissão, o item não aparece no menu e o endereço mostra acesso negado. O perfil Administrador não tem essa permissão.

## Botões e ações da tela

Nomes exatamente como aparecem na tela, inclusive maiúsculas, acentos e erros de grafia.

| Nome na tela | Onde fica | O que faz |
|---|---|---|
| **Nova conta** | Quadro **Contas bancárias** | Abre o formulário de conta nova. |
| **Editar** | Linha da conta | Abre a conta para alterar. |
| **Empresa**, **Apelido**, **Código do banco**, **Banco**, **Agência**, **Conta** | Formulário da conta | Dados da conta. **Empresa**, **Banco** e **Apelido** são obrigatórios. |
| **Saldo inicial** e **Data do saldo inicial** | Formulário da conta | Saldo informado à mão e o dia a que ele se refere. Os dois andam juntos. |
| **Uso da conta** (**Boletos / DDA**, **Folha**, **Contratos e serviços**, **Impostos**, **Transferências**, **Outros**) | Formulário da conta | Para que a conta é usada. Pode marcar mais de um. |
| **Conta ativa** | Formulário da conta | Desmarcado, a conta fica **Inativa**. |
| **Salvar conta** / **Cancelar** | Formulário da conta | Grava ou fecha sem gravar. |
| **Nova categoria** | Quadro **Categorias** | Abre o formulário de categoria nova. |
| **Editar** | Linha da categoria | Abre a categoria para alterar. |
| **Nome**, **Código**, **Dentro de**, **Tipo** | Formulário da categoria | **Dentro de** escolhe a categoria-mãe; **Nenhuma (categoria principal)** deixa no primeiro nível. |
| **Tipo** (**Despesa operacional**, **Impostos e encargos**, **Pessoal**, **Investimento e imobilizado**, **Financeira**, **Outra**) | Formulário da categoria | Classificação da categoria. |
| **Categoria ativa** | Formulário da categoria | Desmarcado, a categoria fica **Inativa** (aparece apagada na lista). |
| **Salvar categoria** / **Cancelar** | Formulário da categoria | Grava ou fecha sem gravar. |
| **Ligar** / **Desligar**, **Simular** | Quadro **Notas recebidas pela Focus (automação)** | Liga ou desliga, por empresa (só Ideal Gráfica, Ideal Birô e E3 Brindes), a automação que lança as notas de fornecedor recebidas pela Focus, e simula o que ela faria (nota emitida antes da ligação aparece como **Filtro Anteriores à automação**). Veja a ficha [notas recebidas](contas-a-pagar-notas-recebidas.md). |

## Passo a passo

### Cadastrar uma conta bancária de pagamento

1. Em **Configurações → Contas a Pagar**, clique em **Nova conta**.
2. Escolha a **Empresa**, preencha **Apelido**, **Banco**, **Agência** e **Conta** e marque o **Uso da conta**.
3. Clique em **Salvar conta**.

### Informar o saldo inicial de uma conta

1. Na linha da conta, clique em **Editar**.
2. Preencha **Saldo inicial** (por exemplo 1.234,56) e a **Data do saldo inicial**.
3. Clique em **Salvar conta**. A coluna **Saldo inicial** mostra o valor e a data.

### Criar uma categoria ou subcategoria de despesa

1. Clique em **Nova categoria**.
2. Preencha **Nome** e **Tipo**. Para uma subcategoria, escolha a mãe em **Dentro de**.
3. Clique em **Salvar categoria**. A lista mostra a categoria recuada embaixo da mãe.

### Inativar uma conta ou categoria

1. Clique em **Editar**, desmarque **Conta ativa** ou **Categoria ativa** e salve.
2. Nada é apagado: a conta ou categoria fica marcada como **Inativa** e o histórico continua.

## Regras e bloqueios

- **Só as empresas do grupo**: o Contas a Pagar vale para **Ideal Gráfica**, **Ideal Birô** e **E3 Brindes**. A **DSEG IMPRESSOS** (da Lisiton) não aparece no filtro de empresas, no **Novo título**, nas contas bancárias, na baixa, na importação do XML nem no **Ler chave**. O cadastro dela e as outras telas do Vibe que a usam não mudam.
- A mesma conta (banco, agência e conta) não entra duas vezes na mesma empresa.
- Saldo inicial e data do saldo vão juntos, ou nenhum dos dois.
- Não há saldo calculado nesta etapa: vale só o saldo inicial informado à mão.
- Não dá para pôr uma categoria dentro dela mesma nem dentro de uma categoria filha dela.
- Não pode haver duas categorias com o mesmo nome no mesmo nível, nem duas com o mesmo **Código**.
- Para inativar uma categoria, inative antes as categorias filhas dela.
- Conta e categoria não se apagam: inativam.
- Toda gravação fica no histórico do sistema, com quem fez e quando.

## O que não confundir

- **Conta de pagamento** (esta tela) não é a **conta de recebimento** da empresa, que sai nas cobranças e boletos e fica no cadastro da empresa.
- **Categoria** do Contas a Pagar não é a categoria do produto nem a categoria do cadastro (Cliente, Fornecedor, Transportadora).

## Erros comuns

| O que aparece | Por que acontece | O que fazer |
|---|---|---|
| "Informe o saldo inicial e a data do saldo juntos (ou deixe os dois em branco)." | Só um dos dois foi preenchido. | Preencha os dois ou apague os dois. |
| "Saldo inicial inválido. Use números, por exemplo 1.234,56." | Texto que não é valor. | Digite só o número. |
| "Esta conta já está cadastrada nesta empresa." | A conta já existe. | Edite a conta que já está na lista. |
| "A categoria não pode ficar dentro dela mesma nem de uma categoria filha dela." | **Dentro de** formaria um laço. | Escolha outra categoria-mãe. |
| "Já existe uma categoria com este nome no mesmo nível, ou com este código." | Nome ou código repetido. | Use outro nome ou código. |
| "Inative antes as categorias filhas desta categoria." | A categoria tem filhas ativas. | Inative as filhas primeiro. |
| "Sem permissão: só o ADM do Contas a Pagar altera esta tela." | Seu perfil não tem a permissão. | Peça ao ADM. |

## Veja também

- [Fornecedor: dados de pagamento, dados bancários e PIX](cadastros-fornecedor-dados-de-pagamento.md)
- [Contas a Pagar: notas de fornecedor recebidas pela Focus](contas-a-pagar-notas-recebidas.md)

## Arquivos de origem

Arquivos de código de onde esta ficha saiu. O `scripts/checar-manual.mjs` lê esta lista: quando um deles muda e a ficha não, ele avisa. Um caminho por item, entre crases, a partir da raiz do repositório; pasta termina com `/` e vale para tudo dentro dela.

- `src/app/(erp)/configuracoes/contas-a-pagar/page.tsx`
- `src/features/contas-a-pagar/ConfigContasPagarPage.tsx`
- `src/features/contas-a-pagar/components/AutomacaoNfeCard.tsx`
- `src/features/contas-a-pagar/lib/config-contas-pagar.ts`
- `src/features/contas-a-pagar/services/config-contas-pagar.service.ts`
- `src/app/(erp)/configuracoes/page.tsx`
- `src/constants/navigation.ts`
- `supabase/migrations/20261210c_cp_contas_bancarias_categorias.sql`
