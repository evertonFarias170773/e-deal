/**
 * POST /api/v1/site/conta/codigo — pede o código de acesso por e-mail (02/12/2026).
 * Pública. Contrato em docs/api/site-conta.md.
 */
import { criarClientServiceRole, ipDaRequisicao } from "@/features/cadastros/services/cadastro-online.server";
import { normalizarEmail, CODIGO_VALIDADE_SEGUNDOS } from "@/features/site/lib/conta-site";
import { ipDentroDoLimiteDoCodigo, LIMITE_CODIGO_IP, pedirCodigo } from "@/features/site/services/conta-site.server";
import { envioDeEmailConfigurado } from "@/features/site/services/email-envio.server";
import { lerIdentificador, mascararEmail, MENSAGEM_NAO_ENCONTRADO } from "@/features/site/lib/identificar-site";
import { emailDaOpcao, refDoEmail } from "@/features/site/services/identificar-site.server";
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

    // Dois jeitos (05/12/2026): { email } como antes, ou { tipo, valor, opcao } depois de
    // /conta/identificar — a opção é refeita aqui e o e-mail completo não vem do site.
    let email: string | null;
    if (corpo.opcao !== undefined) {
      const ident = lerIdentificador(corpo);
      if (!ident.ok) return erroConta(400, "DADOS_INVALIDOS", ident.erro);
      if (typeof corpo.opcao !== "string" || !/^[0-9a-f]{16}$/.test(corpo.opcao)) {
        return erroConta(400, "DADOS_INVALIDOS", "Opção inválida.");
      }
      if (!envioDeEmailConfigurado()) return erroConta(503, "ENVIO_NAO_CONFIGURADO", "Envio de e-mail ainda não configurado");
      email = await emailDaOpcao(service, ident.valor, corpo.opcao);
      if (!email) return erroConta(404, "NAO_ENCONTRADO", MENSAGEM_NAO_ENCONTRADO);
    } else {
      email = normalizarEmail(corpo.email);
      if (!email) return erroConta(400, "EMAIL_INVALIDO", "Informe um e-mail válido.");
      if (!envioDeEmailConfigurado()) return erroConta(503, "ENVIO_NAO_CONFIGURADO", "Envio de e-mail ainda não configurado");
    }

    const r = await pedirCodigo(service, email);
    if (r.tipo === "limite") return limiteConta(r.segundos);
    if (r.tipo === "falha_envio") return erroConta(502, "ENVIO_FALHOU", "Não foi possível enviar o e-mail. Tente de novo.");
    return responderConta({
      ok: true,
      validade_segundos: CODIGO_VALIDADE_SEGUNDOS,
      destino: mascararEmail(email),
      // Vai no "confirmar" no lugar do e-mail (vale 15 minutos).
      ref: refDoEmail(email)
    });
  } catch (erro) {
    console.error("[site-conta-codigo]", erro instanceof Error ? erro.message : erro);
    return indisponivelConta();
  }
}
