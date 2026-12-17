import { getSupabaseClient } from "@/lib/supabase/client";
import { tokenDaSessao } from "@/lib/supabase/bearer";
import type { PerfilDoCatalogo, UsuarioComPerfil } from "../types";

/**
 * Busca a listagem de usuários do banco de dados `public.usuarios`
 * realizando um join com a tabela de catálogo `public.perfis`.
 * 
 * ⚠️ Segura: Ordenação feita por 'email' para contornar problemas de 'nome_usuario' nulos no banco.
 */
export async function listUsuariosComPerfil(): Promise<UsuarioComPerfil[]> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error("Cliente Supabase não configurado no ambiente.");
  }

  const { data, error } = await client
    .from("usuarios")
    .select(`
      user_id,
      email,
      nome_usuario,
      is_admin,
      is_super_adm,
      is_vendedor,
      id_empresa,
      setor,
      id_perfil,
      perfis:id_perfil (
        id,
        slug,
        nome
      )
    `)
    .order("email"); // Ordenação segura por email (nunca é nulo no banco)

  if (error) {
    console.error("[UsuariosPerfisService] Erro ao buscar listUsuariosComPerfil:", error.message);
    throw new Error(`Erro ao carregar usuários: ${error.message}`);
  }

  return (data || []) as unknown as UsuarioComPerfil[];
}

/**
 * Busca a lista de perfis do catálogo ativos em `public.perfis`
 * para preencher o formulário/select de alteração de perfil.
 */
export async function listPerfisDoCatalogo(): Promise<PerfilDoCatalogo[]> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error("Cliente Supabase não configurado no ambiente.");
  }

  const { data, error } = await client
    .from("perfis")
    .select("id, slug, nome, descricao, permissoes, ativo")
    .eq("ativo", true)
    .order("nome");

  if (error) {
    console.error("[UsuariosPerfisService] Erro ao buscar listPerfisDoCatalogo:", error.message);
    throw new Error(`Erro ao carregar catálogo de perfis: ${error.message}`);
  }

  return data || [];
}

/**
 * Troca o perfil (`usuarios.id_perfil`) de um usuário.
 *
 * Desde 29/09/2026 passa pela rota `POST /api/admin/usuarios/perfil`, que confere
 * a permissão no servidor e grava com a service role. O banco não aceita mais
 * escrita direta na linha de outro usuário (a policy `usuarios_upd` saiu), então
 * gravar daqui pelo PostgREST afetaria zero linhas em silêncio.
 *
 * A mensagem de recusa é a da rota, inteira: sem permissão, próprio perfil, ou
 * perfil Super Administrador sem ser Super Admin.
 */
export async function updatePerfilUsuario(
  userId: string,
  idPerfil: number | null
): Promise<void> {
  const token = await tokenDaSessao();
  if (!token) {
    throw new Error("Sessão expirada. Faça login novamente.");
  }

  const resposta = await fetch("/api/admin/usuarios/perfil", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ userId, idPerfil })
  });
  const corpo = (await resposta.json().catch(() => null)) as { success?: boolean; message?: string } | null;

  if (!resposta.ok || !corpo?.success) {
    const mensagem = corpo?.message || `Não foi possível salvar a alteração (HTTP ${resposta.status}).`;
    console.error("[UsuariosPerfisService] Troca de perfil recusada:", mensagem);
    throw new Error(mensagem);
  }
}

/**
 * Define a senha provisória de outro usuário (só Super Admin; a rota confere no
 * servidor). Com `gerar`, o Vibe sorteia a senha e ela volta aqui UMA vez; com
 * `senha`, vale a digitada. Nada disto é guardado no navegador.
 */
export async function definirSenhaProvisoria(
  userId: string,
  opcao: { gerar: true } | { senha: string }
): Promise<{ senha?: string; definidaEm?: string }> {
  const token = await tokenDaSessao();
  if (!token) {
    throw new Error("Sessão expirada. Faça login novamente.");
  }

  const resposta = await fetch("/api/admin/usuarios/senha-provisoria", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ userId, ...opcao }),
    cache: "no-store"
  });
  const corpo = (await resposta.json().catch(() => null)) as
    | { success?: boolean; message?: string; senha?: string; definidaEm?: string }
    | null;

  if (!resposta.ok || !corpo?.success) {
    // Só a mensagem da rota; nunca o corpo enviado (que pode ter a senha).
    throw new Error(corpo?.message || `Não foi possível definir a senha (HTTP ${resposta.status}).`);
  }
  return { senha: corpo.senha, definidaEm: corpo.definidaEm };
}

/**
 * Atualiza unicamente a coluna `permissoes` na tabela `public.perfis`.
 * 
 * ⚠️ Rígida segurança de escrita: O payload de gravação contém estritamente o campo 'permissoes'.
 * Nenhuma outra coluna (como slug, nome, descricao) é aceita ou enviada, mitigando riscos em produção.
 */
export async function updatePermissoesPerfil(
  idPerfil: number,
  permissoes: string[]
): Promise<void> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error("Cliente Supabase não configurado no ambiente.");
  }

  // A RPC recebe o p_id_perfil e p_permissoes (tratado automaticamente como JSON pelo Postgres).
  const { error } = await client.rpc("update_permissoes_perfil", {
    p_id_perfil: idPerfil,
    p_permissoes: permissoes
  });

  if (error) {
    console.error("[UsuariosPerfisService] Erro na RPC update_permissoes_perfil:", error.message);
    // A RPC dispara exceções amigáveis via RAISE EXCEPTION,
    // então a mensagem que volta do Supabase é a exata String definida no banco.
    throw new Error(error.message);
  }
}

/**
 * "Desconectar todos" (só Super Admin; a rota confere no servidor). Encerra as
 * sessões de todos os usuários, menos a de quem clicou, e grava a auditoria.
 */
export async function desconectarTodosUsuarios(): Promise<{
  sessoesEncerradas: number;
  usuariosAfetados: number;
  corteEm: string;
}> {
  const token = await tokenDaSessao();
  if (!token) {
    throw new Error("Sessão expirada. Faça login novamente.");
  }

  const resposta = await fetch("/api/admin/usuarios/desconectar-todos", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ confirmar: true }),
    cache: "no-store"
  });
  const corpo = (await resposta.json().catch(() => null)) as
    | { success?: boolean; message?: string; sessoesEncerradas?: number; usuariosAfetados?: number; corteEm?: string }
    | null;

  if (!resposta.ok || !corpo?.success) {
    throw new Error(corpo?.message || `Não foi possível desconectar os usuários (HTTP ${resposta.status}).`);
  }
  return {
    sessoesEncerradas: corpo.sessoesEncerradas ?? 0,
    usuariosAfetados: corpo.usuariosAfetados ?? 0,
    corteEm: corpo.corteEm ?? ""
  };
}
