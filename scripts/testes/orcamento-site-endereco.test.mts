/**
 * Endereço no orçamento do site (06/12/2026) — id_endereco na entrada e
 * mesmoEnderecoDoSite em src/features/site/lib/orcamento-site.ts.
 *
 *   node --experimental-strip-types --import ./scripts/testes/_alias-hook.mjs \
 *        scripts/testes/orcamento-site-endereco.test.mts
 *
 * Não chama banco.
 */
import assert from "node:assert/strict";
import { lerEntradaOrcamento, mesmoEnderecoDoSite } from "../../src/features/site/lib/orcamento-site.ts";

const itens = [{ id_produto: 3001, quantidade: 100, opcoes: [36] }];
const ID = "0123456789abcdef0123456789abcdef";
const entrega = { cep: "96470-000", endereco: "Av. Mário Simões Lopes", numero: "867", bairro: "centro", cidade: "Pinheiro Machado", uf: "RS" };

// 1. Entrada
const comId = lerEntradaOrcamento({ itens, id_endereco: ID.toUpperCase() });
assert.ok(comId.ok);
assert.equal(comId.valor.idEndereco, ID);
assert.equal(comId.valor.entrega, null);
const semId = lerEntradaOrcamento({ itens, entrega });
assert.ok(semId.ok);
assert.equal(semId.valor.idEndereco, null);
for (const ruim of [
  { itens, id_endereco: "fcd6c97d-7a43-4f30-98f9-878b248a8480" }, // id interno cru nao vale
  { itens, id_endereco: 123 },
  { itens, id_endereco: "xyz" },
  { itens, id_endereco: ID, entrega }
]) {
  assert.equal(lerEntradaOrcamento(ruim).ok, false, JSON.stringify(ruim).slice(0, 80));
}

// 2. Endereço igual: CEP + número + rua, sem caixa, acento, espaço nem pontuação
const cadastro = { cep: "96470-000", endereco: "Av. Mário Simões Lopes", numero: "867" };
assert.equal(mesmoEnderecoDoSite({ cep: "96470000", endereco: "AV MARIO  SIMOES LOPES", numero: " 867 " }, cadastro), true);
assert.equal(mesmoEnderecoDoSite({ cep: "96470000", endereco: "av.mário simões lopes", numero: "867" }, cadastro), true);
assert.equal(mesmoEnderecoDoSite({ cep: "96470001", endereco: "Av. Mário Simões Lopes", numero: "867" }, cadastro), false);
assert.equal(mesmoEnderecoDoSite({ cep: "96470000", endereco: "Av. Mário Simões Lopes", numero: "868" }, cadastro), false);
assert.equal(mesmoEnderecoDoSite({ cep: "96470000", endereco: "Rua Mário Simões Lopes", numero: "867" }, cadastro), false);
assert.equal(mesmoEnderecoDoSite({ cep: "", endereco: "", numero: "" }, { cep: "", endereco: "", numero: "" }), false);

console.log("OK orcamento-site-endereco");
