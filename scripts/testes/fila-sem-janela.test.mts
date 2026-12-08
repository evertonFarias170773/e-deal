/**
 * Fila de Conferência sem a janela de datas e aviso que diz quem conferir antes
 * (02/12/2026, casos 25427-I e 25427-J).
 *
 *   node --experimental-strip-types --no-warnings --import ./scripts/testes/_alias-hook.mjs \
 *        scripts/testes/fila-sem-janela.test.mts
 *
 * SEM banco.
 *   A. o faturado de novembro autorizado e não conferido (25427-I) entra;
 *   B. o que já veio na carga do período não é repetido;
 *   C. fora das duas abas não entra: conferida, cancelada, PIX a receber;
 *   D. nenhuma linha acrescentada mexe nos cards (conferidas e pendentes de aprovação);
 *   E. aviso: 25427-J bloqueado por causa do 25427-I diz "Confirme primeiro o 25427-I";
 *   F. aviso: soma que não fecharia nem com as pendentes mantém o texto de sempre;
 *   G. aviso: sem o número na lista, cita tipo, valor e o pedido.
 *   H-K (08/12/2026). "Pendentes aprovação" sem janela: o E- sem autorização de
 *   antes do período entra e conta no card; PIX a receber e cancelada não; o
 *   serviço lê sem datas.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { juntarPendentesDaFila } from "@/features/cobrancas/lib/fila-sem-janela";
import { orientacaoDoBloqueio } from "@/features/cobrancas/lib/orientacao-do-bloqueio";
import { isFilaPadrao, isPendenteAprovacao } from "@/features/cobrancas/cobrancas-utils";

let ok = 0;
function caso(nome: string, fn: () => void) {
  fn();
  ok++;
  console.log("ok -", nome);
}

type C = Parameters<typeof isFilaPadrao>[0] & { id: string; id_pagamento?: string; valor: number };
const c = (p: Partial<C> & { id: string }): C =>
  ({ tipo_cobranca: "PIX", status: "PAID", confirmado: false, confirmado_por: undefined, valor: 0, ...p }) as C;

// 25427 como estava em 02/12/2026 (I autorizado por Edina em 24/11; J criado em 02/12).
const I = c({ id: "717f06a5", id_pagamento: "25427-I", tipo_cobranca: "E-FATURADO", status: "A_VENCER", confirmado: false, confirmado_por: "Edina Farias", valor: 10675.96 });
const J = c({ id: "cde856ac", id_pagamento: "25427-J", tipo_cobranca: "E-CREDITO", status: "PAID", confirmado: false, valor: 10675.97 });
const CONFERIDA_DEZ = c({ id: "conf", status: "PAID", confirmado: true, confirmado_por: "X", valor: 100 });

caso("A. faturado de novembro autorizado e não conferido entra na Fila", () => {
  const { todas, acrescentadas } = juntarPendentesDaFila([J, CONFERIDA_DEZ], [I, J]);
  assert.equal(acrescentadas, 1);
  assert.deepEqual(todas.filter(isFilaPadrao).map((x) => x.id_pagamento), ["25427-J", "25427-I"]);
});

caso("B. o que veio na carga do período não repete", () => {
  const { todas, acrescentadas } = juntarPendentesDaFila([I, J], [I, J]);
  assert.equal(acrescentadas, 0);
  assert.equal(todas.length, 2);
});

caso("C. fora da Fila e de Pendentes aprovação não entra: conferida, cancelada, PIX a receber", () => {
  const cancelada = c({ id: "x", status: "CANCELADO", confirmado: false, valor: 50 });
  const pixAReceber = c({ id: "p", tipo_cobranca: "PIX", status: "A_RECEBER", confirmado: false, valor: 50 });
  const eFaturadoCancelado = c({ id: "ec", tipo_cobranca: "E-FATURADO", status: "CANCELADO", confirmado: false, valor: 50 });
  const { acrescentadas } = juntarPendentesDaFila([], [CONFERIDA_DEZ, cancelada, pixAReceber, eFaturadoCancelado]);
  assert.equal(acrescentadas, 0);
});

caso("D. as acrescentadas da Fila não entram nos cards", () => {
  const { todas } = juntarPendentesDaFila([], [I, J]);
  for (const x of todas) {
    assert.equal(x.confirmado === true, false, "card de conferidas conta só confirmado = true");
    assert.equal(isPendenteAprovacao(x), false, "card de pendentes de aprovação");
  }
});

// 08/12/2026: "Pendentes aprovação" sem janela de datas.
const SEM_AUTORIZACAO_NOV = c({ id: "s", id_pagamento: "99999-A", tipo_cobranca: "E-FATURADO", status: "A_VENCER", confirmado: false, valor: 50 });
const E_RETRABALHO_A_RECEBER = c({ id: "r", id_pagamento: "99998-B", tipo_cobranca: "E-RETRABALHO", status: "A_RECEBER", confirmado: false, valor: 70 });

caso("H. E-Faturado de novembro sem autorização entra e vai para Pendentes aprovação", () => {
  const { todas, acrescentadas } = juntarPendentesDaFila([CONFERIDA_DEZ], [SEM_AUTORIZACAO_NOV, E_RETRABALHO_A_RECEBER]);
  assert.equal(acrescentadas, 2);
  assert.deepEqual(todas.filter(isPendenteAprovacao).map((x) => x.id_pagamento), ["99999-A", "99998-B"]);
  assert.equal(todas.filter(isFilaPadrao).length, 0, "não entra na Fila antes de autorizada");
});

caso("I. o card de pendentes passa a contar as antigas; o de conferidas não", () => {
  const { todas } = juntarPendentesDaFila([CONFERIDA_DEZ], [SEM_AUTORIZACAO_NOV, I]);
  assert.equal(todas.filter(isPendenteAprovacao).length, 1, "card de pendentes de aprovação");
  assert.equal(todas.filter((x) => x.confirmado === true).length, 1, "card de conferidas: só a do período");
});

caso("J. autorizada não aparece duas vezes: sai de Pendentes e fica na Fila", () => {
  const { todas } = juntarPendentesDaFila([], [I, I, SEM_AUTORIZACAO_NOV]);
  assert.equal(todas.length, 2);
  assert.equal(isPendenteAprovacao(I), false);
  assert.equal(isFilaPadrao(I), true);
});

caso("K. o serviço lê as pendentes de aprovação sem o período", () => {
  const fonte = readFileSync(new URL("../../src/features/cobrancas/services/pagamentos-v2.service.ts", import.meta.url), "utf8");
  const corpo = fonte.slice(fonte.indexOf("async function fetchPendentesAprovacaoRows"), fonte.indexOf("async function fetchPagamentosV2Rows"));
  assert.ok(corpo.includes("aplicarFiltrosSemData("), "usa só os filtros que não são o período");
  assert.ok(!corpo.includes("fetchInicio") && !corpo.includes("created_at"), "sem janela de datas");
  assert.ok(corpo.includes('.or("tipo_cobranca.ilike.E*,tipo_cobranca.eq.FATURADO")'), "família E- e FATURADO");
  assert.ok(fonte.includes("comPeriodo ? fetchPendentesAprovacaoRows(filters) : Promise.resolve(null)"), "lida junto da carga com período");
});

const SITUACAO_J = {
  valorTotalProposta: 21351.93,
  novoValorQuitado: 10675.97,
  cobrancasAtivas: [
    { id: I.id, id_int: 25427, valor: 10675.96, status: "A_VENCER", confirmado: false, tipo_cobranca: "E-FATURADO" },
    { id: J.id, id_int: 25427, valor: 10675.97, status: "PAID", confirmado: false, tipo_cobranca: "E-CREDITO" }
  ]
};

caso("E. 25427-J bloqueado: o aviso manda conferir o 25427-I antes", () => {
  const o = orientacaoDoBloqueio(SITUACAO_J, J.id, [I, J]);
  assert.equal(o.tipo, "CONFERIR_ANTES");
  if (o.tipo !== "CONFERIR_ANTES") return;
  assert.ok(o.texto.startsWith("Confirme primeiro o 25427-I, E-Faturado, R$"), o.texto);
  assert.ok(o.texto.includes("10.675,96"), o.texto);
});

caso("F. soma que não fecha nem com as pendentes: texto de sempre", () => {
  assert.equal(orientacaoDoBloqueio({ ...SITUACAO_J, valorTotalProposta: 30000 }, J.id, [I, J]).tipo, "PADRAO");
  // Sem cobrança esperando conferência (a que falta é PIX não pago): texto de sempre.
  const semPendente = { ...SITUACAO_J, cobrancasAtivas: [{ ...SITUACAO_J.cobrancasAtivas[0], tipo_cobranca: "PIX", status: "A_RECEBER" }, SITUACAO_J.cobrancasAtivas[1]] };
  assert.equal(orientacaoDoBloqueio(semPendente, J.id, []).tipo, "PADRAO");
});

caso("G. sem o número na lista carregada: tipo, valor e pedido", () => {
  const o = orientacaoDoBloqueio(SITUACAO_J, J.id, []);
  assert.equal(o.tipo, "CONFERIR_ANTES");
  if (o.tipo !== "CONFERIR_ANTES") return;
  assert.ok(o.texto.startsWith("Confirme primeiro a cobrança, E-Faturado, R$"), o.texto);
  assert.ok(o.texto.includes("(pedido #25427)"), o.texto);
});

console.log(`\n${ok} casos ok`);
