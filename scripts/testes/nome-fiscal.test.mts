/**
 * Nome na nota fiscal, por produto (30/11/2026, pedido da Edina).
 *
 *   node --experimental-strip-types --no-warnings --import ./scripts/testes/_alias-hook.mjs \
 *        scripts/testes/nome-fiscal.test.mts
 *
 * SEM banco. A regra nas duas notas, e o desenho: a cópia é do gatilho, o Salvar
 * da proposta não grava a coluna.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { nomeDoItemNaNota } from "@/features/fiscal/lib/nome-fiscal";
import { descricaoDosItens } from "@/features/nfse/lib/regras-emissao";

let ok = 0;
function caso(nome: string, fn: () => void) {
  fn();
  ok += 1;
  console.log(`ok - ${nome}`);
}

caso("A. NF-e: o nome fiscal sai como foi digitado; vazio, o nome de hoje", () => {
  assert.equal(nomeDoItemNaNota("IMPRESSOS  Diversos", "Ingresso MOBI"), "IMPRESSOS  Diversos");
  for (const vazio of [null, undefined, "", "   "]) assert.equal(nomeDoItemNaNota(vazio, "Ingresso MOBI"), "Ingresso MOBI");
});

const item = { nome: "Horas - Valor Unit R$ 190,00", quantidade: 2, valorUnitario: 100, subtotal: 200 };

caso("B. NFS-e: só o nome do item muda; sem nome fiscal, a linha é a de antes", () => {
  const deHoje = "Pedido 1\n2 x Horas - R$ 100,00 un. - Subtotal R$ 200,00";
  assert.equal(descricaoDosItens(1, [item]), deHoje);
  assert.equal(descricaoDosItens(1, [{ ...item, nomeFiscal: null }]), deHoje);
  assert.equal(descricaoDosItens(1, [{ ...item, nomeFiscal: "  " }]), deHoje);
  assert.equal(
    descricaoDosItens(1, [{ ...item, nomeFiscal: "IMPRESSOS - Valor Unit R$ 1,00" }]),
    "Pedido 1\n2 x IMPRESSOS - Valor Unit R$ 1,00 - R$ 100,00 un. - Subtotal R$ 200,00"
  );
});

caso("C. NFS-e com desconto: mesma conta, com o nome fiscal", () => {
  const desconto = { fator: 0.9, percentualTabelaEspecial: 10, temOutroDesconto: false };
  const semNome = descricaoDosItens(1, [item], desconto);
  assert.equal(descricaoDosItens(1, [{ ...item, nomeFiscal: "IMPRESSOS" }], desconto), semNome.replace("2 x Horas", "2 x IMPRESSOS"));
});

caso("D. quem copia é o gatilho; o Salvar da proposta não grava a coluna", () => {
  const svc = readFileSync("src/features/orcamentos/services/orcamentos.service.ts", "utf8");
  const ini = svc.indexOf("export function montarDadosItemProposta");
  assert.doesNotMatch(svc.slice(ini, svc.indexOf("\n}", ini)), /nome_fiscal|nomeFiscal/);
  const sql = readFileSync("supabase/migrations/20261130e_nome_fiscal_produto.sql", "utf8");
  assert.match(sql, /BEFORE INSERT OR UPDATE OF id_produto ON public\.produtos_proposta/);
  assert.doesNotMatch(sql, /^\s*UPDATE\s+public\./im);
  assert.match(readFileSync("src/features/nfe/services/nfe.service.ts", "utf8"), /descricao: nomeDoItemNaNota\(item\.nomeFiscal, item\.nome\)/);
  assert.match(readFileSync("src/features/nfse/services/nfse-pedido.server.ts", "utf8"), /"id, nome_produto, nome_fiscal, qtd/);
});

console.log(`\n${ok} casos passaram.`);
