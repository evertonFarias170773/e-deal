/** PATCH /api/chamados/[id] — muda o status. Corpo: { status }. Só o GESTOR (rota e RLS). */
import { NextResponse, type NextRequest } from "next/server";
import { abrirContexto, recusa } from "@/features/chamados/lib/rota.server";
import { STATUS_CHAMADO, type StatusChamado } from "@/features/chamados/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(request: NextRequest, contexto: { params: Promise<{ id: string }> }) {
  const aberto = await abrirContexto(request);
  if (!aberto.ok) return aberto.resposta;
  if (aberto.ctx.papel !== "GESTOR") return recusa("Só quem cuida dos chamados muda o status.", 403, "SEM_PERMISSAO");

  const id = Number((await contexto.params).id);
  if (!Number.isSafeInteger(id) || id <= 0) return recusa("Chamado inválido.", 400, "ID");
  const corpo = (await request.json().catch(() => null)) as { status?: unknown } | null;
  const status = STATUS_CHAMADO.find((s) => s === corpo?.status) as StatusChamado | undefined;
  if (!status) return recusa("Status inválido.", 400, "STATUS");

  const { data, error } = await aberto.ctx.supabase.from("chamados").update({ status }).eq("id", id).select("id, status, status_em").maybeSingle();
  if (error) {
    // P0001: recusa dos gatilhos, já em português (chamado com tarefa não volta para Novo).
    if (error.code === "P0001") return recusa(error.message, 409, "RECUSADO");
    console.error("[api/chamados] status:", error.code);
    return recusa("Não foi possível mudar o status.", 500, "ERRO_BANCO");
  }
  if (!data) return recusa("Chamado não encontrado.", 404, "NAO_ENCONTRADO");
  return NextResponse.json({ success: true, chamado: data });
}
