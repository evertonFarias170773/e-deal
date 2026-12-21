import { NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { autenticarOperadorExpedicao } from "@/features/expedicao/services/azul-auth.server";
import {
  avisoAzulNaoLiberada,
  awbCanceladaNoRastreio,
  dadosDoRastreioAzul,
  empresaDoPedidoAzul,
  empresaLiberadaParaAzul,
  lerEtiquetaAzul,
  type DadosMinutaAzul
} from "@/features/expedicao/lib/azul-awb";
import { criarMinutaAzulElement } from "@/features/expedicao/pdf/MinutaAzulPdfDocument";
import { escolherNotaDeTransporteDoPedido } from "@/lib/fiscal/remessa-antecipada";
import { soDigitos } from "@/features/fiscal/lib/aviso-remessa";
import { telefoneDestinatario } from "@/features/expedicao/lib/telefone-destinatario";
import { chamarAzul, lerConfigAzul } from "@/lib/azul/edi";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Autenticacao (ate 10 s) + Rastreio + EmitirEtiqueta (ate 30 s cada).
export const maxDuration = 60;

/**
 * "Minuta Azul" de uma AWB ja emitida (21/12/2026), em PDF A4 para imprimir.
 *
 * So le: nao cria AWB, nao cancela, nao grava nada. O Toolkit da Azul nao tem
 * impressao de minuta, e o DACTE (`DownloadCte/DownloadPDF`) respondeu HTTP 500 para
 * as AWBs testadas; a minuta e montada com o que a Azul devolve (`EmitirEtiqueta`,
 * dados da AWB; `Rastreio/Consultar`, emissao e pesos) e com a NF-e e a empresa do
 * pedido. Mesmas travas da etiqueta: AWB EMITIDA no Vibe, empresa liberada, AWB nao
 * cancelada na Azul. Nunca loga o conteudo nem o token.
 */
const falhar = (status: number, message: string, code?: string) =>
  NextResponse.json({ success: false, message, ...(code ? { code } : {}) }, { status });

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { id_int?: number } | null;
  const idInt = Number(body?.id_int);
  if (!Number.isInteger(idInt) || idInt <= 0) return falhar(400, "id_int inválido.");

  const auth = await autenticarOperadorExpedicao(request);
  if ("resposta" in auth) return auth.resposta;
  const supabase = auth.ator.supabase;

  const cfg = lerConfigAzul();
  if (!cfg.ok) return falhar(503, cfg.mensagem);

  const [{ data: exp, error }, { data: proposta }, { data: notas }] = await Promise.all([
    supabase.from("expedicoes").select("azul_awb, azul_status, azul_emitida_por").eq("id_int", idInt).maybeSingle(),
    supabase.from("propostas").select("empresa").eq("id_int", idInt).maybeSingle(),
    supabase
      .from("notas_fiscais")
      .select("status, numero_nf, serie, ambiente, tipo_nota, data_autorizacao, created_at, chave_nfe, valor_total_nf, id_empresa, payload_envio")
      .eq("id_int", idInt)
  ]);
  if (error) return falhar(500, "Não consegui ler a AWB do pedido.");
  const awb = String(exp?.azul_awb ?? "").trim();
  if (awb && exp?.azul_status === "CANCELADA") {
    return falhar(409, `A AWB ${awb} deste pedido foi cancelada na Azul. Não imprima esta minuta.`, "AWB_CANCELADA");
  }
  if (!awb || exp?.azul_status !== "EMITIDA") return falhar(409, "Este pedido não tem AWB da Azul emitida.");
  if (!proposta) return falhar(404, "Pedido não encontrado.");
  const idEmpresa = empresaDoPedidoAzul(proposta.empresa as string | null);
  if (!empresaLiberadaParaAzul(idEmpresa)) return falhar(403, avisoAzulNaoLiberada(idEmpresa), "EMPRESA_NAO_LIBERADA");

  const nota = escolherNotaDeTransporteDoPedido(notas ?? []);
  if (!nota) return falhar(422, "A minuta precisa da NF-e autorizada do pedido.", "SEM_NFE");
  const { data: empresa } = await supabase
    .from("empresas")
    .select("razao_social, nome_fantasia, cnpj, inscricao_estadual, cep, logradouro, numero, complemento, bairro, municipio, uf, telefone_nfe, telefone_nfse")
    .eq("id", nota.id_empresa)
    .maybeSingle();
  if (!empresa) return falhar(422, "Não achei a empresa que emitiu a NF-e.", "SEM_EMPRESA");

  const rastreio = await chamarAzul(cfg.config, "/api/Rastreio/Consultar", { Awb: awb });
  if (rastreio.desfecho === "ok" && awbCanceladaNoRastreio(rastreio.value)) {
    console.warn(`[azul-minuta] #${idInt}: AWB cancelada na Azul, minuta recusada.`);
    return falhar(409, `A AWB ${awb} foi cancelada na Azul. Não imprima esta minuta.`, "AWB_CANCELADA");
  }
  const r = await chamarAzul(cfg.config, "/api/ImpressaoEtiqueta/EmitirEtiqueta", { Awb: awb });
  if (r.desfecho !== "ok") {
    console.warn(`[azul-minuta] #${idInt}: dados da AWB nao obtidos (${r.desfecho}).`);
    return falhar(502, r.texto);
  }
  const etiqueta = lerEtiquetaAzul(r.value);
  if (etiqueta.formato !== "dados") {
    return falhar(502, `A Azul não devolveu os dados da AWB ${awb} para montar a minuta. Imprima pelo portal da Azul e avise o suporte.`, "FORMATO_DESCONHECIDO");
  }

  const envio = (nota.payload_envio ?? null) as { data_emissao?: unknown } | null;
  const valorNota = Number(nota.valor_total_nf);
  const dados: DadosMinutaAzul = {
    etiqueta: etiqueta.dados,
    rastreio: rastreio.desfecho === "ok" ? dadosDoRastreioAzul(rastreio.value) : null,
    remetente: {
      nome: String(empresa.razao_social ?? empresa.nome_fantasia ?? "").trim(),
      documento: soDigitos(empresa.cnpj),
      ie: String(empresa.inscricao_estadual ?? "").trim(),
      endereco: [
        [empresa.logradouro, empresa.numero].map((v) => String(v ?? "").trim()).filter(Boolean).join(", "),
        String(empresa.complemento ?? "").trim(),
        String(empresa.bairro ?? "").trim()
      ]
        .filter(Boolean)
        .join(" - "),
      cidadeUf: [String(empresa.municipio ?? "").trim(), String(empresa.uf ?? "").trim().toUpperCase()].filter(Boolean).join("/"),
      cep: soDigitos(empresa.cep),
      telefone: telefoneDestinatario(empresa.telefone_nfe, empresa.telefone_nfse)
    },
    nota: {
      numero: String(nota.numero_nf ?? "").trim(),
      serie: String((nota as { serie?: unknown }).serie ?? "").trim(),
      chave: soDigitos(nota.chave_nfe),
      valorTotal: Number.isFinite(valorNota) && valorNota > 0 ? valorNota : null,
      emitidaEm: String(envio?.data_emissao ?? nota.data_autorizacao ?? "")
    },
    contaCorrente: soDigitos(empresa.cnpj),
    emitidaPor: String(exp?.azul_emitida_por ?? "").trim(),
    geradaEm: new Date().toISOString()
  };

  try {
    const pdf = await renderToBuffer(criarMinutaAzulElement(dados));
    console.info(`[azul-minuta] #${idInt}: minuta montada.`);
    return NextResponse.json({ success: true, awb, base64: Buffer.from(pdf).toString("base64") });
  } catch (e) {
    console.error(`[azul-minuta] #${idInt}: falha ao desenhar a minuta (${e instanceof Error ? e.message : "erro"}).`);
    return falhar(500, "Não consegui montar a minuta da Azul. Tente de novo ou avise o suporte.");
  }
}
