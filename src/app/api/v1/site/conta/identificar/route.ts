/**
 * POST /api/v1/site/conta/identificar — acha o cliente por e-mail, celular, ID ou CPF/CNPJ
 * e devolve as opções de envio do código, mascaradas (05/12/2026). Pública.
 * Não achou, ou sem opção válida: a mesma resposta genérica. Contrato em docs/api/site-conta.md.
 */
import { criarClientServiceRole, esperarPiso, ipDaRequisicao } from "@/features/cadastros/services/cadastro-online.server";
import { lerIdentificador, MENSAGEM_NAO_ENCONTRADO } from "@/features/site/lib/identificar-site";
import { limiteDaIdentificacao, opcoesDeEnvio } from "@/features/site/services/identificar-site.server";
import {
  erroConta,
  indisponivelConta,
  lerCorpoConta,
  limiteConta,
  opcoesConta,
  responderConta
} from "@/features/site/services/resposta-conta.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Achou ou não, a resposta sai no mesmo tempo mínimo. */
const PISO_MS = 1200;

export function OPTIONS() {
  return opcoesConta();
}

export async function POST(request: Request) {
  const corpo = await lerCorpoConta(request);
  if (!corpo) return erroConta(400, "DADOS_INVALIDOS", "Corpo inválido.");
  const ident = lerIdentificador(corpo);
  if (!ident.ok) return erroConta(400, "DADOS_INVALIDOS", ident.erro);

  const service = criarClientServiceRole();
  if (!service) return indisponivelConta();
  const inicio = Date.now();
  try {
    const espera = await limiteDaIdentificacao(service, ident.valor, ipDaRequisicao(request));
    if (espera !== null) return limiteConta(espera);

    const opcoes = await opcoesDeEnvio(service, ident.valor);
    await esperarPiso(inicio, PISO_MS);
    if (opcoes.length === 0) return erroConta(404, "NAO_ENCONTRADO", MENSAGEM_NAO_ENCONTRADO);
    return responderConta({ ok: true, opcoes });
  } catch (erro) {
    console.error("[site-conta-identificar]", erro instanceof Error ? erro.message : erro);
    return indisponivelConta();
  }
}
