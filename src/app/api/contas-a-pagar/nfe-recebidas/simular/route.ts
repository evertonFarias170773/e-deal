import { NextResponse, type NextRequest } from "next/server";
import { abrirSessao, recusa, temPermissao } from "@/features/contas-a-pagar/lib/rota-cp.server";
import { simularRodada } from "@/features/contas-a-pagar/lib/nfe-rodada.server";

/**
 * POST /api/contas-a-pagar/nfe-recebidas/simular — o que a rodada faria com as notas da empresa se a
 * automação tivesse sido ligada em `ligado_em` (Contas a Pagar, etapa 2). Só GET na Focus e leitura no
 * banco (cp_nfe_simular): nenhuma ciência, nenhum título. Permissão: Administrar Contas a Pagar.
 * Corpo: { empresa_id, ligado_em }.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST(request: NextRequest) {
  const sessao = await abrirSessao(request);
  if (!sessao.ok) return sessao.resposta;
  if (!(await temPermissao(sessao.supabase, "contas_pagar.admin"))) {
    return recusa("Só quem administra o Contas a Pagar simula a automação.", 403, "SEM_PERMISSAO");
  }
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return recusa("Dados inválidos.", 400, "PAYLOAD");
  }
  const empresaId = Number(body.empresa_id);
  const ligadoEm = String(body.ligado_em ?? "");
  if (!Number.isInteger(empresaId) || empresaId <= 0) return recusa("Escolha a empresa.", 400, "EMPRESA");
  if (Number.isNaN(Date.parse(ligadoEm))) return recusa("Informe a data de ligação.", 400, "DATA");
  const { data: empresa } = await sessao.supabase.from("empresas").select("id,cnpj").eq("id", empresaId).maybeSingle();
  if (!empresa) return recusa("Empresa não encontrada.", 404, "NAO_ENCONTRADA");

  const r = await simularRodada(sessao.supabase, { id: empresaId, cnpj: String(empresa.cnpj ?? "").replace(/\D/g, "") }, ligadoEm);
  if (!r.ok) return recusa(r.erro, 502, "FOCUS");
  return NextResponse.json({ success: true, listadas: r.listadas, linhas: r.linhas });
}
