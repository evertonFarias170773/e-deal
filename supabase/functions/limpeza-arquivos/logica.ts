/**
 * Limpeza semanal de arquivos — regras puras, sem rede nem banco (testadas em
 * scripts/testes/limpeza-arquivos.test.mts).
 */

export type Modo = "simulacao" | "apagar";
export type Situacao = "simulacao" | "apagou" | "nada_a_apagar" | "parada_no_limite" | "erro";

export type Regra = {
  codigo: string;
  modo: Modo;
  limite_arquivos: number;
  limite_bytes: number;
};

export type Avaliacao = { arquivos: number; bytes: number };

/**
 * O que fazer com a regra, antes de tocar em qualquer arquivo.
 * A trava vale nos dois modos: na simulação ela mostra que a regra pararia.
 */
export function decidir(regra: Regra, avaliacao: Avaliacao, forcarSimulacao: boolean): Situacao {
  if (avaliacao.arquivos <= 0) return "nada_a_apagar";
  if (avaliacao.arquivos > regra.limite_arquivos || avaliacao.bytes > regra.limite_bytes) return "parada_no_limite";
  if (forcarSimulacao || regra.modo !== "apagar") return "simulacao";
  return "apagou";
}

/**
 * Nome do arquivo para onde cada manifesto .json aponta (campo `url`).
 * Manifesto ilegível ou sem `url` -> erro: a regra dos instaladores não roda
 * sem saber o que os agentes baixam.
 */
export function arquivosDosManifestos(manifestos: { nome: string; texto: string }[]): string[] {
  const nomes = new Set<string>();
  for (const m of manifestos) {
    let url: unknown;
    try {
      url = (JSON.parse(m.texto) as { url?: unknown }).url;
    } catch {
      throw new Error(`Manifesto ilegível: ${m.nome}`);
    }
    if (typeof url !== "string" || !url.trim()) throw new Error(`Manifesto sem url: ${m.nome}`);
    const arquivo = decodeURIComponent(url.split("?")[0].split("/").pop() ?? "");
    if (!arquivo) throw new Error(`Manifesto com url sem arquivo: ${m.nome}`);
    nomes.add(arquivo);
  }
  return [...nomes];
}

/**
 * Pastas do parceiro Imposition: nenhuma regra toca nelas sem nova aprovação
 * do Everton (pedido do parceiro, 17/12/2026, até definirem a retenção).
 */
export const PASTAS_PROTEGIDAS = ["artes", "tracedraw-backups", "amostras_renderizadas"] as const;

/** Onde cada regra pode mexer. Regra fora desta lista não roda. */
export const PASTAS_DA_REGRA: Record<string, readonly string[]> = {
  instaladores: ["agent-releases", "agent-releases-historico-privado"]
};

/**
 * Confere a regra e a lista antes de qualquer decisão (vale também na
 * simulação): regra sem pastas definidas, item em pasta protegida ou fora das
 * pastas da regra -> erro, nada é apagado.
 */
export function conferirPastas(codigo: string, itens: { bucket: string }[] = []): void {
  const permitidas = PASTAS_DA_REGRA[codigo];
  if (!permitidas) throw new Error(`Regra ${codigo} sem pastas liberadas; não roda.`);
  for (const it of itens) {
    if ((PASTAS_PROTEGIDAS as readonly string[]).includes(it.bucket))
      throw new Error(`Item na pasta protegida ${it.bucket}; nada apagado.`);
    if (!permitidas.includes(it.bucket)) throw new Error(`Item fora das pastas da regra ${codigo} (${it.bucket}); nada apagado.`);
  }
}

/** Divide em lotes para a API de arquivos (remove aceita uma lista por pasta). */
export function emLotes<T>(itens: T[], tamanho: number): T[][] {
  const lotes: T[][] = [];
  for (let i = 0; i < itens.length; i += tamanho) lotes.push(itens.slice(i, i + tamanho));
  return lotes;
}
