/**
 * POST /api/admin/usuarios/senha-provisoria — o Super Administrador define uma
 * senha provisória para outro usuário e a entrega pronta, sem e-mail
 * (pedido do Everton, 16/12/2026; caso expedicao3).
 *
 * AS REGRAS
 *   - Só Super Administrador, conferido AQUI, com a service role: perfil ativo
 *     com `*`; sem perfil ativo, `usuarios.is_super_adm`. É o critério da tela
 *     (`usuarios.service.ts`) e da função `usuario_eh_super_administrador()` do
 *     banco. Administrador (`admin.usuarios.*`, `is_admin`) NÃO passa.
 *   - Não vale para a própria conta (a própria senha se troca pela troca normal).
 *   - Senha digitada (`senha`) ou gerada aqui (`gerar: true`), com o tamanho da
 *     troca normal (lib senha-provisoria).
 *   - Grava a senha só no Auth e marca app_metadata.senha_provisoria = true (só a
 *     service role altera app_metadata): no próximo login o Vibe exige a troca.
 *
 * AUDITORIA
 *   Uma linha em public.usuarios_senha_provisoria_historico (quem, para quem,
 *   quando, se foi gerada) ANTES de gravar a senha; se o Auth recusar, a linha é
 *   apagada. A senha nunca vai para o histórico, para log nem para console. Ela
 *   volta na resposta só quando foi gerada aqui, uma vez, para o Super Admin copiar.
 */

import { randomInt } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { CHAVE_SENHA_PROVISORIA, gerarSenhaProvisoria, validarSenha } from "@/features/auth/senha-provisoria";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SEM_CACHE = { "Cache-Control": "no-store" };

type UsuarioRow = {
  user_id: string;
  email: string | null;
  nome_usuario: string | null;
  id_perfil: number | null;
  is_super_adm: boolean | null;
};

type PerfilRow = { id: number; ativo: boolean | null; permissoes: unknown };

function recusa(message: string, status: number, code: string) {
  return NextResponse.json({ success: false, code, message }, { status, headers: SEM_CACHE });
}

/** Mesmo critério da tela e de usuario_eh_super_administrador(). */
function ehSuperAdmin(usuario: UsuarioRow, perfil: PerfilRow | null | undefined): boolean {
  if (perfil && perfil.ativo) {
    return Array.isArray(perfil.permissoes) && (perfil.permissoes as unknown[]).map(String).includes("*");
  }
  return usuario.is_super_adm === true;
}

export async function POST(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anonKey || !serviceKey) {
    console.error("[admin/usuarios/senha-provisoria] ENV AUSENTE");
    return recusa("Configuração de ambiente incompleta.", 500, "ENV");
  }

  const authHeader = request.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) return recusa("Sessão não encontrada.", 401, "SEM_SESSAO");

  let corpo: { userId?: unknown; senha?: unknown; gerar?: unknown };
  try {
    corpo = await request.json();
  } catch {
    return recusa("Corpo da requisição inválido.", 400, "PAYLOAD_INVALIDO");
  }
  const alvoId = String(corpo.userId ?? "").trim();
  if (!UUID_RE.test(alvoId)) return recusa("Usuário inválido.", 400, "PAYLOAD_INVALIDO");
  const gerar = corpo.gerar === true;

  // Quem pede: valida o token.
  const clienteUsuario = createSupabaseClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data: authData, error: authError } = await clienteUsuario.auth.getUser();
  if (authError || !authData.user) return recusa("Sessão inválida ou expirada.", 401, "SESSAO_INVALIDA");
  const autorId = authData.user.id;

  const service = createSupabaseClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  const { data: autorData, error: autorErr } = await service
    .from("usuarios")
    .select("user_id, email, nome_usuario, id_perfil, is_super_adm")
    .eq("user_id", autorId)
    .maybeSingle();
  if (autorErr) {
    console.error("[admin/usuarios/senha-provisoria] leitura do autor:", autorErr.message);
    return recusa("Não foi possível conferir a sua permissão.", 500, "LEITURA");
  }
  const autor = autorData as UsuarioRow | null;
  if (!autor) return recusa("Seu usuário não foi encontrado.", 403, "SEM_PERMISSAO");

  let perfilAutor: PerfilRow | null = null;
  if (autor.id_perfil != null) {
    const { data: perfilData, error: perfilErr } = await service
      .from("perfis")
      .select("id, ativo, permissoes")
      .eq("id", autor.id_perfil)
      .maybeSingle();
    if (perfilErr) {
      console.error("[admin/usuarios/senha-provisoria] leitura do perfil:", perfilErr.message);
      return recusa("Não foi possível conferir a sua permissão.", 500, "LEITURA");
    }
    perfilAutor = perfilData as PerfilRow | null;
  }

  // 1. Só Super Administrador. Antes de olhar o alvo ou a senha.
  if (!ehSuperAdmin(autor, perfilAutor)) {
    return recusa("Só o Super Administrador define senha provisória.", 403, "SO_SUPER_ADMIN");
  }

  // 2. Não vale para a própria conta.
  if (autorId === alvoId) {
    return recusa("Para a sua própria senha, use a troca normal.", 403, "PROPRIA_CONTA");
  }

  // 3. A senha: digitada ou gerada aqui.
  const senha = gerar ? gerarSenhaProvisoria((max) => randomInt(max)) : corpo.senha;
  const erroSenha = validarSenha(senha);
  if (erroSenha) return recusa(erroSenha, 400, "SENHA_INVALIDA");

  // 4. O alvo existe no Vibe e no Auth.
  const { data: alvoData, error: alvoErr } = await service
    .from("usuarios")
    .select("user_id, email, nome_usuario, id_perfil, is_super_adm")
    .eq("user_id", alvoId)
    .maybeSingle();
  if (alvoErr) {
    console.error("[admin/usuarios/senha-provisoria] leitura do alvo:", alvoErr.message);
    return recusa("Não foi possível ler o usuário.", 500, "LEITURA");
  }
  const alvo = alvoData as UsuarioRow | null;
  if (!alvo) return recusa("Usuário não encontrado.", 404, "ALVO_NAO_ENCONTRADO");

  const { data: alvoAuth, error: alvoAuthErr } = await service.auth.admin.getUserById(alvoId);
  if (alvoAuthErr || !alvoAuth.user) {
    console.error("[admin/usuarios/senha-provisoria] alvo no Auth:", alvoAuthErr?.message ?? "sem usuario");
    return recusa("Usuário não encontrado no login do Vibe.", 404, "ALVO_SEM_AUTH");
  }

  // 5. Auditoria primeiro: sem o registro de quem fez, a senha não muda.
  const { data: historico, error: historicoErr } = await service
    .from("usuarios_senha_provisoria_historico")
    .insert({
      autor_uid: autorId,
      autor_email: authData.user.email ?? autor.email ?? null,
      autor_nome: autor.nome_usuario ?? null,
      alvo_uid: alvoId,
      alvo_email: alvoAuth.user.email ?? alvo.email ?? null,
      gerada: gerar
    })
    .select("id, definida_em")
    .single();
  if (historicoErr || !historico) {
    console.error("[admin/usuarios/senha-provisoria] historico:", historicoErr?.message ?? "sem linha");
    return recusa("Não foi possível registrar a auditoria; a senha não foi alterada.", 500, "HISTORICO");
  }

  // 6. A senha e a marca de provisória, no Auth.
  const appMetadata = {
    ...(alvoAuth.user.app_metadata ?? {}),
    [CHAVE_SENHA_PROVISORIA]: true,
    senha_provisoria_em: historico.definida_em,
    senha_provisoria_por: autorId
  };
  const { error: gravarErr } = await service.auth.admin.updateUserById(alvoId, {
    password: senha as string,
    app_metadata: appMetadata
  });
  if (gravarErr) {
    // Só o código e a mensagem do Auth: nunca a senha.
    console.error("[admin/usuarios/senha-provisoria] Auth recusou:", gravarErr.status, gravarErr.code, gravarErr.message);
    const { error: desfazerErr } = await service
      .from("usuarios_senha_provisoria_historico")
      .delete()
      .eq("id", historico.id);
    if (desfazerErr) {
      console.error("[admin/usuarios/senha-provisoria] historico sem senha gravada nao desfeito:", desfazerErr.message, historico.id);
    }
    const fraca = gravarErr.code === "weak_password";
    return recusa(
      fraca ? `O login do Vibe recusou a senha por ser fraca: ${gravarErr.message}` : "Não foi possível gravar a senha.",
      fraca ? 400 : 500,
      fraca ? "SENHA_FRACA" : "GRAVACAO"
    );
  }

  return NextResponse.json(
    {
      success: true,
      historicoId: historico.id,
      definidaEm: historico.definida_em,
      email: alvoAuth.user.email ?? alvo.email ?? null,
      // Só a gerada volta: a digitada o Super Admin já tem na tela.
      senha: gerar ? senha : undefined
    },
    { headers: SEM_CACHE }
  );
}
