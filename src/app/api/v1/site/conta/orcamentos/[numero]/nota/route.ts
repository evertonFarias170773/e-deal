/**
 * GET /api/v1/site/conta/orcamentos/<numero>/nota?ref=<ref>&arquivo=pdf|xml
 * (05/12/2026). Contrato em docs/api/site-conta.md (seção 8).
 *
 * Baixa o PDF ou o XML de uma nota autorizada DESTE pedido. O arquivo sai do
 * bucket privado `nfe-documentos` pela chave de serviço e passa por aqui: nenhum
 * link do Storage nem credencial chega ao site, e nada de fora é chamado.
 * Pedido de outro cliente: 403. Só leitura.
 */
import { criarClientServiceRole } from "@/features/cadastros/services/cadastro-online.server";
import { tokenDoCabecalho } from "@/features/site/lib/conta-site";
import { REF_NOTA_VALIDA } from "@/features/site/lib/painel-site";
import { sessaoDoToken } from "@/features/site/services/conta-site.server";
import { arquivoDaNota } from "@/features/site/services/painel-site.server";
import { CABECALHOS_CONTA, erroConta, indisponivelConta, opcoesConta } from "@/features/site/services/resposta-conta.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function OPTIONS() {
  return opcoesConta();
}

export async function GET(request: Request, contexto: { params: Promise<{ numero: string }> }) {
  const token = tokenDoCabecalho(request.headers.get("authorization"));
  if (!token) return erroConta(401, "SEM_SESSAO", "Sessão ausente.");
  const bruto = (await contexto.params).numero;
  const busca = new URL(request.url).searchParams;
  const ref = String(busca.get("ref") ?? "").trim().toUpperCase();
  const arquivo = String(busca.get("arquivo") ?? "").trim().toLowerCase();
  if (!/^\d{1,9}$/.test(bruto)) return erroConta(400, "DADOS_INVALIDOS", "Número do pedido inválido.");
  if (!REF_NOTA_VALIDA.test(ref)) return erroConta(400, "DADOS_INVALIDOS", "Referência da nota inválida.");
  if (arquivo !== "pdf" && arquivo !== "xml") return erroConta(400, "DADOS_INVALIDOS", "arquivo deve ser pdf ou xml.");

  const service = criarClientServiceRole();
  if (!service) return indisponivelConta();
  try {
    const sessao = await sessaoDoToken(service, token);
    if (!sessao) return erroConta(401, "SESSAO_INVALIDA", "Sessão expirada ou encerrada. Entre de novo.");
    const r = await arquivoDaNota(service, sessao, Number(bruto), ref, arquivo);
    if (r.tipo === "fora_do_escopo") return erroConta(403, "PEDIDO_NAO_LIGADO", "Este pedido não está ligado ao seu acesso.");
    if (r.tipo === "nao_encontrado") return erroConta(404, "NOTA_NAO_ENCONTRADA", r.mensagem);
    return new Response(r.conteudo, {
      status: 200,
      headers: {
        ...CABECALHOS_CONTA,
        "Access-Control-Expose-Headers": "Content-Disposition, Retry-After",
        "Content-Type": r.contentType,
        "Content-Disposition": `attachment; filename="${r.nome}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer"
      }
    });
  } catch (erro) {
    console.error("[site-conta-nota]", erro instanceof Error ? erro.message : erro);
    return indisponivelConta();
  }
}
