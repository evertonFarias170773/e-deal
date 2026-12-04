/**
 * Pagamento composto na Conferência (04/12/2026, caso 26304).
 *
 *   node --experimental-strip-types --import ./scripts/testes/_alias-hook.mjs \
 *        scripts/testes/partes-do-pedido.test.mts
 *
 * Sem banco. Prova a regra de agrupamento (lib/partes-do-pedido):
 *   - o 26304 (PIX 14.750 conferido + E-Faturado 22.100 conferido) vira um grupo
 *     de 2 partes nas Confirmadas, com o resumo do pedido;
 *   - pedido de pagamento único continua igual (mesma linha, sem marca);
 *   - cancelada não é parte nem aparece no grupo;
 *   - parte fora da aba (outro status, filtro ou período) entra esmaecida;
 *   - a tela não mexe na trava nem na rota de confirmar.
 */
import { readFileSync } from "node:fs";
const { agruparPartesDoPedido, ehParteViva, pedidosParaLerPartes, resumirComposto } = await import("../../src/features/cobrancas/lib/partes-do-pedido.ts");

let falhas = 0;
function confere(nome: string, ok: boolean, detalhe?: unknown) {
  console.log(`${ok ? "ok    " : "FALHOU"}  ${nome}${ok || detalhe === undefined ? "" : `  -> ${JSON.stringify(detalhe)}`}`);
  if (!ok) falhas++;
}

type C = { id: string; id_int: number; id_pagamento: string; status: string; confirmado: boolean; valor: number; created_at: string; tipo_cobranca: string };
const c = (id: string, id_int: number, id_pagamento: string, status: string, confirmado: boolean, valor: number, tipo = "PIX", created_at = "2026-12-04T13:00:00Z"): C =>
  ({ id, id_int, id_pagamento, status, confirmado, valor, tipo_cobranca: tipo, created_at });

// O 26304 como está no banco: A e B cancelados (09:41), C PIX e D E-Faturado vivos e conferidos.
const p26304 = [
  c("a", 26304, "26304-A", "CANCELADO", false, 2211, "PIX", "2026-12-04T12:41:16Z"),
  c("b", 26304, "26304-B", "CANCELADO", false, 35376, "E-FATURADO", "2026-12-04T12:41:16Z"),
  c("c", 26304, "26304-C", "PAID", true, 14750, "PIX", "2026-12-04T13:46:48Z"),
  c("d", 26304, "26304-D", "A_VENCER", true, 22100, "E-FATURADO", "2026-12-04T13:46:48Z")
];
const unico = c("u", 26200, "26200-A", "PAID", true, 500);

console.log("== Confirmadas: 26304 em grupo de 2, pagamento unico igual");
{
  // Confirmadas no período: a aba mostra C e D (e o único), em ordem de conferência.
  const visiveis = [p26304[2], unico, p26304[3]];
  const linhas = agruparPartesDoPedido(visiveis, p26304, { 26304: 36850 });
  const ids = linhas.map((l) => l.id).join(",");
  confere("26304 vira grupo de 2 partes juntas (C, D) e o unico segue depois", ids === "c,d,u", ids);
  const [lc, ld, lu] = linhas;
  confere("C: parte 1 de 2, primeira; D: parte 2 de 2, ultima", lc.parteDoComposto?.indice === 1 && lc.parteDoComposto.total === 2 && lc.parteDoComposto.primeira &&
    ld.parteDoComposto?.indice === 2 && ld.parteDoComposto.ultima, [lc.parteDoComposto, ld.parteDoComposto]);
  confere("nenhuma esmaecida (as duas estao na aba)", !lc.parteDoComposto?.esmaecida && !ld.parteDoComposto?.esmaecida);
  confere("resumo: total 36.850, conferido 36.850 (2 de 2), falta 0", JSON.stringify(lc.parteDoComposto?.resumo) ===
    JSON.stringify({ totalPedido: 36850, conferido: 36850, falta: 0, partesConferidas: 2 }), lc.parteDoComposto?.resumo);
  confere("canceladas A e B nao entram no grupo", !linhas.some((l) => l.id === "a" || l.id === "b"));
  confere("pagamento unico: a MESMA linha, sem marca de composto", lu === unico && !("parteDoComposto" in lu));
}

console.log("== Fila: so o PIX esperando, o faturado ja conferido entra esmaecido");
{
  const cPendente = { ...p26304[2], confirmado: false };
  const linhas = agruparPartesDoPedido([cPendente], [cPendente, ...p26304.filter((x) => x.id !== "c")], { 26304: 36850 });
  confere("Fila: grupo C, D", linhas.map((l) => l.id).join(",") === "c,d", linhas.map((l) => l.id));
  confere("C na fila (normal), D fora da aba (esmaecida)", !linhas[0].parteDoComposto?.esmaecida && linhas[1].parteDoComposto?.esmaecida === true);
  confere("resumo: conferido 22.100 (1 de 2), falta 14.750", JSON.stringify(linhas[0].parteDoComposto?.resumo) ===
    JSON.stringify({ totalPedido: 36850, conferido: 22100, falta: 14750, partesConferidas: 1 }), linhas[0].parteDoComposto?.resumo);
}

console.log("== tres partes, total desconhecido, cancelada e ordem");
{
  const tres = [
    c("x3", 30000, "30000-C", "A_RECEBER", false, 100, "BOLETO"),
    c("x1", 30000, "30000-A", "PAID", true, 100, "CARD_PARCELADO"),
    c("x2", 30000, "30000-B", "PAID", false, 100, "PIX"),
    c("x0", 30000, "30000-Z", "EXTORNADO", false, 100, "PIX")
  ];
  const linhas = agruparPartesDoPedido([tres[2]], tres, {});
  confere("3 partes vivas, na ordem da letra (A, B, C), sem a estornada", linhas.map((l) => `${l.id_pagamento}:${l.parteDoComposto?.indice}/${l.parteDoComposto?.total}`).join(",") ===
    "30000-A:1/3,30000-B:2/3,30000-C:3/3", linhas.map((l) => l.id_pagamento));
  confere("sem total lido: total e falta ficam null, conferido segue", linhas[0].parteDoComposto?.resumo.totalPedido === null && linhas[0].parteDoComposto?.resumo.falta === null && linhas[0].parteDoComposto?.resumo.conferido === 100);
  confere("letra com dois caracteres vem depois (Z antes de AA)", agruparPartesDoPedido([c("z", 1, "1-Z", "PAID", false, 1)], [c("z", 1, "1-Z", "PAID", false, 1), c("aa", 1, "1-AA", "PAID", false, 1)], {}).map((l) => l.id).join(",") === "z,aa");
}

console.log("== casos de borda");
{
  const cancelada = p26304[0];
  const linhas = agruparPartesDoPedido([cancelada], p26304, { 26304: 36850 });
  confere("filtro Cancelados: a linha cancelada segue sozinha, sem grupo", linhas.length === 1 && linhas[0] === cancelada);
  const viva = c("v", 40000, "40000-A", "PAID", false, 10);
  const comCanceladas = [viva, c("v2", 40000, "40000-B", "CANCELADO", false, 10), c("v3", 40000, "40000-C", "CANCELADA", false, 10), c("v4", 40000, "40000-D", "RECUSADO", false, 10)];
  confere("uma viva e tres canceladas: nao e composto", agruparPartesDoPedido([viva], comCanceladas, {})[0] === viva);
  confere("pedidos para ler: so os vivos, sem repetir", JSON.stringify(pedidosParaLerPartes([p26304[0], p26304[2], p26304[3], unico])) === JSON.stringify([26200, 26304]));
  confere("ehParteViva usa os status da trava", ["CANCELADO", "CANCELADA", "EXTORNADO", "RECUSADO"].every((s) => !ehParteViva({ status: s })) && ["PAID", "A_VENCER", "A_RECEBER"].every((s) => ehParteViva({ status: s })));
  confere("resumo no centavo", JSON.stringify(resumirComposto([{ id: "1", id_int: 1, confirmado: true, valor: 0.1 }, { id: "2", id_int: 1, confirmado: true, valor: 0.2 }], 0.3)) ===
    JSON.stringify({ totalPedido: 0.3, conferido: 0.3, falta: 0, partesConferidas: 2 }));
}

console.log("== a trava, a automatica e a rota nao mudam");
{
  const ler = (f: string) => readFileSync(f, "utf8");
  const trava = ler("src/features/cobrancas/services/conferencia-financeira.service.ts");
  confere("a trava continua com os mesmos status ignorados", trava.includes('const statusIgnorados = ["CANCELADO", "CANCELADA", "EXTORNADO", "RECUSADO"];'));
  confere("a trava, a automatica e a rota nao importam a lib nova", !/partes-do-pedido/.test(trava) &&
    !/partes-do-pedido/.test(ler("src/features/cobrancas/services/conferencia-automatica.server.ts")) &&
    !/partes-do-pedido/.test(ler("src/app/api/cobrancas/confirmar/route.ts")));
  const modal = ler("src/features/cobrancas/ConfirmarLiberacaoModal.tsx");
  confere("o modal segue confirmando pela mesma chamada", modal.includes("confirmar: () => confirmarConferenciaReal(cobranca, user?.name || \"Operador Financeiro\")"));
}

console.log(falhas === 0 ? "\nTODOS OS TESTES PASSARAM" : `\n${falhas} TESTE(S) FALHARAM`);
process.exit(falhas === 0 ? 0 : 1);
