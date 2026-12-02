/**
 * GET /api/orcamentos/pedido-do-site/{id_int} — quadro "Pedido do site" da proposta (02/12/2026).
 * Devolve { success, pedido: null } quando a proposta não veio do site.
 */
import { NextResponse } from "next/server";
import { criarClientServiceRole } from "@/features/cadastros/services/cadastro-online.server";
import { pedidoDoSite, propostaVisivel, usuarioDoVibe } from "@/features/site/services/pedido-do-site-vibe.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, contexto: { params: Promise<{ id_int: string }> }) {
  const idInt = Number((await contexto.params).id_int);
  if (!Number.isInteger(idInt) || idInt <= 0) return NextResponse.json({ success: false, message: "Proposta inválida." }, { status: 400 });

  const usuario = await usuarioDoVibe(request);
  if (!usuario.ok) return usuario.resposta;
  if (!(await propostaVisivel(usuario.supabase, idInt))) {
    return NextResponse.json({ success: false, message: "Proposta não encontrada." }, { status: 404 });
  }

  const service = criarClientServiceRole();
  if (!service) return NextResponse.json({ success: false, message: "Erro interno no servidor." }, { status: 500 });
  try {
    return NextResponse.json({ success: true, pedido: await pedidoDoSite(service, idInt) }, { headers: { "Cache-Control": "no-store" } });
  } catch (erro) {
    console.error("[pedido-do-site]", erro instanceof Error ? erro.message : erro);
    return NextResponse.json({ success: false, message: "Não foi possível ler o pedido do site." }, { status: 500 });
  }
}
