# Produtos: catálogo e cadastro de produto

> **Última revisão:** 04/12/2026 (em **Ver opções**, a caixa **Trazer selecionado** faz a opção já vir escolhida no site e ao adicionar o produto num orçamento). 02/12/2026 (em **Ver opções** de cada variação, a caixa **Ativa neste produto** escolhe quais opções do grupo o produto oferece no orçamento e no site; cada foto do site pode ser vinculada a uma opção das variações, pelo lápis da foto; a pergunta 3 da aba **Site** passou a ser **Vende com acessórios fixos?**: com **Sim**, as opções marcadas já vêm no produto, e grupo sem **Múltipla escolha** aceita uma só). 01/12/2026 (a tela **Categorias do site** passou a se chamar **Categorias**; uma lista só de categorias: a do cadastro é a do site, e a aba **Site** só a mostra; **Variáveis que mudam o preço** usa as opções do produto; a lista e a busca mostram todos os produtos; campo **Nome na nota fiscal** na seção **Dados fiscais**; vazio, ele mostra em cinza o nome do produto)
> **Caminho no menu:** Produtos → Catálogo
> **Endereço:** `/produtos` (lista), `/produtos/<número>` (ficha), `/produtos/<número>/editar` (edição), `/produtos/novo` (novo)

## Para que serve

É o catálogo de produtos que o orçamento, o Maestro e a produção usam. Aqui se consulta, cria, edita, duplica e inativa um produto, com preço, custo, prazo, dados fiscais, fotos e variações. A aba **Site** da edição define o que o site de vendas mostra.

## Quem acessa

- Vê a lista e a ficha quem tem permissão de ver produtos.
- **+ Novo produto** e **Duplicar produto** pedem permissão de criar produtos. A tela de edição pede permissão de editar produtos.
- Na lista, **Inativar produto** e **Gerenciar fotos** só aparecem para quem tem a permissão correspondente. Administrador vê tudo.
- A aba **Site** fica na edição: pede permissão de editar produtos. O perfil de consulta não grava nela.
- O custo só é lido por quem está logado no Vibe. O perfil de consulta vê o custo, mas não grava.

## Botões e ações da tela

| Nome na tela | Onde fica | O que faz |
|---|---|---|
| **Ver variações** | Topo da lista | Abre o banco de variações |
| **+ Nova variação** | Topo da lista | Abre o cadastro de uma variação nova |
| **+ Novo produto** | Topo da lista | Abre o formulário em branco |
| **Limpar filtros** | Lista | Volta todos os filtros ao padrão |
| **Ver produto** | Menu **Ações** da linha | Abre a ficha do produto, só para ver |
| **Editar produto** | Menu **Ações** da lista e da ficha | Abre o formulário de edição |
| **Gerenciar variacoes** | Menu **Ações** | Abre a edição na seção de variações |
| **Duplicar produto** | Menu **Ações** | Abre um produto novo já preenchido com os dados deste |
| **Gerenciar fotos** | Menu **Ações** | Abre a edição na seção de fotos |
| **Testar no Maestro** | Menu **Ações** | Ainda não disponível |
| **Inativar produto** | Menu **Ações**, só em produto ativo | Pede confirmação e tira o produto do catálogo ativo |
| **Nome na nota fiscal** | Edição, seção **Dados fiscais** | Texto que sai como descrição do item na NF-e e na NFS-e; vazio, sai o nome do produto |
| **Copiar dados fiscais** | Edição, seção **Dados fiscais** | Preenche os campos fiscais com os de outro produto; só grava ao salvar |
| **Adicionar** | Edição, seção **Fotos** | Envia a imagem escolhida |
| **Marcar principal** | Edição, **Acoes** da foto | Muda só na tela, não grava |
| **Excluir** | Edição, **Acoes** da foto | Tira a foto do cadastro na hora, depois da confirmação |
| **Adicionar variação** | Edição, seção **Variações do produto** | Escolhe uma variação do banco de variações |
| **Confirmar vínculo** | Janela **Adicionar variação existente** | Vincula a variação; grava ao salvar o produto |
| **Remover vínculo** | Edição, **Ações** da variação | Tira a variação deste produto; grava ao salvar |
| **Ativa neste produto** | Edição, **Ações** → **Ver opções**, em cada opção | Desmarcada, a opção some deste produto no orçamento, na aba **Site** e no site; o grupo e os outros produtos não mudam; grava ao salvar |
| **Trazer selecionado** | Edição, **Ações** → **Ver opções**, em cada opção ativa | A opção já vem escolhida no site e ao adicionar o produto num orçamento; sem **Múltipla escolha**, uma só (marcar outra troca); grava ao salvar |
| **Salvar alteracoes** / **Salvar produto** | Topo e rodapé do formulário | Grava o produto (edição / novo) |
| **Cancelar** | Rodapé do formulário | Sai sem gravar o que estiver pendente no formulário |
| **Cadastro** / **Site** | Topo da edição | Troca de aba sem perder o que foi digitado |
| **Só no Vibe** / **Vibe e site** | Aba **Site**, pergunta 1 | Esconde ou mostra o produto no site; no Vibe ele continua |
| **Destaque** | Aba **Site** | Marca o produto como destaque do site |
| **Sim** / **Não** | Aba **Site**, pergunta 2, **Tem modelo/cor?** | Com **Sim**, o site pergunta o modelo/cor no carrinho; não muda o preço |
| **Sim** / **Não** | Aba **Site**, pergunta 3, **Vende com acessórios fixos?** | **Sim**: as opções marcadas já vêm no produto, somadas ao preço e ao peso. **Não**: o cliente escolhe entre as variações do **Cadastro** |
| **Obrigatório** / **Múltipla escolha** | Aba **Site**, em cada grupo da pergunta 3 | Regra do grupo neste produto; vale também para o orçamento; grava ao salvar |
| **Opções** | Aba **Site**, em cada grupo da pergunta 3 | Abre as opções do grupo, com preço e peso; marque as que já vêm no produto. Sem **Múltipla escolha**, marcar outra troca a marcada |
| Quadro da foto | Aba **Site**, opção marcada | Envia, troca ou retira a foto da opção; grava ao salvar |
| **Subir opção** / **Descer opção** | Aba **Site**, setas da opção marcada | Muda a ordem no site, dentro do grupo; grava ao salvar |
| **Tirar do site** | Aba **Site**, X da opção marcada | Desmarca a opção; a foto dela é apagada ao salvar |
| **Enviar foto** / **Trocar foto** / **Retirar foto** | Aba **Site**, quadro no começo do valor | Foto opcional do valor; grava ao salvar |
| Campos da **Ficha técnica** | Aba **Site**, **Ficha técnica** | Mudam a ficha do site; vazio volta ao valor do cadastro |
| **Acrescentar linha** / **Remover linha** | Aba **Site**, **Ficha técnica** | Acrescenta ou tira uma linha livre (nome e valor); grava ao salvar |
| **Subir linha** / **Descer linha** | Aba **Site**, **Ficha técnica** | Muda a ordem das linhas acrescentadas |
| **Enviar fotos** | Aba **Site**, **Fotos do site** | Envia uma ou mais fotos na hora |
| **Tornar principal** | Aba **Site**, estrela na foto | Leva a foto para o primeiro lugar |
| **Vincular a uma opção** | Aba **Site**, lápis na foto | Abre as opções das variações ligadas ao produto, mais **Nenhuma**; quando o cliente escolhe essa opção, o site mostra esta foto como principal; grava ao salvar |
| **Mover para trás** / **Mover para a frente** | Aba **Site**, setas na foto | Muda a ordem da foto |
| **Excluir foto** | Aba **Site**, lixeira na foto | Tira a foto do site e apaga o arquivo, depois da confirmação |
| **Restaurar enquadramento** | Aba **Site** | Volta a foto ao centro, sem zoom |
| **Subir** / **Descer** / **Retirar** | Aba **Site**, **Relacionados** | Ordena ou tira um produto relacionado |
| **Salvar site** | Rodapé da aba **Site** | Grava só a aba **Site** |
| **Voltar ao topo** | Rodapé do formulário | Rola a tela para cima |

## Passo a passo

### Achar um produto

1. Digite nome, código, categoria ou apelido na busca.
2. Se precisar, filtre por categoria, status, **Variacoes**, **Fotos** ou **Prateleira**.
3. Clique em **Ações** → **Ver produto**.

### Mudar preço ou custo

1. Abra **Ações** → **Editar produto**.
2. Na seção **Valores**, mude **Valor unitario**, **Valor fixo** ou **Valor custo**.
3. Clique em **Salvar alteracoes**.
4. Se aparecer **Custo não salvo**, o resto do produto foi gravado e só o custo ficou como estava. Edite de novo e salve.

### Criar um produto

1. Clique em **+ Novo produto**.
2. Informe o código em **id_produto**, o **Nome real** e os demais dados.
3. Clique em **Salvar produto**.
4. Abra o produto em edição e preencha **Formato (Produção)**, **Modelo / Cor (Produção)**, **Quantidade mínima vendida** e **Tipo de blocagem**: esses quatro campos só são gravados na edição.

### Duplicar um produto

1. Clique em **Ações** → **Duplicar produto**.
2. Informe um código novo em **id_produto** e revise os dados, inclusive o custo, que vem do original.
3. Clique em **Salvar produto**. A cópia nasce inativa; as fotos e as variações são copiadas, e o código de barras não.

### Pôr um produto no site

1. Abra **Ações** → **Editar produto** e clique na aba **Site**.
2. Confira a **Categoria**, que vem da aba **Cadastro**, e o **Endereço (slug)**, que já vem sugerido.
3. Preencha os textos. Sem **Título**, o site usa o nome do cadastro.
4. Se o preço do site for diferente do cadastro, preencha **Preço no site**. Vazio usa o **Valor unitario**.
5. Clique em **Salvar site** e depois em **Enviar fotos**.
6. Arraste as fotos para ordenar: a primeira é a principal.
7. Clique numa foto e, na prévia quadrada, clique no ponto que deve ficar no centro. Ajuste o **Zoom** e escreva o **Texto alternativo**.
8. Em **Relacionados**, busque e escolha os produtos.
9. Na pergunta 1, marque **Vibe e site** e clique em **Salvar site**.

### Vender no site com acessórios fixos

Com **Não** na pergunta 3, o site mostra as variações da aba **Cadastro**, como o orçamento, e o cliente escolhe.

1. Na aba **Site**, na pergunta 3, **Vende com acessórios fixos?**, marque **Sim**.
2. Em cada grupo, confira **Obrigatório** e **Múltipla escolha**. Mudar aqui muda também o orçamento.
3. Abra **Opções** e marque as que já vêm no produto. Nome, preço e peso já vêm das variações do produto e são somados ao produto. Em grupo sem **Múltipla escolha**, só fica uma: marcar outra troca a marcada.
4. Se quiser, envie a foto de cada opção no quadro à esquerda.
5. Ordene com **Subir opção** e **Descer opção** e clique em **Salvar site**.

### Vincular uma foto do site a uma opção

1. Na aba **Site**, em **Fotos do site**, clique no lápis da foto.
2. Escolha a opção que a foto mostra (ex.: **Mosquete Metal**) ou **Nenhuma**. Cada foto fica com uma opção, no máximo.
3. Clique em **Salvar site**.
4. Se a opção for inativada ou desligada do produto, o vínculo fica guardado, mas o site deixa de usá-lo. A foto mostra **fora do site (inativa ou desligada)**.

### Mudar a ficha técnica do site

1. Na aba **Site**, vá à seção **Ficha técnica**. Os campos já vêm com o que o site mostra.
2. Mude o que precisar. Para voltar ao valor do cadastro, apague o campo.
3. Se quiser, clique em **Acrescentar linha** e preencha nome e valor (ex.: Impressão, frente e verso).
4. Clique em **Salvar site**.

### Inativar ou reativar

1. Para inativar, use **Ações** → **Inativar produto** e confirme em **Inativar**.
2. Para reativar, edite o produto e escolha **Ativo** em **Produto ativo**.

## Regras e bloqueios

- O código do produto não muda na edição, e não dá para usar um código que já existe.
- Produto não é apagado: é inativado. Inativo some da busca do orçamento e da NF-e; pedidos e propostas existentes não mudam.
- Na ficha, o custo aparece como **Custo interno**. Produto sem custo informado mostra R$ 0,00.
- Se o custo não puder ser lido, a ficha e a edição não abrem. Isso evita gravar zero por cima do custo certo.
- O orçamento não usa o custo: ele calcula com valor unitário, valor fixo e extras das variações.
- **Nome na nota fiscal** é opcional, até 120 caracteres, e sai na nota como foi digitado (espaços no começo e no fim são tirados ao salvar). Ele é copiado quando o item entra na proposta: vale para itens incluídos depois de salvar o produto. Item que já está em proposta ou pedido, rascunho de nota e nota emitida não mudam. Trocar o produto de um item troca também o nome. Pedido copiado usa o nome que o cadastro tem no momento da cópia.
- Com o **Nome na nota fiscal** vazio, o campo mostra em cinza o **Nome real** do produto e, embaixo, "Vazio: a nota sai com o nome do produto." O texto em cinza é só indicação: não é gravado, e some quando se digita.
- **Copiar dados fiscais** não copia o **Nome na nota fiscal**. **Duplicar produto** copia.
- **Quantidade mínima vendida** aceita só número inteiro a partir de 1.
- **Prazo em dias uteis** é o que conta o prazo. **Prazo (texto livre)** só aparece escrito.
- A lista e a busca mostram todos os produtos, ativos e inativos, em ordem de código.
- Foto: JPG, PNG ou WEBP.
- **Campos do boletim** valem para pedidos novos.
- A **Categoria** é escolhida na aba **Cadastro** e é obrigatória. A lista vem de **Produtos** → **Categorias**, inclusive as ocultas no site e a ADM, que é só do Vibe.
- No site aparece só o produto ativo no cadastro, de categoria visível e com **Vibe e site** marcado. O mesmo vale para os relacionados.
- A conta do site é a do orçamento: quantidade × (preço + extras das variações) + valor fixo, com a quantidade mínima. O site não mostra custo, dados fiscais nem preço especial de cliente.
- Os acessórios do site são as opções que o orçamento oferece para o produto, com o mesmo nome, preço e peso. Mudou nas variações, muda no site.
- **Obrigatório** e **Múltipla escolha** são um só para o site e para o orçamento: mudar na aba **Site** muda na aba **Cadastro**, e vice-versa. Proposta já gravada não muda.
- **Tem modelo/cor?** com **Sim** usa os modelos/cores do formato de produção do produto, mostrados abaixo da pergunta.
- Na pergunta 3, com **Não**, a lista de acessórios do site vai vazia, as opções já marcadas ficam guardadas e as regras dos grupos não mudam.
- Com **Sim**, marque ao menos uma opção, e ao menos uma de cada grupo obrigatório.
- Opção inativada, ou de grupo tirado do produto, não vai para o site. A marca e a foto ficam guardadas e voltam se ela voltar.
- Peso, valor fixo e variações do site vêm do cadastro. **Medida**, **Produção** e **Quantidade mínima** vêm do cadastro até serem editadas na **Ficha técnica**; **Material** e **Venda por** são só do site.
- Editar a **Ficha técnica** não muda o cadastro nem o orçamento. Campo igual ao do cadastro não é guardado: segue o cadastro.
- A **Quantidade mínima** do site vale na calculadora do site e pode ser maior que a do cadastro, nunca menor. Se a do cadastro subir depois, vale a maior.
- As linhas acrescentadas vêm depois das cinco da ficha, até 30, sem nome repetido.
- Cada produto tem um endereço (slug) só dele, com letras minúsculas sem acento, números e hífen.
- Fotos do site só podem ser enviadas depois do primeiro **Salvar site**: JPG, PNG ou WEBP, até 8 MB cada. Enviar e excluir valem na hora; ordem, enquadramento e texto alternativo valem ao salvar.

## O que não confundir

- **Valor unitario** e **Valor fixo** formam o preço de venda; **Valor custo** é interno e não aparece na proposta.
- **Formato** é o texto que descreve o produto; **Formato (Produção)** é o formato usado pela produção.
- **Nome real** é o nome do produto no Vibe, na proposta e na produção; **Nome na nota fiscal** só aparece na NF-e e na NFS-e.
- **Remover vínculo** tira a variação só deste produto; ela continua no banco de variações.
- **Ativa neste produto**: todas as opções começam marcadas, e uma opção nova no grupo já nasce marcada. Desmarcada, a opção some deste produto no orçamento, na aba **Site**, no site e na cotação de frete do site. Grupo obrigatório precisa de ao menos uma opção ativa: o **Salvar alteracoes** recusa. Orçamento já gravado não muda: o item reaberto continua mostrando a opção que tinha, e ela só sai se alguém trocar.
- **Trazer selecionado**: começa desmarcada. Só opção ativa neste produto pode ser marcada; desmarcar **Ativa neste produto** tira a marca. Em grupo sem **Múltipla escolha**, fica uma só, e desligar **Múltipla escolha** deixa só a primeira marcada. Vale ao adicionar o produto num orçamento; item já gravado não muda. **Duplicar produto** leva a marca.
- **Salvar site** grava só a aba **Site**; **Salvar alteracoes** grava só a aba **Cadastro**.
- **Fotos** (aba **Cadastro**) são as do Vibe e do Maestro; **Fotos do site** são outras e só aparecem no site.
- **Preço no site** não muda o preço do orçamento.
- Trocar a **Categoria** no cadastro muda o produto de lugar também no site.
- **Variações do produto** definem opções e preços; a aba **Site** escolhe quais delas vão para o site. Marcar ou desmarcar opção não muda o orçamento; **Obrigatório** e **Múltipla escolha** mudam.
- **Inativar produto** não apaga o produto nem mexe em pedidos.

## Erros comuns

| O que aparece | Por que acontece | O que fazer |
|---|---|---|
| **Custo não salvo** | O produto foi gravado, mas a gravação do custo falhou (por exemplo, sem permissão ou sem conexão). | Edite de novo, confira o **Valor custo** e salve. Se repetir, avise o administrador. |
| **Produto não encontrado** | O código não existe, ou o produto ou o custo não pôde ser lido. | Volte à lista e tente de novo. Se repetir, avise o administrador. |
| "Este ID de produto já está sendo usado. Informe outro ID." | O código já é de outro produto. | Informe outro código. |
| **Não foi possível salvar** com "Revise os campos destacados antes de continuar." | Falta código, nome ou categoria, ou um número está inválido. | Corrija os campos em vermelho. |
| **Variações não sincronizadas** ou **Campos do boletim não sincronizados** | O produto foi gravado, mas essa parte não. | Edite de novo e salve. |
| **Não foi possível salvar o site** | O endereço (slug) ou o preço é inválido, ou o endereço já é de outro produto. | Corrija o que o aviso diz e salve. Se falar em perfil, peça a quem pode editar produtos. |
| **Acessórios não salvos** | Os dados do site foram gravados, mas os acessórios não. | Leia o motivo no aviso e clique em **Salvar site** de novo. |
| **Regras dos grupos não salvas** | Os dados do site foram gravados, mas **Obrigatório** e **Múltipla escolha** não. | Leia o motivo no aviso. Se um grupo foi tirado do produto, recarregue a página. |
| "A quantidade mínima do site não pode ser menor que a do cadastro" | O orçamento recusaria o pedido. | Use um número maior ou igual, ou apague o campo. |
| **Foto não aceita** | A foto da opção é grande demais ou de outro tipo. | Use JPG, PNG ou WEBP de até 8 MB. |
| **Foto não enviada** | Arquivo grande demais, de outro tipo, ou falha no envio. | Use JPG, PNG ou WEBP de até 8 MB e tente de novo. |
| **Dados do site não carregados** | A leitura falhou; a tela não abre para não gravar por cima. | Clique em **Tentar de novo**. |
| "Esta acao ainda nao esta disponivel." | **Testar no Maestro** ainda não funciona. | Use o Maestro pelo menu. |

## Veja também

- [Produtos: categorias](produtos-categorias-site.md)
- [Proposta: aba Orçamento (produtos)](proposta-produtos.md)
- [Maestro: perguntar ao assistente](maestro.md)

## Arquivos de origem

Arquivos de código de onde esta ficha saiu. O `scripts/checar-manual.mjs` lê esta lista: quando um deles muda e a ficha não, ele avisa. Um caminho por item, entre crases, a partir da raiz do repositório; pasta termina com `/` e vale para tudo dentro dela.

- `src/app/(erp)/produtos/page.tsx`
- `src/app/(erp)/produtos/novo/page.tsx`
- `src/app/(erp)/produtos/[id]/`
- `src/features/produtos/ProdutosListPage.tsx`
- `src/features/produtos/ProdutoDetailPage.tsx`
- `src/features/produtos/ProdutoDetailRouteClient.tsx`
- `src/features/produtos/ProdutoFormPage.tsx`
- `src/features/produtos/ProdutoFormRouteClient.tsx`
- `src/features/produtos/services/produtos.service.ts`
- `src/features/produtos/services/produtos-custo.service.ts`
- `src/features/produtos/ProdutoSiteTab.tsx`
- `src/features/produtos/components/ProdutoSiteFotos.tsx`
- `src/features/produtos/components/EnquadramentoDaFoto.tsx`
- `src/features/produtos/components/ProdutoSiteVariaveis.tsx`
- `src/features/produtos/components/ProdutoSiteFicha.tsx`
- `src/features/produtos/lib/site-ficha.ts`
- `src/features/produtos/lib/site-produto.ts`
- `src/features/produtos/lib/site-variaveis.ts`
- `src/features/produtos/services/site-variaveis.service.ts`
- `src/features/produtos/services/produto-site.service.ts`
