/**
 * Contas a Pagar, P6 (10/12/2026): regras puras da aprovação (rótulos, quem pode aprovar, o que a
 * aprovação cobre). Quem decide é o banco (cp_titulo_decidir, cp_titulos_aprovar_lote,
 * cp_titulos_aprovar_carga_inicial e cp_titulo_salvar, migration 20261210i); aqui a tela só avisa
 * antes de enviar.
 */

export type AcaoAprovacao = "APROVADO" | "REPROVADO" | "CORRECAO_PEDIDA" | "DEVOLVIDO_POR_ALTERACAO";

const ROTULOS_ACAO: Record<string, string> = {
  APROVADO: "Aprovado",
  REPROVADO: "Reprovado",
  CORRECAO_PEDIDA: "Correção pedida",
  DEVOLVIDO_POR_ALTERACAO: "Voltou para aprovação (título alterado)"
};

const ROTULOS_ORIGEM: Record<string, string> = {
  TELA: "",
  LOTE: "aprovação em lote",
  CARGA_INICIAL_SISTEMA_ANTIGO: "carga inicial do sistema antigo",
  ALTERACAO_DO_TITULO: "alteração do título"
};

export const rotuloAcaoAprovacao = (acao: string) => ROTULOS_ACAO[acao] ?? acao;
export const rotuloOrigemAprovacao = (origem: string) => ROTULOS_ORIGEM[origem] ?? origem;

/** Reprovar e pedir correção exigem motivo (o banco repete). */
export function motivoObrigatorio(acao: "APROVADO" | "REPROVADO" | "CORRECAO_PEDIDA", motivo: string): string | null {
  if (acao === "APROVADO" || motivo.trim()) return null;
  return acao === "REPROVADO" ? "Informe o motivo da reprovação." : "Informe o que precisa ser corrigido.";
}

/**
 * Quem lançou (criado_por) ou enviou para aprovação (enviado_aprovacao_por) não aprova o próprio
 * título, exceto quem tem contas_pagar.admin. Devolve o aviso, ou null se pode.
 */
export function bloqueioAutor(
  usuarioId: string | null | undefined,
  titulo: Record<string, unknown>,
  ehAdminContasPagar: boolean
): string | null {
  if (ehAdminContasPagar || !usuarioId) return null;
  if (usuarioId === titulo.criado_por || usuarioId === titulo.enviado_aprovacao_por) {
    return "Você lançou ou enviou este título para aprovação: outra pessoa com a permissão Aprovar precisa aprová-lo.";
  }
  return null;
}

/** Título que aceita "Salvar": antes da aprovação, ou aprovado (mudança coberta devolve para aprovação). */
export function tituloAceitaAlteracao(situacao: string | null | undefined): boolean {
  return situacao === "RASCUNHO" || situacao === "AGUARDANDO_APROVACAO" || situacao === "APROVADO";
}

/** Situações em que quem lança pode cancelar (o aprovado não: cancelar aprovado é do ADM, depois). */
export function tituloCancelavel(situacao: string | null | undefined): boolean {
  return situacao === "RASCUNHO" || situacao === "AGUARDANDO_APROVACAO" || situacao === "REPROVADO";
}

/** Mensagem de "salvo" de um título aprovado, a partir do que o banco disse que mudou. */
export function avisoAlteracaoAprovado(mudancas: string[]): string {
  if (mudancas.length === 0) return "Alterações salvas. O título continua aprovado (nada do que a aprovação cobre mudou).";
  return `Alterações salvas. Mudou ${mudancas.join(", ")}: o título voltou para aguardando aprovação.`;
}

export type ResultadoLote = { aprovados: number[]; recusados: Array<{ titulo_id: number; motivo: string }> };

export function resumoLote(r: ResultadoLote): string {
  const partes = [`${r.aprovados.length} título(s) aprovado(s)`];
  if (r.recusados.length) partes.push(`${r.recusados.length} recusado(s)`);
  return partes.join(", ") + ".";
}
