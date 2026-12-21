"use client";

import { useEffect, useState } from "react";
import { X, AlertCircle, RotateCcw } from "lucide-react";
import { useAppToast } from "@/components/common/AppToast";
import { getSupabaseClient } from "@/lib/supabase/client";

/** Permissão da ação (04/12/2026). O servidor confere de novo, sem o atalho de is_admin. */
export const PERMISSAO_REATIVAR_CANCELADO = "propostas.reativar_cancelado";

type Props = {
  isOpen: boolean;
  onClose: () => void;
  idInt: number;
  onSuccess?: () => void;
};

/**
 * "Reativar pedido": devolve o pedido CANCELADO ao status de antes do
 * cancelamento, pela rota /api/orcamentos/reativar-cancelado (que só chama a
 * função do banco). A regra é toda do servidor; aqui só o motivo e a resposta.
 */
export function ReativarPedidoModal({ isOpen, onClose, idInt, onSuccess }: Props) {
  const { showToast } = useAppToast();
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [recusa, setRecusa] = useState<string | null>(null);

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (isOpen) {
      setMotivo("");
      setRecusa(null);
    }
  }, [isOpen]);
  /* eslint-enable react-hooks/set-state-in-effect */

  if (!isOpen) return null;

  const motivoValido = motivo.trim().length >= 5;

  async function confirmar() {
    if (!motivoValido) return;
    setEnviando(true);
    setRecusa(null);
    try {
      const client = getSupabaseClient();
      const token = client ? (await client.auth.getSession()).data.session?.access_token || "" : "";
      if (!token) {
        setRecusa("Sessão não encontrada. Faça login novamente.");
        return;
      }
      const resposta = await fetch("/api/orcamentos/reativar-cancelado", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ id_int: idInt, motivo: motivo.trim() })
      });
      const dados = await resposta.json().catch(() => null);
      if (!resposta.ok || !dados?.success) {
        setRecusa(dados?.message || "Não foi possível reativar o pedido. Nada foi alterado.");
        return;
      }
      showToast({ type: "success", title: dados.message || "Pedido reativado." });
      onSuccess?.();
      onClose();
    } catch (err) {
      setRecusa(err instanceof Error ? err.message : "Falha na comunicação com o servidor.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[90] bg-slate-950/60 p-4 flex items-center justify-center" role="dialog" aria-modal="true">
      <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-6 flex flex-col max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-950">Reativar pedido</h2>
            <p className="text-sm text-slate-500 mt-1">Pedido #{idInt}</p>
          </div>
          <button type="button" onClick={onClose} disabled={enviando} className="rounded-2xl bg-slate-100 p-2 text-slate-700 hover:bg-slate-200 transition disabled:opacity-50">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-700">
            O pedido volta ao status que tinha antes do cancelamento (NOVO ou NOVO com arte aprovada), com o mesmo
            número, itens e arte. Só vale para pedido sem dinheiro envolvido: cobrança só se estiver cancelada e sem
            nenhum recebimento nem chance de ser paga no banco; nenhum boleto, crédito, devolução ou nota. As
            cobranças canceladas continuam canceladas.
          </div>

          {recusa ? (
            <div data-testid="reativar-recusa" className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-900 flex gap-3 items-start">
              <AlertCircle className="h-5 w-5 mt-0.5 shrink-0" />
              <p className="text-xs leading-relaxed">{recusa}</p>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <label htmlFor="motivo_reativar_pedido" className="text-xs font-semibold text-slate-700">
              Motivo da reativação <span className="text-red-500">*</span>
            </label>
            <textarea
              id="motivo_reativar_pedido"
              rows={3}
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              disabled={enviando}
              placeholder="Ex.: cliente confirmou o pedido depois do cancelamento"
              className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-4 focus:ring-sky-100 disabled:opacity-50"
            />
            {!motivoValido && motivo.length > 0 ? <p className="text-[11px] text-slate-500">Mínimo de 5 caracteres.</p> : null}
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            disabled={enviando}
            className="rounded-2xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            Voltar
          </button>
          <button
            type="button"
            onClick={() => void confirmar()}
            disabled={enviando || !motivoValido}
            className="inline-flex items-center gap-2 rounded-2xl bg-sky-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-800 disabled:opacity-50"
          >
            <RotateCcw className="h-4 w-4" />
            {enviando ? "Reativando..." : "Reativar pedido"}
          </button>
        </div>
      </div>
    </div>
  );
}
