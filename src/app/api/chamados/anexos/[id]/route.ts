/** GET /api/chamados/anexos/[id] — o print, para quem enxerga a conversa dele (RLS). */
import { NextResponse, type NextRequest } from "next/server";
import { abrirContexto, clienteDosPrints, recusa } from "@/features/chamados/lib/rota.server";
import { BUCKET_CHAMADOS } from "@/features/chamados/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, contexto: { params: Promise<{ id: string }> }) {
  const aberto = await abrirContexto(request);
  if (!aberto.ok) return aberto.resposta;
  const { id } = await contexto.params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return recusa("Print inválido.", 400, "ID");

  const { data } = await aberto.ctx.supabase.from("chamados_anexos").select("caminho, tipo_mime").eq("id", id).maybeSingle();
  if (!data) return recusa("Print não encontrado.", 404, "NAO_ENCONTRADO");

  const arquivo = await clienteDosPrints()?.storage.from(BUCKET_CHAMADOS).download(data.caminho as string);
  if (!arquivo?.data) return recusa("Print indisponível agora.", 502, "PRINT");
  return new NextResponse(await arquivo.data.arrayBuffer(), {
    headers: {
      "Content-Type": data.tipo_mime as string,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff"
    }
  });
}
