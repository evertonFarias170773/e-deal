/**
 * GET /api/fretes-manuais/anexo?id=<fretes_manuais.id> — link curto (60 s)
 * para abrir o anexo da cotação de um frete manual já gravado (20/12/2026).
 *
 * A sessão do usuário lê o lançamento (RLS de `fretes_manuais`); só então a
 * service role assina o link do bucket privado.
 */
import { NextResponse, type NextRequest } from "next/server";
import { BUCKET_ANEXO_FRETE_MANUAL } from "@/features/orcamentos/lib/frete-manual";
import { abrirSessao, clienteDoBucket, recusa } from "@/features/orcamentos/lib/rota-frete-manual.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const sessao = await abrirSessao(request);
  if (!sessao.ok) return sessao.resposta;

  const id = Number(request.nextUrl.searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) return recusa("Lançamento inválido.", 400, "ID");

  const { data: lancamento, error } = await sessao.supabase
    .from("fretes_manuais")
    .select("anexo_caminho, anexo_nome")
    .eq("id", id)
    .maybeSingle<{ anexo_caminho: string | null; anexo_nome: string | null }>();
  if (error) return recusa("Não foi possível ler o frete manual.", 500, "LEITURA");
  if (!lancamento?.anexo_caminho) return recusa("Este frete manual não tem anexo.", 404, "SEM_ANEXO");

  const bucket = clienteDoBucket();
  if (!bucket) return recusa("Anexo indisponível no momento.", 500, "ENV");

  const { data, error: erroLink } = await bucket.storage
    .from(BUCKET_ANEXO_FRETE_MANUAL)
    .createSignedUrl(lancamento.anexo_caminho, 60, { download: lancamento.anexo_nome || true });
  if (erroLink || !data) return recusa("Não foi possível abrir o anexo.", 500, "STORAGE");
  return NextResponse.json({ success: true, url: data.signedUrl });
}
