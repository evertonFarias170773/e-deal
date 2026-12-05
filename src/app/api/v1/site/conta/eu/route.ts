/**
 * GET /api/v1/site/conta/eu — "meus dados" da sessão (05/12/2026): e-mail, nome para a
 * saudação, se o cadastro está completo e os clientes ligados. Contrato em docs/api/site-conta.md.
 */
import { criarClientServiceRole } from "@/features/cadastros/services/cadastro-online.server";
import { tokenDoCabecalho } from "@/features/site/lib/conta-site";
import { meusDados } from "@/features/site/services/cadastro-site.server";
import { sessaoDoToken } from "@/features/site/services/conta-site.server";
import { erroConta, indisponivelConta, opcoesConta, responderConta } from "@/features/site/services/resposta-conta.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function OPTIONS() {
  return opcoesConta();
}

export async function GET(request: Request) {
  const token = tokenDoCabecalho(request.headers.get("authorization"));
  if (!token) return erroConta(401, "SEM_SESSAO", "Sessão ausente.");
  const service = criarClientServiceRole();
  if (!service) return indisponivelConta();
  try {
    const sessao = await sessaoDoToken(service, token);
    if (!sessao) return erroConta(401, "SESSAO_INVALIDA", "Sessão expirada ou encerrada. Entre de novo.");
    return responderConta({ ok: true, ...(await meusDados(service, sessao)) });
  } catch (erro) {
    console.error("[site-conta-eu]", erro instanceof Error ? erro.message : erro);
    return indisponivelConta();
  }
}
