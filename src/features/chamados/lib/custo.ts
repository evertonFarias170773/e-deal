/** Tokens e custo em dólar. Preço por 1 milhão de tokens, tabela da Anthropic de 10/12/2026. */

export type Uso = { entrada: number; saida: number; cache_lidos: number; cache_gravados: number };

export const USO_ZERO: Uso = { entrada: 0, saida: 0, cache_lidos: 0, cache_gravados: 0 };

type Preco = { entrada: number; saida: number; cacheLido: number };

/** Modelo fora desta lista: a tela mostra os tokens e não inventa um valor. */
const PRECOS: Record<string, Preco> = {
  "claude-opus-5-6": { entrada: 4, saida: 20, cacheLido: 0.2 },
  "claude-sonnet-5-6": { entrada: 2, saida: 10, cacheLido: 0.1 }
};

/** Gravar no cache custa 25% a mais que a entrada comum (validade de 5 minutos). */
const FATOR_GRAVAR_CACHE = 1.25;

export function somarUso(a: Uso, b: Uso): Uso {
  return {
    entrada: a.entrada + b.entrada,
    saida: a.saida + b.saida,
    cache_lidos: a.cache_lidos + b.cache_lidos,
    cache_gravados: a.cache_gravados + b.cache_gravados
  };
}

export function custoEmDolar(modelo: string, uso: Uso): number | null {
  const p = PRECOS[modelo];
  if (!p) return null;
  const total =
    uso.entrada * p.entrada +
    uso.saida * p.saida +
    uso.cache_lidos * p.cacheLido +
    uso.cache_gravados * p.entrada * FATOR_GRAVAR_CACHE;
  return Math.round(total) / 1_000_000;
}
