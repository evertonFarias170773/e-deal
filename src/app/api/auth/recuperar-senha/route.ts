import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

/**
 * Pede o e-mail de recuperação de senha SEM PKCE (caso expedicao3, 16/12/2026).
 *
 * Pedido pelo navegador, o cliente do @supabase/ssr usa PKCE: o e-mail sai com
 * token_hash=pkce_... e o link só vale no navegador que guardou o code verifier.
 * Aberto em outro navegador ou no celular, o callback respondia "expirado".
 *
 * Aqui o pedido sai do servidor com flowType "implicit": o token do e-mail é um
 * token_hash comum, que o /auth/callback valida com verifyOtp (type recovery) em
 * qualquer navegador. Validade do link, modelo do e-mail e login normal não mudam.
 */
export async function POST(request: Request) {
  let email = "";
  try {
    const body = (await request.json()) as { email?: unknown };
    email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  } catch {
    email = "";
  }

  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Informe um e-mail válido." }, { status: 400 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return NextResponse.json({ error: "Sistema indisponível no momento. Avise o suporte." }, { status: 503 });
  }

  // Mesmo destino de antes (a origem da tela que pediu). O Supabase só aceita
  // endereços da lista de redirecionamento do projeto.
  const origem = request.headers.get("origin") || new URL(request.url).origin;

  const supabase = createClient(url, anonKey, {
    auth: {
      flowType: "implicit",
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: origem });

  if (error) {
    console.error("[RecuperarSenha] Supabase recusou o pedido:", error.status, error.code, error.message);
    const status = error.status && error.status >= 400 && error.status < 600 ? error.status : 500;
    const mensagem =
      status === 429
        ? "Muitos pedidos seguidos. Aguarde um minuto e tente de novo."
        : error.message || "Não foi possível processar sua solicitação.";
    return NextResponse.json({ error: mensagem }, { status });
  }

  return NextResponse.json({ ok: true });
}
