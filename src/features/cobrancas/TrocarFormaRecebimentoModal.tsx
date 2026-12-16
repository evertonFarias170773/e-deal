"use client";

import { useEffect, useState } from "react";
import { X, AlertCircle, Ban, Loader2, Repeat } from "lucide-react";
import { useAppToast } from "@/components/common/AppToast";
import { useCobrancas } from "@/features/cobrancas/CobrancasProvider";
import { getSupabaseClient } from "@/lib/supabase/client";
import { formatCurrency } from "@/lib/formatters/currency";
import { listarModelosCobranca } from "@/features/cobrancas/services/modelos-cobranca";
import type { ModeloCobranca } from "@/features/cobrancas/types";
import type {
  DestinoDaTrocaDeRecebimento,
  LancamentoDeCredito,
  TituloDaTrocaDeRecebimento
} from "@/features/cobrancas/lib/troca-recebimento-faturado";

/**
 * Trocar forma de recebimento (16/12/2026, caso 26187): cobrança faturada em
 * aberto -> E-Crédito ou E-Permuta, mesmo valor, mantendo a nota. Quem decide
 * se pode, para quais formas e com quais lançamentos de crédito é o servidor
 * (GET /api/cobrancas/trocar-forma-recebimento), consultado ao abrir.
 */
type Props = {
  cobrancaId: string;
  onClose: () => void;
  onSuccess?: () => void;
};

type Avaliacao = {
  pode: boolean;
  code?: string;
  message?: string;
  idPagamento?: string | null;
  valor?: number;
  destinos?: DestinoDaTrocaDeRecebimento[];
  titulosEmAberto?: TituloDaTrocaDeRecebimento[];
  credito?: {
    disponivel: boolean;
    motivo: string | null;
    saldoAvulso: number | null;
    lancamentos: LancamentoDeCredito[];
    sugerido: number | null;
  };
  avisoPermuta?: string | null;
  notaAutorizada?: boolean;
};

const campo =
  "w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-[#0b7774] focus:ring-4 focus:ring-teal-100 disabled:opacity-50";

function dataBr(iso: string | null | undefined): string {
  const t = String(iso ?? "").slice(0, 10);
  const [a, m, d] = t.split("-");
  return a && m && d ? `${d}/${m}/${a}` : "";
}

async function tokenDaSessao(): Promise<string> {
  const client = getSupabaseClient();
  if (!client) throw new Error("Sistema indisponível no momento.");
  const sessao = await client.auth.getSession();
  const token = sessao.data.session?.access_token || "";
  if (!token) throw new Error("Sessão não encontrada. Faça login novamente.");
  return token;
}

export function TrocarFormaRecebimentoModal({ cobrancaId, onClose, onSuccess }: Props) {
  const { showToast } = useAppToast();
  const { refreshCobrancas } = useCobrancas();

  const [avaliacao, setAvaliacao] = useState<Avaliacao | null>(null);
  const [erroAvaliacao, setErroAvaliacao] = useState<string | null>(null);
  const [modelos, setModelos] = useState<ModeloCobranca[]>([]);
  const [modeloId, setModeloId] = useState("");
  const [tipo, setTipo] = useState<"E-CREDITO" | "E-PERMUTA">("E-CREDITO");
  const [idMovimento, setIdMovimento] = useState<number | null>(null);
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    let ativo = true;
    void (async () => {
      try {
        const token = await tokenDaSessao();
        const [resposta, lista] = await Promise.all([
          fetch(`/api/cobrancas/trocar-forma-recebimento?id=${encodeURIComponent(cobrancaId)}`, {
            headers: { Authorization: `Bearer ${token}` }
          }),
          listarModelosCobranca()
        ]);
        const dados = await resposta.json().catch(() => null);
        if (!ativo) return;
        setModelos(lista);
        if (!resposta.ok || !dados?.success) {
          setErroAvaliacao(dados?.message || "Não foi possível verificar se a forma de recebimento pode ser trocada.");
          return;
        }
        const lida = dados as Avaliacao;
        setAvaliacao(lida);
        const primeiro = lida.destinos?.[0]?.tipo;
        if (primeiro) setTipo(primeiro);
        if (lida.credito?.sugerido != null) setIdMovimento(lida.credito.sugerido);
      } catch (err) {
        if (ativo) setErroAvaliacao(err instanceof Error ? err.message : "Erro desconhecido.");
      }
    })();
    return () => {
      ativo = false;
    };
  }, [cobrancaId]);

  useEffect(() => {
    const anterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = anterior;
    };
  }, []);

  const carregando = !avaliacao && !erroAvaliacao;
  const destinos = avaliacao?.destinos ?? [];
  const destino = destinos.find((d) => d.tipo === tipo) ?? null;
  const titulos = avaliacao?.titulosEmAberto ?? [];
  const lancamentos = avaliacao?.credito?.lancamentos ?? [];
  const valor = Number(avaliacao?.valor ?? 0);
  const podeConfirmar =
    avaliacao?.pode === true &&
    destino !== null &&
    (!destino.exigeCondicao || Boolean(modeloId)) &&
    (!destino.consomeCredito || idMovimento != null) &&
    motivo.trim().length >= 5 &&
    !enviando;

  async function confirmar() {
    if (!podeConfirmar || !destino) return;
    setEnviando(true);
    try {
      const token = await tokenDaSessao();
      const resposta = await fetch("/api/cobrancas/trocar-forma-recebimento", {
        method: "POST",
        headers: { "content-type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          id: cobrancaId,
          tipo: destino.tipo,
          motivo: motivo.trim(),
          id_movimento: destino.consomeCredito ? idMovimento : null,
          id_modelo_cobranca: destino.exigeCondicao ? modeloId : null
        })
      });
      const dados = await resposta.json().catch(() => null);
      if (!resposta.ok || !dados?.success) {
        showToast({
          type: "error",
          title: "Forma de recebimento não trocada",
          description: dados?.message || "Não foi possível trocar a forma de recebimento."
        });
        void refreshCobrancas();
        return;
      }
      showToast({
        type: "success",
        title: "Forma de recebimento trocada",
        description: destino.consomeCredito
          ? "O faturado foi cancelado e a E-Crédito foi criada, paga com o crédito escolhido. Ela segue para a Conferência."
          : "O faturado foi cancelado e a E-Permuta foi criada. Ela aguarda a liberação do financeiro."
      });
      await refreshCobrancas();
      onSuccess?.();
      onClose();
    } catch (err) {
      showToast({ type: "error", title: "Erro inesperado", description: err instanceof Error ? err.message : "Erro desconhecido." });
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[95] bg-slate-950/60 p-4 flex items-center justify-center" role="dialog" aria-modal="true">
      <div className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl space-y-6 flex flex-col">
        <div className="flex items-start justify-between border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-950">Trocar forma de recebimento</h2>
            <p className="text-sm text-slate-500 mt-1">Faturado para E-Crédito ou E-Permuta, mesmo valor. A nota fica como está.</p>
          </div>
          <button type="button" onClick={onClose} disabled={enviando} className="rounded-2xl bg-slate-100 p-2 text-slate-700 hover:bg-slate-200 transition disabled:opacity-50">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4">
          {carregando ? (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-slate-600 flex gap-3 items-center">
              <Loader2 className="h-5 w-5 shrink-0 animate-spin" />
              <p className="text-xs">Verificando se a forma de recebimento pode ser trocada...</p>
            </div>
          ) : erroAvaliacao ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-800 flex gap-3 items-start">
              <AlertCircle className="h-5 w-5 mt-0.5 shrink-0" />
              <div className="text-xs">
                <p className="font-semibold">Não foi possível verificar</p>
                <p className="mt-1 leading-relaxed">{erroAvaliacao}</p>
              </div>
            </div>
          ) : avaliacao && !avaliacao.pode ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900 flex gap-3 items-start">
              <Ban className="h-5 w-5 mt-0.5 shrink-0" />
              <div className="text-xs">
                <p className="font-semibold">Não é possível trocar agora</p>
                <p className="mt-1 leading-relaxed">{avaliacao.message}</p>
              </div>
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-slate-700">
                  Nova forma de recebimento <span className="text-red-500">*</span>
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {destinos.map((d) => {
                    const marcada = d.tipo === tipo;
                    return (
                      <button
                        key={d.tipo}
                        type="button"
                        onClick={() => setTipo(d.tipo)}
                        disabled={enviando}
                        aria-pressed={marcada}
                        className={`rounded-2xl border px-3 py-2 text-sm font-semibold transition disabled:opacity-50 ${
                          marcada ? "border-[#0f9f9a] bg-[#dff8f6] text-slate-900" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {d.rotulo}
                      </button>
                    );
                  })}
                </div>
              </div>

              {avaliacao?.credito && !avaliacao.credito.disponivel && avaliacao.credito.motivo ? (
                <p className="text-xs leading-relaxed text-slate-500">E-Crédito não aparece: {avaliacao.credito.motivo}</p>
              ) : null}

              {destino?.consomeCredito ? (
                <div className="space-y-1.5">
                  <label htmlFor="troca_rec_lancamento" className="text-xs font-semibold text-slate-700">
                    Lançamento de crédito <span className="text-red-500">*</span>
                  </label>
                  <select
                    id="troca_rec_lancamento"
                    value={idMovimento ?? ""}
                    onChange={(e) => setIdMovimento(e.target.value ? Number(e.target.value) : null)}
                    disabled={enviando}
                    className={campo}
                  >
                    <option value="">Selecione...</option>
                    {lancamentos.map((l) => (
                      <option key={l.id} value={l.id}>
                        #{l.id} · {dataBr(l.created_at)} · {formatCurrency(l.livre)} livres{l.observacao ? ` · ${l.observacao}` : ""}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs leading-relaxed text-slate-500">
                    Só créditos avulsos que cobrem o valor inteiro. Pendências de outros pedidos não entram.
                  </p>
                </div>
              ) : null}

              {destino?.exigeCondicao ? (
                <div className="space-y-1.5">
                  <label htmlFor="troca_rec_condicao" className="text-xs font-semibold text-slate-700">
                    Condição de pagamento <span className="text-red-500">*</span>
                  </label>
                  <select id="troca_rec_condicao" value={modeloId} onChange={(e) => setModeloId(e.target.value)} disabled={enviando} className={campo}>
                    <option value="">Selecione...</option>
                    {modelos
                      .filter((m) => m.resultado && m.qtd_parcela != null && m.inicio != null && m.intervalo != null)
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.resultado}
                        </option>
                      ))}
                  </select>
                </div>
              ) : null}

              {destino?.tipo === "E-PERMUTA" && avaliacao?.avisoPermuta ? (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900 flex gap-3 items-start">
                  <AlertCircle className="h-5 w-5 mt-0.5 shrink-0" />
                  <p className="text-xs leading-relaxed">{avaliacao.avisoPermuta}</p>
                </div>
              ) : null}

              {destino ? (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-slate-700">
                  <p className="text-xs font-semibold text-slate-900">Ao confirmar</p>
                  <ul className="mt-1.5 space-y-1 text-xs leading-relaxed list-disc pl-4">
                    {titulos.length > 0 ? (
                      <li>
                        Primeiro, {titulos.length === 1 ? "o título" : `os ${titulos.length} títulos`} em aberto (
                        {titulos.map((t) => `${t.parcela ?? 1}/${t.total_parcelas ?? 1} de ${formatCurrency(Number(t.valor ?? 0))}`).join(", ")}) são baixados no banco e saem da Carteira. Se o banco não confirmar, nada mais muda.
                      </li>
                    ) : (
                      <li>Esta cobrança não tem título no banco: nada vai ao banco.</li>
                    )}
                    <li>
                      A cobrança {avaliacao?.idPagamento ?? ""} (Faturado) é cancelada e nasce uma {destino.rotulo} de {formatCurrency(valor)}, com o mesmo pagador.
                      {destino.consomeCredito ? " Ela nasce paga, com o valor descontado do lançamento escolhido, e segue para a Conferência." : " Ela segue para a liberação do financeiro e depois a Conferência."}
                    </li>
                    {avaliacao?.notaAutorizada ? <li>A nota fiscal autorizada continua como está.</li> : null}
                    <li>O status do pedido não muda.</li>
                  </ul>
                </div>
              ) : null}

              <div className="space-y-1.5">
                <label htmlFor="troca_rec_motivo" className="text-xs font-semibold text-slate-700">
                  Motivo da troca <span className="text-red-500">*</span>
                </label>
                <textarea
                  id="troca_rec_motivo"
                  rows={3}
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value)}
                  disabled={enviando}
                  placeholder="Ex.: cliente paga com permuta por ingressos"
                  className={campo}
                />
              </div>
            </>
          )}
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
            disabled={!podeConfirmar}
            className="inline-flex items-center gap-2 rounded-2xl bg-[#0b7774] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#095f5d] disabled:opacity-50"
          >
            <Repeat className="h-4 w-4" />
            {enviando ? "Trocando..." : "Confirmar troca"}
          </button>
        </div>
      </div>
    </div>
  );
}
