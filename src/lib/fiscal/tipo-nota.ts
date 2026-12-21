/**
 * O tipo da NF-e (`notas_fiscais.tipo_nota`), num lugar só (21/12/2026).
 *
 * Três valores existem:
 *   - nulo (ou 'VENDA'): a nota de venda, a que representa o pedido;
 *   - 'REMESSA': a segunda nota, no nome de quem recebe (15/09/2026);
 *   - 'DEVOLUCAO': NF-e de ENTRADA emitida pela propria empresa quando o
 *     cliente devolve mercadoria (migration 20261221c). Referencia a venda pela
 *     chave, finalidade 4, CFOP 1201/2201.
 *
 * Remessa e devolucao sao documentos fiscais e aparecem inteiros na tela de
 * Notas Fiscais, mas NENHUMA das duas e "a nota do pedido": nao vai para a
 * etiqueta, a Expedicao, a conferencia, o boleto, nem conta como faturamento.
 * Quem pergunta "e venda?" usa `ehNotaDeVenda`; a lista de tipos que NAO sao
 * venda mora aqui, para que um tipo novo nao precise ser lembrado em 14 arquivos.
 */

export const TIPO_NOTA_REMESSA = "REMESSA";
export const TIPO_NOTA_DEVOLUCAO = "DEVOLUCAO";

const normalizarTipo = (tipo: string | null | undefined) => String(tipo ?? "").trim().toUpperCase();

export const ehTipoRemessa = (tipo: string | null | undefined): boolean => normalizarTipo(tipo) === TIPO_NOTA_REMESSA;

export const ehTipoDevolucao = (tipo: string | null | undefined): boolean =>
  normalizarTipo(tipo) === TIPO_NOTA_DEVOLUCAO;

/** A nota e de VENDA (nulo ou 'VENDA'): nem remessa, nem devolucao. */
export const ehNotaDeVenda = (tipo: string | null | undefined): boolean => !ehTipoRemessa(tipo) && !ehTipoDevolucao(tipo);

/** Rotulo curto para as telas. */
export function rotuloDoTipoDeNota(tipo: string | null | undefined): "Venda" | "Remessa" | "Devolução" {
  if (ehTipoRemessa(tipo)) return "Remessa";
  if (ehTipoDevolucao(tipo)) return "Devolução";
  return "Venda";
}
