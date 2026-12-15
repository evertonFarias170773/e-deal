import { getSupabaseClient } from "@/lib/supabase/client";
import { fetchComSessao } from "@/lib/supabase/sessao";
import { empresaDoContasAPagar } from "../lib/empresas-do-modulo";
import {
  mensagemErroTitulo,
  parcelasParaBanco,
  tituloParaBanco,
  type ParcelaForm,
  type TituloForm
} from "../lib/titulos";

/**
 * Contas a Pagar, P3 (10/12/2026). Leitura direta (RLS: contas_pagar.view) de vw_cp_parcelas,
 * cp_titulos e cp_parcelas; gravação só pelas RPCs cp_titulo_salvar e cp_titulo_cancelar
 * (contas_pagar.lancar).
 */
export type Resultado<T> = { ok: true; dado: T } | { ok: false; erro: string };

export type LinhaParcela = {
  parcela_id: number;
  titulo_id: number;
  parcela_numero: number;
  parcelas_total: number;
  vencimento: string;
  valor: number;
  valor_a_pagar: number;
  parcela_situacao: string;
  titulo_situacao: string;
  empresa_id: number;
  empresa_nome: string | null;
  fornecedor_codigo: number | null;
  fornecedor_nome: string;
  tipo_documento: string;
  numero_documento: string | null;
  serie: string | null;
  valor_total: number;
  categoria_nome: string | null;
  forma_pagamento: string | null;
  tem_codigo_barras: boolean;
  tem_pix: boolean;
  semelhante_confirmado: boolean;
};

export type FiltrosLista = {
  empresaId: string;
  situacao: string;
  vencimentoDe: string;
  vencimentoAte: string;
  busca: string;
  /** "vencidos" | "hoje" | "proximos3" | "aguardando" | "pendencias" | "" */
  card: string;
};

/** aguardando = títulos aguardando aprovação; aguardandoParcelas = as parcelas deles. */
export type Contadores = { vencidos: number; hoje: number; proximos3: number; aguardando: number; aguardandoParcelas: number; pendencias: number };

const COLUNAS =
  "parcela_id,titulo_id,parcela_numero,parcelas_total,vencimento,valor,valor_a_pagar,parcela_situacao,titulo_situacao,empresa_id,empresa_nome,fornecedor_codigo,fornecedor_nome,tipo_documento,numero_documento,serie,valor_total,categoria_nome,forma_pagamento,tem_codigo_barras,tem_pix,semelhante_confirmado";

const SITUACOES_EM_ABERTO = ["RASCUNHO", "AGUARDANDO_APROVACAO", "APROVADO"];

export async function listarParcelas(
  f: FiltrosLista,
  janelas: { hoje: string; ate3dias: string; amanha: string }
): Promise<Resultado<{ linhas: LinhaParcela[]; contadores: Contadores }>> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, erro: "Supabase não inicializado." };

  const base = () => {
    let q = client.from("vw_cp_parcelas").select(COLUNAS, { count: "exact" });
    if (f.empresaId) q = q.eq("empresa_id", Number(f.empresaId));
    return q;
  };
  // Parcela em aberto de título ativo: o que entra nos cards de vencimento.
  const emAberto = () =>
    base().eq("parcela_situacao", "ABERTA").in("titulo_situacao", SITUACOES_EM_ABERTO);

  let lista = base();
  if (f.card === "vencidos") lista = emAberto().lt("vencimento", janelas.hoje);
  else if (f.card === "hoje") lista = emAberto().eq("vencimento", janelas.hoje);
  else if (f.card === "proximos3") lista = emAberto().gte("vencimento", janelas.amanha).lte("vencimento", janelas.ate3dias);
  else if (f.card === "aguardando") lista = base().eq("titulo_situacao", "AGUARDANDO_APROVACAO");
  // P7: parcela com pagamento de valor diferente, esperando o ADM.
  else if (f.card === "pendencias") lista = base().eq("parcela_situacao", "PENDENTE_CONFERENCIA");
  if (f.situacao) lista = lista.eq("titulo_situacao", f.situacao);
  if (f.vencimentoDe) lista = lista.gte("vencimento", f.vencimentoDe);
  if (f.vencimentoAte) lista = lista.lte("vencimento", f.vencimentoAte);
  if (f.busca.trim()) lista = lista.ilike("busca", `%${f.busca.trim().toLowerCase()}%`);

  const contar = (q: ReturnType<typeof base>) => q.limit(1);
  const [r, cv, ch, cp, ca, cpd, cap] = await Promise.all([
    lista.order("vencimento", { ascending: true }).order("titulo_id").order("parcela_numero").limit(500),
    contar(emAberto().lt("vencimento", janelas.hoje)),
    contar(emAberto().eq("vencimento", janelas.hoje)),
    contar(emAberto().gte("vencimento", janelas.amanha).lte("vencimento", janelas.ate3dias)),
    // 14/12: o card Aguardando aprovação conta TÍTULOS (a faixa de aprovação também), não parcelas.
    (() => {
      let q = client.from("cp_titulos").select("id", { count: "exact", head: true }).eq("situacao", "AGUARDANDO_APROVACAO");
      if (f.empresaId) q = q.eq("empresa_id", Number(f.empresaId));
      return q;
    })(),
    contar(base().eq("parcela_situacao", "PENDENTE_CONFERENCIA")),
    contar(base().eq("titulo_situacao", "AGUARDANDO_APROVACAO"))
  ]);
  const erro = r.error ?? cv.error ?? ch.error ?? cp.error ?? ca.error ?? cpd.error ?? cap.error;
  if (erro) return { ok: false, erro: mensagemErroTitulo(erro) };
  return {
    ok: true,
    dado: {
      linhas: ((r.data ?? []) as unknown as LinhaParcela[]).map((l) => ({
        ...l,
        valor: Number(l.valor),
        valor_a_pagar: Number(l.valor_a_pagar),
        valor_total: Number(l.valor_total)
      })),
      contadores: { vencidos: cv.count ?? 0, hoje: ch.count ?? 0, proximos3: cp.count ?? 0, aguardando: ca.count ?? 0, aguardandoParcelas: cap.count ?? 0, pendencias: cpd.count ?? 0 }
    }
  };
}

export type FornecedorOpcao = {
  cliente_id: string;
  codigo: number | null;
  nome: string;
  documento: string;
  categoria: string;
  ativo: boolean;
  bloqueado: boolean;
  forma_pagamento_padrao: string | null;
};

export type ContaOpcao = { id: number; empresa_id: number; apelido: string; ativa: boolean };
export type CategoriaOpcao = { id: number; pai_id: number | null; codigo: string | null; nome: string; ativa: boolean };
export type EmpresaOpcao = { id: number; nome: string; cnpj: string };

export async function lerEmpresas(): Promise<EmpresaOpcao[]> {
  const client = getSupabaseClient();
  if (!client) return [];
  const { data } = await client.from("empresas").select("id,nome_fantasia,empresa,cnpj").order("id");
  // Só as empresas do grupo: a DSEG (Lisiton) fica fora do módulo.
  return (data ?? [])
    .filter((x) => empresaDoContasAPagar(String(x.cnpj ?? "")))
    .map((x) => ({ id: Number(x.id), nome: String(x.nome_fantasia || x.empresa || `Empresa ${x.id}`), cnpj: String(x.cnpj ?? "") }));
}

export async function lerOpcoesDoFormulario(): Promise<
  Resultado<{
    fornecedores: FornecedorOpcao[];
    contas: ContaOpcao[];
    categorias: CategoriaOpcao[];
    empresas: EmpresaOpcao[];
    categoriaObrigatoria: boolean;
  }>
> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, erro: "Supabase não inicializado." };
  const [f, c, cat, e, obr] = await Promise.all([
    client
      .from("cp_fornecedores")
      .select("cliente_id,bloqueado,forma_pagamento_padrao,cliente:clientes(id_cliente,nome,fantasia,documento,categoria,ativo)"),
    client.from("cp_contas_bancarias").select("id,empresa_id,apelido,ativa").order("apelido"),
    client.from("cp_categorias").select("id,pai_id,codigo,nome,ativa"),
    client.from("empresas").select("id,nome_fantasia,empresa,cnpj").order("id"),
    client.rpc("cp__categoria_obrigatoria")
  ]);
  const erro = f.error ?? c.error ?? cat.error ?? e.error ?? obr.error;
  if (erro) return { ok: false, erro: mensagemErroTitulo(erro) };
  type LinhaForn = {
    cliente_id: string;
    bloqueado: boolean;
    forma_pagamento_padrao: string | null;
    cliente: { id_cliente: number | null; nome: string; fantasia: string | null; documento: string | null; categoria: string; ativo: boolean | null } | null;
  };
  const fornecedores = ((f.data ?? []) as unknown as LinhaForn[])
    .map((x) => ({
      cliente_id: x.cliente_id,
      codigo: x.cliente?.id_cliente ?? null,
      nome: (x.cliente?.fantasia || x.cliente?.nome || "").trim(),
      documento: x.cliente?.documento ?? "",
      categoria: x.cliente?.categoria ?? "",
      ativo: x.cliente?.ativo !== false,
      bloqueado: x.bloqueado,
      forma_pagamento_padrao: x.forma_pagamento_padrao
    }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  return {
    ok: true,
    dado: {
      fornecedores,
      contas: (c.data ?? []) as ContaOpcao[],
      categorias: (cat.data ?? []) as CategoriaOpcao[],
      empresas: (e.data ?? []).filter((x) => empresaDoContasAPagar(String(x.cnpj ?? ""))).map((x) => ({ id: Number(x.id), nome: String(x.nome_fantasia || x.empresa || `Empresa ${x.id}`), cnpj: String(x.cnpj ?? "") })),
      categoriaObrigatoria: obr.data === true
    }
  };
}

export type TituloLido = {
  titulo: Record<string, unknown> & { id: number; situacao: string };
  parcelas: Array<Record<string, unknown>>;
};

export async function lerTitulo(id: number): Promise<Resultado<TituloLido>> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, erro: "Supabase não inicializado." };
  const [t, p] = await Promise.all([
    client.from("cp_titulos").select("*").eq("id", id).maybeSingle(),
    client.from("cp_parcelas").select("*").eq("titulo_id", id).order("numero")
  ]);
  const erro = t.error ?? p.error;
  if (erro) return { ok: false, erro: mensagemErroTitulo(erro) };
  if (!t.data) return { ok: false, erro: `Título ${id} não encontrado.` };
  return { ok: true, dado: { titulo: t.data as TituloLido["titulo"], parcelas: p.data ?? [] } };
}

export type Semelhante = {
  titulo_id: number;
  parcela: number;
  vencimento: string;
  valor: number;
  numero_documento: string | null;
  situacao: string;
};

export type RespostaSalvar =
  | { ok: true; gravado: true; tituloId: number; mudancas: string[] }
  | { ok: true; gravado: false; semelhantes: Semelhante[] }
  | { ok: false; erro: string; duplicidade: boolean };

export async function salvarTitulo(
  id: number | null,
  titulo: TituloForm,
  parcelas: ParcelaForm[],
  situacao: "RASCUNHO" | "AGUARDANDO_APROVACAO",
  motivoSemelhante: string,
  origem: "MANUAL" | "XML" = "MANUAL"
): Promise<RespostaSalvar> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, erro: "Supabase não inicializado.", duplicidade: false };
  const { data, error } = await client.rpc("cp_titulo_salvar", {
    p_id: id,
    p_dados: { ...tituloParaBanco(titulo, situacao), origem },
    p_parcelas: parcelasParaBanco(parcelas),
    p_motivo_semelhante: motivoSemelhante
  });
  if (error) return { ok: false, erro: mensagemErroTitulo(error), duplicidade: error.code === "CPDUP" };
  const r = data as { gravado: boolean; titulo?: { id: number }; semelhantes?: Semelhante[]; mudancas?: string[] };
  if (!r.gravado) return { ok: true, gravado: false, semelhantes: r.semelhantes ?? [] };
  const tituloId = Number(r.titulo?.id);
  if (String(titulo.chave_acesso ?? "").replace(/\D/g, "").length === 44) await ligarNotaRecebida(tituloId);
  return { ok: true, gravado: true, tituloId, mudancas: r.mudancas ?? [] };
}

/**
 * Título salvo com a chave de uma nota recebida: a nota vira IMPORTADA ligada a ele na hora, e sai do
 * quadro Notas recebidas e do filtro Anteriores à automação (15/12/2026). Antes esperava a rodada de
 * hora em hora. Falha aqui não desfaz o título: só avisa no console, e a rodada liga depois.
 */
async function ligarNotaRecebida(tituloId: number): Promise<void> {
  if (!Number.isInteger(tituloId) || tituloId <= 0) return;
  try {
    const resposta = await fetchComSessao("/api/contas-a-pagar/nfe-recebidas/ligar-titulo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ titulo_id: tituloId })
    });
    if (!resposta.ok) console.warn("[contas-a-pagar] nota recebida não ligada agora ao título", tituloId, resposta.status);
  } catch (erro) {
    console.warn("[contas-a-pagar] nota recebida não ligada agora ao título", tituloId, erro);
  }
}

export async function cancelarTitulo(id: number, motivo: string): Promise<Resultado<null>> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, erro: "Supabase não inicializado." };
  const { error } = await client.rpc("cp_titulo_cancelar", { p_id: id, p_motivo: motivo });
  if (error) return { ok: false, erro: mensagemErroTitulo(error) };
  return { ok: true, dado: null };
}
