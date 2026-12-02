/**
 * Fila de Conferência sem a janela de datas (02/12/2026, caso 25427-I).
 *
 * A Conferência carrega `pagamentos_v2` só a partir do início do período (por
 * padrão, o mês corrente) — é o que os cards e a aba Cobranças Confirmadas
 * querem. Mas a FILA é trabalho pendente, não período: o faturado 25427-I,
 * autorizado em 24/11 e não conferido, sumiu da Fila em 01/12 porque foi
 * criado em novembro e não tem `data_confirmacao`.
 *
 * A correção lê à parte as cobranças pendentes de conferência (PAID ou A_VENCER,
 * `confirmado` falso ou nulo), de qualquer data, e junta à carga do período SÓ
 * as que passam em `isFilaPadrao` — o mesmo critério da aba. Assim:
 *   - os cards não mudam: eles contam só cobrança conferida
 *     (`isBaseConfirmada`) ou pendente de autorização (`isPendenteAprovacao`),
 *     e nenhuma linha da Fila é uma coisa nem outra;
 *   - a aba Cobranças Confirmadas não muda (só conferidas);
 *   - "Pendentes de aprovação" continua no período: faturado sem autorização
 *     não está na Fila e por isso não é acrescentado.
 *
 * Sem dependências de banco: roda na tela e no teste
 * (`scripts/testes/fila-sem-janela.test.mts`).
 */
import { isFilaPadrao, type CobrancaParaAFila } from "@/features/cobrancas/cobrancas-utils";

/** Status que podem estar na Fila (o filtro do banco; a regra fina é `isFilaPadrao`). */
export const STATUS_DA_FILA = ["PAID", "A_VENCER"] as const;

/**
 * A carga do período mais as pendentes da Fila que ela não trouxe. Uma linha
 * que já veio na carga do período não é repetida; das pendentes, só entra quem
 * está na Fila. A ordem da carga do período é preservada e as acrescentadas
 * vão no fim (a tela reordena depois).
 */
export function juntarPendentesDaFila<T extends CobrancaParaAFila & { id: string }>(
  carregadas: readonly T[],
  pendentes: readonly T[]
): { todas: T[]; acrescentadas: number } {
  const ids = new Set(carregadas.map((c) => c.id));
  const extras: T[] = [];
  for (const c of pendentes) {
    if (ids.has(c.id)) continue;
    if (!isFilaPadrao(c)) continue;
    ids.add(c.id);
    extras.push(c);
  }
  return { todas: [...carregadas, ...extras], acrescentadas: extras.length };
}
