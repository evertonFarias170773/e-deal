/**
 * Respostas das rotas /api/v1/site/conta/* (02/12/2026). Mesmo formato da rota
 * de frete: { ok, codigo, erro }. Sem cookie: a sessão vai no cabeçalho
 * Authorization, então o CORS pode ficar aberto.
 */
import { NextResponse } from "next/server";

export const CABECALHOS_CONTA = {
  "Cache-Control": "no-store",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Expose-Headers": "Retry-After"
};

export function responderConta(body: unknown, status = 200, extra: Record<string, string> = {}) {
  return NextResponse.json(body, { status, headers: { ...CABECALHOS_CONTA, ...extra } });
}

export function erroConta(status: number, codigo: string, erro: string, extra: Record<string, unknown> = {}) {
  return responderConta({ ok: false, codigo, erro, ...extra }, status);
}

export function limiteConta(segundos: number) {
  return responderConta(
    { ok: false, codigo: "LIMITE", erro: "Muitas tentativas. Tente de novo em alguns minutos." },
    429,
    { "Retry-After": String(segundos) }
  );
}

export const indisponivelConta = () => erroConta(503, "INDISPONIVEL", "Acesso indisponível no momento.");

export function opcoesConta() {
  return new NextResponse(null, { status: 204, headers: CABECALHOS_CONTA });
}

/** Corpo JSON de até 2.000 caracteres, ou null. */
export async function lerCorpoConta(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const texto = await request.text();
    if (texto.length > 2000) return null;
    const corpo = JSON.parse(texto);
    return corpo && typeof corpo === "object" && !Array.isArray(corpo) ? (corpo as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
