/**
 * O que o servidor confere antes de registrar um relato, sem depender da IA
 * (regras do Everton, 22/12/2026):
 *   - pedido identificado, ou ordem da pessoa para registrar assim mesmo;
 *   - a pessoa confirmou o resumo na última mensagem dela, depois de a IA mostrar;
 *   - só junta em relato que está aberto.
 *
 * Pedido identificado = número que uma consulta ao próprio pedido, cobrança ou
 * nota achou no banco. Número que só apareceu numa lista de candidatos não conta.
 */
import type { RespostaDaIa } from "@/features/chamados/lib/resposta";
import type { RelatoDaIa } from "@/features/chamados/types";

const normalizar = (texto: string) =>
  ` ${texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;

/** A IA transcreve o que a pessoa disse; só vale se as palavras estão mesmo numa mensagem dela. */
export function pessoaDisse(frase: string, relatos: string[]): boolean {
  const procurada = normalizar(frase);
  return procurada.trim().length >= 2 && relatos.some((r) => normalizar(r).includes(procurada));
}

export type BaseDaConferencia = {
  identificados: ReadonlySet<string>;
  /** Mensagens da pessoa, na ordem. */
  relatos: string[];
  /** A IA já tinha escrito nesta conversa antes da última mensagem da pessoa. */
  jaRespondeu: boolean;
  /** Relatos abertos em que dá para juntar. */
  abertos: ReadonlySet<number>;
};

/** null = tudo pode ser registrado. Senão, o aviso para a IA e a resposta que vale se ela insistir. */
export function conferirRelatos(resposta: RespostaDaIa, base: BaseDaConferencia): { aviso: string; resposta: RespostaDaIa } | null {
  const semOnde = (c: RelatoDaIa) => c.juntar_em !== 0 && !base.abertos.has(c.juntar_em);
  const semPedido = (c: RelatoDaIa) =>
    c.juntar_em === 0 && !c.pedidos.some((n) => base.identificados.has(n)) && !pessoaDisse(c.autorizacao_sem_pedido, base.relatos);
  const semConfirmar = (c: RelatoDaIa) => !base.jaRespondeu || !pessoaDisse(c.confirmacao, base.relatos.slice(-1));

  const fechados = resposta.relatos.filter(semOnde);
  const faltaPedido = resposta.relatos.filter((c) => !semOnde(c) && semPedido(c));
  const faltaConfirmar = resposta.relatos.filter((c) => !semOnde(c) && !semPedido(c) && semConfirmar(c));
  if (fechados.length + faltaPedido.length + faltaConfirmar.length === 0) return null;

  const prontos = resposta.relatos.filter((c) => !semOnde(c) && !semPedido(c) && !semConfirmar(c));
  const resumos = (lista: RelatoDaIa[]) => lista.map((c) => `"${c.resumo}"`).join(", ");
  const partes = (textos: (string | false)[]) => textos.filter(Boolean).join("\n");

  // Uma pergunta por vez: o pedido vem antes da confirmação.
  const pergunta = faltaPedido.length
    ? `Ainda não registrei: ${resumos(faltaPedido)}. Falta saber de qual pedido se trata.\n` +
      'Qual é o número do pedido ou o nome do cliente? Se não tiver, responda "registrar assim mesmo".'
    : faltaConfirmar.length
      ? `Antes de registrar, confira se entendi: ${faltaConfirmar.map((c) => c.resumo).join(" / ")}\nEstá certo?`
      : `Não consegui juntar ao relato nº ${fechados[0].juntar_em}, que não está mais aberto. Posso registrar um relato novo?`;

  return {
    aviso: partes([
      "[Aviso do Vibe] Nada desta resposta foi registrado.",
      faltaPedido.length > 0 &&
        `Sem pedido identificado: ${resumos(faltaPedido)}. Se você já sabe o pedido, consulte-o. Se não sabe, procure com as consultas, mostre os candidatos e pergunte. ` +
          "Só entregue sem pedido se a pessoa mandou registrar assim mesmo, com as palavras dela em autorizacao_sem_pedido.",
      faltaConfirmar.length > 0 &&
        `Sem confirmação do resumo na última mensagem da pessoa: ${resumos(faltaConfirmar)}. Mostre o resumo na mensagem, pergunte se está certo e espere a resposta.`,
      fechados.length > 0 &&
        `Não dá para juntar no nº ${fechados.map((c) => c.juntar_em).join(", ")}: não está aberto ou é do formato antigo. Confira em relatos_abertos ou use 0.`,
      "Refaça a resposta inteira, repetindo os relatos que já estavam certos."
    ]),
    resposta: { mensagem: partes([prontos.length > 0 && `Registrei: ${resumos(prontos)}.`, pergunta]), relatos: prontos }
  };
}
