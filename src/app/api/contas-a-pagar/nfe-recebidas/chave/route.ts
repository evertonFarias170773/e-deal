import { NextResponse, type NextRequest } from "next/server";
import { abrirSessao, recusa, temPermissao } from "@/features/contas-a-pagar/lib/rota-cp.server";
import { chaveNfeValida } from "@/features/contas-a-pagar/lib/nfe-xml";
import { empresaNaAutomacao } from "@/features/contas-a-pagar/lib/nfe-recebidas";
import { baixarXmlRecebida, consultarRecebida, tokenDaEmpresa } from "@/features/contas-a-pagar/lib/focus-recebidas.server";

/**
 * GET /api/contas-a-pagar/nfe-recebidas/chave?empresa=<id>&chave=<44> — "Ler chave da DANFE" procura a
 * nota entre as recebidas pela Focus (etapa 2). Só GET: devolve o resumo e, quando a Focus já tem o
 * XML completo, o XML (a tela segue pela importação da P5). Não registra ciência.
 * Permissão: Lançar Contas a Pagar.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function GET(request: NextRequest) {
  const sessao = await abrirSessao(request);
  if (!sessao.ok) return sessao.resposta;
  if (!(await temPermissao(sessao.supabase, "contas_pagar.lancar"))) return recusa("Sem permissão.", 403, "SEM_PERMISSAO");
  const empresaId = Number(request.nextUrl.searchParams.get("empresa"));
  const chave = String(request.nextUrl.searchParams.get("chave") ?? "").replace(/\D/g, "");
  if (!chaveNfeValida(chave)) return recusa("Chave de acesso inválida.", 400, "CHAVE");
  const { data: empresa } = await sessao.supabase.from("empresas").select("id,cnpj").eq("id", empresaId).maybeSingle();
  if (!empresa) return recusa("Empresa não encontrada.", 404, "EMPRESA");
  // Empresa fora da automação (DSEG): não consulta a Focus.
  if (!empresaNaAutomacao(String(empresa.cnpj ?? ""))) return NextResponse.json({ success: true, encontrada: false, motivo: "FORA_DA_AUTOMACAO" });
  const token = tokenDaEmpresa(String(empresa.cnpj ?? ""));
  if (!token) return NextResponse.json({ success: true, encontrada: false, motivo: "SEM_TOKEN" });

  const c = await consultarRecebida(token, chave);
  if (!c.ok) {
    if (c.status === 404) return NextResponse.json({ success: true, encontrada: false, motivo: "NAO_ENCONTRADA" });
    return recusa(c.erro, 502, "FOCUS");
  }
  const n = c.nota;
  const completa = n.nfe_completa === true || n.nfe_completa === "true";
  let xml: string | null = null;
  if (completa) {
    const x = await baixarXmlRecebida(token, chave);
    if (x.ok && x.completo) xml = x.xml;
  }
  return NextResponse.json({
    success: true,
    encontrada: true,
    resumo: {
      emitente: n.nome_emitente ?? "",
      documento: n.documento_emitente ?? "",
      valor_total: n.valor_total ?? null,
      data_emissao: n.data_emissao ?? null,
      situacao: n.situacao ?? "",
      manifestacao: n.manifestacao_destinatario ?? null,
      completa
    },
    xml
  });
}
