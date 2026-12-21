/**
 * A declaração de conteúdo que vai na PRÉ-POSTAGEM dos Correios (21/12/2026).
 *
 * POR QUE: desde 18/12/2026, às 15h36, os Correios classificam o conteúdo pelo
 * texto da declaração. Com o nome do produto ("Pulseira Triband", "Pulseira
 * TexBand", "Cordão 85cm"...), toda SEDEX interestadual passou a sair com o
 * serviço adicional 095 (restrição aérea: avião cortado no rótulo, transporte
 * terrestre e prazo maior).
 *
 * A prova está nos três testes de 21/12, todos cancelados:
 *   - AE336073820BR: lista de serviços adicionais mandada vazia → com 095;
 *   - AE336607881BR: com os campos que o site manda → com 095;
 *   - AE336663971BR: só a declaração trocada para "IMPRESSOS" → sem 095.
 * O site de pré-postagem dos Correios declara "IMPRESSOS", e por isso o mesmo
 * pedido (26552) saía sem a marca por lá.
 *
 * DECISÃO DO EVERTON (21/12/2026): uma linha só, com conteudo "IMPRESSOS",
 * quantidade "1" e valor = total dos produtos do pedido, como o site faz. Vale
 * para todas as empresas e serviços. A declaração de conteúdo EM PAPEL do
 * Despachar não muda: ela continua listando os itens.
 *
 * O TOTAL DOS PRODUTOS: `propostas.valor`, o mesmo valor dos produtos da NF-e,
 * já com bônus e desconto. Sem ele (nulo ou ilegível), vale a soma dos
 * subtotais dos itens não cancelados. Nunca negativo.
 */
export const CONTEUDO_DECLARACAO_PREPOSTAGEM = "IMPRESSOS";

export function declaracaoDaPrepostagem(
  valorProdutos: unknown,
  itens: ReadonlyArray<{ valor_sub_total?: unknown; status_item?: unknown }> | null | undefined
): Array<{ conteudo: string; quantidade: string; valor: string }> {
  const doPedido = valorProdutos === null || valorProdutos === undefined || valorProdutos === "" ? NaN : Number(valorProdutos);
  const somaItens = (itens ?? [])
    .filter((i) => String(i.status_item ?? "").toUpperCase() !== "CANCELADO")
    .reduce((total, i) => total + (Number(i.valor_sub_total) || 0), 0);
  const total = Number.isFinite(doPedido) ? doPedido : somaItens;
  return [{ conteudo: CONTEUDO_DECLARACAO_PREPOSTAGEM, quantidade: "1", valor: Math.max(0, total).toFixed(2) }];
}
