import React, { useState } from "react";
import { X, KeyRound, Copy, Check, AlertTriangle } from "lucide-react";
import type { UsuarioComPerfil } from "../types";
import { definirSenhaProvisoria } from "../services/usuarios-perfis.service";
import { SENHA_MIN, validarSenha } from "@/features/auth/senha-provisoria";

interface DefinirSenhaProvisoriaModalProps {
  usuario: UsuarioComPerfil;
  onClose: () => void;
}

/**
 * Super Admin define a senha provisória (16/12/2026). A senha só existe neste
 * estado do componente: some ao fechar e não vai para storage, URL nem console.
 */
export function DefinirSenhaProvisoriaModal({ usuario, onClose }: DefinirSenhaProvisoriaModalProps) {
  const [modo, setModo] = useState<"gerar" | "digitar">("gerar");
  const [senhaDigitada, setSenhaDigitada] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [senhaPronta, setSenhaPronta] = useState<string | null>(null);
  const [copiada, setCopiada] = useState(false);

  async function handleDefinir() {
    setErrorMsg(null);
    if (modo === "digitar") {
      const erro = validarSenha(senhaDigitada);
      if (erro) {
        setErrorMsg(erro);
        return;
      }
    }
    setIsSaving(true);
    try {
      const resultado = await definirSenhaProvisoria(
        usuario.user_id,
        modo === "gerar" ? { gerar: true } : { senha: senhaDigitada }
      );
      const senha = modo === "gerar" ? resultado.senha : senhaDigitada;
      if (!senha) throw new Error("A senha foi gravada, mas não voltou do servidor. Defina outra.");
      setSenhaPronta(senha);
      setSenhaDigitada("");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Não foi possível definir a senha.");
    } finally {
      setIsSaving(false);
    }
  }

  async function copiar() {
    if (!senhaPronta) return;
    try {
      await navigator.clipboard.writeText(senhaPronta);
      setCopiada(true);
    } catch {
      setCopiada(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div
        className="w-full max-w-md rounded-3xl border shadow-xl"
        style={{ borderColor: "var(--border)", background: "var(--card, white)" }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="definir-senha-titulo"
      >
        <div className="flex items-center justify-between border-b p-5" style={{ borderColor: "var(--border)" }}>
          <h3 id="definir-senha-titulo" className="flex items-center gap-2 text-lg font-bold text-foreground">
            <KeyRound className="h-5 w-5" />
            Definir senha provisória
          </h3>
          <button onClick={onClose} aria-label="Fechar" className="rounded-lg p-1 text-muted-foreground hover:bg-neutral-100 dark:hover:bg-neutral-800">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div className="text-sm">
            <p className="font-semibold text-foreground">{usuario.nome_usuario || "Sem Nome"}</p>
            <p className="font-mono text-xs text-muted-foreground">{usuario.email}</p>
          </div>

          {senhaPronta ? (
            <>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900/40 dark:bg-emerald-950/20">
                <p className="mb-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">Senha provisória definida</p>
                <div className="flex items-center gap-2">
                  <code data-senha-provisoria className="flex-1 select-all rounded-lg bg-white px-3 py-2 font-mono text-base text-slate-900 dark:bg-neutral-900 dark:text-slate-100">
                    {senhaPronta}
                  </code>
                  <button
                    onClick={copiar}
                    className="inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-xs font-semibold text-foreground hover:bg-neutral-100 dark:hover:bg-neutral-800"
                    style={{ borderColor: "var(--border)" }}
                  >
                    {copiada ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiada ? "Copiada" : "Copiar"}
                  </button>
                </div>
              </div>
              <p className="flex items-start gap-2 text-xs text-muted-foreground">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                Esta senha aparece só agora: o Vibe não guarda. Entregue ao usuário; no primeiro login ele cria a própria senha.
              </p>
              <button
                onClick={onClose}
                className="w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Fechar
              </button>
            </>
          ) : (
            <>
              <div className="space-y-2 text-sm">
                <label className="flex items-center gap-2">
                  <input type="radio" name="modo-senha" checked={modo === "gerar"} onChange={() => setModo("gerar")} />
                  Gerar senha pelo Vibe
                </label>
                <label className="flex items-center gap-2">
                  <input type="radio" name="modo-senha" checked={modo === "digitar"} onChange={() => setModo("digitar")} />
                  Digitar a senha
                </label>
              </div>

              {modo === "digitar" && (
                <input
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  value={senhaDigitada}
                  onChange={(e) => setSenhaDigitada(e.target.value)}
                  placeholder={`Mínimo de ${SENHA_MIN} caracteres`}
                  aria-label="Senha provisória"
                  className="w-full rounded-xl border px-3 py-2 font-mono text-sm text-foreground outline-none"
                  style={{ borderColor: "var(--border)", background: "var(--card, white)" }}
                />
              )}

              <p className="text-xs text-muted-foreground">
                A senha atual do usuário deixa de valer. No próximo login, o Vibe pede que ele crie a própria senha antes de usar o sistema.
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
                  onClick={handleDefinir}
                  disabled={isSaving}
                  className="flex-1 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {isSaving ? "Definindo..." : "Definir senha"}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
