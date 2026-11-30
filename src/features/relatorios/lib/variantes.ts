import type { RelatorioDef } from "../types";

/**
 * Relatório que vale para o pedido: o próprio, quando não há escolha, ou a variante escolhida.
 * Nulo quando o valor não existe. Usado igual na tela e no servidor.
 */
export function resolverVariante(relatorio: RelatorioDef, valor: string): RelatorioDef | null {
  if (!relatorio.variantes || valor === "") return relatorio;
  return relatorio.variantes.outras.find((v) => v.valor === valor)?.relatorio ?? null;
}
