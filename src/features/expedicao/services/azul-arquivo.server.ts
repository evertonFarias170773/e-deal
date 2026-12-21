import "server-only";

import { NextResponse } from "next/server";

/**
 * Entrega dos PDFs da Azul (Minuta e Etiqueta) por GET, com a aba aberta direto na
 * rota (21/12/2026). Antes a tela abria um blob e o navegador dava nome aleatorio ao
 * arquivo; com o `filename` no Content-Disposition o visualizador usa o nome certo
 * para abrir e para baixar. Mesmo padrao da etiqueta 10x15 (cookie na navegacao).
 */
export function respostaArquivoAzul(conteudo: Uint8Array | string, nome: string, tipo: "pdf" | "zpl") {
  const ascii = nome.normalize("NFD").replace(/[^\x20-\x7e]/g, "").replace(/["\\]/g, "");
  return new Response(typeof conteudo === "string" ? conteudo : new Uint8Array(conteudo), {
    status: 200,
    headers: {
      "Content-Type": tipo === "pdf" ? "application/pdf" : "text/plain; charset=utf-8",
      // ZPL nao abre no navegador: baixa com o nome.
      "Content-Disposition": `${tipo === "pdf" ? "inline" : "attachment"}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(nome)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff"
    }
  });
}

/** Erro legivel na aba (a navegacao nao tem toast). */
export function paginaErroAzul(titulo: string, mensagem: string, status: number) {
  const escapado = mensagem.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c] as string);
  return new NextResponse(
    `<!doctype html><meta charset="utf-8"><title>${titulo}</title><body style="font-family:sans-serif;padding:2rem"><h1>Não foi possível abrir: ${titulo}</h1><p>${escapado}</p></body>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } }
  );
}

/** Resposta JSON de autenticacao recusada vira a pagina de erro da aba. */
export async function paginaDaRespostaAzul(titulo: string, resposta: NextResponse) {
  const corpo = (await resposta.json().catch(() => null)) as { message?: string } | null;
  return paginaErroAzul(titulo, corpo?.message || "Sessão expirada. Faça login novamente.", resposta.status);
}
