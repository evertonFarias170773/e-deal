/**
 * O que o ADM pode fazer com o despacho bloqueado pela trava de frete (23/12/2026).
 *
 * CEP de entrega diferente do cotado exige recotar para o CEP certo, e ninguem
 * dispensa, nem ADM. Quem decide e o banco (`exp_trava_frete_despacho`, migration
 * 20261223c); aqui so se escolhe o que a janela oferece, para nao mostrar um botao
 * que nao destrava:
 *
 * - LIBERAR: valor a mais, ou transporte diferente. A liberacao de sempre.
 * - NENHUMA: falta recotar para o CEP de entrega.
 * - CANCELAR_ANTERIOR: ha liberacao ativa que nao vale, porque foi dada antes da
 *   recotacao. So cabe uma ativa por pedido: cancela e libera de novo.
 *
 * Sem imports de proposito: roda no navegador e no teste do Node, igual.
 */
export type AcaoDoAdmNaTrava = "LIBERAR" | "NENHUMA" | "CANCELAR_ANTERIOR";

export function acaoDoAdmNaTrava(
  trava: { bloqueia: boolean; situacao: string; exige_recotacao?: boolean; liberacao?: object | null } | null
): AcaoDoAdmNaTrava {
  if (trava?.bloqueia && trava.liberacao) return "CANCELAR_ANTERIOR";
  return trava?.exige_recotacao === true ? "NENHUMA" : "LIBERAR";
}
