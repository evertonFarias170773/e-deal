import { NextResponse } from "next/server";
import { autenticarOperadorExpedicao, type AtorAzul } from "@/features/expedicao/services/azul-auth.server";
import { paginaDaRespostaAzul, paginaErroAzul, respostaArquivoAzul } from "@/features/expedicao/services/azul-arquivo.server";
import {
  avisoAzulNaoLiberada,
  empresaDoPedidoAzul,
  empresaLiberadaParaAzul,
  awbCanceladaNoRastreio,
  lerEtiquetaAzul,
  nomeArquivoAzul,
  type EtiquetaAzul
} from "@/features/expedicao/lib/azul-awb";
import { chamarAzul, lerConfigAzul } from "@/lib/azul/edi";
import QRCode from "qrcode";
import { renderToBuffer } from "@react-pdf/renderer";
import { criarEtiquetaAzulElement } from "@/features/expedicao/pdf/EtiquetaAzulPdfDocument";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Autenticacao (ate 10 s) + EmitirEtiqueta (ate 30 s).
export const maxDuration = 60;

/**
 * Etiqueta da Azul de uma AWB ja emitida (`ImpressaoEtiqueta/EmitirEtiqueta`).
 *
 * So le: nao cria AWB, nao grava nada no banco. Exige a AWB gravada no pedido
 * (`expedicoes.azul_awb` com status EMITIDA) e a permissao de despachar.
 *
 * FORMATO DA PRODUCAO (15/12/2026, AWB 577-02916351): a Azul devolve os DADOS da
 * etiqueta (AWB, rota, destinatario e, por volume, codigo de barras e QR), nao um
 * arquivo. A rota desenha a 10x15 (pdf/EtiquetaAzulPdfDocument, uma pagina por
 * volume) e devolve como PDF, que a tela ja abre. PDF, ZPL e link pronto continuam
 * aceitos; formato desconhecido continua recusado. Nunca loga o conteudo nem o token.
 *
 * GET ?id_int= (21/12/2026): a aba abre direto aqui e recebe o PDF com o nome
 * "Etiqueta Azul - AWB 577-<numero> - Pedido <numero>.pdf" (abrir e baixar); ZPL baixa
 * com o mesmo nome em .zpl, link pronto redireciona. POST devolve em JSON, com o nome,
 * para o download quando o navegador bloqueia a aba.
 */
type Etiqueta = { awb: string; nome: string; etiqueta: Exclude<EtiquetaAzul, { formato: "dados" | "desconhecido" }> };
const falhar = (status: number, message: string, code?: string) => ({ falha: { status, message, ...(code ? { code } : {}) } });

export async function GET(request: Request) {
  const idInt = Number(new URL(request.url).searchParams.get("id_int"));
  if (!Number.isInteger(idInt) || idInt <= 0) return paginaErroAzul("Etiqueta Azul", "Pedido inválido.", 400);
  const auth = await autenticarOperadorExpedicao(request);
  if ("resposta" in auth) return paginaDaRespostaAzul("Etiqueta Azul", auth.resposta);
  const r = await montarEtiqueta(auth.ator, idInt);
  if ("falha" in r) return paginaErroAzul("Etiqueta Azul", r.falha.message, r.falha.status);
  const e = r.etiqueta;
  if (e.formato === "url") return NextResponse.redirect(e.url, 302);
  if (e.formato === "zpl") return respostaArquivoAzul(e.texto, nomeArquivoAzul("Etiqueta", r.awb, idInt, "zpl"), "zpl");
  if (e.base64.length === 1) return respostaArquivoAzul(Buffer.from(e.base64[0], "base64"), r.nome, "pdf");
  // Varios PDFs prontos da Azul (formato antigo, nao visto em producao): um link por volume.
  const links = e.base64
    .map((b, i) => {
      const nome = r.nome.replace(/\.pdf$/, ` - Volume ${i + 1}.pdf`);
      return `<li><a download="${nome}" href="data:application/pdf;base64,${b}">${nome}</a></li>`;
    })
    .join("");
  return new NextResponse(
    `<!doctype html><meta charset="utf-8"><title>${r.nome}</title><body style="font-family:sans-serif;padding:2rem"><h1>Etiqueta Azul</h1><ul>${links}</ul></body>`,
    { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store" } }
  );
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { id_int?: number } | null;
  const idInt = Number(body?.id_int);
  if (!Number.isInteger(idInt) || idInt <= 0) {
    return NextResponse.json({ success: false, message: "id_int inválido." }, { status: 400 });
  }
  const auth = await autenticarOperadorExpedicao(request);
  if ("resposta" in auth) return auth.resposta;
  const r = await montarEtiqueta(auth.ator, idInt);
  if ("falha" in r) {
    const { status, ...corpo } = r.falha;
    return NextResponse.json({ success: false, ...corpo }, { status });
  }
  return NextResponse.json({ success: true, awb: r.awb, nome: r.nome, etiqueta: r.etiqueta });
}

async function montarEtiqueta(ator: AtorAzul, idInt: number): Promise<ReturnType<typeof falhar> | Etiqueta> {
  const cfg = lerConfigAzul();
  if (!cfg.ok) return falhar(503, cfg.mensagem);

  const { data: exp, error } = await ator.supabase
    .from("expedicoes")
    .select("azul_awb, azul_status")
    .eq("id_int", idInt)
    .maybeSingle();
  if (error) return falhar(500, "Não consegui ler a AWB do pedido.");
  const awb = String(exp?.azul_awb ?? "").trim();
  if (awb && exp?.azul_status === "CANCELADA") {
    return falhar(409, `A AWB ${awb} deste pedido foi cancelada na Azul. Não imprima esta etiqueta.`, "AWB_CANCELADA");
  }
  if (!awb || exp?.azul_status !== "EMITIDA") {
    return falhar(409, "Este pedido não tem AWB da Azul emitida.");
  }

  // So empresa com a Azul liberada (EMPRESAS_AZUL_LIBERADAS), antes de chamar a Azul.
  const { data: proposta, error: erroProposta } = await ator.supabase
    .from("propostas")
    .select("empresa")
    .eq("id_int", idInt)
    .maybeSingle();
  if (erroProposta || !proposta) return falhar(404, "Pedido não encontrado.");
  const empresa = empresaDoPedidoAzul(proposta.empresa as string | null);
  if (!empresaLiberadaParaAzul(empresa)) {
    return falhar(403, avisoAzulNaoLiberada(empresa), "EMPRESA_NAO_LIBERADA");
  }

  // AWB cancelada na Azul nao imprime (15/12/2026): a Azul continua devolvendo os dados
  // da etiqueta de uma AWB "Voided", e a 02916351 do 26228 segue EMITIDA no Vibe.
  const rastreio = await chamarAzul(cfg.config, "/api/Rastreio/Consultar", { Awb: awb });
  if (rastreio.desfecho === "ok" && awbCanceladaNoRastreio(rastreio.value)) {
    console.warn(`[azul-etiqueta] #${idInt}: AWB cancelada na Azul, etiqueta recusada.`);
    return falhar(409, `A AWB ${awb} foi cancelada na Azul. Não imprima esta etiqueta.`, "AWB_CANCELADA");
  }

  const r = await chamarAzul(cfg.config, "/api/ImpressaoEtiqueta/EmitirEtiqueta", { Awb: awb });
  if (r.desfecho !== "ok") {
    console.warn(`[azul-etiqueta] #${idInt}: etiqueta nao obtida (${r.desfecho}).`);
    return falhar(502, r.texto);
  }

  const etiqueta = lerEtiquetaAzul(r.value);
  console.info(`[azul-etiqueta] #${idInt}: formato ${etiqueta.formato}.`);
  if (etiqueta.formato === "desconhecido") {
    return falhar(502, `A Azul devolveu a etiqueta da AWB ${awb} num formato que o Vibe não reconhece. Baixe pelo portal da Azul e avise o suporte.`, "FORMATO_DESCONHECIDO");
  }
  const nome = nomeArquivoAzul("Etiqueta", awb, idInt);
  if (etiqueta.formato === "dados") {
    try {
      const qrs = await Promise.all(
        etiqueta.dados.volumes.map((v) => QRCode.toDataURL(v.qrCode, { margin: 0, width: 300, errorCorrectionLevel: "M" }).catch(() => null))
      );
      const pdf = await renderToBuffer(criarEtiquetaAzulElement(etiqueta.dados, qrs, nome.replace(/\.pdf$/, "")));
      return { awb, nome, etiqueta: { formato: "pdf", base64: [Buffer.from(pdf).toString("base64")] } };
    } catch (e) {
      console.error(`[azul-etiqueta] #${idInt}: falha ao desenhar a etiqueta (${e instanceof Error ? e.message : "erro"}).`);
      return falhar(500, "Não consegui montar a etiqueta da Azul. Tente de novo ou avise o suporte.");
    }
  }
  return { awb, nome, etiqueta };
}
