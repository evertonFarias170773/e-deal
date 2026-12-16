/**
 * Trocar forma de recebimento (faturado -> E-Crédito / E-Permuta, mantendo a
 * nota) — 16/12/2026, caso 26187.
 *
 *   node --experimental-strip-types --no-warnings --import ./scripts/testes/_alias-hook.mjs \
 *        scripts/testes/troca-recebimento-faturado.test.mts
 *
 * SEM banco e SEM banco emissor: cliente Supabase falso e `fetch` falso no
 * lugar da rota de cancelamento de título.
 *   A. regras puras: origem, recusas, títulos da cobrança, crédito avulso,
 *      lançamento sugerido, aviso da permuta, recusa da função;
 *   B. GET: com nota autorizada e pedido ENTREGUE, oferece E-Crédito com o
 *      ajuste de mesmo valor sugerido e sem a pendência de outro pedido;
 *   C. POST E-Crédito sem título: marca, função do banco com o lançamento
 *      escolhido, nada gravado em propostas nem em notas;
 *   D. título em aberto: vai ao banco ANTES da função; banco recusa -> para,
 *      solta a marca, não chama a função;
 *   E. recusas sem escrita: título pago, sem permissão, lançamento que não
 *      cobre, motivo curto;
 *   F. função recusou: marca solta, mensagem da função;
 *   G. migration: travas e regra.
 */
import { registerHooks } from "node:module";
import { pathToFileURL, fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import path from "node:path";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const url = (arquivo: string) => pathToFileURL(path.join(AQUI, arquivo)).href;
registerHooks({
  resolve(especificador, contexto, proximo) {
    if (especificador === "@supabase/supabase-js") return { url: url("_supabase-js-falso-com-tipos.mts"), shortCircuit: true };
    if (especificador === "next/server") return { url: url("_next-server-falso-com-tipos.mts"), shortCircuit: true };
    if (especificador === "@/lib/supabase/client") return { url: url("_supabase-falso.mts"), shortCircuit: true };
    return proximo(especificador, contexto);
  }
});

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://exemplo.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon";

const { falso } = await import("./_supabase-falso.mts");
const regras = await import("../../src/features/cobrancas/lib/troca-recebimento-faturado.ts");
const rota = await import("../../src/app/api/cobrancas/trocar-forma-recebimento/route.ts");

let falhas = 0;
function confere(nome: string, ok: boolean, detalhe?: unknown) {
  console.log(`${ok ? "ok    " : "FALHOU"}  ${nome}${ok || detalhe === undefined ? "" : `  -> ${JSON.stringify(detalhe)}`}`);
  if (!ok) falhas++;
}

// O 26187 como está no banco em 16/12/2026.
const FATURADA = {
  id: "7df1a01b-d9bf-4c26-b995-8049c1b2737e",
  id_int: 26187,
  id_cliente: 24456,
  id_pagamento: "26187-A",
  valor: 4345,
  status: "A_VENCER",
  confirmado: false,
  paid_at: null as string | null,
  data_confirmacao: null,
  tipo_cobranca: "E-FATURADO",
  reserva_estado: null,
  id_pendencia: null,
  motivo_troca: null as string | null,
  chave_reenvio: null,
  id_troca_frete: null
};
const AJUSTE = {
  id: 775, id_cliente: 24456, valor: 4345, tipo: "CREDITO", origem: "AJUSTE", tipo_evento: null, id_pendencia: null,
  id_movimento_ref: null, observacao: "PERMUTA POR INGRESSOS NO VALOR TOTAL DE 7.200,00", created_at: "2026-12-16T15:15:21Z", cancelado: false
};
const PENDENCIA_26796 = {
  id: 767, id_cliente: 24456, valor: 15.64, tipo: "CREDITO", origem: "SISTEMA", tipo_evento: "ABERTURA", id_pendencia: 38,
  id_movimento_ref: null, observacao: "Abertura de pendência por alteração de proposta paga.", created_at: "2026-12-16T13:59:39Z", cancelado: false
};
const NOTA = [{ numero_nf: "49017", status: "AUTORIZADA", ambiente: "producao" }];
const TITULO_ABERTO = {
  id: "t0000000-0000-0000-0000-000000000001", id_int: 26187, id_pagamento: "26187-A", is_faturado: true, parcela: 1, total_parcelas: 1,
  valor: 4345, vencimento: "2026-12-24", status: "A_VENCER", paid_at: null as string | null, deposito_conta: false, id_boleto_c6: "01KXC6CODIGO", id_empresa: 1
};

function prepararBanco(opcoes: {
  faturada?: Record<string, unknown>;
  titulos?: unknown[];
  movimentos?: unknown[];
  usuario?: Record<string, unknown>;
  perfil?: string[] | null;
  marcou?: boolean;
  rpc?: { data: unknown; error: { message: string } | null };
} = {}) {
  const f = { ...FATURADA, ...(opcoes.faturada ?? {}) };
  falso.zerar();
  falso.responder("usuarios:select", {
    data: { id_perfil: opcoes.perfil ? 9 : null, id_empresa: 1, is_super_adm: true, is_admin: true, nome_usuario: "Financeiro Teste", ...(opcoes.usuario ?? {}) },
    error: null
  });
  if (opcoes.perfil) falso.responder("perfis:select", { data: { permissoes: opcoes.perfil }, error: null });
  falso.responder("pagamentos_v2:select", { data: Object.assign([f], f), error: null });
  falso.responder("pagamentos_v2:update", { data: opcoes.marcou === false ? [] : [{ id: f.id }], error: null });
  falso.responder("propostas:select", {
    data: { id_int: 26187, status_interno: "ENTREGUE", is_prd_aprovado: true, is_avulso: false, empresa: "IDEAL GRÁFICA EXPRESSA EIRELI", vendedor: "X" },
    error: null
  });
  falso.responder("notas_fiscais:select", { data: NOTA, error: null });
  falso.responder("boletos:select", { data: opcoes.titulos ?? [], error: null });
  falso.responder("movimento_credito:select", { data: opcoes.movimentos ?? [AJUSTE, PENDENCIA_26796], error: null });
  falso.responder("modelos_cobranca:select", { data: [], error: null });
  falso.responder("propostas_chat:insert", { data: null, error: null });
  falso.responder("rpc:fin_troca_recebimento_faturado", opcoes.rpc ?? { data: { id: "n0000000-0000-0000-0000-000000000002", id_pagamento: "26187-B", titulos_baixados: 0 }, error: null });
}

type ChamadaRede = { url: string; body: string };
let rede: ChamadaRede[] = [];
function fetchFalso(resposta: { status?: number; corpo?: unknown } | "REDE") {
  rede = [];
  globalThis.fetch = (async (u: string, init?: RequestInit) => {
    rede.push({ url: String(u), body: String(init?.body ?? "") });
    if (resposta === "REDE") throw new TypeError("fetch failed");
    return new Response(JSON.stringify(resposta.corpo ?? {}), { status: resposta.status ?? 200 });
  }) as typeof fetch;
}

const BASE = "http://localhost/api/cobrancas/trocar-forma-recebimento";

async function consultar() {
  const r = await rota.GET(new Request(`${BASE}?id=${FATURADA.id}`, { headers: { authorization: "Bearer token-de-teste" } }));
  return { status: r.status, json: (await r.json()) as Record<string, any> };
}

async function trocar(corpo: Record<string, unknown> = {}) {
  const r = await rota.POST(
    new Request(BASE, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer token-de-teste" },
      body: JSON.stringify({ id: FATURADA.id, tipo: "E-CREDITO", id_movimento: 775, motivo: "cliente paga com permuta por ingressos", ...corpo })
    })
  );
  const json = (await r.json()) as Record<string, any>;
  const chamadas = falso.chamadas;
  const p = (c: (typeof chamadas)[number]) => (c.payload ?? {}) as Record<string, unknown>;
  const ordem = (pred: (c: (typeof chamadas)[number]) => boolean) => chamadas.findIndex(pred);
  return {
    status: r.status,
    json,
    rpc: chamadas.find((c) => c.tabela === "rpc:fin_troca_recebimento_faturado"),
    posMarca: ordem((c) => c.tabela === "pagamentos_v2" && c.op === "update" && String(p(c).motivo_troca ?? "").startsWith("TROCA EM ANDAMENTO")),
    posRpc: ordem((c) => c.tabela === "rpc:fin_troca_recebimento_faturado"),
    posTituloCancelado: ordem((c) => c.tabela === "boletos" && c.op === "update" && p(c).status === "CANCELADO"),
    soltouMarca: chamadas.some((c) => c.tabela === "pagamentos_v2" && c.op === "update" && p(c).motivo_troca === null),
    escritas: chamadas.filter((c) => c.op !== "select" && !c.tabela.startsWith("rpc:")),
    gravouProposta: chamadas.some((c) => (c.tabela === "propostas" || c.tabela === "notas_fiscais") && c.op !== "select"),
    insertCobranca: chamadas.some((c) => c.tabela === "pagamentos_v2" && c.op === "insert"),
    historico: chamadas.filter((c) => c.tabela === "propostas_chat" && c.op === "insert").map((c) => String(((c.payload as Record<string, unknown>[])[0] ?? {}).mensagem ?? ""))
  };
}

// ── A. regras puras ─────────────────────────────────────────────────────────
console.log("== A. regras puras");
confere("E-Faturado A_VENCER aceita", regras.cobrancaAceitaTrocaDeRecebimento({ tipo_cobranca: "E-FATURADO", status: "A_VENCER" }));
confere("E-Faturado VENCIDO aceita", regras.cobrancaAceitaTrocaDeRecebimento({ tipo_cobranca: "E-Faturado", status: "VENCIDO" }));
confere("E-Faturado pago NÃO", !regras.cobrancaAceitaTrocaDeRecebimento({ tipo_cobranca: "E-FATURADO", status: "PAID", paid_at: "2026-12-01" }));
confere("E-Faturado cancelado NÃO", !regras.cobrancaAceitaTrocaDeRecebimento({ tipo_cobranca: "E-FATURADO", status: "CANCELADO" }));
for (const tipo of ["PIX", "BOLETO", "E-PERMUTA", "E-AMOSTRA", "E-RETRABALHO", "E-CREDITO"]) {
  confere(`${tipo} NÃO é origem desta troca`, !regras.cobrancaAceitaTrocaDeRecebimento({ tipo_cobranca: tipo, status: "A_VENCER" }));
}
const recusas = regras.RECUSAS_DA_TROCA_DE_RECEBIMENTO;
confere(
  "recusas: sem nota, sem produção, sem título em aberto; o resto fica",
  !recusas.includes("NOTA_AUTORIZADA") && !recusas.includes("PRODUCAO_ATIVA") && !recusas.includes("TITULO_EM_ABERTO") &&
    ["COBRANCA_RECEBIDA", "TITULO_LIQUIDADO", "VINCULO_AMBIGUO", "CREDITO_CONSUMIDO"].every((c) => recusas.includes(c as never)),
  recusas
);
{
  const lista = [
    { ...TITULO_ABERTO, id: "a", id_pagamento: "26187-A" },
    { ...TITULO_ABERTO, id: "b", id_pagamento: "26187-B" },
    { ...TITULO_ABERTO, id: "c", id_pagamento: null }
  ];
  const so = regras.titulosDaCobranca(lista, "26187-A", false).map((t) => t.id).join(",");
  const comLegado = regras.titulosDaCobranca(lista, "26187-A", true).map((t) => t.id).join(",");
  confere("títulos: só os da cobrança; legado só quando é dela", so === "a" && comLegado === "a,c", { so, comLegado });
  confere("título pago (parcial) recusa", regras.recusaPorTituloPago([{ ...TITULO_ABERTO, parcela: 1, total_parcelas: 3, paid_at: "2026-12-10" }])?.code === "TITULO_LIQUIDADO");
  confere("depósito não vai ao banco", !regras.tituloVaiAoBanco({ ...TITULO_ABERTO, deposito_conta: true }) && regras.tituloVaiAoBanco(TITULO_ABERTO));
}
{
  const { lancamentos, saldoAvulso } = regras.creditoAvulsoDoCliente([AJUSTE, PENDENCIA_26796] as never);
  confere("crédito avulso: só o ajuste #775, a pendência 38 (26796) fica fora", lancamentos.length === 1 && lancamentos[0].id === 775 && saldoAvulso === 4345, { lancamentos, saldoAvulso });
  const { cobrem, sugerido } = regras.lancamentosQueCobrem(lancamentos, 4345);
  confere("sugerido: o avulso de mesmo valor", sugerido === 775 && cobrem.length === 1);
  const usado = regras.creditoAvulsoDoCliente([
    AJUSTE,
    { ...AJUSTE, id: 800, tipo: "DEBITO", origem: "SISTEMA", tipo_evento: "USO_PEDIDO", id_movimento_ref: 775, valor: 1000, observacao: null }
  ] as never);
  confere("lançamento com débito apontando para ele: livre = valor − usado", usado.lancamentos[0]?.livre === 3345 && regras.lancamentosQueCobrem(usado.lancamentos, 4345).cobrem.length === 0, usado);
  const estornado = regras.creditoAvulsoDoCliente([AJUSTE, { ...AJUSTE, id: 801, tipo: "DEBITO", tipo_evento: "ESTORNO", id_movimento_ref: 775 }] as never);
  confere("lançamento estornado não aparece", estornado.lancamentos.length === 0);
  const aviso = regras.avisoDePermutaComCredito(lancamentos, 4345);
  confere("aviso da E-Permuta com crédito avulso de mesmo valor", Boolean(aviso && aviso.includes("R$") && aviso.includes("PERMUTA POR INGRESSOS") && aviso.includes("duas vezes")), aviso);
  confere("sem crédito de mesmo valor: sem aviso", regras.avisoDePermutaComCredito(lancamentos, 100) === null);
}
{
  const r = regras.recusaDaFuncaoDaTroca('TROCA_TITULO_PAGO: o título 1/1 (R$ 4345.00) da cobrança 26187-A consta pago. A troca não vale.');
  confere("recusa da função: código e 409", r?.code === "TROCA_TITULO_PAGO" && r.status === 409 && r.message.startsWith("A forma de recebimento não foi trocada"), r);
  confere("PERM vira 403", regras.recusaDaFuncaoDaTroca("PERM: sem permissão credito.usar")?.status === 403);
  confere("erro qualquer não é recusa", regras.recusaDaFuncaoDaTroca("connection reset") === null);
}

// ── B. GET ──────────────────────────────────────────────────────────────────
console.log("== B. GET (o 26187: nota autorizada, ENTREGUE, sem título)");
{
  prepararBanco();
  const { json } = await consultar();
  const tipos = (json.destinos ?? []).map((d: { tipo: string }) => d.tipo);
  confere("pode, apesar da NF-e 49017 e do ENTREGUE", json.pode === true && json.notaAutorizada === true, json);
  confere("destinos: E-Crédito e E-Permuta", tipos.join(",") === "E-CREDITO,E-PERMUTA", tipos);
  confere("lançamentos: só o #775, sugerido", json.credito?.sugerido === 775 && json.credito.lancamentos.map((l: { id: number }) => l.id).join(",") === "775", json.credito);
  confere("sem título em aberto", Array.isArray(json.titulosEmAberto) && json.titulosEmAberto.length === 0);
  confere("aviso da permuta presente", typeof json.avisoPermuta === "string");
  confere("GET não grava nada", falso.chamadas.every((c) => c.op === "select"));
}
{
  prepararBanco({ movimentos: [PENDENCIA_26796] });
  const { json } = await consultar();
  confere("só a pendência de outro pedido: E-Crédito some, com o motivo", json.pode === true && !json.destinos.some((d: { tipo: string }) => d.tipo === "E-CREDITO") && /pendências/.test(json.credito?.motivo ?? ""), json);
}

// ── C. POST feliz ───────────────────────────────────────────────────────────
console.log("== C. POST E-Crédito, sem título");
{
  prepararBanco();
  fetchFalso({ corpo: {} });
  const r = await trocar();
  const args = (r.rpc?.payload ?? {}) as Record<string, unknown>;
  confere("200 e a nova", r.status === 200 && r.json.success === true && r.json.nova?.id_pagamento === "26187-B", r.json);
  confere("marca antes da função", r.posMarca >= 0 && r.posRpc > r.posMarca, { marca: r.posMarca, rpc: r.posRpc });
  confere(
    "função com o lançamento #775, E-CREDITO, sem títulos",
    args.p_destino === "E-CREDITO" && args.p_id_movimento === 775 && Array.isArray(args.p_titulos_baixados) && (args.p_titulos_baixados as unknown[]).length === 0 && args.p_id_origem === FATURADA.id,
    args
  );
  confere("nada ao banco emissor", rede.length === 0, rede);
  confere("a rota não cria cobrança nem grava em propostas/notas (é a função)", !r.insertCobranca && !r.gravouProposta, r.escritas);
  confere("única escrita da rota: a marca", r.escritas.length === 1, r.escritas.map((c) => `${c.tabela}:${c.op}`));
}

console.log("== C2. POST E-Permuta, sem condição (permuta não tem prazo)");
{
  prepararBanco({ movimentos: [PENDENCIA_26796] });
  fetchFalso({ corpo: {} });
  const r = await trocar({ tipo: "E-PERMUTA", id_movimento: null, id_modelo_cobranca: undefined });
  const args = (r.rpc?.payload ?? {}) as Record<string, unknown>;
  confere("200 sem escolher condição", r.status === 200 && r.json.success === true, r.json);
  confere("função com E-PERMUTA, sem lançamento e sem condição", args.p_destino === "E-PERMUTA" && args.p_id_movimento === null && args.p_id_modelo_cobranca === null, args);
  confere("nenhum destino pede condição", regras.DESTINOS_DA_TROCA_DE_RECEBIMENTO.every((d) => !("exigeCondicao" in d)));
}
{
  prepararBanco({ movimentos: [AJUSTE, { ...AJUSTE, id: 780, tipo: "DEBITO", tipo_evento: "ESTORNO", id_movimento_ref: 775, observacao: "Estorno do movimento #775." }, PENDENCIA_26796] });
  const { json } = await consultar();
  confere(
    "26187 depois do estorno #780: sem E-Crédito, sem aviso de permuta (o crédito não existe mais)",
    json.pode === true && !json.destinos.some((d: { tipo: string }) => d.tipo === "E-CREDITO") && json.avisoPermuta == null && json.destinos.some((d: { tipo: string }) => d.tipo === "E-PERMUTA"),
    json
  );
}

// ── D. títulos em aberto ────────────────────────────────────────────────────
console.log("== D. título em aberto");
{
  prepararBanco({ titulos: [TITULO_ABERTO] });
  fetchFalso({ corpo: { success: true, canceladoNoC6: true } });
  const r = await trocar();
  const args = (r.rpc?.payload ?? {}) as Record<string, unknown>;
  confere("título vai ao banco pela rota cancelar-boleto-faturado", rede.length === 1 && rede[0].url.endsWith("/api/cobrancas/cancelar-boleto-faturado") && JSON.parse(rede[0].body).boletoId === TITULO_ABERTO.id, rede);
  confere("título sai da Carteira antes da função", r.posTituloCancelado > r.posMarca && r.posRpc > r.posTituloCancelado, r);
  confere("função recebe o título baixado", JSON.stringify(args.p_titulos_baixados) === JSON.stringify([TITULO_ABERTO.id]), args);
}
{
  prepararBanco({ titulos: [TITULO_ABERTO] });
  fetchFalso({ status: 409, corpo: { success: false, code: "RECUSA_DO_BANCO", message: "Título já baixado" } });
  const r = await trocar();
  confere("banco recusa: 409 TITULO_NAO_BAIXADO", r.status === 409 && r.json.code === "TITULO_NAO_BAIXADO", r.json);
  confere("banco recusa: função NÃO chamada, marca solta, título intacto", !r.rpc && r.soltouMarca && r.posTituloCancelado === -1);
  confere("banco recusa: Histórico registra", r.historico.some((m) => m.includes("não concluída") && m.includes("26187-A")), r.historico);
}

// ── E. recusas sem escrita ──────────────────────────────────────────────────
console.log("== E. recusas sem escrita");
async function semEscrita(nome: string, opcoes: Parameters<typeof prepararBanco>[0], corpo: Record<string, unknown>, status: number, codigo?: string) {
  prepararBanco(opcoes);
  fetchFalso({ corpo: {} });
  const r = await trocar(corpo);
  confere(
    `${nome}: ${status}${codigo ? ` ${codigo}` : ""}, sem escrita, sem função, nada ao banco`,
    r.status === status && (!codigo || r.json.code === codigo) && r.escritas.length === 0 && !r.rpc && rede.length === 0,
    { status: r.status, json: r.json, escritas: r.escritas.map((c) => `${c.tabela}:${c.op}`) }
  );
}
await semEscrita("título pago (parcial)", { titulos: [{ ...TITULO_ABERTO, total_parcelas: 2, paid_at: "2026-12-10T12:00:00Z", status: "PAID" }] }, {}, 409);
await semEscrita("sem conferencia.confirm", { usuario: { is_super_adm: false, is_admin: false }, perfil: ["credito.usar", "cobrancas.cancel"] }, {}, 403, "SEM_PERMISSAO");
await semEscrita("E-Crédito sem credito.usar", { usuario: { is_super_adm: false, is_admin: false }, perfil: ["conferencia.confirm", "propostas.view_all"] }, {}, 409, "DESTINO_NAO_PERMITIDO");
await semEscrita("lançamento que é pendência de outro pedido", {}, { id_movimento: 767 }, 409, "LANCAMENTO_NAO_PERMITIDO");
await semEscrita("motivo curto", {}, { motivo: "abc" }, 400);
await semEscrita("PIX como origem", { faturada: { tipo_cobranca: "PIX", status: "A_RECEBER" } }, {}, 409, "TIPO_NAO_ACEITO");
await semEscrita("já em troca", { faturada: { motivo_troca: "TROCA EM ANDAMENTO por X" } }, {}, 409, "TROCA_EM_ANDAMENTO");

// ── F. a função recusou ─────────────────────────────────────────────────────
console.log("== F. a função do banco recusou");
{
  prepararBanco({ rpc: { data: null, error: { message: "TROCA_CREDITO_INSUFICIENTE: o lançamento #775 tem R$ 0.00 livres e a cobrança é de R$ 4345.00" } } });
  fetchFalso({ corpo: {} });
  const r = await trocar();
  confere("409 com o código da função, marca solta", r.status === 409 && r.json.code === "TROCA_CREDITO_INSUFICIENTE" && r.soltouMarca, r.json);
}

// ── G. migration ────────────────────────────────────────────────────────────
console.log("== G. migration 20261216b");
{
  const sql = readFileSync(new URL("../../supabase/migrations/20261216b_troca_recebimento_faturado.sql", import.meta.url), "utf8");
  confere("função nova, sem or replace", /create function public\.fin_troca_recebimento_faturado\(/.test(sql) && !/create or replace function public\.fin_troca_recebimento_faturado/.test(sql));
  confere("security definer + search_path", sql.includes("security definer") && sql.includes("set search_path to 'public', 'pg_temp'"));
  confere("permissões: conferencia.confirm e credito.usar", sql.includes("cc__assert_permissao(v_uid, 'conferencia.confirm')") && sql.includes("cc__assert_permissao(v_uid, 'credito.usar')"));
  confere("exige a marca da troca", sql.includes("not like 'TROCA EM ANDAMENTO%'"));
  confere("título pago recusa; em aberto não baixado recusa", sql.includes("TROCA_TITULO_PAGO") && sql.includes("TROCA_TITULO_EM_ABERTO"));
  confere("consumo do lançamento escolhido, sem pendência", sql.includes("id_movimento_ref, motivo_evento") && sql.includes("v_mov.id_pendencia is not null") && sql.includes("and id_pendencia is null"));
  confere("não grava em propostas nem em notas_fiscais", !/update\s+public\.propostas/i.test(sql) && !/update\s+public\.notas_fiscais/i.test(sql) && !/conta_corrente_pendencias/.test(sql.split("$function$")[1] ?? ""));
  confere("ACL: sem PUBLIC e anon; authenticated e service_role", sql.includes("from public;") && sql.includes("from anon;") && sql.includes("to authenticated;") && sql.includes("to service_role;"));
  confere("descrição com (troca da <ref>), como o desfazer do E-Crédito espera", sql.includes("(troca da %s)"));
}

console.log("== H. migration 20261216c (E-Permuta sem condição)");
{
  const sql = readFileSync(new URL("../../supabase/migrations/20261216c_troca_recebimento_permuta_sem_condicao.sql", import.meta.url), "utf8");
  const ramo = sql.slice(sql.indexOf("v_rotulo := 'E-Permuta'"), sql.indexOf("end if;", sql.indexOf("v_rotulo := 'E-Permuta'")));
  confere("mesma assinatura, create or replace", sql.includes("create or replace function public.fin_troca_recebimento_faturado(") && sql.includes("p_id_modelo_cobranca uuid default null"));
  confere("não pede mais a condição", !sql.includes("escolha a condição de pagamento") && !sql.includes("modelos_cobranca") && !sql.includes("v_modelo"));
  confere("E-Permuta A_VENCER, vencimento nulo, condição nula", ramo.includes("'A_VENCER', 'E-PERMUTA'") && /null, v_origem\.obs_v2,\s*false, null, null, null,\s*null, null, null, null, null/.test(ramo), ramo);
  confere("E-Crédito igual ao de 20261216b", sql.includes("'USO_CREDITO_AVULSO'") && sql.includes("and id_pendencia is null"));
  confere("ACL repetida", sql.includes("from anon;") && sql.includes("to authenticated;"));
}

console.log(falhas === 0 ? "\nTODOS OS TESTES PASSARAM" : `\n${falhas} FALHA(S)`);
if (falhas > 0) process.exit(1);
