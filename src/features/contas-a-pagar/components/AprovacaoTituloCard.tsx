"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Loader2, RotateCcw, XCircle } from "lucide-react";
import { formatCurrency } from "@/lib/formatters/currency";
import { formatDateTime } from "@/lib/formatters/date";
import { bloqueioAutor, motivoObrigatorio, rotuloAcaoAprovacao, rotuloOrigemAprovacao } from "../lib/aprovacao";
import { decidirTitulo, lerHistoricoAprovacao, type RegistroAprovacao } from "../services/aprovacao.service";

/**
 * Contas a Pagar, P6 (10/12/2026): quadro Aprovação do título. Mostra a aprovação vigente, o
 * histórico (cp_aprovacoes) e, para quem tem contas_pagar.aprovar com o título aguardando, os botões
 * Aprovar, Pedir correção e Reprovar. O banco confere tudo de novo (cp_titulo_decidir).
 */

const botao = "flex items-center justify-center gap-1.5 rounded-2xl px-4 py-2.5 text-sm font-semibold shadow-sm transition disabled:cursor-not-allowed disabled:opacity-60";

export function AprovacaoTituloCard({
  tituloId,
  titulo,
  usuarioId,
  podeAprovar,
  ehAdminContasPagar,
  versao,
  onDecidido
}: {
  tituloId: number;
  titulo: Record<string, unknown> & { situacao: string };
  usuarioId: string | null;
  podeAprovar: boolean;
  ehAdminContasPagar: boolean;
  /** Muda quando o título é salvo de novo, para reler o histórico. */
  versao: number;
  onDecidido: (mensagem: string) => void;
}) {
  const [historico, setHistorico] = useState<RegistroAprovacao[] | null>(null);
  const [erroHistorico, setErroHistorico] = useState("");
  const [motivo, setMotivo] = useState("");
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState("");

  useEffect(() => {
    let ativo = true;
    lerHistoricoAprovacao(tituloId).then((r) => {
      if (!ativo) return;
      if (r.ok) {
        setHistorico(r.dado);
        setErroHistorico("");
      } else setErroHistorico(r.erro);
    });
    return () => {
      ativo = false;
    };
  }, [tituloId, versao]);

  const aguardando = titulo.situacao === "AGUARDANDO_APROVACAO";
  const autorBloqueado = bloqueioAutor(usuarioId, titulo, ehAdminContasPagar);
  const ultimo = historico?.[0] ?? null;

  async function decidir(acao: "APROVADO" | "REPROVADO" | "CORRECAO_PEDIDA") {
    const falta = motivoObrigatorio(acao, motivo);
    if (falta) return setErro(falta);
    setGravando(true);
    setErro("");
    const r = await decidirTitulo(tituloId, acao, motivo.trim());
    setGravando(false);
    if (!r.ok) return setErro(r.erro);
    setMotivo("");
    onDecidido(
      acao === "APROVADO"
        ? "Título aprovado. A mercadoria ficou marcada como recebida."
        : acao === "REPROVADO"
          ? "Título reprovado."
          : "Correção pedida: o título voltou para rascunho de quem lançou."
    );
  }

  return (
    <section className="rounded-3xl border border-[#d7e5e8] bg-white p-5 shadow-sm">
      <h2 className="mb-3 text-lg font-semibold text-slate-950">Aprovação</h2>

      {titulo.situacao === "APROVADO" && titulo.aprovado_em ? (
        <p className="text-sm text-emerald-800">
          Aprovado em {formatDateTime(String(titulo.aprovado_em))}
          {titulo.valor_aprovado ? ` com o valor de ${formatCurrency(Number(titulo.valor_aprovado))}` : ""}.
          {titulo.mercadoria_recebida_em ? ` Mercadoria recebida (marcada em ${formatDateTime(String(titulo.mercadoria_recebida_em))}).` : ""}
        </p>
      ) : null}
      {titulo.situacao === "RASCUNHO" && ultimo?.acao === "CORRECAO_PEDIDA" ? (
        <p className="text-sm font-medium text-amber-800">Correção pedida por {ultimo.autor_nome}: {ultimo.motivo}. Corrija e envie para aprovação de novo.</p>
      ) : null}
      {titulo.situacao === "REPROVADO" && ultimo?.acao === "REPROVADO" ? (
        <p className="text-sm font-medium text-red-700">Reprovado por {ultimo.autor_nome}: {ultimo.motivo}. O título não segue para pagamento; quem lança pode cancelá-lo.</p>
      ) : null}
      {aguardando && ultimo?.acao === "DEVOLVIDO_POR_ALTERACAO" ? (
        <p className="text-sm font-medium text-amber-800">{ultimo.motivo}</p>
      ) : null}

      {aguardando && podeAprovar && (
        <div className="mt-3 space-y-3 rounded-2xl bg-slate-50 p-4">
          {autorBloqueado ? (
            <p className="text-sm font-medium text-slate-700">{autorBloqueado}</p>
          ) : (
            <>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Motivo (obrigatório para reprovar ou pedir correção)</span>
                <input
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value)}
                  className="w-full rounded-2xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#0f9f9a] focus:ring-4 focus:ring-[#dff8f6]"
                />
              </label>
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={gravando} onClick={() => decidir("APROVADO")} className={`${botao} bg-emerald-600 text-white hover:bg-emerald-700`}>
                  {gravando ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} Aprovar
                </button>
                <button type="button" disabled={gravando} onClick={() => decidir("CORRECAO_PEDIDA")} className={`${botao} border border-orange-200 bg-white text-orange-700 hover:bg-orange-50`}>
                  <RotateCcw className="h-4 w-4" /> Pedir correção
                </button>
                <button type="button" disabled={gravando} onClick={() => decidir("REPROVADO")} className={`${botao} border border-red-200 bg-white text-red-700 hover:bg-red-50`}>
                  <XCircle className="h-4 w-4" /> Reprovar
                </button>
              </div>
              <p className="text-xs text-slate-500">Aprovar também marca a mercadoria como recebida.</p>
            </>
          )}
          {erro && <p className="text-sm font-medium text-red-600">{erro}</p>}
        </div>
      )}
      {aguardando && !podeAprovar && <p className="text-sm text-slate-500">Aguardando alguém com a permissão Aprovar Títulos a Pagar.</p>}

      <div className="mt-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Histórico</p>
        {erroHistorico ? (
          <p className="mt-1 text-sm text-red-600">{erroHistorico}</p>
        ) : historico === null ? (
          <p className="mt-1 text-sm text-slate-500">Carregando...</p>
        ) : historico.length === 0 ? (
          <p className="mt-1 text-sm text-slate-500">Nenhuma decisão ainda.</p>
        ) : (
          <ul className="mt-2 space-y-1.5 text-sm text-slate-700">
            {historico.map((h) => (
              <li key={h.id}>
                <span className="font-semibold">{rotuloAcaoAprovacao(h.acao)}</span>
                {rotuloOrigemAprovacao(h.origem) ? ` (${rotuloOrigemAprovacao(h.origem)})` : ""} · {h.autor_nome} · {formatDateTime(h.criado_em)}
                {h.valor_aprovado !== null ? ` · ${formatCurrency(h.valor_aprovado)}` : ""}
                {h.motivo ? ` · ${h.motivo}` : ""}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
