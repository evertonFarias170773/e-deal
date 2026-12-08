/**
 * Relatório Retrabalhos (08/12/2026): quem entra, conferido, diferença (falta / a mais),
 * cancelados só com o filtro, sem vínculo, resumos e PDF.
 *
 *   node --experimental-strip-types --import ./scripts/testes/_alias-hook.mjs \
 *        scripts/testes/relatorio-retrabalhos.test.mts
 */
import { normalizarRetrabalhos as normalizar, retrabalhos as rel, textoDaDiferenca } from "../../src/features/relatorios/definicoes/retrabalhos.ts";

let falhas = 0;
function checar(nome: string, real: unknown, esperado: unknown) {
  const sem = (x: unknown) => JSON.stringify(x)?.replace(/ /g, " ");
  const ok = sem(real) === sem(esperado);
  if (!ok) falhas += 1;
  console.log(ok ? `ok      ${nome}` : `FALHOU  ${nome}\n  esperado: ${JSON.stringify(esperado)}\n  real:     ${JSON.stringify(real)}`);
}

const prop = (id_int: number, extra: Record<string, unknown>) => ({
  id_int,
  created_at: "2026-11-10T15:00:00Z",
  cliente: `Cliente ${id_int}`,
  vendedor: "Ana",
  empresa: "IDEAL GRÁFICA EXPRESSA EIRELI",
  status_interno: "ENTREGUE",
  valor_total: 100,
  motivo_copia: null,
  id_int_origem_copia: null,
  ...extra
});
let idc = 0;
const cob = (id_int: number, status: string, confirmado: boolean, valor: number) => ({ id: ++idc, id_int, tipo_cobranca: "E-Retrabalho", status, confirmado, valor });

const dados = {
  inicio: "2026-11-01",
  fim: "2026-11-30",
  vendedores: { "ana@x.com": "Ana", Ana: "Ana" },
  propostas: [
    // 1: Duplicar → Retrabalho, com original, cortesia de R$ 1,00 de R$ 1.040,00 e outra a vencer sem conferir.
    prop(1, { motivo_copia: "RETRABALHO", id_int_origem_copia: 900, valor_total: 1040 }),
    // 2: antigo, só pela cobrança viva, sem original, cobre tudo; vendedor por e-mail; Birô.
    prop(2, { vendedor: "ana@x.com", empresa: "IDEAL BIRÔ SERV. GRAFICOS", valor_total: 50 }),
    // 3: cortesia passou do total.
    prop(3, { id_int_origem_copia: 901, valor_total: 56 }),
    // 4: motivo, sem cobrança nenhuma: conferido zero, diferença igual ao total.
    prop(4, { motivo_copia: "RETRABALHO", id_int_origem_copia: 902, valor_total: 30, vendedor: "Bia" }),
    // 5: cancelado, só com cobrança morta: só com Incluir cancelados.
    prop(5, { status_interno: "CANCELADO", valor_total: 40 }),
    // 6: ativo com E-Retrabalho só cancelada e sem motivo: NÃO é retrabalho.
    prop(6, { status_interno: "NOVO" }),
    // 7: fora do período em São Paulo (31/10 21h30 local = 01/11 00:30Z).
    prop(7, { motivo_copia: "RETRABALHO", created_at: "2026-11-01T00:30:00Z" }),
    // 8: 30/11 23h local (01/12 02:00Z) entra.
    prop(8, { motivo_copia: "RETRABALHO", created_at: "2026-12-01T02:00:00Z", valor_total: 10, empresa: null })
  ],
  cobrancas: [
    cob(1, "PAID", true, 1),
    cob(1, "A_VENCER", false, 1039),
    cob(2, "PAID", true, 50),
    cob(3, "PAID", true, 116.59),
    cob(5, "CANCELADO", false, 40),
    cob(6, "CANCELADO", false, 100),
    cob(8, "PAID", true, 10)
  ],
  itens: [
    { id: 1, id_int: 1, nome_produto: "Pulseira", qtd: 1000, valor_sub_total: 780 },
    { id: 2, id_int: 1, nome_produto: "Cordão", qtd: 100, valor_sub_total: 260 },
    { id: 3, id_int: 2, nome_produto: "Pulseira", qtd: 200, valor_sub_total: 50 },
    { id: 4, id_int: 3, nome_produto: "Ticket", qtd: 50, valor_sub_total: 56 },
    // Segundo item do mesmo produto (outra arte): soma na linha e conta um retrabalho só.
    { id: 5, id_int: 3, nome_produto: "Ticket", qtd: 10, valor_sub_total: 0 }
  ],
  expedicoes: [
    { id: 1, id_int: 2, data_despacho: "2026-11-12T13:00:00Z" },
    { id: 2, id_int: 2, data_despacho: "2026-11-20T13:00:00Z" }
  ],
  filtros: {} as Record<string, string>
};
const rodar = (filtros: Record<string, string> = {}) => normalizar({ ...dados, filtros });
const ids = (r: { linhas: Record<string, unknown>[] }) => r.linhas.map((l) => l.retrabalho).sort((a, b) => Number(a) - Number(b));

const tudo = rodar();
checar("quem entra: motivo ou E-Retrabalho viva; período no dia de São Paulo", ids(tudo), [1, 2, 3, 4, 8]);
const linha = (id: number, r = tudo) => r.linhas.find((l) => l.retrabalho === id)!;
checar("26226: só o confirmado conta, falta o resto", [linha(1).conferido, linha(1).diferenca, textoDaDiferenca(Number(linha(1).diferenca))], [1, 1039, "falta R$ 1.039,00"]);
checar("cortesia a mais", textoDaDiferenca(Number(linha(3).diferenca)), "a mais R$ 60,59");
checar("cobre tudo: sem diferença", textoDaDiferenca(Number(linha(2).diferenca)), "—");
checar("sem cobrança: conferido zero, diferença = total", [linha(4).conferido, linha(4).diferenca], [0, 30]);
checar("original e sem vínculo", [linha(1).original, linha(2).original, linha(3).original], ["#900", "— sem vínculo (anterior a 19/10)", "#901"]);
checar("vendedor dono pelo e-mail, empresa pelo texto", [linha(2).vendedor, linha(2).empresa, linha(8).empresa], ["Ana", "Ideal Birô", "Não informada"]);
checar("produtos e despacho mais recente", [linha(1).produtos, linha(3).produtos, linha(2).despacho], ["Pulseira × 1.000; Cordão × 100", "Ticket × 60", "2026-11-20"]);
checar("cards", tudo.cards.map((c) => c.valor), ["5", "R$ 1.186,00", "R$ 177,59", "3"]);
checar("total da lista", tudo.total.diferenca, "falta R$ 1.069,00 · a mais R$ 60,59");

const cancel = rodar({ cancelados: "SIM" });
checar("Incluir cancelados: entra na lista", ids(cancel), [1, 2, 3, 4, 5, 8]);
checar("cancelado fora dos cards e do resumo", [cancel.cards[0].valor, cancel.resumos?.[0].total.quantidade], ["5", 5]);
checar("só com diferença: falta e a mais", ids(rodar({ diferenca: "SIM" })), [1, 3, 4]);
checar("empresa", ids(rodar({ empresa: "2" })), [2]);
checar("vendedor", ids(rodar({ vendedor: "Bia" })), [4]);

const porProduto = tudo.resumos?.find((r) => r.titulo === "Por produto");
checar(
  "por produto: reparte pelo valor dos itens",
  porProduto?.linhas.map((l) => [l.nome, l.quantidade, l.itens, l.total, l.conferido]),
  [["Pulseira", 2, 1200, 830, 50.75], ["Cordão", 1, 100, 260, 0.25], ["Ticket", 1, 60, 56, 116.59], ["Sem produto", 2, 0, 40, 10]]
);
checar("resumos somam o total", tudo.resumos?.map((r) => [r.titulo, r.total.total, r.total.conferido]), [
  ["Por empresa", 1186, 177.59],
  ["Por vendedor dono", 1186, 177.59],
  ["Por cliente", 1186, 177.59],
  ["Por produto", 1186, 177.59]
]);
checar("filtros só aceitam os valores fixos", rel.filtros.map((f) => [f.chave, f.opcoes?.map((o) => o.valor) ?? null]), [
  ["empresa", ["1", "2", "3"]],
  ["vendedor", null],
  ["diferenca", ["SIM"]],
  ["cancelados", ["SIM"]]
]);

const pdf = rel.pdf!.montar(tudo, { consulta: { inicio: "2026-11-01", fim: "2026-11-30", filtros: {} }, empresa: "Todas as empresas", filtros: [], geradoEm: "", geradoPor: "" });
checar("PDF: quatro resumos e a lista", pdf.secoes.map((s) => [s.titulo, s.linhas.length]), [["Por empresa", 3], ["Por vendedor dono", 2], ["Por cliente", 5], ["Por produto", 4], ["Lista", 5]]);

console.log(falhas === 0 ? "\nTUDO OK" : `\n${falhas} FALHA(S)`);
process.exit(falhas === 0 ? 0 : 1);
