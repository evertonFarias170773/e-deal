/**
 * Pagamento composto na Conferência (04/12/2026, caso 26304).
 *
 * Um pedido com DUAS OU MAIS cobranças vivas (entrada PIX + faturado, 2 ou 3
 * PIX, cartão + PIX + boleto...) tem as partes listadas juntas, uma embaixo da
 * outra, com "Composto · parte N de M" e um resumo do pedido (total, conferido,
 * falta). Antes cada parte era uma linha solta, e o financeiro conferia um PIX
 * sem saber das outras.
 *
 * "Parte" usa o MESMO critério da trava de quitação
 * (`calcularSituacaoQuitacaoProposta`): toda cobrança do pedido fora de
 * CANCELADO, CANCELADA, EXTORNADO e RECUSADO. Cancelada não é parte e não
 * aparece no grupo. A trava e a regra de liberação não mudam: isto é só tela.
 *
 * Sem dependências de banco: roda na tela e no teste
 * (`scripts/testes/partes-do-pedido.test.mts`).
 */
import { centavosDoValor } from "@/features/orcamentos/lib/total-no-centavo";

/** Os status que a trava de quitação ignora. */
export const STATUS_FORA_DAS_PARTES = ["CANCELADO", "CANCELADA", "EXTORNADO", "RECUSADO"] as const;

export type CobrancaParte = {
  id: string;
  id_int: number;
  id_pagamento?: string | null;
  status?: string | null;
  confirmado?: boolean | null;
  valor?: number | null;
  created_at?: string | null;
};

export function ehParteViva(c: Pick<CobrancaParte, "status">): boolean {
  const status = String(c.status ?? "").trim().toUpperCase();
  return !(STATUS_FORA_DAS_PARTES as readonly string[]).includes(status);
}

export type ResumoDoComposto = {
  /** Total gravado do pedido; `null` quando a leitura não trouxe. */
  totalPedido: number | null;
  conferido: number;
  /** `null` quando o total não é conhecido. */
  falta: number | null;
  partesConferidas: number;
};

export type InfoParte = {
  indice: number;
  total: number;
  /** Fora da lista desta aba (outro status, filtro ou período): esmaecida. */
  esmaecida: boolean;
  /** Primeira linha do grupo: é ela que leva o resumo. */
  primeira: boolean;
  ultima: boolean;
  resumo: ResumoDoComposto;
};

export type LinhaComParte<T> = T & { parteDoComposto?: InfoParte };

/** Ordem das partes: pela letra do número (26304-C antes de 26304-D), depois pela criação. */
function compararPartes(a: CobrancaParte, b: CobrancaParte): number {
  const pa = String(a.id_pagamento ?? "");
  const pb = String(b.id_pagamento ?? "");
  if (pa !== pb) return pa.length - pb.length || pa.localeCompare(pb, "pt-BR");
  return String(a.created_at ?? "").localeCompare(String(b.created_at ?? ""));
}

export function resumirComposto(partes: readonly CobrancaParte[], totalPedido: number | null | undefined): ResumoDoComposto {
  const conferidasCentavos = partes
    .filter((p) => p.confirmado === true)
    .reduce((soma, p) => soma + centavosDoValor(p.valor ?? 0), 0);
  const totalCentavos = totalPedido == null || !Number.isFinite(Number(totalPedido)) ? null : centavosDoValor(totalPedido);
  return {
    totalPedido: totalCentavos == null ? null : totalCentavos / 100,
    conferido: conferidasCentavos / 100,
    falta: totalCentavos == null ? null : Math.max(0, totalCentavos - conferidasCentavos) / 100,
    partesConferidas: partes.filter((p) => p.confirmado === true).length
  };
}

/**
 * Junta as partes dos pedidos compostos na lista da aba.
 *
 * - `visiveis`: a lista que a aba mostraria hoje, na ordem dela.
 * - `partesConhecidas`: todas as cobranças que a tela conhece desses pedidos (a
 *   leitura à parte e a carga do período). Repetidas por `id` contam uma vez.
 * - `totais`: `propostas.valor_total` por pedido.
 *
 * O grupo entra na posição da primeira linha visível do pedido; as outras linhas
 * visíveis do mesmo pedido não se repetem. Pedido com uma parte viva só, e linha
 * cancelada (filtro Cancelados), seguem como eram, sem marca.
 */
export function agruparPartesDoPedido<T extends CobrancaParte>(
  visiveis: readonly T[],
  partesConhecidas: readonly T[],
  totais: ReadonlyMap<number, number> | Record<number, number | undefined>
): Array<LinhaComParte<T>> {
  const totalDe = (idInt: number): number | null => {
    const v = totais instanceof Map ? totais.get(idInt) : (totais as Record<number, number | undefined>)[idInt];
    return typeof v === "number" && Number.isFinite(v) ? v : null;
  };

  const porPedido = new Map<number, Map<string, T>>();
  const anotar = (c: T) => {
    if (!c?.id_int || !ehParteViva(c)) return;
    const mapa = porPedido.get(c.id_int) ?? new Map<string, T>();
    // A linha visível vence: é a mesma que a aba carregou.
    if (!mapa.has(c.id)) mapa.set(c.id, c);
    porPedido.set(c.id_int, mapa);
  };
  visiveis.forEach(anotar);
  partesConhecidas.forEach(anotar);

  const idsVisiveis = new Set(visiveis.map((c) => c.id));
  const pedidosJaEmitidos = new Set<number>();
  const saida: Array<LinhaComParte<T>> = [];

  for (const linha of visiveis) {
    const partes = linha.id_int && ehParteViva(linha) ? Array.from(porPedido.get(linha.id_int)?.values() ?? []) : [];
    if (partes.length < 2) {
      saida.push(linha);
      continue;
    }
    if (pedidosJaEmitidos.has(linha.id_int)) continue;
    pedidosJaEmitidos.add(linha.id_int);

    partes.sort(compararPartes);
    const resumo = resumirComposto(partes, totalDe(linha.id_int));
    partes.forEach((parte, i) => {
      saida.push({
        ...parte,
        parteDoComposto: {
          indice: i + 1,
          total: partes.length,
          esmaecida: !idsVisiveis.has(parte.id),
          primeira: i === 0,
          ultima: i === partes.length - 1,
          resumo
        }
      });
    });
  }
  return saida;
}

/** Pedidos visíveis cujas partes a tela precisa ler à parte (só os vivos). */
export function pedidosParaLerPartes(visiveis: readonly CobrancaParte[]): number[] {
  return Array.from(new Set(visiveis.filter((c) => c.id_int && ehParteViva(c)).map((c) => Number(c.id_int)))).sort((a, b) => a - b);
}
