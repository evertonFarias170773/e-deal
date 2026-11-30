/**
 * Testes do custo do produto fora de `produtos` (30/11/2026). Sem banco.
 *
 *   node --experimental-strip-types --import ./scripts/testes/_alias-hook.mjs scripts/testes/produtos-custo.test.mts
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { gravarCustoDoProduto, lerCustoDoProduto } from "../../src/features/produtos/services/produtos-custo.service.ts";
import {
  getProdutoByIdProduto,
  PRODUTOS_INSERT_FIELD_WHITELIST,
  PRODUTOS_SELECT,
  PRODUTOS_UPDATE_FIELD_WHITELIST
} from "../../src/features/produtos/services/produtos.service.ts";

let falhas = 0;
function checar(nome: string, real: unknown, esperado: unknown) {
  if (JSON.stringify(real) === JSON.stringify(esperado)) return console.log(`ok      ${nome}`);
  falhas += 1;
  console.log(`FALHOU  ${nome}\n  esperado: ${JSON.stringify(esperado)}\n  real:     ${JSON.stringify(real)}`);
}

type Resposta = { data: unknown; error: { message: string } | null };
/** Cliente falso: devolve a resposta de cada tabela e anota o que foi pedido. */
function clienteFalso(respostas: Record<string, Resposta>) {
  const pedidos: { tabela: string; upsert?: unknown }[] = [];
  const client = {
    from(tabela: string) {
      const pedido: { tabela: string; upsert?: unknown } = { tabela };
      pedidos.push(pedido);
      const consulta: Record<string, unknown> = {};
      for (const metodo of ["select", "eq", "limit", "order", "returns"]) consulta[metodo] = () => consulta;
      consulta.upsert = (valor: unknown) => { pedido.upsert = valor; return consulta; };
      consulta.then = (ok: (r: Resposta) => unknown) => Promise.resolve(respostas[tabela] ?? { data: [], error: null }).then(ok);
      return consulta;
    }
  };
  return { client: client as unknown as SupabaseClient, pedidos };
}

const linhaProduto = { data: [{ id: 1, id_produto: 900, nomeReal: "Produto de teste" }], error: null };
const erro = { data: null, error: { message: "sem permissão" } };

checar("produtos nao pede o custo", PRODUTOS_SELECT.includes("valor_custo"), false);
checar("payload de produtos nao leva o custo", [...PRODUTOS_INSERT_FIELD_WHITELIST, ...PRODUTOS_UPDATE_FIELD_WHITELIST].some((c) => String(c) === "valor_custo"), false);

checar("le o custo", await lerCustoDoProduto(clienteFalso({ produtos_custo: { data: [{ valor_custo: "0.15" }], error: null } }).client, 900), { ok: true, valor: 0.15 });
checar("custo zero e zero", await lerCustoDoProduto(clienteFalso({ produtos_custo: { data: [{ valor_custo: 0 }], error: null } }).client, 900), { ok: true, valor: 0 });
checar("custo nulo", await lerCustoDoProduto(clienteFalso({ produtos_custo: { data: [{ valor_custo: null }], error: null } }).client, 900), { ok: true, valor: null });
checar("sem linha", await lerCustoDoProduto(clienteFalso({}).client, 900), { ok: true, valor: null });
checar("erro nao vira zero", await lerCustoDoProduto(clienteFalso({ produtos_custo: erro }).client, 900), { ok: false, message: "sem permissão" });

const grava = clienteFalso({ produtos_custo: { data: [{ id_produto: 900 }], error: null } });
checar("grava o custo", await gravarCustoDoProduto(grava.client, 900, 1.5), { success: true });
checar("grava so em produtos_custo", grava.pedidos, [{ tabela: "produtos_custo", upsert: { id_produto: 900, valor_custo: 1.5 } }]);
checar("gravacao sem confirmacao falha", (await gravarCustoDoProduto(clienteFalso({}).client, 900, 1)).success, false);
checar("gravacao recusada falha", await gravarCustoDoProduto(clienteFalso({ produtos_custo: erro }).client, 900, 1), { success: false, message: "sem permissão" });

// Servidor: todas as leituras pelo cliente da sessao, sem buscar o custo.
const sessao = clienteFalso({ produtos: linhaProduto });
const doOrcamento = await getProdutoByIdProduto(900, { client: sessao.client });
checar("sessao: leituras pelo cliente recebido", sessao.pedidos.map((p) => p.tabela).sort(), ["fotosProdutos", "produto_variacoes", "produtos"]);
checar("orcamento nao carrega o custo", doOrcamento?.valor_custo, null);

const ficha = await getProdutoByIdProduto(900, { client: clienteFalso({ produtos: linhaProduto, produtos_custo: { data: [{ valor_custo: 0.09 }], error: null } }).client, comCusto: true });
checar("ficha carrega o custo", ficha?.valor_custo, 0.09);
checar("custo ilegivel nao abre o formulario", await getProdutoByIdProduto(900, { client: clienteFalso({ produtos: linhaProduto, produtos_custo: erro }).client, comCusto: true }), null);

if (falhas) { console.log(`\n${falhas} falha(s)`); process.exit(1); }
console.log("\ntodos ok");
