import { NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { autenticarOperadorExpedicao, type AtorAzul } from "@/features/expedicao/services/azul-auth.server";
import {
  avisoAzulNaoLiberada,
  awbCanceladaNoRastreio,
  dadosDoRastreioAzul,
  empresaDoPedidoAzul,
  empresaLiberadaParaAzul,
  enderecoDestinatarioDaNota,
  lerEtiquetaAzul,
  nomeArquivoAzul,
  type DadosMinutaAzul
} from "@/features/expedicao/lib/azul-awb";
import { paginaDaRespostaAzul, paginaErroAzul, respostaArquivoAzul } from "@/features/expedicao/services/azul-arquivo.server";
import { criarMinutaAzulElement } from "@/features/expedicao/pdf/MinutaAzulPdfDocument";
import { escolherNotaDeTransporteDoPedido } from "@/lib/fiscal/remessa-antecipada";
import { soDigitos } from "@/features/fiscal/lib/aviso-remessa";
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
 *
 * GET ?id_int= (21/12/2026): a aba abre direto aqui e recebe o PDF com o nome
 * "Minuta Azul - AWB 577-<numero> - Pedido <numero>.pdf" (abrir e baixar). POST
 * devolve o mesmo PDF em base64 com o nome, para o download quando o navegador
 * bloqueia a aba.
 */
type Falha = { falha: { status: number; message: string; code?: string } };
type Minuta = { awb: string; nome: string; pdf: Uint8Array };
const falhar = (status: number, message: string, code?: string): Falha => ({ falha: { status, message, ...(code ? { code } : {}) } });

export async function GET(request: Request) {
  const idInt = Number(new URL(request.url).searchParams.get("id_int"));
  if (!Number.isInteger(idInt) || idInt <= 0) return paginaErroAzul("Minuta Azul", "Pedido inválido.", 400);
  const auth = await autenticarOperadorExpedicao(request);
  if ("resposta" in auth) return paginaDaRespostaAzul("Minuta Azul", auth.resposta);
  const r = await montarMinuta(auth.ator.supabase, idInt);
  if ("falha" in r) return paginaErroAzul("Minuta Azul", r.falha.message, r.falha.status);
  return respostaArquivoAzul(r.pdf, r.nome, "pdf");
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { id_int?: number } | null;
  const idInt = Number(body?.id_int);
  if (!Number.isInteger(idInt) || idInt <= 0) return NextResponse.json({ success: false, message: "id_int inválido." }, { status: 400 });
  const auth = await autenticarOperadorExpedicao(request);
  if ("resposta" in auth) return auth.resposta;
  const r = await montarMinuta(auth.ator.supabase, idInt);
  if ("falha" in r) {
    const { status, ...corpo } = r.falha;
    return NextResponse.json({ success: false, ...corpo }, { status });
  }
  return NextResponse.json({ success: true, awb: r.awb, nome: r.nome, base64: Buffer.from(r.pdf).toString("base64") });
}

async function montarMinuta(supabase: AtorAzul["supabase"], idInt: number): Promise<Falha | Minuta> {

  const cfg = lerConfigAzul();
  if (!cfg.ok) return falhar(503, cfg.mensagem);

  const [{ data: exp, error }, { data: proposta }, { data: notas }] = await Promise.all([
    supabase.from("expedicoes").select("azul_awb, azul_status").eq("id_int", idInt).maybeSingle(),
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
    .select("razao_social, nome_fantasia, cnpj, cep, logradouro, numero, complemento, bairro")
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
  // Endereco do destinatario: o da NF-e (a Azul tira os tracos do logradouro e poe "SN"
  // no complemento vazio, caso 26790); sem payload, o que a Azul devolveu.
  const d = etiqueta.dados.destinatario;
  const daNota = enderecoDestinatarioDaNota(nota.payload_envio);
  // Base de retirada: a que a Azul devolve na AWB (a escolhida na emissao); nome pela tabela.
  const siglaRetirada = String(etiqueta.dados.unidadeDestino ?? "").trim().toUpperCase();
  const { data: unidadeRetirada } = siglaRetirada
    ? await supabase.from("azul_unidades").select("nome, cidade, uf").eq("base", siglaRetirada).maybeSingle()
    : { data: null };
  const dados: DadosMinutaAzul = {
    idInt,
    etiqueta: etiqueta.dados,
    retirada: siglaRetirada
      ? {
          base: siglaRetirada,
          nome: String(unidadeRetirada?.nome ?? "").trim(),
          cidade: String(unidadeRetirada?.cidade ?? "").trim(),
          uf: String(unidadeRetirada?.uf ?? "").trim()
        }
      : null,
    destinatario: {
      nome: d.nome,
      documento: soDigitos(d.documento),
      logradouro: daNota?.logradouro || d.logradouro,
      numero: daNota ? daNota.numero : d.numero,
      complemento: daNota ? daNota.complemento : d.complemento,
      bairro: daNota?.bairro || d.bairro,
      cep: daNota?.cep || soDigitos(d.cep)
    },
    rastreio: rastreio.desfecho === "ok" ? dadosDoRastreioAzul(rastreio.value) : null,
    remetente: {
      nome: String(empresa.razao_social ?? empresa.nome_fantasia ?? "").trim(),
      documento: soDigitos(empresa.cnpj),
      logradouro: String(empresa.logradouro ?? "").trim(),
      numero: String(empresa.numero ?? "").trim(),
      bairro: String(empresa.bairro ?? "").trim(),
      complemento: String(empresa.complemento ?? "").trim(),
      cep: soDigitos(empresa.cep)
    },
    nota: {
      numero: String(nota.numero_nf ?? "").trim(),
      serie: String((nota as { serie?: unknown }).serie ?? "").trim(),
      chave: soDigitos(nota.chave_nfe),
      valorTotal: Number.isFinite(valorNota) && valorNota > 0 ? valorNota : null,
      emitidaEm: String(envio?.data_emissao ?? nota.data_autorizacao ?? "")
    },
    // A emissao do Vibe manda FormaPagamento "PX" (conta corrente), ver a rota da AWB.
    formaPagamento: "PX",
    seguroProprio: cfg.config.seguroProprio === "1",
    geradaEm: new Date().toISOString()
  };

  try {
    const pdf = await renderToBuffer(criarMinutaAzulElement(dados));
    console.info(`[azul-minuta] #${idInt}: minuta montada.`);
    return { awb, nome: nomeArquivoAzul("Minuta", awb, idInt), pdf };
  } catch (e) {
    console.error(`[azul-minuta] #${idInt}: falha ao desenhar a minuta (${e instanceof Error ? e.message : "erro"}).`);
    return falhar(500, "Não consegui montar a minuta da Azul. Tente de novo ou avise o suporte.");
  }
}
