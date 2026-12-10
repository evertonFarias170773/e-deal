# Fornecedor: dados de pagamento, dados bancários e PIX

> **Última revisão:** 10/12/2026 (o quadro aparece também em cadastro **Transportadora**)
> **Caminho no menu:** Clientes → abrir ou editar um cadastro com a categoria **Fornecedor** ou **Transportadora**
> **Endereço:** `/cadastros/<ID>/editar` (edição) e `/cadastros/<ID>` (ficha, só leitura)

## Para que serve

O fornecedor é cadastrado na mesma tela de clientes e transportadoras, com a categoria **Fornecedor**. Dentro do cadastro aparece o quadro **Dados de pagamento do fornecedor**: forma de pagamento, condições comerciais, banco, agência, conta, titular e chave PIX que o Contas a Pagar vai usar. Troca de dados bancários feita por quem não é ADM fica pendente até o ADM conferir e confirmar.

## Quem acessa

- O quadro aparece em cadastro com a categoria **Fornecedor** ou **Transportadora**. Em cliente comum, não.
- **Ver** os dados de pagamento: permissão **Visualizar Contas a Pagar**. Sem ela, o quadro mostra só o aviso "Só quem tem a permissão Visualizar Contas a Pagar vê os dados de pagamento deste fornecedor."
- **Preencher e salvar**: permissão **Lançar Contas a Pagar**.
- **Confirmar** ou **recusar** a troca de dados bancários e **bloquear** o fornecedor: permissão **Administrar Contas a Pagar** (o ADM).
- Hoje (10/12/2026) nenhum perfil tem essas permissões além do Super Administrador. O perfil Administrador não tem.

## Botões e ações da tela

Nomes exatamente como aparecem na tela, inclusive maiúsculas, acentos e erros de grafia.

| Nome na tela | Onde fica | O que faz |
|---|---|---|
| **Forma de pagamento padrão** (**Boleto**, **PIX**, **Transferência**, **Débito automático**, **Cartão de crédito**, **Dinheiro**) | Quadro **Dados de pagamento do fornecedor** | Diz como este fornecedor costuma ser pago. |
| **Condições comerciais**, **Produtos fornecidos**, **Observações do fornecedor** | Quadro | Texto livre. |
| **Código do banco**, **Banco**, **Agência**, **Conta**, **Tipo de conta**, **Titular**, **CPF/CNPJ do titular** | Quadro | Dados bancários do fornecedor. |
| **Tipo de chave PIX** e **Chave PIX** | Quadro | Chave PIX do fornecedor. Os dois andam juntos. |
| **Salvar dados de pagamento** | Rodapé do quadro (só na edição) | Grava o quadro. É separado do **Salvar** do cadastro. |
| **Confirmar dados bancários** | Quadro, quando há troca pendente (só ADM) | Aceita a troca e libera o pagamento do fornecedor. |
| **Motivo da recusa** e **Recusar troca** | Quadro, quando há troca pendente (só ADM) | Desfaz a troca e devolve os dados bancários anteriores. O motivo é obrigatório. |
| **Motivo do bloqueio** e **Bloquear fornecedor** | Rodapé do quadro (só ADM) | Bloqueia o fornecedor. O motivo é obrigatório. |
| **Desbloquear fornecedor** | Rodapé do quadro, com o fornecedor bloqueado (só ADM) | Tira o bloqueio. |

## Passo a passo

### Cadastrar um fornecedor

1. Em **Clientes**, clique em **+ Novo cliente** e preencha o cadastro como de costume.
2. Em **Categoria**, escolha **Fornecedor** e salve o cadastro.
3. Abra o cadastro para editar: o quadro **Dados de pagamento do fornecedor** aparece abaixo dos vínculos.
4. Preencha os dados e clique em **Salvar dados de pagamento**.

### Trocar a conta ou o PIX de um fornecedor

1. Antes de trocar, confirme a mudança com o financeiro do fornecedor por outro canal (telefone ou WhatsApp conhecido), não pelo e-mail que pediu a troca.
2. Edite os campos do banco ou do PIX e clique em **Salvar dados de pagamento**.
3. Se você não é ADM, aparece "Dados de pagamento salvos. A troca dos dados bancários ficou pendente até o ADM confirmar." e o quadro fica amarelo, em **Troca pendente: aguardando o ADM**.

### Conferir e confirmar uma troca de dados bancários (ADM)

1. Abra o cadastro do fornecedor para editar.
2. O quadro mostra quem alterou, quando, e a tabela **Antes (confirmado)** e **Depois (pendente)** só com os campos que mudaram.
3. Se a troca está certa, clique em **Confirmar dados bancários**.
4. Se não está, escreva o **Motivo da recusa** e clique em **Recusar troca**: os dados anteriores voltam.

### Bloquear um fornecedor (ADM)

1. No rodapé do quadro, escreva o **Motivo do bloqueio** e clique em **Bloquear fornecedor**.
2. O quadro passa a mostrar **Fornecedor bloqueado**, com o motivo, quem bloqueou e quando.
3. Para tirar, clique em **Desbloquear fornecedor**.

## Regras e bloqueios

- Troca de **Código do banco**, **Banco**, **Agência**, **Conta**, **Tipo de conta**, **Titular**, **CPF/CNPJ do titular**, **Tipo de chave PIX** ou **Chave PIX** feita por quem não é ADM fica pendente até o ADM confirmar. Troca feita pelo ADM já fica confirmada.
- Enquanto a troca estiver pendente, o pagamento deste fornecedor não pode ser baixado no Contas a Pagar. A baixa de pagamentos chega numa próxima etapa do Contas a Pagar, já com essa trava.
- Forma de pagamento padrão, condições, produtos e observações não dependem de confirmação.
- O quadro só grava em cadastro já salvo com a categoria **Fornecedor** ou **Transportadora**. Em cadastro novo aparece "Salve o cadastro para preencher os dados de pagamento."; se a categoria foi trocada e o cadastro ainda não foi salvo, aparece "Salve o cadastro com a categoria Fornecedor ou Transportadora para preencher os dados de pagamento."
- Transportadora que recebe pagamento continua com a categoria **Transportadora**: não troque para **Fornecedor** nem crie outro cadastro com o mesmo CNPJ. Frete, **Despachar** e nota fiscal dependem da categoria **Transportadora**. Basta preencher o quadro no cadastro dela.
- Não existem dois fornecedores com o mesmo CPF/CNPJ. Clientes e transportadoras não têm essa trava.
- A ficha do cadastro mostra o quadro só para ver, sem botões.
- Toda gravação do quadro fica no histórico do sistema, com quem fez e quando.

## O que não confundir

- **Salvar dados de pagamento** grava só o quadro do fornecedor; o **Salvar** do rodapé grava o resto do cadastro.
- **Forma de pagamento padrão** do fornecedor (como a Ideal paga a ele) não é a **Formas de pagamento** da seção **Crédito / Financeiro** (como o cliente paga a Ideal).
- **Bloquear fornecedor** não é **Inativar cadastro**: o fornecedor bloqueado continua na lista; o bloqueio é do pagamento.

## Erros comuns

| O que aparece | Por que acontece | O que fazer |
|---|---|---|
| "Informe o tipo e a chave PIX juntos (ou deixe os dois em branco)." | Só um dos dois campos do PIX foi preenchido. | Preencha os dois ou apague os dois. |
| "O CPF/CNPJ do titular precisa ter 11 ou 14 dígitos." | Documento do titular incompleto. | Corrija o número. |
| "Sem permissão para esta ação em Contas a Pagar." | Seu perfil não tem a permissão da ação. | Peça ao ADM. |
| "Informe o motivo da recusa." ou "Informe o motivo do bloqueio." | O motivo ficou em branco. | Escreva o motivo. |
| "Já existe um fornecedor com este CPF/CNPJ. Abra o cadastro do fornecedor existente em vez de criar outro." | Já há um fornecedor com esse documento. | Use o cadastro que já existe. |
| "Não há troca de dados bancários pendente neste fornecedor." | Outra pessoa já confirmou ou recusou a troca. | Atualize a página. |

## Veja também

- [Clientes: lista de cadastros](cadastros-lista-de-clientes.md)

## Arquivos de origem

Arquivos de código de onde esta ficha saiu. O `scripts/checar-manual.mjs` lê esta lista: quando um deles muda e a ficha não, ele avisa. Um caminho por item, entre crases, a partir da raiz do repositório; pasta termina com `/` e vale para tudo dentro dela.

- `src/features/cadastros/components/FornecedorPagamentoCard.tsx`
- `src/features/cadastros/lib/fornecedor-pagamento.ts`
- `src/features/cadastros/services/cp-fornecedores.service.ts`
- `src/features/cadastros/services/cadastros.service.ts`
- `src/features/cadastros/CadastroFormPage.tsx`
- `src/features/cadastros/CadastroDetailPage.tsx`
- `src/features/usuarios-perfis/catalogo-permissoes.ts`
- `supabase/migrations/20261209d_cp_fornecedores.sql`
- `supabase/migrations/20261210a_cp_fornecedor_transportadora.sql`
