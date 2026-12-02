/**
 * Marcar endereço como Principal no cadastro (02/12/2026, caso 26094).
 *
 *   node --experimental-strip-types --no-warnings --import ./scripts/testes/_alias-hook.mjs \
 *        scripts/testes/marcar-principal.test.mts
 *
 * SEM banco.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { marcarComoPrincipal, ordemDeGravacao } from "@/features/cadastros/lib/marcar-principal";
import { mensagemClienteSemPrincipal } from "@/features/nfe/services/nfe.service";

let ok = 0;
function caso(nome: string, fn: () => void) {
  fn();
  ok += 1;
  console.log(`ok - ${nome}`);
}

const base = [
  { id: "a", tipo: "principal" },
  { id: "b", tipo: "entrega" },
  { id: "c", tipo: "cobranca" }
];
const principais = (l: { tipo: string }[]) => l.filter((e) => e.tipo === "principal").length;

caso("A. promover a Entrega rebaixa o Principal antigo a Entrega", () => {
  const r = marcarComoPrincipal(base, 1);
  assert.deepEqual(r.map((e) => e.tipo), ["entrega", "principal", "cobranca"]);
  assert.equal(principais(r), 1);
  assert.equal(base[0].tipo, "principal", "não muta a lista original");
});

caso("B. cliente sem Principal: o marcado vira o único", () => {
  const r = marcarComoPrincipal([{ tipo: "entrega" }, { tipo: "entrega" }], 1);
  assert.deepEqual(r.map((e) => e.tipo), ["entrega", "principal"]);
});

caso("C. marcar o que já é Principal não muda nada; índice fora devolve igual", () => {
  assert.deepEqual(marcarComoPrincipal(base, 0), base);
  assert.equal(marcarComoPrincipal(base, 9), base);
});

caso("D. gravação: rebaixa antes de promover (índice único do banco)", () => {
  const r = ordemDeGravacao(marcarComoPrincipal(base, 1));
  assert.deepEqual(r.map((e) => e.id), ["a", "c", "b"]);
  assert.equal(r[r.length - 1].tipo, "principal");
});

caso("E. mensagem da NF-e para pagador sem Principal", () => {
  assert.equal(
    mensagemClienteSemPrincipal(20847),
    "O cliente 20847 não tem endereço principal. Abra o cadastro do cliente e marque um endereço como Principal."
  );
});

caso("F. a tela usa as duas regras e oferece Principal em todo endereço", () => {
  const tela = readFileSync("src/features/cadastros/CadastroFormPage.tsx", "utf8");
  assert.match(tela, /for \(const endereco of ordemDeGravacao\(form\.enderecos\)\)/);
  assert.match(tela, /marcarComoPrincipal\(form\.enderecos, index\)/);
  assert.doesNotMatch(tela, /endereco\.tipo === "principal" && <option value="principal">/);
  assert.match(readFileSync("src/features/nfe/services/nfe.service.ts", "utf8"), /throw new Error\(await motivoSemDestinoFiscal\(idInt\)\)/);
});

console.log(`\n${ok} casos passaram.`);
