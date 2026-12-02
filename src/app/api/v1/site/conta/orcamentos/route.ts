/**
 * GET /api/v1/site/conta/orcamentos — "meus orçamentos" do cliente logado no site (02/12/2026).
 * Só propostas dos clientes ligados ao e-mail da sessão. Contrato em docs/api/site-conta.md.
 */
import { criarClientServiceRole } from "@/features/cadastros/services/cadastro-online.server";
import { tokenDoCabecalho } from "@/features/site/lib/conta-site";
import { orcamentosDaConta, sessaoDoToken } from "@/features/site/services/conta-site.server";
import { erroConta, indisponivelConta, opcoesConta, responderConta } from "@/features/site/services/resposta-conta.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function OPTIONS() {
  return opcoesConta();
}

export async function GET(request: Request) {
  const token = tokenDoCabecalho(request.headers.get("authorization"));
  if (!token) return erroConta(401, "SEM_SESSAO", "Sessão ausente.");

  const params = new URL(request.url).searchParams;
  const brutoCliente = params.get("id_cliente");
  const brutoPagina = params.get("pagina");
  if (brutoCliente !== null && !/^\d{1,9}$/.test(brutoCliente)) return erroConta(400, "DADOS_INVALIDOS", "id_cliente inválido.");
  if (brutoPagina !== null && !/^\d{1,4}$/.test(brutoPagina)) return erroConta(400, "DADOS_INVALIDOS", "pagina inválida.");
  const idCliente = brutoCliente !== null ? Number(brutoCliente) : null;
  const pagina = Math.max(1, brutoPagina !== null ? Number(brutoPagina) : 1);

  const service = criarClientServiceRole();
  if (!service) return indisponivelConta();
  try {
    const sessao = await sessaoDoToken(service, token);
    if (!sessao) return erroConta(401, "SESSAO_INVALIDA", "Sessão expirada ou encerrada. Entre de novo.");

    const r = await orcamentosDaConta(service, sessao.email, { idCliente, pagina });
    if (r.tipo === "cliente_nao_ligado") {
      return erroConta(403, "CLIENTE_NAO_LIGADO", "Este cliente não está ligado ao seu e-mail.");
    }
    return responderConta({
      ok: true,
      email: sessao.email,
      clientes: r.clientes,
      orcamentos: r.orcamentos,
      pagina: r.pagina,
      tem_mais: r.tem_mais
    });
  } catch (erro) {
    console.error("[site-conta-orcamentos]", erro instanceof Error ? erro.message : erro);
    return indisponivelConta();
  }
}
