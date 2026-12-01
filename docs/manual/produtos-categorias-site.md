# Produtos: categorias do site

> **Última revisão:** 01/12/2026 (lista única: é a categoria do cadastro do produto; ocultar a categoria tira os produtos dela do site). 30/11/2026 (tela nova)
> **Caminho no menu:** Produtos → Categorias do site
> **Endereço:** `/produtos/categorias-site`

## Para que serve

Define as categorias dos produtos, no Vibe e no site de vendas: nome, frase curta, ordem, visibilidade e capa. É a lista da **Categoria** no cadastro do produto e a fonte do menu e da Loja do site.

## Quem acessa

- Quem tem permissão de editar produtos. Sem ela, o item não aparece no menu.
- O perfil de consulta não grava.

## Botões e ações da tela

| Nome na tela | Onde fica | O que faz |
|---|---|---|
| **Nova categoria** | Topo da tela | Abre o formulário em branco |
| Alça de pontos | Começo de cada linha | Arraste para mudar a ordem; grava na hora |
| **Subir** / **Descer** | Setas da linha | Muda a ordem uma posição; grava na hora |
| **Ocultar** / **Mostrar** | Olho da linha | Tira ou põe a categoria e os produtos dela no site; grava na hora |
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
4. A categoria nasce oculta, no fim da lista. Clique em **Mostrar** quando estiver pronta.
5. Nos produtos, escolha a **Categoria** na aba **Cadastro**.

### Trocar a capa

1. Clique na categoria e em **Enviar capa** (ou **Trocar capa**).
2. Na prévia, clique no ponto que deve ficar no centro e ajuste o **Zoom**.
3. Clique em **Salvar categoria**.

### Mudar a ordem

1. Arraste a linha para o lugar novo, ou use **Subir** e **Descer**. Grava na hora.

## Regras e bloqueios

- Categoria não é apagada: só ocultada.
- Ocultar tira do site a categoria e todos os produtos dela. No Vibe nada muda, e mostrar de novo traz os produtos de volta.
- Mudar o **Nome** muda a categoria em todos os produtos dela, no Vibe e no site. Duas categorias não podem ter o mesmo nome.
- A categoria ADM é de uso interno: não aparece nesta tela nem no site, e não pode ser renomeada.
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
| **Não foi possível mudar a categoria** | O banco não confirmou **Ocultar** ou **Mostrar**. | Tente de novo. Se falar em perfil, peça a quem pode editar produtos. |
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
