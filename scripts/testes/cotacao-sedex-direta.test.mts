/**
 * SEDEX cotado direto na API dos Correios, sem o n8n (23/12/2026).
 *
 *   node --experimental-strip-types --no-warnings --import ./scripts/testes/_alias-hook.mjs scripts/testes/cotacao-sedex-direta.test.mts
 *
 * SEM banco e SEM rede (o fetch é trocado aqui; as chaves são de mentira). Prova:
 *   1. o que vai aos Correios é o que o n8n mandava, cada API com a sua chave;
 *   2. a resposta vira o mesmo item do webhook (preço com milhar, prazo, texto);
 *   3. falha nunca vira R$ 0,00 e a chave não aparece em erro nem em log;
 *   4. acima de 30 kg não chama; prazo fora do ar não derruba o preço;
 *   5. a chave de reserva volta ao n8n; sem ela, no servidor, usa o caminho direto;
 *   6. a chave dos Correios só é lida em arquivo de servidor, e a rota exige sessão.
 */
import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";

registerHooks({
  resolve: (e, c, n) =>
    e === "server-only" ? { url: "data:text/javascript,", shortCircuit: true } : n(e === "next/server" ? "next/server.js" : e, c)
});

const CHAVE_PRECO = "cws-preco-de-mentira";
const CHAVE_PRAZO = "cws-prazo-de-mentira";
process.env.CORREIOS_2_SEDEX = CHAVE_PRECO;
process.env.CORREIOS_2_PRAZO = CHAVE_PRAZO;

const { cotarSedexNoServidor } = await import("../../src/features/orcamentos/services/cotacao-sedex.server.ts");
const { solicitarCotacaoSedex } = await import("../../src/features/orcamentos/services/frete.service.ts");
const { esquecerConfigFrete } = await import("../../src/features/orcamentos/services/config-frete.service.ts");
const { CONFIG_FRETE_PADRAO, configDasLinhas } = await import("../../src/features/orcamentos/lib/config-frete.ts");
const { CotacaoFalhouError, CotacaoSemValorError, fontesQueNaoCotaram } = await import("../../src/features/orcamentos/lib/cotacao-sem-valor.ts");

type Chamada = { url: string; auth: string; corpo: unknown };
type Resposta = { status?: number; json?: unknown; rede?: boolean };
let chamadas: Chamada[] = [];
let preco: Resposta;
let prazo: Resposta;
const registros: string[] = [];
for (const m of ["log", "warn", "error"] as const) {
  const original = console[m];
  console[m] = (...a: unknown[]) => {
    registros.push(a.map((x) => (x instanceof Error ? `${x.message} ${x.stack}` : String(x))).join(" "));
    if (m === "log") original(...a);
  };
}
globalThis.fetch = (async (url: unknown, init?: { headers?: Record<string, string>; body?: string }) => {
  const u = String(url);
  chamadas.push({ url: u, auth: init?.headers?.Authorization ?? "", corpo: init?.body ? JSON.parse(init.body) : null });
  const r = u.includes("/preco/") ? preco : u.includes("/prazo/") ? prazo : { json: { servico: "SEDEX", valor: 77, prazo: 4, texto_entrega: "n8n" } };
  if (r.rede) throw new TypeError("fetch failed");
  return new Response(JSON.stringify(r.json ?? {}), { status: r.status ?? 200 });
}) as never;
const bom = () => {
  chamadas = [];
  preco = { json: [{ coProduto: "03220", pcFinal: "1.090,92" }] };
  prazo = { json: { prazoEntrega: 2, entregaSabado: "N", entregaDomingo: "N" } };
};

// ── 1 e 2 ──
bom();
assert.deepEqual(await cotarSedexNoServidor({ peso: 2713.5, cep: "01310-100" }), [
  { servico: "SEDEX", valor: 1090.92, prazo: 2, texto_entrega: "Entrega de segunda à sexta" }
]);
const p = chamadas.find((c) => c.url.includes("/preco/"))!;
const z = chamadas.find((c) => c.url.includes("/prazo/"))!;
assert.equal(chamadas.length, 2);
assert.equal(p.url, "https://api.correios.com.br/preco/v1/nacional");
assert.equal(p.auth, `Bearer ${CHAVE_PRECO}`);
assert.deepEqual(p.corpo, {
  idLote: "1",
  parametrosProduto: [{
    coProduto: "03220", nuRequisicao: "1", cepOrigem: "90660130", cepDestino: "01310100", psObjeto: "2713.5",
    tpObjeto: "2", comprimento: "25", largura: "25", altura: "25", servicosAdicionais: [], vlDeclarado: "0"
  }]
});
assert.equal(z.url, "https://api.correios.com.br/prazo/v1/nacional/03220?cepOrigem=90660130&cepDestino=01310100");
assert.equal(z.auth, `Bearer ${CHAVE_PRAZO}`);
for (const [sab, dom, texto] of [["S", "N", "Entrega de segunda à sábado"], ["S", "S", "Entrega de segunda à domingo"]]) {
  bom();
  prazo = { json: { prazoEntrega: 1, entregaSabado: sab, entregaDomingo: dom } };
  assert.equal((await cotarSedexNoServidor({ peso: 500, cep: "80010000" }))[0].texto_entrega, texto);
}

// ── 3 ──
const erroDe = async (f: () => Promise<unknown>) => f().then(() => null, (e: Error) => e);
const casos: Array<[string, Resposta, boolean]> = [
  ["Correios recusam a chave", { status: 403, json: { msgs: ["GTW-012: Acesso não autorizado."] } }, true],
  ["item com erro", { json: [{ coProduto: "03220", txErro: "ERP-009: CEP de destino inválido" }] }, true],
  ["resposta sem preço", { json: [{ coProduto: "03220" }] }, true],
  ["erro interno dos Correios", { status: 503, json: {} }, false],
  ["muitas consultas", { status: 429, json: {} }, false],
  ["rede", { rede: true }, false]
];
for (const [nome, resposta, recusou] of casos) {
  bom();
  preco = resposta;
  const e = await erroDe(() => cotarSedexNoServidor({ peso: 1000, cep: "01310100" }));
  assert.ok(e, nome);
  assert.equal(e instanceof CotacaoFalhouError, recusou, nome);
  assert.equal(fontesQueNaoCotaram([{ fonte: "SEDEX", erro: e }])[0], `Correios (SEDEX/PAC): ${recusou ? "falha na cotação" : "não respondeu"}`, nome);
}
bom();
delete process.env.CORREIOS_2_SEDEX;
assert.ok((await erroDe(() => cotarSedexNoServidor({ peso: 1000, cep: "01310100" }))) instanceof CotacaoFalhouError, "sem a chave de preço");
assert.equal(chamadas.length, 0, "sem a chave não chama os Correios");
process.env.CORREIOS_2_SEDEX = CHAVE_PRECO;

// ── 4 ──
bom();
assert.deepEqual(await cotarSedexNoServidor({ peso: 30001, cep: "01310100" }), []);
assert.equal(chamadas.length, 0, "acima de 30 kg não chama");
for (const r of [{ rede: true }, { status: 403, json: {} }, { json: {} }] as Resposta[]) {
  bom();
  prazo = r;
  assert.deepEqual(await cotarSedexNoServidor({ peso: 1000, cep: "01310100" }), [{ servico: "SEDEX", valor: 1090.92, prazo: undefined, texto_entrega: "" }]);
}

// ── 5 ──
const cliente = (reserva?: boolean) => ({
  from: () => ({
    select: async () => ({
      data: [
        { chave: "correios.sedex", ativo: true, margem_percentual: null },
        ...(reserva === undefined ? [] : [{ chave: "sedex.via_n8n", ativo: reserva, margem_percentual: null }])
      ],
      error: null
    })
  })
}) as never;
const cotar = async (reserva: boolean | undefined, peso = 18000) => {
  bom();
  esquecerConfigFrete();
  return solicitarCotacaoSedex({ peso, cep: "01310100" }, { supabase: cliente(reserva), cotarSedexDireto: cotarSedexNoServidor });
};
assert.equal(CONFIG_FRETE_PADRAO.sedexViaN8n, false);
assert.equal(configDasLinhas([{ chave: "sedex.via_n8n", ativo: true, margem_percentual: null }]).azulViaN8n, false, "uma reserva não liga a outra");
assert.equal(configDasLinhas([{ chave: "azul.via_n8n", ativo: true, margem_percentual: null }]).sedexViaN8n, false);
for (const reserva of [undefined, false]) {
  const [card] = await cotar(reserva);
  assert.deepEqual([card.transportadora, card.servico, card.valor, card.prazo, card.volumes, card.pesoUsado], ["Correios SEDEX", "SEDEX", 1090.92, "2 dias úteis", 1, 18000]);
  assert.ok(chamadas.every((c) => c.url.startsWith("https://api.correios.com.br/")));
}
assert.equal((await cotar(true))[0].valor, 77);
assert.deepEqual(chamadas.map((c) => [c.url.endsWith("/webhook/sedex_vibe"), c.auth, c.corpo]), [[true, "", { peso: "18000", cep: "01310100", vol: 1 }]]);
for (const reserva of [false, true]) {
  assert.deepEqual(await cotar(reserva, 31000), []);
  assert.equal(chamadas.length, 0, "31 kg não chama ninguém");
}
bom();
esquecerConfigFrete();
preco = { json: [{ pcFinal: "0,00" }] };
assert.ok((await erroDe(() => solicitarCotacaoSedex({ peso: 1000, cep: "01310100" }, { supabase: cliente(false), cotarSedexDireto: cotarSedexNoServidor }))) instanceof CotacaoSemValorError, "zero não vira card");
esquecerConfigFrete();
assert.match(String(await erroDe(() => solicitarCotacaoSedex({ peso: 1000, cep: "01310100" }, { supabase: cliente(false) }))), /cotarSedexDireto/);

assert.equal(registros.some((r) => r.includes("de-mentira")), false, "a chave não aparece em log");

// ── 6 ──
const leem = execSync("grep -rlE 'CORREIOS_2_(SEDEX|PRAZO)' src", { encoding: "utf8" }).trim().split("\n");
assert.deepEqual(leem, ["src/features/orcamentos/services/cotacao-sedex.server.ts"]);
assert.match(readFileSync(leem[0], "utf8"), /^import "server-only";/);
const { POST } = await import("../../src/app/api/frete/sedex/route.ts");
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://exemplo.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon";
bom();
assert.equal((await POST(new Request("http://x/api/frete/sedex", { method: "POST", body: "{}" }))).status, 401);
assert.equal(chamadas.length, 0);
for (const arquivo of ["src/features/maestro/core/agent/maestro-agent-frete.server.ts", "src/features/maestro/core/simple/maestro-simple-engine.ts"]) {
  assert.match(readFileSync(arquivo, "utf8"), /cotarSedexDireto: cotarSedexNoServidor/, arquivo);
}

console.log("cotacao-sedex-direta.test.mts: ok");
process.exit(0);
