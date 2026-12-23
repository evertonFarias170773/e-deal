import { NextResponse, type NextRequest } from "next/server";
import { abrirSessao, recusa, temPermissao } from "@/features/contas-a-pagar/lib/rota-cp.server";
import { empresaNaAutomacao, MENSAGEM_PRAZO_ENCERRADO, prazoDaCiencia } from "@/features/contas-a-pagar/lib/nfe-recebidas";
import { consultarRecebida, lerAutorizacao, registrarCiencia, tokenDaEmpresa, type Ciencia } from "@/features/contas-a-pagar/lib/focus-recebidas.server";
import { clienteServicoAutomacao } from "@/features/contas-a-pagar/lib/nfe-rodada.server";

/**
 * POST /api/contas-a-pagar/nfe-recebidas/[id]/ciencia — botão "Lançar esta nota" (antes "Ver nota completa") do quadro Notas
 * recebidas (14/12/2026). Registra a ciência da operação na Sefaz pela Focus SÓ desta nota, no clique,
 * para a Focus liberar o XML completo. Não aceita nem importa a nota: ela segue no quadro, e só vira
 * título quando a Edina clicar em Importar. Nota que já tem manifestação ou XML completo: não repete.
 * A rodada de hora em hora traz a manifestação e o XML completo da Focus.
 * 23/12/2026 (relato 12): passados 10 dias da autorização, nem tenta (code PRAZO). Recusa volta com o
 * motivo e fica gravada em ultimo_erro da nota (cp_nfe_registrar_erro, sem contar tentativa), para a linha
 * continuar mostrando depois de recarregar; a ciência aceita limpa o erro antigo.
 * Permissão: Lançar Contas a Pagar.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Guarda (ou limpa, com "") o motivo da última recusa na própria nota. Falha aqui só vai para o log. */
async function guardarErro(notaId: number, erro: string) {
  const { error } = (await clienteServicoAutomacao()?.rpc("cp_nfe_registrar_erro", { p_nota: notaId, p_erro: erro, p_contar: false })) ?? {
    error: { message: "sem chave de serviço" }
  };
  if (error) console.error("[cp-nfe-ciencia-erro]", notaId, error.message);
}

export async function POST(request: NextRequest, contexto: { params: Promise<{ id: string }> }) {
  const sessao = await abrirSessao(request);
  if (!sessao.ok) return sessao.resposta;
  if (!(await temPermissao(sessao.supabase, "contas_pagar.lancar"))) return recusa("Sem permissão.", 403, "SEM_PERMISSAO");
  const id = Number((await contexto.params).id);
  if (!Number.isInteger(id) || id <= 0) return recusa("Nota inválida.", 400, "ID");
  const { data: nota } = await sessao.supabase.from("cp_nfe_recebidas").select("id,empresa_id,chave,estado,data_emissao,ultimo_erro").eq("id", id).maybeSingle();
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
  const prazo = prazoDaCiencia((await lerAutorizacao(token, nota.chave)) ?? nota.data_emissao);
  if (prazo?.encerrado) return recusa(`${MENSAGEM_PRAZO_ENCERRADO}.`, 409, "PRAZO");

  let c: Ciencia;
  try {
    c = await registrarCiencia(token, nota.chave);
  } catch {
    c = { ok: false, erro: "a Focus não respondeu a tempo. Tente de novo em alguns minutos." };
  }
  if (!c.ok) {
    const motivo = `A Sefaz não registrou a ciência: ${c.erro}`;
    await guardarErro(id, motivo);
    return recusa(motivo, 502, c.foraDoPrazo ? "PRAZO" : "CIENCIA");
  }
  if (nota.ultimo_erro) await guardarErro(id, "");
  const { data: quem } = await sessao.supabase.auth.getUser();
  console.log("[cp-nfe-ver-completa]", JSON.stringify({ nota: id, usuario: quem.user?.id ?? null, protocolo: c.protocolo }));
  return NextResponse.json({ success: true, cienciaFeita: true, completa: false, manifestacao: "ciencia" });
}
