/**
 * POST /api/v1/parceiros/frete/aplicar — grava no pedido o frete que o cliente
 * escolheu no portal do Imposition, 11/12/2026, pedido do Everton.
 * Contrato para o parceiro: docs/api/frete-cotacao-parceiro.md.
 *
 * MESMA PORTA DA ROTA COTAR: chave `IMPOSITION_FRETE_KEY` no `x-api-key`,
 * limite na memória do servidor (os mesmos contadores, por IP antes da chave e
 * por chave) e a mesma conferência de pedido + token do link do cliente.
 *
 * O CORPO SÓ ESCOLHE. Vêm pedido, token e a opção (transportadora e serviço;
 * `valor` opcional, só para conferir o que o cliente viu). O servidor cota de
 * novo com o CEP do endereço de entrega ATUAL do pedido e grava a opção que
 * bater, como a aba Fretes grava. Valor e peso nunca saem do corpo.
 *
 * TRAVA: só pedido NOVO e sem cobrança ativa (cancelada não conta), conferida também dentro da
 * gravação (features/integracoes/imposition/frete-aplicar.server).
 *
 * REGISTRO. Uma linha de log por chamada (pedido, resultado, valor). Nunca a
 * chave nem o token.
 */
import { NextResponse } from "next/server";
import { createHash, timingSafeEqual } from "node:crypto";
import { rateLimitCheck } from "@/lib/security/rate-limit-memory";
import { criarClientServiceRole, ipDaRequisicao } from "@/features/cadastros/services/cadastro-online.server";
import { lerEntradaAplicarFrete, MENSAGEM_TROCA_BLOQUEADA } from "@/features/integracoes/imposition/frete-aplicar";
import { gravarPlanoFrete, planejarAplicacaoFrete } from "@/features/integracoes/imposition/frete-aplicar.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

// Os mesmos números e as mesmas chaves de contador da rota cotar: o limite é do parceiro, não da rota.
const LIMITE_POR_IP = { maximo: 30, janelaMs: 60_000 } as const;
const LIMITE_POR_CHAVE = { maximo: 60, janelaMs: 60_000 } as const;
const TAMANHO_MAXIMO = 2_000;
const CABECALHOS = { "Cache-Control": "no-store" } as const;

function responder(body: unknown, status = 200, extra: Record<string, string> = {}) {
  return NextResponse.json(body, { status, headers: { ...CABECALHOS, ...extra } });
}

const limite = () =>
  responder({ ok: false, codigo: "LIMITE", erro: "Muitas chamadas. Tente de novo em 1 minuto." }, 429, { "Retry-After": "60" });

function chaveConfere(recebida: string, esperada: string): boolean {
  const a = createHash("sha256").update(recebida, "utf8").digest();
  const b = createHash("sha256").update(esperada, "utf8").digest();
  return timingSafeEqual(a, b);
}

function registrar(campos: { pedido: number | null; resultado: string; valor?: number; ms: number }) {
  console.log(`[parceiro-frete-aplicar] ${JSON.stringify({ parceiro: "imposition", ...campos })}`);
}

export async function POST(request: Request) {
  const inicio = Date.now();

  if (!rateLimitCheck(`parceiro:frete:ip:${ipDaRequisicao(request)}`, LIMITE_POR_IP.maximo, LIMITE_POR_IP.janelaMs)) {
    return limite();
  }

  const esperada = process.env.IMPOSITION_FRETE_KEY ?? "";
  if (!esperada) {
    console.error("[parceiro-frete-aplicar] IMPOSITION_FRETE_KEY nao configurada no servidor.");
    return responder({ ok: false, codigo: "NAO_AUTORIZADO", erro: "Chave de API ausente ou inválida." }, 401);
  }
  const recebida = request.headers.get("x-api-key") ?? "";
  if (!recebida || !chaveConfere(recebida, esperada)) {
    return responder({ ok: false, codigo: "NAO_AUTORIZADO", erro: "Chave de API ausente ou inválida." }, 401);
  }

  if (!rateLimitCheck("parceiro:frete:chave:imposition", LIMITE_POR_CHAVE.maximo, LIMITE_POR_CHAVE.janelaMs)) {
    registrar({ pedido: null, resultado: "LIMITE", ms: Date.now() - inicio });
    return limite();
  }

  let corpo: unknown;
  try {
    const texto = await request.text();
    if (texto.length > TAMANHO_MAXIMO) throw new Error("corpo grande");
    corpo = JSON.parse(texto);
  } catch {
    return responder({ ok: false, codigo: "DADOS_INVALIDOS", erro: "Corpo inválido." }, 400);
  }
  const entrada = lerEntradaAplicarFrete(corpo);
  if (!entrada.ok) return responder({ ok: false, codigo: "DADOS_INVALIDOS", erro: entrada.erro }, 400);
  const { idInt } = entrada.valor;

  const service = criarClientServiceRole();
  if (!service) {
    registrar({ pedido: idInt, resultado: "INDISPONIVEL", ms: Date.now() - inicio });
    return responder({ ok: false, codigo: "INDISPONIVEL", erro: "Gravação indisponível no momento." }, 503);
  }

  const bloqueado = () => {
    registrar({ pedido: idInt, resultado: "BLOQUEADO", ms: Date.now() - inicio });
    return responder({ ok: false, codigo: "BLOQUEADO", erro: MENSAGEM_TROCA_BLOQUEADA }, 409);
  };

  try {
    const r = await planejarAplicacaoFrete(service, entrada.valor);
    const ms = () => Date.now() - inicio;
    switch (r.tipo) {
      case "negado":
        registrar({ pedido: idInt, resultado: "NAO_ENCONTRADO", ms: ms() });
        return responder({ ok: false, codigo: "NAO_ENCONTRADO", erro: "Pedido ou token não conferem." }, 404);
      case "bloqueado":
        return bloqueado();
      case "sem_entrega":
        registrar({ pedido: idInt, resultado: "SEM_ENDERECO", ms: ms() });
        return responder({ ok: false, codigo: "SEM_ENDERECO", erro: r.erro }, 422);
      case "sem_peso":
        registrar({ pedido: idInt, resultado: "SEM_PESO", ms: ms() });
        return responder({ ok: false, codigo: "SEM_PESO", erro: "O pedido ainda não tem peso para cotar o frete." }, 422);
      case "recusado":
        registrar({ pedido: idInt, resultado: "RECUSADO", ms: ms() });
        return responder({ ok: false, codigo: "RECUSADO", erro: r.erro }, 422);
      case "opcao_indisponivel":
        registrar({ pedido: idInt, resultado: "OPCAO_INDISPONIVEL", ms: ms() });
        return responder(
          {
            ok: false,
            codigo: "OPCAO_INDISPONIVEL",
            erro: "Essa opção de frete não está disponível para o endereço de entrega do pedido. Cote de novo.",
            opcoes: r.opcoes
          },
          409
        );
      case "valor_mudou":
        registrar({ pedido: idInt, resultado: "VALOR_MUDOU", valor: r.valor, ms: ms() });
        return responder(
          { ok: false, codigo: "VALOR_MUDOU", erro: "O valor desse frete mudou. Mostre o valor novo ao cliente antes de aplicar.", valor: r.valor },
          409
        );
      case "ok": {
        const g = await gravarPlanoFrete(service, r);
        if (g.tipo === "bloqueado") return bloqueado();
        if (g.tipo === "mudou") {
          registrar({ pedido: idInt, resultado: "FRETE_MUDOU", ms: ms() });
          return responder(
            { ok: false, codigo: "FRETE_MUDOU", erro: "O frete do pedido foi alterado por outra operação. Cote e aplique de novo." },
            409
          );
        }
        registrar({ pedido: idInt, resultado: "APLICADO", valor: r.frete.valor, ms: ms() });
        return responder({ ok: true, pedido: idInt, cep: r.plano.cotacao.cep, frete: r.frete });
      }
    }
  } catch (erro) {
    console.error("[parceiro-frete-aplicar]", erro instanceof Error ? erro.message : erro);
    registrar({ pedido: idInt, resultado: "INDISPONIVEL", ms: Date.now() - inicio });
    return responder({ ok: false, codigo: "INDISPONIVEL", erro: "Gravação indisponível no momento." }, 503);
  }
}
