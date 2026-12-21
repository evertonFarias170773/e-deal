import { getSupabaseClient } from "@/lib/supabase/client";
import type { BaseRetiradaAzul, EtiquetaAzul, ServicoAzul, UnidadeRetiradaAzul, VolumeAzul } from "../lib/azul-awb";

/**
 * Cliente das rotas da AWB da Azul. Mesmo desenho de `recotacao.client.ts`: o
 * token da sessao vai no header. Quem decide e valida e o servidor.
 */

async function tokenSessao(): Promise<string | null> {
  const client = getSupabaseClient();
  const sessionResult = client ? await client.auth.getSession() : null;
  return sessionResult?.data?.session?.access_token ?? null;
}

export type PreparoAzul = {
  ambiente: "sandbox" | "producao";
  nfe: { chave: string; valorTotal: number; dataEmissao: string; origemData: "emissao" | "autorizacao" };
  destinatario: {
    nome: string;
    documento: string;
    ie: string;
    email: string;
    telefone: string;
    cidade: string;
    uf: string;
    cep: string;
  };
  qtdVolumes: number;
  pesoPorVolumeKg: number | null;
  naturezaPadrao: string;
  baseDestino: BaseRetiradaAzul | null;
  avisosBase: string[];
  /** Bases para a Expedicao escolher (21/12/2026): sugerida primeiro. */
  unidadesRetirada: UnidadeRetiradaAzul[];
};

export type EmissaoAzulInput = {
  idInt: number;
  servico: ServicoAzul;
  natureza: string;
  unidadeDestino: string;
  volumes: VolumeAzul[];
  destinatario: { ie: string; isento: boolean; email: string; telefone: string };
  /** Confirmacao explicita depois do aviso "Este pedido já tem a AWB X" (code JA_TEM_AWB). */
  confirmarAwbExistente?: boolean;
};

type Resposta<T> = ({ success: true } & T) | { success: false; errorMessage: string; code?: string };

async function postar<T>(caminho: string, corpo: unknown): Promise<Resposta<T>> {
  const token = await tokenSessao();
  if (!token) return { success: false, errorMessage: "Sessão expirada. Faça login novamente." };
  try {
    const res = await fetch(caminho, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(corpo)
    });
    const data = (await res.json().catch(() => null)) as (T & { success?: boolean; message?: string; code?: string }) | null;
    if (res.ok && data?.success) return { ...(data as T), success: true };
    return { success: false, errorMessage: data?.message || `Falha (HTTP ${res.status}).`, code: data?.code };
  } catch {
    return { success: false, errorMessage: "Falha de conexão. Tente de novo." };
  }
}

export function prepararAwbAzul(idInt: number) {
  return postar<PreparoAzul>("/api/expedicao/azul/preparar", { id_int: idInt });
}

/** `texto`: o Conhecimento gravado ("AWB: <numero> AZUL LOGÍSTICA <SERVICO>") ou o que ja estava. */
export type RastreioDaAwb = { decisao: "gravar" | "igual" | "manter" | "falhou"; atual: string | null; texto?: string };

export function emitirAwbAzul(input: EmissaoAzulInput) {
  return postar<{ awb: string; ambiente: "sandbox" | "producao"; rastreio?: RastreioDaAwb; medidasGravadas?: boolean; baseDestino?: string }>("/api/expedicao/azul/awb", {
    id_int: input.idInt,
    servico: input.servico,
    natureza: input.natureza,
    unidade_destino: input.unidadeDestino,
    volumes: input.volumes,
    destinatario: input.destinatario,
    confirmar_awb_existente: input.confirmarAwbExistente === true
  });
}

export type ResultadoEtiquetaAzul =
  | { success: true; formato: "pdf" | "url" }
  | { success: true; formato: "zpl"; aviso: string }
  | { success: false; errorMessage: string };

function baixarArquivo(blob: Blob, nome: string) {
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = nome;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
}

function pdfDeBase64(base64: string): Blob {
  const binario = atob(base64);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i += 1) bytes[i] = binario.charCodeAt(i);
  return new Blob([bytes], { type: "application/pdf" });
}

/**
 * "Etiqueta Azul" (21/12/2026): a aba abre SINCRONAMENTE no clique (anti popup-block)
 * direto na rota GET, que autentica pelo cookie e devolve o PDF com o nome
 * "Etiqueta Azul - AWB 577-<numero> - Pedido <numero>.pdf" (abrir e baixar); erro
 * aparece na propria aba. Aba bloqueada: pede pelo POST e baixa com o mesmo nome.
 */
export async function abrirEtiquetaAzul(idInt: number): Promise<ResultadoEtiquetaAzul> {
  const aba = typeof window !== "undefined" ? window.open(`/api/expedicao/azul/etiqueta?id_int=${idInt}`, "_blank") : null;
  if (aba) return { success: true, formato: "pdf" };

  const r = await postar<{ awb: string; nome: string; etiqueta: EtiquetaAzul }>("/api/expedicao/azul/etiqueta", { id_int: idInt });
  if (!r.success) return { success: false, errorMessage: r.errorMessage };
  const { etiqueta, awb, nome } = r;

  if (etiqueta.formato === "pdf") {
    const blobs = etiqueta.base64.map(pdfDeBase64);
    blobs.forEach((b, i) => baixarArquivo(b, blobs.length > 1 ? nome.replace(/\.pdf$/, ` - Volume ${i + 1}.pdf`) : nome));
    return { success: true, formato: "pdf" };
  }
  if (etiqueta.formato === "url") {
    window.location.assign(etiqueta.url);
    return { success: true, formato: "url" };
  }
  if (etiqueta.formato === "zpl") {
    baixarArquivo(new Blob([etiqueta.texto], { type: "text/plain" }), nome.replace(/\.pdf$/, ".zpl"));
    return {
      success: true,
      formato: "zpl",
      aviso: `A Azul devolveu a etiqueta da AWB ${awb} em ZPL, para impressora térmica. O arquivo .zpl foi baixado; o navegador não abre esse formato.`
    };
  }
  return { success: false, errorMessage: "A Azul devolveu a etiqueta num formato que o Vibe não reconhece." };
}

/**
 * "Minuta Azul" (21/12/2026): PDF A4 da AWB, montado no servidor com os dados da Azul.
 * Mesmo desenho da etiqueta: aba na rota GET, com o nome
 * "Minuta Azul - AWB 577-<numero> - Pedido <numero>.pdf"; aba bloqueada baixa pelo POST.
 */
export async function abrirMinutaAzul(idInt: number): Promise<{ success: true } | { success: false; errorMessage: string }> {
  const aba = typeof window !== "undefined" ? window.open(`/api/expedicao/azul/minuta?id_int=${idInt}`, "_blank") : null;
  if (aba) return { success: true };
  const r = await postar<{ awb: string; nome: string; base64: string }>("/api/expedicao/azul/minuta", { id_int: idInt });
  if (!r.success) return { success: false, errorMessage: r.errorMessage };
  baixarArquivo(pdfDeBase64(r.base64), r.nome);
  return { success: true };
}
