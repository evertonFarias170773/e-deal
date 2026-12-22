"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/features/auth/AuthProvider";
import { buscarMeuAcesso } from "@/features/chamados/services/chamados.service";
import type { PapelChamados } from "@/features/chamados/types";

/** Uma pergunta ao banco por usuário e por carga da página, dividida entre menu e tela. */
let guardado: { userId: string; papel: Promise<PapelChamados | null> } | null = null;

function perguntar(userId: string) {
  if (guardado?.userId !== userId) guardado = { userId, papel: buscarMeuAcesso().catch(() => null) };
  return guardado.papel;
}

/**
 * undefined = ainda perguntando; null = sem acesso. Quem decide é o banco (`chamados_meu_acesso`).
 *
 * O menu só pergunta para Super Admin, para não custar uma consulta a cada usuário.
 * A página passa `sempre`: no login o usuário é publicado antes das permissões, e
 * esperar pelo `isSuperAdmin` faria a tela piscar "Acesso Negado".
 */
export function useAcessoChamados(sempre = false): PapelChamados | null | undefined {
  const { user, isLoading } = useAuth();
  const userId = user && (sempre || user.isSuperAdmin) ? user.id : null;
  const [resposta, setResposta] = useState<{ userId: string; papel: PapelChamados | null } | null>(null);

  useEffect(() => {
    if (!userId) return;
    let vivo = true;
    void perguntar(userId).then((papel) => vivo && setResposta({ userId, papel }));
    return () => {
      vivo = false;
    };
  }, [userId]);

  if (isLoading) return undefined;
  if (!userId) return null;
  return resposta?.userId === userId ? resposta.papel : undefined;
}
