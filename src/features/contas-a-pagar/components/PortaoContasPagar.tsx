"use client";

import type { ReactNode } from "react";
import { useAuth } from "@/features/auth/AuthProvider";
import { hasPermissao } from "@/features/auth/usuarios.service";
import { AcessoNegado } from "@/features/usuarios-perfis/components/AcessoNegado";

/**
 * Portão das telas do Contas a Pagar (10/12/2026): só a chave pedida, sem o atalho de isAdmin do
 * PermissionGuard (mesma regra de cp__tem_permissao no banco). Hoje as chaves contas_pagar.* são
 * só do Super Administrador.
 */
export function PortaoContasPagar({ chave, children }: { chave: string; children: ReactNode }) {
  const { user } = useAuth();
  if (!user) {
    return (
      <div className="flex h-96 items-center justify-center">
        <span className="h-8 w-8 animate-spin rounded-full border-4 border-blue-500 border-t-transparent" />
      </div>
    );
  }
  if (!hasPermissao(user, chave)) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-6">
        <AcessoNegado />
      </div>
    );
  }
  return <>{children}</>;
}
