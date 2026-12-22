import { NextResponse, type NextRequest } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { PapelChamados } from "@/features/chamados/types";

/**
 * Apoio comum das rotas /api/chamados.
 *
 * Entra quem é Super Administrador E está em `chamados_acesso`: quem decide é a
 * função `chamados_meu_acesso()` do banco. Erro ao perguntar = sem acesso.
 *
 * Dados sempre com a sessão do usuário (vale a RLS). A service role só toca o
 * bucket privado dos prints, depois de a sessão provar o acesso.
 */

export function recusa(message: string, status: number, code: string, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ success: false, code, message, ...extra }, { status });
}

export type ContextoChamados = {
  supabase: SupabaseClient;
  userId: string;
  papel: PapelChamados;
  url: string;
  anonKey: string;
  token: string;
};

export async function abrirContexto(
  request: NextRequest
): Promise<{ ok: true; ctx: ContextoChamados } | { ok: false; resposta: NextResponse }> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    console.error("[api/chamados] ENV AUSENTE");
    return { ok: false, resposta: recusa("Configuração de ambiente incompleta.", 500, "ENV") };
  }
  const cabecalho = request.headers.get("authorization") ?? "";
  const token = cabecalho.startsWith("Bearer ") ? cabecalho.slice(7).trim() : "";
  if (!token) return { ok: false, resposta: recusa("Sessão não encontrada.", 401, "SEM_SESSAO") };

  const supabase = createClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return { ok: false, resposta: recusa("Sessão inválida ou expirada.", 401, "SESSAO_INVALIDA") };

  const acesso = await supabase.rpc("chamados_meu_acesso");
  if (acesso.error) console.error("[api/chamados] acesso:", acesso.error.code);
  const papel = acesso.error ? null : acesso.data;
  if (papel !== "USUARIO" && papel !== "GESTOR") {
    return { ok: false, resposta: recusa("Esta aba não está liberada para o seu usuário.", 403, "SEM_ACESSO") };
  }
  return { ok: true, ctx: { supabase, userId: data.user.id, papel, url, anonKey, token } };
}

/** Service role, SÓ para o bucket dos prints. Nunca para ler ou gravar tabela. */
export function clienteDosPrints(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !chave) {
    console.error("[api/chamados] SUPABASE_SERVICE_ROLE_KEY ausente: prints indisponíveis.");
    return null;
  }
  return createClient(url, chave, { auth: { persistSession: false, autoRefreshToken: false } });
}
