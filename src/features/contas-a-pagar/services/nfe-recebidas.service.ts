import { getSupabaseClient } from "@/lib/supabase/client";
import { fetchComSessao } from "@/lib/supabase/sessao";
import { mensagemErroTitulo } from "../lib/titulos";
import { MOTIVO_ANTERIOR_AUTOMACAO, type LinhaSimulacao } from "../lib/nfe-recebidas";

/**
 * Contas a Pagar, etapa 2 (11/12/2026): notas de fornecedor recebidas pela Focus, pela tela.
 * Leitura pela RLS (contas_pagar.view); liga/desliga e ignorar pelas RPCs; tudo que fala com a Focus
 * (simular, aceitar com ciência, XML, procurar chave) pelas rotas /api/contas-a-pagar/nfe-recebidas.
 */
export type Resultado<T> = { ok: true; dado: T } | { ok: false; erro: string };

export type NotaRecebida = {
  id: number;
  empresa_id: number;
  chave: string;
  emitente_documento: string | null;
  emitente_nome: string | null;
  valor_total: number | null;
  data_emissao: string | null;
  estado: string;
  motivo: string | null;
  nfe_completa: boolean;
  manifestacao: string | null;
  aceita_em: string | null;
  titulo_id: number | null;
  ultimo_erro: string | null;
};

export type Automacao = {
  empresa_id: number;
  ativo: boolean;
  ligado_em: string | null;
  desligado_em: string | null;
  versao_cursor: number;
  ultima_rodada_em: string | null;
  ultima_rodada_resumo: Record<string, unknown> | null;
};

export type StatusServidor = {
  rodadaConfigurada: boolean;
  empresas: Array<{ id: number; token: boolean; variaveis: string[] }>;
};

async function lerJson(r: Response): Promise<Record<string, unknown>> {
  try {
    return (await r.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

const CAMPOS_NOTA = "id,empresa_id,chave,emitente_documento,emitente_nome,valor_total,data_emissao,estado,motivo,nfe_completa,manifestacao,aceita_em,titulo_id,ultimo_erro";
const normalizar = (lista: Record<string, unknown>[]) =>
  lista.map((n) => ({ ...n, valor_total: n.valor_total === null ? null : Number(n.valor_total) })) as NotaRecebida[];

/**
 * Quadro "Notas recebidas": notas no quadro (menos as emitidas antes da ligação) e aceitas esperando o
 * XML. Com `anteriores`, só as emitidas antes da ligação (filtro "Anteriores à automação").
 */
export async function listarQuadro(anteriores = false): Promise<Resultado<NotaRecebida[]>> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, erro: "Supabase não inicializado." };
  const padrao = `${MOTIVO_ANTERIOR_AUTOMACAO}%`;
  if (anteriores) {
    const { data, error } = await client.from("cp_nfe_recebidas").select(CAMPOS_NOTA)
      .eq("estado", "NO_QUADRO").like("motivo", padrao).order("data_emissao", { ascending: false }).limit(500);
    if (error) return { ok: false, erro: mensagemErroTitulo(error) };
    return { ok: true, dado: normalizar(data ?? []) };
  }
  const [quadro, aceitas] = await Promise.all([
    client.from("cp_nfe_recebidas").select(CAMPOS_NOTA).eq("estado", "NO_QUADRO").not("motivo", "like", padrao)
      .order("data_emissao", { ascending: false }).limit(300),
    client.from("cp_nfe_recebidas").select(CAMPOS_NOTA).eq("estado", "CIENCIA_REGISTRADA").not("aceita_em", "is", null)
      .order("data_emissao", { ascending: false }).limit(300)
  ]);
  const erro = quadro.error ?? aceitas.error;
  if (erro) return { ok: false, erro: mensagemErroTitulo(erro) };
  const juntas = normalizar([...(quadro.data ?? []), ...(aceitas.data ?? [])]);
  juntas.sort((x, y) => String(y.data_emissao ?? "").localeCompare(String(x.data_emissao ?? "")));
  return { ok: true, dado: juntas };
}

/** Quantas notas estão no filtro "Anteriores à automação". */
export async function contarAnteriores(): Promise<number> {
  const client = getSupabaseClient();
  if (!client) return 0;
  const { count } = await client.from("cp_nfe_recebidas").select("id", { count: "exact", head: true })
    .eq("estado", "NO_QUADRO").like("motivo", `${MOTIVO_ANTERIOR_AUTOMACAO}%`);
  return count ?? 0;
}

export async function lerAutomacao(): Promise<Resultado<Automacao[]>> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, erro: "Supabase não inicializado." };
  const { data, error } = await client
    .from("cp_nfe_automacao")
    .select("empresa_id,ativo,ligado_em,desligado_em,versao_cursor,ultima_rodada_em,ultima_rodada_resumo");
  if (error) return { ok: false, erro: mensagemErroTitulo(error) };
  return { ok: true, dado: (data ?? []) as Automacao[] };
}

export async function definirAutomacao(empresaId: number, ativo: boolean): Promise<Resultado<null>> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, erro: "Supabase não inicializado." };
  const { error } = await client.rpc("cp_nfe_automacao_definir", { p_empresa: empresaId, p_ativo: ativo });
  if (error) return { ok: false, erro: mensagemErroTitulo(error) };
  return { ok: true, dado: null };
}

export async function lerStatusServidor(): Promise<Resultado<StatusServidor>> {
  const r = await fetchComSessao("/api/contas-a-pagar/nfe-recebidas/status");
  const j = await lerJson(r);
  if (!r.ok || j.success !== true) return { ok: false, erro: String(j.message ?? "Não foi possível ler o estado do servidor.") };
  return { ok: true, dado: j as unknown as StatusServidor };
}

export async function simularAutomacao(empresaId: number, ligadoEm: string): Promise<Resultado<{ listadas: number; linhas: LinhaSimulacao[] }>> {
  const r = await fetchComSessao("/api/contas-a-pagar/nfe-recebidas/simular", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ empresa_id: empresaId, ligado_em: ligadoEm })
  });
  const j = await lerJson(r);
  if (!r.ok || j.success !== true) return { ok: false, erro: String(j.message ?? "Não foi possível simular.") };
  return { ok: true, dado: { listadas: Number(j.listadas ?? 0), linhas: (j.linhas ?? []) as LinhaSimulacao[] } };
}

/** Aceitar: a rota registra a ciência na Sefaz quando a nota ainda precisa (uma nota, no clique). */
export async function aceitarNota(id: number): Promise<Resultado<{ nfeCompleta: boolean; cienciaFeita: boolean }>> {
  const r = await fetchComSessao(`/api/contas-a-pagar/nfe-recebidas/${id}/aceitar`, { method: "POST" });
  const j = await lerJson(r);
  if (!r.ok || j.success !== true) return { ok: false, erro: String(j.message ?? "Não foi possível aceitar a nota.") };
  const nota = (j.nota ?? {}) as Record<string, unknown>;
  return { ok: true, dado: { nfeCompleta: nota.nfe_completa === true, cienciaFeita: j.cienciaFeita === true } };
}

export async function ignorarNota(id: number, motivo: string): Promise<Resultado<null>> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, erro: "Supabase não inicializado." };
  const { error } = await client.rpc("cp_nfe_recebida_ignorar", { p_nota: id, p_motivo: motivo });
  if (error) return { ok: false, erro: mensagemErroTitulo(error) };
  return { ok: true, dado: null };
}

/** XML completo da nota recebida (para a importação da P5). */
export async function xmlDaNotaRecebida(id: number): Promise<Resultado<{ empresaId: number; chave: string; xml: string }>> {
  const r = await fetchComSessao(`/api/contas-a-pagar/nfe-recebidas/${id}/xml`);
  const j = await lerJson(r);
  if (!r.ok || j.success !== true) return { ok: false, erro: String(j.message ?? "Não foi possível baixar o XML.") };
  return { ok: true, dado: { empresaId: Number(j.empresa_id), chave: String(j.chave), xml: String(j.xml) } };
}

export type ChaveNaFocus =
  | { encontrada: false; motivo: string }
  | {
      encontrada: true;
      resumo: { emitente: string; documento: string; valor_total: string | null; data_emissao: string | null; situacao: string; manifestacao: string | null; completa: boolean };
      xml: string | null;
    };

/** "Ler chave da DANFE": procura a nota entre as recebidas pela Focus (só GET, sem ciência). */
export async function procurarChaveNaFocus(empresaId: number, chave: string): Promise<Resultado<ChaveNaFocus>> {
  const r = await fetchComSessao(`/api/contas-a-pagar/nfe-recebidas/chave?empresa=${empresaId}&chave=${chave}`);
  const j = await lerJson(r);
  if (!r.ok || j.success !== true) return { ok: false, erro: String(j.message ?? "Não foi possível consultar a Focus.") };
  return { ok: true, dado: j as unknown as ChaveNaFocus };
}

// ---------------------------------------------------------------------------------------------
// Detalhe da linha do quadro (14/12/2026): só leitura; "Ver nota completa" registra a ciência só da nota.

export type DetalheNota = {
  focus: { manifestacao: string | null; completa: boolean } | { erro: string };
  receita:
    | { estado: "OK"; razaoSocial: string; fantasia: string; cidadeUf: string; atividadePrincipal: string; insEstadual: string }
    | { estado: "SEM_CNPJ" | "NAO_ENCONTRADO" | "INDISPONIVEL" };
  xml: null | {
    ie: string;
    numero: string;
    serie: string;
    valorNota: number;
    itens: Array<{ descricao: string; quantidade: number; unidade: string; valorUnitario: number; valorTotal: number; cfop: string }>;
    duplicatas: Array<{ numero: string; vencimento: string; valor: number }>;
    compra: { ok: boolean; motivo: string };
  };
};

export async function detalheNota(id: number): Promise<Resultado<DetalheNota>> {
  const r = await fetchComSessao(`/api/contas-a-pagar/nfe-recebidas/${id}/detalhe`);
  const j = await lerJson(r);
  if (!r.ok || j.success !== true) return { ok: false, erro: String(j.message ?? "Não foi possível ler a nota.") };
  return { ok: true, dado: j as unknown as DetalheNota };
}

/** "Ver nota completa": ciência só desta nota (no clique). Não aceita nem importa. */
export async function verNotaCompleta(
  id: number
): Promise<{ ok: true; dado: { cienciaFeita: boolean; completa: boolean } } | { ok: false; erro: string; prazoEncerrado: boolean }> {
  try {
    const r = await fetchComSessao(`/api/contas-a-pagar/nfe-recebidas/${id}/ciencia`, { method: "POST" });
    const j = await lerJson(r);
    if (!r.ok || j.success !== true) {
      return { ok: false, erro: String(j.message ?? "Não foi possível registrar a ciência."), prazoEncerrado: j.code === "PRAZO" };
    }
    return { ok: true, dado: { cienciaFeita: j.cienciaFeita === true, completa: j.completa === true } };
  } catch {
    return { ok: false, erro: "Sem resposta do servidor: a ciência não foi confirmada. Tente de novo.", prazoEncerrado: false };
  }
}

/** Data de autorização das notas (só leitura), para contar os 10 dias da ciência. Falha: {} (conta pela emissão). */
export async function lerAutorizacoes(ids: number[]): Promise<Record<number, string>> {
  if (ids.length === 0) return {};
  try {
    const r = await fetchComSessao(`/api/contas-a-pagar/nfe-recebidas/prazos?ids=${ids.join(",")}`);
    const j = await lerJson(r);
    return r.ok && j.success === true ? ((j.autorizacoes ?? {}) as Record<number, string>) : {};
  } catch {
    return {};
  }
}

export async function linkDanfe(id: number): Promise<Resultado<string>> {
  const r = await fetchComSessao(`/api/contas-a-pagar/nfe-recebidas/${id}/danfe`);
  const j = await lerJson(r);
  if (!r.ok || j.success !== true) return { ok: false, erro: String(j.message ?? "Não foi possível abrir o DANFE.") };
  return { ok: true, dado: String(j.url) };
}
