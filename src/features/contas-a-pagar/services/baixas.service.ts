import { getSupabaseClient } from "@/lib/supabase/client";
import { fetchComSessao } from "@/lib/supabase/sessao";
import { ANEXO_CP_BUCKET, mimeDoArquivo, validarAnexo } from "../lib/anexos";
import { mensagemErroTitulo } from "../lib/titulos";
import type { ParcelaParaBaixa } from "../lib/baixas";

/**
 * Contas a Pagar, P7 (10/12/2026): baixa (pagamento registrado), estorno e pendência de diferença.
 * O comprovante sobe pelo link assinado da rota de anexos (finalidade COMPROVANTE, aceita quem tem
 * contas_pagar.baixar) e é registrado pela própria RPC da baixa, junto com ela: sem comprovante, nada
 * grava. Leitura pela RLS (contas_pagar.view).
 */
export type Resultado<T> = { ok: true; dado: T } | { ok: false; erro: string };

function mensagemErroBaixa(erro: { code?: string; message?: string } | null | undefined): string {
  const msg = erro?.message ?? "";
  if (erro?.code === "42501" || msg.startsWith("PERM:")) return "Sem permissão para esta ação no Contas a Pagar.";
  return mensagemErroTitulo(erro);
}

async function lerJson(r: Response): Promise<Record<string, unknown>> {
  try {
    return (await r.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export type ComprovanteEnviado = { caminho: string; nome: string; tipo_mime: string; tamanho: number };

/** Sobe o comprovante para a pasta do título (ainda sem registrar: a RPC da baixa registra). */
export async function enviarComprovante(tituloId: number, arquivo: File): Promise<Resultado<ComprovanteEnviado>> {
  const mime = mimeDoArquivo(arquivo.name, arquivo.type);
  const invalido = validarAnexo(arquivo.name, arquivo.type, arquivo.size, "COMPROVANTE");
  if (invalido) return { ok: false, erro: invalido };
  const prep = await fetchComSessao(`/api/contas-a-pagar/titulos/${tituloId}/anexos/preparar`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nome: arquivo.name, tipo: mime, tamanho: arquivo.size, finalidade: "COMPROVANTE" })
  });
  const corpo = await lerJson(prep);
  if (!prep.ok || corpo.success !== true) return { ok: false, erro: String(corpo.message ?? "Não foi possível preparar o envio do comprovante.") };
  const client = getSupabaseClient();
  if (!client) return { ok: false, erro: "Supabase não inicializado." };
  const caminho = String(corpo.caminho);
  const { error } = await client.storage.from(ANEXO_CP_BUCKET).uploadToSignedUrl(caminho, String(corpo.token), arquivo, { contentType: mime });
  if (error) return { ok: false, erro: `Falha ao enviar o comprovante "${arquivo.name}": ${error.message}` };
  return { ok: true, dado: { caminho, nome: arquivo.name, tipo_mime: mime, tamanho: arquivo.size } };
}

export type DadosBaixaBanco = {
  data_pagamento: string;
  conta_bancaria_id: string;
  forma_pagamento: string;
  observacoes: string;
  comprovante: ComprovanteEnviado;
};

export async function registrarBaixa(
  itens: Array<{ parcela_id: number; valor_pago: string; juros: string; desconto: string }>,
  dados: DadosBaixaBanco
): Promise<Resultado<{ baixaId: number; pendencias: number }>> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, erro: "Supabase não inicializado." };
  const { data, error } = await client.rpc("cp_baixa_registrar", { p_itens: itens, p_dados: dados });
  if (error) return { ok: false, erro: mensagemErroBaixa(error) };
  const r = data as { baixa?: { id: number }; pendencias?: unknown[] };
  return { ok: true, dado: { baixaId: Number(r.baixa?.id), pendencias: (r.pendencias ?? []).length } };
}

export async function complementarPendencia(
  pendenciaId: number,
  dados: DadosBaixaBanco & { valor_pago: string }
): Promise<Resultado<null>> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, erro: "Supabase não inicializado." };
  const { error } = await client.rpc("cp_pendencia_complementar", { p_pendencia: pendenciaId, p_dados: dados });
  if (error) return { ok: false, erro: mensagemErroBaixa(error) };
  return { ok: true, dado: null };
}

export async function estornarBaixa(baixaId: number, motivo: string): Promise<Resultado<null>> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, erro: "Supabase não inicializado." };
  const { error } = await client.rpc("cp_baixa_estornar", { p_baixa: baixaId, p_motivo: motivo });
  if (error) return { ok: false, erro: mensagemErroBaixa(error) };
  return { ok: true, dado: null };
}

export async function aceitarPendencia(pendenciaId: number, motivo: string): Promise<Resultado<null>> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, erro: "Supabase não inicializado." };
  const { error } = await client.rpc("cp_pendencia_aceitar", { p_pendencia: pendenciaId, p_motivo: motivo });
  if (error) return { ok: false, erro: mensagemErroBaixa(error) };
  return { ok: true, dado: null };
}

export type ContaPagamento = { id: number; empresa_id: number; apelido: string };

export async function lerContasAtivas(): Promise<ContaPagamento[]> {
  const client = getSupabaseClient();
  if (!client) return [];
  const { data } = await client.from("cp_contas_bancarias").select("id,empresa_id,apelido").eq("ativa", true).order("apelido");
  return (data ?? []) as ContaPagamento[];
}

export async function lerParcelasDoTitulo(tituloId: number): Promise<Resultado<Array<ParcelaParaBaixa & { parcela_situacao: string; titulo_situacao: string }>>> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, erro: "Supabase não inicializado." };
  const { data, error } = await client
    .from("vw_cp_parcelas")
    .select("parcela_id,titulo_id,parcela_numero,parcelas_total,vencimento,valor_a_pagar,fornecedor_nome,empresa_id,parcela_situacao,titulo_situacao")
    .eq("titulo_id", tituloId)
    .order("parcela_numero");
  if (error) return { ok: false, erro: mensagemErroTitulo(error) };
  return {
    ok: true,
    dado: ((data ?? []) as Array<ParcelaParaBaixa & { parcela_situacao: string; titulo_situacao: string }>).map((p) => ({ ...p, valor_a_pagar: Number(p.valor_a_pagar) }))
  };
}

export type BaixaDoTitulo = {
  id: number;
  data_pagamento: string;
  conta_apelido: string;
  forma_pagamento: string;
  valor_pago_total: number;
  situacao: string;
  estorno_motivo: string | null;
  estornado_em: string | null;
  comprovante_anexo_id: number;
  pendencia_id: number | null;
  criado_em: string;
  outros_titulos: number[];
  itens: Array<{ parcela_id: number; parcela_numero: number | null; valor_devido: number; valor_pago: number; juros: number; desconto: number; diferenca: number }>;
};

export type PendenciaDoTitulo = {
  id: number;
  parcela_id: number;
  baixa_id: number;
  valor_devido: number;
  valor_pago: number;
  diferenca: number;
  situacao: string;
  resolucao_motivo: string | null;
  resolvido_em: string | null;
  criado_em: string;
};

/** Baixas que tocam o título (com as parcelas dele) e as pendências do título. */
export async function lerPagamentosDoTitulo(tituloId: number): Promise<Resultado<{ baixas: BaixaDoTitulo[]; pendencias: PendenciaDoTitulo[] }>> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, erro: "Supabase não inicializado." };
  const [itensR, pendR] = await Promise.all([
    client
      .from("cp_baixa_parcelas")
      .select("baixa_id,parcela_id,titulo_id,valor_devido,valor_pago,juros,desconto,diferenca,parcela:cp_parcelas(numero)")
      .eq("titulo_id", tituloId),
    client.from("cp_pendencias").select("*").eq("titulo_id", tituloId).order("criado_em", { ascending: false })
  ]);
  const erro = itensR.error ?? pendR.error;
  if (erro) return { ok: false, erro: mensagemErroTitulo(erro) };
  type Item = { baixa_id: number; parcela_id: number; titulo_id: number; valor_devido: number; valor_pago: number; juros: number; desconto: number; diferenca: number; parcela: { numero: number } | null };
  const itens = (itensR.data ?? []) as unknown as Item[];
  const ids = [...new Set(itens.map((i) => i.baixa_id))];
  let baixas: BaixaDoTitulo[] = [];
  if (ids.length) {
    const [bR, outrosR] = await Promise.all([
      client
        .from("cp_baixas")
        .select("id,data_pagamento,forma_pagamento,valor_pago,situacao,estorno_motivo,estornado_em,comprovante_anexo_id,pendencia_id,criado_em,conta:cp_contas_bancarias(apelido)")
        .in("id", ids)
        .order("criado_em", { ascending: false }),
      client.from("cp_baixa_parcelas").select("baixa_id,titulo_id").in("baixa_id", ids)
    ]);
    const e2 = bR.error ?? outrosR.error;
    if (e2) return { ok: false, erro: mensagemErroTitulo(e2) };
    type B = { id: number; data_pagamento: string; forma_pagamento: string; valor_pago: number; situacao: string; estorno_motivo: string | null; estornado_em: string | null; comprovante_anexo_id: number; pendencia_id: number | null; criado_em: string; conta: { apelido: string } | null };
    const outros = (outrosR.data ?? []) as Array<{ baixa_id: number; titulo_id: number }>;
    baixas = ((bR.data ?? []) as unknown as B[]).map((b) => ({
      id: b.id,
      data_pagamento: b.data_pagamento,
      conta_apelido: b.conta?.apelido ?? "",
      forma_pagamento: b.forma_pagamento,
      valor_pago_total: Number(b.valor_pago),
      situacao: b.situacao,
      estorno_motivo: b.estorno_motivo,
      estornado_em: b.estornado_em,
      comprovante_anexo_id: b.comprovante_anexo_id,
      pendencia_id: b.pendencia_id,
      criado_em: b.criado_em,
      outros_titulos: [...new Set(outros.filter((o) => o.baixa_id === b.id && o.titulo_id !== tituloId).map((o) => o.titulo_id))],
      itens: itens
        .filter((i) => i.baixa_id === b.id)
        .map((i) => ({
          parcela_id: i.parcela_id,
          parcela_numero: i.parcela?.numero ?? null,
          valor_devido: Number(i.valor_devido),
          valor_pago: Number(i.valor_pago),
          juros: Number(i.juros),
          desconto: Number(i.desconto),
          diferenca: Number(i.diferenca)
        }))
    }));
  }
  const pendencias = ((pendR.data ?? []) as PendenciaDoTitulo[]).map((p) => ({
    ...p,
    valor_devido: Number(p.valor_devido),
    valor_pago: Number(p.valor_pago),
    diferenca: Number(p.diferenca)
  }));
  return { ok: true, dado: { baixas, pendencias } };
}
