/**
 * GET /api/contas-a-pagar/anexos/[anexoId] — link assinado de 60 segundos para abrir/baixar um anexo
 * do título (Contas a Pagar, P4, 10/12/2026).
 *
 * Sem "Visualizar Contas a Pagar" a resposta é 403, antes de olhar o anexo. Com ela, a SESSÃO lê a
 * linha (RLS); sem a linha, 404. Anexo removido continua abrindo para quem tem a permissão: o
 * histórico do título mostra o que existiu.
 */

import { NextResponse, type NextRequest } from "next/server";
import { ANEXO_CP_BUCKET } from "@/features/contas-a-pagar/lib/anexos";
import { abrirSessao, clienteServicoAnexos, recusa, temPermissao } from "@/features/contas-a-pagar/lib/rota-cp.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VALIDADE_SEGUNDOS = 60;

export async function GET(request: NextRequest, contexto: { params: Promise<{ anexoId: string }> }) {
  const sessao = await abrirSessao(request);
  if (!sessao.ok) return sessao.resposta;

  if (!(await temPermissao(sessao.supabase, "contas_pagar.view"))) {
    return recusa("Sem permissão para ver anexos do Contas a Pagar.", 403, "SEM_PERMISSAO");
  }

  const anexoId = Number((await contexto.params).anexoId);
  if (!Number.isInteger(anexoId) || anexoId <= 0) return recusa("Anexo inválido.", 400, "ID");

  const { data: anexo, error } = await sessao.supabase
    .from("cp_anexos")
    .select("caminho, nome_arquivo")
    .eq("id", anexoId)
    .maybeSingle();
  if (error) console.error("[api/contas-a-pagar/anexos] ler:", error.code, error.message);
  if (!anexo) return recusa("Anexo não encontrado ou sem acesso.", 404, "NAO_ENCONTRADO");

  const servico = clienteServicoAnexos();
  if (!servico) return recusa("Anexos indisponíveis no momento.", 500, "ENV");

  const download = request.nextUrl.searchParams.get("baixar") === "1" ? anexo.nome_arquivo : undefined;
  const { data, error: errUrl } = await servico.storage
    .from(ANEXO_CP_BUCKET)
    .createSignedUrl(anexo.caminho, VALIDADE_SEGUNDOS, download ? { download } : undefined);
  if (errUrl || !data) {
    console.error("[api/contas-a-pagar/anexos] assinar:", errUrl?.message);
    return recusa("Não foi possível gerar o link.", 500, "STORAGE");
  }
  return NextResponse.json({ success: true, url: data.signedUrl, validade: VALIDADE_SEGUNDOS });
}
