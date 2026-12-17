import React, { useState } from "react";
import { X, LogOut, AlertTriangle, Check } from "lucide-react";
import { desconectarTodosUsuarios } from "../services/usuarios-perfis.service";

interface DesconectarTodosModalProps {
  onClose: () => void;
}

/**
 * "Desconectar todos" (só Super Admin, 17/12/2026). Confirma antes; a rota
 * confere o Super Admin de novo no servidor. Quem clicou continua logado.
 */
export function DesconectarTodosModal({ onClose }: DesconectarTodosModalProps) {
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resultado, setResultado] = useState<{ sessoesEncerradas: number; usuariosAfetados: number } | null>(null);

  async function handleConfirmar() {
    setErrorMsg(null);
    setIsSaving(true);
    try {
      const r = await desconectarTodosUsuarios();
      setResultado({ sessoesEncerradas: r.sessoesEncerradas, usuariosAfetados: r.usuariosAfetados });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Não foi possível desconectar os usuários.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div
        className="w-full max-w-md rounded-3xl border shadow-xl"
        style={{ borderColor: "var(--border)", background: "var(--card, white)" }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="desconectar-todos-titulo"
      >
        <div className="flex items-center justify-between border-b p-5" style={{ borderColor: "var(--border)" }}>
          <h3 id="desconectar-todos-titulo" className="flex items-center gap-2 text-lg font-bold text-foreground">
            <LogOut className="h-5 w-5" />
            Desconectar todos
          </h3>
          <button onClick={onClose} disabled={isSaving} aria-label="Fechar" className="rounded-lg p-1 text-muted-foreground hover:bg-neutral-100 dark:hover:bg-neutral-800">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {resultado ? (
            <>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 dark:border-emerald-900/40 dark:bg-emerald-950/20 dark:text-emerald-300">
                <p className="flex items-center gap-2 font-semibold">
                  <Check className="h-4 w-4" />
                  Usuários desconectados
                </p>
                <p className="mt-1" data-desconectar-resultado>
                  {resultado.sessoesEncerradas} {resultado.sessoesEncerradas === 1 ? "sessão encerrada" : "sessões encerradas"} de{" "}
                  {resultado.usuariosAfetados} {resultado.usuariosAfetados === 1 ? "usuário" : "usuários"}. Você continua conectado.
                </p>
              </div>
              <button
                onClick={onClose}
                className="w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Fechar
              </button>
            </>
          ) : (
            <>
              <p className="flex items-start gap-2 text-sm text-foreground">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                Todos os usuários vão sair agora e precisar entrar de novo.
              </p>
              <p className="text-xs text-muted-foreground">
                As telas abertas voltam para o login na hora. Você continua conectado neste navegador; nos seus outros aparelhos, também sai.
                Agentes de impressão e integrações não são afetados.
              </p>

              {errorMsg && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{errorMsg}</div>
              )}

              <div className="flex gap-2">
                <button
                  onClick={onClose}
                  disabled={isSaving}
                  className="flex-1 rounded-xl border px-4 py-2.5 text-sm font-semibold text-foreground hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  style={{ borderColor: "var(--border)" }}
                >
                  Cancelar
                </button>
                <button
                  onClick={handleConfirmar}
                  disabled={isSaving}
                  className="flex-1 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                >
                  {isSaving ? "Desconectando..." : "Desconectar todos"}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
