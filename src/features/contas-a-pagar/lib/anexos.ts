/**
 * Contas a Pagar, P4 (10/12/2026): regras puras dos anexos do título. Mesmos limites do bucket
 * contas-pagar-anexos (migration 20261210e): 15 MB; PDF, imagem e XML.
 */

export const ANEXO_CP_BUCKET = "contas-pagar-anexos";
export const ANEXO_CP_MAX_BYTES = 15 * 1024 * 1024;

/** Tipo MIME aceito -> extensão gravada no caminho. */
export const ANEXO_CP_MIMES: Record<string, string> = {
  "application/pdf": "pdf",
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "application/xml": "xml",
  "text/xml": "xml"
};

export const ANEXO_CP_ACCEPT = [...Object.keys(ANEXO_CP_MIMES), ".xml"].join(",");

export const TIPOS_ANEXO: Array<{ valor: string; rotulo: string }> = [
  { valor: "NOTA", rotulo: "Nota fiscal" },
  { valor: "XML", rotulo: "XML" },
  { valor: "BOLETO", rotulo: "Boleto" },
  { valor: "CONTRATO", rotulo: "Contrato" },
  { valor: "RECIBO", rotulo: "Recibo" },
  { valor: "COMPROVANTE", rotulo: "Comprovante" }
];

export const rotuloTipoAnexo = (v: string) => TIPOS_ANEXO.find((t) => t.valor === v)?.rotulo ?? v;

/**
 * Tipo MIME efetivo: alguns navegadores mandam XML sem tipo ("") ou como octet-stream; pela
 * extensão .xml ele vira application/xml.
 */
export function mimeDoArquivo(nome: string, tipo: string): string {
  if (ANEXO_CP_MIMES[tipo]) return tipo;
  if (/\.xml$/i.test(nome)) return "application/xml";
  return tipo;
}

/** Tipo de anexo sugerido pelo arquivo (XML -> XML; o resto a pessoa escolhe). */
export function tipoSugerido(nome: string, mime: string): string {
  return mimeDoArquivo(nome, mime).includes("xml") ? "XML" : "";
}

/** Erro do arquivo antes de enviar, ou null. A rota e o bucket repetem as regras. */
export function validarAnexo(nome: string, mime: string, tamanho: number, tipoAnexo: string): string | null {
  if (!TIPOS_ANEXO.some((t) => t.valor === tipoAnexo)) return "Escolha o tipo do anexo.";
  if (!ANEXO_CP_MIMES[mimeDoArquivo(nome, mime)]) return `"${nome}": só PDF, imagem (PNG, JPG, WEBP) ou XML.`;
  if (!(tamanho > 0)) return `"${nome}" está vazio.`;
  if (tamanho > ANEXO_CP_MAX_BYTES) return `"${nome}" passa de 15 MB.`;
  return null;
}

export function tamanhoLegivel(bytes: number | null | undefined) {
  const b = Number(bytes ?? 0);
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${Math.round(b / 1024)} KB`;
  return `${(b / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}
