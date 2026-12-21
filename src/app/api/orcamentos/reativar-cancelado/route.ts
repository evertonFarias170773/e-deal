/**
 * POST /api/orcamentos/reativar-cancelado — devolve o pedido CANCELADO ao status
 * que tinha antes do cancelamento (04/12/2026; rota nascida em 26/10, caso 23259).
 *
 * A rota só chama a função `reativar_pedido_cancelado` com a sessão de quem
 * clicou (o audit.logs_v2 grava o autor). Toda a regra fica no banco
 * (migration 20261204a_reativar_pedido_cancelado):
 *   - permissão propostas.reativar_cancelado (sem o atalho de is_admin);
 *   - sem dinheiro: cobrança só cancelada, sem recebimento e sem chance de ser paga
 *     no banco (20261221b); o resto em qualquer status. A recusa diz o que achou;
 *   - sem produção, volume nem expedição; não complemento;
 *   - status anterior lido da auditoria; destino só NOVO ou NOVO_ARTE_APROVADA;
 *   - motivo obrigatório, gravado na conversa do pedido com o autor.
 * Não mexe em cobrança, crédito, arte nem itens.
 *
 * Corpo: { id_int: number, motivo: string }.
 */
import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";

type RespostaDaFuncao = {
  ok: boolean;
  code: string;
  message: string;
  status_anterior?: string | null;
  status_novo?: string | null;
  encontrado?: Array<{ item: string; qtd: number }>;
};

const HTTP_POR_CODIGO: Record<string, number> = {
  NEGADO: 403,
  PARAMETRO_INVALIDO: 400,
  NAO_ENCONTRADA: 404
};

function erro(code: string, message: string, status: number) {
  return NextResponse.json({ success: false, code, message }, { status });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const idInt = Number(body?.id_int);
  const motivo = typeof body?.motivo === "string" ? body.motivo.trim() : "";

  if (!Number.isInteger(idInt) || idInt <= 0) return erro("PARAMETRO_INVALIDO", "id_int é obrigatório.", 400);
  if (motivo.length < 5) return erro("PARAMETRO_INVALIDO", "Descreva o motivo (mínimo 5 caracteres).", 400);

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    console.error("[reativar-cancelado] ENV AUSENTE");
    return erro("FALHA", "Erro interno no servidor.", 500);
  }

  const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  if (!token) return erro("NEGADO", "Sessão inválida.", 401);

  const supabase = createSupabaseClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false }
  });

  const { data, error } = await supabase.rpc("reativar_pedido_cancelado", { p_id_int: idInt, p_motivo: motivo });
  if (error) {
    console.error("[reativar-cancelado] falha na função:", error.message);
    return erro("FALHA", "Falha ao reativar o pedido. Nada foi alterado.", 500);
  }

  const r = data as RespostaDaFuncao | null;
  if (!r) return erro("FALHA", "Resposta vazia do banco. Nada foi alterado.", 500);
  if (!r.ok) {
    return NextResponse.json(
      { success: false, code: r.code, message: r.message, encontrado: r.encontrado ?? [], status_anterior: r.status_anterior ?? null },
      { status: HTTP_POR_CODIGO[r.code] ?? 409 }
    );
  }
  return NextResponse.json({ success: true, code: r.code, message: r.message, status_anterior: r.status_anterior, status_novo: r.status_novo });
}
