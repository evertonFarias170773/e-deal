/**
 * POST /api/v1/site/conta/sair — revoga a sessão do token (02/12/2026). Idempotente.
 * Contrato em docs/api/site-conta.md.
 */
import { criarClientServiceRole } from "@/features/cadastros/services/cadastro-online.server";
import { tokenDoCabecalho } from "@/features/site/lib/conta-site";
import { revogarSessao } from "@/features/site/services/conta-site.server";
import { erroConta, indisponivelConta, opcoesConta, responderConta } from "@/features/site/services/resposta-conta.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function OPTIONS() {
  return opcoesConta();
}

export async function POST(request: Request) {
  const token = tokenDoCabecalho(request.headers.get("authorization"));
  if (!token) return erroConta(401, "SEM_SESSAO", "Sessão ausente.");
  const service = criarClientServiceRole();
  if (!service) return indisponivelConta();
  try {
    await revogarSessao(service, token);
    return responderConta({ ok: true });
  } catch (erro) {
    console.error("[site-conta-sair]", erro instanceof Error ? erro.message : erro);
    return indisponivelConta();
  }
}
