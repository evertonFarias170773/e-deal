import type { SupabaseClient } from "@supabase/supabase-js";
import { lerTodas, type ConsultaPaginavel } from "@/lib/supabase/ler-todas";
import type { ConsultaRelatorio, LinhaRelatorio, RelatorioDef, ResultadoRelatorio } from "../types";

/**
 * Produtos por categoria (01/12/2026): retrato do cadastro no momento da consulta, sem período,
 * custo ou preço. A lista, a ordem e a visibilidade vêm de `site_categorias` (tela Produtos →
 * Categorias); o produto aponta para a categoria pelo nome, e o banco renomeia os dois juntos.
 * Tem anúncio no site = existe a ficha do produto em `site_produtos`; a oculta aparece marcada.
 */

type Categoria = { slug: string; nome: string; visivel: boolean };
type Produto = { id_produto: number; nomeReal: string | null; categoria: string | null; ativo: boolean | null };
type Anuncio = { id_produto: number; visivel_site: boolean };
type Dados = { categorias: Categoria[]; produtos: Produto[]; anuncios: Anuncio[]; filtros: Record<string, string> };

const SEM_CATEGORIA = "Sem categoria";
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

async function consultar(supabase: SupabaseClient, { filtros }: ConsultaRelatorio) {
  const [categorias, produtos, anuncios] = await Promise.all([
    // A mesma ordem da tela Categorias.
    supabase.from("site_categorias").select("slug,nome,visivel").order("ordem").order("slug"),
    lerTodas<Produto>(
      () =>
        supabase.from("produtos").select("id_produto,nomeReal,categoria,ativo") as unknown as ConsultaPaginavel<Produto>,
      { chave: "id_produto" }
    ),
    lerTodas<Anuncio>(
      () => supabase.from("site_produtos").select("id_produto,visivel_site") as unknown as ConsultaPaginavel<Anuncio>,
      { chave: "id_produto" }
    )
  ]);
  if (categorias.error) return { data: null, error: categorias.error };
  if (!produtos.completo) return { data: null, error: produtos.error ?? { message: "leitura incompleta dos produtos" } };
  if (!anuncios.completo) return { data: null, error: anuncios.error ?? { message: "leitura incompleta dos anúncios" } };
  const data: Dados = {
    categorias: (categorias.data ?? []) as Categoria[],
    produtos: produtos.data,
    anuncios: anuncios.data,
    filtros
  };
  return { data, error: null };
}

const COLUNAS_RESUMO: RelatorioDef["colunas"] = [
  { id: "categoria", titulo: "Categoria", tipo: "texto" },
  { id: "visivel", titulo: "Visível no site", tipo: "texto" },
  { id: "ativos", titulo: "Ativos", tipo: "inteiro" },
  { id: "inativos", titulo: "Inativos", tipo: "inteiro" }
];

function normalizar(resposta: unknown): ResultadoRelatorio {
  const { categorias = [], produtos = [], anuncios = [], filtros = {} } = (resposta ?? {}) as Partial<Dados>;
  const visivelNoSite = new Map(anuncios.map((a) => [Number(a.id_produto), a.visivel_site]));

  const escolhidos = produtos.filter((p) => {
    if (filtros.ativo && (p.ativo === true) !== (filtros.ativo === "SIM")) return false;
    return !filtros.anuncio || visivelNoSite.has(Number(p.id_produto)) === (filtros.anuncio === "SIM");
  });

  // Produto sem categoria, ou com uma que não está na lista, vai para o fim em vez de sumir.
  const grupos: { slug: string | null; nome: string; visivel: boolean | null }[] = [...categorias];
  const nomes = new Set(categorias.map((c) => c.nome));
  for (const p of produtos) {
    const nome = p.categoria ?? SEM_CATEGORIA;
    if (nomes.has(nome)) continue;
    nomes.add(nome);
    grupos.push({ slug: null, nome, visivel: null });
  }

  const resumo: LinhaRelatorio[] = [];
  const linhas: LinhaRelatorio[] = [];
  let ativos = 0;
  let comAnuncio = 0;
  for (const grupo of grupos) {
    if (filtros.categoria && grupo.slug !== filtros.categoria) continue;
    const doGrupo = escolhidos
      .filter((p) => (p.categoria ?? SEM_CATEGORIA) === grupo.nome)
      .sort((a, b) => Number(b.ativo === true) - Number(a.ativo === true) || a.id_produto - b.id_produto);
    const ativosDoGrupo = doGrupo.filter((p) => p.ativo === true).length;
    ativos += ativosDoGrupo;
    resumo.push({
      categoria: grupo.nome,
      visivel: grupo.visivel === null ? null : grupo.visivel ? "Sim" : "Não",
      ativos: ativosDoGrupo,
      inativos: doGrupo.length - ativosDoGrupo
    });
    for (const p of doGrupo) {
      const visivel = visivelNoSite.get(Number(p.id_produto));
      if (visivel !== undefined) comAnuncio++;
      linhas.push({
        categoria: grupo.nome,
        id_produto: Number(p.id_produto),
        produto: (p.nomeReal ?? "").trim(),
        ativo: p.ativo === true ? "Sim" : "Não",
        anuncio: visivel === undefined ? "Não" : visivel ? "Sim" : "Sim (oculto)"
      });
    }
  }

  const inativos = linhas.length - ativos;
  return {
    linhas,
    total: {
      produto: plural(linhas.length, "produto", "produtos"),
      ativo: plural(ativos, "ativo", "ativos"),
      anuncio: plural(comAnuncio, "anúncio", "anúncios")
    },
    cards: [
      { titulo: "Categorias", valor: String(resumo.length), descricao: "Categorias no resumo.", tom: "neutral" },
      { titulo: "Produtos", valor: String(linhas.length), descricao: "Ativos e inativos listados.", tom: "info" },
      { titulo: "Ativos", valor: String(ativos), descricao: "Produtos ativos no cadastro.", tom: "success" },
      { titulo: "Inativos", valor: String(inativos), descricao: "Produtos inativos no cadastro.", tom: "neutral" },
      { titulo: "Anúncios no site", valor: String(comAnuncio), descricao: "Produtos com anúncio no site.", tom: "info" }
    ],
    resumo: { titulo: "Resumo por categoria", colunas: COLUNAS_RESUMO, linhas: resumo, total: { ativos, inativos } },
    opcoesDosFiltros: { categoria: categorias.map((c) => ({ valor: c.slug, rotulo: c.nome })) }
  };
}

const CRITERIO =
  "Retrato do cadastro agora, sem período. A lista, a ordem, o nome e a visibilidade das categorias são os de Produtos → Categorias. Tem anúncio no site o produto com a aba Site salva; anúncio oculto aparece como Sim (oculto).";

const LINHAS_POR_PAGINA_PDF = 30;

function montarPdf(
  r: ResultadoRelatorio,
  ctx: Parameters<NonNullable<RelatorioDef["pdf"]>["montar"]>[1]
): ReturnType<NonNullable<RelatorioDef["pdf"]>["montar"]> {
  const texto = (v: string | number | null | undefined) => (v === null || v === undefined || v === "" ? "—" : String(v));
  const linhasDoResumo = r.resumo?.linhas ?? [];
  return {
    titulo: "Produtos por categoria",
    empresa: "",
    periodo: "",
    filtros: ctx.filtros,
    // A fonte do PDF não tem a seta.
    criterio: CRITERIO.replace("→", ">"),
    secoes: [
      {
        titulo: "Resumo por categoria",
        colunas: [
          { titulo: "Categoria", largura: 4 },
          { titulo: "Visível no site", largura: 2 },
          { titulo: "Ativos", largura: 1, alinhamento: "right" },
          { titulo: "Inativos", largura: 1, alinhamento: "right" }
        ],
        linhas: linhasDoResumo.map((l) => [texto(l.categoria), texto(l.visivel), texto(l.ativos), texto(l.inativos)]),
        linhaTotal: ["Total", "", texto(r.resumo?.total.ativos), texto(r.resumo?.total.inativos)]
      },
      ...linhasDoResumo
        .map((g) => ({ g, itens: r.linhas.filter((l) => l.categoria === g.categoria) }))
        .filter(({ itens }) => itens.length > 0)
        .map(({ g, itens }) => ({
          titulo: texto(g.categoria),
          // Bloco que cabe numa página não se divide; o maior começa em página nova.
          quebra: itens.length <= LINHAS_POR_PAGINA_PDF ? ("inteira" as const) : ("nova_pagina" as const),
          nota: plural(itens.length, "produto", "produtos"),
          colunas: [
            { titulo: "id_produto", largura: 1.2 },
            { titulo: "Produto", largura: 6 },
            { titulo: "Ativo", largura: 1 },
            { titulo: "Anúncio no site", largura: 1.6 }
          ],
          linhas: itens.map((l) => [texto(l.id_produto), texto(l.produto), texto(l.ativo), texto(l.anuncio)])
        }))
    ],
    resumo: [
      { rotulo: "Categorias", valor: String(linhasDoResumo.length) },
      { rotulo: "Produtos", valor: String(r.linhas.length), destaque: true },
      { rotulo: "Ativos", valor: texto(r.resumo?.total.ativos) },
      { rotulo: "Inativos", valor: texto(r.resumo?.total.inativos) },
      { rotulo: "Anúncios no site", valor: String(r.linhas.filter((l) => l.anuncio !== "Não").length) }
    ],
    geradoEm: ctx.geradoEm,
    geradoPor: ctx.geradoPor
  };
}

export const produtosPorCategoria: RelatorioDef = {
  slug: "produtos-por-categoria",
  area: "produtos",
  titulo: "Produtos por categoria",
  descricao: "Categorias com a quantidade de produtos ativos e inativos, e a lista dos produtos de cada uma.",
  permissao: "relatorios.produtos_por_categoria",

  dataReferencia: { rotulo: "Momento da consulta", criterio: CRITERIO },
  periodo: { presets: ["hoje"], padrao: "hoje", maxDias: 1 },
  semPeriodo: true,

  filtros: [
    // Opções vindas do resultado: as categorias de agora.
    { chave: "categoria", rotulo: "Categoria", todasRotulo: "Todas as categorias" },
    {
      chave: "ativo",
      rotulo: "Ativo",
      todasRotulo: "Ativos e inativos",
      opcoes: [
        { valor: "SIM", rotulo: "Só ativos" },
        { valor: "NAO", rotulo: "Só inativos" }
      ]
    },
    {
      chave: "anuncio",
      rotulo: "Anúncio no site",
      todasRotulo: "Com e sem anúncio",
      opcoes: [
        { valor: "SIM", rotulo: "Com anúncio" },
        { valor: "NAO", rotulo: "Sem anúncio" }
      ]
    }
  ],

  colunas: [
    { id: "categoria", titulo: "Categoria", tipo: "texto" },
    { id: "id_produto", titulo: "id_produto", tipo: "inteiro", alinhamento: "left" },
    { id: "produto", titulo: "Produto", tipo: "texto" },
    { id: "ativo", titulo: "Ativo", tipo: "texto" },
    { id: "anuncio", titulo: "Anúncio no site", tipo: "texto" }
  ],
  agruparPor: "categoria",
  // Sim antes de Não; no empate fica a ordem do servidor (id_produto).
  ordenacaoPadrao: { coluna: "ativo", direcao: "desc" },

  consultar,
  normalizar,
  pdf: {
    nomeArquivo: ({ fim }) => `produtos-por-categoria_${fim}.pdf`,
    montar: montarPdf
  }
};
