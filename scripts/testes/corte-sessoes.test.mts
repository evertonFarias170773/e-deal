// node --experimental-strip-types scripts/testes/corte-sessoes.test.mts
import assert from "node:assert/strict";
import { lerClaimsDoToken, sessaoCortada } from "../../src/features/auth/corte-sessoes.ts";

let n = 0;
const ok = (nome: string, fn: () => void) => {
  fn();
  n += 1;
  console.log("ok", nome);
};

const b64url = (obj: unknown) => Buffer.from(JSON.stringify(obj)).toString("base64url");
const token = (payload: unknown) => `${b64url({ alg: "HS256" })}.${b64url(payload)}.assinatura`;

const corte = { corte_em: "2026-12-17T15:00:00.500Z", sessao_preservada: "sessao-do-super-admin" };
const t = (iso: string) => Math.floor(Date.parse(iso) / 1000);

ok("le session_id e o menor amr.timestamp (nao o iat)", () => {
  const c = lerClaimsDoToken(token({ session_id: "s1", iat: t("2026-12-17T16:00:00Z"), amr: [{ method: "password", timestamp: t("2026-12-17T10:00:00Z") }] }));
  assert.deepEqual(c, { sessionId: "s1", inicioEmSegundos: t("2026-12-17T10:00:00Z") });
});
ok("sem amr, vale o iat; token invalido devolve null", () => {
  assert.equal(lerClaimsDoToken(token({ session_id: "s1", iat: 123 }))?.inicioEmSegundos, 123);
  assert.equal(lerClaimsDoToken("lixo"), null);
  assert.equal(lerClaimsDoToken(null), null);
});
ok("sessao iniciada antes do corte sai", () => {
  assert.equal(sessaoCortada({ sessionId: "s1", inicioEmSegundos: t("2026-12-17T14:59:00Z") }, corte), true);
});
ok("sessao de quem clicou fica, mesmo iniciada antes", () => {
  assert.equal(sessaoCortada({ sessionId: "sessao-do-super-admin", inicioEmSegundos: t("2026-12-17T08:00:00Z") }, corte), false);
});
ok("login depois do corte (mesmo segundo inclusive) fica", () => {
  assert.equal(sessaoCortada({ sessionId: "s2", inicioEmSegundos: t("2026-12-17T15:00:00Z") }, corte), false);
  assert.equal(sessaoCortada({ sessionId: "s2", inicioEmSegundos: t("2026-12-17T15:05:00Z") }, corte), false);
});
ok("sem corte gravado, ninguem sai", () => {
  assert.equal(sessaoCortada({ sessionId: "s1", inicioEmSegundos: 1 }, { corte_em: null, sessao_preservada: null }), false);
  assert.equal(sessaoCortada({ sessionId: "s1", inicioEmSegundos: 1 }, null), false);
});

console.log(`${n} verificacoes ok`);
