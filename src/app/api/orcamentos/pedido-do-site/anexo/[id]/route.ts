/**
 * GET /api/orcamentos/pedido-do-site/anexo/{id} — link de 60 s para abrir um anexo
 * que o cliente mandou pelo site (02/12/2026). Só para quem enxerga a proposta.
 */
import { NextResponse } from "next/server";
import { criarClientServiceRole } from "@/features/cadastros/services/cadastro-online.server";
import { linkDoAnexo, propostaVisivel, usuarioDoVibe } from "@/features/site/services/pedido-do-site-vibe.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, contexto: { params: Promise<{ id: string }> }) {
  const idAnexo = Number((await contexto.params).id);
  if (!Number.isInteger(idAnexo) || idAnexo <= 0) return NextResponse.json({ success: false, message: "Anexo inválido." }, { status: 400 });

  const usuario = await usuarioDoVibe(request);
  if (!usuario.ok) return usuario.resposta;

  const service = criarClientServiceRole();
  if (!service) return NextResponse.json({ success: false, message: "Erro interno no servidor." }, { status: 500 });

  const r = await linkDoAnexo(service, idAnexo);
  // Sem a proposta visível pela sessão, a mesma resposta de anexo inexistente.
  if (r.idInt === null || !(await propostaVisivel(usuario.supabase, r.idInt))) {
    return NextResponse.json({ success: false, message: "Anexo não encontrado." }, { status: 404 });
  }
  if (!r.url) {
    return NextResponse.json({ success: false, message: "O arquivo ainda não chegou ou não pôde ser aberto." }, { status: 409 });
  }
  return NextResponse.json({ success: true, url: r.url, validade: 60 }, { headers: { "Cache-Control": "no-store" } });
}
