import { getSupabaseClient } from "@/lib/supabase/client";
import { mensagemErroTitulo } from "../lib/titulos";
import type { ResultadoLote } from "../lib/aprovacao";

/**
 * Contas a Pagar, P6 (10/12/2026): aprovação. Grava só pelas RPCs cp_titulo_decidir e
 * cp_titulos_aprovar_lote (contas_pagar.aprovar). O histórico (cp_aprovacoes) é lido direto
 * (RLS: contas_pagar.view).
 */
export type Resultado<T> = { ok: true; dado: T } | { ok: false; erro: string };

export type RegistroAprovacao = {
  id: number;
  acao: string;
  origem: string;
  motivo: string | null;
  valor_aprovado: number | null;
  autor: string;
  autor_nome: string;
  criado_em: string;
};

function mensagemErroAprovacao(erro: { code?: string; message?: string } | null | undefined): string {
  const msg = erro?.message ?? "";
  // Recusa de quem lançou vem com 42501, mas com mensagem própria: mostrar a do banco.
  if (erro?.code === "42501" && msg.includes("não pode aprová-lo")) return msg;
  if (erro?.code === "42501" || msg.startsWith("PERM:")) return "Sem permissão para aprovar títulos do Contas a Pagar.";
  return mensagemErroTitulo(erro);
}

export async function decidirTitulo(
  id: number,
  acao: "APROVADO" | "REPROVADO" | "CORRECAO_PEDIDA",
  motivo: string
): Promise<Resultado<null>> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, erro: "Supabase não inicializado." };
  const { error } = await client.rpc("cp_titulo_decidir", { p_id: id, p_acao: acao, p_motivo: motivo });
  if (error) return { ok: false, erro: mensagemErroAprovacao(error) };
  return { ok: true, dado: null };
}

export async function aprovarLote(ids: number[]): Promise<Resultado<ResultadoLote>> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, erro: "Supabase não inicializado." };
  const { data, error } = await client.rpc("cp_titulos_aprovar_lote", { p_ids: ids });
  if (error) return { ok: false, erro: mensagemErroAprovacao(error) };
  const r = data as { aprovados: number[] | null; recusados: Array<{ titulo_id: number; motivo: string }> | null };
  return { ok: true, dado: { aprovados: (r.aprovados ?? []).map(Number), recusados: r.recusados ?? [] } };
}

export async function lerHistoricoAprovacao(tituloId: number): Promise<Resultado<RegistroAprovacao[]>> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, erro: "Supabase não inicializado." };
  const { data, error } = await client
    .from("cp_aprovacoes")
    .select("id,acao,origem,motivo,valor_aprovado,autor,criado_em")
    .eq("titulo_id", tituloId)
    .order("criado_em", { ascending: false });
  if (error) return { ok: false, erro: mensagemErroTitulo(error) };
  const linhas = (data ?? []) as Array<Omit<RegistroAprovacao, "autor_nome">>;
  const autores = [...new Set(linhas.map((l) => l.autor))];
  const nomes = new Map<string, string>();
  if (autores.length) {
    const { data: us } = await client.from("usuarios").select("user_id, nome_usuario, email").in("user_id", autores);
    for (const u of us ?? []) nomes.set(String(u.user_id), String(u.nome_usuario || u.email || ""));
  }
  return {
    ok: true,
    dado: linhas.map((l) => ({
      ...l,
      valor_aprovado: l.valor_aprovado === null ? null : Number(l.valor_aprovado),
      autor_nome: nomes.get(l.autor) || "usuário"
    }))
  };
}
