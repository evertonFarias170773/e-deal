/**
 * Empresas do Contas a Pagar (15/12/2026, decisão do Everton): só as do grupo Ideal, pelo CNPJ.
 *
 *   - Ideal Gráfica  14152597000102
 *   - Ideal Birô     33413131000150
 *   - E3 Brindes     28699310000165
 *
 * A DSEG IMPRESSOS (41944974000100) é da Lisiton, não do grupo: fica fora de todo o módulo (filtros,
 * Novo título, contas bancárias, baixa, importação de XML, Ler chave, notas recebidas). O cadastro
 * dela e os outros módulos do Vibe que a usam não mudam. São as mesmas três da automação das notas
 * recebidas (`TOKEN_FOCUS_POR_CNPJ`). Módulo puro.
 */
export const CNPJS_DO_CONTAS_A_PAGAR = ["14152597000102", "33413131000150", "28699310000165"] as const;

export function empresaDoContasAPagar(cnpj: string | null | undefined): boolean {
  const limpo = String(cnpj ?? "").replace(/\D/g, "");
  return (CNPJS_DO_CONTAS_A_PAGAR as readonly string[]).includes(limpo);
}
