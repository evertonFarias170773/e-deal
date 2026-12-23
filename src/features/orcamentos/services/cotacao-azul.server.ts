import "server-only";
import { chamarAzul, lerConfigAzul } from "@/lib/azul/edi";
import {
  grupoAzulLevaPeso,
  itensDaRespostaEdiAzul,
  montarCorpoEdiCotacaoAzul,
  planejarCotacaoAzul,
  type EntradaCotacaoAzulDireta
} from "@/features/orcamentos/lib/cotacao-azul";
import { CotacaoFalhouError } from "@/features/orcamentos/lib/cotacao-sem-valor";

/**
 * Cotação da Azul direto pelo Vibe (23/12/2026), no lugar do webhook do n8n.
 *
 * Mesmo login e mesma base de origem da emissão da AWB (`lib/azul/edi`). Só
 * leitura: `Cotacao/Enviar` não cria nada na Azul. Devolve os itens no formato
 * do webhook; nomes, unidades e margem continuam em frete.service.
 *
 * A Azul recusou (login, dados) = `CotacaoFalhouError`, o "falha na cotação" da
 * tela. Tempo esgotado, rede ou erro interno da Azul = erro comum, "não respondeu".
 */
const TIMEOUT_COTACAO_MS = 20_000;

export async function cotarAzulNoServidor(entrada: EntradaCotacaoAzulDireta): Promise<Record<string, unknown>[]> {
  // ECOMM acima de 30 kg não existe (23/12/2026). Repetido aqui por causa de tela aberta antes da mudança.
  if (!grupoAzulLevaPeso(entrada.pesoTotalKg, entrada.grupo)) return [];
  const cfg = lerConfigAzul();
  if (!cfg.ok) {
    console.error("[cotacao-azul]", cfg.mensagem);
    throw new CotacaoFalhouError("Azul Cargo", cfg.mensagem);
  }
  const plano = planejarCotacaoAzul(entrada.pesoTotalKg, entrada.grupo);
  const r = await chamarAzul(
    cfg.config,
    "/api/Cotacao/Enviar",
    montarCorpoEdiCotacaoAzul(plano, entrada, cfg.config.unidadeOrigem),
    TIMEOUT_COTACAO_MS
  );
  if (r.desfecho === "ok") return itensDaRespostaEdiAzul(r.value);
  console.warn(`[cotacao-azul] ${entrada.grupo}: ${r.texto}`);
  if (r.desfecho === "erro") throw new CotacaoFalhouError("Azul Cargo", r.texto.slice(0, 300));
  throw new Error(`Erro na cotação Azul Cargo: ${r.texto}`);
}
