import { NextResponse, type NextRequest } from "next/server";
import { abrirSessao, recusa, temPermissao } from "@/features/contas-a-pagar/lib/rota-cp.server";
import { analisarNotaParaTitulo, empresaNaAutomacao } from "@/features/contas-a-pagar/lib/nfe-recebidas";
import { lerNfeXml } from "@/features/contas-a-pagar/lib/nfe-xml";
import { baixarXmlRecebida, consultarRecebida, tokenDaEmpresa } from "@/features/contas-a-pagar/lib/focus-recebidas.server";
import { consultarReceitaCnpj } from "@/features/cadastros/services/receita-cnpj.server";

/**
 * GET /api/contas-a-pagar/nfe-recebidas/[id]/detalhe — o que a Edina vê ao abrir uma linha do quadro
 * Notas recebidas (14/12/2026). SÓ LEITURA, sem ciência:
 *  - situação da nota na Focus agora (manifestação, XML completo);
 *  - emitente na Receita, pela mesma consulta do cadastro (consultarReceitaCnpj, cache de 10 min):
 *    razão social, fantasia, cidade/UF, atividade principal e inscrição estadual;
 *  - com o XML completo: produtos, vencimentos (duplicatas), IE do XML e se é compra pelo CFOP.
 * O resumo da Focus não traz inscrição estadual: ela vem do XML (quando completo) ou da Receita.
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
  const { data: nota } = await sessao.supabase
    .from("cp_nfe_recebidas").select("id,empresa_id,chave,emitente_documento").eq("id", id).maybeSingle();
  if (!nota) return recusa("Nota não encontrada ou sem acesso.", 404, "NAO_ENCONTRADA");
  const { data: empresa } = await sessao.supabase.from("empresas").select("cnpj").eq("id", nota.empresa_id).maybeSingle();
  const cnpjEmpresa = String(empresa?.cnpj ?? "").replace(/\D/g, "");
  if (!empresaNaAutomacao(cnpjEmpresa)) return recusa("Empresa fora da automação das notas recebidas.", 400, "FORA");
  const token = tokenDaEmpresa(cnpjEmpresa);
  if (!token) return recusa("Token da Focus desta empresa não configurado no servidor.", 503, "SEM_TOKEN");

  const documento = String(nota.emitente_documento ?? "").replace(/\D/g, "");
  const [focus, receita] = await Promise.all([
    consultarRecebida(token, nota.chave),
    documento.length === 14 ? consultarReceitaCnpj(documento, 8000) : Promise.resolve(null)
  ]);
  const manifestacao = focus.ok ? (focus.nota.manifestacao_destinatario ?? null) : null;
  const completa = focus.ok ? focus.nota.nfe_completa === true || focus.nota.nfe_completa === "true" : false;

  let xml: null | {
    ie: string;
    numero: string;
    serie: string;
    valorNota: number;
    itens: Array<{ descricao: string; quantidade: number; unidade: string; valorUnitario: number; valorTotal: number; cfop: string }>;
    duplicatas: Array<{ numero: string; vencimento: string; valor: number }>;
    compra: { ok: boolean; motivo: string };
  } = null;
  if (completa) {
    const x = await baixarXmlRecebida(token, nota.chave);
    if (x.ok && x.completo) {
      const lido = lerNfeXml(x.xml);
      if (lido.ok) {
        const a = analisarNotaParaTitulo(lido.nfe);
        xml = {
          ie: lido.nfe.emitente.ie,
          numero: lido.nfe.numero,
          serie: lido.nfe.serie,
          valorNota: lido.nfe.valorNota,
          itens: lido.nfe.itens.map((i) => ({ descricao: i.descricao, quantidade: i.quantidade, unidade: i.unidade, valorUnitario: i.valorUnitario, valorTotal: i.valorTotal, cfop: i.cfop })),
          duplicatas: lido.nfe.duplicatas,
          compra: a.ok ? { ok: true, motivo: "" } : { ok: false, motivo: a.motivo }
        };
      }
    }
  }

  return NextResponse.json({
    success: true,
    focus: focus.ok ? { manifestacao, completa } : { erro: focus.erro },
    receita:
      receita === null
        ? { estado: "SEM_CNPJ" }
        : receita.estado === "OK"
          ? { estado: "OK", razaoSocial: receita.dados.razaoSocial, fantasia: receita.dados.fantasia, cidadeUf: receita.dados.cidadeUf, atividadePrincipal: receita.dados.atividadePrincipal, insEstadual: receita.dados.insEstadual }
          : { estado: receita.estado },
    xml
  });
}
