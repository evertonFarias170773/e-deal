"use client";

import { PortaoContasPagar } from "@/features/contas-a-pagar/components/PortaoContasPagar";
import { TituloFormPage } from "@/features/contas-a-pagar/TituloFormPage";

export default function NovoTituloRoute() {
  return (
    <PortaoContasPagar chave="contas_pagar.lancar">
      <TituloFormPage id={null} />
    </PortaoContasPagar>
  );
}
