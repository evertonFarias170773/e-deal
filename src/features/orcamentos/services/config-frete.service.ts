/**
 * Leitura da configuração de frete (20/12/2026, lib/config-frete).
 *
 * Roda no navegador (client da sessão) e no servidor (client do chamador ou a
 * chave de serviço). Cache de 60 s por processo: uma mudança na tela vale para
 * a cotação seguinte em até um minuto. Não deu para ler = valores de antes
 * (`CONFIG_FRETE_PADRAO`), com aviso no log — a cotação nunca para por isso.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  CONFIG_FRETE_PADRAO,
  chaveDoServicoFrete,
  configDasLinhas,
  type ConfigFrete,
  type CotacaoEscolhidaDoPedido,
  type LinhaConfigServicoFrete
} from "@/features/orcamentos/lib/config-frete";

const CACHE_MS = 60_000;
let cache: { em: number; config: ConfigFrete } | null = null;

/** Só para testes e para a tela de configuração depois de gravar. */
export function esquecerConfigFrete(): void {
  cache = null;
}

export async function carregarConfigFrete(client: SupabaseClient | null | undefined): Promise<ConfigFrete> {
  if (cache && Date.now() - cache.em < CACHE_MS) return cache.config;
  if (!client) return CONFIG_FRETE_PADRAO;
  try {
    const { data, error } = await client.from("fretes_config_servicos").select("chave, ativo, margem_percentual");
    if (error || !Array.isArray(data) || data.length === 0) {
      console.warn("[config-frete] configuração indisponível; usando os valores de antes:", error?.message ?? "sem linhas");
      return CONFIG_FRETE_PADRAO;
    }
    const config = configDasLinhas(data as LinhaConfigServicoFrete[]);
    cache = { em: Date.now(), config };
    return config;
  } catch (erro) {
    console.warn("[config-frete] erro ao ler a configuração; usando os valores de antes:", erro);
    return CONFIG_FRETE_PADRAO;
  }
}

/**
 * A margem que o Salvar grava na cotação escolhida (`cotacao_frete.margem_percentual`).
 *   - card com a margem (cotação nova, recotação): a do card;
 *   - card relido do banco sem margem (`null`, cotação de antes da tela): null;
 *   - card sem o campo (Maestro): a da configuração agora, quando o serviço tem margem;
 *   - fora de cotação (manual, RETIRA, FOB) ou serviço sem margem: null.
 */
export async function margemParaGravar(
  client: SupabaseClient | null | undefined,
  card: { servico?: string | null; transportadora?: string | null; id?: string | number | null; margemPercentual?: number | null } | null | undefined,
  ehCotacao: boolean
): Promise<number | null> {
  if (!card || !ehCotacao) return null;
  if (typeof card.margemPercentual === "number" && Number.isFinite(card.margemPercentual)) return card.margemPercentual;
  if (card.margemPercentual === null) return null;
  const chave = chaveDoServicoFrete(card);
  if (!chave) return null;
  const config = await carregarConfigFrete(client);
  const m = config.servicos[chave]?.margemPercentual;
  return typeof m === "number" ? m : null;
}

/**
 * A cotação escolhida do pedido (serviço e margem gravada), para a margem da
 * época. `null` = sem pedido, sem cotação escolhida ou não deu para ler.
 */
export async function lerCotacaoEscolhidaDoPedido(
  client: SupabaseClient | null | undefined,
  idInt: number | string | null | undefined
): Promise<CotacaoEscolhidaDoPedido | null> {
  const n = Number(idInt);
  if (!client || !Number.isInteger(n) || n <= 0) return null;
  const { data, error } = await client
    .from("cotacao_frete")
    .select("servico, margem_percentual")
    .eq("id_int", n)
    .eq("escolhido", true)
    .order("id", { ascending: false })
    .limit(1);
  if (error) {
    // Coluna ausente (antes da migration 20261220b): lê só o serviço, margem da regra antiga.
    const { data: semMargem } = await client
      .from("cotacao_frete")
      .select("servico")
      .eq("id_int", n)
      .eq("escolhido", true)
      .order("id", { ascending: false })
      .limit(1);
    const linha = (semMargem ?? [])[0] as { servico: string | null } | undefined;
    return linha ? { servico: linha.servico, margem_percentual: null } : null;
  }
  return ((data ?? [])[0] as CotacaoEscolhidaDoPedido | undefined) ?? null;
}
