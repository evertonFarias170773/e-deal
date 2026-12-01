/**
 * Relatório Produtos por categoria (01/12/2026): ordem da tela Categorias, ativos primeiro,
 * filtros, anúncio no site e nenhuma leitura de custo ou preço.
 *
 *   node --experimental-strip-types --import ./scripts/testes/_alias-hook.mjs \
 *        scripts/testes/relatorio-produtos-por-categoria.test.mts
 */
import { produtosPorCategoria as rel } from "../../src/features/relatorios/definicoes/produtos-por-categoria.ts";

let falhas = 0;
function checar(nome: string, real: unknown, esperado: unknown) {
  const ok = JSON.stringify(real) === JSON.stringify(esperado);
  if (!ok) falhas += 1;
  console.log(ok ? `ok      ${nome}` : `FALHOU  ${nome}\n  esperado: ${JSON.stringify(esperado)}\n  real:     ${JSON.stringify(real)}`);
}

const tabelas: Record<string, unknown[]> = {
  site_categorias: [
    { slug: "pulseiras", nome: "Pulseiras", visivel: true },
    { slug: "fichas", nome: "Tickets", visivel: true },
    { slug: "vazia", nome: "Vazia", visivel: true },
    { slug: "adm", nome: "ADM", visivel: false }
  ],
  produtos: [
    { id_produto: 10, nomeReal: "A", categoria: "ADM", ativo: true },
    { id_produto: 20, nomeReal: "B", categoria: "Pulseiras", ativo: false },
    { id_produto: 30, nomeReal: "C", categoria: "Pulseiras", ativo: true },
    { id_produto: 40, nomeReal: "D", categoria: "Tickets", ativo: true },
    { id_produto: 50, nomeReal: "E", categoria: null, ativo: null }
  ],
  site_produtos: [
    { id_produto: 30, visivel_site: true },
    { id_produto: 20, visivel_site: false }
  ]
};
const lidas: string[] = [];
let falhaEm = "";
const banco = {
  from: (tabela: string) => {
    const q: Record<string, unknown> = {};
    for (const m of ["select", "order", "limit", "gt"]) q[m] = (c: string) => { if (m === "select") lidas.push(`${tabela}:${c}`); return q; };
    const r = tabela === falhaEm ? { data: null, error: { message: "x" } } : { data: tabelas[tabela], error: null };
    q.then = (ok: (x: unknown) => unknown) => Promise.resolve(r).then(ok);
    return q;
  }
} as never;
const rodar = async (filtros: Record<string, string> = {}) => {
  const { data, error } = await rel.consultar!(banco, { inicio: "2026-12-01", fim: "2026-12-01", filtros });
  if (error) throw error;
  return rel.normalizar(data);
};
const ids = (r: { linhas: Record<string, unknown>[] }) => r.linhas.map((l) => l.id_produto);

const tudo = await rodar();
checar("ordem da tela Categorias, ativos primeiro, sem categoria no fim", ids(tudo), [30, 20, 40, 10, 50]);
checar("resumo", tudo.resumo?.linhas.map((l) => Object.values(l)), [["Pulseiras", "Sim", 1, 1], ["Tickets", "Sim", 1, 0], ["Vazia", "Sim", 0, 0], ["ADM", "Não", 1, 0], ["Sem categoria", null, 0, 1]]);
checar("total do resumo", tudo.resumo?.total, { ativos: 3, inativos: 2 });
checar("anúncio: sim, oculto e não", tudo.linhas.slice(0, 3).map((l) => l.anuncio), ["Sim", "Sim (oculto)", "Não"]);
checar("cards", tudo.cards.map((c) => c.valor), ["5", "5", "3", "2", "2"]);
checar("só ativos", ids(await rodar({ ativo: "SIM" })), [30, 40, 10]);
checar("só inativos", ids(await rodar({ ativo: "NAO" })), [20, 50]);
checar("com anúncio", ids(await rodar({ anuncio: "SIM" })), [30, 20]);
checar("sem anúncio e ativo", ids(await rodar({ anuncio: "NAO", ativo: "SIM" })), [40, 10]);
const tickets = await rodar({ categoria: "fichas" });
checar("categoria pelo slug: um bloco e uma linha no resumo", [ids(tickets), tickets.resumo?.linhas.length], [[40], 1]);
checar("opções da categoria: as de agora", tickets.opcoesDosFiltros?.categoria.map((o) => o.rotulo), ["Pulseiras", "Tickets", "Vazia", "ADM"]);
checar("sem custo e sem preço", [...new Set(lidas)].sort(), ["produtos:id_produto,nomeReal,categoria,ativo", "site_categorias:slug,nome,visivel", "site_produtos:id_produto,visivel_site"]);

// Ao vivo: renomear e reordenar na tela Categorias aparece na consulta seguinte.
(tabelas.site_categorias[0] as { nome: string }).nome = "Braceletes";
for (const p of tabelas.produtos as { categoria: string | null }[]) if (p.categoria === "Pulseiras") p.categoria = "Braceletes";
tabelas.site_categorias.reverse();
checar("nome e ordem novos", (await rodar()).resumo?.linhas.map((l) => l.categoria), ["ADM", "Vazia", "Tickets", "Braceletes", "Sem categoria"]);

for (const t of ["site_categorias", "produtos", "site_produtos"]) {
  falhaEm = t;
  checar(`${t} ilegível: erro, nunca número errado`, Boolean((await rel.consultar!(banco, { inicio: "", fim: "", filtros: {} })).error), true);
}

const pdf = rel.pdf!.montar(tudo, { consulta: { inicio: "2026-12-01", fim: "2026-12-01", filtros: {} }, empresa: "Todas as empresas", filtros: [], geradoEm: "", geradoPor: "" });
checar("PDF: resumo e um bloco por categoria com produto", pdf.secoes.map((s) => [s.titulo, s.linhas.length]), [["Resumo por categoria", 5], ["Pulseiras", 2], ["Tickets", 1], ["ADM", 1], ["Sem categoria", 1]]);

console.log(falhas === 0 ? "\nTUDO OK" : `\n${falhas} FALHA(S)`);
process.exit(falhas === 0 ? 0 : 1);
