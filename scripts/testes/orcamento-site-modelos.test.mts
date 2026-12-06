/**
 * Modelos em todo produto do site (06/12/2026) — validarDivisaoDoItem e
 * validarModelosDoItem em src/features/site/lib/orcamento-site.ts.
 *
 *   node --experimental-strip-types --import ./scripts/testes/_alias-hook.mjs \
 *        scripts/testes/orcamento-site-modelos.test.mts
 *
 * Não chama banco.
 */
import assert from "node:assert/strict";
import { lerModelosDoItem, validarDivisaoDoItem, validarModelosDoItem } from "../../src/features/site/lib/orcamento-site.ts";

const AMARELO = "84d98643-31b3-4de4-975e-237ec6b75933";
const LARANJA = "3d5391e2-60cc-4dd2-b4c3-7e421d4266f1";
const UNICA = "f59cbe83-979c-499e-83f7-1abcc4c87246";
const VARIAS = { publicadas: [{ id: AMARELO, nome: "Amarelo Fluor" }, { id: LARANJA, nome: "Laranja Fluor" }], corPadrao: null };
const UMA = { publicadas: [{ id: UNICA, nome: "Bracelete" }], corPadrao: null };
const SEM = { publicadas: [], corPadrao: "Bracelete" };
const SEM_PADRAO = { publicadas: [], corPadrao: null };
const bracelete = { idProduto: 104, quantidade: 100, opcoes: [] };
const vipCamarote = [{ nome: "VIP", idCor: null, quantidade: 50 }, { nome: "Camarote", idCor: null, quantidade: 50 }];

// 1. id_cor opcional no formato
assert.deepEqual(lerModelosDoItem([{ nome: "VIP", quantidade: 50 }], 0), { ok: true, valor: [{ nome: "VIP", idCor: null, quantidade: 50 }] });
assert.equal(lerModelosDoItem([{ nome: "VIP", id_cor: "", quantidade: 50 }], 0).ok, false);

// 2. Produto sem escolha de cor publicada: a cor padrão do produto (como o lote novo da aba Pedido)
assert.deepEqual(validarModelosDoItem(bracelete, vipCamarote, SEM), {
  ok: true,
  valor: [
    { id: null, nome: "Bracelete", quantidade: 50, modelo: "VIP" },
    { id: null, nome: "Bracelete", quantidade: 50, modelo: "Camarote" }
  ]
});
// Sem cor padrão: o lote fica sem cor
const semCor = validarModelosDoItem(bracelete, vipCamarote, SEM_PADRAO);
assert.ok(semCor.ok && semCor.valor.every((l) => l.nome === null));
// id_cor num produto sem escolha de cor: recusado
assert.equal(validarModelosDoItem(bracelete, [{ nome: "VIP", idCor: AMARELO, quantidade: 100 }], SEM).ok, false);

// 3. Uma cor só: id_cor opcional, e grava a única
assert.deepEqual(validarModelosDoItem(bracelete, vipCamarote, UMA), {
  ok: true,
  valor: [
    { id: UNICA, nome: "Bracelete", quantidade: 50, modelo: "VIP" },
    { id: UNICA, nome: "Bracelete", quantidade: 50, modelo: "Camarote" }
  ]
});
assert.equal(validarModelosDoItem(bracelete, [{ nome: "VIP", idCor: UNICA, quantidade: 100 }], UMA).ok, true);
assert.equal(validarModelosDoItem(bracelete, [{ nome: "VIP", idCor: AMARELO, quantidade: 100 }], UMA).ok, false);

// 4. Mais de uma cor: id_cor obrigatório
const falta = validarModelosDoItem({ ...bracelete, idProduto: 101 }, vipCamarote, VARIAS);
assert.ok(!falta.ok && /mais de uma cor/.test(falta.erro));

// 5. Nome e soma, em qualquer produto
assert.equal(validarModelosDoItem(bracelete, [{ nome: "VIP", idCor: null, quantidade: 50 }, { nome: "vip", idCor: null, quantidade: 50 }], SEM).ok, false);
assert.equal(validarModelosDoItem(bracelete, [{ nome: "VIP", idCor: null, quantidade: 50 }, { nome: "Camarote", idCor: null, quantidade: 40 }], SEM).ok, false);
assert.equal(validarModelosDoItem(bracelete, [], SEM).ok, false);

// 6. Item sem modelos: UM lote com a quantidade toda (o lote leva o nome do produto)
assert.deepEqual(validarDivisaoDoItem(bracelete, null, null, SEM), { ok: true, valor: [{ id: null, nome: "Bracelete", quantidade: 100 }] });
assert.deepEqual(validarDivisaoDoItem(bracelete, null, null, UMA), { ok: true, valor: [{ id: UNICA, nome: "Bracelete", quantidade: 100 }] });
assert.deepEqual(validarDivisaoDoItem(bracelete, null, null, SEM_PADRAO), { ok: true, valor: [{ id: null, nome: null, quantidade: 100 }] });
// ... menos produto com mais de uma cor, que segue pedindo a divisão (422)
assert.equal(validarDivisaoDoItem({ ...bracelete, idProduto: 101 }, null, null, VARIAS).ok, false);

// 7. Prateleira: modelos recusados; sem nada, nenhum lote
const prateleira = { ...SEM, prateleira: true };
assert.equal(validarDivisaoDoItem({ ...bracelete, idProduto: 2004 }, null, vipCamarote, prateleira).ok, false);
assert.deepEqual(validarDivisaoDoItem({ ...bracelete, idProduto: 2004 }, null, null, prateleira), { ok: true, valor: [] });

console.log("OK orcamento-site-modelos");
