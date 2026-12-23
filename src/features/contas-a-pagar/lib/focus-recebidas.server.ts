import { autorizacaoDoXml, TOKEN_FOCUS_POR_CNPJ, xmlCompleto } from "./nfe-recebidas";

/**
 * Focus NFe, serviço de NF-e recebidas (etapa 2 do Contas a Pagar, 11/12/2026). SÓ NO SERVIDOR.
 *
 * Leitura (GET): listar as notas emitidas contra o CNPJ pelo cursor `versao`, consultar uma pela chave,
 * baixar o XML. Escrita na Sefaz: só `registrarCiencia` (POST /manifesto com tipo "ciencia"), chamada
 * pela rodada para nota de fornecedor conhecido e pela rota de aceite, uma nota por vez. Confirmação,
 * desconhecimento e operação não realizada não existem aqui.
 *
 * O token de produção da empresa vem de variável de ambiente (TOKEN_FOCUS_POR_CNPJ) e nunca é logado.
 */

const BASE = "https://api.focusnfe.com.br/v2";
const TEMPO_MS = 20_000;

export type ResumoFocus = {
  chave_nfe: string;
  nome_emitente?: string;
  documento_emitente?: string;
  valor_total?: string;
  data_emissao?: string;
  situacao?: string;
  manifestacao_destinatario?: string | null;
  nfe_completa?: boolean | string;
  tipo_nfe?: string;
  versao?: number;
};

export function tokenDaEmpresa(cnpj: string): string | null {
  for (const nome of TOKEN_FOCUS_POR_CNPJ[String(cnpj ?? "").replace(/\D/g, "")] ?? []) {
    const v = process.env[nome]?.trim();
    if (v) return v;
  }
  return null;
}

function cabecalho(token: string): Record<string, string> {
  return { Authorization: `Basic ${Buffer.from(`${token}:`).toString("base64")}` };
}

async function chamar(url: string, init: RequestInit): Promise<Response> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), TEMPO_MS);
  try {
    return await fetch(url, { ...init, signal: ctl.signal, cache: "no-store" });
  } finally {
    clearTimeout(t);
  }
}

async function mensagemDeErro(r: Response): Promise<string> {
  const texto = await r.text().catch(() => "");
  try {
    const j = JSON.parse(texto) as Record<string, unknown>;
    return `Focus ${r.status}: ${String(j.mensagem ?? j.mensagem_sefaz ?? j.codigo ?? texto).slice(0, 300)}`;
  } catch {
    return `Focus ${r.status}: ${texto.slice(0, 200)}`;
  }
}

export type Lista = { ok: true; notas: ResumoFocus[]; maxVersao: number } | { ok: false; erro: string; status: number };

/** Lista a partir de `versao` (exclusivo), em páginas de até 100, até `maxPaginas`. */
export async function listarRecebidas(token: string, cnpj: string, versao: number, maxPaginas = 10): Promise<Lista> {
  const notas: ResumoFocus[] = [];
  let cursor = versao;
  for (let i = 0; i < maxPaginas; i++) {
    const r = await chamar(`${BASE}/nfes_recebidas?cnpj=${cnpj}&versao=${cursor}`, { method: "GET", headers: cabecalho(token) });
    if (!r.ok) return { ok: false, erro: await mensagemDeErro(r), status: r.status };
    const pagina = (await r.json()) as ResumoFocus[];
    const max = Number(r.headers.get("x-max-version") ?? 0);
    notas.push(...(Array.isArray(pagina) ? pagina : []));
    const total = Number(r.headers.get("x-total-count") ?? 0);
    if (!Array.isArray(pagina) || pagina.length < 100 || !max || max <= cursor || notas.length >= total) {
      cursor = Math.max(cursor, max || 0);
      break;
    }
    cursor = max;
  }
  const maior = notas.reduce((m, n) => Math.max(m, Number(n.versao ?? 0)), cursor);
  // A mesma chave volta uma vez por versão (a manifestação gera versão nova): fica a mais nova.
  const porChave = new Map<string, ResumoFocus>();
  for (const n of notas) {
    const atual = porChave.get(n.chave_nfe);
    if (!atual || Number(n.versao ?? 0) >= Number(atual.versao ?? 0)) porChave.set(n.chave_nfe, n);
  }
  return { ok: true, notas: [...porChave.values()], maxVersao: maior };
}

export type Consulta = { ok: true; nota: ResumoFocus } | { ok: false; erro: string; status: number };

export async function consultarRecebida(token: string, chave: string): Promise<Consulta> {
  const r = await chamar(`${BASE}/nfes_recebidas/${chave}.json`, { method: "GET", headers: cabecalho(token) });
  if (!r.ok) return { ok: false, erro: await mensagemDeErro(r), status: r.status };
  return { ok: true, nota: (await r.json()) as ResumoFocus };
}

export type Xml = { ok: true; completo: boolean; xml: string } | { ok: false; erro: string; status: number };

export async function baixarXmlRecebida(token: string, chave: string): Promise<Xml> {
  const r = await chamar(`${BASE}/nfes_recebidas/${chave}.xml`, { method: "GET", headers: cabecalho(token) });
  if (!r.ok) return { ok: false, erro: await mensagemDeErro(r), status: r.status };
  const xml = await r.text();
  return { ok: true, completo: xmlCompleto(xml), xml };
}

export type Ciencia = { ok: true; protocolo: string } | { ok: false; erro: string; foraDoPrazo?: boolean };

/**
 * Ciência da operação na Sefaz (evento 210210) para UMA nota. Duplicidade de evento (573) conta como
 * feita. Nunca chamar em lote fora da rodada nem ao listar.
 * Só é sucesso com 135 ou 136 da Sefaz (ou "evento_registrado" sem código): recusa com outro código, como
 * 596 (evento fora do prazo), volta sempre como erro, com o motivo.
 */
export async function registrarCiencia(token: string, chave: string): Promise<Ciencia> {
  const r = await chamar(`${BASE}/nfes_recebidas/${chave}/manifesto`, {
    method: "POST",
    headers: { ...cabecalho(token), "Content-Type": "application/json" },
    body: JSON.stringify({ tipo: "ciencia" })
  });
  const texto = await r.text().catch(() => "");
  let j: Record<string, unknown> = {};
  try {
    j = JSON.parse(texto) as Record<string, unknown>;
  } catch {
    /* corpo não JSON */
  }
  const statusSefaz = String(j.status_sefaz ?? "");
  if (r.ok && (statusSefaz === "135" || statusSefaz === "136" || (statusSefaz === "" && j.status === "evento_registrado"))) {
    return { ok: true, protocolo: String(j.protocolo ?? "") };
  }
  if (statusSefaz === "573" || /duplicidade de evento/i.test(String(j.mensagem_sefaz ?? j.mensagem ?? ""))) {
    return { ok: true, protocolo: "" };
  }
  const motivo = String(j.mensagem_sefaz ?? j.mensagem ?? texto).slice(0, 300);
  return {
    ok: false,
    erro: `Focus ${r.status}: ${motivo}${statusSefaz ? ` (Sefaz ${statusSefaz})` : ""}`,
    foraDoPrazo: statusSefaz === "596" || /fora d[oe] prazo/i.test(motivo)
  };
}

/** Autorização da nota na Sefaz (só GET do XML, completo ou resumo). Falha ou sem a data: null. */
export async function lerAutorizacao(token: string, chave: string): Promise<string | null> {
  try {
    const x = await baixarXmlRecebida(token, chave);
    return x.ok ? autorizacaoDoXml(x.xml) : null;
  } catch {
    return null;
  }
}

export type Danfe = { ok: true; url: string } | { ok: false; erro: string; status: number };

/** Link do DANFE (PDF): a Focus responde 302 com a URL temporária no Location (só GET). */
export async function linkDanfeRecebida(token: string, chave: string): Promise<Danfe> {
  const r = await chamar(`${BASE}/nfes_recebidas/${chave}.pdf`, { method: "GET", headers: cabecalho(token), redirect: "manual" });
  const destino = r.headers.get("location");
  if (r.status >= 300 && r.status < 400 && destino) return { ok: true, url: destino };
  if (!r.ok) return { ok: false, erro: await mensagemDeErro(r), status: r.status };
  return { ok: false, erro: "A Focus não devolveu o link do DANFE.", status: 502 };
}
