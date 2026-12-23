# Clientes: lista de cadastros

> **Última revisão:** 22/12/2026 (**Qtd/Pedidos** e **Data Ult Pedido** contam também os pedidos em Liberado; vínculo de sócio que paga pedido em Liberado não pode ser removido). 10/12/2026 (filtro **Tipo** ganhou **Fornecedores**, que inclui transportadora com dados de pagamento; o cadastro de fornecedor e o de transportadora têm o quadro **Dados de pagamento do fornecedor**). 02/12/2026, 25/11/2026
> **Caminho no menu:** Clientes
> **Endereço:** `/cadastros`

## Para que serve

É a lista de todos os cadastros: clientes, transportadoras e fornecedores. O fornecedor é cadastrado aqui mesmo, com a categoria **Fornecedor**; os dados de pagamento dele ficam num quadro dentro do cadastro (veja [Fornecedor: dados de pagamento](cadastros-fornecedor-dados-de-pagamento.md)). Aqui você acha um cliente pelo ID, pelo documento, pelo nome, pelo telefone, pelo WhatsApp ou pelo e-mail, e dali abre, edita ou cria uma proposta para ele.

## Quem acessa

- Qualquer usuário com acesso ao sistema abre a lista.
- **Consultar crédito** aparece só para Administrador e Super Admin.
- **Inativar cadastro** aparece para todos, mas só grava para quem tem permissão de escrita no cadastro; sem ela, aparece um aviso de erro.
- **Inativar** e **Reativar** um contato do cliente: quem pode editar o cadastro (Administrador, Super Admin ou a permissão **Editar Cadastros**).

## Botões e ações da tela

Nomes exatamente como aparecem na tela, inclusive maiúsculas, acentos e erros de grafia.

| Nome na tela | Onde fica | O que faz |
|---|---|---|
| **Recebidos pelo link** | Topo da tela | Abre a fila dos cadastros que os clientes preencheram pelo link. |
| **+ Novo cliente** | Topo da tela | Abre o formulário de cadastro novo. |
| **Cadastros ativos** | Card no topo | Mostra quantos cadastros ativos existem. |
| **Aniversariantes do dia** | Card no topo (só aparece quando há algum) | Abre a lista dos clientes com data comemorativa hoje. |
| Campo **Buscar por ID do cliente, documento, nome fantasia, nome, telefone, WhatsApp ou e-mail** | Barra de filtros | Busca o cliente. A lista atualiza sozinha depois que você para de digitar. |
| **Tipo** (**Todos**, **Clientes**, **Transportadoras**, **Fornecedores**) | Barra de filtros | Mostra todos os cadastros ou só um tipo. |
| **Mostrar inativos** | Barra de filtros | Inclui na lista os cadastros inativados. |
| **Limpar filtros** | Barra de filtros | Apaga a busca, volta o **Tipo** para **Todos** e desmarca **Mostrar inativos**. |
| **Encontrado por ...** | Abaixo do nome do cliente, na lista | Diz por qual campo o cliente apareceu na busca (veja abaixo). |
| **Acoes** | Coluna **Ações** de cada linha (computador) | Abre o menu da linha. |
| **Ver** | Cartão do cliente (celular) | Abre a ficha do cadastro. |
| **Mais** | Cartão do cliente (celular) | Abre o menu do cartão. |
| **Ver cadastro** | Menu **Acoes** | Abre a ficha do cadastro, só para ver. |
| **Editar cadastro** | Menus **Acoes** e **Mais** | Abre o cadastro para editar. |
| **Criar proposta** | Menus **Acoes** e **Mais** | Abre a Nova proposta já com este cliente. |
| **Consultar crédito** | Menus **Acoes** e **Mais** (só Administrador e Super Admin) | Abre a janela **Conta Corrente** do cliente. |
| **Abrir WhatsApp** | Menus **Acoes** e **Mais** | Ainda não funciona: mostra "Esta ação ainda não está disponível." |
| **Ver financeiro** | Menu **Acoes** | Ainda não funciona: mostra "Esta ação ainda não está disponível." |
| **Inativar cadastro** | Menus **Acoes** e **Mais** | Abre a confirmação **Inativar cadastro**. |
| **Anterior** / **Proxima** | Rodapé da lista | Passa as páginas, de 100 cadastros cada. |
| Lixeira (dica: "Remover contato") | Edição do cadastro, seção **Contatos**, no contato que ainda não foi salvo | Tira o contato do formulário. |
| **Inativar** | Edição do cadastro, seção **Contatos**, no contato já salvo | Passa o contato para o grupo **Inativos**. Grava no **Salvar**. |
| **Inativos (N)** | Edição e ficha do cadastro, seção **Contatos** | Abre e fecha o grupo dos contatos inativados. Começa fechado. |
| **Reativar** | Grupo **Inativos** da edição do cadastro | Devolve o contato à lista de ativos. Grava no **Salvar**. |
| **Cargo** (lista: **Sem cargo**, **Comprador**, **Financeiro**) | Edição do cadastro, seção **Contatos** | Escolhe o cargo do contato. Grava no **Salvar**. |

Clicar na linha do cliente (fora do menu) abre o cadastro direto para editar.

## Passo a passo

### Buscar um cliente por ID ou documento

1. Digite o número no campo de busca.
2. Se o número for o ID de um cliente, ele aparece em primeiro lugar.
3. Logo abaixo vêm os clientes cujo CPF ou CNPJ contém esse número.
4. O CPF ou CNPJ completo pode ser digitado com pontos, barra e traço.

### Buscar um cliente por nome ou nome fantasia

1. Digite um pedaço do nome, do nome fantasia ou do apelido no campo de busca.
2. Maiúsculas e minúsculas não fazem diferença.
3. A busca por letras também acha pela cidade do cadastro.

### Buscar um cliente por telefone ou WhatsApp

1. Digite só os números, sem parênteses, espaço ou traço. Bastam 4 dígitos.
2. Pode digitar com ou sem o DDD, e com ou sem o 55 na frente.
3. A busca olha o **Telefone**, o **WhatsApp 1** e o **WhatsApp 2** do cadastro, mesmo que o número esteja gravado com parênteses e traço.
4. A lista mostra primeiro o cliente cujo ID é o número digitado, depois os que batem pelo documento e, por último, os que batem pelo telefone ou WhatsApp.
5. Abaixo do nome aparece **Encontrado por**, com o campo e o número que bateram.

### Buscar um cliente por e-mail

1. Digite um pedaço do e-mail no campo de busca (por exemplo, o que vem antes ou depois da @).
2. A busca olha o **E-mail** e o **E-mail de contato** do cadastro.
3. Abaixo do nome aparece **Encontrado por**, com o campo e o e-mail que bateram.

### Entender o "Encontrado por"

1. O rótulo aparece só quando o cliente veio na busca pelo telefone, pelo WhatsApp ou pelo e-mail.
2. Ele diz qual campo bateu: **WhatsApp 1**, **WhatsApp 2**, **Telefone**, **E-mail** ou **E-mail de contato**, seguido do valor gravado.
3. Quando o cliente veio pelo ID, pelo nome ou pelo documento, o rótulo não aparece: o motivo já está à vista na linha.

### Ver só clientes, só transportadoras ou só fornecedores

1. No campo **Tipo**, escolha **Clientes**, **Transportadoras** ou **Fornecedores**.
2. Para voltar a ver tudo, escolha **Todos**.
3. O filtro vale junto com a busca: buscar um telefone com **Clientes** escolhido traz só clientes.
4. **Fornecedores** traz os cadastros com a categoria **Fornecedor** e também as transportadoras que têm dados de pagamento preenchidos. Na linha, a transportadora continua aparecendo como **Transportadoras**.

### Mostrar cadastros inativos

1. Marque **Mostrar inativos**.
2. Os inativados entram na lista com a etiqueta **Inativo** ao lado do nome.
3. Desmarque para voltar a ver só os ativos. Sem a marcação, a tela avisa **Somente cadastros ativos**.

### Abrir ou editar um cadastro

1. No computador, clique na linha do cliente para abrir o cadastro já em edição.
2. Para só ver, use **Acoes** → **Ver cadastro**.
3. No celular, toque em **Ver** para abrir a ficha, ou em **Mais** → **Editar cadastro**.

### Criar uma proposta para um cliente da lista

1. Ache o cliente.
2. Use **Acoes** (ou **Mais**, no celular) → **Criar proposta**.
3. A Nova proposta abre com o cliente já preenchido. Dá para trocar o cliente lá, se precisar.

### Inativar um cadastro

1. Use **Acoes** (ou **Mais**) → **Inativar cadastro**.
2. Na confirmação **Inativar cadastro**, confira o nome e o ID e clique em **Inativar cadastro**. **Cancelar** fecha sem mudar nada.
3. O cadastro sai da lista de ativos e fica indisponível para novas propostas. Nenhum dado é apagado.

### Inativar ou reativar um contato do cliente

1. Abra o cadastro em edição e vá à seção **Contatos**.
2. No contato que não deve mais ser usado (um repetido ou antigo, por exemplo), clique em **Inativar**. Ele sai da lista e vai para o grupo **Inativos**.
3. Clique em **Salvar**. Só a partir daí o contato deixa de aparecer para escolher.
4. Para trazer de volta, abra **Inativos**, clique em **Reativar** no contato e em **Salvar**.
5. Contato que você acabou de adicionar e ainda não salvou continua com a lixeira: ele sai do formulário sem ser gravado.

### Marcar o endereço Principal (endereço da nota fiscal)

1. Abra o cadastro em edição e vá à seção **Enderecos**.
2. No endereço que deve ser o principal, escolha **Principal** no campo **Tipo**.
3. O endereço que era **Principal** passa sozinho para **Entrega**. Sempre fica um principal só.
4. Clique em **Salvar**. Só então a troca é gravada.

### Ver os endereços de entrega iguais agrupados

1. Abra o cadastro (para ver ou em edição) e vá à seção **Enderecos**.
2. Endereços de **Entrega** iguais aparecem num cartão só. O cartão mostra o endereço, o recebedor e **Usado em N pedidos**, com os números dos pedidos.
3. Clique no cartão para ver as linhas iguais, uma por uma. Clique de novo para fechar.
4. Para corrigir um endereço, abra o cartão e edite a linha, como sempre. A mudança vale só para aquela linha e para os pedidos que usam aquela linha.

## Regras e bloqueios

- A lista abre só com cadastros ativos, os mais recentes primeiro, em páginas de 100.
- Telefone e WhatsApp só são procurados quando você digita só números, a partir de 4 dígitos. Com menos de 4 dígitos, a busca olha só o ID e o documento.
- Número digitado com parênteses, espaço ou traço só é achado se estiver gravado exatamente daquele jeito. Digite só os números.
- A busca olha só os campos do cadastro do cliente. Os telefones e e-mails dos contatos do cliente (as pessoas cadastradas dentro dele) não entram.
- A busca, o **Tipo**, o **Mostrar inativos** e a página ficam no endereço da tela: atualizar a página ou abrir o link copiado mostra a mesma lista.
- Contato já salvo não é apagado: é inativado. O contato inativo não aparece para escolher na proposta nova, na troca de cliente da proposta nem no Maestro, e não recebe os envios automáticos da cobrança (e-mail e WhatsApp).
- Proposta, pedido e nota antigos continuam mostrando o contato que usaram, mesmo inativo. Na edição dessa proposta, ele continua selecionado.
- Contato novo digitado na proposta com o mesmo nome de um contato inativo vira um contato novo e ativo no cadastro.
- O card **Contatos** da ficha do cadastro conta só os ativos.
- Na seção **Enderecos**, só endereços de **Entrega** se agrupam, e só quando tudo é igual: recebedor, documento do recebedor, CEP, logradouro, número, complemento, bairro, cidade e UF. Uma letra diferente (por exemplo "Centro" e "CENTRO") deixa os dois separados. A observação e a data não contam.
- O agrupamento é só da tela: nenhum endereço é apagado nem juntado, e cada pedido continua com o endereço que escolheu.
- Até 25/11/2026 o link do cliente gravava um endereço de entrega novo a cada pedido, mesmo igual a um que o cliente já tinha. Por isso há clientes com várias linhas iguais. Desde essa data, o link reaproveita o endereço igual.
- O cartão agrupado não mostra a observação "portal-entrega-pedido:...", que é uma marca interna do link do cliente. Ela continua aparecendo nas linhas, quando o cartão está aberto.
- O cadastro tem sempre um endereço **Principal**, e só um: o **Salvar** recusa cadastro sem principal ("O cadastro deve conter pelo menos um endereço do tipo Principal."). Qualquer endereço pode ser marcado como **Principal**, inclusive um novo; o que era principal vira **Entrega**.
- O **Principal** é o endereço do destinatário na NF-e e na NFS-e de quem paga o pedido. Trocar o principal muda as notas emitidas depois; nota já emitida não muda. Os pedidos continuam com o endereço de entrega que escolheram.
- Na consulta do CNPJ, o Vibe tira os espaços repetidos e das pontas do nome, da rua, do complemento, do bairro e da cidade antes de gravar. Cadastro antigo que ainda tem esses espaços só é limpo quando alguém reconsulta o CNPJ e aplica.
- Na consulta do CNPJ, a **Inscrição estadual** é sempre a ativa do mesmo estado do endereço. Isso vale para clientes e transportadoras, no cadastro novo, no **Reconsultar** e no cadastro online. Empresa com inscrição só em outros estados entra sem inscrição e como não contribuinte: confira antes de emitir nota.
- No **Reconsultar**, se a Receita não trouxer inscrição ativa desse estado, a inscrição e o tipo de contribuinte do cadastro ficam como estão. Inscrição preenchida nunca é trocada por vazio nem pela de outro estado.
- Quando a inscrição vai mudar, a janela do **Reconsultar** mostra o aviso **A inscrição estadual vai mudar**, com **Antes** e **Depois**. Nada é gravado até clicar em **Aplicar ao cadastro**.
- Em cliente com CNPJ, o principal vem da Receita e não se edita. Se outro endereço for marcado como **Principal**, uma nova consulta do CNPJ grava os dados da Receita nesse novo principal.
- O **Cargo** do contato é escolhido numa lista: **Comprador**, **Financeiro** ou **Sem cargo**. Não dá para digitar outro cargo, nem no cadastro nem nas janelas de contato da proposta. Os cargos digitados antes de 06/11/2026 foram convertidos: o que tinha "financeiro" virou **Financeiro**, o resto virou **Comprador**.
- Vínculo de sócio não pode ser removido enquanto o sócio for o pagador de pedido em Liberado ou em qualquer etapa seguinte, até ENTREGUE. Aparece **Remoção bloqueada**: "Este vínculo participa de propostas aprovadas." Sócio com pagamento já recebido também não pode ser removido.

## O que não confundir

- **Qtd/Pedidos** e **Data Ult Pedido** consideram só os pedidos que estão hoje em Liberado (inclusive os antigos gravados como Aprovado). Pedido que já seguiu para a produção, a expedição ou a entrega não entra nessa conta.
- **Ver cadastro** abre a ficha só para ver; clicar na linha ou **Editar cadastro** abre para editar.
- **Inativar cadastro** não apaga: o cadastro some da lista de ativos e volta a aparecer com **Mostrar inativos**.
- Esta lista e a busca do campo **1. Cliente** da Nova proposta seguem a mesma regra para telefone e WhatsApp, mas são telas diferentes.
- **Total filtrado**, no rodapé, é o total da busca; **Cadastros ativos**, no topo, é o total de ativos, sem filtro.
- **Inativar cadastro** inativa o cliente inteiro; **Inativar**, na seção **Contatos**, inativa só uma pessoa dentro dele.
- O cartão de endereços iguais não é um endereço novo: são várias linhas iguais mostradas juntas. Editar uma delas não muda as outras.

## Erros comuns

| O que aparece | Por que acontece | O que fazer |
|---|---|---|
| **Nenhum cadastro encontrado** | Nada bate com a busca e os filtros. | Confira o **Tipo** e o **Mostrar inativos**, digite o telefone só com números ou clique em **Limpar filtros**. |
| **Não foi possível inativar** com "Sem permissão para inativar este cadastro." | Seu perfil não tem permissão de escrita no cadastro. | Peça a um administrador. |
| "Esta ação ainda não está disponível." | **Abrir WhatsApp** e **Ver financeiro** ainda não funcionam. | Abra o cadastro e use os dados de lá. |

## Veja também

- [Cadastros: Recebidos pelo link](cadastros-recebidos-pelo-link.md)
- [Proposta: aba Geral](proposta-geral.md)
- [Maestro: perguntar ao assistente](maestro.md)
- [Fornecedor: dados de pagamento, dados bancários e PIX](cadastros-fornecedor-dados-de-pagamento.md)

## Arquivos de origem

Arquivos de código de onde esta ficha saiu. O `scripts/checar-manual.mjs` lê esta lista: quando um deles muda e a ficha não, ele avisa. Um caminho por item, entre crases, a partir da raiz do repositório; pasta termina com `/` e vale para tudo dentro dela.

- `src/app/(erp)/cadastros/page.tsx`
- `src/features/cadastros/CadastrosListPage.tsx`
- `src/features/cadastros/components/ConfirmarInativacaoModal.tsx`
- `src/features/cadastros/services/cadastros-read.service.ts`
- `src/features/cadastros/lib/busca-cliente-por-digitos.ts`
- `src/features/cadastros/lib/contatos-ativos.ts`
- `src/features/cadastros/lib/cargo-contato.ts`
- `src/features/cadastros/lib/agrupar-enderecos-entrega.ts`
- `src/features/cadastros/lib/marcar-principal.ts`
- `src/features/cadastros/components/GrupoEnderecosEntregaCard.tsx`
- `src/features/cadastros/components/CampoCargoContato.tsx`
- `src/features/cadastros/CadastroFormPage.tsx`
- `src/features/cadastros/CadastroDetailPage.tsx`
