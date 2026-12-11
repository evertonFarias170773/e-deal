import { NextResponse, type NextRequest } from "next/server";
import { abrirSessao, recusa, temPermissao } from "@/features/contas-a-pagar/lib/rota-cp.server";
import { TOKEN_FOCUS_POR_CNPJ, empresaNaAutomacao } from "@/features/contas-a-pagar/lib/nfe-recebidas";
import { tokenDaEmpresa } from "@/features/contas-a-pagar/lib/focus-recebidas.server";

/**
 * GET /api/contas-a-pagar/nfe-recebidas/status — para Configurações → Contas a Pagar: se o servidor tem
 * o token da Focus de cada empresa e se a rodada está configurada. Só sim/não e nomes de variável;
 * nenhum valor. Permissão: Administrar Contas a Pagar.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const sessao = await abrirSessao(request);
  if (!sessao.ok) return sessao.resposta;
  if (!(await temPermissao(sessao.supabase, "contas_pagar.admin"))) return recusa("Sem permissão.", 403, "SEM_PERMISSAO");
  const { data: empresas } = await sessao.supabase.from("empresas").select("id,cnpj").order("id");
  return NextResponse.json({
    success: true,
    rodadaConfigurada: Boolean(String(process.env.CP_NFE_RODADA_SEGREDO ?? "").trim()) && Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
    // Só as empresas da automação (Ideal Gráfica, Ideal Birô, E3); a DSEG não aparece.
    empresas: (empresas ?? []).filter((e) => empresaNaAutomacao(String(e.cnpj ?? ""))).map((e) => {
      const cnpj = String(e.cnpj ?? "").replace(/\D/g, "");
      return { id: Number(e.id), token: Boolean(tokenDaEmpresa(cnpj)), variaveis: TOKEN_FOCUS_POR_CNPJ[cnpj] ?? [] };
    })
  });
}
