/**
 * LINK DOS DOCUMENTOS DO PEDIDO DA LISITON (30/11/2026, decisão do Everton).
 *
 * `url_documentos` da API (opcional): a página da Lisiton com a nota e a
 * etiqueta/minuta do pedido. Só https e só de domínio da lista de
 * `integracao_lisiton_config.dominios_documentos`, com comparação EXATA do host
 * (subdomínio conta como outro domínio). A função do banco confere de novo.
 */
const MAX_URL = 1000;

export type ResultadoUrlDocumentos = { ok: true; url: string | null } | { ok: false; mensagem: string };

export function validarUrlDocumentos(valor: unknown, dominios: readonly string[]): ResultadoUrlDocumentos {
  if (valor === undefined || valor === null) return { ok: true, url: null };
  if (typeof valor !== "string") return { ok: false, mensagem: "url_documentos precisa ser um texto com o link." };
  const bruto = valor.trim();
  if (!bruto) return { ok: true, url: null };
  if (dominios.length === 0) {
    return {
      ok: false,
      mensagem: "url_documentos ainda não pode ser usado: nenhum domínio foi liberado no Vibe. Envie o pedido sem o campo ou fale com a Ideal."
    };
  }
  if (bruto.length > MAX_URL) return { ok: false, mensagem: `url_documentos passa de ${MAX_URL} caracteres.` };
  let url: URL | null = null;
  try {
    url = /[\s\\]/.test(bruto) ? null : new URL(bruto);
  } catch {
    url = null;
  }
  if (!url) return { ok: false, mensagem: "url_documentos não é um link válido." };
  if (url.protocol !== "https:") return { ok: false, mensagem: "url_documentos precisa começar com https://." };
  if (url.username || url.password || url.port) {
    return { ok: false, mensagem: "url_documentos não pode ter usuário, senha nem porta." };
  }
  if (!dominios.includes(url.hostname)) {
    return { ok: false, mensagem: `url_documentos: o domínio ${url.hostname} não está entre os permitidos (${dominios.join(", ")}).` };
  }
  return { ok: true, url: url.href };
}

/** Texto da tela (um domínio por linha ou separado por vírgula) -> lista sem repetição. */
export function dominiosDoTexto(texto: string): string[] {
  return Array.from(new Set(texto.split(/[\s,;]+/).map((d) => d.trim().toLowerCase()).filter(Boolean))).sort();
}

export const ROTULO_DOCUMENTOS = "Documentos";

/** Abre em nova aba, sem dar à página da Lisiton acesso à aba do Vibe. */
export function abrirDocumentos(url: string): void {
  if (!url.startsWith("https://")) return;
  window.open(url, "_blank", "noopener,noreferrer");
}

/** Item do menu do card da Expedição: só com link; sem link, nada entra no menu. */
export function itemDocumentos(url: string | undefined): Array<{ label: string; onClick: () => void }> {
  return url ? [{ label: ROTULO_DOCUMENTOS, onClick: () => abrirDocumentos(url) }] : [];
}
