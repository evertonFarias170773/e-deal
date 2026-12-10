import { NextResponse, type NextRequest } from "next/server";
import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Apoio das rotas /api/contas-a-pagar (P4, 10/12/2026).
 *
 * Dados sempre com a SESSÃO do usuário (anon key + Bearer): RLS e cp__tem_permissao valem como
 * numa chamada direta. A service role (`clienteServicoAnexos`) só toca o bucket privado
 * contas-pagar-anexos, e só depois de a sessão provar a permissão.
 */

export function recusa(message: string, status: number, code: string) {
  return NextResponse.json({ success: false, code, message }, { status });
}

export async function abrirSessao(
  request: NextRequest
): Promise<{ ok: true; supabase: SupabaseClient } | { ok: false; resposta: NextResponse }> {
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
  return { ok: true, supabase };
}

/** Mesma regra da tela e das RPCs (cp__tem_permissao, com a sessão do usuário). Falha = sem permissão. */
export async function temPermissao(supabase: SupabaseClient, chave: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("cp__tem_permissao", { p_chave: chave });
  if (error) {
    console.error("[api/contas-a-pagar] cp__tem_permissao:", error.code, error.message);
    return false;
  }
  return data === true;
}

/** Service role, SÓ para o bucket de anexos. Nunca para ler ou gravar tabelas. */
export function clienteServicoAnexos(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    console.error("[api/contas-a-pagar] SUPABASE_SERVICE_ROLE_KEY ausente: anexos indisponíveis.");
    return null;
  }
  return createSupabaseClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
}
