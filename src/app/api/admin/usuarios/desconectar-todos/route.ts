/**
 * POST /api/admin/usuarios/desconectar-todos — o Super Administrador encerra as
 * sessões de todos os usuários e obriga todos a entrar de novo
 * (pedido do Everton, 17/12/2026).
 *
 * AS REGRAS
 *   - Só Super Administrador, conferido AQUI, com a service role: perfil ativo
 *     com `*`; sem perfil ativo, `usuarios.is_super_adm`. Mesmo critério da tela,
 *     da senha provisória e de `usuario_eh_super_administrador()`.
 *   - Corpo `{ confirmar: true }`: sem a confirmação explícita, nada acontece.
 *   - Quem clicou continua logado: a sessão do token que fez o pedido (claim
 *     `session_id`) é preservada. As outras sessões dele (outros aparelhos) saem.
 *
 * O QUE ACONTECE
 *   A função public.desconectar_todos_usuarios (só service_role) faz, numa
 *   transação: apaga as sessões do Auth (refresh tokens caem junto), grava a
 *   hora de corte em public.sessoes_corte_atual e a auditoria em
 *   public.usuarios_desconexao_historico (quem, quando, quantas sessões).
 *   As abas abertas recebem o corte pelo Realtime (e conferem de novo ao voltar
 *   a ficar visíveis) e saem para o login: ver features/auth/corte-sessoes.
 *
 * QUEM NÃO É AFETADO
 *   Agentes de impressão, n8n, portal e rotas de parceiros usam chave (anon ou
 *   service role), não sessão de usuário: não há o que apagar para eles.
 */

import { NextResponse, type NextRequest } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { lerClaimsDoToken } from "@/features/auth/corte-sessoes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SEM_CACHE = { "Cache-Control": "no-store" };

type UsuarioRow = {
  user_id: string;
  email: string | null;
  nome_usuario: string | null;
  id_perfil: number | null;
  is_super_adm: boolean | null;
};

type PerfilRow = { id: number; ativo: boolean | null; permissoes: unknown };

type ResultadoFuncao = {
  historico_id: number;
  corte_em: string;
  sessoes_encerradas: number;
  usuarios_afetados: number;
};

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
    console.error("[admin/usuarios/desconectar-todos] ENV AUSENTE");
    return recusa("Configuração de ambiente incompleta.", 500, "ENV");
  }

  const authHeader = request.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) return recusa("Sessão não encontrada.", 401, "SEM_SESSAO");

  let corpo: { confirmar?: unknown };
  try {
    corpo = await request.json();
  } catch {
    return recusa("Corpo da requisição inválido.", 400, "PAYLOAD_INVALIDO");
  }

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
    console.error("[admin/usuarios/desconectar-todos] leitura do autor:", autorErr.message);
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
      console.error("[admin/usuarios/desconectar-todos] leitura do perfil:", perfilErr.message);
      return recusa("Não foi possível conferir a sua permissão.", 500, "LEITURA");
    }
    perfilAutor = perfilData as PerfilRow | null;
  }

  // 1. Só Super Administrador, antes de qualquer outra coisa.
  if (!ehSuperAdmin(autor, perfilAutor)) {
    return recusa("Só o Super Administrador desconecta todos os usuários.", 403, "SO_SUPER_ADMIN");
  }

  // 2. Confirmação explícita.
  if (corpo.confirmar !== true) {
    return recusa("Confirme a desconexão de todos os usuários.", 400, "SEM_CONFIRMACAO");
  }

  // 3. A sessão de quem clicou fica (o token já foi validado pelo Auth acima).
  const sessaoPreservada = lerClaimsDoToken(token)?.sessionId ?? null;
  if (!sessaoPreservada) {
    return recusa("Não foi possível identificar a sua sessão; nada foi alterado.", 400, "SEM_SESSAO_ID");
  }

  const { data, error } = await service.rpc("desconectar_todos_usuarios", {
    p_autor_uid: autorId,
    p_autor_email: authData.user.email ?? autor.email ?? null,
    p_autor_nome: autor.nome_usuario ?? null,
    p_sessao_preservada: sessaoPreservada
  });
  const resultado = (Array.isArray(data) ? data[0] : data) as ResultadoFuncao | undefined;
  if (error || !resultado) {
    console.error("[admin/usuarios/desconectar-todos] funcao:", error?.code, error?.message ?? "sem retorno");
    return recusa("Não foi possível desconectar os usuários.", 500, "GRAVACAO");
  }

  console.info(
    "[admin/usuarios/desconectar-todos] corte",
    resultado.corte_em,
    "autor",
    autorId,
    "sessoes",
    resultado.sessoes_encerradas,
    "usuarios",
    resultado.usuarios_afetados
  );

  return NextResponse.json(
    {
      success: true,
      historicoId: resultado.historico_id,
      corteEm: resultado.corte_em,
      sessoesEncerradas: resultado.sessoes_encerradas,
      usuariosAfetados: resultado.usuarios_afetados
    },
    { headers: SEM_CACHE }
  );
}
