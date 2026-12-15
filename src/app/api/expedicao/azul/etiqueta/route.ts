import { NextResponse } from "next/server";
import { autenticarOperadorExpedicao } from "@/features/expedicao/services/azul-auth.server";
import {
  avisoAzulNaoLiberada,
  empresaDoPedidoAzul,
  empresaLiberadaParaAzul,
  awbCanceladaNoRastreio,
  lerEtiquetaAzul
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
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { id_int?: number } | null;
  const idInt = Number(body?.id_int);
  if (!Number.isInteger(idInt) || idInt <= 0) {
    return NextResponse.json({ success: false, message: "id_int inválido." }, { status: 400 });
  }

  const auth = await autenticarOperadorExpedicao(request);
  if ("resposta" in auth) return auth.resposta;

  const cfg = lerConfigAzul();
  if (!cfg.ok) return NextResponse.json({ success: false, message: cfg.mensagem }, { status: 503 });

  const { data: exp, error } = await auth.ator.supabase
    .from("expedicoes")
    .select("azul_awb, azul_status")
    .eq("id_int", idInt)
    .maybeSingle();
  if (error) return NextResponse.json({ success: false, message: "Não consegui ler a AWB do pedido." }, { status: 500 });
  const awb = String(exp?.azul_awb ?? "").trim();
  if (awb && exp?.azul_status === "CANCELADA") {
    return NextResponse.json(
      { success: false, code: "AWB_CANCELADA", message: `A AWB ${awb} deste pedido foi cancelada na Azul. Não imprima esta etiqueta.` },
      { status: 409 }
    );
  }
  if (!awb || exp?.azul_status !== "EMITIDA") {
    return NextResponse.json({ success: false, message: "Este pedido não tem AWB da Azul emitida." }, { status: 409 });
  }

  // So empresa com a Azul liberada (EMPRESAS_AZUL_LIBERADAS), antes de chamar a Azul.
  const { data: proposta, error: erroProposta } = await auth.ator.supabase
    .from("propostas")
    .select("empresa")
    .eq("id_int", idInt)
    .maybeSingle();
  if (erroProposta || !proposta) return NextResponse.json({ success: false, message: "Pedido não encontrado." }, { status: 404 });
  const empresa = empresaDoPedidoAzul(proposta.empresa as string | null);
  if (!empresaLiberadaParaAzul(empresa)) {
    return NextResponse.json({ success: false, code: "EMPRESA_NAO_LIBERADA", message: avisoAzulNaoLiberada(empresa) }, { status: 403 });
  }

  // AWB cancelada na Azul nao imprime (15/12/2026): a Azul continua devolvendo os dados
  // da etiqueta de uma AWB "Voided", e a 02916351 do 26228 segue EMITIDA no Vibe.
  const rastreio = await chamarAzul(cfg.config, "/api/Rastreio/Consultar", { Awb: awb });
  if (rastreio.desfecho === "ok" && awbCanceladaNoRastreio(rastreio.value)) {
    console.warn(`[azul-etiqueta] #${idInt}: AWB cancelada na Azul, etiqueta recusada.`);
    return NextResponse.json(
      { success: false, code: "AWB_CANCELADA", message: `A AWB ${awb} foi cancelada na Azul. Não imprima esta etiqueta.` },
      { status: 409 }
    );
  }

  const r = await chamarAzul(cfg.config, "/api/ImpressaoEtiqueta/EmitirEtiqueta", { Awb: awb });
  if (r.desfecho !== "ok") {
    console.warn(`[azul-etiqueta] #${idInt}: etiqueta nao obtida (${r.desfecho}).`);
    return NextResponse.json({ success: false, message: r.texto }, { status: 502 });
  }

  const etiqueta = lerEtiquetaAzul(r.value);
  console.info(`[azul-etiqueta] #${idInt}: formato ${etiqueta.formato}.`);
  if (etiqueta.formato === "desconhecido") {
    return NextResponse.json(
      {
        success: false,
        code: "FORMATO_DESCONHECIDO",
        message: `A Azul devolveu a etiqueta da AWB ${awb} num formato que o Vibe não reconhece. Baixe pelo portal da Azul e avise o suporte.`
      },
      { status: 502 }
    );
  }
  if (etiqueta.formato === "dados") {
    try {
      const qrs = await Promise.all(
        etiqueta.dados.volumes.map((v) => QRCode.toDataURL(v.qrCode, { margin: 0, width: 300, errorCorrectionLevel: "M" }).catch(() => null))
      );
      const pdf = await renderToBuffer(criarEtiquetaAzulElement(etiqueta.dados, qrs));
      return NextResponse.json({ success: true, awb, etiqueta: { formato: "pdf", base64: [Buffer.from(pdf).toString("base64")] } });
    } catch (e) {
      console.error(`[azul-etiqueta] #${idInt}: falha ao desenhar a etiqueta (${e instanceof Error ? e.message : "erro"}).`);
      return NextResponse.json({ success: false, message: "Não consegui montar a etiqueta da Azul. Tente de novo ou avise o suporte." }, { status: 500 });
    }
  }
  return NextResponse.json({ success: true, awb, etiqueta });
}
