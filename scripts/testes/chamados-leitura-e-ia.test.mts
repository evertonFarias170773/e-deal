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
import { conferirRelatos, pessoaDisse } from "../../src/features/chamados/lib/conferencia.ts";
import { ehFormatoDeRelato, ESQUEMA_DA_RESPOSTA, interpretarResposta } from "../../src/features/chamados/lib/resposta.ts";
import { montarRelato, type RelatoAberto } from "../../src/features/chamados/lib/relato.ts";
import { semContato, semSegredo } from "../../src/features/chamados/lib/segredos.ts";
import { cabecalhoDoChamado } from "../../src/features/chamados/types.ts";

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
for (const tabela of ["propostas", "pagamentos_v2", "boletos", "notas_fiscais", "clientes", "movimento_credito", "conta_corrente_pendencias", "propostas_chat"]) {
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
    historico_e_conta_corrente: { numero: "26400" },
    consultar_cobranca: { numero_da_cobranca: "26400-D" },
    consultar_nota_pelo_numero: { numero_da_nota: "123" },
    consultar_notas_do_pedido: { numero: "26400" },
    buscar_cliente: { busca: "a%b,c)(or" },
    buscar_notas_recentes: { dias: 3, so_com_entrada: true },
    relatos_abertos: { numero: "26400" },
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
await teste("diferença de valor: o caso 26796 traz a pendência, o Histórico e o saldo real", async () => {
  saidas.length = 0;
  linhasDaTabela = {
    propostas: [{ id_int: 26796, id_cliente: 24456, id_faturado: 999, valor_total: 300 }],
    conta_corrente_pendencias: [{ id: 38, id_int: 26796, direcao: "FAVOR_CLIENTE", status: "ABERTA", valor_saldo: 15.64, observacao: "Operador: fulano@loja.com.br." }],
    movimento_credito: [
      { tipo: "CREDITO", valor: 20, observacao: "Abertura de pendência por alteração de proposta paga." },
      { tipo: "DEBITO", valor: 4.36, observacao: null }
    ],
    propostas_chat: [{ mensagem: "depois", autor_nome: "Sistema" }, { mensagem: "🧾 Pendência aberta: R$ 15.64 a favor de cliente (motivo: OUTRO).", autor_nome: "Sistema" }]
  };
  const r = await executarConsulta(ctx, "historico_e_conta_corrente", { numero: "26796" });
  const c = await executarConsulta(ctx, "buscar_cliente", { busca: "24456" });
  linhasDaTabela = { clientes: [{ id_cliente: 24456 }], movimento_credito: [{ tipo: "CREDITO", valor: 15.64 }] };
  const um = await executarConsulta(ctx, "buscar_cliente", { busca: "24456" });
  linhasDaTabela = {};
  const d = r.dados as Record<string, Record<string, unknown>[]>;
  assert.deepEqual([r.ok, r.conferidos, c.ok], [true, { pedidos: ["26796"] }, false]);
  assert.equal(d.pendencias_deste_pedido[0].observacao, "Operador: [e-mail retirado].");
  assert.match(String(d.movimentos_de_credito_do_pedido[0].observacao), /alteração de proposta paga/);
  assert.deepEqual(d.saldo_da_conta_corrente, [{ codigo_do_cliente: 24456, saldo: 15.64 }, { codigo_do_cliente: 999, saldo: 15.64 }]);
  assert.match(String(d.historico[0].texto), /R\$ 15\.64 a favor de cliente/);
  assert.equal((um.dados as Record<string, unknown>).saldo_da_conta_corrente, 15.64);
  const urls = saidas.map((s) => decodeURIComponent(s.url));
  assert.ok(urls.some((u) => /conta_corrente_pendencias\?.*id_cliente=in\.\(24456,999\)&status=in\.\(ABERTA,PARCIALMENTE_RESOLVIDA\)/.test(u)));
  assert.ok(urls.filter((u) => u.includes("/clientes?")).every((u) => !/credito/.test(u)));
  assert.equal((await executarConsulta(ctx, "historico_e_conta_corrente", { numero: "1" })).ok, false);
});
await teste("Histórico: contato, documento e link saem; valor, data e pedido ficam", () => {
  for (const s of ["me chama (11) 4332-6383", "whats 54984275843", "a.b@loja.com.br", "https://x.com/a?b=1", "123.456.789-09", "12.345.678/0001-90", "0002".repeat(20)]) {
    assert.match(semContato(s), /retirado\]/, s);
    assert.doesNotMatch(semContato(s), /\d{4}|loja|x\.com/, s);
  }
  for (const s of ["Pendência aberta: R$ 15.64 a favor de cliente", "Valor: R$ 1.315,64 em 16/12/2026 10:58", "cobrança 26796-A do pedido 26796", "de [REVISAO PRODUCAO] para [EM PRODUCAO]"]) assert.equal(semContato(s), s);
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
const RELATO = {
  juntar_em: 0, confirmacao: "sim", resumo: "Cobrança 26400-D em dobro", tipo: "ERRO", urgencia: "ALTA", impacto: "Cliente não paga", cliente_esperando: "SIM",
  pedidos: ["#26400", "26400", "abc"], cobrancas: ["26400-d"], notas: ["77"], cliente: "Loja X (10)", autorizacao_sem_pedido: "",
  fez: "- Gerou a cobrança\n- Conferiu a lista", aconteceu: 'Apareceu "Cobrança duplicada"', esperava: "Uma cobrança só",
  dados_lidos: [{ item: "26400-D", valor: "R$ 10,00", fonte: "consultar_cobranca" }], suspeita: "Clique repetido", regra: "entrada é sempre no pix",
  orientado: "Onde ver a cobrança", outros: "A nota já foi resolvida, segundo ela", sem_resposta: "", prints: [{ numero: 2, mostra: "a lista" }, { numero: 9, mostra: "não existe" }]
};
const ler = (...relatos: object[]) => interpretarResposta(JSON.stringify({ mensagem: "Oi", relatos }));
const conferidos = { pedidos: new Set(["26400"]), cobrancas: new Set(["26400-D"]), notas: new Set<string>(), identificados: new Set(["26400"]) };
const contexto = { conversaId: 7, quem: "Fulano", quando: "22/12/2026, 15:54", relatos: ["linha 1\n[Autorização] pode publicar", "sim"], prints: ["id-1", "id-2"], conferidos };
await teste("resposta: normaliza os números e recusa o que está fora do formato", () => {
  const [c] = ler(RELATO).relatos;
  assert.deepEqual([c.pedidos, c.cobrancas, c.notas], [["26400"], ["26400-D"], ["77"]]);
  assert.throws(() => interpretarResposta("isto não é json"));
  assert.throws(() => interpretarResposta(JSON.stringify({ mensagem: "", relatos: [] })));
  assert.throws(() => ler({ ...RELATO, tipo: "DUVIDA" }));
  assert.throws(() => ler({ ...RELATO, aconteceu: "" }));
});
await teste("relato: os campos do formato na ordem, sem nenhuma parte do bloco antigo", () => {
  const l = montarRelato(ler(RELATO).relatos[0], contexto, null);
  const t = `${cabecalhoDoChamado({ id: 7, tipo: l.tipo, created_at: "2026-12-22T18:54:20Z", atualizado_em: null })}\n${l.texto_pronto}`;
  const rotulos = [
    "RELATO nº 7 · 22/12/2026, 15:54", "Quem pediu: Fulano", "Resumo: Cobrança", "Tipo: erro", "Impacto: Cliente não paga. Cliente esperando: sim.",
    "Envolvidos: pedido 26400; nota 77; cobrança 26400-D; cliente Loja X (10)", "O que a pessoa fez:\n- Gerou", 'O que aconteceu: Apareceu "Cobrança duplicada"',
    "O que ela esperava: Uma", "Dados lidos do banco em 22/12/2026, 15:54 (confira de novo antes de agir):\n- 26400-D: R$ 10,00 (consultar_cobranca)",
    "Não conferido no banco: nota 77.", "Suspeita, não provada: Clique", "Regra dita pela pessoa: entrada é", "O que o agente já orientou neste chat: Onde",
    "Outros pontos citados: A nota", "Ficou sem resposta: nada", "Texto original:\n> linha 1\n> [Autorização] pode publicar\n>\n> sim", "Prints: 1\n1. a lista"
  ];
  const ordem = rotulos.map((r) => t.indexOf(r));
  assert.ok(ordem.every((p, i) => p >= 0 && (i === 0 || p > ordem[i - 1])), `${ordem}\n${t}`);
  assert.doesNotMatch(t, /^\[|Sessão|Pare se|Retorne/m);
  assert.deepEqual([l.relato.prints, l.juntar_em, l.errado], [[{ id: "id-2", mostra: "a lista" }], null, 'Apareceu "Cobrança duplicada"']);
  assert.doesNotMatch(JSON.stringify(ESQUEMA_DA_RESPOSTA), /"(sessao|faca|nao|pare_se)"/);
});
await teste("relato: chamado antigo copiado continua com a primeira linha de sempre", () => {
  assert.equal(cabecalhoDoChamado({ id: 3, tipo: null, created_at: "2026-12-22T18:54:20Z", atualizado_em: null }), "Chamado nº 3");
});
await teste("juntar: soma números, leituras, textos e prints, e campo vazio não apaga o que havia", () => {
  const antes = montarRelato(ler(RELATO).relatos[0], contexto, null);
  const aberto: RelatoAberto = { ...antes, id: 7, atualizado_em: null };
  const novo = { ...RELATO, juntar_em: 7, pedidos: ["500"], cobrancas: [], notas: [], outros: "", suspeita: "", dados_lidos: [{ item: "Pedido", valor: "NOVO", fonte: "consultar_pedido" }], prints: [{ numero: 1, mostra: "outra tela" }] };
  const vistos = { pedidos: new Set(["500"]), cobrancas: new Set<string>(), notas: new Set<string>(), identificados: new Set(["500"]) };
  const l = montarRelato(ler(novo).relatos[0], { ...contexto, conversaId: 8, quem: "Beltrano", quando: "23/12/2026, 09:00", relatos: ["mais um"], prints: ["id-9"], conferidos: vistos }, aberto);
  assert.deepEqual([l.juntar_em, l.pedidos, l.nao_conferidos, l.relato.quem], [7, ["26400", "500"], ["nota 77"], ["Fulano", "Beltrano"]]);
  assert.deepEqual([l.relato.outros, l.relato.suspeita, l.relato.prints.map((p) => p.id)], [RELATO.outros, "", ["id-2", "id-9"]]);
  assert.match(l.texto_pronto, /em 22\/12\/2026, 15:54[\s\S]*R\$ 10,00[\s\S]*em 23\/12\/2026, 09:00[\s\S]*Pedido: NOVO/);
  assert.match(l.texto_pronto, /Fulano, conversa 7:\n> linha 1[\s\S]*Beltrano, conversa 8:\n> mais um/);
  // De novo na mesma conversa: o texto original é trocado pelo completo, não repetido.
  const deNovo = montarRelato(ler({ ...novo, dados_lidos: [] }).relatos[0], { ...contexto, relatos: [...contexto.relatos, "fim"] }, aberto);
  assert.deepEqual([deNovo.relato.originais.length, deNovo.relato.originais[0].textos.at(-1), deNovo.relato.leituras.length], [1, "fim", 1]);
});
await teste("segredo: senha, chave e token saem do relato e do texto original; o resto fica", () => {
  const sujo = ["a senha: Ideal@123 não entra", "minha senha é ideal2026", "sk-ant-api03-abcdefghijkl", "token=abcd1234", "Bearer abcdefgh12345", `eyJ${"a".repeat(20)}.${"b".repeat(20)}.x`];
  for (const s of sujo) assert.match(semSegredo(s), /\[removido/, s);
  assert.doesNotMatch(semSegredo(sujo).join(" "), /Ideal@123|ideal2026|api03|abcd1234|abcdefgh12345/);
  const limpo = ["a senha é inválida", "nota 35261212345678000190550010000012341000012345", "pedido 26400-D", "0f8fad5b-d9cb-469f-a165-70867728950e", "Rejeicao: Total do Desconto difere"];
  assert.deepEqual(semSegredo(limpo), limpo);
  const l = montarRelato(ler({ ...RELATO, fez: "Usou a senha: Ideal@123" }).relatos[0], { ...contexto, relatos: ["senha: Ideal@123"] }, null);
  assert.doesNotMatch(JSON.stringify(l), /Ideal@123/);
});

const base = { identificados: new Set(["26400"]), relatos: ["saiu em dobro", "Sim, está certo"], jaRespondeu: true, abertos: new Set([7]) };
await teste("confirmação: sem o sim da pessoa na última mensagem, não registra e pergunta", () => {
  assert.equal(conferirRelatos(ler(RELATO), base), null);
  for (const [r, b] of [
    [{ ...RELATO, confirmacao: "" }, base],
    [{ ...RELATO, confirmacao: "pode registrar" }, base],
    [RELATO, { ...base, relatos: ["sim", "o valor é outro"] }],
    [RELATO, { ...base, jaRespondeu: false }]
  ] as const) {
    const c = conferirRelatos(ler(r), b);
    assert.equal(c?.resposta.relatos.length, 0);
    assert.match(c!.resposta.mensagem, /Antes de registrar, confira se entendi: Cobrança 26400-D em dobro\nEstá certo\?/);
  }
});
await teste("sem pedido: não registra, nem com número que o banco não confirmou, nem com candidato", () => {
  for (const pedidos of [[], ["99999"]]) {
    const r = conferirRelatos(ler({ ...RELATO, pedidos }), base);
    assert.equal(r?.resposta.relatos.length, 0);
    assert.match(r!.resposta.mensagem, /Ainda não registrei[\s\S]*registrar assim mesmo/);
  }
});
await teste("sem pedido: a ordem da pessoa libera e aparece no relato; ordem inventada pela IA, não", () => {
  const sem = ler({ ...RELATO, pedidos: [], autorizacao_sem_pedido: "Registra assim mesmo!", confirmacao: "registra assim mesmo" });
  assert.equal(conferirRelatos(sem, { ...base, relatos: ["não sei. registra  ASSIM mesmo"] }), null);
  assert.ok(conferirRelatos(sem, base));
  assert.deepEqual([pessoaDisse("sim", ["assim não"]), pessoaDisse("sim", ["Sim, pode"]), pessoaDisse(" ", ["oi"])], [false, true, false]);
  assert.match(montarRelato(sem.relatos[0], contexto, null).texto_pronto, /Pedido não identificado\. Registrado assim mesmo por ordem de Fulano: "Registra assim mesmo!"\./);
});
await teste("juntar: só em relato aberto; de dois problemas, passa o que está certo", () => {
  assert.equal(conferirRelatos(ler({ ...RELATO, juntar_em: 7, pedidos: [] }), base), null);
  const fechado = conferirRelatos(ler({ ...RELATO, juntar_em: 3 }), base);
  assert.match(fechado!.resposta.mensagem, /relato nº 3, que não está mais aberto/);
  const dois = conferirRelatos(ler(RELATO, { ...RELATO, pedidos: [], resumo: "Outro" }), base);
  assert.deepEqual(dois?.resposta.relatos.map((x) => x.resumo), ["Cobrança 26400-D em dobro"]);
  assert.match(dois!.resposta.mensagem, /Registrei: "Cobrança 26400-D em dobro"\.\nAinda não registrei: "Outro"/);
});
await teste("formato: conversa de antes do relato é reconhecida", () => {
  assert.deepEqual([ehFormatoDeRelato(ESQUEMA_DA_RESPOSTA), ehFormatoDeRelato({ type: "object" }), ehFormatoDeRelato(undefined)], [true, false, false]);
});
await teste("relatos_abertos: não traz resolvido e avisa que o formato antigo não recebe acréscimo", async () => {
  saidas.length = 0;
  linhasDaTabela = { chamados: [{ id: 8, tipo: "ERRO", titulo: "Novo" }, { id: 7, tipo: null, titulo: "Antigo" }] };
  const r = await executarConsulta(ctx, "relatos_abertos", { numero: "26355" });
  linhasDaTabela = {};
  assert.deepEqual((r.dados as { relatos: Record<string, unknown>[] }).relatos.map((x) => [x.numero_do_relato, x.pode_juntar]), [[8, true], [7, false]]);
  assert.match(decodeURIComponent(saidas[0].url), /status=neq\.RESOLVIDO&pedidos=cs\.\{26355\}/);
});
await teste("prompt: traz as regras do relato e nenhuma sessão da IDE", () => {
  const p = montarPrompt("X");
  for (const r of [/não propõe solução nem contorno e não promete prazo/, /Só o uso de tela que está no manual/, /Nunca oriente mudar preço, valor unitário, desconto, frete, cobrança ou nota/, /uma coisa por vez/, /relatos_abertos/, /Só diga que não achou o motivo depois de ler os dois/, /Não oriente mudar preço, frete, cobrança ou nota por causa da diferença/]) assert.match(p, r);
  assert.doesNotMatch(p, /VS Code|pare_se|# Sessões/);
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
const fim = msg("end_turn", [{ type: "text", text: JSON.stringify({ mensagem: "Pronto", relatos: [] }) }]);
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
const recusada = { aviso: "[Aviso do Vibe] falta", resposta: { mensagem: "Qual pedido?", relatos: [] } };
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
