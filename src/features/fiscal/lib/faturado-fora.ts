/**
 * Marca "faturado fora do Vibe" (propostas.faturado_fora_em/por), feita pelo
 * botão FATURAR PF da Fila de Faturamento. Até 23/12/2026 se chamava "Nota
 * emitida no sistema antigo"; a marca e as colunas são as mesmas.
 *
 * Uma venda, uma NF-e de mercadoria: o pedido marcado já tem a nota emitida
 * fora do Vibe. Ele não entra na Fila de Faturamento, e a conferência do
 * Faturar (inclusive a "Gerar outra nota de venda") o recusa.
 *
 * A marca só registra que a nota existe. Não emite, não altera nem cancela
 * nota, e não liga `libera_nf` nem `is_prd_aprovado`.
 */

export const MENSAGEM_PEDIDO_FATURADO_FORA = "Este pedido já tem nota emitida fora do Vibe.";

/** Número da nota emitida fora do Vibe: só dígitos, de 1 a 9. Fora disso, null. */
export function normalizarNumeroNotaAntiga(valor: unknown): string | null {
  const texto = String(valor ?? "").trim();
  if (!/^[0-9]{1,9}$/.test(texto)) return null;
  if (/^0+$/.test(texto)) return null;
  return texto.replace(/^0+/, "");
}

/** Recusa de marcar o pedido que já tem NF-e ou NFS-e autorizada no Vibe (23/12/2026). */
export function mensagemNotaAutorizadaImpedeMarca(rotulos: readonly string[]): string {
  return `Este pedido já tem nota autorizada no Vibe (${rotulos.join(", ")}). Não dá para marcar como faturado fora do Vibe.`;
}

/** Texto do "encontrado" quando a conferência recusa o pedido marcado. */
export function descreverMarca(faturadoForaEm: string | null, faturadoForaPor: string | null): string {
  if (!faturadoForaEm) return "";
  const data = new Date(faturadoForaEm);
  const quando = Number.isNaN(data.getTime())
    ? faturadoForaEm
    : data.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });
  return `marcado em ${quando}${faturadoForaPor ? ` por ${faturadoForaPor}` : ""}`;
}
