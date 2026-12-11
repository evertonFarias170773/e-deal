/**
 * POST /api/v1/parceiros/frete/cotar — cotação de frete para o Imposition
 * (portal do link do cliente), 11/12/2026, pedido do Everton.
 * Contrato para o parceiro: docs/api/frete-cotacao-parceiro.md.
 *
 * SÓ CALCULA E DEVOLVE AS OPÇÕES. Nenhuma escrita em banco e nenhuma chamada
 * que crie, altere ou cancele cobrança. Aplicar o frete é do Vibe.
 *
 * CHAVE PRÓPRIA. `IMPOSITION_FRETE_KEY`, separada das do site (que não tem
 * chave) e da Lisiton. Sem a variável no servidor, ninguém entra.
 *
 * LIMITE NA MEMÓRIA DO SERVIDOR, como o link de pagamento do parceiro: por IP
 * antes da chave (trava tentativa de chave) e por chave. Não usa o contador do
 * site (`site_frete_consumir`), que grava no banco.
 *
 * REGISTRO. Uma linha de log por consulta (pedido, CEP, resultado). Nunca a
 * chave nem o token.
 */
import { NextResponse } from "next/server";
import { createHash, timingSafeEqual } from "node:crypto";
import { rateLimitCheck } from "@/lib/security/rate-limit-memory";
import { criarClientServiceRole, ipDaRequisicao } from "@/features/cadastros/services/cadastro-online.server";
import { cotarFreteParaParceiro, lerEntradaFreteParceiro } from "@/features/integracoes/imposition/frete-cotacao.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const LIMITE_POR_IP = { maximo: 30, janelaMs: 60_000 } as const;
const LIMITE_POR_CHAVE = { maximo: 60, janelaMs: 60_000 } as const;
const TAMANHO_MAXIMO = 2_000;
const CABECALHOS = { "Cache-Control": "no-store" } as const;

function responder(body: unknown, status = 200, extra: Record<string, string> = {}) {
  return NextResponse.json(body, { status, headers: { ...CABECALHOS, ...extra } });
}

const limite = () =>
  responder({ ok: false, codigo: "LIMITE", erro: "Muitas cotações. Tente de novo em 1 minuto." }, 429, { "Retry-After": "60" });

/** Tempo constante, com SHA-256 antes para não revelar o tamanho da chave (mesmo desenho da Lisiton). */
function chaveConfere(recebida: string, esperada: string): boolean {
  const a = createHash("sha256").update(recebida, "utf8").digest();
  const b = createHash("sha256").update(esperada, "utf8").digest();
  return timingSafeEqual(a, b);
}

function registrar(campos: { pedido: number | null; cep: string | null; resultado: string; opcoes?: number; ms: number }) {
  console.log(`[parceiro-frete] ${JSON.stringify({ parceiro: "imposition", ...campos })}`);
}

export async function POST(request: Request) {
  const inicio = Date.now();

  // 1. Limite por IP, antes da chave.
  if (!rateLimitCheck(`parceiro:frete:ip:${ipDaRequisicao(request)}`, LIMITE_POR_IP.maximo, LIMITE_POR_IP.janelaMs)) {
    return limite();
  }

  // 2. Chave.
  const esperada = process.env.IMPOSITION_FRETE_KEY ?? "";
  if (!esperada) {
    console.error("[parceiro-frete] IMPOSITION_FRETE_KEY nao configurada no servidor.");
    return responder({ ok: false, codigo: "NAO_AUTORIZADO", erro: "Chave de API ausente ou inválida." }, 401);
  }
  const recebida = request.headers.get("x-api-key") ?? "";
  if (!recebida || !chaveConfere(recebida, esperada)) {
    return responder({ ok: false, codigo: "NAO_AUTORIZADO", erro: "Chave de API ausente ou inválida." }, 401);
  }

  // 3. Limite por chave.
  if (!rateLimitCheck("parceiro:frete:chave:imposition", LIMITE_POR_CHAVE.maximo, LIMITE_POR_CHAVE.janelaMs)) {
    registrar({ pedido: null, cep: null, resultado: "LIMITE", ms: Date.now() - inicio });
    return limite();
  }

  // 4. Corpo: pedido, token e CEP. Nada mais é lido.
  let corpo: unknown;
  try {
    const texto = await request.text();
    if (texto.length > TAMANHO_MAXIMO) throw new Error("corpo grande");
    corpo = JSON.parse(texto);
  } catch {
    return responder({ ok: false, codigo: "DADOS_INVALIDOS", erro: "Corpo inválido." }, 400);
  }
  const entrada = lerEntradaFreteParceiro(corpo);
  if (!entrada.ok) return responder({ ok: false, codigo: "DADOS_INVALIDOS", erro: entrada.erro }, 400);
  const { idInt, cep } = entrada.valor;

  const service = criarClientServiceRole();
  if (!service) {
    registrar({ pedido: idInt, cep, resultado: "INDISPONIVEL", ms: Date.now() - inicio });
    return responder({ ok: false, codigo: "INDISPONIVEL", erro: "Cotação indisponível no momento." }, 503);
  }

  try {
    const r = await cotarFreteParaParceiro(service, entrada.valor);
    const ms = Date.now() - inicio;
    if (r.tipo === "negado") {
      // A mesma resposta para pedido inexistente, link inativo e token de outro pedido.
      registrar({ pedido: idInt, cep, resultado: "NAO_ENCONTRADO", ms });
      return responder({ ok: false, codigo: "NAO_ENCONTRADO", erro: "Pedido ou token não conferem." }, 404);
    }
    if (r.tipo === "sem_peso") {
      registrar({ pedido: idInt, cep, resultado: "SEM_PESO", ms });
      return responder({ ok: false, codigo: "SEM_PESO", erro: "O pedido ainda não tem peso para cotar o frete." }, 422);
    }
    if (r.tipo === "recusado") {
      registrar({ pedido: idInt, cep, resultado: "RECUSADO", ms });
      return responder({ ok: false, codigo: "RECUSADO", erro: r.erro }, 422);
    }
    registrar({ pedido: idInt, cep, resultado: r.nao_cotaram.length ? "OK_PARCIAL" : "OK", opcoes: r.opcoes.length, ms });
    return responder({ ok: true, pedido: idInt, cep, opcoes: r.opcoes, nao_cotaram: r.nao_cotaram });
  } catch (erro) {
    console.error("[parceiro-frete]", erro instanceof Error ? erro.message : erro);
    registrar({ pedido: idInt, cep, resultado: "INDISPONIVEL", ms: Date.now() - inicio });
    return responder({ ok: false, codigo: "INDISPONIVEL", erro: "Cotação indisponível no momento." }, 503);
  }
}
