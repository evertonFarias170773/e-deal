/**
 * POST /api/v1/site/conta/confirmar — troca e-mail + código por uma sessão de 30 dias (02/12/2026).
 * Pública. Contrato em docs/api/site-conta.md.
 */
import { criarClientServiceRole, ipDaRequisicao } from "@/features/cadastros/services/cadastro-online.server";
import { normalizarCodigo, normalizarEmail } from "@/features/site/lib/conta-site";
import { meusDados } from "@/features/site/services/cadastro-site.server";
import { emailDaRef } from "@/features/site/services/identificar-site.server";
import {
  confirmarCodigo,
  ipDentroDoLimiteDoConfirmar,
  LIMITE_CONFIRMAR_IP,
  sessaoDoToken
} from "@/features/site/services/conta-site.server";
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

export function OPTIONS() {
  return opcoesConta();
}

export async function POST(request: Request) {
  const service = criarClientServiceRole();
  if (!service) return indisponivelConta();
  try {
    if (!(await ipDentroDoLimiteDoConfirmar(service, ipDaRequisicao(request)))) {
      return limiteConta(LIMITE_CONFIRMAR_IP.segundos);
    }

    const corpo = await lerCorpoConta(request);
    if (!corpo) return erroConta(400, "DADOS_INVALIDOS", "Corpo inválido.");
    // { email, codigo } como antes, ou { ref, codigo } com a referência do "pedir código" (05/12/2026).
    let email: string | null;
    if (corpo.ref !== undefined) {
      email = emailDaRef(corpo.ref);
      if (!email) return erroConta(401, "CODIGO_EXPIRADO", "Código expirado ou inexistente. Peça um novo código.");
    } else {
      email = normalizarEmail(corpo.email);
      if (!email) return erroConta(400, "EMAIL_INVALIDO", "Informe um e-mail válido.");
    }
    const codigo = normalizarCodigo(corpo.codigo);
    if (!codigo) return erroConta(400, "DADOS_INVALIDOS", "O código tem 6 dígitos.");

    const r = await confirmarCodigo(service, email, codigo);
    if (r.tipo === "invalido") {
      return erroConta(401, "CODIGO_INVALIDO", "Código incorreto.", { tentativas_restantes: r.restantes });
    }
    if (r.tipo === "bloqueado") {
      return erroConta(403, "CODIGO_BLOQUEADO", "Código bloqueado depois de 5 tentativas. Peça um novo código.");
    }
    if (r.tipo === "expirado") return erroConta(401, "CODIGO_EXPIRADO", "Código expirado ou inexistente. Peça um novo código.");
    // Nome para a saudação e situação do cadastro (05/12/2026), os mesmos de GET /conta/eu.
    const sessao = await sessaoDoToken(service, r.token);
    const dados = sessao ? await meusDados(service, sessao) : null;
    return responderConta({
      ok: true,
      token: r.token,
      expira_em: r.expira_em,
      clientes: r.clientes,
      nome: dados?.nome ?? null,
      cadastro_completo: dados?.cadastro_completo ?? r.clientes.length > 0
    });
  } catch (erro) {
    console.error("[site-conta-confirmar]", erro instanceof Error ? erro.message : erro);
    return indisponivelConta();
  }
}
