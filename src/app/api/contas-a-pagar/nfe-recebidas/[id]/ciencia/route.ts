import { NextResponse, type NextRequest } from "next/server";
import { abrirSessao, recusa, temPermissao } from "@/features/contas-a-pagar/lib/rota-cp.server";
import { empresaNaAutomacao } from "@/features/contas-a-pagar/lib/nfe-recebidas";
import { consultarRecebida, registrarCiencia, tokenDaEmpresa } from "@/features/contas-a-pagar/lib/focus-recebidas.server";

/**
 * POST /api/contas-a-pagar/nfe-recebidas/[id]/ciencia — botão "Lançar esta nota" (antes "Ver nota completa") do quadro Notas
 * recebidas (14/12/2026). Registra a ciência da operação na Sefaz pela Focus SÓ desta nota, no clique,
 * para a Focus liberar o XML completo. Não aceita nem importa a nota: ela segue no quadro, e só vira
 * título quando a Edina clicar em Importar. Nota que já tem manifestação ou XML completo: não repete.
 * Não grava no banco: a rodada de hora em hora traz a manifestação e o XML completo da Focus.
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
  const { data: nota } = await sessao.supabase.from("cp_nfe_recebidas").select("id,empresa_id,chave,estado").eq("id", id).maybeSingle();
  if (!nota) return recusa("Nota não encontrada ou sem acesso.", 404, "NAO_ENCONTRADA");
  if (nota.estado !== "NO_QUADRO") return recusa("Esta nota não está no quadro.", 409, "ESTADO");
  const { data: empresa } = await sessao.supabase.from("empresas").select("cnpj").eq("id", nota.empresa_id).maybeSingle();
  const cnpj = String(empresa?.cnpj ?? "").replace(/\D/g, "");
  if (!empresaNaAutomacao(cnpj)) return recusa("Empresa fora da automação das notas recebidas.", 400, "FORA");
  const token = tokenDaEmpresa(cnpj);
  if (!token) return recusa("Token da Focus desta empresa não configurado no servidor.", 503, "SEM_TOKEN");

  // Já tem manifestação ou XML completo: nada a registrar.
  const atual = await consultarRecebida(token, nota.chave);
  if (!atual.ok) return recusa(atual.erro, 502, "FOCUS");
  const completa = atual.nota.nfe_completa === true || atual.nota.nfe_completa === "true";
  if (completa || atual.nota.manifestacao_destinatario) {
    return NextResponse.json({ success: true, cienciaFeita: false, completa, manifestacao: atual.nota.manifestacao_destinatario ?? null });
  }
  const c = await registrarCiencia(token, nota.chave);
  if (!c.ok) return recusa(`A Sefaz não registrou a ciência: ${c.erro}`, 502, "CIENCIA");
  const { data: quem } = await sessao.supabase.auth.getUser();
  console.log("[cp-nfe-ver-completa]", JSON.stringify({ nota: id, usuario: quem.user?.id ?? null, protocolo: c.protocolo }));
  return NextResponse.json({ success: true, cienciaFeita: true, completa: false, manifestacao: "ciencia" });
}
