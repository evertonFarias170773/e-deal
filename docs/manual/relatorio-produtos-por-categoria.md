# Relatório: Produtos por categoria

> **Última revisão:** 01/12/2026 (relatório novo)
> **Caminho no menu:** Relatórios → Produtos → Produtos por categoria
> **Endereço:** `/relatorios/produtos/produtos-por-categoria`

## Para que serve

Mostra quantos produtos ativos e inativos há em cada categoria, se a categoria está visível no site e a lista dos produtos de cada uma, com a indicação de quem tem anúncio no site. Serve para conferir o catálogo e levar a lista para a diretoria ou para uma planilha.

É o retrato do cadastro no momento em que a tela é aberta: não há período. Não mostra custo nem preço, e não altera nada.

## Quem acessa

- Vê o relatório quem tem a permissão **Relatório: Produtos por categoria** no perfil, além de Administrador e Super Admin. Nenhum perfil recebe essa permissão sozinho: um administrador marca em Configurações → Perfis e Permissões.
- Quem não tem a permissão não vê o relatório no menu e, se abrir o endereço, recebe acesso negado. O servidor confere de novo a mesma permissão ao gerar os números.

## Botões e ações da tela

Nomes exatamente como aparecem na tela.

| Nome na tela | Onde fica | O que faz |
|---|---|---|
| **Categoria** | Filtros | **Todas as categorias** ou uma delas. |
| **Ativo** | Filtros | **Ativos e inativos**, **Só ativos** ou **Só inativos**. |
| **Anúncio no site** | Filtros | **Com e sem anúncio**, **Com anúncio** ou **Sem anúncio**. |
| **Limpar filtros** | Filtros | Volta ao padrão. Só aparece quando há filtro ativo. |
| **Baixar PDF** | Topo da tela | Baixa o resumo e os blocos, com os filtros da tela. |
| **Imprimir** | Topo da tela | Abre a impressão do mesmo PDF. |
| **Exportar CSV** | Topo da tela | Baixa a lista dos produtos, com a categoria em cada linha e o total no fim. |
| Título de cada coluna | Cabeçalho dos blocos | Clique para ordenar; clique de novo para inverter. Vale para todos os blocos. |

## Passo a passo

### Ver quantos produtos há em cada categoria

1. No menu, abra **Relatórios** e clique em **Produtos**.
2. Clique em **Produtos por categoria**.
3. Leia os cartões (**Categorias**, **Produtos**, **Ativos**, **Inativos** e **Anúncios no site**) e o quadro **Resumo por categoria**, com **Visível no site**, **Ativos** e **Inativos**.
4. Abaixo do resumo há um bloco por categoria, com **id_produto**, **Produto**, **Ativo** e **Anúncio no site**. O número ao lado do nome é a quantidade de produtos listados.

### Ver os produtos ativos que ainda não têm anúncio no site

1. Em **Ativo**, escolha **Só ativos**.
2. Em **Anúncio no site**, escolha **Sem anúncio**.
3. Clique em **Exportar CSV** ou **Baixar PDF**, se quiser a lista.

Os filtros ficam no endereço da página: copiar o link leva quem receber aos mesmos filtros.

## Regras e bloqueios

- A lista de categorias, a ordem, o nome e **Visível no site** são os da tela **Produtos → Categorias**. O que mudar lá aparece aqui ao abrir de novo a tela ou trocar um filtro.
- Dentro de cada bloco, os ativos vêm primeiro e, depois, a ordem é a do **id_produto**.
- **Anúncio no site** é **Sim** quando a aba **Site** do produto já foi salva. **Sim (oculto)** é o anúncio salvo que não está marcado como visível no site.
- O resumo, os cartões e os blocos seguem os filtros. Com **Só ativos**, por exemplo, a coluna **Inativos** fica em zero.
- Categoria sem produto aparece no resumo com zero, mas não tem bloco.
- Produto sem categoria, se houver, aparece no fim, em **Sem categoria**.

## O que não confundir

- **Visível no site** é da categoria; **Anúncio no site** é do produto. Produto com anúncio em categoria oculta não aparece no site, e produto inativo também não.
- O número "no site" da tela **Categorias** conta só o que o site mostra hoje. Aqui, **Anúncios no site** conta todo anúncio salvo, mesmo oculto.

## Erros comuns

| O que aparece | Por que acontece | O que fazer |
|---|---|---|
| Acesso negado | O perfil não tem a permissão **Relatório: Produtos por categoria** | Pedir a um administrador. |
| Sem permissão para este relatório. | A permissão foi retirada com a tela aberta | Entrar de novo; se persistir, falar com um administrador. |
| **Nada encontrado** | Nenhum produto com esses filtros | Clicar em **Limpar filtros**. |
| Não foi possível gerar o relatório. | Falha ao consultar o banco | Tentar de novo. |

## Veja também

- [Produtos: categorias](produtos-categorias-site.md)
- [Produtos: catálogo e cadastro de produto](produtos-catalogo.md)

## Arquivos de origem

Arquivos de código de onde esta ficha saiu. O `scripts/checar-manual.mjs` lê esta lista: quando um deles muda e a ficha não, ele avisa. Um caminho por item, entre crases, a partir da raiz do repositório; pasta termina com `/` e vale para tudo dentro dela.

- `src/features/relatorios/definicoes/produtos-por-categoria.ts`
- `src/features/relatorios/ReportPage.tsx`
- `src/features/relatorios/registro.ts`
- `src/app/api/relatorios/`
