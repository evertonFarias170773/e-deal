/**
 * Despacho com CEP de entrega diferente do cotado (23/12/2026): sem recotar para o
 * CEP certo ninguem libera, nem ADM. Confere o que a janela Despachar oferece ao ADM
 * para cada veredito do banco (migration 20261223c). Sem banco.
 * node --experimental-strip-types --import ./scripts/testes/_alias-hook.mjs scripts/testes/trava-despacho-cep.test.mts
 */
import { readFileSync } from "node:fs";
import { acaoDoAdmNaTrava } from "../../src/features/expedicao/lib/trava-despacho-cep.ts";

let falhas = 0;
function confere(nome: string, ok: boolean, extra?: unknown) {
  console.log(`${ok ? "ok   " : "FALHA"} ${nome}`, ok ? "" : JSON.stringify(extra));
  if (!ok) falhas++;
}
const liberacao = { id: 1, liberado_em: "2026-12-23T10:00:00Z", liberado_por_nome: "ADM", motivo: "ok" };

confere("CEP diferente sem recotar: ADM nao ve o botao de liberar",
  acaoDoAdmNaTrava({ bloqueia: true, situacao: "PRECISA_RECOTAR", exige_recotacao: true }) === "NENHUMA");
confere("CEP diferente sem recotar, com liberacao antiga: so cancelar",
  acaoDoAdmNaTrava({ bloqueia: true, situacao: "PRECISA_RECOTAR", exige_recotacao: true, liberacao }) === "CANCELAR_ANTERIOR");
confere("recotado e mais caro: ADM libera",
  acaoDoAdmNaTrava({ bloqueia: true, situacao: "ACIMA_DO_LIMITE" }) === "LIBERAR");
confere("recotado e mais caro, liberado antes de recotar: cancelar para liberar de novo",
  acaoDoAdmNaTrava({ bloqueia: true, situacao: "ACIMA_DO_LIMITE", liberacao }) === "CANCELAR_ANTERIOR");
confere("so o transporte mudou, ou banco sem a migration: ADM libera, como hoje",
  acaoDoAdmNaTrava({ bloqueia: true, situacao: "PRECISA_RECOTAR" }) === "LIBERAR");
confere("retirada no balcao sem veredito: ADM libera, como hoje", acaoDoAdmNaTrava(null) === "LIBERAR");

const sql = readFileSync(new URL("../../supabase/migrations/20261223c_trava_despacho_cep_exige_recotar.sql", import.meta.url), "utf8");
confere("o banco manda o campo que a tela le", sql.includes("'exige_recotacao', true"));
const modal = readFileSync(new URL("../../src/features/expedicao/components/DespacharModal.tsx", import.meta.url), "utf8");
confere("a janela Despachar usa a regra", modal.includes("acaoDoAdmNaTrava("));

console.log(falhas ? `${falhas} FALHA(S)` : "TUDO OK");
process.exit(falhas ? 1 : 0);
