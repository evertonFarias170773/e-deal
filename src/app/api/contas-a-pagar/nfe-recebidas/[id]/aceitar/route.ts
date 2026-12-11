import { NextResponse, type NextRequest } from "next/server";
import { abrirSessao, recusa, temPermissao } from "@/features/contas-a-pagar/lib/rota-cp.server";
import { registrarCiencia, tokenDaEmpresa } from "@/features/contas-a-pagar/lib/focus-recebidas.server";

/**
 * POST /api/contas-a-pagar/nfe-recebidas/[id]/aceitar — a Edina aceita UMA nota do quadro "Notas
 * recebidas" (etapa 2). Se a nota ainda não tem manifestação nem XML completo, registra a ciência da
 * operação na Sefaz pela Focus (só ciência), no clique; depois grava o aceite (cp_nfe_recebida_aceitar).
 * XML já completo: não precisa de ciência; a tela abre a importação para conferir.
 * Permissão: Lançar Contas a Pagar.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function POST(request: NextRequest, contexto: { params: Promise<{ id: string }> }) {
  const sessao = await abrirSessao(request);
  if (!sessao.ok) return sessao.resposta;
  if (!(await temPermissao(sessao.supabase, "contas_pagar.lancar"))) return recusa("Sem permissão.", 403, "SEM_PERMISSAO");
  const id = Number((await contexto.params).id);
  if (!Number.isInteger(id) || id <= 0) return recusa("Nota inválida.", 400, "ID");

  const { data: nota } = await sessao.supabase
    .from("cp_nfe_recebidas")
    .select("id,empresa_id,chave,estado,manifestacao,nfe_completa")
    .eq("id", id)
    .maybeSingle();
  if (!nota) return recusa("Nota não encontrada ou sem acesso.", 404, "NAO_ENCONTRADA");
  if (nota.estado !== "NO_QUADRO" && nota.estado !== "NOVA") return recusa("Esta nota não está no quadro.", 409, "ESTADO");

  let protocolo: string | null = null;
  let cienciaFeita = false;
  if (!nota.nfe_completa && !nota.manifestacao) {
    const { data: empresa } = await sessao.supabase.from("empresas").select("cnpj").eq("id", nota.empresa_id).maybeSingle();
    const token = tokenDaEmpresa(String(empresa?.cnpj ?? ""));
    if (!token) return recusa("Token da Focus desta empresa não configurado no servidor.", 503, "SEM_TOKEN");
    const c = await registrarCiencia(token, nota.chave);
    if (!c.ok) return recusa(`A Sefaz não registrou a ciência: ${c.erro}`, 502, "CIENCIA");
    protocolo = c.protocolo;
    cienciaFeita = true;
    console.log("[cp-nfe-aceite]", JSON.stringify({ nota: id, ciencia: true }));
  }
  const { data, error } = await sessao.supabase.rpc("cp_nfe_recebida_aceitar", { p_nota: id, p_protocolo: protocolo, p_ciencia_feita: cienciaFeita });
  if (error) return recusa(error.message, 400, "ACEITAR");
  return NextResponse.json({ success: true, nota: data, cienciaFeita });
}
