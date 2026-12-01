/**
 * POST /api/v1/site/frete — cotação de frete do site de vendas (01/12/2026).
 * Pública, sem login e sem credencial. Não grava nada além do contador do
 * limite. Contrato em docs/api/site-frete.md.
 */
import { NextResponse } from "next/server";
import { criarClientServiceRole, ipDaRequisicao } from "@/features/cadastros/services/cadastro-online.server";
import { lerEntrada } from "@/features/site/lib/frete-site";
import { cotarFreteDoSite, dentroDoLimiteDoIp, LIMITE_GLOBAL, LIMITE_IP } from "@/features/site/services/frete-site.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const TAMANHO_MAXIMO = 10_000;
const CABECALHOS = {
  "Cache-Control": "no-store",
  // Sem credencial nenhuma: qualquer origem pode chamar; quem segura é o limite.
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Expose-Headers": "Retry-After"
};

function responder(body: unknown, status = 200, extra: Record<string, string> = {}) {
  return NextResponse.json(body, { status, headers: { ...CABECALHOS, ...extra } });
}

function limite(segundos: number) {
  return responder({ ok: false, codigo: "LIMITE", erro: "Muitas cotações. Tente de novo em alguns minutos." }, 429, {
    "Retry-After": String(segundos)
  });
}

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CABECALHOS });
}

export async function POST(request: Request) {
  const service = criarClientServiceRole();
  if (!service) return responder({ ok: false, codigo: "INDISPONIVEL", erro: "Cotação indisponível no momento." }, 503);

  try {
    if (!(await dentroDoLimiteDoIp(service, ipDaRequisicao(request)))) return limite(LIMITE_IP.segundos);

    let corpo: unknown;
    try {
      const texto = await request.text();
      if (texto.length > TAMANHO_MAXIMO) throw new Error("corpo grande");
      corpo = JSON.parse(texto);
    } catch {
      return responder({ ok: false, codigo: "DADOS_INVALIDOS", erro: "Corpo inválido." }, 400);
    }
    const entrada = lerEntrada(corpo);
    if (!entrada.ok) return responder({ ok: false, codigo: "DADOS_INVALIDOS", erro: entrada.erro }, 400);

    const r = await cotarFreteDoSite(service, entrada.valor);
    if (r.tipo === "limite") return limite(LIMITE_GLOBAL.segundos);
    if (r.tipo === "recusado") return responder({ ok: false, codigo: "RECUSADO", erro: r.erro }, 422);
    return responder({ ok: true, ...r.resposta });
  } catch (erro) {
    console.error("[site-frete]", erro instanceof Error ? erro.message : erro);
    return responder({ ok: false, codigo: "INDISPONIVEL", erro: "Cotação indisponível no momento." }, 503);
  }
}
