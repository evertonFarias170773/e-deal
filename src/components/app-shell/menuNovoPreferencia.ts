"use client";

/**
 * Chave "Testar menu novo" (13/12/2026), POR USUARIO.
 *
 * Fica nos metadados do login do proprio usuario (`user_metadata.vibe_menu_novo`
 * do Supabase Auth): o usuario grava a propria chave pela sessao, sem tabela nova
 * e sem migration, e ela acompanha a pessoa em qualquer computador. Nenhuma regra
 * de acesso le esse campo — e so preferencia de tela.
 *
 * Uma copia em localStorage (por id de usuario) evita o menu piscar no antigo
 * enquanto a sessao carrega. Desligada (ou ausente) = menu de sempre, padrao
 * de todos.
 */

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { getSupabaseClient } from "@/lib/supabase/client";
import { useAuth } from "@/features/auth/AuthProvider";

const CAMPO_METADADO = "vibe_menu_novo";
const chaveLocal = (idUsuario: string) => `vibe:menu-novo:${idUsuario}`;

let estado: { idUsuario: string | null; ligado: boolean } = { idUsuario: null, ligado: false };
const ouvintes = new Set<() => void>();

function publicar(idUsuario: string | null, ligado: boolean) {
  if (estado.idUsuario === idUsuario && estado.ligado === ligado) return;
  estado = { idUsuario, ligado };
  ouvintes.forEach((ouvinte) => ouvinte());
}

function lerLocal(idUsuario: string): boolean {
  try {
    return window.localStorage.getItem(chaveLocal(idUsuario)) === "1";
  } catch {
    return false;
  }
}

function gravarLocal(idUsuario: string, ligado: boolean) {
  try {
    if (ligado) window.localStorage.setItem(chaveLocal(idUsuario), "1");
    else window.localStorage.removeItem(chaveLocal(idUsuario));
  } catch {
    // Sem localStorage (aba privada): vale so o metadado do login.
  }
}

function assinar(ouvinte: () => void) {
  ouvintes.add(ouvinte);
  return () => {
    ouvintes.delete(ouvinte);
  };
}

/** Le e troca a chave do usuario logado. */
export function useMenuNovo(): { ligado: boolean; alternar: () => Promise<void> } {
  const { user } = useAuth();
  const idUsuario = user?.id ?? null;

  const snapshot = useSyncExternalStore(
    assinar,
    () => estado,
    () => estado
  );

  // Troca de usuario: comeca pela copia local e confirma pelo metadado da sessao.
  useEffect(() => {
    if (!idUsuario) {
      publicar(null, false);
      return;
    }
    if (estado.idUsuario !== idUsuario) publicar(idUsuario, lerLocal(idUsuario));

    const client = getSupabaseClient();
    if (!client) return;
    let vivo = true;
    void client.auth.getSession().then(({ data }) => {
      if (!vivo || data.session?.user.id !== idUsuario) return;
      const ligado = data.session.user.user_metadata?.[CAMPO_METADADO] === true;
      gravarLocal(idUsuario, ligado);
      publicar(idUsuario, ligado);
    });
    return () => {
      vivo = false;
    };
  }, [idUsuario]);

  const alternar = useCallback(async () => {
    if (!idUsuario) return;
    const anterior = estado.idUsuario === idUsuario ? estado.ligado : false;
    const novo = !anterior;
    gravarLocal(idUsuario, novo);
    publicar(idUsuario, novo);

    const client = getSupabaseClient();
    if (!client) return;
    const { error } = await client.auth.updateUser({ data: { [CAMPO_METADADO]: novo } });
    if (error) {
      console.error("[menu novo] Falha ao gravar a preferencia:", error.message);
      gravarLocal(idUsuario, anterior);
      publicar(idUsuario, anterior);
    }
  }, [idUsuario]);

  const ligado = Boolean(idUsuario) && snapshot.idUsuario === idUsuario && snapshot.ligado;
  return { ligado, alternar };
}
