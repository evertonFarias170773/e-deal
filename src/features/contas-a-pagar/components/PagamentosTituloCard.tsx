"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Banknote } from "lucide-react";
import { formatCurrency } from "@/lib/formatters/currency";
import { formatDataCivil, formatDateTime } from "@/lib/formatters/date";
import { rotuloFormaPagamento } from "../lib/titulos";
import { parcelaBaixavel, rotuloSituacaoBaixa, rotuloSituacaoPendencia, type ParcelaParaBaixa } from "../lib/baixas";
import { linkDoAnexo } from "../services/anexos.service";
import {
  aceitarPendencia,
  estornarBaixa,
  lerPagamentosDoTitulo,
  lerParcelasDoTitulo,
  type BaixaDoTitulo,
  type PendenciaDoTitulo
} from "../services/baixas.service";
import { RegistrarBaixaPainel } from "./RegistrarBaixaPainel";

/**
 * Contas a Pagar, P7 (10/12/2026): quadro Pagamentos do título. Registrar pagamento (contas_pagar.baixar,
 * título aprovado), lista das baixas com comprovante e estorno com motivo, e as pendências de diferença
 * de valor, que o ADM (contas_pagar.admin) resolve aceitando a diferença com motivo ou registrando o
 * complemento. O banco confere tudo de novo.
 */

const botaoPequeno = "rounded-xl border px-3 py-1.5 text-xs font-semibold disabled:opacity-60";
const inputClass = "w-full rounded-2xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#0f9f9a] focus:ring-4 focus:ring-[#dff8f6]";

export function PagamentosTituloCard({
  tituloId,
  tituloSituacao,
  formaPadrao,
  podeBaixar,
  ehAdminContasPagar,
  versao,
  onMudou
}: {
  tituloId: number;
  tituloSituacao: string;
  formaPadrao: string | null;
  podeBaixar: boolean;
  ehAdminContasPagar: boolean;
  versao: number;
  onMudou: (mensagem: string) => void;
}) {
  const [baixas, setBaixas] = useState<BaixaDoTitulo[]>([]);
  const [pendencias, setPendencias] = useState<PendenciaDoTitulo[]>([]);
  const [parcelas, setParcelas] = useState<Array<ParcelaParaBaixa & { parcela_situacao: string; titulo_situacao: string }>>([]);
  const [erro, setErro] = useState("");
  const [carregado, setCarregado] = useState(false);
  const [painel, setPainel] = useState<null | { tipo: "PAGAR" } | { tipo: "COMPLEMENTO"; pendencia: PendenciaDoTitulo }>(null);
  const [acao, setAcao] = useState<null | { tipo: "ESTORNAR"; id: number } | { tipo: "ACEITAR"; id: number }>(null);
  const [motivo, setMotivo] = useState("");
  const [gravando, setGravando] = useState(false);

  useEffect(() => {
    let ativo = true;
    Promise.all([lerPagamentosDoTitulo(tituloId), lerParcelasDoTitulo(tituloId)]).then(([pg, pc]) => {
      if (!ativo) return;
      if (!pg.ok) setErro(pg.erro);
      else if (!pc.ok) setErro(pc.erro);
      else {
        setBaixas(pg.dado.baixas);
        setPendencias(pg.dado.pendencias);
        setParcelas(pc.dado);
        setErro("");
      }
      setCarregado(true);
    });
    return () => {
      ativo = false;
    };
  }, [tituloId, versao]);

  const abertas = parcelas.filter((p) => parcelaBaixavel(p.titulo_situacao, p.parcela_situacao));
  const podeRegistrar = podeBaixar && tituloSituacao === "APROVADO" && abertas.length > 0;
  const pendenciasAbertas = pendencias.filter((p) => p.situacao === "ABERTA");

  async function abrirComprovante(anexoId: number) {
    const r = await linkDoAnexo(anexoId);
    if (!r.ok) return setErro(r.erro);
    window.open(r.dado, "_blank", "noopener");
  }

  async function confirmarAcao() {
    if (!acao) return;
    if (!motivo.trim()) return setErro(acao.tipo === "ESTORNAR" ? "Informe o motivo do estorno." : "Informe o motivo para aceitar a diferença.");
    setGravando(true);
    setErro("");
    const r = acao.tipo === "ESTORNAR" ? await estornarBaixa(acao.id, motivo.trim()) : await aceitarPendencia(acao.id, motivo.trim());
    setGravando(false);
    if (!r.ok) return setErro(r.erro);
    setAcao(null);
    setMotivo("");
    onMudou(acao.tipo === "ESTORNAR" ? "Baixa estornada: as parcelas voltaram a ficar abertas." : "Diferença aceita: a parcela ficou paga.");
  }

  const formularioMotivo = (rotulo: string) => (
    <div className="mt-2 flex flex-col gap-2 rounded-2xl bg-slate-50 p-3 sm:flex-row sm:items-end">
      <label className="block flex-1 space-y-1.5">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{rotulo}</span>
        <input value={motivo} onChange={(e) => setMotivo(e.target.value)} className={inputClass} />
      </label>
      <button type="button" disabled={gravando} onClick={confirmarAcao} className="rounded-2xl bg-[#0b2f4a] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
        Confirmar
      </button>
      <button type="button" onClick={() => { setAcao(null); setMotivo(""); }} className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700">
        Voltar
      </button>
    </div>
  );

  if (painel) {
    const parcelasPainel =
      painel.tipo === "PAGAR" ? abertas : parcelas.filter((p) => p.parcela_id === painel.pendencia.parcela_id);
    return (
      <RegistrarBaixaPainel
        parcelas={parcelasPainel}
        complemento={painel.tipo === "COMPLEMENTO" ? { pendenciaId: painel.pendencia.id, valor: -painel.pendencia.diferenca } : undefined}
        formaPadrao={formaPadrao}
        onCancelar={() => setPainel(null)}
        onFeito={(m) => {
          setPainel(null);
          onMudou(m);
        }}
      />
    );
  }

  return (
    <section className="rounded-3xl border border-[#d7e5e8] bg-white p-5 shadow-sm">
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-lg font-semibold text-slate-950">Pagamentos</h2>
        {podeRegistrar && (
          <button type="button" onClick={() => setPainel({ tipo: "PAGAR" })}
            className="flex items-center gap-1.5 self-start rounded-2xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white">
            <Banknote className="h-4 w-4" /> Registrar pagamento
          </button>
        )}
      </div>
      {!carregado ? (
        <p className="text-sm text-slate-500">Carregando...</p>
      ) : (
        <>
          {tituloSituacao !== "APROVADO" && tituloSituacao !== "QUITADO" && baixas.length === 0 && (
            <p className="text-sm text-slate-500">Pagamento só se registra em título aprovado.</p>
          )}

          {pendenciasAbertas.length > 0 && (
            <div className="mb-4 space-y-2 rounded-2xl border border-amber-300 bg-amber-50 p-4">
              <p className="text-sm font-semibold text-amber-900">Pendente de conferência</p>
              {pendenciasAbertas.map((pd) => {
                const numero = parcelas.find((p) => p.parcela_id === pd.parcela_id)?.parcela_numero;
                return (
                  <div key={pd.id} className="text-sm text-amber-900">
                    Parcela {numero ?? ""}: devido {formatCurrency(pd.valor_devido)}, pago {formatCurrency(pd.valor_pago)} (
                    {pd.diferenca > 0 ? `${formatCurrency(pd.diferenca)} a mais` : `${formatCurrency(-pd.diferenca)} a menos`}) · baixa nº {pd.baixa_id}
                    {ehAdminContasPagar ? (
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button type="button" onClick={() => { setAcao({ tipo: "ACEITAR", id: pd.id }); setMotivo(""); }} className={`${botaoPequeno} border-amber-400 bg-white text-amber-900`}>
                          Aceitar a diferença
                        </button>
                        {pd.diferenca < 0 && podeBaixar && (
                          <button type="button" onClick={() => setPainel({ tipo: "COMPLEMENTO", pendencia: pd })} className={`${botaoPequeno} border-emerald-300 bg-white text-emerald-800`}>
                            Registrar complemento
                          </button>
                        )}
                        {podeBaixar && (
                          <button type="button" onClick={() => { setAcao({ tipo: "ESTORNAR", id: pd.baixa_id }); setMotivo(""); }} className={`${botaoPequeno} border-red-200 bg-white text-red-700`}>
                            Estornar a baixa
                          </button>
                        )}
                      </div>
                    ) : (
                      <span className="block text-xs">Aguardando o ADM aceitar a diferença, registrar o complemento ou estornar.</span>
                    )}
                    {acao?.tipo === "ACEITAR" && acao.id === pd.id && formularioMotivo("Motivo para aceitar a diferença")}
                  </div>
                );
              })}
            </div>
          )}

          {baixas.length === 0 ? (
            <p className="text-sm text-slate-500">Nenhum pagamento registrado.</p>
          ) : (
            <ul className="space-y-3">
              {baixas.map((b) => (
                <li key={b.id} className={`rounded-2xl border p-3 text-sm ${b.situacao === "ESTORNADA" ? "border-slate-200 bg-slate-50 text-slate-500" : "border-slate-200"}`}>
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                    <span>
                      <strong>Baixa nº {b.id}</strong>
                      {b.pendencia_id ? " (complemento)" : ""} · {formatDataCivil(b.data_pagamento)} · {b.conta_apelido} · {rotuloFormaPagamento(b.forma_pagamento)} ·{" "}
                      {rotuloSituacaoBaixa(b.situacao)}
                    </span>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => abrirComprovante(b.comprovante_anexo_id)} className={`${botaoPequeno} border-slate-200 bg-white text-slate-700`}>
                        Comprovante
                      </button>
                      {podeBaixar && b.situacao === "ATIVA" && (
                        <button type="button" onClick={() => { setAcao({ tipo: "ESTORNAR", id: b.id }); setMotivo(""); }} className={`${botaoPequeno} border-red-200 bg-white text-red-700`}>
                          Estornar
                        </button>
                      )}
                    </div>
                  </div>
                  <ul className="mt-1 text-slate-600">
                    {b.itens.map((i) => (
                      <li key={i.parcela_id}>
                        Parcela {i.parcela_numero ?? ""}: pago {formatCurrency(i.valor_pago)} de {formatCurrency(i.valor_devido)}
                        {i.juros ? ` · juros ${formatCurrency(i.juros)}` : ""}
                        {i.desconto ? ` · desconto ${formatCurrency(i.desconto)}` : ""}
                        {i.diferenca ? ` · diferença ${formatCurrency(i.diferenca)}` : ""}
                      </li>
                    ))}
                  </ul>
                  {b.outros_titulos.length > 0 && (
                    <p className="mt-1 text-xs text-slate-500">
                      Mesmo pagamento também baixou:{" "}
                      {b.outros_titulos.map((t, k) => (
                        <span key={t}>{k > 0 ? ", " : ""}<Link href={`/contas-a-pagar/${t}`} className="underline">título {t}</Link></span>
                      ))}
                      . O estorno desfaz o pagamento inteiro.
                    </p>
                  )}
                  {b.situacao === "ESTORNADA" && (
                    <p className="mt-1 text-xs">Estornada em {formatDateTime(b.estornado_em ?? "")}: {b.estorno_motivo}</p>
                  )}
                  {acao?.tipo === "ESTORNAR" && acao.id === b.id && formularioMotivo("Motivo do estorno")}
                </li>
              ))}
            </ul>
          )}

          {pendencias.filter((p) => p.situacao !== "ABERTA").length > 0 && (
            <div className="mt-4 text-xs text-slate-500">
              <p className="font-semibold uppercase tracking-wide">Pendências resolvidas</p>
              {pendencias.filter((p) => p.situacao !== "ABERTA").map((p) => (
                <p key={p.id}>
                  Diferença de {formatCurrency(p.diferenca)} (baixa nº {p.baixa_id}): {rotuloSituacaoPendencia(p.situacao)}
                  {p.resolucao_motivo ? ` · ${p.resolucao_motivo}` : ""}
                  {p.resolvido_em ? ` · ${formatDateTime(p.resolvido_em)}` : ""}
                </p>
              ))}
            </div>
          )}
        </>
      )}
      {acao?.tipo === "ESTORNAR" && !baixas.some((b) => b.id === acao.id) && formularioMotivo("Motivo do estorno")}
      {erro && <p className="mt-3 text-sm font-medium text-red-600">{erro}</p>}
    </section>
  );
}
