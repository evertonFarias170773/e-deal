/**
 * GET /api/v1/site/conta/orcamentos/<numero> (05/12/2026). Contrato em
 * docs/api/site-conta.md (seção 8). Detalhe de uma proposta da conta: itens,
 * frete, rastreio, pagamentos e saldo, etapa, notas e link da arte. Só leitura.
 * Proposta de outro cliente (ou inexistente): 403, sem dizer qual dos dois.
 */
import { criarClientServiceRole } from "@/features/cadastros/services/cadastro-online.server";
import { tokenDoCabecalho } from "@/features/site/lib/conta-site";
import { sessaoDoToken } from "@/features/site/services/conta-site.server";
import { detalheDaProposta } from "@/features/site/services/painel-site.server";
import { erroConta, indisponivelConta, opcoesConta, responderConta } from "@/features/site/services/resposta-conta.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function OPTIONS() {
  return opcoesConta();
}

export async function GET(request: Request, contexto: { params: Promise<{ numero: string }> }) {
  const token = tokenDoCabecalho(request.headers.get("authorization"));
  if (!token) return erroConta(401, "SEM_SESSAO", "Sessão ausente.");
  const bruto = (await contexto.params).numero;
  if (!/^\d{1,9}$/.test(bruto)) return erroConta(400, "DADOS_INVALIDOS", "Número do pedido inválido.");

  const service = criarClientServiceRole();
  if (!service) return indisponivelConta();
  try {
    const sessao = await sessaoDoToken(service, token);
    if (!sessao) return erroConta(401, "SESSAO_INVALIDA", "Sessão expirada ou encerrada. Entre de novo.");
    const r = await detalheDaProposta(service, sessao, Number(bruto));
    if (r.tipo === "fora_do_escopo") return erroConta(403, "PEDIDO_NAO_LIGADO", "Este pedido não está ligado ao seu acesso.");
    return responderConta({ ok: true, pedido: r.detalhe });
  } catch (erro) {
    console.error("[site-conta-detalhe]", erro instanceof Error ? erro.message : erro);
    return indisponivelConta();
  }
}
