/**
 * Remover vínculo de sócio: pedido em LIBERADO trava igual ao legado APROVADO (22/12/2026).
 *
 *   node --experimental-strip-types --import ./scripts/testes/_alias-hook.mjs \
 *        scripts/testes/vinculo-remocao-status.test.mts
 *
 * DUBLÊ: `fetch` falso que responde como o PostgREST, filtrando pelo status que a
 * consulta pediu. Nenhuma chamada sai daqui.
 */
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://exemplo.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon";

let statusDoPedido = "";
let pago = false;
globalThis.fetch = (async (entrada: RequestInfo | URL) => {
  const url = new URL(typeof entrada === "string" ? entrada : entrada instanceof URL ? entrada.href : entrada.url);
  const filtro = url.searchParams.get("status_interno");
  let linhas: unknown[] = [];
  if (url.pathname.endsWith("/propostas")) {
    const pedidos = filtro?.replace(/^in\.\(|\)$/g, "").split(",").map((s) => s.replace(/"/g, ""));
    linhas = !pedidos || pedidos.includes(statusDoPedido) ? [{ id: "1", id_int: 1 }] : [];
  } else if (url.pathname.endsWith("/pagamentos_v2")) {
    linhas = pago ? [{ id: "1" }] : [];
  }
  return new Response(JSON.stringify(linhas), { status: 200, headers: { "content-type": "application/json" } });
}) as typeof fetch;

const { checkVinculoRemovability } = await import("../../src/features/cadastros/services/cadastros.service.ts");

let falhas = 0;
async function confere(status: string, jaPago: boolean, esperado: boolean) {
  statusDoPedido = status;
  pago = jaPago;
  const r = await checkVinculoRemovability(10);
  const ok = r.blocked === esperado && !r.errorMessage;
  console.log(`${ok ? "ok    " : "FALHOU"}  ${status}${jaPago ? " (pago)" : ""} -> ${esperado ? "trava" : "libera"}${ok ? "" : `  ${JSON.stringify(r)}`}`);
  if (!ok) falhas++;
}

for (const s of ["APROVADO", "APROVADO / EM ARTE", "LIBERADO", "LIBERADO / EM ARTE", "REVISAO ATENDENTE", "EXPEDICAO", "ENTREGUE"]) {
  await confere(s, false, true);
}
for (const s of ["NOVO", "AGUARDANDO", "CANCELADO"]) await confere(s, false, false);
await confere("AGUARDANDO", true, true);

console.log(falhas ? `${falhas} FALHA(S)` : "TUDO OK");
process.exit(falhas ? 1 : 0);
