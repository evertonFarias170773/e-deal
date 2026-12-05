/**
 * /api/v1/site/conta/orcamentos (02/12/2026). Contrato em docs/api/site-conta.md.
 *
 *   GET  — "meus orçamentos": propostas dos clientes ligados ao e-mail da sessão
 *          e as que a conta criou pelo site. `grupo` (05/12/2026) filtra por
 *          orcamentos | pedidos | cancelados; cada linha traz a `etapa`.
 *   POST — cria um orçamento (etapa 2): entra no Vibe como proposta nova comum,
 *          pelo Salvar do vendedor, com origem "site".
 */
import { criarClientServiceRole } from "@/features/cadastros/services/cadastro-online.server";
import { tokenDoCabecalho } from "@/features/site/lib/conta-site";
import { lerEntradaOrcamento } from "@/features/site/lib/orcamento-site";
import { lerGrupo } from "@/features/site/lib/painel-site";
import { orcamentosDaConta, sessaoDoToken } from "@/features/site/services/conta-site.server";
import { criarOrcamentoDoSite } from "@/features/site/services/orcamento-site.server";
import {
  erroConta,
  indisponivelConta,
  limiteConta,
  opcoesConta,
  responderConta
} from "@/features/site/services/resposta-conta.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// A criação recota o frete (até 12 s por fonte) e grava pelo Salvar do Vibe.
export const maxDuration = 60;

const TAMANHO_MAXIMO_CORPO = 30_000;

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
  const grupo = lerGrupo(params.get("grupo"));
  if (grupo === "invalido") return erroConta(400, "DADOS_INVALIDOS", "grupo inválido (orcamentos, pedidos, cancelados ou todos).");
  const idCliente = brutoCliente !== null ? Number(brutoCliente) : null;
  const pagina = Math.max(1, brutoPagina !== null ? Number(brutoPagina) : 1);

  const service = criarClientServiceRole();
  if (!service) return indisponivelConta();
  try {
    const sessao = await sessaoDoToken(service, token);
    if (!sessao) return erroConta(401, "SESSAO_INVALIDA", "Sessão expirada ou encerrada. Entre de novo.");

    const r = await orcamentosDaConta(service, sessao, { idCliente, pagina, grupo });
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

export async function POST(request: Request) {
  const token = tokenDoCabecalho(request.headers.get("authorization"));
  if (!token) return erroConta(401, "SEM_SESSAO", "Sessão ausente.");

  let corpo: unknown;
  try {
    const texto = await request.text();
    if (texto.length > TAMANHO_MAXIMO_CORPO) throw new Error("corpo grande");
    corpo = JSON.parse(texto);
  } catch {
    return erroConta(400, "DADOS_INVALIDOS", "Corpo inválido.");
  }
  const entrada = lerEntradaOrcamento(corpo);
  if (!entrada.ok) return erroConta(400, "DADOS_INVALIDOS", entrada.erro);

  const service = criarClientServiceRole();
  if (!service) return indisponivelConta();
  try {
    const sessao = await sessaoDoToken(service, token);
    if (!sessao) return erroConta(401, "SESSAO_INVALIDA", "Sessão expirada ou encerrada. Entre de novo.");

    const r = await criarOrcamentoDoSite(service, sessao, entrada.valor);
    if (r.tipo === "limite") return limiteConta(r.segundos);
    if (r.tipo === "recusado") return erroConta(r.status, r.codigo, r.erro);
    return responderConta(
      {
        ok: true,
        numero: r.numero,
        total: r.total,
        status: r.status,
        link_pagamento: r.link_pagamento,
        anexos: r.anexos
      },
      201
    );
  } catch (erro) {
    console.error("[site-conta-orcamentos:criar]", erro instanceof Error ? erro.message : erro);
    return erroConta(503, "INDISPONIVEL", "Não foi possível criar o orçamento agora. Tente de novo em instantes.");
  }
}
