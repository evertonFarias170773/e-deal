/**
 * LIBERADO vale o mesmo que o legado APROVADO no Boletim de Entrada, na criação da OS
 * e na lista da tela Nova cobrança (decisão do Everton, 22/12/2026).
 *
 *   node --experimental-strip-types --import ./scripts/testes/_alias-hook.mjs \
 *        scripts/testes/liberado-boletim-nova-cobranca.test.mts
 *
 * DUBLÊ: `fetch` falso que responde como o PostgREST, filtrando pelo status que a
 * consulta pediu. Nenhuma chamada sai daqui e nada é gravado.
 */
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://exemplo.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon";

let statusDoPedido = "";
let statusPedidosPelaLista: string[] = [];
let escritas: { tabela: string; corpo: string }[] = [];

globalThis.fetch = (async (entrada: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(typeof entrada === "string" ? entrada : entrada instanceof URL ? entrada.href : entrada.url);
  const tabela = url.pathname.split("/").pop() ?? "";
  const metodo = (init?.method ?? "GET").toUpperCase();
  if (metodo !== "GET") {
    escritas.push({ tabela, corpo: String(init?.body ?? "") });
    // A gravação é recusada de propósito: o teste só quer saber se passou da trava.
    return new Response(JSON.stringify({ message: "gravação simulada" }), { status: 400, headers: { "content-type": "application/json" } });
  }
  let linhas: unknown[] = [];
  if (tabela === "propostas") {
    const filtro = url.searchParams.get("status_interno");
    const pedidos = filtro?.replace(/^in\.\(|\)$/g, "").split(",").map((s) => s.replace(/"/g, ""));
    if (pedidos) statusPedidosPelaLista = pedidos;
    linhas = !pedidos || pedidos.includes(statusDoPedido)
      ? [{ id: "1", id_int: 1, cliente: "Teste", id_vendedor: "v", vendedor: "V", status_interno: statusDoPedido, encerrado_teste_em: null, produtos_proposta: [{ id: 1 }] }]
      : [];
  } else if (tabela === "produtos_proposta") {
    linhas = [{ id: 1, id_produto: 1, status_item: null }];
  }
  return new Response(JSON.stringify(linhas), { status: 200, headers: { "content-type": "application/json" } });
}) as typeof fetch;

const boletim = await import("../../src/features/pedidos/services/boletim-propostas.service.ts");
const { getEligiblePropostas } = await import("../../src/features/orcamentos/services/orcamentos.service.ts");

let falhas = 0;
function ok(nome: string, passou: boolean, detalhe?: unknown) {
  console.log(`${passou ? "ok    " : "FALHOU"}  ${nome}${passou ? "" : `  ${JSON.stringify(detalhe)}`}`);
  if (!passou) falhas++;
}

const RECUSA = "Proposta ainda não aprovada";
const calado = console.error;
console.error = () => {};

for (const [status, entra] of [
  ["LIBERADO", true], ["LIBERADO / EM ARTE", true], ["APROVADO", true], ["REVISAO PRODUCAO", true],
  ["AGUARDANDO", false], ["NOVO", false], ["CANCELADO", false]
] as [string, boolean][]) {
  statusDoPedido = status;
  escritas = [];
  const lista = await boletim.listarPropostasLiberadasParaBoletim();
  const busca = await boletim.buscarPropostasLiberadasParaBoletim("1");
  const abre = await boletim.obterPropostaLiberadaParaBoletim(1);
  ok(`${status}: ${entra ? "aparece" : "não aparece"} na lista e na busca do Boletim`, (lista.length === 1) === entra && (busca.length === 1) === entra, { lista, busca });
  ok(`${status}: Boletim ${entra ? "abre" : "recusa"}`, entra ? abre.success : abre.error === RECUSA, abre);

  const os = await boletim.criarPedidoParaBoletim({ id_int: 1, descricao: "x", obs: null });
  ok(`${status}: criação da OS ${entra ? "passa da trava" : "recusada sem gravar"}`,
    entra ? os.error !== RECUSA && escritas.some((e) => e.tabela === "propostas_os") : os.error === RECUSA && escritas.length === 0, { os, escritas });
  ok(`${status}: abrir a OS não grava status nem liberação no pedido`,
    !escritas.some((e) => e.tabela === "propostas" || /status_interno|is_prd_aprovado|libera_nf/.test(e.corpo)), escritas);
}

// Salvar o Boletim só avança quem JÁ foi liberado para a produção.
statusDoPedido = "LIBERADO";
escritas = [];
const avanco = await boletim.avancarStatusParaEmProducao(1);
ok("LIBERADO: salvar o Boletim não põe em produção", escritas.length === 0 && avanco.success, { avanco, escritas });

statusDoPedido = "NENHUM";
await getEligiblePropostas();
ok("Nova cobrança: a lista pede APROVADO, LIBERADO e AGUARDANDO",
  [...statusPedidosPelaLista].sort().join() === "AGUARDANDO,APROVADO,LIBERADO", statusPedidosPelaLista);

console.error = calado;
console.log(falhas ? `${falhas} FALHA(S)` : "TUDO OK");
process.exit(falhas ? 1 : 0);
