import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient as createServerSupabaseClient } from "@/lib/supabase/server";
import QRCode from "qrcode";
import { renderToBuffer } from "@react-pdf/renderer";
import { verificarPermissaoServerSide } from "@/lib/auth/verificar-permissao";
import { montarEtiquetaViewModel } from "@/features/expedicao/services/etiqueta-viewmodel.service";
import { criarEtiquetaElement } from "@/features/expedicao/pdf/EtiquetaPdfDocument";
import { urlQrDaEtiqueta } from "@/features/expedicao/lib/etiqueta-apresentacao";
import { consultarGateAcompanhar } from "@/features/expedicao/lib/gate-acompanhar";
import { volumesDentroDoTeto } from "@/features/expedicao/lib/volumes-despacho";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Erro legível na aba (a etiqueta abre por navegação, como o PDF da OS). */
function respostaErro(request: Request, message: string, status: number) {
  const aceitaHtml = (request.headers.get("accept") || "").includes("text/html");
  if (!aceitaHtml) return NextResponse.json({ success: false, message }, { status });
  const escapado = message.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c] as string));
  return new NextResponse(
    `<!doctype html><meta charset="utf-8"><title>Etiqueta</title><body style="font-family:sans-serif;padding:2rem"><h1>Não foi possível gerar a etiqueta</h1><p>${escapado}</p></body>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8" } }
  );
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const idInt = Number(searchParams.get("id_int"));
  const volumesParam = searchParams.get("volumes");
  if (!Number.isInteger(idInt) || idInt <= 0) {
    return respostaErro(request, "Parâmetro id_int inválido.", 400);
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
  if (!url || !anonKey) return respostaErro(request, "Supabase não configurado no servidor.", 500);

  // Bearer (fetch programático) OU cookie (aba aberta por navegação) —
  // mesmo padrão de /api/pedidos/imprimir-os.
  const authHeader = request.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const supabase = token
    ? createSupabaseClient(url, anonKey, {
        global: { headers: { Authorization: `Bearer ${token}` } },
        auth: { persistSession: false, autoRefreshToken: false }
      })
    : await createServerSupabaseClient();

  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    return respostaErro(request, "Sessão não encontrada ou expirada. Faça login novamente.", 401);
  }
  const temPermissao = await verificarPermissaoServerSide(supabase, authData.user.id, "expedicao.view");
  if (!temPermissao) {
    return respostaErro(request, "Sem permissão para gerar etiquetas (expedicao.view).", 403);
  }

  // Fase 5: pedido de grupo Acompanhar so tem etiqueta quando todos do grupo estao prontos.
  const gate = await consultarGateAcompanhar(supabase, idInt, "a etiqueta");
  if (gate.bloqueado) return respostaErro(request, gate.mensagem, 409);

  const vm = await montarEtiquetaViewModel(supabase, idInt);
  if (!vm) return respostaErro(request, `Pedido #${idInt} não encontrado.`, 404);
  const volumesOverride = volumesParam !== null ? Math.trunc(Number(volumesParam)) : NaN;
  if (volumesDentroDoTeto(volumesOverride)) {
    vm.volumes = volumesOverride;
  }

  // QR: link do pedido no ERP (conferência interna escaneia e acha o pedido).
  let qrDataUrl: string | null = null;
  try {
    /**
     * SITE FIXO (02/09/2026), não mais a URL interna do pedido.
     *
     * O QR já era gerado aqui e descartado pelo componente. Agora ele é
     * desenhado, e a etiqueta viaja colada no volume: quem escaneia é o
     * destinatário ou quem manuseia a carga, não alguém com sessão no ERP.
     * Apontar para `/orcamentos/{id}` daria uma tela de login a um estranho e
     * ainda exporia o número do pedido de quem não deveria vê-lo.
     */
    // `urlQrDaEtiqueta` (22/10/2026): pedido do cliente 8469 (Lisiton) leva o site da Dseg; qualquer outro, o
    // site de sempre. A condicao e o cliente DO PEDIDO (`vm.idClienteDoPedido`), lido junto da proposta.
    qrDataUrl = await QRCode.toDataURL(urlQrDaEtiqueta(vm.idClienteDoPedido), { margin: 0, width: 256 });
  } catch {
    qrDataUrl = null; // etiqueta sai sem QR — não é bloqueante
  }

  const pdf = await renderToBuffer(criarEtiquetaElement(vm, qrDataUrl));

  // Registra a geração. O carimbo continua sendo gravado e lido (o menu usa
  // `etiquetaGerada` para oferecer reimpressão), mas desde 03/09/2026 ele NÃO
  // pinta nem rotula nada no painel: o despacho é o único divisor de estado da
  // Expedição, e o sub-estado "Aguardando transportadora" que este comentário
  // citava saiu do card.
  // Falha aqui não bloqueia a etiqueta — o PDF já está pronto.
  const { error: marcaErr } = await supabase.from("expedicoes").upsert(
    { id_int: idInt, etiqueta_impressa_em: new Date().toISOString(), updated_at: new Date().toISOString() },
    { onConflict: "id_int" }
  );
  if (marcaErr) console.warn("[expedicao/etiqueta] Falha ao registrar etiqueta_impressa_em:", marcaErr);

  return new NextResponse(new Uint8Array(pdf), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="etiqueta_${idInt}.pdf"`,
      "Cache-Control": "no-store"
    }
  });
}
