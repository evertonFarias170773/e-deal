/**
 * GET /api/v1/site/conta/resumo (05/12/2026). Contrato em docs/api/site-conta.md (seção 8).
 * Contagens e listas curtas: a pagar, em produção, enviados (com rastreio) e
 * entregues recentes. Só leitura; mesma sessão e mesmo escopo de "meus orçamentos".
 */
import { criarClientServiceRole } from "@/features/cadastros/services/cadastro-online.server";
import { tokenDoCabecalho } from "@/features/site/lib/conta-site";
import { sessaoDoToken } from "@/features/site/services/conta-site.server";
import { resumoDaConta } from "@/features/site/services/painel-site.server";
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
    const resumo = await resumoDaConta(service, sessao);
    return responderConta({ ok: true, ...resumo });
  } catch (erro) {
    console.error("[site-conta-resumo]", erro instanceof Error ? erro.message : erro);
    return indisponivelConta();
  }
}
