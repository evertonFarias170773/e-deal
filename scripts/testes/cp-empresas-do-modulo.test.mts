/**
 * Contas a Pagar só para as empresas do grupo (15/12/2026): a DSEG (Lisiton) fica fora.
 *   node --experimental-strip-types --import ./scripts/testes/_alias-hook.mjs scripts/testes/cp-empresas-do-modulo.test.mts
 */
import assert from "node:assert/strict";
import { empresaDoContasAPagar } from "@/features/contas-a-pagar/lib/empresas-do-modulo";
import { TOKEN_FOCUS_POR_CNPJ } from "@/features/contas-a-pagar/lib/nfe-recebidas";
import { CNPJS_DO_CONTAS_A_PAGAR } from "@/features/contas-a-pagar/lib/empresas-do-modulo";

assert.equal(empresaDoContasAPagar("14152597000102"), true, "Ideal Gráfica");
assert.equal(empresaDoContasAPagar("33.413.131/0001-50"), true, "Ideal Birô com máscara");
assert.equal(empresaDoContasAPagar("28699310000165"), true, "E3 Brindes");
assert.equal(empresaDoContasAPagar("41944974000100"), false, "DSEG fica fora");
assert.equal(empresaDoContasAPagar(""), false, "sem CNPJ fica fora");
assert.equal(empresaDoContasAPagar(null), false, "nulo fica fora");
assert.deepEqual([...CNPJS_DO_CONTAS_A_PAGAR].sort(), Object.keys(TOKEN_FOCUS_POR_CNPJ).sort(), "mesmas três da automação");
console.log("tudo ok");
