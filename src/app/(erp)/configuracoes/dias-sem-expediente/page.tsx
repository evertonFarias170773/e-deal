"use client";

import { useAuth } from "@/features/auth/AuthProvider";
import { hasPermissao } from "@/features/auth/usuarios.service";
import { AcessoNegado } from "@/features/usuarios-perfis/components/AcessoNegado";
import { DiasSemExpedientePage } from "@/features/configuracoes/dias-sem-expediente/DiasSemExpedientePage";

/**
 * Só o Super Administrador (22/12/2026): a permissão é o próprio '*', que não se
 * distribui por perfil. O gate real é usuario_eh_super_administrador no banco
 * (leitura do histórico e as funções dias_sem_expediente_*).
 */
export default function DiasSemExpedienteRoute() {
  const { user } = useAuth();

  if (!user) {
    return (
      <div className="flex h-96 items-center justify-center">
        <span className="h-8 w-8 animate-spin rounded-full border-4 border-blue-500 border-t-transparent" />
      </div>
    );
  }

  if (!hasPermissao(user, "*")) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-6">
        <AcessoNegado />
      </div>
    );
  }

  return <DiasSemExpedientePage />;
}
