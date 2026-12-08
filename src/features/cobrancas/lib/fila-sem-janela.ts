/**
 * Fila de Conferência e Pendentes aprovação sem a janela de datas
 * (02/12/2026, caso 25427-I; 08/12/2026, Pendentes aprovação).
 *
 * A Conferência carrega `pagamentos_v2` só a partir do início do período (por
 * padrão, o mês corrente) — é o que os cards de faturamento e a aba Cobranças
 * Confirmadas querem. Mas a FILA e os PENDENTES DE APROVAÇÃO são trabalho
 * pendente, não período: o faturado 25427-I, autorizado em 24/11 e não
 * conferido, sumiu da Fila em 01/12 porque foi criado em novembro e não tem
 * `data_confirmacao`; um E-Faturado criado no mês anterior e ainda não
 * autorizado sumia, do mesmo jeito, de "Pendentes aprovação".
 *
 * A correção lê à parte, de qualquer data:
 *   - as pendentes de conferência (PAID ou A_VENCER, `confirmado` falso ou nulo);
 *   - as pendentes de autorização da família E- (`confirmado` falso ou nulo,
 *     fora CANCELADO e PAID);
 * e junta à carga do período SÓ as que passam em `isFilaPadrao` ou em
 * `isPendenteAprovacao` — os mesmos critérios das duas abas. Assim:
 *   - o card de pendentes de aprovação passa a contar também as antigas (é o
 *     que se quer: é trabalho a fazer);
 *   - os cards de faturamento não mudam: contam só cobrança conferida
 *     (`isBaseConfirmada`), e nenhuma linha acrescentada é conferida;
 *   - a aba Cobranças Confirmadas e as abas por tipo não mudam (só conferidas).
 *
 * Sem dependências de banco: roda na tela e no teste
 * (`scripts/testes/fila-sem-janela.test.mts`).
 */
import { isFilaPadrao, isPendenteAprovacao, type CobrancaParaAFila } from "@/features/cobrancas/cobrancas-utils";

/** Status que podem estar na Fila (o filtro do banco; a regra fina é `isFilaPadrao`). */
export const STATUS_DA_FILA = ["PAID", "A_VENCER"] as const;

/**
 * Status que NÃO podem estar em Pendentes aprovação (o filtro do banco; a regra
 * fina é `isPendenteAprovacao`, que tira CANCELADO e PAID).
 */
export const STATUS_FORA_DA_APROVACAO = ["CANCELADO", "PAID"] as const;

/** Trabalho pendente que entra sem janela de datas: Fila ou Pendentes aprovação. */
export function entraSemJanela(c: CobrancaParaAFila): boolean {
  return isFilaPadrao(c) || isPendenteAprovacao(c);
}

/**
 * A carga do período mais as pendentes (Fila ou aprovação) que ela não trouxe.
 * Uma linha que já veio na carga do período não é repetida; das lidas à parte,
 * só entra quem está numa das duas abas. A ordem da carga do período é
 * preservada e as acrescentadas vão no fim (a tela reordena depois).
 */
export function juntarPendentesDaFila<T extends CobrancaParaAFila & { id: string }>(
  carregadas: readonly T[],
  pendentes: readonly T[]
): { todas: T[]; acrescentadas: number } {
  const ids = new Set(carregadas.map((c) => c.id));
  const extras: T[] = [];
  for (const c of pendentes) {
    if (ids.has(c.id)) continue;
    if (!entraSemJanela(c)) continue;
    ids.add(c.id);
    extras.push(c);
  }
  return { todas: [...carregadas, ...extras], acrescentadas: extras.length };
}
