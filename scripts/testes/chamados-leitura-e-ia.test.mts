/**
 * "Reportar problema": trava de leitura, lista fechada de consultas, formato da
 * resposta, texto pronto, custo e o laço da IA (com modelo falso, sem rede).
 *
 * node --experimental-strip-types --import ./scripts/testes/_alias-hook.mjs scripts/testes/chamados-leitura-e-ia.test.mts
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import type Anthropic from "@anthropic-ai/sdk";
import { criarClienteDeLeitura, TABELAS_DE_LEITURA } from "../../src/features/chamados/lib/cliente-leitura.server.ts";
import { CONSULTAS, executarConsulta, ferramentasDaApi } from "../../src/features/chamados/lib/consultas.server.ts";
import { custoEmDolar } from "../../src/features/chamados/lib/custo.ts";
import { conteudoDaPessoa, montarHistorico, numerosConferidos } from "../../src/features/chamados/lib/historico.server.ts";
import { ErroDaIa, rodarTurno, type ClienteDaIa, type Congelado } from "../../src/features/chamados/lib/ia.server.ts";
import { montarPrompt } from "../../src/features/chamados/lib/prompt.ts";
import { autorizacaoVale, conferirPedidos } from "../../src/features/chamados/lib/pedido-identificado.ts";
import { ESQUEMA_DA_RESPOSTA, exigePedido, interpretarResposta } from "../../src/features/chamados/lib/resposta.ts";
import { montarTextoPronto, numerosNaoConferidos } from "../../src/features/chamados/lib/texto-pronto.ts";

let falhas = 0;
async function teste(nome: string, fn: () => unknown) {
  try {
    await fn();
    console.log(`ok   ${nome}`);
  } catch (e) {
    falhas++;
    console.error(`FALHOU ${nome}\n`, e);
  }
}

// ── Rede falsa: anota o que chegaria ao Supabase ────────────────────────────
const saidas: { metodo: string; url: string }[] = [];
let linhasDaTabela: Record<string, unknown[]> = {};
globalThis.fetch = (async (entrada: RequestInfo | URL, init?: RequestInit) => {
  const url = String(entrada instanceof Request ? entrada.url : entrada);
  saidas.push({ metodo: init?.method ?? "GET", url });
  const tabela = new URL(url).pathname.split("/").pop() ?? "";
  return new Response(JSON.stringify(linhasDaTabela[tabela] ?? []), { status: 200, headers: { "Content-Type": "application/json" } });
}) as typeof fetch;

const leitura = criarClienteDeLeitura("https://projeto.supabase.co", "anon", "token");
const acesso = {
  encontrado: true, nome: "Teste", nomeComercial: null, perfilNome: "Super", permissoes: new Set<string>(), superAdmin: true, admin: true, ehVendedor: false
};
const ctx = { leitura, acesso };

/** A chamada tem de falhar E nada pode ter saído do servidor. */
async function bloqueada(chamar: () => PromiseLike<{ error: unknown }>) {
  saidas.length = 0;
  const erro = await Promise.resolve(chamar()).then((r) => r.error, (e: unknown) => e);
  assert.ok(erro, "deveria ter sido recusada");
  assert.equal(saidas.length, 0, "a requisição saiu do servidor");
}

await teste("trava: leitura de tabela da lista passa", async () => {
  saidas.length = 0;
  const { error } = await leitura.from("propostas").select("id_int").eq("id_int", 1);
  assert.equal(error, null);
  assert.deepEqual(saidas.map((s) => s.metodo), ["GET"]);
});
for (const tabela of ["propostas", "pagamentos_v2", "boletos", "notas_fiscais", "clientes"]) {
  await teste(`trava: insert, update, upsert e delete em ${tabela} não saem`, async () => {
    await bloqueada(() => leitura.from(tabela).insert({ a: 1 }));
    await bloqueada(() => leitura.from(tabela).update({ a: 1 }).eq("id", 1));
    await bloqueada(() => leitura.from(tabela).upsert({ a: 1 }));
    await bloqueada(() => leitura.from(tabela).delete().eq("id", 1));
  });
}
await teste("trava: função do banco não sai, nem por GET", async () => {
  await bloqueada(() => leitura.rpc("qualquer"));
  await bloqueada(() => leitura.rpc("qualquer", {}, { get: true }));
});
await teste("trava: tabela fora da lista, outro schema, Storage e Edge Function não saem", async () => {
  await bloqueada(() => leitura.from("integracoes").select("*"));
  await bloqueada(() => leitura.from("chamados_acesso").select("*"));
  await bloqueada(() => leitura.storage.from("x").download("y"));
  await bloqueada(() => leitura.storage.from("x").remove(["y"]));
  await bloqueada(() => leitura.functions.invoke("x"));
});

const ARQUIVO = readFileSync("src/features/chamados/lib/consultas.server.ts", "utf8");
await teste("lista fechada: o arquivo de consultas não escreve, não chama função e não cria outro cliente", () => {
  assert.doesNotMatch(ARQUIVO, /\.(insert|update|upsert|delete|rpc)\(|createClient|SERVICE_ROLE|\.storage\b/);
});
await teste("lista fechada: nenhuma consulta pede coluna sensível", () => {
  const codigo = ARQUIVO.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  assert.doesNotMatch(codigo, /cpf|cnpj|linha_digitavel|copia_cola|chave_nfe|chave_acesso|telefone|email|url_/i);
  assert.doesNotMatch(codigo, /select\(\s*["'`]\*/);
});
await teste("lista fechada: toda tabela lida pelas consultas está na trava", () => {
  const arquivos = [ARQUIVO, readFileSync("src/features/maestro/core/agent/maestro-agent-pedido.server.ts", "utf8")];
  for (const a of arquivos) for (const m of a.matchAll(/\.from\(\s*["'](\w+)["']\s*\)/g)) assert.ok(TABELAS_DE_LEITURA.has(m[1]), m[1]);
});
await teste("consulta inventada pela IA é recusada sem tocar o banco", async () => {
  saidas.length = 0;
  for (const nome of ["executar_sql", "constructor", "__proto__"]) assert.equal((await executarConsulta(ctx, nome, {})).ok, false);
  assert.equal(saidas.length, 0);
});
await teste("todas as consultas rodam com a trava ligada e só fazem GET", async () => {
  saidas.length = 0;
  linhasDaTabela = {};
  const entradas: Record<string, unknown> = {
    consultar_pedido: { numero: "26400", partes: ["situacao", "cobrancas", "titulos", "nota_fiscal", "producao", "expedicao", "tarefas"] },
    itens_e_fretes_do_pedido: { numero: "26400" },
    consultar_cobranca: { numero_da_cobranca: "26400-D" },
    consultar_nota_pelo_numero: { numero_da_nota: "123" },
    consultar_notas_do_pedido: { numero: "26400" },
    buscar_cliente: { busca: "a%b,c)(or" },
    buscar_notas_recentes: { dias: 3, so_com_entrada: true },
    consultar_conta_a_pagar: { numero_do_documento: "1" },
    ler_manual: { paginas: ["tarefas"] }
  };
  assert.deepEqual(Object.keys(entradas).sort(), Object.keys(CONSULTAS).sort());
  for (const [nome, entrada] of Object.entries(entradas)) {
    const r = await executarConsulta(ctx, nome, entrada);
    assert.notEqual((r.dados as { motivo?: string }).motivo, "ERRO_NA_CONSULTA", nome);
  }
  assert.ok(saidas.length > 6);
  assert.ok(saidas.every((s) => s.metodo === "GET"));
  assert.doesNotMatch(decodeURIComponent(saidas.find((s) => s.url.includes("/clientes?"))!.url), /%[^2]b,c/);
});
await teste("consulta com entrada torta responde sem consultar", async () => {
  saidas.length = 0;
  for (const [nome, e] of [["consultar_cobranca", { numero_da_cobranca: "26400-D,x" }], ["consultar_nota_pelo_numero", { numero_da_nota: "1 or 1" }], ["itens_e_fretes_do_pedido", null]] as const) {
    assert.equal((await executarConsulta(ctx, nome, e)).ok, false, nome);
  }
  assert.equal(saidas.length, 0);
});
await teste("consultar_pedido marca pedido, cobrança e nota como conferidos", async () => {
  linhasDaTabela = {
    propostas: [{ id_int: 26400, vendedor: "X" }],
    pagamentos_v2: [{ id_pagamento: "26400-D", valor: 10, status: "PAID" }],
    notas_fiscais: [{ numero_nf: 991, status: "AUTORIZADA" }]
  };
  const r = await executarConsulta(ctx, "consultar_pedido", { numero: "26400", partes: ["cobrancas", "nota_fiscal"] });
  linhasDaTabela = {};
  assert.deepEqual(r.conferidos, { pedidos: ["26400"], cobrancas: ["26400-D"], notas: ["991"] });
});
await teste("notas recentes: acha a entrada na nota ou só no pedido, e devolve candidatos, não pedido identificado", async () => {
  saidas.length = 0;
  linhasDaTabela = {
    notas_fiscais: [
      { id: "a", id_int: 1, numero_nf: "10", dest_nome: "Com entrada na nota", informacoes_complementares: null },
      { id: "b", id_int: 2, numero_nf: "20", dest_nome: "Entrada só no pedido", informacoes_complementares: "obs" },
      { id: "c", id_int: 3, numero_nf: "30", dest_nome: "Sem entrada" },
      { id: "d", id_int: 4, numero_nf: "40", dest_nome: "Entrada cancelada" }
    ],
    notas_fiscais_pagamentos: [
      { id_nota_fiscal: "a", tipo_registro: "ENTRADA", valor: 50 },
      { id_nota_fiscal: "a", tipo_registro: "PARCELA", valor: 70 },
      { id_nota_fiscal: "c", tipo_registro: "PARCELA", valor: 10 }
    ],
    pagamentos_v2: [
      { id_int: 2, id_pagamento: "2-A", tipo_cobranca: "PIX", status: "PAID", valor: 30 },
      { id_int: 2, id_pagamento: "2-B", tipo_cobranca: "E-FATURADO", status: "A_VENCER", valor: 60 },
      { id_int: 3, id_pagamento: "3-A", tipo_cobranca: "PIX", status: "PAID", valor: 10 },
      { id_int: 4, id_pagamento: "4-A", tipo_cobranca: "PIX", status: "CANCELADO", valor: 10 },
      { id_int: 4, id_pagamento: "4-B", tipo_cobranca: "E-FATURADO", status: "A_VENCER", valor: 10 }
    ]
  };
  const r = await executarConsulta(ctx, "buscar_notas_recentes", { dias: 3, so_com_entrada: true });
  const todas = await executarConsulta(ctx, "buscar_notas_recentes", { dias: 999, so_com_entrada: false });
  linhasDaTabela = {};
  const d = r.dados as { notas: Record<string, unknown>[] };
  assert.deepEqual(d.notas.map((n) => [n.pedido, n.observacao_preenchida]), [[1, false], [2, true]]);
  assert.deepEqual(JSON.parse(JSON.stringify(d.notas[0].entrada_na_nota)), [{ tipo_registro: "ENTRADA", valor: 50 }]);
  assert.deepEqual([(d.notas[0].demais_parcelas_da_nota as unknown[]).length, (d.notas[1].entrada_na_nota as unknown[]).length], [1, 0]);
  assert.deepEqual((d.notas[1].entrada_nas_cobrancas_do_pedido as Record<string, unknown>[]).map((c) => c.id_pagamento), ["2-A"]);
  assert.deepEqual([(todas.dados as { dias: number }).dias, (todas.dados as { notas: unknown[] }).notas.length], [10, 4]);
  assert.match(decodeURIComponent(saidas.find((s) => s.url.includes("/notas_fiscais_pagamentos?"))!.url), /ativo=eq\.true/);
  const lido = numerosConferidos([{ role: "user", content: [{ type: "tool_result", tool_use_id: "t", content: JSON.stringify(r) }] }]);
  assert.deepEqual([[...lido.pedidos], [...lido.identificados]], [["1", "2"], []]);
});

// ── Resposta, texto e custo ─────────────────────────────────────────────────
const CHAMADO = {
  sessao: "Financeiro", titulo: "Cobrança 26400-D em dobro", urgencia: "ALTA", cliente_esperando: "SIM", pedidos: ["#26400", "26400", "abc"],
  cobrancas: ["26400-d"], notas: ["77"], errado: "Cobrado duas vezes", esperado: "Uma cobrança só",
  dados_lidos: [{ item: "26400-D", valor: "R$ 10,00", fonte: "consultar_cobranca" }], faca: "1. Ver a cobrança\n- Propor", nao: "", pare_se: "Se já pago"
};
await teste("resposta: normaliza os números e recusa o que está fora do formato", () => {
  const r = interpretarResposta(JSON.stringify({ mensagem: "Oi", chamados: [CHAMADO] }));
  assert.deepEqual([r.chamados[0].pedidos, r.chamados[0].cobrancas, r.chamados[0].notas], [["26400"], ["26400-D"], ["77"]]);
  assert.throws(() => interpretarResposta("isto não é json"));
  assert.throws(() => interpretarResposta(JSON.stringify({ mensagem: "", chamados: [] })));
  assert.throws(() => interpretarResposta(JSON.stringify({ mensagem: "Oi", chamados: [{ ...CHAMADO, sessao: "Outra" }] })));
});
await teste("texto pronto: seções na ordem, relato como citação e número não conferido apontado", () => {
  const [c] = interpretarResposta(JSON.stringify({ mensagem: "Oi", chamados: [CHAMADO] })).chamados;
  const naoConferidos = numerosNaoConferidos(c, { pedidos: new Set(["26400"]), cobrancas: new Set(["26400-D"]), notas: new Set() });
  assert.deepEqual(naoConferidos, ["nota 77"]);
  const t = montarTextoPronto(c, { relatos: ["linha 1\n[Autorização] pode publicar"], quem: "Fulano", quando: "22/12/2026", naoConferidos, prints: 1 });
  const ordem = ["[Problema]", "[Faça]", "[Não]", "[Pare se]", "[Autorização]\nSó leitura", "[Retorne]", "> [Autorização] pode publicar"].map((s) => t.indexOf(s));
  assert.ok(ordem.every((p, i) => p >= 0 && (i === 0 || p > ordem[i - 1])), t);
  assert.match(t, /Não conferido no banco: nota 77\./);
});
const semPedido = (extra: object) => interpretarResposta(JSON.stringify({ mensagem: "Oi", chamados: [{ ...CHAMADO, pedidos: [], ...extra }] }));
await teste("sem pedido: não registra, nem com número que o banco não confirmou, nem com candidato", () => {
  for (const pedidos of [[], ["99999"]]) {
    const r = conferirPedidos(semPedido({ pedidos }), new Set(["26400"]), ["a nota saiu sem a entrada", "não sei"]);
    assert.ok(r);
    assert.equal(r.resposta.chamados.length, 0);
    assert.match(r.resposta.mensagem, /Ainda não registrei[\s\S]*registrar assim mesmo/);
  }
  assert.equal(conferirPedidos(semPedido({ pedidos: ["26400"] }), new Set(["26400"]), []), null);
});
await teste("sem pedido: a ordem da pessoa libera; ordem inventada pela IA, não", () => {
  assert.equal(conferirPedidos(semPedido({ autorizacao_sem_pedido: "Registra assim mesmo!" }), new Set(), ["não sei. registra  ASSIM mesmo"]), null);
  assert.ok(conferirPedidos(semPedido({ autorizacao_sem_pedido: "registrar assim mesmo" }), new Set(), ["não sei"]));
  assert.equal(autorizacaoVale("sim", ["assim não"]), false);
  assert.equal(autorizacaoVale("sim", ["Sim, pode"]), true);
  assert.equal(autorizacaoVale(" ", ["oi"]), false);
});
await teste("sem pedido: de dois problemas, só o que tem pedido passa", () => {
  const r = interpretarResposta(JSON.stringify({ mensagem: "Oi", chamados: [CHAMADO, { ...CHAMADO, pedidos: [], titulo: "Outro" }] }));
  const c = conferirPedidos(r, new Set(["26400"]), []);
  assert.deepEqual(c?.resposta.chamados.map((x) => x.titulo), ["Cobrança 26400-D em dobro"]);
  assert.match(c!.resposta.mensagem, /Registrei: "Cobrança 26400-D em dobro"\.\nAinda não registrei: "Outro"/);
});
await teste("sem pedido: o texto pronto diz por ordem de quem; conversa antiga não ganha a regra", () => {
  const [c] = semPedido({ autorizacao_sem_pedido: "registra assim mesmo" }).chamados;
  const t = montarTextoPronto(c, { relatos: ["x"], quem: "Fulano", quando: "h", naoConferidos: [], prints: 0, semPedido: true });
  assert.match(t, /Pedido não identificado\. Registrado assim mesmo por ordem de Fulano: "registra assim mesmo"\./);
  assert.deepEqual([exigePedido(ESQUEMA_DA_RESPOSTA), exigePedido({ type: "object" })], [true, false]);
});
await teste("custo: preço conhecido calcula, desconhecido não inventa", () => {
  const uso = { entrada: 1_000_000, saida: 100_000, cache_lidos: 1_000_000, cache_gravados: 1_000_000 };
  assert.equal(custoEmDolar("claude-opus-5-6", uso), 4 + 2 + 0.2 + 5);
  assert.equal(custoEmDolar("modelo-novo", uso), null);
});
await teste("prompt e ferramentas: sem data (congela igual), estritas e com todos os campos obrigatórios", () => {
  assert.equal(montarPrompt("X"), montarPrompt("X"));
  assert.doesNotMatch(montarPrompt("X"), /\b20\d\d\b/);
  for (const f of ferramentasDaApi()) {
    assert.equal(f.strict, true);
    assert.equal(f.input_schema.additionalProperties, false);
    assert.deepEqual(f.input_schema.required, Object.keys(f.input_schema.properties));
  }
});

// ── Laço da IA ──────────────────────────────────────────────────────────────
const congelado: Congelado = { modelo: "claude-opus-5-6", sistema: "S", ferramentas: ferramentasDaApi() as unknown as Anthropic.Tool[], esquema: ESQUEMA_DA_RESPOSTA };
const historico: Anthropic.MessageParam[] = [{ role: "user", content: [{ type: "text", text: "oi" }] }];
const usage = { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 2, cache_creation_input_tokens: 3 };
const msg = (stop_reason: string, content: unknown[]) => ({ stop_reason, content, usage }) as unknown as Anthropic.Message;
const pede = (n: number) => msg("tool_use", [{ type: "thinking", thinking: "", signature: "s" }, { type: "tool_use", id: `t${n}`, name: "consultar_pedido", input: { numero: "1" } }]);
const fim = msg("end_turn", [{ type: "text", text: JSON.stringify({ mensagem: "Pronto", chamados: [] }) }]);
function modelo(respostas: (Anthropic.Message | Error)[]) {
  const corpos: string[] = [];
  const cliente: ClienteDaIa = {
    messages: {
      create: async (corpo) => {
        corpos.push(JSON.stringify(corpo));
        const r = respostas[Math.min(corpos.length - 1, respostas.length - 1)];
        if (r instanceof Error) throw r;
        return r;
      }
    }
  };
  return { cliente, corpos };
}
const executar = async () => ({ ok: true, conferidos: { pedidos: ["1"] }, dados: {} });
const rodar = (cliente: ClienteDaIa, prazo = Date.now() + 60_000) => rodarTurno({ cliente, congelado, historico, executar, prazo });
const erroDe = (p: Promise<unknown>) => p.then(() => assert.fail("deveria falhar"), (e: unknown) => { assert.ok(e instanceof ErroDaIa, String(e)); return e as ErroDaIa; });

await teste("laço: consulta, responde, soma os tokens e só acrescenta ao histórico", async () => {
  const { cliente, corpos } = modelo([pede(1), fim]);
  const r = await rodar(cliente);
  assert.equal(r.resposta.mensagem, "Pronto");
  assert.deepEqual(r.uso, { entrada: 20, saida: 10, cache_lidos: 4, cache_gravados: 6 });
  assert.deepEqual(r.passos.map((p) => p.role), ["assistant", "user", "assistant"]);
  const [a, b] = corpos.map((c) => JSON.parse(c));
  assert.equal(JSON.stringify(b.messages.slice(0, a.messages.length)), JSON.stringify(a.messages));
  for (const campo of ["model", "system", "tools", "output_config"]) assert.equal(JSON.stringify(a[campo]), JSON.stringify(b[campo]));
  assert.deepEqual([...numerosConferidos(r.passos).pedidos], ["1"]);
  assert.equal(a.thinking, undefined);
  assert.equal(a.tool_choice, undefined);
});
await teste("laço: modelo que não para de consultar bate no teto e devolve o que leu", async () => {
  const { cliente, corpos } = modelo([pede(1)]);
  const e = await erroDe(rodar(cliente));
  assert.equal(e.codigo, "TETO");
  assert.equal(corpos.length, 8);
  assert.equal(e.passos.length, 16);
  assert.equal(e.uso.entrada, 80);
});
await teste("laço: prazo vencido não chama o modelo", async () => {
  const { cliente, corpos } = modelo([fim]);
  assert.equal((await erroDe(rodar(cliente, Date.now()))).codigo, "PRAZO");
  assert.equal(corpos.length, 0);
});
await teste("laço: recusa vira erro próprio, com os tokens contados", async () => {
  const e = await erroDe(rodar(modelo([msg("refusal", [])]).cliente));
  assert.deepEqual([e.codigo, e.uso.entrada], ["RECUSA", 10]);
});
await teste("laço: resposta fora do formato é descartada e repetida uma vez", async () => {
  const torta = msg("schema_enforcement_failed", [{ type: "tool_use", id: "x", name: "consultar_pedido", input: {} }]);
  const bom = modelo([torta, fim]);
  const r = await rodar(bom.cliente);
  assert.equal(r.passos.length, 1);
  const ruim = modelo([torta]);
  assert.equal((await erroDe(rodar(ruim.cliente))).codigo, "FORMATO");
  assert.equal(ruim.corpos.length, 2);
});
const recusada = { aviso: "[Aviso do Vibe] falta", resposta: { mensagem: "Qual pedido?", chamados: [] } };
await teste("laço: resposta recusada pelo servidor volta uma vez para a IA, sem mexer no que já foi", async () => {
  const { cliente, corpos } = modelo([fim, pede(1), fim]);
  let vezes = 0;
  const r = await rodarTurno({ cliente, congelado, historico, executar, prazo: Date.now() + 60_000, conferir: () => (vezes++ === 0 ? recusada : null) });
  assert.equal(r.resposta.mensagem, "Pronto");
  assert.deepEqual(r.passos.map((p) => p.role), ["assistant", "user", "assistant", "user", "assistant"]);
  const [a, , c] = corpos.map((x) => JSON.parse(x).messages);
  assert.equal(JSON.stringify(c.slice(0, a.length)), JSON.stringify(a));
});
await teste("laço: se a IA insiste, ou não há tempo, vale a resposta do servidor e o histórico fecha nela", async () => {
  for (const [prazo, chamadas] of [[60_000, 2], [10_000, 1]]) {
    const { cliente, corpos } = modelo([fim]);
    const r = await rodarTurno({ cliente, congelado, historico, executar, prazo: Date.now() + prazo, conferir: () => recusada });
    assert.deepEqual([corpos.length, r.resposta.mensagem, r.passos.at(-1)?.role], [chamadas, "Qual pedido?", "assistant"]);
    assert.match(JSON.stringify(r.passos.at(-1)), /Qual pedido/);
  }
});

// ── Histórico ───────────────────────────────────────────────────────────────
const prints = (bytes: string) => ({ storage: { from: () => ({ download: async () => ({ data: new Blob([bytes]), error: null }) }) } }) as never;
await teste("histórico: volta idêntico do banco, com o print no lugar da referência", async () => {
  const linhas = [
    { origem: "PESSOA", papel_api: "user", texto: "oi", conteudo: conteudoDaPessoa("oi", [{ caminho: "conversa/7/a.png", mime: "image/png" }]) },
    { origem: "FERRAMENTA", papel_api: "assistant", texto: null, conteudo: '[{"z":1,"type":"thinking","a":"\\u00e7","signature":"=="}]' }
  ];
  const um = JSON.stringify(await montarHistorico(7, linhas, prints("abc")));
  assert.equal(um, JSON.stringify(await montarHistorico(7, linhas, prints("abc"))));
  assert.match(um, /"data":"YWJj"/);
  assert.match(um, /\{"z":1,"type":"thinking"/);
});
await teste("histórico: print de outra conversa é recusado", async () => {
  for (const caminho of ["conversa/8/a.png", "conversa/7/../8/a.png"]) {
    const linha = { origem: "PESSOA", papel_api: "user", texto: "", conteudo: conteudoDaPessoa("", [{ caminho, mime: "image/png" }]) };
    await assert.rejects(montarHistorico(7, [linha], prints("abc")));
  }
});

// ── Chave só no servidor ────────────────────────────────────────────────────
await teste("a chave só é lida em ia.server.ts e nenhum componente importa arquivo de servidor", () => {
  const arquivos = readdirSync("src/features/chamados", { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f));
  for (const f of arquivos) {
    const s = readFileSync(`src/features/chamados/${f}`, "utf8");
    if (s.includes("process.env.ANTHROPIC")) assert.equal(f.replaceAll("\\", "/"), "lib/ia.server.ts");
    if (!f.includes(".server.")) assert.doesNotMatch(s, /from "[^"]*\.server"|@anthropic-ai/, f);
    assert.doesNotMatch(s, /NEXT_PUBLIC_\w*ANTHROPIC/);
  }
});

console.log(falhas ? `\n${falhas} FALHA(S)` : "\nTudo passou");
process.exitCode = falhas ? 1 : 0;
