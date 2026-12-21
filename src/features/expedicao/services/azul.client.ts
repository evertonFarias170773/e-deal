import { getSupabaseClient } from "@/lib/supabase/client";
import type { BaseRetiradaAzul, EtiquetaAzul, ServicoAzul, VolumeAzul } from "../lib/azul-awb";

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
  return postar<{ awb: string; ambiente: "sandbox" | "producao"; rastreio?: RastreioDaAwb; medidasGravadas?: boolean }>("/api/expedicao/azul/awb", {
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
 * "Etiqueta Azul": pede a etiqueta da AWB ao servidor e abre para imprimir.
 * A aba abre SINCRONAMENTE no clique (anti popup-block) e recebe o PDF depois.
 * PDF: abre na aba (varios volumes: o primeiro na aba, os demais baixam).
 * ZPL: fecha a aba, baixa o .zpl e devolve um aviso (o formato so aparece na
 * primeira emissao de producao; impressora termica, nao o navegador).
 */
export async function abrirEtiquetaAzul(idInt: number): Promise<ResultadoEtiquetaAzul> {
  const aba = typeof window !== "undefined" ? window.open("", "_blank") : null;
  const fechar = () => {
    try {
      aba?.close();
    } catch {
      // aba ja fechada
    }
  };
  const r = await postar<{ awb: string; etiqueta: EtiquetaAzul }>("/api/expedicao/azul/etiqueta", { id_int: idInt });
  if (!r.success) {
    fechar();
    return { success: false, errorMessage: r.errorMessage };
  }
  const { etiqueta, awb } = r;

  if (etiqueta.formato === "pdf") {
    const blobs = etiqueta.base64.map(pdfDeBase64);
    const primeira = URL.createObjectURL(blobs[0]);
    if (aba) aba.location.href = primeira;
    else baixarArquivo(blobs[0], `etiqueta_azul_${idInt}.pdf`);
    blobs.slice(1).forEach((b, i) => baixarArquivo(b, `etiqueta_azul_${idInt}_${i + 2}.pdf`));
    return { success: true, formato: "pdf" };
  }
  if (etiqueta.formato === "url") {
    if (aba) aba.location.href = etiqueta.url;
    else window.open(etiqueta.url, "_blank");
    return { success: true, formato: "url" };
  }
  if (etiqueta.formato === "zpl") {
    fechar();
    baixarArquivo(new Blob([etiqueta.texto], { type: "text/plain" }), `etiqueta_azul_${idInt}.zpl`);
    return {
      success: true,
      formato: "zpl",
      aviso: `A Azul devolveu a etiqueta da AWB ${awb} em ZPL, para impressora térmica. O arquivo .zpl foi baixado; o navegador não abre esse formato.`
    };
  }
  fechar();
  return { success: false, errorMessage: "A Azul devolveu a etiqueta num formato que o Vibe não reconhece." };
}

/**
 * "Minuta Azul" (21/12/2026): PDF A4 da AWB, montado no servidor com os dados da Azul,
 * para acompanhar a carga na entrega na base. A aba abre no clique (anti popup-block).
 */
export async function abrirMinutaAzul(idInt: number): Promise<{ success: true } | { success: false; errorMessage: string }> {
  const aba = typeof window !== "undefined" ? window.open("", "_blank") : null;
  const r = await postar<{ awb: string; base64: string }>("/api/expedicao/azul/minuta", { id_int: idInt });
  if (!r.success) {
    try {
      aba?.close();
    } catch {
      // aba ja fechada
    }
    return { success: false, errorMessage: r.errorMessage };
  }
  const blob = pdfDeBase64(r.base64);
  if (aba) aba.location.href = URL.createObjectURL(blob);
  else baixarArquivo(blob, `minuta_azul_${idInt}.pdf`);
  return { success: true };
}
