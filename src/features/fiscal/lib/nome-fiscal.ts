/**
 * O nome do item na nota (30/11/2026, pedido da Edina, regra do Everton).
 *
 * `produtos_proposta.nome_fiscal` é a cópia do "Nome na nota fiscal" do produto,
 * feita quando o item entrou na proposta. Preenchido, sai na nota exatamente como
 * foi digitado; vazio (todo item anterior à regra), vale o nome de hoje.
 */
export function nomeDoItemNaNota(nomeFiscal: string | null | undefined, nomeDeHoje: string): string {
  const fiscal = nomeFiscal ?? "";
  return fiscal.trim() ? fiscal : nomeDeHoje;
}
