/**
 * POST /api/auth/trocar-senha-provisoria — quem entrou com senha provisória cria
 * a própria senha (16/12/2026). Só funciona enquanto app_metadata.senha_provisoria
 * for true; grava a senha nova e tira a marca no mesmo passo, pela service role
 * (o navegador não altera app_metadata).
 *
 * A senha nova não pode ser a provisória: conferido com um login descartável
 * (sessão encerrada em seguida). A senha nunca vai para log.
 */

import { NextResponse, type NextRequest } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { CHAVE_SENHA_PROVISORIA, temSenhaProvisoria, validarSenha } from "@/features/auth/senha-provisoria";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SEM_CACHE = { "Cache-Control": "no-store" };

function recusa(message: string, status: number, code: string) {
  return NextResponse.json({ success: false, code, message }, { status, headers: SEM_CACHE });
}

export async function POST(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anonKey || !serviceKey) {
    console.error("[auth/trocar-senha-provisoria] ENV AUSENTE");
    return recusa("Configuração de ambiente incompleta.", 500, "ENV");
  }

  const authHeader = request.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) return recusa("Sessão não encontrada.", 401, "SEM_SESSAO");

  let corpo: { senha?: unknown };
  try {
    corpo = await request.json();
  } catch {
    return recusa("Corpo da requisição inválido.", 400, "PAYLOAD_INVALIDO");
  }
  const erroSenha = validarSenha(corpo.senha);
  if (erroSenha) return recusa(erroSenha, 400, "SENHA_INVALIDA");
  const senha = corpo.senha as string;

  const clienteUsuario = createSupabaseClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data: authData, error: authError } = await clienteUsuario.auth.getUser();
  if (authError || !authData.user) return recusa("Sessão inválida ou expirada.", 401, "SESSAO_INVALIDA");
  const usuario = authData.user;

  // getUser() lê o usuário no Auth (não só o JWT): a marca é a atual.
  if (!temSenhaProvisoria(usuario.app_metadata)) {
    return recusa("Sua senha não é provisória. Para trocar, use Esqueci minha senha.", 409, "NAO_PROVISORIA");
  }

  // A nova não pode ser a provisória.
  if (usuario.email) {
    const descartavel = createSupabaseClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
    const { data: mesma } = await descartavel.auth.signInWithPassword({ email: usuario.email, password: senha });
    if (mesma.session) {
      await descartavel.auth.signOut({ scope: "local" }).catch(() => undefined);
      return recusa("A senha nova precisa ser diferente da provisória.", 400, "MESMA_SENHA");
    }
  }

  const service = createSupabaseClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const appMetadata: Record<string, unknown> = {
    ...(usuario.app_metadata ?? {}),
    [CHAVE_SENHA_PROVISORIA]: false,
    senha_provisoria_trocada_em: new Date().toISOString()
  };
  const { error: gravarErr } = await service.auth.admin.updateUserById(usuario.id, {
    password: senha,
    app_metadata: appMetadata
  });
  if (gravarErr) {
    console.error("[auth/trocar-senha-provisoria] Auth recusou:", gravarErr.status, gravarErr.code, gravarErr.message);
    const fraca = gravarErr.code === "weak_password";
    return recusa(
      fraca ? `O login do Vibe recusou a senha por ser fraca: ${gravarErr.message}` : "Não foi possível gravar a senha nova.",
      fraca ? 400 : 500,
      fraca ? "SENHA_FRACA" : "GRAVACAO"
    );
  }

  return NextResponse.json({ success: true }, { headers: SEM_CACHE });
}
