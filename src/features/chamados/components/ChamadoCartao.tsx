"use client";

import { useState } from "react";
import { ChevronDown, Copy, Download } from "lucide-react";
import { useAppToast } from "@/components/common/AppToast";
import { cn } from "@/lib/utils";
import { baixarRelato, type ChamadoComUso } from "@/features/chamados/services/chamados.service";
import {
  cabecalhoDoChamado,
  ROTULO_ESPERA,
  ROTULO_STATUS,
  ROTULO_TIPO,
  ROTULO_URGENCIA,
  STATUS_CHAMADO,
  type StatusChamado,
  type Urgencia,
  type UsoDaConversa
} from "@/features/chamados/types";

const COR_URGENCIA: Record<Urgencia, string> = {
  ALTA: "bg-red-600 text-white",
  MEDIA: "bg-amber-600 text-white",
  BAIXA: "bg-slate-500 text-white"
};

const dataHora = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });

/** Tokens e custo do chamado. A conversa é uma só: com vários chamados, o gasto é dividido por igual. */
export function resumoDoUso(uso: UsoDaConversa, partes: number): string {
  const tokens = uso.tokens_entrada + uso.tokens_saida + uso.tokens_cache_lidos + uso.tokens_cache_gravados;
  const milhar = Math.round(tokens / partes).toLocaleString("pt-BR");
  if (uso.custo_usd === null) return `${milhar} tokens (modelo ${uso.modelo}, sem preço cadastrado)`;
  const custo = (Number(uso.custo_usd) / partes).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 3 });
  return `${milhar} tokens, US$ ${custo}`;
}

type Props = {
  chamado: ChamadoComUso;
  /** Só o gestor recebe: sem isto o status é só leitura. */
  onMudarStatus?: (id: number, status: StatusChamado) => Promise<void>;
  onAbrirConversa?: (conversaId: number) => void;
};

export function ChamadoCartao({ chamado: c, onMudarStatus, onAbrirConversa }: Props) {
  const { showToast } = useAppToast();
  const [aberto, setAberto] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [baixando, setBaixando] = useState(false);

  // Chamado de antes do relato (sem tipo) continua com o texto e os nomes que tinha.
  const nome = c.tipo ? "relato" : "texto";
  const prints = c.prints ?? [];
  const textoInteiro = `${cabecalhoDoChamado(c)}\n${c.texto_pronto}`;

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(textoInteiro);
      showToast(
        c.tipo
          ? { type: "success", title: "Relato copiado", description: "Cole no FalaTom." }
          : { type: "success", title: "Texto copiado", description: `Cole na sessão ${c.sessao} do VS Code.` }
      );
    } catch {
      setAberto(true);
      showToast({ type: "error", title: "Não foi possível copiar", description: "Selecione o texto aberto abaixo e copie." });
    }
  };

  const baixar = async () => {
    setBaixando(true);
    const falhas = await baixarRelato(c.id, textoInteiro, prints);
    setBaixando(false);
    if (falhas) showToast({ type: "error", title: "Faltou print", description: `${falhas} print(s) não baixaram. Tente de novo.` });
  };

  const envolvidos = [
    ...c.pedidos.map((n) => `Pedido ${n}`),
    ...c.cobrancas.map((n) => `Cobrança ${n}`),
    ...c.notas.map((n) => `Nota ${n}`)
  ];

  return (
    <article
      data-chamado-id={c.id}
      className="rounded-2xl border p-4 shadow-sm"
      style={{ background: "var(--card)", borderColor: "var(--border)", color: "var(--foreground)" }}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold" style={{ color: "var(--muted)" }}>
              Nº {c.id}
            </span>
            <span className={cn("rounded-full px-2 py-0.5 font-bold", COR_URGENCIA[c.urgencia])}>
              Urgência {ROTULO_URGENCIA[c.urgencia].toLowerCase()}
            </span>
            <span className="rounded-full border px-2 py-0.5 font-semibold" style={{ borderColor: "var(--border)" }}>
              {c.tipo ? `Tipo: ${ROTULO_TIPO[c.tipo]}` : c.sessao}
            </span>
          </div>
          <h3 className="mt-1.5 text-sm font-semibold">{c.titulo}</h3>
          <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>
            {c.criado_por_nome ?? "Usuário"} em {dataHora(c.created_at)}. {c.atualizado_em ? `Atualizado em ${dataHora(c.atualizado_em)}. ` : ""}Cliente esperando:{" "}
            {ROTULO_ESPERA[c.cliente_esperando]}.
          </p>
          {envolvidos.length > 0 ? <p className="mt-1 text-xs">{envolvidos.join(", ")}</p> : null}
          {c.nao_conferidos.length > 0 ? (
            <p className="mt-1 text-xs font-semibold text-amber-700 dark:text-amber-300">
              Não conferido no banco: {c.nao_conferidos.join(", ")}
            </p>
          ) : null}
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {onMudarStatus ? (
            <select
              aria-label={`Status do chamado ${c.id}`}
              value={c.status}
              disabled={ocupado}
              onChange={async (e) => {
                setOcupado(true);
                await onMudarStatus(c.id, e.target.value as StatusChamado);
                setOcupado(false);
              }}
              className="rounded-lg border px-2 py-2 text-sm"
              style={{ background: "var(--background)", borderColor: "var(--border)", color: "var(--foreground)" }}
            >
              {STATUS_CHAMADO.filter((s) => s !== "NOVO" || c.status === "NOVO" || !c.tarefa_id).map((s) => (
                <option key={s} value={s}>
                  {ROTULO_STATUS[s]}
                </option>
              ))}
            </select>
          ) : (
            <span className="text-xs font-semibold" style={{ color: "var(--muted)" }}>
              {ROTULO_STATUS[c.status]}
            </span>
          )}
          {c.texto_pronto ? (
            <button
              type="button"
              onClick={() => void copiar()}
              className="inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-bold shadow-sm"
              style={{ background: "var(--primary)", color: "var(--primary-foreground)" }}
            >
              <Copy className="h-4 w-4" />
              Copiar {nome}
            </button>
          ) : null}
          {c.texto_pronto && c.tipo ? (
            <button
              type="button"
              disabled={baixando}
              onClick={() => void baixar()}
              className="inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-bold disabled:opacity-60"
              style={{ borderColor: "var(--border)" }}
            >
              <Download className="h-4 w-4" />
              {prints.length ? `Baixar relato e prints (${prints.length})` : "Baixar relato"}
            </button>
          ) : null}
        </div>
      </div>

      {/* Sem o texto pronto (quem só conversa), o cartão mostra o que foi registrado. */}
      {c.texto_pronto ? null : (
        <div className="mt-3 space-y-1 text-sm leading-6">
          <p className="whitespace-pre-wrap break-words">{c.tipo ? "O que aconteceu" : "O que está errado"}: {c.errado}</p>
          <p className="whitespace-pre-wrap break-words">{c.tipo ? "O que você esperava" : "O que deveria ser"}: {c.esperado}</p>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs empty:hidden" style={{ color: "var(--muted)" }}>
        {c.texto_pronto ? (
          <button
            type="button"
            aria-expanded={aberto}
            onClick={() => setAberto((v) => !v)}
            className="inline-flex items-center gap-1 font-semibold"
            style={{ color: "var(--primary)" }}
          >
            <ChevronDown className={cn("h-4 w-4 transition", aberto && "rotate-180")} />
            {aberto ? "Fechar" : "Ver"} {nome}
          </button>
        ) : null}
        {onAbrirConversa ? (
          <button type="button" onClick={() => onAbrirConversa(c.conversa_id)} className="font-semibold" style={{ color: "var(--primary)" }}>
            Abrir conversa
          </button>
        ) : null}
        {c.uso ? <span>{resumoDoUso(c.uso, c.chamadosDaConversa)}</span> : null}
        {c.tarefa_id === null ? <span>Sem tarefa no painel</span> : null}
        {onMudarStatus && c.status !== "NOVO" ? <span>Status desde {dataHora(c.status_em)}</span> : null}
      </div>
      {aberto ? (
        <pre
          className="mt-3 max-h-96 overflow-auto whitespace-pre-wrap break-words rounded-xl border p-3 text-xs leading-5"
          style={{ background: "var(--background)", borderColor: "var(--border)" }}
        >
          {c.tipo ? textoInteiro : c.texto_pronto}
        </pre>
      ) : null}
    </article>
  );
}
