/**
 * O CEP PARA O QUAL O FRETE FOI COTADO (23/12/2026, pedidos 26918 e 26919).
 *
 * `cotacao_frete.cep` e a unica memoria de para onde o frete foi calculado, como
 * `peso` e a de com quanto. O Salvar gravava ali o CEP do endereco de AGORA:
 * trocar o endereco e salvar sem recotar apagava a diferenca, e a trava passaria
 * com o preco do CEP antigo. Agora o card carrega o CEP cotado (`cepCotado`) e e
 * ele que o Salvar grava.
 *
 * Funcoes puras: a tela, o Salvar e a trava (frete-desatualizado.ts) usam estas.
 */

/** So os 8 digitos; `null` quando o CEP falta ou esta incompleto. */
export function cepLimpo(cep: string | null | undefined): string | null {
  const digitos = String(cep ?? "").replace(/\D/g, "");
  return digitos.length === 8 ? digitos : null;
}

/** Os dois CEPs sao conhecidos e diferentes? CEP faltando nunca vira divergencia. */
export function cepsDivergem(cotado: string | null | undefined, entrega: string | null | undefined): boolean {
  const a = cepLimpo(cotado);
  const b = cepLimpo(entrega);
  return a !== null && b !== null && a !== b;
}

export function formatarCep(cep: string | null | undefined): string {
  const limpo = cepLimpo(cep);
  return limpo ? `${limpo.slice(0, 5)}-${limpo.slice(5)}` : String(cep ?? "");
}

/**
 * O que vai para `cotacao_frete.cep`. Em CIF, o CEP do card escolhido; card sem
 * CEP conhecido (Maestro, site, cotacao antiga), RETIRA, FOB e avulsa seguem com
 * o do endereco de entrega, como sempre foi.
 */
export function cepParaGravarNaCotacao(args: {
  cepCotado: string | null | undefined;
  cepDaEntrega: string | null | undefined;
  modalidade: string | null | undefined;
  isAvulso: boolean;
}): string | null {
  const daEntrega = args.cepDaEntrega || null;
  if (args.isAvulso || args.modalidade === "RETIRA" || args.modalidade === "FOB") return daEntrega;
  return cepLimpo(args.cepCotado) ? (args.cepCotado as string) : daEntrega;
}
