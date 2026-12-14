import { NextResponse, type NextRequest } from "next/server";
import { abrirSessao, recusa, temPermissao } from "@/features/contas-a-pagar/lib/rota-cp.server";
import { empresaNaAutomacao } from "@/features/contas-a-pagar/lib/nfe-recebidas";
import { linkDanfeRecebida, tokenDaEmpresa } from "@/features/contas-a-pagar/lib/focus-recebidas.server";

/**
 * GET /api/contas-a-pagar/nfe-recebidas/[id]/danfe — link temporário do DANFE (PDF) de uma nota
 * recebida com o XML completo (14/12/2026). Só GET na Focus. Permissão: Lançar Contas a Pagar.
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
  const cnpj = String(empresa?.cnpj ?? "").replace(/\D/g, "");
  if (!empresaNaAutomacao(cnpj)) return recusa("Empresa fora da automação das notas recebidas.", 400, "FORA");
  const token = tokenDaEmpresa(cnpj);
  if (!token) return recusa("Token da Focus desta empresa não configurado no servidor.", 503, "SEM_TOKEN");
  const d = await linkDanfeRecebida(token, nota.chave);
  if (!d.ok) return recusa(d.status === 404 ? "A Focus ainda não tem o DANFE desta nota." : d.erro, d.status === 404 ? 404 : 502, "FOCUS");
  return NextResponse.json({ success: true, url: d.url });
}
