# Produtos: catálogo e cadastro de produto

> **Última revisão:** 30/11/2026
> **Caminho no menu:** Produtos → Catálogo
> **Endereço:** `/produtos` (lista), `/produtos/<número>` (ficha), `/produtos/<número>/editar` (edição), `/produtos/novo` (novo)

## Para que serve

É o catálogo de produtos que o orçamento, o Maestro e a produção usam. Aqui se consulta, cria, edita, duplica e inativa um produto, com preço, custo, prazo, dados fiscais, fotos e variações.

## Quem acessa

- Vê a lista e a ficha quem tem permissão de ver produtos.
- **+ Novo produto** e **Duplicar produto** pedem permissão de criar produtos. A tela de edição pede permissão de editar produtos.
- Na lista, **Inativar produto** e **Gerenciar fotos** só aparecem para quem tem a permissão correspondente. Administrador vê tudo.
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
| **Copiar dados fiscais** | Edição, seção **Dados fiscais** | Preenche os campos fiscais com os de outro produto; só grava ao salvar |
| **Adicionar** | Edição, seção **Fotos** | Envia a imagem escolhida |
| **Marcar principal** | Edição, **Acoes** da foto | Muda só na tela, não grava |
| **Excluir** | Edição, **Acoes** da foto | Tira a foto do cadastro na hora, depois da confirmação |
| **Adicionar variação** | Edição, seção **Variações do produto** | Escolhe uma variação do banco de variações |
| **Confirmar vínculo** | Janela **Adicionar variação existente** | Vincula a variação; grava ao salvar o produto |
| **Remover vínculo** | Edição, **Ações** da variação | Tira a variação deste produto; grava ao salvar |
| **Salvar alteracoes** / **Salvar produto** | Topo e rodapé do formulário | Grava o produto (edição / novo) |
| **Cancelar** | Rodapé do formulário | Sai sem gravar o que estiver pendente no formulário |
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

### Inativar ou reativar

1. Para inativar, use **Ações** → **Inativar produto** e confirme em **Inativar**.
2. Para reativar, edite o produto e escolha **Ativo** em **Produto ativo**.

## Regras e bloqueios

- O código do produto não muda na edição, e não dá para usar um código que já existe.
- Produto não é apagado: é inativado. Inativo some da busca do orçamento e da NF-e; pedidos e propostas existentes não mudam.
- Na ficha, o custo aparece como **Custo interno**. Produto sem custo informado mostra R$ 0,00.
- Se o custo não puder ser lido, a ficha e a edição não abrem. Isso evita gravar zero por cima do custo certo.
- O orçamento não usa o custo: ele calcula com valor unitário, valor fixo e extras das variações.
- **Quantidade mínima vendida** aceita só número inteiro a partir de 1.
- **Prazo em dias uteis** é o que conta o prazo. **Prazo (texto livre)** só aparece escrito.
- A lista carrega no máximo 100 produtos, em ordem de código. Produto além disso não aparece nela, nem na busca.
- Foto: JPG, PNG ou WEBP.
- **Campos do boletim** valem para pedidos novos.

## O que não confundir

- **Valor unitario** e **Valor fixo** formam o preço de venda; **Valor custo** é interno e não aparece na proposta.
- **Formato** é o texto que descreve o produto; **Formato (Produção)** é o formato usado pela produção.
- **Remover vínculo** tira a variação só deste produto; ela continua no banco de variações.
- **Inativar produto** não apaga o produto nem mexe em pedidos.

## Erros comuns

| O que aparece | Por que acontece | O que fazer |
|---|---|---|
| **Custo não salvo** | O produto foi gravado, mas a gravação do custo falhou (por exemplo, sem permissão ou sem conexão). | Edite de novo, confira o **Valor custo** e salve. Se repetir, avise o administrador. |
| **Produto não encontrado** | O código não existe, ou o produto ou o custo não pôde ser lido. | Volte à lista e tente de novo. Se repetir, avise o administrador. |
| "Este ID de produto já está sendo usado. Informe outro ID." | O código já é de outro produto. | Informe outro código. |
| **Não foi possível salvar** com "Revise os campos destacados antes de continuar." | Falta código ou nome, ou um número está inválido. | Corrija os campos em vermelho. |
| **Variações não sincronizadas** ou **Campos do boletim não sincronizados** | O produto foi gravado, mas essa parte não. | Edite de novo e salve. |
| "Esta acao ainda nao esta disponivel." | **Testar no Maestro** ainda não funciona. | Use o Maestro pelo menu. |

## Veja também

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
