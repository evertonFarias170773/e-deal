/**
 * Painel do cliente do site (05/12/2026): etapa do cliente a partir do status do Vibe.
 *
 *   node --experimental-strip-types --import ./scripts/testes/_alias-hook.mjs \
 *        scripts/testes/painel-site.test.mts
 *
 * Lê a lista oficial (§3 de docs/business/FLUXO-OFICIAL-STATUS-PROPOSTAS.md) e
 * falha se algum status oficial ficar sem etapa: status novo lá precisa entrar
 * em src/features/site/lib/painel-site.ts no mesmo commit.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  etapaDoStatus,
  formaDoPagamento,
  linkDeRastreio,
  lerGrupo,
  situacaoDoPagamento,
  STATUS_DO_GRUPO
} from "../../src/features/site/lib/painel-site.ts";

const doc = fs.readFileSync(new URL("../../docs/business/FLUXO-OFICIAL-STATUS-PROPOSTAS.md", import.meta.url), "utf8");
const bloco = /# 3\. Lista Oficial de Status[\s\S]*?```text\r?\n([\s\S]*?)```/.exec(doc);
assert.ok(bloco, "lista oficial não encontrada no documento");
const oficiais = bloco[1].split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
assert.ok(oficiais.length >= 20);
for (const s of oficiais) assert.notEqual(etapaDoStatus(s).codigo, "EM_ANALISE", `status oficial sem etapa: ${s}`);

const casos: Array<[string | null, string]> = [
  ["NOVO", "Aguardando pagamento"],
  ["AGUARDANDO_ARTE_APROVADA", "Aguardando pagamento"],
  ["LIBERADO / EM ARTE", "Aguardando arte"],
  ["APROVADO", "Aguardando arte"],
  ["REVISAO ATENDENTE", "Em produção"],
  ["EXPEDICAO", "Em produção"],
  ["A RETIRAR", "Pronto para retirada"],
  ["EM TRANSITO", "Enviado"],
  ["ENTREGUE", "Entregue"],
  ["cancelada", "Cancelado"],
  [null, "Em análise"],
  ["QUALQUER", "Em análise"]
];
for (const [s, rotulo] of casos) assert.equal(etapaDoStatus(s).rotulo, rotulo, String(s));

// Todo status oficial cai em exatamente um grupo da lista.
for (const s of oficiais) {
  const em = Object.entries(STATUS_DO_GRUPO).filter(([, l]) => l.includes(s)).map(([g]) => g);
  assert.equal(em.length, 1, `${s} em ${em.length} grupos`);
}
assert.equal(lerGrupo(null), null);
assert.equal(lerGrupo("todos"), null);
assert.equal(lerGrupo("pedidos"), "pedidos");
assert.equal(lerGrupo("x"), "invalido");

assert.equal(linkDeRastreio("AE082464918BR", true), "https://rastreamento.correios.com.br/app/index.php?objetos=AE082464918BR");
assert.equal(linkDeRastreio("AE082464918BR", false), null, "despacho de transportadora não vira link dos Correios");
assert.equal(linkDeRastreio("12345", true), null);

assert.equal(formaDoPagamento("CARD_PARCELADO"), "Cartão");
assert.equal(formaDoPagamento("E-RETRABALHO"), "Ajuste da gráfica");
assert.equal(situacaoDoPagamento("PAID", true, null, "2026-12-05").rotulo, "Pago");
assert.equal(situacaoDoPagamento("PAID", false, null, "2026-12-05").codigo, "EM_CONFERENCIA");
assert.equal(situacaoDoPagamento("A_RECEBER", false, "2026-12-01", "2026-12-05").codigo, "VENCIDO");
assert.equal(situacaoDoPagamento("A_RECEBER", false, "2026-12-08", "2026-12-05").codigo, "A_PAGAR");
assert.equal(situacaoDoPagamento("A_VENCER", true, "2026-12-30", "2026-12-05").codigo, "A_VENCER");

console.log(`OK painel-site (${oficiais.length} status oficiais com etapa)`);
