/**
 * Divisão do item entre cores no orçamento do site (06/12/2026) —
 * lerCoresDoItem e validarCoresDoItem em src/features/site/lib/orcamento-site.ts.
 *
 *   node --experimental-strip-types --import ./scripts/testes/_alias-hook.mjs \
 *        scripts/testes/orcamento-site-cores.test.mts
 *
 * Não chama banco.
 */
import assert from "node:assert/strict";
import { lerCoresDoItem, lerEntradaOrcamento, validarCoresDoItem } from "../../src/features/site/lib/orcamento-site.ts";

const AZUL = "4157f4df-a82f-4422-95cc-8e42cae3fe82";
const VERDE = "526b4d9d-2f79-4f68-a815-771fa6964586";
const PRETA = "3c0cde23-a547-4e12-889c-912564d2c9ee";
const OUTRA = "24627e86-070e-4533-b3c8-01763fc3ad08"; // cor do Botão (outro formato)
const CORES_TRIBAND = [
  { id: AZUL, nome: "Azul Médio", cor: "#009EDD" },
  { id: VERDE, nome: "Verde Claro", cor: "#73C97B" },
  { id: PRETA, nome: "Preta - Tarja", cor: "#000000" }
];
const item = { idProduto: 101, quantidade: 1000, opcoes: [] };

// 1. Leitura do corpo
assert.deepEqual(lerCoresDoItem(undefined, 0), { ok: true, valor: null });
assert.deepEqual(lerCoresDoItem([{ id: AZUL.toUpperCase(), quantidade: 600 }], 0), { ok: true, valor: [{ id: AZUL, quantidade: 600 }] });
for (const ruim of [
  "azul",
  [{ id: "azul", quantidade: 600 }],
  [{ id: AZUL, quantidade: 0 }],
  [{ id: AZUL, quantidade: -5 }],
  [{ id: AZUL, quantidade: 1.5 }],
  [{ id: AZUL, quantidade: "600" }],
  Array(31).fill({ id: AZUL, quantidade: 1 })
]) {
  assert.equal(lerCoresDoItem(ruim, 0).ok, false, JSON.stringify(ruim).slice(0, 80));
}

// 2. A entrada do orçamento leva as cores na posição do item
const entrada = lerEntradaOrcamento({
  itens: [
    { id_produto: 101, quantidade: 1000, cores: [{ id: AZUL, quantidade: 600 }, { id: VERDE, quantidade: 400 }] },
    { id_produto: 3001, quantidade: 100, opcoes: [36] }
  ]
});
assert.ok(entrada.ok);
assert.deepEqual(entrada.valor.cores, [[{ id: AZUL, quantidade: 600 }, { id: VERDE, quantidade: 400 }], null]);
assert.equal(lerEntradaOrcamento({ itens: [{ id_produto: 101, quantidade: 1000, cores: [{ id: AZUL, quantidade: 0 }] }] }).ok, false);

// 3. Regras: 1.000 = 600 + 300 + 100
const certo = validarCoresDoItem(item, [
  { id: AZUL, quantidade: 600 },
  { id: VERDE, quantidade: 300 },
  { id: PRETA, quantidade: 100 }
], CORES_TRIBAND);
assert.deepEqual(certo, {
  ok: true,
  valor: [
    { id: AZUL, nome: "Azul Médio", quantidade: 600 },
    { id: VERDE, nome: "Verde Claro", quantidade: 300 },
    { id: PRETA, nome: "Preta - Tarja", quantidade: 100 }
  ]
});
// Sem a lista, soma errada, cor de outro formato, cor repetida: recusados
const semLista = validarCoresDoItem(item, null, CORES_TRIBAND);
assert.ok(!semLista.ok && /vendido por cor/.test(semLista.erro) && /1000/.test(semLista.erro));
assert.equal(validarCoresDoItem(item, [], CORES_TRIBAND).ok, false);
const soma = validarCoresDoItem(item, [{ id: AZUL, quantidade: 600 }, { id: VERDE, quantidade: 300 }], CORES_TRIBAND);
assert.ok(!soma.ok && /somam 900/.test(soma.erro));
assert.equal(validarCoresDoItem(item, [{ id: AZUL, quantidade: 600 }, { id: VERDE, quantidade: 500 }], CORES_TRIBAND).ok, false);
assert.equal(validarCoresDoItem(item, [{ id: OUTRA, quantidade: 1000 }], CORES_TRIBAND).ok, false);
assert.equal(validarCoresDoItem(item, [{ id: AZUL, quantidade: 500 }, { id: AZUL, quantidade: 500 }], CORES_TRIBAND).ok, false);
// Uma cor só, com a quantidade toda: vale
assert.equal(validarCoresDoItem(item, [{ id: PRETA, quantidade: 1000 }], CORES_TRIBAND).ok, true);
// Produto sem cor: sem lista passa sem lote; com lista é recusado
assert.deepEqual(validarCoresDoItem({ ...item, idProduto: 3001 }, null, []), { ok: true, valor: [] });
assert.deepEqual(validarCoresDoItem({ ...item, idProduto: 3001 }, null, undefined), { ok: true, valor: [] });
assert.equal(validarCoresDoItem({ ...item, idProduto: 3001 }, [{ id: AZUL, quantidade: 1000 }], []).ok, false);

console.log("OK orcamento-site-cores");
