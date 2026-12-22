/**
 * O pagador ATUAL do pedido, para a cobrança faturada que ainda não tem título.
 *
 * POR QUE EXISTE (22/12/2026, pedidos 26889, 26913 e 26915)
 *   `pagamentos_v2` guarda uma cópia do pagador feita quando a cobrança nasce.
 *   A troca de pagador grava só `propostas.id_faturado`, então o Registro de
 *   Recebíveis e o boleto seguiam no nome do pagador antigo, com a nota já no novo.
 *
 * A REGRA (decisão do Everton): faturado sem boleto registrado acompanha o
 * pagador do pedido. Cobrança com título fica como está: quem chama só usa isto
 * antes de o título existir.
 *
 * Mesmo pagador: a cobrança volta intacta, inclusive o documento gravado nela.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { idDoPagadorDoPedido } from "@/lib/fiscal/pagador-do-pedido";

export type PagadorAtual = { idCliente: number; nome: string; documento: string };

type ComPagador = { id_cliente: number; cliente: string; documento: string };

const LOTE = 200;

/** Pagador por `id_int`. Nulo quando a leitura falha: quem chama não segue com dado velho. */
export async function lerPagadoresAtuais(
  client: SupabaseClient,
  idInts: number[]
): Promise<Map<number, PagadorAtual> | null> {
  const pedidos = Array.from(new Set(idInts)).filter((id) => Number.isSafeInteger(id) && id > 0);
  const pagadorDoPedido = new Map<number, number>();

  for (let i = 0; i < pedidos.length; i += LOTE) {
    const { data, error } = await client
      .from("propostas")
      .select("id_int, id_cliente, id_faturado")
      .in("id_int", pedidos.slice(i, i + LOTE));
    if (error || !Array.isArray(data)) return null;
    for (const linha of data) {
      const idPagador = idDoPagadorDoPedido(linha);
      if (idPagador) pagadorDoPedido.set(Number(linha.id_int), idPagador);
    }
  }

  const ids = Array.from(new Set(pagadorDoPedido.values()));
  const cadastros = new Map<number, PagadorAtual>();
  for (let i = 0; i < ids.length; i += LOTE) {
    const { data, error } = await client
      .from("clientes")
      .select("id_cliente, nome, documento")
      .in("id_cliente", ids.slice(i, i + LOTE));
    if (error || !Array.isArray(data)) return null;
    for (const linha of data) {
      const idCliente = Number(linha.id_cliente);
      cadastros.set(idCliente, {
        idCliente,
        nome: String(linha.nome ?? "").trim(),
        documento: String(linha.documento ?? "").replace(/\D/g, "")
      });
    }
  }

  const porPedido = new Map<number, PagadorAtual>();
  for (const [idInt, idPagador] of pagadorDoPedido) {
    const cadastro = cadastros.get(idPagador);
    if (!cadastro) return null;
    porPedido.set(idInt, cadastro);
  }
  return porPedido;
}

/** A cobrança no nome do pagador atual. Mesmo pagador, ou pedido sem pagador: a própria cobrança. */
export function comPagadorAtual<T extends ComPagador>(cobranca: T, pagador: PagadorAtual | undefined): T {
  if (!pagador || Number(cobranca.id_cliente) === pagador.idCliente) return cobranca;
  return { ...cobranca, id_cliente: pagador.idCliente, cliente: pagador.nome, documento: pagador.documento };
}
