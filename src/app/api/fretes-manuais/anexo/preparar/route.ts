/**
 * POST /api/fretes-manuais/anexo/preparar — link de envio assinado para o anexo
 * da cotação do frete manual (print, PDF ou e-mail; 20/12/2026).
 *
 * Corpo: { nome, tipo, tamanho }
 *
 * O arquivo vai do navegador direto para o bucket privado
 * `fretes-manuais-anexos`. O caminho só vira anexo quando o Salvar da proposta
 * grava o lançamento em `fretes_manuais`.
 */
import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import {
  ANEXO_FRETE_MANUAL_MAX_BYTES,
  BUCKET_ANEXO_FRETE_MANUAL,
  TIPOS_ANEXO_FRETE_MANUAL,
  tipoDoAnexo
} from "@/features/orcamentos/lib/frete-manual";
import { abrirSessao, clienteDoBucket, recusa } from "@/features/orcamentos/lib/rota-frete-manual.server";
import { verificarPermissaoServerSide } from "@/lib/auth/verificar-permissao";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const sessao = await abrirSessao(request);
  if (!sessao.ok) return sessao.resposta;
  // Só usuário interno com "Editar Propostas" (a mesma regra do RLS de
  // fretes_manuais para lançar): conta de cliente ou de parceiro não recebe
  // link de envio para o bucket.
  if (!(await verificarPermissaoServerSide(sessao.supabase, sessao.userId, "propostas.edit"))) {
    return recusa("Sem permissão para anexar cotação de frete.", 403, "SEM_PERMISSAO");
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return recusa("Dados inválidos.", 400, "PAYLOAD");
  }
  const nome = String(body.nome ?? "").trim();
  const tamanho = Number(body.tamanho);
  const tipo = tipoDoAnexo(nome, String(body.tipo ?? ""));
  if (!tipo) return recusa("Anexe um print (PNG, JPG, WEBP), um PDF ou um e-mail (.eml, .msg).", 400, "TIPO");
  if (!Number.isFinite(tamanho) || tamanho <= 0 || tamanho > ANEXO_FRETE_MANUAL_MAX_BYTES) {
    return recusa("O anexo pode ter até 10 MB.", 400, "TAMANHO");
  }

  const bucket = clienteDoBucket();
  if (!bucket) return recusa("Anexo indisponível no momento.", 500, "ENV");

  const caminho = `${sessao.userId}/${randomUUID()}.${TIPOS_ANEXO_FRETE_MANUAL[tipo]}`;
  const { data, error } = await bucket.storage.from(BUCKET_ANEXO_FRETE_MANUAL).createSignedUploadUrl(caminho);
  if (error || !data) {
    console.error("[api/fretes-manuais/anexo/preparar]", error?.message);
    return recusa("Não foi possível preparar o envio do anexo.", 500, "STORAGE");
  }
  return NextResponse.json({ success: true, caminho: data.path, token: data.token, tipo });
}
