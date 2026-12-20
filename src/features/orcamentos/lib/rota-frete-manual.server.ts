import { NextResponse, type NextRequest } from "next/server";
import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Apoio das rotas /api/fretes-manuais/anexo (20/12/2026).
 *
 * A sessão do usuário (anon key + Bearer) prova quem pede e lê `fretes_manuais`
 * pelo RLS. A service role só assina links do bucket privado do anexo, e só
 * depois de a sessão ser válida.
 */

export function recusa(message: string, status: number, code: string) {
  return NextResponse.json({ success: false, code, message }, { status });
}

export async function abrirSessao(
  request: NextRequest
): Promise<{ ok: true; supabase: SupabaseClient; userId: string } | { ok: false; resposta: NextResponse }> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return { ok: false, resposta: recusa("Configuração de ambiente incompleta.", 500, "ENV") };

  const authHeader = request.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) return { ok: false, resposta: recusa("Sessão não encontrada.", 401, "SEM_SESSAO") };

  const supabase = createSupabaseClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return { ok: false, resposta: recusa("Sessão inválida ou expirada.", 401, "SESSAO_INVALIDA") };
  return { ok: true, supabase, userId: data.user.id };
}

/** Service role, SÓ para o bucket do anexo. */
export function clienteDoBucket(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    console.error("[api/fretes-manuais] SUPABASE_SERVICE_ROLE_KEY ausente: anexo indisponível.");
    return null;
  }
  return createSupabaseClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
}
