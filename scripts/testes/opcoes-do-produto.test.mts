/**
 * Opcoes do grupo neste produto: "Ativa neste produto" e "Trazer selecionado" (04/12/2026).
 * Rodar: npx tsx scripts/testes/opcoes-do-produto.test.mts
 */
import { ajustarAoMultiplo, alternarAtivaNoProduto, alternarTrazerSelecionado } from "../../src/features/produtos/lib/opcoes-do-produto.ts";
import { escolhasTrazidasSelecionadas } from "../../src/features/orcamentos/orcamento-utils.ts";
import type { ProdutoVariacaoDetalhada } from "../../src/features/produtos/types.ts";

let falhas = 0;
const checar = (nome: string, obtido: unknown, esperado: unknown) => {
  const ok = JSON.stringify(obtido) === JSON.stringify(esperado);
  if (!ok) falhas++;
  console.log(`${ok ? "ok    " : "FALHOU"}  ${nome}${ok ? "" : `\n        obtido:   ${JSON.stringify(obtido)}\n        esperado: ${JSON.stringify(esperado)}`}`);
};

const tipo = (id: string) => ({ id, id_variacao: 11, variacao: "op" + id, v_extra: 1, peso: 1, ref: "", is_ativo: true });
const grupo = (multiplo: boolean, extra: Partial<ProdutoVariacaoDetalhada> = {}): ProdutoVariacaoDetalhada => ({
  id: "pv_1", id_produto: 3001, id_variacao: 11, is_obrigatorio: true, is_multiplo: multiplo,
  variacao: { id_variacao: 11, nome: "Acabamento", descricao: "", is_ativo: true },
  tipos: [tipo("34"), tipo("35"), tipo("36")], opcoesDesligadas: [], opcoesPadrao: [], ...extra
});

checar("unica: marca uma", alternarTrazerSelecionado(grupo(false), "35", true).opcoesPadrao, ["35"]);
checar("unica: marcar outra troca", alternarTrazerSelecionado(grupo(false, { opcoesPadrao: ["35"] }), "36", true).opcoesPadrao, ["36"]);
checar("multipla: soma", alternarTrazerSelecionado(grupo(true, { opcoesPadrao: ["35"] }), "36", true).opcoesPadrao, ["35", "36"]);
checar("desmarcar tira", alternarTrazerSelecionado(grupo(true, { opcoesPadrao: ["35", "36"] }), "35", false).opcoesPadrao, ["36"]);
checar("desligada nao pode vir selecionada", alternarTrazerSelecionado(grupo(false, { opcoesDesligadas: ["35"] }), "35", true).opcoesPadrao, []);
const desligou = alternarAtivaNoProduto(grupo(true, { opcoesPadrao: ["35", "36"] }), "35", false);
checar("desligar tira a marca", [desligou.opcoesDesligadas, desligou.opcoesPadrao], [["35"], ["36"]]);
checar("religar nao volta a marca", alternarAtivaNoProduto(desligou, "35", true).opcoesPadrao, ["36"]);
checar("multipla -> unica fica a primeira", ajustarAoMultiplo(grupo(false, { opcoesPadrao: ["36", "34"] })).opcoesPadrao, ["34"]);
checar("multipla continua com todas", ajustarAoMultiplo(grupo(true, { opcoesPadrao: ["36", "34"] })).opcoesPadrao, ["36", "34"]);

const produto = { id_produto: 3001, variacoes: [grupo(false, { opcoesPadrao: ["35"] }), { ...grupo(true, { opcoesPadrao: ["34", "36"] }), id_variacao: 10 }] };
checar(
  "item novo vem com as marcadas",
  escolhasTrazidasSelecionadas(produto).map((e) => `${e.id_variacao}:${e.tipo.id}`),
  ["11:35", "10:34", "10:36"]
);
checar("opcao fora do que o produto oferece nao vem", escolhasTrazidasSelecionadas({ id_produto: 1, variacoes: [grupo(false, { opcoesPadrao: ["99"] })] }), []);
checar("sem marca, nada vem", escolhasTrazidasSelecionadas({ id_produto: 1, variacoes: [grupo(false)] }), []);

if (falhas) { console.log(`\n${falhas} falha(s)`); process.exit(1); }
console.log("\ntodos ok");
