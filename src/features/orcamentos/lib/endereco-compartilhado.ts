/**
 * QUEM MAIS USA ESTE ENDERECO (23/12/2026, pedidos 26918 e 26919).
 *
 * `enderecos` e compartilhado entre pedidos: um registro de entrega servia a
 * varios, e editar o endereco dentro de um mudava a entrega dos outros. Duas
 * perguntas saem da mesma leitura:
 *   - "algum outro pedido ou orcamento usa?" (qualquer status, inclusive
 *     entregue e cancelado) decide se o registro pode ser reescrito;
 *   - "quantos em aberto?" (orcamentos incluidos) e o numero do aviso do lapis.
 *
 * O endereco chega ao pedido pelo que a proposta gravou
 * (`propostas.id_endereco_ent`) ou pelo que o despacho gravou
 * (`expedicoes.id_endereco_entrega`). Conta PEDIDOS distintos, nao linhas.
 *
 * O complemento herda a entrega do pedido principal: para o principal aberto, o
 * proprio complemento nao e "outro pedido" (editar muda os dois, de proposito).
 */
import type { SupabaseClient } from "@supabase/supabase-js";

export type UsoDoEndereco = { idInt: number; status: string | null; testeEncerrado: boolean };

export type LeituraDosUsos = { ok: true; usos: UsoDoEndereco[] } | { ok: false; errorMessage: string };

type LinhaProposta = {
  id_int: number | string | null;
  status_interno: string | null;
  encerrado_teste_em: string | null;
  id_int_pedido_principal: number | string | null;
};

const COLUNAS = "id_int, status_interno, encerrado_teste_em, id_int_pedido_principal";

export async function lerOutrosUsosDoEndereco(
  client: SupabaseClient,
  idEndereco: string,
  idIntAtual: number | null
): Promise<LeituraDosUsos> {
  const [porProposta, porDespacho] = await Promise.all([
    client.from("propostas").select(COLUNAS).eq("id_endereco_ent", idEndereco),
    client.from("expedicoes").select("id_int").eq("id_endereco_entrega", idEndereco)
  ]);
  const erro = porProposta.error || porDespacho.error;
  if (erro) return { ok: false, errorMessage: erro.message || "Erro ao ler os pedidos do endereço." };

  const linhas = [...((porProposta.data as LinhaProposta[] | null) || [])];
  const lidos = new Set(linhas.map((l) => Number(l.id_int)));
  const soNoDespacho = ((porDespacho.data as { id_int: number | string | null }[] | null) || [])
    .map((l) => Number(l.id_int))
    .filter((idInt) => Number.isInteger(idInt) && idInt > 0 && !lidos.has(idInt));

  if (soNoDespacho.length > 0) {
    const { data, error } = await client.from("propostas").select(COLUNAS).in("id_int", soNoDespacho);
    if (error) return { ok: false, errorMessage: error.message || "Erro ao ler os pedidos do endereço." };
    const achadas = (data as LinhaProposta[] | null) || [];
    linhas.push(...achadas);
    // Despacho cuja proposta a leitura nao trouxe: conta como uso assim mesmo.
    const achados = new Set(achadas.map((l) => Number(l.id_int)));
    soNoDespacho
      .filter((idInt) => !achados.has(idInt))
      .forEach((idInt) => linhas.push({ id_int: idInt, status_interno: null, encerrado_teste_em: null, id_int_pedido_principal: null }));
  }

  const usos = new Map<number, UsoDoEndereco>();
  for (const l of linhas) {
    const idInt = Number(l.id_int);
    if (!Number.isInteger(idInt) || idInt <= 0) continue;
    if (idIntAtual !== null && (idInt === idIntAtual || Number(l.id_int_pedido_principal) === idIntAtual)) continue;
    usos.set(idInt, { idInt, status: l.status_interno, testeEncerrado: Boolean(l.encerrado_teste_em) });
  }
  return { ok: true, usos: [...usos.values()] };
}

/** Orcamentos e pedidos ainda em andamento: fora so entregue, cancelado, sem status e teste encerrado. */
export function contarUsosEmAberto(usos: readonly UsoDoEndereco[]): number {
  return usos.filter((u) => {
    const status = (u.status || "").trim().toUpperCase();
    return status !== "" && status !== "ENTREGUE" && !status.startsWith("CANCELAD") && !u.testeEncerrado;
  }).length;
}
