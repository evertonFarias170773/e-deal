import { NextResponse, type NextRequest } from "next/server";
import { abrirSessao, recusa, temPermissao } from "@/features/contas-a-pagar/lib/rota-cp.server";
import { empresaNaAutomacao } from "@/features/contas-a-pagar/lib/nfe-recebidas";
import { lerAutorizacao, tokenDaEmpresa } from "@/features/contas-a-pagar/lib/focus-recebidas.server";

/**
 * GET /api/contas-a-pagar/nfe-recebidas/prazos?ids=1,2 (23/12/2026, relato 12) — data de autorização das
 * notas do quadro sem ciência, para a tela contar os 10 dias da Sefaz. A lista da Focus só traz a emissão;
 * a autorização vem no XML (o resumo também a traz). SÓ LEITURA: nenhum evento, nada gravado.
 * Nota sem resposta fica fora da lista e a tela conta pela emissão. Permissão: Lançar Contas a Pagar.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAXIMO = 60;
const POR_VEZ = 6;

export async function GET(request: NextRequest) {
  const sessao = await abrirSessao(request);
  if (!sessao.ok) return sessao.resposta;
  if (!(await temPermissao(sessao.supabase, "contas_pagar.lancar"))) return recusa("Sem permissão.", 403, "SEM_PERMISSAO");
  const ids = [...new Set((request.nextUrl.searchParams.get("ids") ?? "").split(",").map(Number))]
    .filter((n) => Number.isInteger(n) && n > 0)
    .slice(0, MAXIMO);
  if (ids.length === 0) return NextResponse.json({ success: true, autorizacoes: {} });

  const [{ data: notas }, { data: empresas }] = await Promise.all([
    sessao.supabase.from("cp_nfe_recebidas").select("id,empresa_id,chave").in("id", ids).eq("estado", "NO_QUADRO"),
    sessao.supabase.from("empresas").select("id,cnpj")
  ]);
  const cnpjs = new Map((empresas ?? []).map((e) => [Number(e.id), String(e.cnpj ?? "").replace(/\D/g, "")]));
  const autorizacoes: Record<number, string> = {};
  const fila = notas ?? [];
  for (let i = 0; i < fila.length; i += POR_VEZ) {
    await Promise.all(
      fila.slice(i, i + POR_VEZ).map(async (n) => {
        const cnpj = cnpjs.get(Number(n.empresa_id)) ?? "";
        const token = empresaNaAutomacao(cnpj) ? tokenDaEmpresa(cnpj) : null;
        const data = token ? await lerAutorizacao(token, n.chave) : null;
        if (data) autorizacoes[n.id] = data;
      })
    );
  }
  return NextResponse.json({ success: true, autorizacoes });
}
