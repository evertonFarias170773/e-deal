import type { CSSProperties } from "react";

/**
 * Padrão visual do Contas a Pagar (15/12/2026): as mesmas classes da Carteira
 * (features/contas-a-receber/ContasReceberPage.tsx) e da tabela padrão
 * (components/common/ResponsiveList.tsx), num lugar só, para todas as telas do
 * módulo (lista, Notas recebidas, título, Configurações) ficarem iguais ao resto
 * do Vibe. Só aparência: nenhuma regra mora aqui.
 */

/** Rótulo do cabeçalho azul-escuro (PageHeader) de todas as telas do módulo. */
export const CONTEXTO_CP = "Financeiro / Contas a Pagar";

/** Seção (caixa branca) — mesma da barra de filtros e das abas da Carteira. */
export const SECAO = "rounded-3xl border border-[#d7e5e8] bg-white p-5 shadow-sm";
export const SECAO_FILTROS = "rounded-3xl border border-[#d7e5e8] bg-white p-4 shadow-sm";
export const TITULO_SECAO = "text-lg font-semibold text-slate-950";

/** Campo da barra de filtros (filterClass da Carteira). */
export const CAMPO_FILTRO = "w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none";
export const BOTAO_LIMPAR_FILTROS =
  "w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50";

/** Abas (como as da Carteira). */
export const ABAS_CAIXA = "rounded-3xl border border-[#d7e5e8] bg-white p-2 shadow-sm";
export const aba = (ativa: boolean) =>
  `shrink-0 rounded-2xl px-4 py-2.5 text-sm font-semibold transition ${
    ativa ? "bg-[#0b2f4a] text-white" : "text-slate-600 hover:bg-slate-50"
  }`;

/** Tabela (mesma moldura, cabeçalho e linhas da ResponsiveList). */
export const TABELA_CAIXA = "overflow-x-auto rounded-2xl shadow-sm";
export const TABELA_CAIXA_ESTILO: CSSProperties = { background: "var(--card)", border: "1px solid var(--border)" };
export const TABELA = "w-full border-collapse text-sm";
export const CABECALHO_LINHA_ESTILO: CSSProperties = { background: "var(--background)" };
export const TH = "px-5 py-4 text-left text-xs font-semibold uppercase tracking-wide";
export const TH_ESTILO: CSSProperties = { color: "var(--muted)", borderBottom: "1px solid var(--border)" };
export const TD = "px-5 py-4 align-middle";
export const LINHA_ESTILO: CSSProperties = { borderBottom: "1px solid var(--border)", color: "var(--foreground)" };

/** Tabela compacta (dentro de uma seção, com campos editáveis). */
export const TH_COMPACTO = "px-3 py-3 text-left text-xs font-semibold uppercase tracking-wide";
export const TD_COMPACTO = "px-3 py-2.5 align-middle";

/** Botões de página. */
const BASE_BOTAO =
  "inline-flex items-center justify-center gap-1.5 rounded-2xl px-4 py-2.5 text-sm font-semibold shadow-sm transition disabled:cursor-not-allowed disabled:opacity-60";
export const BOTAO_PRIMARIO = `${BASE_BOTAO} bg-[#0b2f4a] text-white hover:bg-[#123f61]`;
export const BOTAO_SUCESSO = `${BASE_BOTAO} bg-emerald-600 text-white hover:bg-emerald-700`;
export const BOTAO_SECUNDARIO = `${BASE_BOTAO} border border-slate-200 bg-white text-slate-700 hover:bg-slate-50`;
export const BOTAO_PERIGO = `${BASE_BOTAO} border border-red-200 bg-white text-red-700 hover:bg-red-50`;

/** Botões de ação da linha (como o "Registrar" da Carteira). */
const BASE_LINHA =
  "inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-bold shadow-sm transition disabled:cursor-not-allowed disabled:opacity-60";
export const LINHA_PRIMARIO = `${BASE_LINHA} bg-[#0b2f4a] text-white hover:bg-[#123f61]`;
export const LINHA_SUCESSO = `${BASE_LINHA} bg-emerald-600 text-white hover:bg-emerald-700`;
export const LINHA_SECUNDARIO = `${BASE_LINHA} border border-slate-200 bg-white text-slate-700 hover:bg-slate-50`;
export const LINHA_PERIGO = `${BASE_LINHA} border border-red-200 bg-white text-red-700 hover:bg-red-50`;

/** Botão do cabeçalho azul-escuro (o "+ Nova proposta" de Pedidos). */
export const BOTAO_CABECALHO =
  "inline-flex items-center gap-1.5 rounded-2xl bg-[#0b2f4a] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#123f61]";
