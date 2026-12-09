/**
 * TETO DA QUANTIDADE DE VOLUMES DE UM DESPACHO (09/12/2026).
 *
 * Era 50, repetido no Despachar e nas rotas da etiqueta 10x15 e da etiqueta de
 * retirada. O 26304 tem 67 volumes e nao conseguia despachar. Nao existe limite
 * de negocio: 999 e so a guarda contra digitacao absurda (uma pagina de
 * etiqueta por volume). O banco (`expedicoes.qtd_volumes integer`) nao tem
 * restricao; a prepostagem dos Correios e a declaracao de conteudo nao usam a
 * quantidade de volumes; a AWB Azul valida as medidas, nao a quantidade.
 */
export const MAX_VOLUMES_DESPACHO = 999;

export const MENSAGEM_VOLUMES_INVALIDOS = `Quantidade de volumes deve ser entre 1 e ${MAX_VOLUMES_DESPACHO}.`;

/** Inteiro de 1 ao teto. */
export function volumesDentroDoTeto(n: number | null): n is number {
  return n !== null && Number.isFinite(n) && n > 0 && n <= MAX_VOLUMES_DESPACHO;
}
