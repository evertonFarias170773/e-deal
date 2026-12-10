"use client";

import { PortaoContasPagar } from "@/features/contas-a-pagar/components/PortaoContasPagar";
import { ContasPagarListaPage } from "@/features/contas-a-pagar/ContasPagarListaPage";

export default function ContasPagarRoute() {
  return (
    <PortaoContasPagar chave="contas_pagar.view">
      <ContasPagarListaPage />
    </PortaoContasPagar>
  );
}
