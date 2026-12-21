"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Loader2, X } from "lucide-react";
import { formatCurrency } from "@/lib/formatters/currency";
import { conferirEscolha, valorDoItemDevolvido, type SaldoDoItem } from "@/lib/fiscal/devolucao-venda";
import { criarRascunhoDevolucao, dadosParaDevolucao, type DevolucaoResultado } from "@/features/nfe/services/devolucao.service";

/**
 * A escolha da NF-e de DEVOLUÇÃO DE VENDA (21/12/2026): quais itens da venda
 * voltam e quantos. Cada linha mostra o vendido, o que já voltou em outras
 * devoluções e o saldo; a quantidade não passa do saldo, e a conta é a mesma
 * (`conferirEscolha`) que o serviço refaz antes de gravar.
 *
 * Só cria o RASCUNHO. A nota é revisada e emitida na tela da nota, como as outras.
 */
export function DevolucaoVendaModal({
  refVenda,
  onClose,
  onCriada
}: {
  refVenda: string;
  onClose: () => void;
  onCriada: (resultado: Extract<DevolucaoResultado, { ok: true }>) => void;
}) {
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [venda, setVenda] = useState<{ numero: string; idInt: number } | null>(null);
  const [saldos, setSaldos] = useState<SaldoDoItem[]>([]);
  const [rascunho, setRascunho] = useState<{ id: string; ref: string } | null>(null);
  const [quantidades, setQuantidades] = useState<Record<number, string>>({});

  useEffect(() => {
    let vivo = true;
    void dadosParaDevolucao(refVenda).then((dados) => {
      if (!vivo) return;
      setCarregando(false);
      if (!dados.ok) {
        setErro(dados.motivo);
        return;
      }
      setVenda({ numero: dados.venda.numero, idInt: dados.venda.idInt });
      setSaldos(dados.saldos);
      setRascunho(dados.rascunhoAberto);
    });
    return () => {
      vivo = false;
    };
  }, [refVenda]);

  const escolha = useMemo(
    () =>
      saldos.map((s) => ({
        numero_item: s.numero_item,
        quantidade: Number(String(quantidades[s.numero_item] ?? "").replace(",", ".")) || 0
      })),
    [saldos, quantidades]
  );
  const problemas = useMemo(() => (saldos.length ? conferirEscolha(saldos, escolha) : []), [saldos, escolha]);
  const total = useMemo(
    () =>
      escolha.reduce((soma, e) => {
        const s = saldos.find((x) => x.numero_item === e.numero_item);
        return soma + (s && e.quantidade > 0 ? valorDoItemDevolvido(e.quantidade, s.valor_unitario) : 0);
      }, 0),
    [escolha, saldos]
  );
  const semSaldo = saldos.length > 0 && saldos.every((s) => s.saldo <= 0);

  async function confirmar() {
    if (salvando) return;
    setSalvando(true);
    setErro(null);
    try {
      const res = await criarRascunhoDevolucao(refVenda, escolha);
      if (!res.ok) {
        setErro(res.motivo);
        return;
      }
      onCriada(res);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao criar a nota de devolução.");
    } finally {
      setSalvando(false);
    }
  }

  const tudo = () => setQuantidades(Object.fromEntries(saldos.map((s) => [s.numero_item, s.saldo > 0 ? String(s.saldo) : ""])));

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/50 p-4"
      role="dialog"
      aria-modal="true"
      onClick={() => {
        if (!salvando) onClose();
      }}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-3xl bg-white shadow-2xl dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 p-5 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-semibold text-slate-950 dark:text-slate-100">Nota de devolução de venda</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {venda ? `NF-e ${venda.numero} · Pedido ${venda.idInt} · ${refVenda}` : refVenda}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={salvando}
            aria-label="Fechar"
            className="rounded-2xl bg-slate-100 p-2 text-slate-700 hover:bg-slate-200 disabled:opacity-50 dark:bg-slate-800 dark:text-slate-300"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-6">
          {carregando ? (
            <p className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
              <Loader2 className="h-4 w-4 animate-spin" /> Lendo a nota de venda e as devoluções dela...
            </p>
          ) : rascunho ? (
            <p className="text-sm text-slate-700 dark:text-slate-300">
              Esta venda já tem um rascunho de devolução aberto, o {rascunho.ref}. Abra e ajuste ele em vez de criar outro.
            </p>
          ) : saldos.length > 0 ? (
            <>
              <p className="text-sm text-slate-700 dark:text-slate-300">
                NF-e de entrada, CFOP 1201 ou 2201, referenciando esta venda. Sai sem frete e sem pagamento: não mexe em
                cobrança nem em crédito do cliente. Informe quanto volta de cada item; vazio quer dizer que o item não volta.
              </p>
              <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-700">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                    <tr>
                      <th className="px-3 py-2 text-left">Item</th>
                      <th className="px-3 py-2 text-right">Vendido</th>
                      <th className="px-3 py-2 text-right">Já devolvido</th>
                      <th className="px-3 py-2 text-right">Saldo</th>
                      <th className="px-3 py-2 text-right">Unitário</th>
                      <th className="px-3 py-2 text-right">Volta</th>
                    </tr>
                  </thead>
                  <tbody>
                    {saldos.map((s) => (
                      <tr key={s.numero_item} className="border-t border-slate-100 dark:border-slate-800">
                        <td className="px-3 py-2 text-slate-800 dark:text-slate-200">
                          <span className="text-slate-400">{s.numero_item}.</span> {s.descricao}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">{s.quantidade}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{s.devolvido}</td>
                        <td className="px-3 py-2 text-right font-semibold tabular-nums">{s.saldo}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{formatCurrency(s.valor_unitario)}</td>
                        <td className="px-3 py-2 text-right">
                          <input
                            type="number"
                            inputMode="decimal"
                            min={0}
                            max={s.saldo}
                            step="any"
                            disabled={s.saldo <= 0 || salvando}
                            value={quantidades[s.numero_item] ?? ""}
                            onChange={(e) => setQuantidades((q) => ({ ...q, [s.numero_item]: e.target.value }))}
                            aria-label={`Quantidade que volta do item ${s.numero_item}`}
                            className="w-24 rounded-xl border border-slate-200 bg-white px-2 py-1 text-right tabular-nums disabled:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:disabled:bg-slate-800"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex items-center justify-between text-sm">
                <button
                  type="button"
                  onClick={tudo}
                  disabled={semSaldo || salvando}
                  className="font-semibold text-[#0b2f4a] hover:underline disabled:opacity-50 dark:text-sky-300"
                >
                  Devolver todo o saldo
                </button>
                <span className="text-slate-700 dark:text-slate-300">
                  Total da devolução: <strong className="tabular-nums">{formatCurrency(total)}</strong>
                </span>
              </div>
              {semSaldo ? (
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Tudo o que foi vendido nesta nota já voltou.</p>
              ) : null}
            </>
          ) : null}

          {erro || (!carregando && !rascunho && saldos.length > 0 && problemas.length > 0 && escolha.some((e) => e.quantidade !== 0)) ? (
            <p className="flex items-start gap-2 rounded-2xl bg-amber-50 p-3 text-xs font-medium text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{erro ?? problemas.join(" ")}</span>
            </p>
          ) : null}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-900/60">
          <button
            type="button"
            onClick={onClose}
            disabled={salvando}
            className="rounded-2xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
          >
            Cancelar
          </button>
          {rascunho ? (
            <button
              type="button"
              onClick={() => onCriada({ ok: true, id: rascunho.id, ref: rascunho.ref, reaproveitado: true })}
              className="rounded-2xl bg-[#0b2f4a] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#123f61]"
            >
              Abrir {rascunho.ref}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void confirmar()}
              disabled={carregando || salvando || saldos.length === 0 || problemas.length > 0}
              className="rounded-2xl bg-[#0b2f4a] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#123f61] disabled:opacity-50"
            >
              {salvando ? "Criando..." : "Criar rascunho da devolução"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
