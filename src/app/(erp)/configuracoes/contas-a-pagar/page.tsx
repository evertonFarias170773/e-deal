"use client";

import { useAuth } from "@/features/auth/AuthProvider";
import { hasPermissao } from "@/features/auth/usuarios.service";
import { AcessoNegado } from "@/features/usuarios-perfis/components/AcessoNegado";
import { ConfigContasPagarPage } from "@/features/contas-a-pagar/ConfigContasPagarPage";

/**
 * Só "Administrar Contas a Pagar" (10/12/2026). Sem o atalho de isAdmin: a decisão é que as
 * chaves contas_pagar.* sejam só de quem as recebeu (hoje, só o Super Administrador, pelo '*').
 * O gate real é cp__exigir_permissao nas RPCs.
 */
export default function ConfigContasPagarRoute() {
  const { user } = useAuth();

  if (!user) {
    return (
      <div className="flex h-96 items-center justify-center">
        <span className="h-8 w-8 animate-spin rounded-full border-4 border-blue-500 border-t-transparent" />
      </div>
    );
  }

  if (!hasPermissao(user, "contas_pagar.admin")) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-6">
        <AcessoNegado />
      </div>
    );
  }

  return <ConfigContasPagarPage />;
}
