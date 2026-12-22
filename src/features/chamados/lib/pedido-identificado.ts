/**
 * Regra do Everton (22/12/2026): chamado só é registrado com pedido identificado
 * ou quando a pessoa manda registrar assim mesmo. O prompt orienta a IA; aqui o
 * servidor confere, sem depender dela.
 *
 * Pedido identificado = número que uma consulta ao próprio pedido, cobrança ou
 * nota achou no banco. Número que só apareceu numa lista de candidatos não conta.
 */
import type { RespostaDaIa } from "@/features/chamados/lib/resposta";
import type { ChamadoDaIa } from "@/features/chamados/types";

export const temPedidoIdentificado = (c: ChamadoDaIa, identificados: ReadonlySet<string>) => c.pedidos.some((n) => identificados.has(n));

const normalizar = (texto: string) =>
  ` ${texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;

/** A IA transcreve a ordem da pessoa; só vale se as palavras estão mesmo numa mensagem dela. */
export function autorizacaoVale(frase: string, relatos: string[]): boolean {
  const procurada = normalizar(frase);
  return procurada.trim().length >= 2 && relatos.some((r) => normalizar(r).includes(procurada));
}

/** null = tudo pode ser registrado. Senão, o aviso para a IA e a resposta que vale se ela insistir. */
export function conferirPedidos(
  resposta: RespostaDaIa,
  identificados: ReadonlySet<string>,
  relatos: string[]
): { aviso: string; resposta: RespostaDaIa } | null {
  const pode = (c: ChamadoDaIa) => temPedidoIdentificado(c, identificados) || autorizacaoVale(c.autorizacao_sem_pedido, relatos);
  const faltando = resposta.chamados.filter((c) => !pode(c));
  if (faltando.length === 0) return null;
  const prontos = resposta.chamados.filter(pode);
  const titulos = (lista: ChamadoDaIa[]) => lista.map((c) => `"${c.titulo}"`).join(", ");

  return {
    aviso:
      `[Aviso do Vibe] Nada desta resposta foi registrado. Sem pedido identificado: ${titulos(faltando)}. ` +
      "Se você já sabe o pedido, consulte-o e entregue de novo. Se não sabe, procure com as consultas, mostre os candidatos e pergunte. " +
      "Só entregue sem pedido se a pessoa mandou registrar assim mesmo, com as palavras dela em autorizacao_sem_pedido. " +
      "Refaça a resposta inteira, repetindo os chamados que já tinham pedido.",
    resposta: {
      mensagem: [
        prontos.length ? `Registrei: ${titulos(prontos)}.` : "",
        `Ainda não registrei: ${titulos(faltando)}. Falta saber de qual pedido se trata.`,
        'Qual é o número do pedido ou o nome do cliente? Se não tiver, responda "registrar assim mesmo".'
      ]
        .filter(Boolean)
        .join("\n"),
      chamados: prontos
    }
  };
}
