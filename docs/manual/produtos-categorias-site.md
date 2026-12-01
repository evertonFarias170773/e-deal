# Produtos: categorias

> **Última revisão:** 01/12/2026 (a tela passou a se chamar **Categorias**; contagem no Vibe e no site; ADM na lista; nome repetido recusado; **Excluir** para categoria sem produto; lista única: é a categoria do cadastro do produto; ocultar a categoria tira os produtos dela do site). 30/11/2026 (tela nova)
> **Caminho no menu:** Produtos → Categorias
> **Endereço:** `/produtos/categorias-site`

## Para que serve

É o único lugar para criar e editar as categorias dos produtos, no Vibe e no site de vendas: nome, frase curta, ordem, visibilidade e capa. É a lista da **Categoria** no cadastro do produto e a fonte do menu e da Loja do site.

## Quem acessa

- Quem tem permissão de editar produtos. Sem ela, o item não aparece no menu.
- O perfil de consulta não grava.

## Botões e ações da tela

| Nome na tela | Onde fica | O que faz |
|---|---|---|
| **Nova categoria** | Topo da tela | Abre o formulário em branco |
| Alça de pontos | Começo de cada linha | Arraste para mudar a ordem; grava na hora |
| **Subir** / **Descer** | Setas da linha | Muda a ordem uma posição; grava na hora |
| **Ocultar no site** / **Mostrar no site** | Olho da linha | Tira ou põe a categoria e os produtos dela no site; grava na hora. No Vibe nada muda |
| **Excluir** | Lixeira da linha | Exclui a categoria sem produto. Com produto, diz quantos e oferece **Ocultar no site** |
| Nome da categoria | Linha | Abre a categoria para editar |
| **Enviar capa** / **Trocar capa** | Formulário, **Capa** | Escolhe a foto e mostra a prévia; só grava ao salvar |
| **Zoom** | Formulário, **Capa** | Aproxima a foto |
| **Restaurar enquadramento** | Formulário, **Capa** | Volta a foto ao centro, sem zoom |
| **Usar foto do produto** | Formulário, **Capa** | Tira a capa própria; só grava ao salvar |
| **Salvar categoria** | Fim do formulário | Grava nome, frase e capa |

## Passo a passo

### Criar uma categoria

1. Clique em **Nova categoria**.
2. Preencha **Nome** e **Frase curta**. O **Endereço (slug)** já vem sugerido: confira, porque ele não muda depois.
3. Se quiser, envie a capa e clique em **Salvar categoria**.
4. A categoria já vale no Vibe e nasce oculta no site, no fim da lista, antes da ADM. Clique em **Mostrar no site** quando estiver pronta.
5. Nos produtos, escolha a **Categoria** na aba **Cadastro**.

### Trocar a capa

1. Clique na categoria e em **Enviar capa** (ou **Trocar capa**).
2. Na prévia, clique no ponto que deve ficar no centro e ajuste o **Zoom**.
3. Clique em **Salvar categoria**.

### Excluir uma categoria

1. No cadastro de cada produto dela, escolha outra **Categoria**.
2. Com "0 no Vibe" na linha, clique na lixeira e confirme em **Excluir**. Não dá para desfazer.

### Mudar a ordem

1. Arraste a linha para o lugar novo, ou use **Subir** e **Descer**. Grava na hora.

## Regras e bloqueios

- Cada linha mostra quantos produtos a categoria tem no Vibe (ativos e inativos) e quantos o site mostra hoje. Oculta no site mostra zero no site.
- Só se exclui categoria sem produto nenhum, nem inativo. A ADM não é excluída.
- Categoria que já teve produto anunciado no site pode ser recusada na exclusão por um vínculo antigo: avise o administrador.
- Ocultar tira do site a categoria e todos os produtos dela. No Vibe nada muda, e mostrar de novo traz os produtos de volta.
- Mudar o **Nome** muda a categoria em todos os produtos dela, no Vibe e no site. Duas categorias não podem ter o mesmo nome, e maiúscula, acento e espaço não diferenciam: "pulseiras " é igual a "Pulseiras". O nome é gravado sem espaço sobrando.
- A categoria ADM aparece com **Só no Vibe**: não vai para o site e o nome não muda. A frase e a ordem podem ser editadas.
- O **Endereço (slug)** não muda depois de salvo: é o endereço da página no site.
- **Nome** tem até 60 caracteres e **Frase curta**, até 120. Os dois são obrigatórios.
- Capa: JPG, PNG ou WEBP, até 8 MB. Trocar ou tirar a capa apaga o arquivo antigo.
- Sem capa própria, o site usa a primeira foto do primeiro destaque visível da categoria. Sem destaque, usa a do primeiro produto visível com foto.

## O que não confundir

- Esta tela cuida da lista; a categoria de cada produto é escolhida no cadastro dele, na aba **Cadastro**.
- A capa da categoria não é foto de produto: trocar uma não muda a outra.
- A prévia da capa é retangular (4:3), como na página inicial do site; a das fotos do produto é quadrada.

## Erros comuns

| O que aparece | Por que acontece | O que fazer |
|---|---|---|
| **Não foi possível salvar a categoria** | Falta nome ou frase, o endereço é inválido, ou o nome ou o endereço já é de outra categoria. | Corrija o que o aviso diz. Se falar em perfil, peça a quem pode editar produtos. |
| **Ordem não salva** | A gravação falhou. | A lista volta à ordem gravada. Tente de novo. |
| **Não foi possível mudar a categoria** | O banco não confirmou **Ocultar no site** ou **Mostrar no site**. | Tente de novo. Se falar em perfil, peça a quem pode editar produtos. |
| "Já existe a categoria ..." | O nome é igual ao de outra, sem contar maiúscula, acento e espaço. | Use outro nome. |
| **Categoria com produtos não é excluída** | Há produtos na categoria. | Mude a categoria deles no cadastro, ou oculte a categoria no site. |
| **Categoria não excluída** | O banco recusou: há produto, vínculo antigo de anúncio, ou o perfil não edita. | Leia o motivo no aviso. Se não houver produto, avise o administrador. |
| **Capa não aceita** | Arquivo grande demais ou de outro tipo. | Use JPG, PNG ou WEBP de até 8 MB. |
| **Categorias não carregadas** | A leitura falhou. | Clique em **Tentar de novo**. |
| **Descartar alterações** | A categoria aberta tem alteração não salva. | Feche o aviso e salve, ou clique em **Descartar**. |

## Veja também

- [Produtos: catálogo e cadastro de produto](produtos-catalogo.md)

## Arquivos de origem

Arquivos de código de onde esta ficha saiu. O `scripts/checar-manual.mjs` lê esta lista: quando um deles muda e a ficha não, ele avisa. Um caminho por item, entre crases, a partir da raiz do repositório; pasta termina com `/` e vale para tudo dentro dela.

- `src/app/(erp)/produtos/categorias-site/`
- `src/features/produtos/SiteCategoriasPage.tsx`
- `src/features/produtos/components/EnquadramentoDaFoto.tsx`
- `src/features/produtos/lib/site-categoria.ts`
- `src/features/produtos/services/site-categorias.service.ts`
