/**
 * Rotas /api/chamados: quem entra, o que é gravado e o que nunca sai.
 *
 * O `supabase-js` e o SDK da Anthropic são os de verdade; só a rede é falsa. Assim
 * o teste enxerga CADA requisição que o servidor faria.
 *
 * node --experimental-strip-types --import ./scripts/testes/_alias-hook.mjs scripts/testes/chamados-rotas.test.mts
 */
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { pathToFileURL } from "node:url";

const FALSO_NEXT = `data:text/javascript,${encodeURIComponent(
  "export class NextResponse extends Response { static json(c, i) { return Response.json(c, i); } }\nexport class NextRequest extends Request {}"
)}`;
registerHooks({
  resolve: (esp, ctx, proximo) => (esp === "next/server" ? { url: FALSO_NEXT, shortCircuit: true } : proximo(esp, ctx))
});

const CHAVE = "sk-ant-teste-nao-pode-vazar";
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://projeto.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon";
process.env.SUPABASE_SERVICE_ROLE_KEY = "chave-de-servico";
process.env.ANTHROPIC_API_KEY = "sk-ant-do-maestro";
delete process.env.CHAMADOS_IA_MODEL;

const importar = (rota: string) => import(pathToFileURL(`src/app/api/chamados/${rota}/route.ts`).href);
const { POST } = await importar("mensagens");
const { PATCH } = await importar("[id]");
const { GET } = await importar("anexos/[id]");

let falhas = 0;
async function teste(nome: string, fn: () => unknown) {
  preparar();
  try {
    await fn();
    console.log(`ok   ${nome}`);
  } catch (e) {
    falhas++;
    console.error(`FALHOU ${nome}\n`, e);
  }
}

// ── Log do servidor: guardado para conferir que a chave não aparece ─────────
const log: string[] = [];
console.error = (...a: unknown[]) => void (log.push(a.map(String).join(" ")), a[0]?.toString().startsWith("FALHOU") && console.log(...a));

// ── Rede falsa ──────────────────────────────────────────────────────────────
type Saida = { metodo: string; host: string; caminho: string; corpo: string; auth: string; chave: string };
let saidas: Saida[] = [];
let logado = true;
let papel: string | null = "GESTOR";
let erroNoAcesso = false;
let travou = true;
let recusaDoGatilho = false;
let donoDaConversa = "eu";
let mensagens: Record<string, unknown>[] = [];
let abertos: Record<string, unknown>[] = [];
let respostasDaIa: { status?: number; corpo: unknown }[] = [];
const NOVO = JSON.stringify({ modelo: "claude-antigo", sistema: "PROMPT ANTIGO", ferramentas: [], esquema: { type: "object", properties: { juntar_em: {} } } });
const BLOCO = JSON.stringify({ modelo: "claude-antigo", sistema: "PROMPT ANTIGO", ferramentas: [], esquema: { type: "object" } });
let congelado = NOVO;
// A conversa em que a IA já mostrou o resumo e a pessoa vai confirmar.
const RESUMIDA = [
  { origem: "PESSOA", papel_api: "user", texto: "a 26400-D saiu em dobro", conteudo: '[{"type":"text","text":"a 26400-D saiu em dobro"}]' },
  { origem: "IA", papel_api: "assistant", texto: "Está certo?", conteudo: '[{"type":"text","text":"Está certo?"}]' }
];

const uso = { input_tokens: 100, output_tokens: 50, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };
const daIa = (stop_reason: string, content: unknown[]) => ({ corpo: { id: "m", type: "message", role: "assistant", model: "x", stop_reason, content, usage: uso } });
const pronta = (relatos: unknown[] = []) => daIa("end_turn", [{ type: "text", text: JSON.stringify({ mensagem: "Entendi.", relatos }) }]);
const consulta = daIa("tool_use", [{ type: "tool_use", id: "t1", name: "consultar_cobranca", input: { numero_da_cobranca: "26400-D" } }]);
const RELATO = {
  juntar_em: 0, confirmacao: "sim", resumo: "Cobrança em dobro", tipo: "ERRO", urgencia: "ALTA", impacto: "x", cliente_esperando: "SIM", pedidos: ["26400"],
  cobrancas: ["26400-D"], notas: ["55"], cliente: "", autorizacao_sem_pedido: "", fez: "a", aconteceu: "b", esperava: "c", dados_lidos: [], suspeita: "", regra: "",
  orientado: "", outros: "", sem_resposta: "", prints: [{ numero: 1, mostra: "a lista" }]
};

function preparar() {
  saidas = [];
  log.length = 0;
  logado = true;
  papel = "GESTOR";
  erroNoAcesso = false;
  travou = true;
  donoDaConversa = "eu";
  mensagens = [];
  abertos = [];
  congelado = NOVO;
  respostasDaIa = [pronta()];
  process.env.ANTHROPIC_API_KEY_VIBE = CHAVE;
}

globalThis.fetch = (async (entrada: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(String(entrada instanceof Request ? entrada.url : entrada));
  const metodo = init?.method ?? "GET";
  const cab = new Headers(init?.headers);
  const corpo = typeof init?.body === "string" ? init.body : init?.body ? "<binario>" : "";
  const caminho = url.pathname;
  saidas.push({ metodo, host: url.host, caminho, corpo, auth: cab.get("authorization") ?? "", chave: cab.get("x-api-key") ?? "" });

  if (url.host === "api.anthropic.com") {
    const r = respostasDaIa.length > 1 ? respostasDaIa.shift()! : respostasDaIa[0];
    return Response.json(r.corpo, { status: r.status ?? 200 });
  }
  if (caminho === "/auth/v1/user") return logado ? Response.json({ id: "eu", aud: "authenticated" }) : Response.json({ msg: "x" }, { status: 401 });
  if (caminho === "/rest/v1/rpc/chamados_meu_acesso") {
    return erroNoAcesso ? Response.json({ code: "PGRST202", message: "não existe" }, { status: 404 }) : Response.json(papel);
  }
  if (caminho === "/rest/v1/rpc/chamados_travar_conversa") return Response.json(travou);
  if (caminho === "/rest/v1/rpc/chamados_fechar_turno") return Response.json((JSON.parse(corpo).p_chamados as unknown[]).map((_, i) => 900 + i));
  if (caminho.startsWith("/storage/v1/")) return metodo === "GET" ? new Response("abc") : Response.json({ Key: "k", Id: "i" });
  if (caminho === "/rest/v1/chamados_conversas") return Response.json(metodo === "POST" ? { id: 7 } : [{ id: 7, user_id: donoDaConversa, congelado }]);
  if (caminho === "/rest/v1/chamados_mensagens") return Response.json(metodo === "POST" ? { id: 70 } : mensagens);
  if (caminho === "/rest/v1/chamados_anexos") {
    if (url.searchParams.get("select") === "id") return Response.json([]);
    return Response.json(metodo === "GET" ? [{ caminho: "conversa/7/a.png", tipo_mime: "image/png" }] : []);
  }
  if (caminho === "/rest/v1/chamados" && recusaDoGatilho) return Response.json({ code: "P0001", message: "Este chamado já tem tarefa e não volta para Novo." }, { status: 400 });
  if (caminho === "/rest/v1/chamados" && metodo === "GET") return Response.json(abertos);
  if (caminho === "/rest/v1/chamados") return Response.json([{ id: 1, status: "RESOLVIDO", status_em: "x" }]);
  if (caminho === "/rest/v1/pagamentos_v2") return Response.json([{ id_pagamento: "26400-D", id_int: 26400, valor: 10 }]);
  return Response.json([]);
}) as typeof fetch;

const pedido = (corpo: unknown, metodo = "POST", auth = "Bearer token") =>
  new Request("https://vibe/api", { method: metodo, headers: auth ? { authorization: auth } : {}, body: metodo === "GET" ? undefined : JSON.stringify(corpo) });
const enviar = async (corpo: unknown, auth?: string) => {
  const r: Response = await POST(pedido(corpo, "POST", auth));
  return { status: r.status, corpo: (await r.json()) as Record<string, unknown> };
};
const params = (id: string) => ({ params: Promise.resolve({ id }) });
const mudar = (id: string, corpo: unknown) => PATCH(pedido(corpo, "PATCH"), params(id)) as Promise<Response>;
const gravacoes = () => saidas.filter((s) => s.host !== "api.anthropic.com" && !["GET", "HEAD"].includes(s.metodo) && !s.caminho.endsWith("/rpc/chamados_meu_acesso"));
const chamadasIa = () => saidas.filter((s) => s.host === "api.anthropic.com");
const fechamento = () => JSON.parse(saidas.findLast((s) => s.caminho.endsWith("chamados_fechar_turno"))!.corpo);
const PNG = { mime: "image/png", base64: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2]).toString("base64") };

// ── Quem entra ──────────────────────────────────────────────────────────────
await teste("sem login ou sessão vencida: 401 nas três rotas", async () => {
  assert.equal((await enviar({ texto: "oi" }, "")).status, 401);
  logado = false;
  assert.equal((await enviar({ texto: "oi" })).status, 401);
  assert.equal((await mudar("1", { status: "NOVO" })).status, 401);
  assert.equal((await GET(pedido(null, "GET"), params("x"))).status, 401);
  assert.equal(gravacoes().length + chamadasIa().length, 0);
});
await teste("quem o banco não libera (vendedor, Administrador, Super Admin fora da lista): 403 e nada acontece", async () => {
  papel = null;
  assert.equal((await enviar({ texto: "oi" })).status, 403);
  assert.equal((await mudar("1", { status: "NOVO" })).status, 403);
  assert.equal((await GET(pedido(null, "GET"), params("x"))).status, 403);
  assert.equal(gravacoes().length + chamadasIa().length, 0);
});
await teste("erro ao perguntar o acesso (migration não aplicada) fecha a porta", async () => {
  erroNoAcesso = true;
  assert.equal((await enviar({ texto: "oi" })).status, 403);
});
await teste("USUARIO conversa, mas não muda status", async () => {
  papel = "USUARIO";
  assert.equal((await enviar({ texto: "oi" })).status, 200);
  assert.equal((await mudar("1", { status: "RESOLVIDO" })).status, 403);
  assert.ok(!saidas.some((s) => s.metodo === "PATCH"));
});
await teste("gestor muda o status; valor fora da lista é recusado", async () => {
  assert.equal((await mudar("1", { status: "APAGADO" })).status, 400);
  assert.equal((await mudar("1", { status: "RESOLVIDO" })).status, 200);
  assert.deepEqual(saidas.filter((s) => s.metodo === "PATCH").map((s) => [s.caminho, s.corpo]), [["/rest/v1/chamados", '{"status":"RESOLVIDO"}']]);
});
await teste("recusa do gatilho da tarefa chega à tela com a frase do banco", async () => {
  recusaDoGatilho = true;
  const r = await mudar("1", { status: "NOVO" });
  recusaDoGatilho = false;
  assert.equal(r.status, 409);
  assert.match(JSON.stringify(await r.json()), /não volta para Novo/);
});
await teste("conversa de outra pessoa: 404, nem o gestor escreve nela", async () => {
  donoDaConversa = "outro";
  assert.equal((await enviar({ conversaId: 7, texto: "oi" })).status, 404);
  assert.equal(gravacoes().length + chamadasIa().length, 0);
});

// ── Antes de gastar ─────────────────────────────────────────────────────────
await teste("sem ANTHROPIC_API_KEY_VIBE: 503, nada gravado, e a chave do Maestro não é usada", async () => {
  delete process.env.ANTHROPIC_API_KEY_VIBE;
  const r = await enviar({ texto: "oi" });
  assert.deepEqual([r.status, r.corpo.code], [503, "SEM_CHAVE"]);
  assert.equal(gravacoes().length + chamadasIa().length, 0);
});
await teste("entrada torta: 400 sem gravar", async () => {
  const ruins = [{}, { texto: "  " }, { texto: "x".repeat(8001) }, { conversaId: "1;2", texto: "oi" }, { repetir: true }, { texto: "oi", imagens: [{ mime: "image/png", base64: "AAAA" }] }, { texto: "oi", imagens: [PNG, PNG, PNG, PNG] }];
  for (const c of ruins) assert.equal((await enviar(c)).status, 400, JSON.stringify(c).slice(0, 80));
  assert.equal(gravacoes().length, 0);
});
await teste("conversa ocupada: 409 e a IA não é chamada", async () => {
  travou = false;
  assert.equal((await enviar({ conversaId: 7, texto: "oi" })).status, 409);
  assert.equal(chamadasIa().length, 0);
});

// ── O turno ─────────────────────────────────────────────────────────────────
await teste("turno completo: consulta, relato, custo, e só grava em chamados_*", async () => {
  mensagens = RESUMIDA;
  congelado = NOVO.replace("claude-antigo", "claude-opus-5-6"); // modelo com preço
  respostasDaIa = [consulta, pronta([RELATO])];
  const r = await enviar({ conversaId: 7, texto: "sim, está certo", imagens: [PNG] });
  assert.deepEqual([r.status, r.corpo.conversaId, r.corpo.chamados], [200, 7, [900]]);

  for (const g of gravacoes()) assert.match(g.caminho, /^\/rest\/v1\/(rpc\/)?chamados_\w+$|^\/storage\/v1\/object\/chamados-anexos\/conversa\/7\//, g.caminho);
  for (const s of saidas) {
    const servico = s.auth.includes("chave-de-servico");
    assert.equal(servico, s.caminho.startsWith("/storage/"), `service role em ${s.caminho}`);
  }

  const f = fechamento();
  assert.deepEqual(f.p_mensagens.map((m: { origem: string }) => m.origem), ["FERRAMENTA", "FERRAMENTA", "IA"]);
  assert.deepEqual(f.p_uso, { entrada: 200, saida: 100, cache_lidos: 0, cache_gravados: 0, custo_usd: 0.0028 });
  assert.deepEqual(f.p_chamados[0].nao_conferidos, ["nota 55"]);
  assert.match(f.p_chamados[0].texto_pronto, /^Quem pediu: [\s\S]*> a 26400-D saiu em dobro\n>\n> sim, está certo\nPrints: 1\n1\. a lista$/);
  assert.deepEqual([f.p_chamados[0].tipo, f.p_chamados[0].juntar_em, f.p_chamados[0].sessao], ["ERRO", null, undefined]);
  const anexo = JSON.parse(saidas.find((s) => s.metodo === "POST" && s.caminho === "/rest/v1/chamados_anexos")!.corpo)[0];
  assert.deepEqual(f.p_chamados[0].relato.prints, [{ id: anexo.id, mostra: "a lista" }]);

  const [a] = chamadasIa().map((s) => JSON.parse(s.corpo));
  assert.equal(a.messages.at(-1).content[0].source.media_type, "image/png");
});
await teste("sem confirmação da pessoa nada é gravado: nem na primeira mensagem, nem se ela não disse sim", async () => {
  respostasDaIa = [consulta, pronta([RELATO])];
  const r = await enviar({ texto: "sim, a 26400-D saiu em dobro" });
  assert.deepEqual([r.status, r.corpo.chamados], [200, []]);
  assert.match(String(r.corpo.mensagem), /confira se entendi: Cobrança em dobro/);
  mensagens = RESUMIDA;
  respostasDaIa = [consulta, pronta([RELATO])];
  assert.deepEqual((await enviar({ conversaId: 7, texto: "não, é a 26400-C" })).corpo.chamados, []);
  assert.equal(fechamento().p_chamados.length, 0);
});
await teste("relato sem pedido não é gravado; com a ordem da pessoa, é", async () => {
  const sem = { ...RELATO, pedidos: [], cobrancas: [], autorizacao_sem_pedido: "registra assim mesmo", confirmacao: "registra assim mesmo" };
  mensagens = RESUMIDA;
  respostasDaIa = [pronta([sem])];
  const r = await enviar({ conversaId: 7, texto: "não sei o pedido" });
  assert.deepEqual([r.status, r.corpo.chamados, chamadasIa().length], [200, [], 2]);
  assert.match(String(r.corpo.mensagem), /Ainda não registrei/);
  assert.deepEqual(fechamento().p_mensagens.map((m: { origem: string; papel_api: string }) => `${m.origem}:${m.papel_api}`), [
    "FERRAMENTA:assistant", "FERRAMENTA:user", "FERRAMENTA:assistant", "FERRAMENTA:user", "IA:assistant"
  ]);

  saidas = [];
  assert.deepEqual((await enviar({ conversaId: 7, texto: "não sei, registra assim mesmo" })).corpo.chamados, [900]);
  assert.match(fechamento().p_chamados[0].texto_pronto, /Registrado assim mesmo por ordem de/);
});
await teste("juntar: relato aberto do mesmo caso recebe o que é novo; número que não está aberto é recusado", async () => {
  mensagens = RESUMIDA;
  const guardado = { impacto: "i", cliente: "", fez: "f", aconteceu: "b", esperava: "c", regra: "", orientado: "", outros: "ponto antigo", suspeita: "", sem_resposta: "", quem: ["Edina"], leituras: [], originais: [{ conversa: 3, quem: "Edina", textos: ["antes"] }], prints: [], sem_pedido: "" };
  abertos = [{ id: 12, pedidos: ["26400"], cobrancas: [], notas: [], nao_conferidos: [], relato: guardado, atualizado_em: "2026-12-22T10:00:00Z" }];
  respostasDaIa = [consulta, pronta([{ ...RELATO, juntar_em: 12 }])];
  assert.equal((await enviar({ conversaId: 7, texto: "sim" })).status, 200);
  const [c] = fechamento().p_chamados;
  assert.deepEqual([c.juntar_em, c.base, c.relato.outros], [12, "2026-12-22T10:00:00Z", "ponto antigo"]);
  assert.match(c.texto_pronto, /Edina, conversa 3:\n> antes/);
  respostasDaIa = [consulta, pronta([{ ...RELATO, juntar_em: 5 }])];
  assert.deepEqual((await enviar({ conversaId: 7, texto: "sim" })).corpo.chamados, []);
});
await teste("conversa do formato antigo fica só para consulta: nada é gravado e a IA não é chamada", async () => {
  congelado = BLOCO;
  for (const corpo of [{ conversaId: 7, texto: "oi" }, { conversaId: 7, repetir: true }]) {
    const r = await enviar(corpo);
    assert.deepEqual([r.status, r.corpo.code], [409, "FORMATO_ANTIGO"]);
  }
  assert.equal(gravacoes().length + chamadasIa().length, 0);
});
await teste("a chave do Vibe vai só para a Anthropic, e não aparece em log nem na resposta", async () => {
  respostasDaIa = [{ status: 401, corpo: { type: "error", error: { type: "authentication_error", message: `invalid ${CHAVE}` } } }];
  const r = await enviar({ texto: "oi" });
  assert.equal(r.corpo.code, "CHAVE");
  assert.ok(chamadasIa().every((s) => s.auth === `Bearer ${CHAVE}` && !s.chave)); // o SDK 1.x manda a chave como Bearer
  assert.ok(saidas.filter((s) => s.host !== "api.anthropic.com").every((s) => !JSON.stringify(s).includes(CHAVE)));
  assert.ok(log.length > 0);
  assert.ok(![...log, JSON.stringify(r.corpo)].some((t) => t.includes("sk-ant")));
});
await teste("CHAMADOS_IA_MODEL troca o modelo só de conversa nova", async () => {
  process.env.CHAMADOS_IA_MODEL = "claude-sonnet-5-6";
  await enviar({ texto: "oi" });
  assert.equal(JSON.parse(chamadasIa()[0].corpo).model, "claude-sonnet-5-6");
  saidas = [];
  await enviar({ conversaId: 7, texto: "oi" });
  delete process.env.CHAMADOS_IA_MODEL;
  const c = JSON.parse(chamadasIa()[0].corpo);
  assert.deepEqual([c.model, c.system], ["claude-antigo", "PROMPT ANTIGO"]);
});
await teste("falha no meio: guarda o que leu e os tokens, solta a trava e oferece repetir", async () => {
  respostasDaIa = [consulta, { status: 400, corpo: { type: "error", error: { type: "invalid_request_error", message: "x" } } }];
  const r = await enviar({ texto: "oi" });
  assert.equal(r.status, 502);
  assert.equal(r.corpo.conversaId, 7);
  const f = fechamento();
  assert.deepEqual([f.p_mensagens.length, f.p_chamados.length, f.p_uso.entrada], [2, 0, 100]);
});
await teste("repetir continua do histórico, sem gravar outra mensagem da pessoa", async () => {
  mensagens = [{ origem: "PESSOA", papel_api: "user", texto: "oi", conteudo: '[{"type":"text","text":"oi"}]' }];
  const r = await enviar({ conversaId: 7, repetir: true });
  assert.equal(r.status, 200);
  assert.ok(!saidas.some((s) => s.metodo === "POST" && s.caminho === "/rest/v1/chamados_mensagens"));
  mensagens = [...mensagens, { origem: "IA", papel_api: "assistant", texto: "ok", conteudo: '[{"type":"text","text":"ok"}]' }];
  assert.equal((await enviar({ conversaId: 7, repetir: true })).status, 400);
});
await teste("print: vem com tipo certo, sem cache, e o id é conferido", async () => {
  assert.equal((await GET(pedido(null, "GET"), params("../../x"))).status, 400);
  const r: Response = await GET(pedido(null, "GET"), params("0f8fad5b-d9cb-469f-a165-70867728950e"));
  assert.deepEqual([r.status, r.headers.get("content-type"), r.headers.get("cache-control")], [200, "image/png", "private, no-store"]);
});

console.log(falhas ? `\n${falhas} FALHA(S)` : "\nTudo passou");
process.exitCode = falhas ? 1 : 0;
