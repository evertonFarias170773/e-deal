/**
 * Rota POST /api/fiscal/faturado-fora (FATURAR PF, 23/12/2026), com o banco SIMULADO
 * no fetch: nada sai para a rede.
 *
 *   node --experimental-strip-types --import ./scripts/testes/_alias-hook.mjs \
 *        scripts/testes/faturado-fora-rota.test.mts
 *
 * Prova: número obrigatório; NF-e ou NFS-e autorizada de produção recusa e não
 * grava; cancelada, rascunho e homologação não recusam; falha ao ler as notas
 * recusa; marcar grava só as duas colunas e o Histórico; desfazer não olha nota.
 */
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

registerHooks({
  resolve(especificador, contexto, proximo) {
    const falso = especificador === "next/server" ? "_next-server-falso.mts" : especificador === "@/lib/supabase/server" ? "_supabase-server-falso.mts" : null;
    return falso ? { url: new URL(falso, import.meta.url).href, shortCircuit: true } : proximo(especificador, contexto);
  }
});

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://simulado.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "simulado";

type Linha = Record<string, unknown>;
type Cenario = { marcado?: boolean; pode?: boolean; nfe?: Linha[]; nfse?: Linha[]; notasFalham?: boolean };
let cenario: Cenario = {};
let escritas: Array<{ metodo: string; tabela: string; corpo: unknown }> = [];

globalThis.fetch = (async (entrada: RequestInfo | URL, init?: RequestInit) => {
  const pedido = entrada instanceof Request ? entrada : null;
  const url = new URL(String(pedido ? pedido.url : entrada));
  const metodo = String(init?.method ?? pedido?.method ?? "GET").toUpperCase();
  const cabecalhos = new Headers(init?.headers ?? pedido?.headers ?? {});
  const json = (corpo: unknown, status = 200) =>
    new Response(JSON.stringify(corpo), { status, headers: { "content-type": "application/json" } });
  if (url.pathname.startsWith("/auth/v1/user")) return json({ id: "uid-1", aud: "authenticated", email: "pessoa@simulado" });
  const tabela = url.pathname.replace("/rest/v1/", "");
  const objeto = /pgrst\.object/.test(cabecalhos.get("accept") ?? "");
  const linhas = (l: Linha[]) => json(objeto ? l[0] ?? null : l);
  if (metodo !== "GET") {
    const corpo = init?.body ? JSON.parse(String(init.body)) : null;
    escritas.push({ metodo, tabela, corpo });
    return tabela === "propostas" ? linhas([{ id_int: 1, ...(corpo as Linha) }]) : json(null, 201);
  }
  if (tabela === "usuarios") return linhas([{ id_perfil: 1, is_super_adm: false, is_admin: false, nome_usuario: "Pessoa" }]);
  if (tabela === "perfis") return linhas([{ permissoes: cenario.pode === false ? [] : ["propostas.release_nf"] }]);
  if (tabela === "propostas") {
    return linhas([{ id_int: 1, id_cliente: 2, faturado_fora_em: cenario.marcado ? "2026-12-01T10:00:00Z" : null, faturado_fora_por: null }]);
  }
  if (tabela === "notas_fiscais") return cenario.notasFalham ? json({ message: "fora do ar" }, 400) : linhas(cenario.nfe ?? []);
  if (tabela === "notas_servico") return linhas(cenario.nfse ?? []);
  throw new Error(`leitura inesperada: ${tabela}`);
}) as typeof fetch;

const { POST } = await import("../../src/app/api/fiscal/faturado-fora/route.ts");

async function chamar(corpo: Linha, c: Cenario = {}) {
  cenario = c;
  escritas = [];
  const r = await POST(
    new Request("http://local/api/fiscal/faturado-fora", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer simulado" },
      body: JSON.stringify({ id_int: 1, ...corpo })
    })
  );
  return { status: r.status, corpo: (await r.json()) as { success: boolean; message?: string }, escritas };
}

let falhas = 0;
async function caso(nome: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`ok     ${nome}`);
  } catch (erro) {
    falhas++;
    console.log(`FALHOU ${nome}\n       ${(erro as Error).message}`);
  }
}

const NFE = { numero_nf: "49291", status: "AUTORIZADA", ambiente: "producao", tipo_nota: "VENDA" };
const NFSE = { numero_nfse: "77", status: "AUTORIZADA", ambiente: "producao" };
const MARCAR = { marcar: true, numero_nota: "0123", motivo: "talão manual" };

await caso("sem número da nota: 400 e nada gravado", async () => {
  const r = await chamar({ marcar: true, numero_nota: "" });
  assert.deepEqual([r.status, r.escritas.length], [400, 0]);
});
await caso("sem a permissão: 403 e nada gravado", async () => {
  const r = await chamar(MARCAR, { pode: false });
  assert.deepEqual([r.status, r.escritas.length], [403, 0]);
});
await caso("NF-e autorizada: 409, diz qual, nada gravado", async () => {
  const r = await chamar(MARCAR, { nfe: [NFE] });
  assert.deepEqual([r.status, r.escritas.length], [409, 0]);
  assert.match(String(r.corpo.message), /já tem nota autorizada no Vibe \(NF-e 49291\)/);
});
await caso("NFS-e autorizada: 409, diz qual, nada gravado", async () => {
  const r = await chamar(MARCAR, { nfse: [NFSE] });
  assert.deepEqual([r.status, r.escritas.length], [409, 0]);
  assert.match(String(r.corpo.message), /NFS-e 77/);
});
await caso("falha ao ler as notas: 500 e nada gravado", async () => {
  const r = await chamar(MARCAR, { notasFalham: true });
  assert.deepEqual([r.status, r.escritas.length], [500, 0]);
});
await caso("cancelada, rascunho e homologação não impedem", async () => {
  const r = await chamar(MARCAR, {
    nfe: [{ ...NFE, status: "CANCELADA" }, { ...NFE, status: "PENDENTE" }, { ...NFE, ambiente: "homologacao" }]
  });
  assert.equal(r.status, 200);
});
await caso("marcar grava só as duas colunas e uma linha no Histórico", async () => {
  const r = await chamar(MARCAR);
  assert.equal(r.status, 200);
  assert.deepEqual(r.escritas.map((e) => `${e.metodo} ${e.tabela}`), ["PATCH propostas", "POST propostas_chat"]);
  assert.deepEqual(Object.keys(r.escritas[0].corpo as Linha).sort(), ["faturado_fora_em", "faturado_fora_por"]);
  const mensagem = String((r.escritas[1].corpo as Linha[])[0].mensagem);
  assert.match(mensagem, /FATURADO FORA DO VIBE por Pessoa — nota nº 123 — talão manual/);
  assert.match(mensagem, /O Vibe não vai emitir nota para este pedido/);
});
await caso("desfazer limpa as duas colunas, mesmo com nota autorizada", async () => {
  const r = await chamar({ marcar: false }, { marcado: true, nfe: [NFE] });
  assert.equal(r.status, 200);
  assert.deepEqual(r.escritas[0].corpo, { faturado_fora_em: null, faturado_fora_por: null });
});
await caso("já marcado: idempotente, preserva a marca antiga", async () => {
  const r = await chamar(MARCAR, { marcado: true });
  assert.deepEqual([r.status, r.escritas.length], [200, 0]);
});

console.log(falhas ? `\n${falhas} FALHA(S)` : "\ntudo certo");
process.exitCode = falhas ? 1 : 0;
