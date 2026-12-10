/**
 * POST /api/contas-a-pagar/titulos/[id]/anexos/preparar — link de envio assinado para um anexo do
 * título (Contas a Pagar, P4, 10/12/2026).
 *
 * Corpo: { nome, tipo, tamanho }
 *
 * O arquivo vai do navegador direto para o bucket privado contas-pagar-anexos (a Vercel não aceita
 * corpo grande numa rota). Antes de assinar, a SESSÃO precisa ter "Lançar Contas a Pagar" e
 * enxergar o título (RLS), e o título não pode estar cancelado. O registro do anexo é feito depois
 * pela RPC cp_anexo_registrar, que confere se o arquivo chegou ao bucket.
 */

import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { ANEXO_CP_BUCKET, ANEXO_CP_MAX_BYTES, ANEXO_CP_MIMES, mimeDoArquivo } from "@/features/contas-a-pagar/lib/anexos";
import { abrirSessao, clienteServicoAnexos, recusa, temPermissao } from "@/features/contas-a-pagar/lib/rota-cp.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, contexto: { params: Promise<{ id: string }> }) {
  const sessao = await abrirSessao(request);
  if (!sessao.ok) return sessao.resposta;

  const id = Number((await contexto.params).id);
  if (!Number.isInteger(id) || id <= 0) return recusa("Título inválido.", 400, "ID");

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return recusa("Dados inválidos.", 400, "PAYLOAD");
  }

  // P7: comprovante de pagamento pode ser enviado por quem tem "Registrar Pagamento (Baixa)"; o
  // registro dele é feito pela RPC da baixa (cp_baixa_registrar), que confere a mesma permissão.
  const comprovante = body.finalidade === "COMPROVANTE";
  const podeLancar = await temPermissao(sessao.supabase, "contas_pagar.lancar");
  const podeBaixar = comprovante && !podeLancar ? await temPermissao(sessao.supabase, "contas_pagar.baixar") : false;
  if (!podeLancar && !podeBaixar) {
    return recusa("Sem permissão para anexar no Contas a Pagar.", 403, "SEM_PERMISSAO");
  }
  const nome = String(body.nome ?? "");
  const mime = mimeDoArquivo(nome, String(body.tipo ?? ""));
  const tamanho = Number(body.tamanho);
  const extensao = ANEXO_CP_MIMES[mime];
  if (!extensao) return recusa("Só PDF, imagem (PNG, JPG, WEBP) ou XML.", 400, "TIPO");
  if (!Number.isFinite(tamanho) || tamanho <= 0 || tamanho > ANEXO_CP_MAX_BYTES) {
    return recusa("Cada arquivo pode ter até 15 MB.", 400, "TAMANHO");
  }

  const { data: titulo, error } = await sessao.supabase.from("cp_titulos").select("id, situacao").eq("id", id).maybeSingle();
  if (error) console.error("[api/contas-a-pagar/anexos/preparar] ler:", error.code, error.message);
  if (!titulo) return recusa("Título não encontrado ou sem acesso.", 404, "NAO_ENCONTRADO");
  if (titulo.situacao === "CANCELADO") return recusa("Título cancelado não recebe anexo.", 409, "CANCELADO");

  const servico = clienteServicoAnexos();
  if (!servico) return recusa("Anexos indisponíveis no momento.", 500, "ENV");

  const caminho = `titulo/${id}/${randomUUID()}.${extensao}`;
  const { data, error: errUp } = await servico.storage.from(ANEXO_CP_BUCKET).createSignedUploadUrl(caminho);
  if (errUp || !data) {
    console.error("[api/contas-a-pagar/anexos/preparar] assinar:", errUp?.message);
    return recusa("Não foi possível preparar o envio.", 500, "STORAGE");
  }
  return NextResponse.json({ success: true, caminho: data.path, token: data.token, tipo: mime });
}
