"use client";

import { useAuth } from "@/features/auth/AuthProvider";
import { hasPermissao } from "@/features/auth/usuarios.service";
import { AcessoNegado } from "@/features/usuarios-perfis/components/AcessoNegado";
import { ConfigFretesPage } from "@/features/configuracoes/fretes/ConfigFretesPage";

/**
 * Só "Configurar Fretes" (fretes.configurar, 20/12/2026). Sem o atalho de isAdmin: o Super
 * Administrador tem pelo '*', e o Everton distribui pelos perfis. O gate real é
 * fretes_config__pode_configurar no banco (leitura do histórico e a RPC de escrita).
 */
export default function ConfigFretesRoute() {
  const { user } = useAuth();

  if (!user) {
    return (
      <div className="flex h-96 items-center justify-center">
        <span className="h-8 w-8 animate-spin rounded-full border-4 border-blue-500 border-t-transparent" />
      </div>
    );
  }

  if (!hasPermissao(user, "fretes.configurar")) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-6">
        <AcessoNegado />
      </div>
    );
  }

  return <ConfigFretesPage />;
}
