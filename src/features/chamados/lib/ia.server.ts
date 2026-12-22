/**
 * O laço da IA: chama a Anthropic, executa as consultas que ela pede, soma os
 * tokens e devolve a resposta já conferida.
 *
 * Tetos: 8 chamadas ao modelo e 16 consultas por mensagem, e o prazo recebido.
 * Se algo falha no meio, `ErroDaIa` leva os passos já concluídos e os tokens já
 * gastos: a rota grava os dois, e "Tentar de novo" continua dali.
 *
 * A chave vem só de ANTHROPIC_API_KEY_VIBE. Nada aqui registra chave, prompt,
 * mensagem ou resultado de consulta em log. Roda apenas no servidor.
 */
import Anthropic from "@anthropic-ai/sdk";
import { somarUso, USO_ZERO, type Uso } from "@/features/chamados/lib/custo";
import { interpretarResposta, type RespostaDaIa } from "@/features/chamados/lib/resposta";
import type { ResultadoDaConsulta } from "@/features/chamados/lib/consultas.server";

export const MODELO_PADRAO = "claude-opus-5-6";
const MAX_CHAMADAS = 8;
const MAX_CONSULTAS = 16;
const MAX_TOKENS = 16_000;
/** Uma consulta grande demais (manual, pedido com 60 itens) não pode engolir a conversa. */
const MAX_CHARS_RESULTADO = 60_000;
/** Refazer a resposta recusada leva uma chamada inteira; com menos que isto, nem começa. */
const MIN_PARA_REFAZER_MS = 15_000;

/** Tudo o que precisa ser idêntico do começo ao fim da conversa. */
export type Congelado = {
  modelo: string;
  sistema: string;
  ferramentas: Anthropic.Tool[];
  esquema: Record<string, unknown>;
};

export type CodigoDoErro = "PRAZO" | "RECUSA" | "FORMATO" | "CHAVE" | "LIMITE" | "CREDITO" | "INDISPONIVEL" | "PEDIDO_INVALIDO" | "TETO";

export class ErroDaIa extends Error {
  codigo: CodigoDoErro;
  passos: Anthropic.MessageParam[];
  uso: Uso;
  constructor(codigo: CodigoDoErro, passos: Anthropic.MessageParam[], uso: Uso) {
    super(`IA: ${codigo}`);
    this.name = "ErroDaIa";
    this.codigo = codigo;
    this.passos = passos;
    this.uso = uso;
  }
}

export type ClienteDaIa = { messages: { create: (corpo: Anthropic.MessageCreateParamsNonStreaming, opcoes?: { timeout?: number }) => Promise<Anthropic.Message> } };

/** null = chave não configurada. */
export function criarClienteDaIa(): ClienteDaIa | null {
  const chave = process.env.ANTHROPIC_API_KEY_VIBE?.trim();
  return chave ? new Anthropic({ apiKey: chave, authToken: null, maxRetries: 1, logLevel: "off" }) : null;
}

export const modeloConfigurado = () => process.env.CHAMADOS_IA_MODEL?.trim() || MODELO_PADRAO;

function codigoDaFalha(erro: unknown): CodigoDoErro {
  if (erro instanceof Anthropic.APIConnectionTimeoutError) return "PRAZO";
  if (erro instanceof Anthropic.AuthenticationError || erro instanceof Anthropic.PermissionDeniedError) return "CHAVE";
  if (erro instanceof Anthropic.RateLimitError) return "LIMITE";
  if (erro instanceof Anthropic.APIError && (erro.status === 402 || erro.type === "billing_error")) return "CREDITO";
  if (erro instanceof Anthropic.BadRequestError || erro instanceof Anthropic.NotFoundError) return "PEDIDO_INVALIDO";
  return "INDISPONIVEL";
}

function usoDe(m: Anthropic.Message): Uso {
  return {
    entrada: m.usage.input_tokens,
    saida: m.usage.output_tokens,
    cache_lidos: m.usage.cache_read_input_tokens ?? 0,
    cache_gravados: m.usage.cache_creation_input_tokens ?? 0
  };
}

/** null = fora do formato. */
function lerResposta(m: Anthropic.Message): RespostaDaIa | null {
  try {
    return interpretarResposta(m.content.findLast((b): b is Anthropic.TextBlock => b.type === "text")?.text ?? "");
  } catch {
    return null;
  }
}

export async function rodarTurno(p: {
  cliente: ClienteDaIa;
  congelado: Congelado;
  historico: Anthropic.MessageParam[];
  executar: (nome: string, entrada: unknown) => Promise<ResultadoDaConsulta>;
  /** Instante (ms) em que o laço precisa ter terminado. */
  prazo: number;
  /** Regra do servidor sobre a resposta pronta. null = aceita. */
  conferir?: (resposta: RespostaDaIa, passos: Anthropic.MessageParam[]) => { aviso: string; resposta: RespostaDaIa } | null;
}): Promise<{ passos: Anthropic.MessageParam[]; resposta: RespostaDaIa; uso: Uso }> {
  const passos: Anthropic.MessageParam[] = [];
  let uso = USO_ZERO;
  let consultas = 0;
  let formatoFalhou = false;
  let avisou = false;

  for (let i = 0; i < MAX_CHAMADAS; i++) {
    const resta = p.prazo - Date.now();
    if (resta < 3_000) throw new ErroDaIa("PRAZO", passos, uso);

    let m: Anthropic.Message;
    try {
      m = await p.cliente.messages.create(
        {
          model: p.congelado.modelo,
          max_tokens: MAX_TOKENS,
          system: p.congelado.sistema,
          tools: p.congelado.ferramentas,
          output_config: { effort: "medium", format: { type: "json_schema", schema: p.congelado.esquema } },
          cache_control: { type: "ephemeral" },
          messages: [...p.historico, ...passos]
        },
        { timeout: resta }
      );
    } catch (erro) {
      const codigo = codigoDaFalha(erro);
      const api = erro instanceof Anthropic.APIError ? erro : null;
      console.error("[chamados] IA falhou:", codigo, api?.status ?? "", api?.type ?? "", api?.requestID ?? "");
      throw new ErroDaIa(codigo, passos, uso);
    }
    uso = somarUso(uso, usoDe(m));

    if (m.stop_reason === "tool_use") {
      const pedidos = m.content.filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
      const resultados = await Promise.all(
        pedidos.map(async (b): Promise<Anthropic.ToolResultBlockParam> => {
          consultas += 1;
          const r: ResultadoDaConsulta =
            consultas > MAX_CONSULTAS
              ? { ok: false, conferidos: {}, dados: { motivo: "TETO_DE_CONSULTAS: responda com o que já leu." } }
              : await p.executar(b.name, b.input);
          const texto = JSON.stringify(r);
          const cabe = texto.length <= MAX_CHARS_RESULTADO;
          return {
            type: "tool_result",
            tool_use_id: b.id,
            is_error: !r.ok,
            content: cabe
              ? texto
              : JSON.stringify({ ...r, dados: undefined, dados_cortados: JSON.stringify(r.dados).slice(0, MAX_CHARS_RESULTADO) })
          };
        })
      );
      passos.push({ role: "assistant", content: m.content }, { role: "user", content: resultados });
      continue;
    }

    if (m.stop_reason === "refusal") throw new ErroDaIa("RECUSA", passos, uso);

    if (m.stop_reason === "end_turn") {
      const resposta = lerResposta(m);
      if (resposta) {
        passos.push({ role: "assistant", content: m.content });
        const recusada = p.conferir?.(resposta, passos);
        if (!recusada) return { passos, resposta, uso };

        // A recusa entra no histórico, que só cresce, e a IA tem uma chance de refazer.
        passos.push({ role: "user", content: [{ type: "text", text: recusada.aviso }] });
        if (!avisou && i < MAX_CHAMADAS - 1 && p.prazo - Date.now() > MIN_PARA_REFAZER_MS) {
          avisou = true;
          continue;
        }
        // Insistiu (ou não há tempo): vale a resposta do servidor, e a IA a vê no próximo turno.
        passos.push({ role: "assistant", content: [{ type: "text", text: JSON.stringify(recusada.resposta) }] });
        return { passos, resposta: recusada.resposta, uso };
      }
    }

    // Fora do formato ou cortada: descarta e pede uma vez mais.
    if (formatoFalhou) throw new ErroDaIa("FORMATO", passos, uso);
    formatoFalhou = true;
  }
  throw new ErroDaIa("TETO", passos, uso);
}
