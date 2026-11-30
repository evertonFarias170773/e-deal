/**
 * Data usada no Pagamento de comissão (30/11/2026) — módulo puro, sem imports.
 *
 * "Fechamento do pedido" é o padrão e não passa por aqui. Em "Emissão da nota fiscal", o pedido
 * cai inteiro no dia da emissão (São Paulo) da PRIMEIRA nota autorizada, NF-e ou NFS-e de
 * produção; nota cancelada não conta. Sem nota autorizada, há dois casos:
 * - nunca terá nota no Vibe (ver `nuncaTeraNota`): segue a data de fechamento;
 * - ainda vai ter: fica fora até a nota sair, e conta só no mês dela. Assim cada pedido conta uma vez.
 * O valor, o dono e o que conta como venda são os da função do relatório Vendas.
 */

export const CHAVE_DATA_USADA = "data_usada";
export const DATA_NOTA_FISCAL = "NOTA_FISCAL";

export const usaNotaFiscal = (filtros: Record<string, string>) => filtros[CHAVE_DATA_USADA] === DATA_NOTA_FISCAL;

export const rotuloDataUsada = (porNota: boolean) => (porNota ? "Emissão da nota fiscal" : "Fechamento do pedido");

/** Nota autorizada de produção, com os candidatos a data na ordem de preferência. */
export type NotaParaData = {
  id_int: number | string | null;
  status: string | null;
  data_cancelamento: string | null;
  datas: (string | null)[];
};

export type VendaDoPedido = {
  numero_proposta: number;
  vendedor: string;
  com_frete: number;
  sem_frete: number;
};

function diaDeSaoPaulo(datas: (string | null)[]): string | null {
  for (const texto of datas) {
    if (!texto) continue;
    const data = new Date(texto);
    if (!Number.isNaN(data.getTime())) return data.toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  }
  return null;
}

/** Dia (AAAA-MM-DD) da primeira nota autorizada de cada pedido. `semData`: notas sem data nenhuma. */
export function primeiraNotaPorPedido(notas: NotaParaData[]): { dias: Map<number, string>; semData: number } {
  const dias = new Map<number, string>();
  let semData = 0;
  for (const nota of notas) {
    if (String(nota.status ?? "").trim().toUpperCase() !== "AUTORIZADA" || nota.data_cancelamento) continue;
    const pedido = Number(nota.id_int);
    if (!Number.isInteger(pedido) || pedido <= 0) continue;
    const dia = diaDeSaoPaulo(nota.datas);
    if (!dia) {
      semData++;
      continue;
    }
    const atual = dias.get(pedido);
    if (!atual || dia < atual) dias.set(pedido, dia);
  }
  return { dias, semData };
}

/** O que decide se o pedido sem nota ainda vai ter uma. */
export type PropostaSemNota = {
  id_int: number;
  id_cliente: number | null;
  faturado_fora_em: string | null;
  is_avulso: boolean | null;
};

/**
 * Pedidos que nunca terão nota no Vibe:
 * - cliente do pedido (não o pagador, como na Fila de Faturamento) com `nota = false`;
 * - marcado "Nota emitida no sistema antigo" (`faturado_fora_em`);
 * - avulso: não passa pela Fila de Faturamento (decisão do Everton, 30/11/2026).
 */
export function nuncaTeraNota(propostas: PropostaSemNota[], clientesSemNota: Set<number>): Set<number> {
  return new Set(
    propostas
      .filter(
        (p) =>
          p.is_avulso === true ||
          Boolean(p.faturado_fora_em) ||
          (p.id_cliente !== null && clientesSemNota.has(Number(p.id_cliente)))
      )
      .map((p) => Number(p.id_int))
  );
}

export type SelecaoPorNota = {
  vendas: VendaDoPedido[];
  /** Da lista: entraram pela nota, e pela data de fechamento por nunca terem nota. */
  pelaNota: number;
  peloFechamento: number;
  /** Entraram pela nota, mas o fechamento não é do período. */
  vieramDeOutroPeriodo: number;
  /** Fecharam no período, mas a nota é de outro. */
  foramParaOutroPeriodo: number;
  /** Fecharam no período, ainda vão ter nota e estão fora da lista. */
  aguardando: { pedidos: number; com_frete: number; sem_frete: number };
};

/**
 * Pedidos do período pela emissão da nota.
 * - `todas`: cada pedido com a venda inteira, de qualquer data (função do Vendas, sem recorte);
 * - `doPeriodo`: os pedidos fechados no período (a mesma função, como no relatório de hoje).
 */
export function selecionarPorNota(
  todas: VendaDoPedido[],
  doPeriodo: VendaDoPedido[],
  dias: Map<number, string>,
  nuncaTera: Set<number>,
  inicio: string,
  fim: string
): SelecaoPorNota {
  const fechados = new Set(doPeriodo.map((v) => v.numero_proposta));
  const pelaNota = todas.filter((v) => {
    const dia = dias.get(v.numero_proposta);
    return dia !== undefined && dia >= inicio && dia <= fim;
  });
  const semNota = doPeriodo.filter((v) => !dias.has(v.numero_proposta) && nuncaTera.has(v.numero_proposta));
  const aguardando = doPeriodo.filter((v) => !dias.has(v.numero_proposta) && !nuncaTera.has(v.numero_proposta));
  const somar = (valores: number[]) => valores.reduce((s, x) => Math.round((s + x) * 100) / 100, 0);
  const escolhidos = new Set(pelaNota.map((v) => v.numero_proposta));
  return {
    vendas: [...pelaNota, ...semNota],
    pelaNota: pelaNota.length,
    peloFechamento: semNota.length,
    vieramDeOutroPeriodo: pelaNota.filter((v) => !fechados.has(v.numero_proposta)).length,
    foramParaOutroPeriodo: doPeriodo.filter((v) => dias.has(v.numero_proposta) && !escolhidos.has(v.numero_proposta)).length,
    aguardando: {
      pedidos: aguardando.length,
      com_frete: somar(aguardando.map((v) => v.com_frete)),
      sem_frete: somar(aguardando.map((v) => v.sem_frete))
    }
  };
}
