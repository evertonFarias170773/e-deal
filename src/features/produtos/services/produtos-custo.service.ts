/**
 * CUSTO DO PRODUTO (30/11/2026).
 *
 * O custo saiu de `public.produtos` porque essa tabela e lida sem login (as
 * estacoes do Imposition usam `select('*')`). Ele vive em
 * `public.produtos_custo`, que so usuario logado le e grava.
 *
 * O cliente entra por parametro: quem roda no servidor passa o da sessao.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

export type CustoLido = { ok: true; valor: number | null } | { ok: false; message: string };

/**
 * Le o custo. Falha e ausencia sao coisas diferentes: sem linha, o custo e
 * `null`; com erro, `ok: false` — quem edita nao pode confundir os dois, senao
 * salvaria zero por cima do custo verdadeiro.
 */
export async function lerCustoDoProduto(client: SupabaseClient, idProduto: number): Promise<CustoLido> {
  const { data, error } = await client
    .from("produtos_custo")
    .select("valor_custo")
    .eq("id_produto", idProduto)
    .limit(1);

  if (error) {
    return { ok: false, message: error.message || "Não foi possível ler o custo do produto." };
  }

  const bruto = (data as Array<{ valor_custo: number | string | null }> | null)?.[0]?.valor_custo;
  if (bruto === null || bruto === undefined) return { ok: true, valor: null };
  const valor = Number(bruto);
  return Number.isFinite(valor) ? { ok: true, valor } : { ok: false, message: "Custo do produto inválido no banco." };
}

/** Grava o custo (cria a linha do produto novo ou atualiza a que existe). */
export async function gravarCustoDoProduto(
  client: SupabaseClient,
  idProduto: number,
  valor: number | null
): Promise<{ success: boolean; message?: string }> {
  const { data, error } = await client
    .from("produtos_custo")
    .upsert({ id_produto: idProduto, valor_custo: valor }, { onConflict: "id_produto" })
    .select("id_produto");

  if (error) return { success: false, message: error.message || "Não foi possível gravar o custo do produto." };
  if (!data || data.length === 0) return { success: false, message: "O banco não confirmou a gravação do custo." };
  return { success: true };
}
