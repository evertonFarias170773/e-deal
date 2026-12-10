/**
 * O RÓTULO DO CARD DE FRETE na aba Fretes (10/12/2026, pedido do Everton; caso 26262).
 *
 * O PROBLEMA
 *   O rótulo só reconhecia a Azul quando a transportadora do card se chamava
 *   "Azul Cargo", que é o nome do card recém-cotado. Relido do banco, o card
 *   vem com a transportadora tirada do serviço gravado ("AZUL EXPRESSO", ver
 *   `transportadoraDoServicoGravado`), e caía em "MANUAL / TRANSP." mesmo com
 *   `cotacao_frete.origem` = COTACAO. No 26262 a diretoria leu o frete como
 *   manual, quando ele veio da cotação automática da Azul.
 *
 * A REGRA
 *   - Frete manual de verdade (`ehFreteManual`: origem MANUAL, `manual_...`,
 *     "Cadastro manual") continua "MANUAL / TRANSP.", seja de que
 *     transportadora for: é o rótulo que diz "ninguém cotou isto".
 *   - Azul: pelo cadastro carimbado no card (70362 ou o 808 antigo,
 *     `ehCadastroAzul`), pelo nome "Azul Cargo" ou pelo serviço gravado da
 *     Azul (ECOMM, AZUL ECOMM, AZUL EXPRESSO, AZUL STANDARD, AZUL PREMIUM).
 *     Sai "AZUL CARGO <serviço>", como o card recém-cotado.
 *   - Os demais seguem os rótulos de sempre.
 *   - A origem gravada aparece à parte (`origemExibida`): "COTAÇÃO" ou
 *     "MANUAL"; linha antiga sem origem não mostra nada.
 */
import { ehFreteManual, type FreteComOrigem } from "./origem-frete";
import { ehCadastroAzul } from "./transportadoras-parceiras";

export type CardFreteParaRotulo = Pick<FreteComOrigem, "id" | "observacao" | "origem" | "idTransportadoraCotada"> & {
  transportadora?: string | null;
  servico?: string | null;
};

const SERVICOS_GRAVADOS_DA_AZUL = new Set(["ECOMM", "AZUL ECOMM", "AZUL EXPRESSO", "AZUL STANDARD", "AZUL PREMIUM"]);

function normalizar(texto: string | null | undefined): string {
  return String(texto ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** O card é da Azul? Pelo cadastro carimbado, pelo nome do card cotado ou pelo serviço gravado. */
export function cardEhDaAzul(frete: CardFreteParaRotulo): boolean {
  if (ehCadastroAzul(frete.idTransportadoraCotada ?? null)) return true;
  if (normalizar(frete.transportadora) === "AZUL CARGO") return true;
  return SERVICOS_GRAVADOS_DA_AZUL.has(normalizar(frete.servico));
}

/** O título do card (a linha pequena em maiúsculas acima da transportadora). */
export function tituloDoCardFrete(frete: CardFreteParaRotulo): string {
  if (ehFreteManual(frete)) return "MANUAL / TRANSP.";
  if (cardEhDaAzul(frete)) {
    // "AZUL EXPRESSO" gravado não repete o AZUL no título (lib/cotacao-azul).
    const servico = String(frete.servico ?? "").trim().replace(/^AZUL +/i, "");
    return servico ? `AZUL CARGO ${servico}` : "AZUL CARGO";
  }
  const servico = frete.servico ?? "";
  if (servico === "SEDEX") return "SEDEX EXPRESS";
  if (servico === "PAC") return "PAC ECONÔMICO";
  if (servico === "SÃO MIGUEL") return "TRANSP. SÃO MIGUEL";
  if (servico === "UNESUL") return "TRANSP. UNESUL";
  if (servico === "MOTOBOY") return "ENTREGA MOTOBOY";
  // A VEPPO é parceira com cálculo automático (cotada ou relida do banco), não frete manual.
  if (servico.toUpperCase() === "VEPPO" || String(frete.transportadora ?? "").toUpperCase() === "VEPPO") return "VEPPO";
  // Card de cotação sem rótulo próprio não se anuncia como manual.
  return frete.origem === "COTACAO" ? "TRANSP." : "MANUAL / TRANSP.";
}

/** A origem gravada, para exibir: "COTAÇÃO", "MANUAL" ou `null` (linha antiga sem origem). */
export function origemExibida(frete: CardFreteParaRotulo): "COTAÇÃO" | "MANUAL" | null {
  if (ehFreteManual(frete)) return "MANUAL";
  return frete.origem === "COTACAO" ? "COTAÇÃO" : null;
}
