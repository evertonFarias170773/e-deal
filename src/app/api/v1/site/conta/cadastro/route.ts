/**
 * POST /api/v1/site/conta/cadastro — "completar cadastro" logo depois do login (05/12/2026).
 * Só para conta sem cliente ligado, uma vez. Documento novo cria o cliente; documento já
 * cadastrado só fica na conta. Mesma resposta e mesmo tempo nos dois casos.
 * Contrato em docs/api/site-conta.md.
 */
import { criarClientServiceRole, esperarPiso } from "@/features/cadastros/services/cadastro-online.server";
import { tokenDoCabecalho } from "@/features/site/lib/conta-site";
import { lerCliente, lerEntrega } from "@/features/site/lib/orcamento-site";
import { completarCadastro, PISO_CADASTRO_MS } from "@/features/site/services/cadastro-site.server";
import { sessaoDoToken } from "@/features/site/services/conta-site.server";
import {
  erroConta,
  indisponivelConta,
  limiteConta,
  opcoesConta,
  responderConta
} from "@/features/site/services/resposta-conta.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

export function OPTIONS() {
  return opcoesConta();
}

export async function POST(request: Request) {
  const token = tokenDoCabecalho(request.headers.get("authorization"));
  if (!token) return erroConta(401, "SEM_SESSAO", "Sessão ausente.");

  let corpo: Record<string, unknown>;
  try {
    const texto = await request.text();
    if (texto.length > 5000) throw new Error("corpo grande");
    const lido = JSON.parse(texto);
    if (!lido || typeof lido !== "object" || Array.isArray(lido)) throw new Error("corpo");
    corpo = lido as Record<string, unknown>;
  } catch {
    return erroConta(400, "DADOS_INVALIDOS", "Corpo inválido.");
  }
  const cliente = lerCliente(corpo);
  if (!cliente.ok) return erroConta(400, "DADOS_INVALIDOS", cliente.erro);
  const entrega = lerEntrega(corpo.entrega);
  if (!entrega.ok) return erroConta(400, "DADOS_INVALIDOS", entrega.erro);

  const service = criarClientServiceRole();
  if (!service) return indisponivelConta();
  const inicio = Date.now();
  try {
    const sessao = await sessaoDoToken(service, token);
    if (!sessao) return erroConta(401, "SESSAO_INVALIDA", "Sessão expirada ou encerrada. Entre de novo.");

    const r = await completarCadastro(service, sessao, cliente.valor, entrega.valor);
    if (r.tipo === "limite") return limiteConta(r.segundos);
    if (r.tipo === "ja_completo") return erroConta(409, "CADASTRO_JA_COMPLETO", "Esta conta já tem cadastro.");
    // Mesmo tempo para documento novo e já cadastrado.
    await esperarPiso(inicio, PISO_CADASTRO_MS);
    return responderConta({ ok: true, cadastro_completo: true, nome: r.nome });
  } catch (erro) {
    console.error("[site-conta-cadastro]", erro instanceof Error ? erro.message : erro);
    return erroConta(503, "INDISPONIVEL", "Não foi possível concluir o cadastro agora. Tente de novo em instantes.");
  }
}
