import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { clienteServicoAutomacao, executarRodada } from "@/features/contas-a-pagar/lib/nfe-rodada.server";

/**
 * POST /api/contas-a-pagar/nfe-recebidas/rodada — uma rodada das NF-e recebidas pela Focus (Contas a
 * Pagar, etapa 2, 11/12/2026). Ver lib/nfe-rodada.server.
 *
 * Chamada de hora em hora (agendador externo) com o cabeçalho x-cp-nfe-rodada-segredo. Sem parâmetro:
 * só roda para as empresas LIGADAS em Configurações → Contas a Pagar. Tudo desligado: responde vazio.
 *
 * Variáveis: CP_NFE_RODADA_SEGREDO (sem ela, 503), SUPABASE_SERVICE_ROLE_KEY, NEXT_PUBLIC_SUPABASE_URL e
 * o token de produção da Focus de cada empresa ligada (FOCUS_TOKEN_PRODUCAO_IDEAL ou
 * FACUS_TOKEN_PRODUCAO_IDEAL, FOCUS_TOKEN_PRODUCAO_BIRO, FOCUS_TOKEN_PRODUCAO_E3).
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

function segredoConfere(recebido: string, esperado: string): boolean {
  const a = createHash("sha256").update(recebido, "utf8").digest();
  const b = createHash("sha256").update(esperado, "utf8").digest();
  return timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  const esperado = String(process.env.CP_NFE_RODADA_SEGREDO ?? "").trim();
  if (!esperado) return NextResponse.json({ success: false, error: "Rodada das notas recebidas não configurada." }, { status: 503 });
  const recebido = String(request.headers.get("x-cp-nfe-rodada-segredo") ?? "").trim();
  if (!recebido || !segredoConfere(recebido, esperado)) {
    return NextResponse.json({ success: false, error: "Não autorizado." }, { status: 401 });
  }
  const servico = clienteServicoAutomacao();
  if (!servico) return NextResponse.json({ success: false, error: "Chave de serviço ausente no servidor." }, { status: 503 });

  const inicio = Date.now();
  try {
    const empresas = await executarRodada(servico);
    console.log("[cp-nfe-rodada]", JSON.stringify({ ms: Date.now() - inicio, empresas: empresas.map((e) => ({ id: e.empresa_id, situacao: e.situacao, listadas: e.listadas, ciencia: e.ciencia, importacao: e.importacao })) }));
    return NextResponse.json({ success: true, empresas });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("[cp-nfe-rodada] erro:", msg);
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
