import { NextResponse, type NextRequest } from "next/server";
import { abrirSessao, recusa, temPermissao } from "@/features/contas-a-pagar/lib/rota-cp.server";
import { clienteServicoAutomacao } from "@/features/contas-a-pagar/lib/nfe-rodada.server";
import { ESTADOS_PENDENTES_DA_NOTA } from "@/features/contas-a-pagar/lib/nfe-recebidas";

/**
 * POST /api/contas-a-pagar/nfe-recebidas/ligar-titulo — chamada logo depois de salvar um título
 * (15/12/2026, defeito relatado pela Edina em 14/12 20h40).
 *
 * ANTES: o título salvo com a chave de uma nota recebida (Importar, XML, Ler chave) só ligava a nota
 * na rodada seguinte, de hora em hora. Até lá a nota seguia no quadro e no filtro "Anteriores à
 * automação" com "Importar", e parecia não ter sido lançada.
 *
 * AGORA: a tela chama esta rota com o id do título. A sessão do usuário lê o título (RLS) e confere
 * se há nota recebida pendente da mesma empresa e chave. Havendo, a ligação é feita pela MESMA
 * regra da rodada: `cp_nfe_rodada_registrar` com lista vazia, que só roda o UPDATE "Lançada à mão
 * no título nº N" (NOVA, CIÊNCIA REGISTRADA ou NO QUADRO, título não cancelado, mesma empresa e
 * chave) e não mexe no cursor. Nada de UPDATE direto na tabela pela service role.
 * Permissão: Lançar Contas a Pagar. Falha aqui não desfaz o título: a rodada liga depois.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const sessao = await abrirSessao(request);
  if (!sessao.ok) return sessao.resposta;
  if (!(await temPermissao(sessao.supabase, "contas_pagar.lancar"))) return recusa("Sem permissão.", 403, "SEM_PERMISSAO");

  let corpo: { titulo_id?: unknown } = {};
  try {
    corpo = (await request.json()) as { titulo_id?: unknown };
  } catch {
    /* corpo vazio cai na validação */
  }
  const tituloId = Number(corpo.titulo_id);
  if (!Number.isInteger(tituloId) || tituloId <= 0) return recusa("Título inválido.", 400, "ID");

  const { data: titulo } = await sessao.supabase
    .from("cp_titulos").select("id,empresa_id,chave_acesso,situacao").eq("id", tituloId).maybeSingle();
  if (!titulo) return recusa("Título não encontrado ou sem acesso.", 404, "NAO_ENCONTRADO");
  const chave = String(titulo.chave_acesso ?? "").replace(/\D/g, "");
  if (chave.length !== 44 || titulo.situacao === "CANCELADO") return NextResponse.json({ success: true, ligadas: [] });

  const { data: pendentes } = await sessao.supabase
    .from("cp_nfe_recebidas").select("id")
    .eq("empresa_id", titulo.empresa_id).eq("chave", chave).in("estado", ESTADOS_PENDENTES_DA_NOTA);
  if (!pendentes || pendentes.length === 0) return NextResponse.json({ success: true, ligadas: [] });

  const servico = clienteServicoAutomacao();
  if (!servico) return recusa("Servidor sem a chave de serviço: a nota liga na próxima rodada.", 503, "ENV");
  const reg = await servico.rpc("cp_nfe_rodada_registrar", { p_empresa: titulo.empresa_id, p_notas: [], p_max_versao: 0 });
  if (reg.error) {
    console.error("[cp-nfe-ligar-titulo]", tituloId, reg.error.code, reg.error.message);
    return recusa("A nota recebida não foi ligada agora: ela liga na próxima rodada.", 502, "LIGAR");
  }

  const ids = pendentes.map((n) => n.id);
  const { data: depois } = await sessao.supabase
    .from("cp_nfe_recebidas").select("id,estado,titulo_id").in("id", ids);
  const ligadas = (depois ?? []).filter((n) => n.estado === "IMPORTADA" && n.titulo_id === tituloId).map((n) => n.id);
  console.log("[cp-nfe-ligar-titulo]", JSON.stringify({ titulo: tituloId, ligadas }));
  return NextResponse.json({ success: true, ligadas });
}
