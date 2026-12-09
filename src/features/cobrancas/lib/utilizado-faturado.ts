/**
 * Utilizado do crédito = o que o cliente ainda deve em faturado
 * (09/12/2026, caso Zaffari 17610; migration 20261209c).
 *
 * A conta é do banco (`fn_analise_credito_cliente`); aqui ficam só as regras
 * que a tela precisa para não contar a mesma cobrança duas vezes:
 *   - entra no utilizado toda cobrança faturada (E-FATURADO, FATURADO,
 *     EFATURADO) viva — status fora de PAID, CANCELADO, CANCELADA, EXTORNADO,
 *     ESTORNADO, RECUSADO —, conferida ou não;
 *   - E-Retrabalho, E-Amostra, E-Permuta, PIX, boleto e cartão não entram.
 *
 * A janela Análise de Crédito avalia uma cobrança que JÁ existe: se ela é
 * faturada viva, o valor dela já está no utilizado, e comparar o disponível
 * com o valor de novo a contaria em dobro.
 */

export const TIPOS_FATURADOS_NO_UTILIZADO = ["E-FATURADO", "FATURADO", "EFATURADO"] as const;
export const STATUS_FORA_DO_UTILIZADO = ["PAID", "CANCELADO", "CANCELADA", "EXTORNADO", "ESTORNADO", "RECUSADO"] as const;

type CobrancaDoUtilizado = {
  tipo_cobranca?: string | null;
  status?: string | null;
};

export function entraNoUtilizado(c: CobrancaDoUtilizado): boolean {
  const tipo = String(c.tipo_cobranca ?? "").trim().toUpperCase();
  const status = String(c.status ?? "").trim().toUpperCase();
  return (
    (TIPOS_FATURADOS_NO_UTILIZADO as readonly string[]).includes(tipo) &&
    !(STATUS_FORA_DO_UTILIZADO as readonly string[]).includes(status)
  );
}

/**
 * O disponível cobre esta cobrança? Se ela já está no utilizado, basta o
 * disponível não ser negativo; se não está, o disponível tem de cobrir o valor.
 */
export function disponivelCobreACobranca(limiteDisponivel: number, c: CobrancaDoUtilizado & { valor?: number | null }): boolean {
  const valor = Number(c.valor ?? 0);
  const jaNoUtilizado = entraNoUtilizado(c) ? valor : 0;
  return limiteDisponivel + jaNoUtilizado >= valor;
}
