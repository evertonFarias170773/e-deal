/**
 * Configuração de frete pela diretoria, Fase 1 (20/12/2026).
 *
 * Regras que saíram do código para a tela Configurações → Fretes
 * (`public.fretes_config_servicos`):
 *   - cada fonte/serviço ligado ou desligado (Correios SEDEX e PAC, Azul ECOMM,
 *     Standard, Expresso e Premium, VEPPO, São Miguel, Motoboy, Unesul);
 *   - a margem em % da Azul (por serviço) e da VEPPO.
 *
 * Os valores de `CONFIG_FRETE_PADRAO` são os de antes da tela, e valem quando a
 * configuração não pode ser lida (tabela ausente, sem sessão, erro): a cotação
 * sai como sempre saiu.
 *
 * MARGEM DA ÉPOCA
 *   Cotação nova usa a margem da configuração. Pedido que já tem o mesmo
 *   serviço escolhido usa a margem gravada nessa cotação
 *   (`cotacao_frete.margem_percentual`): é a "margem da época" — vale para a
 *   recotação da Expedição, o Aplicar, o frete do complemento e a tela quando
 *   recota o pedido. Cotação gravada antes desta tela não tem a margem gravada:
 *   vale a regra antiga do código (`MARGEM_LEGADA`; na VEPPO, mais o corte de
 *   03/11/2026, em lib/cotacao-veppo).
 *
 * Arquivo sem import de servidor nem de React.
 */

export const CHAVES_SERVICO_FRETE = [
  "correios.sedex",
  "correios.pac",
  "azul.ecomm",
  "azul.standard",
  "azul.expresso",
  "azul.premium",
  "veppo",
  "sao_miguel",
  "motoboy",
  "unesul"
] as const;

export type ChaveServicoFrete = (typeof CHAVES_SERVICO_FRETE)[number];

/** Chave de reserva (não é serviço de frete): ligada, a Azul volta a cotar pelo n8n. */
export const CHAVE_AZUL_VIA_N8N = "azul.via_n8n";
/** A mesma reserva para o SEDEX (23/12/2026): ligada, volta ao webhook `sedex_vibe`. */
export const CHAVE_SEDEX_VIA_N8N = "sedex.via_n8n";

export type RegraServicoFrete = {
  ativo: boolean;
  /** Margem em %, ou `null` quando o serviço não tem margem configurável. */
  margemPercentual: number | null;
};

export type ConfigFrete = {
  servicos: Record<ChaveServicoFrete, RegraServicoFrete>;
  /**
   * Cotar a Azul pelo webhook do n8n (base QNS02) em vez de direto pelo Vibe
   * (23/12/2026). Linha `CHAVE_AZUL_VIA_N8N` ligada; ausente ou desligada = direto.
   */
  azulViaN8n: boolean;
  /** O mesmo para o SEDEX. Linha `CHAVE_SEDEX_VIA_N8N`. */
  sedexViaN8n: boolean;
  /** "banco" = lida da tabela; "padrao" = não deu para ler, valores de antes. */
  origem: "banco" | "padrao";
};

/** Os valores de antes da tela (e os iniciais da tabela). */
export const CONFIG_FRETE_PADRAO: ConfigFrete = {
  origem: "padrao",
  azulViaN8n: false,
  sedexViaN8n: false,
  servicos: {
    "correios.sedex": { ativo: true, margemPercentual: null },
    "correios.pac": { ativo: true, margemPercentual: null },
    "azul.ecomm": { ativo: true, margemPercentual: 15 },
    "azul.standard": { ativo: true, margemPercentual: 0 },
    "azul.expresso": { ativo: true, margemPercentual: 0 },
    "azul.premium": { ativo: true, margemPercentual: 0 },
    veppo: { ativo: true, margemPercentual: 20 },
    sao_miguel: { ativo: true, margemPercentual: null },
    motoboy: { ativo: true, margemPercentual: null },
    // Descontinuada em 19/08/2026 no código; continua desligada até alguém ligar na tela.
    unesul: { ativo: false, margemPercentual: null }
  }
};

/** Margem da regra antiga, para cotação gravada sem `margem_percentual`. */
export const MARGEM_LEGADA: Readonly<Partial<Record<ChaveServicoFrete, number>>> = {
  "azul.ecomm": 15,
  "azul.standard": 0,
  "azul.expresso": 0,
  "azul.premium": 0,
  veppo: 20
};

/** Serviço gravado pela Azul (lib/cotacao-azul) → chave da configuração. */
export const CHAVE_POR_SERVICO_AZUL: Readonly<Record<string, ChaveServicoFrete>> = {
  ECOMM: "azul.ecomm",
  "AZUL ECOMM": "azul.ecomm",
  "AZUL STANDARD": "azul.standard",
  "AZUL EXPRESSO": "azul.expresso",
  "AZUL PREMIUM": "azul.premium"
};

function semAcento(texto: unknown): string {
  return String(texto ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .trim();
}

/**
 * A chave do serviço de um card ou de uma linha de `cotacao_frete`.
 * `null` = não é de uma fonte configurável (frete manual, retirada, card padrão).
 */
export function chaveDoServicoFrete(card: {
  servico?: string | null;
  transportadora?: string | null;
  id?: string | number | null;
}): ChaveServicoFrete | null {
  const servico = semAcento(card.servico);
  const transportadora = semAcento(card.transportadora);
  const id = String(card.id ?? "");

  const azul = CHAVE_POR_SERVICO_AZUL[servico];
  if (azul) return azul;
  if (servico === "VEPPO" || id === "frete_veppo") return "veppo";
  if (servico === "SAO MIGUEL" || id === "frete_transp_sm") return "sao_miguel";
  if (servico === "MOTOBOY" || id === "frete_transp_mb") return "motoboy";
  if (servico === "UNESUL" || id === "frete_transp_un") return "unesul";
  if (servico === "PAC" || (transportadora.startsWith("CORREIOS") && servico.includes("PAC"))) return "correios.pac";
  if (servico === "SEDEX" || (transportadora.startsWith("CORREIOS") && servico.includes("SEDEX"))) return "correios.sedex";
  return null;
}

/** O serviço está ligado? Fora da configuração (null) é sempre ligado. */
export function servicoFreteAtivo(config: ConfigFrete, chave: ChaveServicoFrete | null): boolean {
  if (!chave) return true;
  return config.servicos[chave]?.ativo !== false;
}

/** Tira da lista os cards de serviço desligado. */
export function filtrarServicosDesligados<T extends { servico?: string | null; transportadora?: string | null; id?: string | number | null }>(
  config: ConfigFrete,
  cards: T[]
): T[] {
  return cards.filter((c) => servicoFreteAtivo(config, chaveDoServicoFrete(c)));
}

/** Margem em % da configuração (0 quando o serviço não tem margem). */
export function margemDaConfiguracao(config: ConfigFrete, chave: ChaveServicoFrete): number {
  const m = config.servicos[chave]?.margemPercentual;
  return typeof m === "number" && Number.isFinite(m) && m >= 0 ? m : 0;
}

/** A cotação escolhida do pedido, como a recotação precisa dela. */
export type CotacaoEscolhidaDoPedido = {
  servico: string | null;
  margem_percentual: number | string | null;
};

/**
 * A margem que vale para `chave` neste pedido: a gravada na cotação escolhida
 * quando é o mesmo serviço (ou a regra antiga, se ela não tem margem gravada);
 * senão a da configuração.
 */
export function margemQueVale(
  config: ConfigFrete,
  chave: ChaveServicoFrete,
  escolhida: CotacaoEscolhidaDoPedido | null | undefined
): { percentual: number; daEpoca: boolean } {
  if (escolhida && chaveDoServicoFrete({ servico: escolhida.servico }) === chave) {
    const gravada = escolhida.margem_percentual === null || escolhida.margem_percentual === undefined || escolhida.margem_percentual === ""
      ? null
      : Number(escolhida.margem_percentual);
    if (gravada !== null && Number.isFinite(gravada)) return { percentual: gravada, daEpoca: true };
    return { percentual: MARGEM_LEGADA[chave] ?? 0, daEpoca: true };
  }
  return { percentual: margemDaConfiguracao(config, chave), daEpoca: false };
}

/** Rótulo do acréscimo ("+15%"), ou `null` sem acréscimo. */
export function rotuloDaMargem(percentual: number | null | undefined): string | null {
  const p = Number(percentual);
  if (!Number.isFinite(p) || p <= 0) return null;
  const texto = Number.isInteger(p) ? String(p) : p.toFixed(2).replace(/0+$/, "").replace(".", ",");
  return `+${texto}%`;
}

/** Linha de `fretes_config_servicos`. */
export type LinhaConfigServicoFrete = {
  chave: string;
  ativo: boolean | null;
  margem_percentual: number | string | null;
};

/** Configuração a partir das linhas da tabela. Chave ausente fica com o padrão. */
export function configDasLinhas(linhas: ReadonlyArray<LinhaConfigServicoFrete>): ConfigFrete {
  const servicos = { ...CONFIG_FRETE_PADRAO.servicos };
  const ligada = (chave: string) => linhas.some((l) => l.chave === chave && l.ativo === true);
  for (const l of linhas) {
    if (!(CHAVES_SERVICO_FRETE as readonly string[]).includes(l.chave)) continue;
    const chave = l.chave as ChaveServicoFrete;
    const margem = l.margem_percentual === null || l.margem_percentual === undefined ? null : Number(l.margem_percentual);
    servicos[chave] = {
      ativo: l.ativo !== false,
      margemPercentual: margem !== null && Number.isFinite(margem) ? margem : null
    };
  }
  return { origem: "banco", azulViaN8n: ligada(CHAVE_AZUL_VIA_N8N), sedexViaN8n: ligada(CHAVE_SEDEX_VIA_N8N), servicos };
}
