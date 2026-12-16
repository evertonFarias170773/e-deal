// node --experimental-strip-types scripts/testes/senha-provisoria.test.mts
import assert from "node:assert/strict";
import { randomInt } from "node:crypto";
import {
  gerarSenhaProvisoria,
  temSenhaProvisoria,
  validarSenha,
  SENHA_MIN,
  TAMANHO_GERADA
} from "../../src/features/auth/senha-provisoria.ts";

let n = 0;
const ok = (nome: string, fn: () => void) => {
  fn();
  n += 1;
  console.log("ok", nome);
};

ok("tamanho minimo da troca normal (6)", () => {
  assert.equal(SENHA_MIN, 6);
  assert.match(validarSenha("12345") ?? "", /pelo menos 6/);
  assert.equal(validarSenha("123456"), null);
});
ok("vazia, nao-texto, longa demais e espaco nas pontas recusadas", () => {
  assert.ok(validarSenha(""));
  assert.ok(validarSenha(undefined));
  assert.ok(validarSenha(123456));
  assert.ok(validarSenha("a".repeat(73)));
  assert.equal(validarSenha("a".repeat(72)), null);
  assert.ok(validarSenha(" abcdef"));
  assert.ok(validarSenha("abcdef "));
});
ok("marca so com true literal", () => {
  assert.equal(temSenhaProvisoria({ senha_provisoria: true }), true);
  assert.equal(temSenhaProvisoria({ senha_provisoria: false }), false);
  assert.equal(temSenhaProvisoria({ senha_provisoria: "true" }), false);
  assert.equal(temSenhaProvisoria({}), false);
  assert.equal(temSenhaProvisoria(null), false);
  assert.equal(temSenhaProvisoria(undefined), false);
});
ok("gerada: 10 caracteres, maiuscula, minuscula, digito, sem ambiguos, valida", () => {
  for (let i = 0; i < 2000; i += 1) {
    const s = gerarSenhaProvisoria((max) => randomInt(max));
    assert.equal(s.length, TAMANHO_GERADA);
    assert.match(s, /[A-Z]/);
    assert.match(s, /[a-z]/);
    assert.match(s, /[2-9]/);
    assert.doesNotMatch(s, /[0O1lI]/);
    assert.equal(validarSenha(s), null);
  }
});
ok("gerada varia (2000 sorteios sem repeticao)", () => {
  const vistas = new Set<string>();
  for (let i = 0; i < 2000; i += 1) vistas.add(gerarSenhaProvisoria((max) => randomInt(max)));
  assert.equal(vistas.size, 2000);
});

console.log(`${n} verificacoes ok`);
