"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronUp, FileInput, Loader2 } from "lucide-react";
import { formatCurrency } from "@/lib/formatters/currency";
import { formatDateTime } from "@/lib/formatters/date";
import { aceitarNota, contarAnteriores, ignorarNota, listarQuadro, type NotaRecebida } from "../services/nfe-recebidas.service";

/**
 * Quadro "Notas recebidas" da lista do Contas a Pagar (etapa 2, 11/12/2026): notas emitidas contra a
 * empresa que a automação não lançou sozinha (fornecedor desconhecido ou bloqueado, emitida antes de
 * ligar, sem duplicata, não é compra, parecida com outro título). Aceitar registra a ciência (só se a
 * nota ainda precisa, uma nota, no clique) e, com o XML completo, abre a importação para conferir;
 * Ignorar tira do quadro. Só aparece para quem lança e quando há nota.
 */
export function NotasRecebidasQuadro({ empresas }: { empresas: Array<{ id: number; nome: string }> }) {
  const router = useRouter();
  const [notas, setNotas] = useState<NotaRecebida[]>([]);
  // Revisão de 11/12/2026: nota emitida antes da ligação fica no filtro "Anteriores à automação",
  // fora do quadro principal e da contagem; continua podendo ser aceita ou ignorada por lá.
  const [anteriores, setAnteriores] = useState(false);
  const [qtdPrincipal, setQtdPrincipal] = useState(0);
  const [qtdAnteriores, setQtdAnteriores] = useState(0);
  const [aberto, setAberto] = useState(true);
  const [recarga, setRecarga] = useState(0);
  const [ocupado, setOcupado] = useState<number | null>(null);
  const [ignorando, setIgnorando] = useState<number | null>(null);
  const [motivo, setMotivo] = useState("");
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");

  useEffect(() => {
    let ativo = true;
    Promise.all([listarQuadro(anteriores), anteriores ? listarQuadro(false) : null, contarAnteriores()]).then(([r, principal, qtd]) => {
      if (!ativo) return;
      if (r.ok) setNotas(r.dado);
      else setErro(r.erro);
      setQtdPrincipal(anteriores ? (principal?.ok ? principal.dado.length : 0) : r.ok ? r.dado.length : 0);
      setQtdAnteriores(qtd);
    });
    return () => {
      ativo = false;
    };
  }, [recarga, anteriores]);

  if (qtdPrincipal === 0 && qtdAnteriores === 0 && !anteriores && !erro && !aviso) return null;
  const nomeEmpresa = (id: number) => empresas.find((e) => e.id === id)?.nome ?? `Empresa ${id}`;

  async function aceitar(n: NotaRecebida) {
    setOcupado(n.id);
    setErro("");
    setAviso("");
    const r = await aceitarNota(n.id);
    setOcupado(null);
    if (!r.ok) return setErro(r.erro);
    if (r.dado.nfeCompleta) {
      router.push(`/contas-a-pagar/novo?nfe=${n.id}`);
      return;
    }
    setAviso(
      `${n.emitente_nome ?? "Nota"}: ${r.dado.cienciaFeita ? "ciência registrada na Sefaz" : "aceita"}. O XML completo costuma chegar em cerca de 1 hora; depois disso, a nota é importada (ou use Abrir importação).`
    );
    setRecarga((x) => x + 1);
  }

  async function ignorar(id: number) {
    setOcupado(id);
    setErro("");
    const r = await ignorarNota(id, motivo);
    setOcupado(null);
    if (!r.ok) return setErro(r.erro);
    setIgnorando(null);
    setMotivo("");
    setRecarga((x) => x + 1);
  }

  return (
    <section className="rounded-3xl border border-sky-200 bg-sky-50/60 p-4 shadow-sm">
      <button type="button" onClick={() => setAberto((a) => !a)} className="flex w-full items-center justify-between gap-3 text-left">
        <span className="flex items-center gap-2 text-base font-semibold text-sky-950">
          <FileInput className="h-5 w-5" /> Notas recebidas ({qtdPrincipal})
        </span>
        {aberto ? <ChevronUp className="h-5 w-5 text-sky-800" /> : <ChevronDown className="h-5 w-5 text-sky-800" />}
      </button>
      {aberto && (
        <div className="mt-3 space-y-2">
          <p className="text-sm text-sky-900">
            Notas emitidas contra a empresa que a automação não lançou sozinha. Aceitar registra a ciência da operação (quando a nota
            ainda precisa) e importa a nota; Ignorar tira do quadro.
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setAnteriores(false)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${!anteriores ? "bg-sky-800 text-white" : "border border-sky-200 bg-white text-sky-900"}`}>
              Para decidir ({qtdPrincipal})
            </button>
            <button type="button" onClick={() => setAnteriores(true)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${anteriores ? "bg-sky-800 text-white" : "border border-sky-200 bg-white text-sky-900"}`}>
              Anteriores à automação ({qtdAnteriores})
            </button>
          </div>
          {anteriores && (
            <p className="text-xs text-sky-900">
              Notas emitidas antes de a automação ser ligada. Não contam no quadro; aceite por aqui as que ainda precisam ser lançadas.
            </p>
          )}
          {notas.length === 0 && <p className="text-sm text-slate-500">Nenhuma nota neste filtro.</p>}
          {erro && <p className="text-sm font-medium text-red-600">{erro}</p>}
          {aviso && <p className="text-sm font-medium text-emerald-800">{aviso}</p>}
          <div className="overflow-x-auto rounded-2xl border border-sky-100 bg-white">
            <table className="w-full min-w-[860px] text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-3 py-2">Emissão</th>
                  <th className="px-3 py-2">Emitente</th>
                  <th className="px-3 py-2 text-right">Valor</th>
                  <th className="px-3 py-2">Empresa</th>
                  <th className="px-3 py-2">Por que está aqui</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {notas.map((n) => {
                  const aceita = n.aceita_em !== null;
                  return (
                    <tr key={n.id} className="border-t border-slate-100 align-top">
                      <td className="px-3 py-2 whitespace-nowrap">{n.data_emissao ? formatDateTime(n.data_emissao) : "—"}</td>
                      <td className="px-3 py-2">
                        <span className="font-semibold text-slate-900">{n.emitente_nome ?? "—"}</span>
                        <span className="block font-mono text-xs text-slate-400">{n.chave}</span>
                      </td>
                      <td className="px-3 py-2 text-right font-semibold">{n.valor_total !== null ? formatCurrency(n.valor_total) : "—"}</td>
                      <td className="px-3 py-2 text-slate-600">{nomeEmpresa(n.empresa_id)}</td>
                      <td className="px-3 py-2 text-slate-700">
                        {n.motivo}
                        {n.ultimo_erro ? <span className="block text-xs text-red-600">{n.ultimo_erro}</span> : null}
                      </td>
                      <td className="px-3 py-2">
                        {ignorando === n.id ? (
                          <div className="flex min-w-[220px] flex-col gap-2">
                            <input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Motivo (opcional)"
                              className="rounded-xl border border-slate-300 px-2 py-1.5 text-sm" />
                            <div className="flex gap-2">
                              <button type="button" disabled={ocupado === n.id} onClick={() => ignorar(n.id)}
                                className="rounded-xl bg-slate-700 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60">Confirmar</button>
                              <button type="button" onClick={() => { setIgnorando(null); setMotivo(""); }}
                                className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700">Voltar</button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-wrap justify-end gap-2">
                            {aceita ? (
                              <button type="button" onClick={() => router.push(`/contas-a-pagar/novo?nfe=${n.id}`)}
                                className="rounded-xl bg-[#0f9f9a] px-3 py-1.5 text-xs font-semibold text-white">Abrir importação</button>
                            ) : (
                              <button type="button" disabled={ocupado !== null} onClick={() => aceitar(n)}
                                className="flex items-center gap-1 rounded-xl bg-[#0b2f4a] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60">
                                {ocupado === n.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null} Aceitar
                              </button>
                            )}
                            <button type="button" disabled={ocupado !== null} onClick={() => setIgnorando(n.id)}
                              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 disabled:opacity-60">Ignorar</button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
