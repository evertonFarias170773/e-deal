/**
 * Cotação de frete do site — src/features/site/lib/frete-site.ts e o controle
 * opcional de cotarOpcoesFretePorEndereco.
 *
 *   node --experimental-strip-types --import ./scripts/testes/_alias-hook.mjs \
 *        scripts/testes/frete-site.test.mts
 *
 * Não chama banco nem transportadora.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  avaliarItem,
  lerEntrada,
  padraoCidadeVeppo,
  redeDoIp,
  veppoUsaDistanciaGravada,
  type ProdutoDoSite
} from "../../src/features/site/lib/frete-site.ts";

// 1. Entrada
const item = { id_produto: 3011, quantidade: 100, opcoes: [61] };
const entrada = lerEntrada({ cep: "01310-100", itens: [item], peso: 1, valor: 1, cidade: "X" });
assert.deepEqual(entrada, { ok: true, valor: { cep: "01310100", itens: [{ idProduto: 3011, quantidade: 100, opcoes: [61] }] } });
for (const ruim of [
  null,
  {},
  { cep: "123", itens: [item] },
  { cep: "01310100", itens: [] },
  { cep: "01310100", itens: Array(21).fill(item) },
  { cep: "01310100", itens: [{ ...item, quantidade: 0 }] },
  { cep: "01310100", itens: [{ ...item, quantidade: 1.5 }] },
  { cep: "01310100", itens: [{ ...item, quantidade: "100" }] },
  { cep: "01310100", itens: [{ ...item, quantidade: 100_001 }] },
  { cep: "01310100", itens: [{ ...item, id_produto: -1 }] },
  { cep: "01310100", itens: [{ ...item, opcoes: [61, 61] }] },
  { cep: "01310100", itens: [{ ...item, opcoes: "61" }] }
]) {
  assert.equal(lerEntrada(ruim).ok, false, JSON.stringify(ruim));
}

// 2. Item contra o publicado
const produto: ProdutoDoSite = {
  id_produto: 3011,
  preco_unitario: 1.9,
  valor_fixo: 20,
  quantidade_minima: 10,
  peso_g: 8.29,
  variacoes: [
    { id_variacao: 20, nome: "Acabamento", obrigatoria: true, multipla: false, opcoes: [{ id: 61, nome: "Jacaré", extra: 0.6, peso_g: 3.4 }, { id: 59, nome: "Meia", extra: 0.5, peso_g: 7 }] },
    { id_variacao: 16, nome: "Extras", obrigatoria: false, multipla: true, opcoes: [{ id: 47, nome: "Roller", extra: 1.9, peso_g: 10.5 }] },
    { id_variacao: 99, nome: "Vazio", obrigatoria: true, multipla: false, opcoes: [] }
  ]
};
const av = (quantidade: number, opcoes: number[], p: ProdutoDoSite | null = produto) => avaliarItem({ idProduto: 3011, quantidade, opcoes }, p);
const bom = av(100, [61]);
assert.ok(bom.ok);
assert.ok(Math.abs(bom.valor.pesoGramas - 1169) < 1e-6);
assert.ok(Math.abs(bom.valor.subtotal - 270) < 1e-6);
assert.equal(av(100, [61, 47]).ok, true);
assert.equal(av(9, [61]).ok, false, "abaixo do mínimo");
assert.equal(av(100, []).ok, false, "obrigatório sem opção");
assert.equal(av(100, [61, 59]).ok, false, "duas em grupo de uma só");
assert.equal(av(100, [61, 109]).ok, false, "opção inativa ou não ligada");
assert.equal(av(100, [61], null).ok, false, "não publicado");
assert.equal(av(100, [61], { ...produto, peso_g: 0 }).ok, false, "sem peso");

// 3. VEPPO só com a distância gravada na mesma faixa (padrões conferidos com o fluxo)
assert.equal(padraoCidadeVeppo("Bagé"), "b_g_");
assert.equal(padraoCidadeVeppo("Não-Me-Toque"), "n__-m_-t_q__".replace("n", "_"));
assert.equal(padraoCidadeVeppo("São Borja"), "s__ b_rj_");
assert.equal(padraoCidadeVeppo("X%*"), null);
const d = (distancia: number, cidade = "Bagé") => ({ cidade, distancia });
assert.equal(veppoUsaDistanciaGravada("Bagé", d(380), d(380, "BAGE")), true);
assert.equal(veppoUsaDistanciaGravada("Bagé", d(90), d(100)), true);
assert.equal(veppoUsaDistanciaGravada("Bagé", d(100), d(101)), false);
assert.equal(veppoUsaDistanciaGravada("Pelotas", d(256, "Pelotas"), d(316, "Pelotas")), false);
assert.equal(veppoUsaDistanciaGravada("Bagé", d(0), d(5)), false);
assert.equal(veppoUsaDistanciaGravada("Bagé", d(10, "Bogo"), d(10)), false);
assert.equal(veppoUsaDistanciaGravada("Bagé", undefined, undefined), false);

// 4. IP
assert.equal(redeDoIp("200.1.2.3"), "200.1.2.3");
assert.equal(redeDoIp("2804:14c:0065:ab::1"), redeDoIp("2804:14c:65:ab:ffff::9"));
assert.notEqual(redeDoIp("2804:14c:65:ab::1"), redeDoIp("2804:14c:65:ac::1"));

// 5. O controle é só da rota do site: ninguém mais passa.
const ler = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
for (const p of [
  "src/features/maestro/core/agent/maestro-agent-tools.ts",
  "src/features/maestro/core/agent/maestro-agent-write.server.ts",
  "src/app/api/expedicao/recotacao/cotar/route.ts",
  "src/app/api/expedicao/recotacao/aplicar/route.ts",
  "src/app/api/orcamentos/complementar/cotar-frete/route.ts",
  "src/app/api/orcamentos/complementar/aplicar-frete/route.ts"
]) {
  assert.equal(/\bcontrole:/.test(ler(p)), false, p);
}
assert.equal(/createFretesMock/.test(ler("src/features/site/services/frete-site.server.ts")), false);

console.log("TUDO OK");
