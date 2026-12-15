"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Banknote, CalendarClock, CalendarDays, CheckCircle2, Clock, Loader2, Plus, Scale, Search } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { SummaryCard } from "@/components/common/SummaryCard";
import { ResponsiveList, type Column } from "@/components/common/ResponsiveList";
import { NotasRecebidasQuadro } from "./components/NotasRecebidasQuadro";
import { SituacaoParcelaBadge, SituacaoTituloBadge, VencidoBadge } from "./components/SituacaoBadge";
import {
  BOTAO_CABECALHO,
  BOTAO_LIMPAR_FILTROS,
  BOTAO_SECUNDARIO,
  BOTAO_SUCESSO,
  CAMPO_FILTRO,
  CONTEXTO_CP,
  LINHA_SUCESSO,
  SECAO_FILTROS
} from "./lib/estilo";
import { RegistrarBaixaPainel } from "./components/RegistrarBaixaPainel";
import { parcelaBaixavel } from "./lib/baixas";
import { resumoLote, type ResultadoLote } from "./lib/aprovacao";
import { aprovarLote, decidirTitulo } from "./services/aprovacao.service";
import { useAuth } from "@/features/auth/AuthProvider";
import { hasPermissao } from "@/features/auth/usuarios.service";
import { formatCurrency } from "@/lib/formatters/currency";
import { formatDataCivil, hojeEmSaoPaulo } from "@/lib/formatters/date";
import { SITUACOES_TITULO, janelasDosCards, rotuloTipoDocumento } from "./lib/titulos";
import {
  lerEmpresas,
  listarParcelas,
  type Contadores,
  type EmpresaOpcao,
  type FiltrosLista,
  type LinhaParcela
} from "./services/titulos.service";

/**
 * Contas a Pagar → lista (10/12/2026, P3): uma linha por parcela, ordenada por vencimento, com os
 * cards Vencidos, Vence hoje, Próximos 3 dias e Aguardando aprovação. Os cards de vencimento contam
 * parcela aberta de título não cancelado nem quitado. P6: aprovação em lote. P7: pagamento de várias
 * parcelas marcadas e card Pendente de conferência. Etapa 2: quadro Notas recebidas (Focus).
 */

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

const filtrosVazios = (): FiltrosLista => ({ empresaId: "", situacao: "", vencimentoDe: "", vencimentoAte: "", busca: "", card: "" });

/** Linha aguardando aprovação: o roxo de antes, agora pela ResponsiveList (vale no tema escuro). */
const DESTAQUE_AGUARDANDO = {
  base: "color-mix(in srgb, #8b5cf6 9%, transparent)",
  hover: "color-mix(in srgb, #8b5cf6 16%, transparent)"
};

export function ContasPagarListaPage() {
  const router = useRouter();
  const { user } = useAuth();
  const podeLancar = hasPermissao(user, "contas_pagar.lancar");
  const podeAprovar = hasPermissao(user, "contas_pagar.aprovar");
  // P6: aprovação em lote (títulos aguardando aprovação marcados na lista).
  const [selecionados, setSelecionados] = useState<Set<number>>(new Set());
  const [aprovando, setAprovando] = useState(false);
  const [resultadoLote, setResultadoLote] = useState<ResultadoLote | null>(null);
  const [erroLote, setErroLote] = useState("");
  const [recarga, setRecarga] = useState(0);
  // P7: pagamento de várias parcelas (de um ou mais títulos aprovados, da mesma empresa) de uma vez.
  const podeBaixar = hasPermissao(user, "contas_pagar.baixar");
  const [parcelasMarcadas, setParcelasMarcadas] = useState<Set<number>>(new Set());
  const [pagando, setPagando] = useState(false);
  const [avisoPagamento, setAvisoPagamento] = useState("");

  const [filtros, setFiltros] = useState<FiltrosLista>(filtrosVazios());
  const [busca, setBusca] = useState("");
  const [linhas, setLinhas] = useState<LinhaParcela[]>([]);
  const [contadores, setContadores] = useState<Contadores>({ vencidos: 0, hoje: 0, proximos3: 0, aguardando: 0, aguardandoParcelas: 0, pendencias: 0 });
  const [erro, setErro] = useState("");
  const [carregado, setCarregado] = useState(false);
  const janelas = useMemo(() => janelasDosCards(hojeEmSaoPaulo()), []);
  const [empresas, setEmpresas] = useState<EmpresaOpcao[]>([]);

  useEffect(() => {
    let ativo = true;
    lerEmpresas().then((lista) => {
      if (ativo) setEmpresas(lista);
    });
    return () => {
      ativo = false;
    };
  }, []);

  // Busca por texto espera a pessoa parar de digitar.
  useEffect(() => {
    const t = setTimeout(() => setFiltros((f) => (f.busca === busca ? f : { ...f, busca })), 400);
    return () => clearTimeout(t);
  }, [busca]);

  useEffect(() => {
    let ativo = true;
    listarParcelas(filtros, janelas).then((r) => {
      if (!ativo) return;
      if (r.ok) {
        setLinhas(r.dado.linhas);
        setContadores(r.dado.contadores);
        setErro("");
      } else {
        setErro(r.erro);
      }
      setCarregado(true);
    });
    return () => {
      ativo = false;
    };
  }, [filtros, janelas, recarga]);

  const alternarSelecao = (tituloId: number) =>
    setSelecionados((s) => {
      const n = new Set(s);
      if (n.has(tituloId)) n.delete(tituloId);
      else n.add(tituloId);
      return n;
    });
  const aguardandoNaTela = [...new Set(linhas.filter((l) => l.titulo_situacao === "AGUARDANDO_APROVACAO").map((l) => l.titulo_id))];
  const parcelasAguardandoNaTela = linhas.filter((l) => l.titulo_situacao === "AGUARDANDO_APROVACAO").length;
  const marcadosNaTela = [...selecionados].filter((t) => aguardandoNaTela.includes(t));

  async function aprovarSelecionados() {
    if (marcadosNaTela.length === 0) return;
    setAprovando(true);
    setErroLote("");
    setResultadoLote(null);
    const r = await aprovarLote(marcadosNaTela);
    setAprovando(false);
    if (!r.ok) return setErroLote(r.erro);
    setResultadoLote(r.dado);
    setSelecionados(new Set());
    setRecarga((n) => n + 1);
  }

  // 14/12: aprovar um título pela própria linha (mesma RPC e regras da tela do título).
  const [aprovandoUm, setAprovandoUm] = useState<number | null>(null);
  async function aprovarUm(tituloId: number) {
    setAprovandoUm(tituloId);
    setErroLote("");
    setResultadoLote(null);
    const r = await decidirTitulo(tituloId, "APROVADO", "");
    setAprovandoUm(null);
    if (!r.ok) return setErroLote(`Título ${tituloId}: ${r.erro}`);
    setResultadoLote({ aprovados: [tituloId], recusados: [] });
    setSelecionados((s) => {
      const n = new Set(s);
      n.delete(tituloId);
      return n;
    });
    setRecarga((n) => n + 1);
  }

  const alternarParcela = (parcelaId: number) =>
    setParcelasMarcadas((s) => {
      const n = new Set(s);
      if (n.has(parcelaId)) n.delete(parcelaId);
      else n.add(parcelaId);
      return n;
    });
  const parcelasParaPagar = linhas.filter((l) => parcelasMarcadas.has(l.parcela_id) && parcelaBaixavel(l.titulo_situacao, l.parcela_situacao));
  const empresasMarcadas = new Set(parcelasParaPagar.map((l) => l.empresa_id));

  const alternarCard = (card: string) => setFiltros((f) => ({ ...f, card: f.card === card ? "" : card }));
  const total = linhas.reduce((s, l) => s + (l.parcela_situacao === "CANCELADA" ? 0 : l.valor_a_pagar), 0);
  const vencidaNaTela = (l: LinhaParcela) =>
    l.parcela_situacao === "ABERTA" && l.vencimento < janelas.hoje && l.titulo_situacao !== "CANCELADO";
  const mostrarSelecao = podeAprovar || podeBaixar;

  const colunas: Column<LinhaParcela>[] = [
    ...(mostrarSelecao
      ? [
          {
            header: "",
            cell: (l: LinhaParcela) => (
              <>
                {podeAprovar && l.titulo_situacao === "AGUARDANDO_APROVACAO" && (
                  <input type="checkbox" aria-label={`Selecionar título ${l.titulo_id}`} checked={selecionados.has(l.titulo_id)}
                    onChange={() => alternarSelecao(l.titulo_id)} className="h-4 w-4 accent-emerald-700" />
                )}
                {podeBaixar && parcelaBaixavel(l.titulo_situacao, l.parcela_situacao) && (
                  <input type="checkbox" aria-label={`Pagar título ${l.titulo_id} parcela ${l.parcela_numero}`} checked={parcelasMarcadas.has(l.parcela_id)}
                    onChange={() => alternarParcela(l.parcela_id)} className="h-4 w-4 accent-emerald-700" />
                )}
              </>
            )
          }
        ]
      : []),
    {
      header: "Vencimento",
      cell: (l) => (
        <span className={`whitespace-nowrap font-semibold ${vencidaNaTela(l) ? "text-red-600" : ""}`}>{formatDataCivil(l.vencimento)}</span>
      )
    },
    {
      header: "Fornecedor",
      cell: (l) => (
        <>
          <span className="font-semibold">{l.fornecedor_nome}</span>
          {l.fornecedor_codigo ? <span className="ml-1 text-xs text-slate-400">#{l.fornecedor_codigo}</span> : null}
        </>
      )
    },
    {
      header: "Documento",
      cell: (l) => (
        <>
          {rotuloTipoDocumento(l.tipo_documento)} {l.numero_documento ?? ""}{l.serie ? `/${l.serie}` : ""}
          <span className="block text-xs text-slate-500">título {l.titulo_id}</span>
        </>
      )
    },
    { header: "Parcela", cell: (l) => `${l.parcela_numero}/${l.parcelas_total}`, align: "center" },
    { header: "Valor", cell: (l) => <span className="whitespace-nowrap font-semibold">{formatCurrency(l.valor_a_pagar)}</span>, align: "right" },
    {
      header: "Situação",
      cell: (l) => (
        <div className="flex flex-col items-center gap-1">
          <SituacaoTituloBadge situacao={l.titulo_situacao} />
          {vencidaNaTela(l) ? <VencidoBadge /> : null}
          {l.parcela_situacao !== "ABERTA" ? <SituacaoParcelaBadge situacao={l.parcela_situacao} prefixo="Parcela" /> : null}
        </div>
      ),
      align: "center"
    },
    { header: "Empresa", cell: (l) => <span className="text-slate-600">{l.empresa_nome}</span> },
    ...(podeAprovar
      ? [
          {
            header: "Ações",
            align: "right" as const,
            cell: (l: LinhaParcela) =>
              l.titulo_situacao === "AGUARDANDO_APROVACAO" ? (
                <button type="button" disabled={aprovandoUm !== null || aprovando}
                  onClick={() => void aprovarUm(l.titulo_id)} className={LINHA_SUCESSO}>
                  {aprovandoUm === l.titulo_id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                  {l.parcelas_total > 1 ? "Aprovar título" : "Aprovar"}
                </button>
              ) : null
          }
        ]
      : [])
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Contas a Pagar"
        subtitle="Parcelas a pagar por vencimento. Clique na linha para abrir o título."
        context={CONTEXTO_CP}
        action={
          podeLancar ? (
            <Link href="/contas-a-pagar/novo" className={BOTAO_CABECALHO}>
              <Plus className="h-4 w-4" /> Novo título
            </Link>
          ) : undefined
        }
      />

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        <SummaryCard title="Vencidos" value={String(contadores.vencidos)} description={null} tone="danger" icon={AlertTriangle}
          onClick={() => alternarCard("vencidos")} ativo={filtros.card === "vencidos"} />
        <SummaryCard title="Vence hoje" value={String(contadores.hoje)} description={null} tone="warning" icon={CalendarClock}
          onClick={() => alternarCard("hoje")} ativo={filtros.card === "hoje"} />
        <SummaryCard title="Próximos 3 dias" value={String(contadores.proximos3)} description={null} tone="info" icon={CalendarDays}
          onClick={() => alternarCard("proximos3")} ativo={filtros.card === "proximos3"} />
        <SummaryCard title="Aguardando aprovação" value={String(contadores.aguardando)} tone="special" icon={Clock}
          description={contadores.aguardando > 0 ? `${plural(contadores.aguardando, "título", "títulos")} · ${plural(contadores.aguardandoParcelas, "parcela", "parcelas")}` : "títulos"}
          onClick={() => alternarCard("aguardando")} ativo={filtros.card === "aguardando"} />
        <SummaryCard title="Pendente de conferência" value={String(contadores.pendencias)} description={null} tone="warning" icon={Scale}
          onClick={() => alternarCard("pendencias")} ativo={filtros.card === "pendencias"} />
      </section>

      {podeLancar && <NotasRecebidasQuadro empresas={empresas} />}

      <section className={SECAO_FILTROS}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <label className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 sm:col-span-2">
            <Search className="h-4 w-4 shrink-0 text-[#0f9f9a]" />
            <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar fornecedor, CNPJ ou número"
              className="w-full bg-transparent text-sm text-slate-900 outline-none" />
          </label>
          <select value={filtros.empresaId} onChange={(e) => setFiltros({ ...filtros, empresaId: e.target.value })} className={CAMPO_FILTRO}>
            <option value="">Todas as empresas</option>
            {empresas.map((e) => (
              <option key={e.id} value={e.id}>{e.nome}</option>
            ))}
          </select>
          <select value={filtros.situacao} onChange={(e) => setFiltros({ ...filtros, situacao: e.target.value })} className={CAMPO_FILTRO}>
            <option value="">Todas as situações</option>
            {SITUACOES_TITULO.map((s) => (
              <option key={s.valor} value={s.valor}>{s.rotulo}</option>
            ))}
          </select>
          <div className="flex min-w-0 items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 sm:col-span-2 xl:col-span-3">
            <CalendarDays className="h-4 w-4 shrink-0 text-[#0f9f9a]" />
            <span className="shrink-0 text-xs font-semibold text-slate-500">De</span>
            <input type="date" value={filtros.vencimentoDe} onChange={(e) => setFiltros({ ...filtros, vencimentoDe: e.target.value })}
              className="w-full min-w-0 bg-transparent text-sm text-slate-900 outline-none" aria-label="De" />
            <span className="shrink-0 text-xs font-semibold text-slate-500">Até</span>
            <input type="date" value={filtros.vencimentoAte} onChange={(e) => setFiltros({ ...filtros, vencimentoAte: e.target.value })}
              className="w-full min-w-0 bg-transparent text-sm text-slate-900 outline-none" aria-label="Até" />
          </div>
          <button type="button" onClick={() => { setFiltros(filtrosVazios()); setBusca(""); }} className={BOTAO_LIMPAR_FILTROS}>
            Limpar filtros
          </button>
        </div>
      </section>

      {podeAprovar && aguardandoNaTela.length > 0 && (
        <div className="flex flex-col gap-3 rounded-2xl border border-violet-200 bg-violet-50 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-violet-900/60 dark:bg-violet-950/30">
          <p className="text-sm text-violet-900 dark:text-violet-200">
            <span className="font-semibold">
              {plural(aguardandoNaTela.length, "título aguardando", "títulos aguardando")} aprovação nesta lista
              {" "}({plural(parcelasAguardandoNaTela, "parcela", "parcelas")}).
            </span>{" "}
            As linhas estão em roxo: aprove cada título pelo botão Aprovar da linha, ou marque na primeira coluna e aprove de uma vez.
            Título que você lançou ou enviou volta recusado, sem atrapalhar os outros.
          </p>
          <div className="flex flex-wrap gap-2">
            {filtros.card !== "aguardando" && (
              <button type="button" onClick={() => setFiltros((f) => ({ ...f, card: "aguardando" }))} className={BOTAO_SECUNDARIO}>
                Mostrar só esses
              </button>
            )}
            <button type="button" onClick={() => setSelecionados(new Set(aguardandoNaTela))} className={BOTAO_SECUNDARIO}>
              Marcar todos
            </button>
            <button type="button" disabled={aprovando || marcadosNaTela.length === 0} onClick={aprovarSelecionados} className={`${BOTAO_SUCESSO} whitespace-nowrap`}>
              {aprovando ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              Aprovar selecionados ({marcadosNaTela.length})
            </button>
          </div>
        </div>
      )}
      {erroLote && <p className="text-sm font-medium text-red-600">{erroLote}</p>}
      {resultadoLote && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200">
          <p className="font-semibold">{resumoLote(resultadoLote)} A mercadoria dos aprovados ficou marcada como recebida.</p>
          {resultadoLote.recusados.length > 0 && (
            <ul className="mt-2 space-y-1 text-red-700">
              {resultadoLote.recusados.map((r) => (
                <li key={r.titulo_id}>Título {r.titulo_id}: {r.motivo}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {podeBaixar && parcelasParaPagar.length > 0 && !pagando && (
        <div className="flex flex-col gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-emerald-900/60 dark:bg-emerald-950/30">
          <p className="text-sm text-emerald-900 dark:text-emerald-200">
            {parcelasParaPagar.length} parcela(s) marcada(s) para pagar ·{" "}
            {formatCurrency(parcelasParaPagar.reduce((s, l) => s + l.valor_a_pagar, 0))}
            {empresasMarcadas.size > 1 ? " · marque parcelas de uma empresa só" : ""}
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setParcelasMarcadas(new Set())} className={BOTAO_SECUNDARIO}>
              Desmarcar
            </button>
            <button type="button" disabled={empresasMarcadas.size > 1} onClick={() => { setAvisoPagamento(""); setPagando(true); }} className={BOTAO_SUCESSO}>
              <Banknote className="h-4 w-4" /> Registrar pagamento ({parcelasParaPagar.length})
            </button>
          </div>
        </div>
      )}
      {pagando && (
        <RegistrarBaixaPainel
          parcelas={parcelasParaPagar}
          onCancelar={() => setPagando(false)}
          onFeito={(m) => {
            setPagando(false);
            setParcelasMarcadas(new Set());
            setAvisoPagamento(m);
            setRecarga((n) => n + 1);
          }}
        />
      )}
      {avisoPagamento && <p className="text-sm font-medium text-emerald-700">{avisoPagamento}</p>}

      {carregado && !erro ? (
        // Faixa de contagem, como a de cada seção da Carteira.
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold uppercase tracking-wide text-slate-700 dark:border-slate-800 dark:bg-slate-900/20 dark:text-slate-300">
          <span className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-[#0b2f4a] dark:bg-sky-400" />
            {linhas.length} parcela(s){filtros.card ? " · filtro do card ativo" : ""}
          </span>
          {linhas.length > 0 ? <span>{formatCurrency(total)}</span> : null}
        </div>
      ) : null}

      {erro ? (
        <p className="text-sm font-medium text-red-600">{erro}</p>
      ) : (
        <ResponsiveList<LinhaParcela>
          items={linhas}
          isLoading={!carregado}
          getKey={(l) => String(l.parcela_id)}
          columns={colunas}
          onRowClick={(l) => router.push(`/contas-a-pagar/${l.titulo_id}`)}
          getRowHighlight={(l) => (l.titulo_situacao === "AGUARDANDO_APROVACAO" && podeAprovar ? DESTAQUE_AGUARDANDO : null)}
          getRowClassName={(l) => (l.titulo_situacao === "CANCELADO" ? "opacity-50" : null)}
          emptyTitle="Nenhuma parcela encontrada."
          emptyDescription=""
          renderCard={(l) => (
            <article
              key={l.parcela_id}
              onClick={() => router.push(`/contas-a-pagar/${l.titulo_id}`)}
              className={`cursor-pointer rounded-2xl p-4 shadow-sm ${l.titulo_situacao === "CANCELADO" ? "opacity-50" : ""}`}
              style={{ background: "var(--card)", border: "1px solid var(--border)", color: "var(--foreground)" }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold">{l.fornecedor_nome}</p>
                  <p className="text-xs text-slate-500">
                    {rotuloTipoDocumento(l.tipo_documento)} {l.numero_documento ?? ""} · título {l.titulo_id} · {l.parcela_numero}/{l.parcelas_total}
                  </p>
                </div>
                <SituacaoTituloBadge situacao={l.titulo_situacao} />
              </div>
              <div className="mt-3 flex items-center justify-between text-sm">
                <span className={`font-semibold ${vencidaNaTela(l) ? "text-red-600" : ""}`}>{formatDataCivil(l.vencimento)}</span>
                <span className="font-bold">{formatCurrency(l.valor_a_pagar)}</span>
              </div>
              <p className="mt-1 text-xs text-slate-500">{l.empresa_nome}</p>
            </article>
          )}
        />
      )}
    </div>
  );
}
