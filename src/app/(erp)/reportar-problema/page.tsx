"use client";

import { Suspense } from "react";
import { ReportarProblemaPage } from "@/features/chamados/ReportarProblemaPage";

// useSearchParams (aba e filtros na URL) exige Suspense no App Router.
export default function Page() {
  return (
    <Suspense fallback={null}>
      <ReportarProblemaPage />
    </Suspense>
  );
}
