import { NextResponse, type NextRequest } from "next/server";
import { abrirSessao, recusa, temPermissao } from "@/features/contas-a-pagar/lib/rota-cp.server";
import { baixarXmlRecebida, tokenDaEmpresa } from "@/features/contas-a-pagar/lib/focus-recebidas.server";

/**
 * GET /api/contas-a-pagar/nfe-recebidas/[id]/xml — XML completo de uma nota recebida, para a importação
 * da P5 abrir a tela de conferência (etapa 2). Só GET na Focus. XML ainda resumo: 409.
 * Permissão: Lançar Contas a Pagar.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function GET(request: NextRequest, contexto: { params: Promise<{ id: string }> }) {
  const sessao = await abrirSessao(request);
  if (!sessao.ok) return sessao.resposta;
  if (!(await temPermissao(sessao.supabase, "contas_pagar.lancar"))) return recusa("Sem permissão.", 403, "SEM_PERMISSAO");
  const id = Number((await contexto.params).id);
  const { data: nota } = await sessao.supabase.from("cp_nfe_recebidas").select("id,empresa_id,chave").eq("id", id).maybeSingle();
  if (!nota) return recusa("Nota não encontrada ou sem acesso.", 404, "NAO_ENCONTRADA");
  const { data: empresa } = await sessao.supabase.from("empresas").select("cnpj").eq("id", nota.empresa_id).maybeSingle();
  const token = tokenDaEmpresa(String(empresa?.cnpj ?? ""));
  if (!token) return recusa("Token da Focus desta empresa não configurado no servidor.", 503, "SEM_TOKEN");
  const x = await baixarXmlRecebida(token, nota.chave);
  if (!x.ok) return recusa(x.erro, 502, "FOCUS");
  if (!x.completo) return recusa("A Sefaz ainda não liberou o XML completo desta nota. Tente de novo mais tarde.", 409, "RESUMO");
  return NextResponse.json({ success: true, empresa_id: nota.empresa_id, chave: nota.chave, xml: x.xml });
}
