/**
 * O que o aviso "Não é possível confirmar esta cobrança" manda fazer
 * (02/12/2026, caso 25427-J).
 *
 * A trava de quitação (`calcularSituacaoQuitacaoProposta`) só soma como quitada
 * a cobrança PAID ou A_VENCER já conferida. Um E-Faturado autorizado e ainda
 * não conferido conta zero. Quem confere primeiro a OUTRA parte do pedido (a
 * entrada) é bloqueado — e o aviso mandava procurar "cobrança não cadastrada".
 *
 * Aqui a regra da trava NÃO muda. Só a leitura do resultado: se, contando as
 * cobranças do mesmo pedido que esperam conferência (A_VENCER não conferida),
 * a soma fecharia, o aviso diz quais conferir primeiro. Senão, o texto de
 * sempre.
 *
 * Sem dependências: roda na tela e no teste
 * (`scripts/testes/orientacao-do-bloqueio.test.mts`).
 */
import { getTipoCobrancaLabel } from "@/features/cobrancas/cobrancas-utils";

/** Mesma tolerância da trava (conferencia-financeira.service). */
const TOLERANCIA_MONETARIA = 0.02;

export type CobrancaDoBloqueio = {
  id: string;
  id_int: number;
  valor: number;
  status: string;
  confirmado: boolean;
  tipo_cobranca: string;
};

export type SituacaoDoBloqueio = {
  valorTotalProposta: number;
  novoValorQuitado: number;
  cobrancasAtivas: CobrancaDoBloqueio[];
};

/** O que a tela já sabe de cada cobrança (a lista carregada), pelo id. */
export type CobrancaConhecida = { id: string; id_pagamento?: string | null };

export type ConferirAntes = {
  id: string;
  /** "25427-I", ou "do pedido #25427" quando o número não está na lista carregada. */
  numero: string | null;
  tipo: string;
  valor: number;
};

export type OrientacaoDoBloqueio =
  | { tipo: "CONFERIR_ANTES"; cobrancas: ConferirAntes[]; texto: string }
  | { tipo: "PADRAO" };

const formatarMoeda = (v: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v);

function quitada(c: CobrancaDoBloqueio): boolean {
  return c.status === "PAID" || (c.status === "A_VENCER" && c.confirmado);
}

function esperaConferencia(c: CobrancaDoBloqueio): boolean {
  return c.status === "A_VENCER" && !c.confirmado;
}

function descrever(c: ConferirAntes): string {
  const numero = c.numero ? `o ${c.numero}` : "a cobrança";
  return `${numero}, ${c.tipo}, ${formatarMoeda(c.valor)}`;
}

export function orientacaoDoBloqueio(
  situacao: SituacaoDoBloqueio,
  idAlvo: string,
  conhecidas: readonly CobrancaConhecida[] = []
): OrientacaoDoBloqueio {
  const outras = situacao.cobrancasAtivas.filter((c) => c.id !== idAlvo && !quitada(c) && esperaConferencia(c));
  if (outras.length === 0) return { tipo: "PADRAO" };

  const somaDasOutras = outras.reduce((s, c) => s + (Number(c.valor) || 0), 0);
  const fecharia = situacao.novoValorQuitado + somaDasOutras >= situacao.valorTotalProposta - TOLERANCIA_MONETARIA;
  if (!fecharia) return { tipo: "PADRAO" };

  const numeros = new Map(conhecidas.map((c) => [c.id, String(c.id_pagamento ?? "").trim() || null]));
  const cobrancas: ConferirAntes[] = outras.map((c) => ({
    id: c.id,
    numero: numeros.get(c.id) ?? null,
    tipo: getTipoCobrancaLabel(c.tipo_cobranca || ""),
    valor: Number(c.valor) || 0
  }));

  const lista = cobrancas.map(descrever).join("; ");
  const pedido = situacao.cobrancasAtivas[0]?.id_int;
  const texto =
    `Confirme primeiro ${lista}${pedido && cobrancas.some((c) => !c.numero) ? ` (pedido #${pedido})` : ""}. ` +
    "A soma só conta a cobrança faturada depois de conferida; com ela conferida, esta passa.";
  return { tipo: "CONFERIR_ANTES", cobrancas, texto };
}
