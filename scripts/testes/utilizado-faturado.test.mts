/**
 * Utilizado do crédito = faturamento em aberto (09/12/2026, caso Zaffari 17610).
 *
 *   node --experimental-strip-types --no-warnings --import ./scripts/testes/_alias-hook.mjs \
 *        scripts/testes/utilizado-faturado.test.mts
 *
 * SEM banco.
 *   A. faturada viva entra no utilizado, conferida ou não; paga/cancelada/estornada não;
 *   B. E-Retrabalho, E-Amostra, E-Permuta, PIX e boleto não entram;
 *   C. a Análise de Crédito não conta duas vezes a faturada em análise;
 *   D. migration: trava de md5, só os dois trechos, título em aberto, ACL igual;
 *   E. rota de aprovação automática não soma mais as pendentes à parte;
 *   F. janela de faturado não depende de `source` nem cai no mock.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { entraNoUtilizado, disponivelCobreACobranca } from "@/features/cobrancas/lib/utilizado-faturado";

let ok = 0;
function caso(nome: string, fn: () => void) {
  fn();
  ok++;
  console.log("ok -", nome);
}
const ler = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

caso("A. faturada viva entra; paga, cancelada e estornada não", () => {
  assert.equal(entraNoUtilizado({ tipo_cobranca: "E-FATURADO", status: "A_VENCER" }), true);
  assert.equal(entraNoUtilizado({ tipo_cobranca: "E-Faturado", status: "a_vencer" }), true, "caixa do legado");
  assert.equal(entraNoUtilizado({ tipo_cobranca: "FATURADO", status: "VENCIDO" }), true);
  for (const status of ["PAID", "CANCELADO", "CANCELADA", "EXTORNADO", "ESTORNADO", "RECUSADO"]) {
    assert.equal(entraNoUtilizado({ tipo_cobranca: "E-FATURADO", status }), false, status);
  }
});

caso("B. tipos sem dívida não entram", () => {
  for (const tipo of ["E-RETRABALHO", "E-AMOSTRA", "E-PERMUTA", "PIX", "BOLETO", "CARD_PARCELADO", "E-CREDITO"]) {
    assert.equal(entraNoUtilizado({ tipo_cobranca: tipo, status: "A_VENCER" }), false, tipo);
  }
});

caso("C. Análise de Crédito: a faturada em análise já está no utilizado", () => {
  // 26339-A, R$ 7.371,00, Zaffari: disponível depois da migration = 800.000 − 12.314 = 787.686.
  assert.equal(disponivelCobreACobranca(787686, { tipo_cobranca: "E-FATURADO", status: "A_VENCER", valor: 7371 }), true);
  // Disponível 0 com a própria cobrança dentro do utilizado: cabe exatamente.
  assert.equal(disponivelCobreACobranca(0, { tipo_cobranca: "E-FATURADO", status: "A_VENCER", valor: 7371 }), true);
  assert.equal(disponivelCobreACobranca(-0.01, { tipo_cobranca: "E-FATURADO", status: "A_VENCER", valor: 7371 }), false);
  // E-Retrabalho não está no utilizado: o disponível tem de cobrir o valor.
  assert.equal(disponivelCobreACobranca(100, { tipo_cobranca: "E-RETRABALHO", status: "A_VENCER", valor: 200 }), false);
  assert.equal(disponivelCobreACobranca(200, { tipo_cobranca: "E-RETRABALHO", status: "A_VENCER", valor: 200 }), true);
});

caso("D. migration 20261209c: travas e regra", () => {
  const sql = ler("supabase/migrations/20261209c_utilizado_faturado_em_aberto.sql");
  assert.ok(sql.includes("'5c365dc781cafbce2bc782a9f13fb20b'"), "md5 do corpo vivo");
  assert.ok(sql.includes("nao aparece exatamente uma vez"), "cada trecho uma vez");
  assert.ok(sql.includes("corpo gravado diferente do esperado"));
  assert.ok(sql.includes("ACL, security definer ou proconfig mudaram"));
  assert.ok(sql.includes("(''E-FATURADO'', ''FATURADO'', ''EFATURADO'')"), "só faturadas");
  assert.ok(sql.includes("not in (''PAID'', ''CANCELADO'', ''CANCELADA'', ''EXTORNADO'', ''ESTORNADO'', ''RECUSADO'')"));
  assert.ok(sql.includes("and b.paid_at is null"), "título pago sai");
  assert.ok(sql.includes("nullif(btrim(b.id_pagamento), '''') is null"), "título legado do pedido");
  assert.ok(!/confirmado, false\) = true'/.test(sql.split("t2_new")[1] ?? ""), "conferida ou não");
});

caso("E. aprovação automática: sem soma à parte das pendentes", () => {
  const rota = ler("src/app/api/cobrancas/aprovar-faturado-automatico/route.ts");
  assert.ok(!rota.includes("comprometidoPendente"), "a soma à parte contaria em dobro");
  assert.ok(rota.includes("const saldo = limiteDisponivel;"));
  assert.ok(rota.includes("Cobrança ainda não visível no cálculo de crédito."), "visibilidade continua conferida");
  assert.ok(rota.includes('return pendente("Cliente possui faturamento vencido em aberto.");'), "bloqueio por vencido igual");
});

caso("F. janela de faturado: crédito do banco, sem mock por estado de carga", () => {
  const tela = ler("src/features/cobrancas/PropostaCobrancaPanel.tsx");
  assert.ok(tela.includes("}, [isFaturado, proposta.cliente.idCliente]);"), "efeito sem `source`");
  assert.ok(tela.includes("if (!isFaturado || !getSupabaseClient() || !proposta.cliente.idCliente) {"));
  assert.ok(tela.includes("    if (realCreditAnalysis) {"), "usa a RPC sem olhar `source`");
  assert.equal(tela.split("creditoDoBanco && !realCreditAnalysis").length - 1, 2, "as duas janelas esperam a RPC");
  assert.equal(tela.split("Não foi possível consultar o crédito do cliente.").length - 1, 2);
  assert.ok(tela.includes("if (!shouldBypass && isFaturado && analiseCredito.qtdAtrasados > 0) {"), "bloqueio por vencido igual");
});

console.log(`\n${ok} casos ok`);
