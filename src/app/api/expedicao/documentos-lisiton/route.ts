import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient as createServerSupabaseClient } from "@/lib/supabase/server";
import { verificarPermissaoServerSide } from "@/lib/auth/verificar-permissao";
import { criarClientServiceRole } from "@/features/cadastros/services/cadastro-online.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_IDS = 200;
const CABECALHOS = { "Cache-Control": "no-store" } as const;

const falha = (status: number, message: string) => NextResponse.json({ success: false, message }, { status, headers: CABECALHOS });

/**
 * LINKS DE DOCUMENTOS DOS PEDIDOS DA LISITON (30/11/2026) — só leitura.
 *
 *   POST /api/expedicao/documentos-lisiton   { ids: number[] }  (até 200)
 *   -> { success: true, links: { "26012": "https://..." } }
 *
 * `integracao_lisiton_pedidos` é fechada (só service_role lê): quem confere a
 * sessão e a permissão `expedicao.view` é esta rota, como a prévia da
 * etiqueta. Devolve só os links dos pedidos da lista; pedido sem link não volta.
 */
export async function POST(request: Request) {
  const corpo = (await request.json().catch(() => null)) as { ids?: unknown } | null;
  const ids = Array.isArray(corpo?.ids) ? Array.from(new Set(corpo.ids.map(Number))) : [];
  if (ids.length === 0 || ids.length > MAX_IDS || ids.some((id) => !Number.isInteger(id) || id <= 0)) {
    return falha(400, "Lista de pedidos inválida.");
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
  if (!url || !anonKey) return falha(500, "Supabase não configurado no servidor.");

  const authHeader = request.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const supabase = token
    ? createSupabaseClient(url, anonKey, {
        global: { headers: { Authorization: `Bearer ${token}` } },
        auth: { persistSession: false, autoRefreshToken: false }
      })
    : await createServerSupabaseClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) return falha(401, "Sessão não encontrada ou expirada. Faça login novamente.");
  if (!(await verificarPermissaoServerSide(supabase, authData.user.id, "expedicao.view"))) {
    return falha(403, "Sem permissão para ver a Expedição (expedicao.view).");
  }

  const banco = criarClientServiceRole();
  if (!banco) return falha(500, "Servidor sem acesso ao banco configurado.");
  const { data, error } = await banco
    .from("integracao_lisiton_pedidos")
    .select("id_int, url_documentos")
    .in("id_int", ids)
    .not("url_documentos", "is", null);
  if (error) {
    console.warn("[expedicao] Falha ao ler os links de documentos da Lisiton:", error.message);
    return falha(500, "Não foi possível ler os links.");
  }
  const links: Record<string, string> = {};
  for (const l of (data ?? []) as Array<{ id_int: number | null; url_documentos: string | null }>) {
    if (l.id_int && l.url_documentos?.startsWith("https://")) links[String(l.id_int)] = l.url_documentos;
  }
  return NextResponse.json({ success: true, links }, { headers: CABECALHOS });
}
