"use client";

import { useCallback, useEffect, useState } from "react";
import { ClipboardCheck } from "lucide-react";
import { useAppToast } from "@/components/common/AppToast";
import { EmptyState } from "@/components/common/EmptyState";
import { ChamadoCartao } from "@/features/chamados/components/ChamadoCartao";
import { listarChamados, mudarStatus, type ChamadoComUso } from "@/features/chamados/services/chamados.service";
import { ROTULO_STATUS, STATUS_CHAMADO, type StatusChamado } from "@/features/chamados/types";

type Props = {
  /** Aberto pelo link da tarefa: mostra só este chamado, em qualquer status. */
  chamadoId: number | null;
  onVerTodos: () => void;
  status: StatusChamado;
  onTrocarStatus: (s: StatusChamado) => void;
  onAbrirConversa: (id: number) => void;
};

export function ChamadosPainel({ chamadoId, onVerTodos, status, onTrocarStatus, onAbrirConversa }: Props) {
  const { showToast } = useAppToast();
  const [lido, setLido] = useState<{ chave: string; lista: ChamadoComUso[]; erro: string | null } | null>(null);

  const chave = chamadoId ? `id ${chamadoId}` : status;
  const carregar = useCallback(
    () =>
      listarChamados({ gestor: true, ...(chamadoId ? { id: chamadoId } : { status }) })
        .then((lista) => ({ chave, lista, erro: null }))
        .catch((e: unknown) => ({ chave, lista: [], erro: e instanceof Error ? e.message : "Falha ao carregar." })),
    [chave, chamadoId, status]
  );

  useEffect(() => {
    let vivo = true;
    void carregar().then((r) => vivo && setLido(r));
    return () => {
      vivo = false;
    };
  }, [carregar]);

  const atual = lido?.chave === chave ? lido : null;

  return (
    <div className="space-y-3">
      {chamadoId ? (
        <button type="button" onClick={onVerTodos} className="text-sm font-semibold" style={{ color: "var(--primary)" }}>
          Ver todos os chamados
        </button>
      ) : (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Status dos chamados">
          {STATUS_CHAMADO.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={s === status}
              onClick={() => onTrocarStatus(s)}
              className="rounded-lg border px-3 py-1.5 text-xs font-semibold"
              style={
                s === status
                  ? { background: "var(--card)", color: "var(--foreground)", borderColor: "var(--primary)" }
                  : { background: "var(--card)", color: "var(--muted)", borderColor: "var(--border)" }
              }
            >
              {ROTULO_STATUS[s]}
            </button>
          ))}
        </div>
      )}

      {!atual ? (
        <p className="py-10 text-center text-sm" style={{ color: "var(--muted)" }}>
          Carregando…
        </p>
      ) : atual.erro ? (
        <p role="alert" className="text-sm text-red-700 dark:text-red-300">
          Não foi possível carregar os chamados: {atual.erro}
        </p>
      ) : atual.lista.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title={chamadoId ? `Chamado nº ${chamadoId} não encontrado` : `Nenhum chamado em "${ROTULO_STATUS[status]}"`}
          description="Os chamados nascem da conversa, um por problema."
        />
      ) : (
        atual.lista.map((c) => (
          <ChamadoCartao
            key={c.id}
            chamado={c}
            onAbrirConversa={onAbrirConversa}
            onMudarStatus={async (id, novo) => {
              const r = await mudarStatus(id, novo);
              if (!r.ok) showToast({ type: "error", title: "Status não mudou", description: r.mensagem });
              else showToast({ type: "success", title: `Chamado nº ${id}: ${ROTULO_STATUS[novo].toLowerCase()}` });
              setLido(await carregar());
            }}
          />
        ))
      )}
    </div>
  );
}
