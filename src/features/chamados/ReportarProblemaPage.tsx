"use client";

import { useMemo } from "react";
import { AccessDenied } from "@/components/common/AccessDenied";
import { PageHeader } from "@/components/common/PageHeader";
import { useAuth } from "@/features/auth/AuthProvider";
import { ChamadosPainel } from "@/features/chamados/components/ChamadosPainel";
import { ConversaPainel } from "@/features/chamados/components/ConversaPainel";
import { useAcessoChamados } from "@/features/chamados/hooks/useAcessoChamados";
import { STATUS_CHAMADO, type StatusChamado } from "@/features/chamados/types";
import { useUrlFilters } from "@/hooks/useUrlFilters";
import { codecs } from "@/lib/url-state";

const ABAS = ["conversa", "chamados"] as const;
type Aba = (typeof ABAS)[number];
const ROTULO_ABA: Record<Aba, string> = { conversa: "Conversa", chamados: "Chamados" };

export function ReportarProblemaPage() {
  const { user } = useAuth();
  const papel = useAcessoChamados(true);
  const schema = useMemo(
    () => ({
      aba: { codec: codecs.enumOf(ABAS), default: "conversa" as Aba },
      status: { codec: codecs.enumOf(STATUS_CHAMADO), default: "NOVO" as StatusChamado },
      conversa: { codec: codecs.texto(), default: "" },
      chamado: { codec: codecs.texto(), default: "" }
    }),
    []
  );
  const { filters, setFilter, setFilters } = useUrlFilters(schema);

  if (papel === undefined) return null;
  if (papel === null || !user) return <AccessDenied />;

  const aba: Aba = papel === "GESTOR" ? filters.aba : "conversa";
  const numero = (v: string) => (/^\d{1,15}$/.test(v) ? Number(v) : null);
  const conversaId = numero(filters.conversa);

  return (
    <div className="space-y-5">
      <PageHeader title="Reportar problema" subtitle="Conte o que está errado. A IA confere os dados do Vibe e monta o chamado." />

      {papel === "GESTOR" ? (
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Reportar problema">
          {ABAS.map((a) => (
            <button
              key={a}
              type="button"
              role="tab"
              aria-selected={aba === a}
              onClick={() => setFilter("aba", a)}
              className="rounded-xl border px-3.5 py-2 text-sm font-semibold transition"
              style={
                aba === a
                  ? { background: "var(--primary)", color: "var(--primary-foreground)", borderColor: "var(--primary)" }
                  : { background: "var(--card)", color: "var(--foreground)", borderColor: "var(--border)" }
              }
            >
              {ROTULO_ABA[a]}
            </button>
          ))}
        </div>
      ) : null}

      {aba === "conversa" ? (
        <ConversaPainel
          userId={user.id}
          gestor={papel === "GESTOR"}
          conversaId={conversaId}
          onTrocarConversa={(id) => setFilter("conversa", id ? String(id) : "")}
        />
      ) : (
        <ChamadosPainel
          chamadoId={numero(filters.chamado)}
          onVerTodos={() => setFilter("chamado", "")}
          status={filters.status}
          onTrocarStatus={(s) => setFilter("status", s)}
          onAbrirConversa={(id) => setFilters({ aba: "conversa", conversa: String(id), chamado: "" })}
        />
      )}
    </div>
  );
}
