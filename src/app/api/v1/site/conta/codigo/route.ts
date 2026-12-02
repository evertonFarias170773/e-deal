/**
 * POST /api/v1/site/conta/codigo — pede o código de acesso por e-mail (02/12/2026).
 * Pública. Contrato em docs/api/site-conta.md.
 */
import { criarClientServiceRole, ipDaRequisicao } from "@/features/cadastros/services/cadastro-online.server";
import { normalizarEmail, CODIGO_VALIDADE_SEGUNDOS } from "@/features/site/lib/conta-site";
import { ipDentroDoLimiteDoCodigo, LIMITE_CODIGO_IP, pedirCodigo } from "@/features/site/services/conta-site.server";
import { envioDeEmailConfigurado } from "@/features/site/services/email-envio.server";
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
export const maxDuration = 20;

export function OPTIONS() {
  return opcoesConta();
}

export async function POST(request: Request) {
  const service = criarClientServiceRole();
  if (!service) return indisponivelConta();
  try {
    if (!(await ipDentroDoLimiteDoCodigo(service, ipDaRequisicao(request)))) return limiteConta(LIMITE_CODIGO_IP.segundos);

    const corpo = await lerCorpoConta(request);
    if (!corpo) return erroConta(400, "DADOS_INVALIDOS", "Corpo inválido.");
    const email = normalizarEmail(corpo.email);
    if (!email) return erroConta(400, "EMAIL_INVALIDO", "Informe um e-mail válido.");

    if (!envioDeEmailConfigurado()) {
      return erroConta(503, "ENVIO_NAO_CONFIGURADO", "Envio de e-mail ainda não configurado");
    }

    const r = await pedirCodigo(service, email);
    if (r.tipo === "limite") return limiteConta(r.segundos);
    if (r.tipo === "falha_envio") return erroConta(502, "ENVIO_FALHOU", "Não foi possível enviar o e-mail. Tente de novo.");
    return responderConta({ ok: true, validade_segundos: CODIGO_VALIDADE_SEGUNDOS });
  } catch (erro) {
    console.error("[site-conta-codigo]", erro instanceof Error ? erro.message : erro);
    return indisponivelConta();
  }
}
