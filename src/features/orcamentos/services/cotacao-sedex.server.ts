import "server-only";
import {
  correiosLevaPeso,
  itemDaRespostaCorreios,
  montarCorpoPrecoSedex,
  ORIGEM_COTACAO_SEDEX,
  SERVICO_SEDEX,
  type EntradaCotacaoSedexDireta
} from "@/features/orcamentos/lib/cotacao-sedex";
import { CotacaoFalhouError } from "@/features/orcamentos/lib/cotacao-sem-valor";

/**
 * SEDEX cotado direto na API dos Correios (23/12/2026), no lugar do webhook
 * `sedex_vibe` do n8n.
 *
 * CHAVES: preço (API 34) e prazo (API 35) da Birô, empresa 2, para as três
 * empresas (decisão do Everton). Só a cotação: a etiqueta continua no contrato da
 * empresa do pedido (`lib/correios/cws`). São chaves `cws-`, que vão direto no
 * cabeçalho; não há autenticação nem token para renovar a cada cotação. O valor
 * delas nunca vai a log, erro ou resposta.
 *
 * Sempre a API de produção, como o n8n: é só leitura e as chaves são de lá.
 *
 * Correios recusaram (chave, CEP, peso) = `CotacaoFalhouError`, o "falha na
 * cotação" da tela. Rede, tempo, limite de consultas ou erro interno deles = erro
 * comum, "não respondeu". Só o prazo falhou = card com o preço e "Sob consulta".
 */
const API_CORREIOS = "https://api.correios.com.br";
const TIMEOUT_CORREIOS_MS = 10_000;

function lerChave(nome: "CORREIOS_2_SEDEX" | "CORREIOS_2_PRAZO"): string {
  return (process.env[nome] ?? "").trim();
}

/** O texto de erro que os Correios devolvem, sem nada do que foi enviado. */
function textoDoErro(corpo: unknown, status: number): string {
  const c = (Array.isArray(corpo) ? corpo[0] : corpo) as { txErro?: unknown; msgs?: unknown } | null;
  const msgs = Array.isArray(c?.msgs) ? c.msgs.join(" | ") : "";
  return `HTTP ${status} ${String(c?.txErro ?? msgs)}`.trim().slice(0, 300);
}

async function consultarPrazo(cep: string): Promise<unknown> {
  const chave = lerChave("CORREIOS_2_PRAZO");
  if (!chave) {
    console.error("[cotacao-sedex] CORREIOS_2_PRAZO ausente; SEDEX sai sem prazo.");
    return null;
  }
  try {
    const resposta = await fetch(
      `${API_CORREIOS}/prazo/v1/nacional/${SERVICO_SEDEX}?cepOrigem=${ORIGEM_COTACAO_SEDEX}&cepDestino=${cep}`,
      { headers: { Authorization: `Bearer ${chave}` }, cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_CORREIOS_MS) }
    );
    const corpo: unknown = await resposta.json().catch(() => null);
    if (resposta.ok) return corpo;
    console.warn(`[cotacao-sedex] prazo: ${textoDoErro(corpo, resposta.status)}`);
  } catch (erro) {
    console.warn("[cotacao-sedex] prazo não respondeu:", erro instanceof Error ? erro.message : "erro");
  }
  return null;
}

async function consultarPreco(entrada: EntradaCotacaoSedexDireta, chave: string): Promise<unknown> {
  const resposta = await fetch(`${API_CORREIOS}/preco/v1/nacional`, {
    method: "POST",
    headers: { Authorization: `Bearer ${chave}`, "Content-Type": "application/json" },
    body: JSON.stringify(montarCorpoPrecoSedex(entrada)),
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_CORREIOS_MS)
  });
  const corpo: unknown = await resposta.json().catch(() => null);
  if (resposta.ok) return corpo;
  const texto = textoDoErro(corpo, resposta.status);
  console.warn(`[cotacao-sedex] preço: ${texto}`);
  if (resposta.status === 429 || resposta.status >= 500) throw new Error(`Erro na cotação SEDEX: ${texto}`);
  throw new CotacaoFalhouError("Correios SEDEX", texto);
}

/** Uma cotação nos Correios → o item no formato do webhook. */
export async function cotarSedexNoServidor(entrada: EntradaCotacaoSedexDireta): Promise<Record<string, unknown>[]> {
  if (!correiosLevaPeso(entrada.peso)) return [];
  const chave = lerChave("CORREIOS_2_SEDEX");
  if (!chave) {
    console.error("[cotacao-sedex] CORREIOS_2_SEDEX ausente.");
    throw new CotacaoFalhouError("Correios SEDEX", "chave de preço não configurada");
  }
  const [preco, prazo] = await Promise.all([
    consultarPreco(entrada, chave),
    consultarPrazo(entrada.cep.replace(/\D/g, ""))
  ]);
  const item = itemDaRespostaCorreios(preco, prazo);
  if (!item) {
    const texto = textoDoErro(preco, 200);
    console.warn(`[cotacao-sedex] sem preço: ${texto}`);
    throw new CotacaoFalhouError("Correios SEDEX", texto);
  }
  return [item];
}
