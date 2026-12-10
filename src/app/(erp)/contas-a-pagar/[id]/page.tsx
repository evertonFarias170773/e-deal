"use client";

import { use } from "react";
import { PortaoContasPagar } from "@/features/contas-a-pagar/components/PortaoContasPagar";
import { TituloFormPage } from "@/features/contas-a-pagar/TituloFormPage";

export default function TituloRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const numero = Number(id);
  return (
    <PortaoContasPagar chave="contas_pagar.view">
      {Number.isInteger(numero) && numero > 0 ? (
        <TituloFormPage key={numero} id={numero} />
      ) : (
        <p className="px-4 py-6 text-sm text-red-600">Título inválido.</p>
      )}
    </PortaoContasPagar>
  );
}
