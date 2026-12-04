"use client";

import { cobrancaEhRetrabalho, retrabalhoConfirmadoParaLista } from "@/lib/retrabalho";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { useAppToast } from "@/components/common/AppToast";
import { codecs } from "@/lib/url-state";
import { useUrlFilters } from "@/hooks/useUrlFilters";
import { useDebouncedInput } from "@/hooks/useDebouncedValue";
import { PageHeader } from "@/components/common/PageHeader";
import { ResponsiveList } from "@/components/common/ResponsiveList";
import { CobrancaActionsMenu } from "@/features/cobrancas/CobrancaActionsMenu";
import { CobrancaStatusBadge } from "@/features/cobrancas/CobrancaStatusBadge";
import { useCobrancas } from "@/features/cobrancas/CobrancasProvider";
import { AVISO_DE_CARGA_INCOMPLETA } from "@/features/cobrancas/lib/limite-da-carga";
import { MENSAGEM_CANCELADA_E_PAGA, SELO_CANCELADA_E_PAGA, ehCanceladaQueConstaPaga } from "@/features/cobrancas/lib/cancelada-que-consta-paga";
import {
  EMPRESAS_RECEBEDORAS_FIXAS,
  cobrancaMatchesSearch,
  getDataReferenciaCobranca,
  getDataHoraListaCobranca,
  getEmpresaExibicao,
  getEmpresaRecebedoraFixaById,
  getLocalDateKey,
  getLocalDateInSaoPaulo,
  getLocalMonthKey,
  getNumeroCobranca,
  getLiberacaoPedidoLabel,
  getLiberacaoPedidoStatus,
  getTipoCobrancaLabel,
  contaNoFaturamento,
  isCobrancaEFaturado,
  isFamiliaFaturado,
  isFilaPadrao,
  isPendenteAprovacao,
  montarTextoConferenciaOsIdeal
} from "@/features/cobrancas/cobrancas-utils";
import type { Cobranca } from "@/features/cobrancas/types";
import { formatCurrency } from "@/lib/formatters/currency";
import { formatDateTime } from "@/lib/formatters/date";
import { lerPartesDosPedidos, updatePagamentoV2Empresa } from "@/features/cobrancas/services/pagamentos-v2.service";
import { agruparPartesDoPedido, pedidosParaLerPartes, type LinhaComParte } from "@/features/cobrancas/lib/partes-do-pedido";
import { listVendedoresReais, type UsuarioVendedor } from "@/features/orcamentos/services/orcamentos.service";

const TIPOS_FILTRO = [
  "PENDENTES_APROVACAO",
  "CONFIRMADOS_DIA",
  "TODOS",
  "PIX",
  "BOLETO",
  "FATURADO",
  "CARTAO",
  "CANCELADO",
  "E-CREDITO",
  "RETRABALHO"
] as const;
const ABAS_CONFERENCIA = ["FILA", "CONFIRMADOS"] as const;

type TipoFiltro = (typeof TIPOS_FILTRO)[number];
type AbaConferencia = (typeof ABAS_CONFERENCIA)[number];

const filterClass = "rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none";
const tipoFiltroOptions: Array<{ value: TipoFiltro; label: string }> = [
  { value: "PENDENTES_APROVACAO", label: "Pendentes aprovação" },
  { value: "CONFIRMADOS_DIA", label: "Confirmados do dia" },
  { value: "PIX", label: "PIX" },
  { value: "BOLETO", label: "Boleto" },
  { value: "FATURADO", label: "Faturado" },
  { value: "CARTAO", label: "Cartão" },
  { value: "CANCELADO", label: "Cancelados" },
  { value: "E-CREDITO", label: "E-Crédito" },
  { value: "RETRABALHO", label: "Retrabalhos" },
  { value: "TODOS", label: "Todos os tipos" }
];



function isEmpresaValida(cobranca: Pick<Cobranca, "id_empresa">) {
  const idEmpresa = Number(cobranca.id_empresa);
  return Number.isFinite(idEmpresa) && idEmpresa !== 0;
}

// confirmado=true em pagamentos_v2 representa liberação operacional da cobrança para os próximos fluxos. Não significa criação de pedido de produção nem geração de OS física.
/**
 * Base dos três cards de faturamento (Confirmados do dia, Faturamento do mês e
 * do período) e das duas quebras por empresa. Um predicado só para os cinco.
 *
 * A exclusão de E-Amostra e E-Retrabalho entra AQUI, e não em cada card: são
 * cortesia, não receita. Mesmo critério de `public.fn_conta_no_faturamento`.
 * E-Permuta continua contando. O card "Pendentes de aprovação" NÃO passa por
 * aqui e segue mostrando os dois — ele conta o que espera decisão, não receita.
 */
function isBaseConfirmada(cobranca: Cobranca) {
  const status = (cobranca.status || "").trim().toUpperCase();

  if (status === "CANCELADO") return false;

  return (
    (status === "PAID" || status === "A_VENCER") &&
    cobranca.confirmado === true &&
    contaNoFaturamento(cobranca.tipo_cobranca)
  );
}

/**
 * Base PROPRIA da lista quando o tipo e "Retrabalhos" (19/10/2026): cobranca
 * E-RETRABALHO viva (`cobrancaEhRetrabalho`, `lib/retrabalho`), confirmada, PAID
 * ou A_VENCER. NAO passa por `isBaseConfirmada`, de proposito: aquela tira o
 * retrabalho porque e a base dos TOTAIS (cortesia nao e receita, 61a7b0f) — e os
 * totais continuam sem ele. So a LISTA da aba usa esta base, e so neste tipo.
 */
function isBaseRetrabalhoConfirmada(cobranca: Cobranca) {
  return retrabalhoConfirmadoParaLista(cobranca);
}

function isConfirmadoDia(cobranca: Cobranca) {
  if (!isBaseConfirmada(cobranca)) {
    return false;
  }
  // Usar data_confirmacao alinhado com a regra oficial da view
  const dateVal = cobranca.data_confirmacao;
  if (!dateVal) {
    return false;
  }
  const todayKey = getLocalDateInSaoPaulo(new Date());
  return getLocalDateInSaoPaulo(dateVal) === todayKey;
}

function getEmpresaLabelVisual(nome: string) {
  const upper = nome.toUpperCase();
  if (upper.includes("GRÁFICA") || upper.includes("GRAFICA EXPRESSA") || upper.includes("EIRELI")) {
    return "Ideal Gráfica";
  }
  if (upper.includes("BIRÔ") || upper.includes("BIRO")) {
    return "Ideal Birô";
  }
  if (upper.includes("E3") || upper.includes("BRINDES")) {
    return "E3 Brindes";
  }
  return nome;
}

function matchesTipoFiltro(
  cobranca: Cobranca,
  tipo: TipoFiltro,
  existingBoletoIdInts?: Set<number>,
  hasBoletoHistoryIdInts?: Set<number>
) {
  if (tipo === "PENDENTES_APROVACAO") {
    return isPendenteAprovacao(cobranca);
  }
if (tipo === "TODOS") {
    return true;
  }

  if (tipo === "PIX") {
    return cobranca.tipo_cobranca === "PIX";
  }

  if (tipo === "BOLETO") {
    return cobranca.tipo_cobranca === "BOLETO";
  }

  if (tipo === "FATURADO") {
    // Predicado canônico, o MESMO que `pagamentos-v2.service` usa no filtro de
    // banco (`FAMILIA_FATURADO_TIPOS`). Era uma cópia literal com os três
    // valores antigos: com os subtipos habilitados, o banco devolvia a
    // cobrança e esta linha a escondia — o filtro se contradizia sozinho.
    return isFamiliaFaturado(cobranca.tipo_cobranca);
  }

  if (tipo === "CANCELADO") {
    return cobranca.status === "CANCELADO";
  }

  if (tipo === "E-CREDITO") {
    return cobranca.tipo_cobranca === "E-CREDITO";
  }

  if (tipo === "RETRABALHO") {
    return cobrancaEhRetrabalho(cobranca);
  }

  if (tipo === "CARTAO") {
    return cobranca.tipo_cobranca === "CREDIT_CARD" || cobranca.tipo_cobranca === "CARD_PARCELADO";
  }

  return false;
}

/** "A", "A e B", "A, B e C" — para o rótulo do card de pendentes. */
function formatarListaPtBr(itens: string[]): string {
  if (itens.length <= 1) return itens[0] ?? "";
  return `${itens.slice(0, -1).join(", ")} e ${itens[itens.length - 1]}`;
}

function getInitialDates() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);

  const format = (d: Date) => {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  };

  return {
    start: format(firstDay),
    end: format(lastDay)
  };
}

/**
 * Selo vermelho da cobrança que foi cancelada e hoje consta como paga. Fica ao
 * lado do status para o financeiro ver ANTES de abrir o menu: a rota de
 * confirmar recusa essas cobranças, e o selo diz por quê.
 */
function SeloCanceladaEPaga({ cobranca }: { cobranca: Cobranca }) {
  if (!ehCanceladaQueConstaPaga(cobranca)) return null;
  return (
    <span
      data-cancelada-e-paga
      title={MENSAGEM_CANCELADA_E_PAGA}
      className="inline-flex items-center rounded-full border border-red-300 bg-red-50 px-2.5 py-0.5 text-[11px] font-bold leading-tight text-red-700"
    >
      {SELO_CANCELADA_E_PAGA}
    </span>
  );
}

type LinhaDaConferencia = LinhaComParte<Cobranca>;

/**
 * Selo do pagamento composto (04/12/2026, caso 26304): "Composto · parte N de M"
 * e se a parte já foi conferida. Vale nas duas abas.
 */
function SeloComposto({ linha }: { linha: LinhaDaConferencia }) {
  const parte = linha.parteDoComposto;
  if (!parte) return null;
  return (
    <span
      data-composto={`${parte.indice}/${parte.total}`}
      className="mt-1 inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-bold leading-tight"
      style={{ color: "var(--composto)", background: "var(--composto-fundo)", borderColor: "var(--composto-borda)" }}
    >
      Composto · parte {parte.indice} de {parte.total}
      <span className="font-medium">· {linha.confirmado === true ? "conferida" : "não conferida"}</span>
    </span>
  );
}

/** Resumo do pedido composto, na primeira linha do grupo: total, conferido e falta. */
function ResumoComposto({ linha }: { linha: LinhaDaConferencia }) {
  const parte = linha.parteDoComposto;
  if (!parte?.primeira) return null;
  const { resumo } = parte;
  return (
    <div data-composto-resumo className="mt-1 text-[11px] font-semibold leading-snug" style={{ color: "var(--composto)" }}>
      <p className="whitespace-nowrap">Pedido em {parte.total} partes · total {resumo.totalPedido == null ? "—" : formatCurrency(resumo.totalPedido)}</p>
      <p className="whitespace-nowrap">
        Conferido {formatCurrency(resumo.conferido)} ({resumo.partesConferidas} de {parte.total}) · falta{" "}
        {resumo.falta == null ? "—" : formatCurrency(resumo.falta)}
      </p>
    </div>
  );
}

export function CobrancasList() {
  const router = useRouter();
  const { cobrancasStats, source, refreshCobrancas, existingBoletoIdInts, hasBoletoHistoryIdInts, recarregandoEmSegundoPlano, statusCarga } = useCobrancas();
  const { showToast } = useAppToast();
  const initialDates = useMemo(() => getInitialDates(), []);

  // Filtros da tela na URL: sobrevivem a atualizar a página, sair e voltar, ao
  // histórico do navegador e a um link copiado. Tipo, empresa, vendedor e período
  // refazem a consulta no servidor; a busca por texto filtra em memória.
  // Padrão oficial: docs/technical/PADRAO-FILTROS-URL-NAVEGACAO.md
  const filtrosSchema = useMemo(
    () => ({
      q: { codec: codecs.texto(), default: "" },
      tipo: { codec: codecs.enumOf(TIPOS_FILTRO), default: "TODOS" as TipoFiltro },
      emp: { codec: codecs.texto(), default: "TODAS" },
      vend: { codec: codecs.texto(), default: "TODOS" },
      aba: { codec: codecs.enumOf(ABAS_CONFERENCIA), default: "FILA" as AbaConferencia },
      ini: { codec: codecs.dataIso(), default: initialDates.start },
      fim: { codec: codecs.dataIso(), default: initialDates.end }
    }),
    [initialDates]
  );

  // Sem pageKey: esta tela não tem paginação.
  const { filters, setFilter, setFilters } = useUrlFilters(filtrosSchema);

  // Nomes locais preservados: o restante da tela continua lendo estas variáveis.
  const tipo = filters.tipo;
  // O filtro de empresa trafega como ID numérico ("1", "2", "3") ou "TODAS".
  // Link legado com a chave textual antiga (ex.: `emp=E3_BRINDES`) cai para
  // "TODAS": o select não fica em branco e a consulta não recebe NaN.
  const empresa = getEmpresaRecebedoraFixaById(Number(filters.emp)) ? filters.emp : "TODAS";
  const vendedor = filters.vend;
  const statusFilter = filters.aba;
  const dataInicial = filters.ini;
  const dataFinal = filters.fim;

  // A busca filtra em memória, então continua respondendo a cada tecla; o que
  // espera a pausa é apenas a gravação na URL.
  const [search, setSearch] = useDebouncedInput(filters.q, (valor) => setFilter("q", valor));

  /**
   * Buscando um registro específico, o período atrapalha: quem digita o número
   * do pedido já sabe o que procura, e o pedido pode ser de outro mês (caso
   * real: 21341, confirmado em 27/08, invisível com o período em setembro).
   *
   * Lê `filters.q` (o valor DEBOUNCED, que já foi para a URL) e não `search`
   * (o imediato): é isto que dispara a consulta ampla, e ela não pode sair a
   * cada tecla. O filtro em memória continua usando `search` e respondendo na
   * hora.
   *
   * Três caracteres para não disparar a base inteira com uma letra solta.
   */
  const buscaAtiva = filters.q.trim().length >= 3;

  const [mesSelecionado, setMesSelecionado] = useState(getLocalMonthKey(new Date()));
  const [empresaEmEdicao, setEmpresaEmEdicao] = useState<Cobranca | null>(null);
  const [empresaDestinoId, setEmpresaDestinoId] = useState<number | null>(null);
  const [isSavingEmpresa, setIsSavingEmpresa] = useState(false);
  const [vendedores, setVendedores] = useState<UsuarioVendedor[]>([]);

  useEffect(() => {
    let active = true;
    void (async () => {
      const list = await listVendedoresReais();
      if (active) {
        setVendedores(list);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Recarregar cobranças com filtros aplicados no backend
  useEffect(() => {
    const getMesRangeLocal = (mes: string) => {
      const [y, m] = mes.split("-").map(Number);
      const lastDay = new Date(y, m, 0).getDate();
      return {
        inicio: `${mes}-01`,
        fim: `${mes}-${String(lastDay).padStart(2, "0")}`,
      };
    };
    const getTodaySPLocal = () => new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });

    // Com busca ativa a janela some: sem isso a linha procurada nem chega ao
    // navegador, e filtrar em memória não adianta. Custo medido em 11/09/2026:
    // 8.467 linhas, 6,8 MB de tabela, que o serviço já busca em lotes de 1.000
    // — e a lista renderizada segue limitada a 500.
    const fetchInicio = buscaAtiva
      ? undefined
      : [dataInicial, getMesRangeLocal(mesSelecionado).inicio, getTodaySPLocal()].sort()[0];
    const fetchFim = buscaAtiva
      ? undefined
      : [dataFinal, getMesRangeLocal(mesSelecionado).fim, getTodaySPLocal()].sort().reverse()[0];
    const idEmpresa = empresa === "TODAS" ? undefined : Number(empresa);

    void refreshCobrancas({
      fetchInicio,
      fetchFim,
      idEmpresa,
      atendente: vendedor,
      tipo
    });
  }, [dataInicial, dataFinal, mesSelecionado, empresa, vendedor, tipo, buscaAtiva, refreshCobrancas]);

  // Base filtrada em memória apenas pela busca por texto
  const filteredBase = useMemo(() => {
    return cobrancasStats.filter((cobranca) => {
      return cobrancaMatchesSearch(cobranca, search);
    });
  }, [cobrancasStats, search]);

  // 1. Confirmados do Dia (Card 2)
  // Os cards leem `cobrancasStats`, NAO `filteredBase`: sao totais do periodo e
  // nao podem mudar porque alguem digitou no campo de busca. O card de
  // pendentes ja fazia assim.
  const confirmadosDia = useMemo(() => {
    const todayKey = getLocalDateInSaoPaulo(new Date());
    const list = cobrancasStats.filter((c) => {
      if (!isBaseConfirmada(c)) return false;
      const dateVal = c.data_confirmacao;
      return dateVal && getLocalDateInSaoPaulo(dateVal) === todayKey;
    });
    return {
      count: list.length,
      total: list.reduce((sum, c) => sum + (c.valor ?? 0), 0)
    };
  }, [cobrancasStats]);

  // 2. Faturamento do Mês (Card 3)
  const faturamentoMes = useMemo(() => {
    const [y, m] = mesSelecionado.split("-").map(Number);
    const list = cobrancasStats.filter((c) => {
      if (!isBaseConfirmada(c)) return false;
      const dateVal = c.data_confirmacao;
      if (!dateVal) return false;
      const dateConfirmacaoStr = getLocalDateInSaoPaulo(dateVal);
      const [cy, cm] = dateConfirmacaoStr.split("-").map(Number);
      return cy === y && cm === m;
    });

    const groups = new Map<number, { id_empresa: number; empresa: string; total: number; quantidade: number }>([
      [1, { id_empresa: 1, empresa: "IDEAL GRÁFICA EXPRESSA EIRELI", total: 0, quantidade: 0 }],
      [2, { id_empresa: 2, empresa: "IDEAL BIRÔ SERV. GRAFICOS", total: 0, quantidade: 0 }],
      [3, { id_empresa: 3, empresa: "E3 BRINDES LTDA", total: 0, quantidade: 0 }],
    ]);
    list.forEach((c) => {
      const idEmpresa = Number(c.id_empresa);
      const current = groups.get(idEmpresa) ?? {
        id_empresa: idEmpresa,
        empresa: c.empresa || `Empresa ${idEmpresa}`,
        total: 0,
        quantidade: 0
      };
      current.total += c.valor ?? 0;
      current.quantidade += 1;
      groups.set(idEmpresa, current);
    });

    return {
      count: list.length,
      total: list.reduce((sum, c) => sum + (c.valor ?? 0), 0),
      porEmpresa: Array.from(groups.values()).sort((a, b) => a.id_empresa - b.id_empresa)
    };
  }, [cobrancasStats, mesSelecionado]);

  // 3. Faturamento do Período (Card 4)
  const faturamentoPeriodo = useMemo(() => {
    const list = cobrancasStats.filter((c) => {
      if (!isBaseConfirmada(c)) return false;
      const dateVal = c.data_confirmacao;
      if (!dateVal) return false;
      const dateConfirmacaoStr = getLocalDateInSaoPaulo(dateVal);
      return (
        (!dataInicial || dateConfirmacaoStr >= dataInicial) &&
        (!dataFinal || dateConfirmacaoStr <= dataFinal)
      );
    });

    const groups = new Map<number, { id_empresa: number; empresa: string; total: number; quantidade: number }>([
      [1, { id_empresa: 1, empresa: "IDEAL GRÁFICA EXPRESSA EIRELI", total: 0, quantidade: 0 }],
      [2, { id_empresa: 2, empresa: "IDEAL BIRÔ SERV. GRAFICOS", total: 0, quantidade: 0 }],
      [3, { id_empresa: 3, empresa: "E3 BRINDES LTDA", total: 0, quantidade: 0 }],
    ]);
    list.forEach((c) => {
      const idEmpresa = Number(c.id_empresa);
      const current = groups.get(idEmpresa) ?? {
        id_empresa: idEmpresa,
        empresa: c.empresa || `Empresa ${idEmpresa}`,
        total: 0,
        quantidade: 0
      };
      current.total += c.valor ?? 0;
      current.quantidade += 1;
      groups.set(idEmpresa, current);
    });

    return {
      count: list.length,
      total: list.reduce((sum, c) => sum + (c.valor ?? 0), 0),
      porEmpresa: Array.from(groups.values()).sort((a, b) => a.id_empresa - b.id_empresa)
    };
  }, [cobrancasStats, dataInicial, dataFinal]);

  // Unifica viewDashboard usando os cálculos em memória
  const viewDashboard = {
    isLoading: false,
    error: null,
    confirmadosDia,
    faturamentoMes: { count: faturamentoMes.count, total: faturamentoMes.total },
    faturamentoPorEmpresaMes: faturamentoMes.porEmpresa,
    faturamentoPeriodo: { count: faturamentoPeriodo.count, total: faturamentoPeriodo.total },
    faturamentoPorEmpresaPeriodo: faturamentoPeriodo.porEmpresa
  };

  // Pendentes de aprovação calculados do array in-memory (não cobertos pela view)
  const pendentesResumo = useMemo(() => {
    const pendentes = cobrancasStats.filter(isPendenteAprovacao);
    // O card é agregado, então o rótulo sai dos tipos que ESTÃO na fila. Era
    // fixo em "E-Faturado" e mentia desde que os subtipos passaram a ser
    // criados: uma fila só de E-Amostra continuava anunciando E-Faturado.
    const rotulos = Array.from(
      new Set(pendentes.map((c) => getTipoCobrancaLabel(c.tipo_cobranca)))
    ).sort();
    return {
      count: pendentes.length,
      total: pendentes.reduce((s, c) => s + (c.valor ?? 0), 0),
      rotulos,
    };
  }, [cobrancasStats]);

  const tipoOptions = useMemo(() => tipoFiltroOptions, []);

  const empresaOptions = useMemo(() => {
    const entries = new Map<string, string>();

    cobrancasStats.filter(isEmpresaValida).forEach((cobranca) => {
      // O value é o ID numérico — é ele que vai para a URL e para a consulta
      // (`.eq("id_empresa", ...)`). O nome amigável fica só como rótulo.
      // Antes o value era a chave textual (`E3_BRINDES`), que virava NaN em
      // Number(empresa) e fazia o filtro ser descartado silenciosamente.
      const idEmpresa = Number(cobranca.id_empresa);
      const fixa = getEmpresaRecebedoraFixaById(idEmpresa);
      if (!fixa) {
        return; // ID fora do catálogo oficial não vira opção
      }

      const value = String(idEmpresa);
      if (entries.has(value)) {
        return;
      }

      // Rótulo derivado do ID (não do texto do registro), para não variar
      // conforme a primeira cobrança encontrada.
      entries.set(value, getEmpresaExibicao({ id_empresa: idEmpresa, empresa: fixa.nome }));
    });

    return Array.from(entries.entries())
      .sort((a, b) => a[1].localeCompare(b[1], "pt-BR"))
      .map(([value, label]) => ({ value, label }));
  }, [cobrancasStats]);



  const visibleCobrancas = useMemo(() => {
    const base =
      tipo === "PENDENTES_APROVACAO"
        ? filteredBase.filter((c) => isPendenteAprovacao(c))
        : tipo === "CONFIRMADOS_DIA"
          ? filteredBase.filter(isConfirmadoDia)
            : tipo === "CANCELADO"
              ? filteredBase.filter((c) => c.status === "CANCELADO")
              : tipo === "RETRABALHO"
                // Base propria (ver `isBaseRetrabalhoConfirmada`): os totais nao mudam.
                ? filteredBase.filter(isBaseRetrabalhoConfirmada)
              : statusFilter === "CONFIRMADOS"
                ? filteredBase.filter(isBaseConfirmada)
                : tipo === "TODOS"
                  ? filteredBase.filter(isFilaPadrao)
                  : filteredBase.filter(isBaseConfirmada);

    return base
      .filter((cobranca) => {
        const matchesTipo =
          tipo === "TODOS" || tipo === "PENDENTES_APROVACAO" || tipo === "CONFIRMADOS_DIA" || tipo === "CANCELADO"
            ? true
            : matchesTipoFiltro(cobranca, tipo, existingBoletoIdInts, hasBoletoHistoryIdInts);
        
        const dateConfirmacaoStr = getLocalDateInSaoPaulo(cobranca.data_confirmacao);
        // Busca ativa ignora o período — ver `buscaAtiva`. Os cards NÃO passam
        // por aqui e seguem presos ao período, como devem.
        const matchesPeriodo =
          buscaAtiva ||
          statusFilter !== "CONFIRMADOS" ||
          ((!dataInicial || dateConfirmacaoStr >= dataInicial) && (!dataFinal || dateConfirmacaoStr <= dataFinal));

        return matchesTipo && matchesPeriodo;
      })
      .slice(0, 500);
  }, [filteredBase, tipo, statusFilter, existingBoletoIdInts, hasBoletoHistoryIdInts, dataInicial, dataFinal, buscaAtiva]);

  // Pagamento composto (04/12/2026, caso 26304): as partes de cada pedido da
  // lista, de qualquer status, filtro ou período, lidas à parte. Só leitura.
  const pedidosDaLista = useMemo(() => pedidosParaLerPartes(visibleCobrancas), [visibleCobrancas]);
  const chavePedidosDaLista = pedidosDaLista.join(",");
  const [partesLidas, setPartesLidas] = useState<{ partes: Cobranca[]; totais: Record<number, number> }>({ partes: [], totais: {} });
  useEffect(() => {
    if (source !== "supabase" || !chavePedidosDaLista) return;
    let ativo = true;
    void lerPartesDosPedidos(chavePedidosDaLista.split(",").map(Number)).then((lidas) => {
      if (ativo && lidas) setPartesLidas(lidas);
    });
    return () => {
      ativo = false;
    };
    // cobrancasStats: a recarga depois de conferir relê as partes.
  }, [chavePedidosDaLista, source, cobrancasStats]);

  const linhasDaLista = useMemo<LinhaDaConferencia[]>(() => {
    const pedidos = new Set(pedidosDaLista);
    const daCarga = cobrancasStats.filter((c) => pedidos.has(Number(c.id_int)));
    // A parte lida à parte não passou pelo enriquecimento da carga: o cliente
    // vem de uma linha do mesmo pedido.
    const modelo = new Map<number, Cobranca>();
    daCarga.forEach((c) => {
      if (!modelo.has(Number(c.id_int))) modelo.set(Number(c.id_int), c);
    });
    const lidas = partesLidas.partes
      .filter((p) => pedidos.has(Number(p.id_int)))
      .map((p) => {
        const m = modelo.get(Number(p.id_int));
        return m
          ? {
              ...p,
              cliente_principal_id: p.cliente_principal_id ?? m.cliente_principal_id,
              cliente_principal_nome: p.cliente_principal_nome || m.cliente_principal_nome,
              socio_pagador_nome: p.socio_pagador_nome ?? m.socio_pagador_nome
            }
          : p;
      });
    // Uma parte só vale como parte se a leitura à parte a trouxe viva; sem
    // leitura (falha ou ainda carregando), vale o que a carga tem.
    const idsLidos = new Set(partesLidas.partes.map((p) => Number(p.id_int)));
    const daCargaValida = daCarga.filter((c) => !idsLidos.has(Number(c.id_int)) || lidas.some((p) => p.id === c.id));
    return agruparPartesDoPedido(visibleCobrancas, [...daCargaValida, ...lidas], partesLidas.totais);
  }, [visibleCobrancas, cobrancasStats, partesLidas, pedidosDaLista]);

  const empresaDestinoSelecionada = empresaDestinoId ? getEmpresaRecebedoraFixaById(empresaDestinoId) ?? null : null;

  function abrirEdicaoEmpresa(cobranca: Cobranca) {
    if (source !== "supabase" || !isPendenteAprovacao(cobranca)) {
      return;
    }

    setEmpresaEmEdicao(cobranca);
    setEmpresaDestinoId(cobranca.id_empresa > 0 ? cobranca.id_empresa : null);
  }

  function fecharEdicaoEmpresa() {
    if (isSavingEmpresa) {
      return;
    }

    setEmpresaEmEdicao(null);
    setEmpresaDestinoId(null);
  }

  async function confirmarEdicaoEmpresa() {
    if (!empresaEmEdicao || !empresaDestinoSelecionada || source !== "supabase") {
      return;
    }

    setIsSavingEmpresa(true);

    try {
      const result = await updatePagamentoV2Empresa(empresaEmEdicao.id, {
        id_empresa: empresaDestinoSelecionada.id,
        empresa: empresaDestinoSelecionada.nome
      });

      if (!result.success) {
        throw new Error(result.errorMessage || "Nao foi possivel atualizar a empresa.");
      }

      const refreshed = await refreshCobrancas();
      if (refreshed.source !== "supabase") {
        throw new Error("A empresa foi salva, mas a tela nao conseguiu recarregar os dados reais.");
      }

      showToast({ type: "success", title: "Empresa atualizada com sucesso." });
      fecharEdicaoEmpresa();
    } catch (error) {
      showToast({
        type: "error",
        title: error instanceof Error ? error.message : "Nao foi possivel atualizar a empresa."
      });
    } finally {
      setIsSavingEmpresa(false);
    }
  }

  /**
   * Copia o resumo da cobrança para colar no sistema antigo. Roda no próprio
   * clique do link (sem preventDefault) para que a escrita na área de
   * transferência ainda conte como gesto do usuário e a OS continue abrindo em
   * outra aba como sempre abriu.
   */
  function copiarResumoParaOsIdeal(cobranca: Cobranca) {
    const texto = montarTextoConferenciaOsIdeal(cobranca);

    if (!navigator.clipboard) {
      showToast({ type: "warning", title: "Copie o texto manualmente", description: texto });
      return;
    }

    void navigator.clipboard
      .writeText(texto)
      .then(() => showToast({ type: "success", title: "Texto copiado para colar na OS", description: texto }))
      .catch(() => showToast({ type: "warning", title: "Copie o texto manualmente", description: texto }));
  }

  function renderEmpresaEditavel(cobranca: Cobranca) {
    const label = getEmpresaExibicao(cobranca);
    const editavel = source === "supabase" && isPendenteAprovacao(cobranca);

    if (!editavel) {
      return <span className="font-medium text-slate-900">{label}</span>;
    }

    return (
      <button
        type="button"
        onClick={() => abrirEdicaoEmpresa(cobranca)}
        className="text-left font-semibold text-[#0b2f4a] underline decoration-dotted underline-offset-4 transition hover:text-[#123f61]"
      >
        {label}
      </button>
    );
  }

  useEffect(() => {
    if (process.env.NODE_ENV === "production") {
      return;
    }

    console.info("[ConferenciaPagamentos][Cards]", {
      source,
      totalRegistrosList: cobrancasStats.length,
      viewIsLoading: viewDashboard.isLoading,
      viewError: viewDashboard.error,
      pendentesResumo,
      confirmadosDia: viewDashboard.confirmadosDia,
      faturamentoMes: viewDashboard.faturamentoMes,
      faturamentoPeriodo: viewDashboard.faturamentoPeriodo,
      faturamentoPorEmpresaMes: viewDashboard.faturamentoPorEmpresaMes,
      mesSelecionado
    });
  }, [
    cobrancasStats.length,
    mesSelecionado,
    pendentesResumo,
    source,
    viewDashboard.confirmadosDia,
    viewDashboard.error,
    viewDashboard.faturamentoMes,
    viewDashboard.faturamentoPeriodo,
    viewDashboard.faturamentoPorEmpresaMes,
    viewDashboard.isLoading
  ]);

  return (
    <div data-cobrancas-source={source} className="space-y-6">
      <PageHeader
        title="Conferência de pagamentos"
        subtitle="Fila de conferência, aprovação e acompanhamento das cobranças geradas no ERP."
        context="Financeiro / Conferência de pagamentos"
        action={(
          <button
            type="button"
            onClick={() => router.push("/orcamentos")}
            className="btn-primary rounded-2xl px-4 py-2.5 text-sm font-semibold shadow-sm"
          >
            Abrir propostas
          </button>
        )}
      />

      <section className="grid gap-4 grid-cols-1 md:grid-cols-2 xl:grid-cols-4">
        <ConferenceStatCard
          title="Pendentes de aprovação"
          count={pendentesResumo.count}
          total={pendentesResumo.total}
          helper={
            pendentesResumo.rotulos.length
              ? `${formatarListaPtBr(pendentesResumo.rotulos)} aguardando validação financeira.`
              : "Nenhum faturamento aguardando validação financeira."
          }
          tone="warning"
          isActive={tipo === "PENDENTES_APROVACAO"}
          onClick={() => setFilters({ tipo: "PENDENTES_APROVACAO", aba: "FILA" })}
        />

        <ConferenceStatCard
          title="Confirmados do dia"
          count={viewDashboard.confirmadosDia.count}
          total={viewDashboard.confirmadosDia.total}
          helper="data_confirmacao = hoje em America/Sao_Paulo."
          tone="success"
          isActive={tipo === "CONFIRMADOS_DIA"}
          onClick={() => setFilters({ tipo: "CONFIRMADOS_DIA", aba: "CONFIRMADOS" })}
        />

        <section className="rounded-2xl border border-slate-200/60 p-4 shadow-sm bg-white flex flex-col justify-between">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Faturamento do período</p>
              <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
                {viewDashboard.isLoading ? "..." : formatCurrency(viewDashboard.faturamentoMes.total)}
              </p>
            </div>
            <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-700 select-none">
              {mesSelecionado}
            </span>
          </div>

          <div className="mt-2.5 space-y-1">
            {viewDashboard.faturamentoPorEmpresaMes.map((item) => {
              return (
                <div key={item.id_empresa} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50/50 px-3 py-1">
                  <p className="truncate text-[11px] font-semibold text-slate-700">{getEmpresaLabelVisual(item.empresa)}</p>
                  <p className="shrink-0 text-[11px] font-semibold text-slate-900">{formatCurrency(item.total)}</p>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200/60 p-4 shadow-sm bg-white flex flex-col justify-between">
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Faturamento por Período</p>
              <p className="text-base font-bold text-slate-900">
                {viewDashboard.isLoading ? "..." : formatCurrency(viewDashboard.faturamentoPeriodo.total)}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={dataInicial}
                onChange={(e) => setFilter("ini", e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50/50 px-1.5 py-1 text-[10px] text-slate-700 outline-none w-full"
              />
              <span className="text-[10px] text-slate-400">a</span>
              <input
                type="date"
                value={dataFinal}
                onChange={(e) => setFilter("fim", e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50/50 px-1.5 py-1 text-[10px] text-slate-700 outline-none w-full"
              />
            </div>
          </div>

          <div className="mt-2.5 space-y-1">
            {viewDashboard.faturamentoPorEmpresaPeriodo.map((item) => {
              return (
                <div key={item.id_empresa} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50/50 px-3 py-1">
                  <p className="truncate text-[11px] font-semibold text-slate-700">{getEmpresaLabelVisual(item.empresa)}</p>
                  <p className="shrink-0 text-[11px] font-semibold text-slate-900">{formatCurrency(item.total)}</p>
                </div>
              );
            })}
          </div>
        </section>
      </section>

      {viewDashboard.error ? (
        <section className="rounded-3xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">Não foi possível carregar os indicadores financeiros</p>
          <p className="mt-1">
            Erro ao consultar <code>view_pagamentos_pagos_v2</code>: {viewDashboard.error}.
            Os totais dos cards podem estar desatualizados.
          </p>
        </section>
      ) : null}

      {statusCarga === "INCOMPLETA" ? (
        <p
          data-carga-incompleta
          role="status"
          className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-800"
        >
          {AVISO_DE_CARGA_INCOMPLETA}
        </p>
      ) : null}

      <div className="flex gap-2 border-b border-slate-200 pb-1">
        <button
          type="button"
          onClick={() => setFilters({ aba: "FILA", tipo: "TODOS" })}
          className={[
            "rounded-t-2xl px-5 py-2 text-sm font-semibold transition-all",
            statusFilter === "FILA"
              ? "border-b-2 border-[#0b2f4a] text-[#0b2f4a]"
              : "text-slate-500 hover:text-slate-800"
          ].join(" ")}
        >
          Fila de Conferência
        </button>
        <button
          type="button"
          onClick={() => setFilters({ aba: "CONFIRMADOS", tipo: "TODOS" })}
          className={[
            "rounded-t-2xl px-5 py-2 text-sm font-semibold transition-all",
            statusFilter === "CONFIRMADOS"
              ? "border-b-2 border-[#0b2f4a] text-[#0b2f4a]"
              : "text-slate-500 hover:text-slate-800"
          ].join(" ")}
        >
          Cobranças Confirmadas
        </button>
        {recarregandoEmSegundoPlano ? (
          <span
            data-recarga-em-segundo-plano
            role="status"
            aria-live="polite"
            className="ml-auto flex items-center gap-2 self-center pr-1 text-xs font-medium text-slate-500"
          >
            <span className="h-3 w-3 animate-spin rounded-full border-2 border-slate-300 border-t-[#0f9f9a]" aria-hidden="true" />
            Atualizando a lista...
          </span>
        ) : null}
      </div>

      <section className="rounded-3xl border border-[#d7e5e8] bg-white p-4 shadow-sm">
        <div className="flex flex-wrap gap-3 items-stretch">
          <label className="flex flex-1 min-w-[280px] items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
            <Search className="h-4 w-4 text-[#0f9f9a]" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="w-full bg-transparent text-sm text-slate-900 outline-none"
              placeholder="Buscar por número, cliente, ID, documento ou empresa"
            />
          </label>

          <select
            value={tipo}
            onChange={(event) => {
              const val = event.target.value as TipoFiltro;
              // Tipo e aba mudam na mesma escrita: uma URL só, sem passo intermediário.
              if (val === "PENDENTES_APROVACAO") {
                setFilters({ tipo: val, aba: "FILA" });
              } else if (val !== "TODOS") {
                setFilters({ tipo: val, aba: "CONFIRMADOS" });
              } else {
                setFilter("tipo", val);
              }
            }}
            className={filterClass}
          >
            {tipoOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>

          <select value={empresa} onChange={(event) => setFilter("emp", event.target.value)} className={filterClass}>
            <option value="TODAS">Todas empresas</option>
            {empresaOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>

          <select value={vendedor} onChange={(event) => setFilter("vend", event.target.value)} className={filterClass}>
            <option value="TODOS">Todos os vendedores</option>
            {vendedores.map((v) => (
              <option key={v.user_id} value={v.nome_usuario}>
                {v.nome_usuario}
              </option>
            ))}
          </select>

          {statusFilter === "CONFIRMADOS" && (
            <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2">
              <span className="text-xs text-slate-500 font-medium">Período:</span>
              <input
                type="date"
                value={dataInicial}
                onChange={(e) => setFilter("ini", e.target.value)}
                className="bg-transparent text-sm text-slate-700 outline-none w-[130px]"
              />
              <span className="text-xs text-slate-400">a</span>
              <input
                type="date"
                value={dataFinal}
                onChange={(e) => setFilter("fim", e.target.value)}
                className="bg-transparent text-sm text-slate-700 outline-none w-[130px]"
              />
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              // Volta todos os filtros ao padrão, o que os remove da URL.
              setFilters({
                q: "",
                tipo: "TODOS",
                emp: "TODAS",
                vend: "TODOS",
                aba: "FILA",
                ini: initialDates.start,
                fim: initialDates.end
              });
              setSearch("");
            }}
            className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Limpar filtros
          </button>
        </div>
      </section>

      {/* O usuário precisa saber que o período saiu de cena nesta busca — senão
          acha que o filtro sumiu ou que a tela está errada. */}
      {buscaAtiva ? (
        <p className="-mt-2 flex items-center gap-2 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs text-sky-900">
          <Search className="h-3.5 w-3.5 shrink-0" />
          <span>
            Buscando <strong>{filters.q.trim()}</strong> em todo o período. Os cards acima continuam
            somando apenas o período selecionado. Limpe a busca para voltar a filtrar por data.
          </span>
        </p>
      ) : null}

      <ResponsiveList<LinhaDaConferencia>
        items={linhasDaLista}
        getKey={(cobranca) => cobranca.id}
        emptyTitle="Nenhuma cobrança encontrada"
        emptyDescription="Nenhum resultado com os filtros atuais. Ajuste a fila, os filtros ou a busca."
        // Destaque de E-Faturado — vale nas duas abas (Fila e Confirmadas),
        // em qualquer empresa, e não interfere em filtros nem em ações.
        getRowHighlight={(cobranca) =>
          isCobrancaEFaturado(cobranca.tipo_cobranca)
            ? { base: "var(--row-highlight)", hover: "var(--row-highlight-hover)" }
            : null
        }
        // Pagamento composto: barra e bordas do grupo na cor própria; a parte
        // que não está nesta aba fica esmaecida.
        getRowClassName={(linha) => (linha.parteDoComposto?.esmaecida ? "opacity-50" : null)}
        getRowStyle={(linha) => {
          const parte = linha.parteDoComposto;
          if (!parte) return null;
          return {
            boxShadow: "inset 4px 0 0 var(--composto)",
            ...(parte.primeira ? { borderTop: "2px solid var(--composto-borda)" } : {}),
            ...(parte.ultima ? { borderBottom: "2px solid var(--composto-borda)" } : {})
          };
        }}
        columns={[
          {
            header: "N°",
            cell: (cobranca) => (
              <div>
                <p className="font-semibold text-slate-950">{getNumeroCobranca(cobranca)}</p>
                <p className="text-xs text-slate-500">OS {cobranca.os_ideal || "—"}</p>
                <SeloComposto linha={cobranca} />
              </div>
            )
          },
          {
            header: "Cliente",
            cell: (cobranca) => (
              // CNPJ sai do subtitulo e vai para o `title`: a conferencia visual
              // continua a um hover, e o subtitulo fica livre para o socio
              // pagador. `cobranca.documento` segue intocado no indice de busca.
              <div title={cobranca.documento ? `Documento: ${cobranca.documento}` : undefined}>
                <p className="font-medium text-slate-900">
                  {(cobranca.cliente_principal_id ?? cobranca.id_cliente)
                    ? `${cobranca.cliente_principal_id ?? cobranca.id_cliente} - `
                    : ""}
                  {cobranca.cliente_principal_nome || cobranca.cliente}
                </p>
                {cobranca.socio_pagador_nome && (
                  <p className="text-xs font-medium text-indigo-700">
                    Sócio pagador: {cobranca.socio_pagador_nome}
                  </p>
                )}
                <ResumoComposto linha={cobranca} />
              </div>
            )
          },
          {
            header: "Status",
            cell: (cobranca) => (
              <div className="flex flex-col items-center gap-1">
                <CobrancaStatusBadge cobranca={cobranca} />
                <SeloCanceladaEPaga cobranca={cobranca} />
              </div>
            ),
            align: "center"
          },
          { header: "Empresa", cell: (cobranca) => renderEmpresaEditavel(cobranca) },
          { header: "Valor", cell: (cobranca) => formatCurrency(cobranca.valor), align: "right" },
          { header: "Tipo", cell: (cobranca) => getTipoCobrancaLabel(cobranca.tipo_cobranca) },
          {
            header: statusFilter === "CONFIRMADOS" ? "Confirmação" : "Data/Hora",
            cell: (cobranca) => {
              if (statusFilter === "CONFIRMADOS") {
                const dateVal = cobranca.data_confirmacao;
                const operador = cobranca.confirmado_por || "";
                return (
                  <div>
                    <p className="font-semibold text-slate-950">{dateVal ? formatDateTime(dateVal) : "—"}</p>
                    {operador && <p className="text-xs text-slate-500">{operador}</p>}
                  </div>
                );
              }
              const reference = getDataHoraListaCobranca(cobranca) || cobranca.created_at;
              return <span>{formatDateTime(reference)}</span>;
            }
          },
          {
            header: "Ações",
            cell: (cobranca) => (
              <div className="flex items-center justify-end gap-2">
                {cobranca.os_ideal && (
                  <a
                    href={`https://www.ingressoideal.com.br/sistema/restrito/DetalhePedido.aspx?pedido=${encodeURIComponent(String(cobranca.os_ideal))}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => copiarResumoParaOsIdeal(cobranca)}
                    className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
                    title="Abre a OS no sistema antigo e copia o resumo da cobrança"
                  >
                    OS Ideal
                  </a>
                )}
                <CobrancaActionsMenu cobranca={cobranca} />
              </div>
            ),
            align: "right"
          }
        ]}
        renderCard={(cobranca) => (
          <article
            key={cobranca.id}
            // `bg-white` sai do card destacado de propósito: a regra
            // `.dark article.rounded-3xl.bg-white` do globals.css usa !important
            // e venceria o style inline no tema escuro.
            className={`rounded-3xl border border-[#d7e5e8] p-5 shadow-sm ${isCobrancaEFaturado(cobranca.tipo_cobranca) ? "" : "bg-white"} ${cobranca.parteDoComposto?.esmaecida ? "opacity-50" : ""}`}
            style={{
              ...(isCobrancaEFaturado(cobranca.tipo_cobranca) ? { background: "var(--row-highlight)" } : {}),
              ...(cobranca.parteDoComposto ? { boxShadow: "inset 4px 0 0 var(--composto)" } : {})
            }}
          >
            <div className="flex items-start justify-between gap-3">
              <div title={cobranca.documento ? `Documento: ${cobranca.documento}` : undefined}>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{getNumeroCobranca(cobranca)}</p>
                <h3 className="mt-2 font-semibold text-slate-950">
                  {(cobranca.cliente_principal_id ?? cobranca.id_cliente)
                    ? `${cobranca.cliente_principal_id ?? cobranca.id_cliente} - `
                    : ""}
                  {cobranca.cliente_principal_nome || cobranca.cliente}
                </h3>
                {/* Mesmo padrao da tabela (card do mobile). */}
                {cobranca.socio_pagador_nome && (
                  <p className="mt-1 text-xs font-medium text-indigo-700">
                    Sócio pagador: {cobranca.socio_pagador_nome}
                  </p>
                )}
                <SeloComposto linha={cobranca} />
                <ResumoComposto linha={cobranca} />
              </div>
              <div className="flex flex-col items-end gap-1">
                <CobrancaStatusBadge cobranca={cobranca} />
                <SeloCanceladaEPaga cobranca={cobranca} />
              </div>
            </div>

            <div className="mt-4 grid gap-2 text-sm text-slate-600">
              <p>Empresa: {renderEmpresaEditavel(cobranca)}</p>
              <p>Valor: <strong className="text-slate-900">{formatCurrency(cobranca.valor)}</strong></p>
              <p>Tipo: {getTipoCobrancaLabel(cobranca.tipo_cobranca)}</p>
              {statusFilter === "CONFIRMADOS" ? (
                <>
                  <p>Confirmação: <strong className="text-slate-900">{cobranca.data_confirmacao ? formatDateTime(cobranca.data_confirmacao) : "—"}</strong></p>
                  {cobranca.confirmado_por && <p>Confirmado por: <strong className="text-slate-900">{cobranca.confirmado_por}</strong></p>}
                </>
              ) : (
                <p>Data/Hora: {formatDateTime(getDataReferenciaCobranca(cobranca) || cobranca.created_at)}</p>
              )}
              <p>OS: {cobranca.os_ideal || "—"}</p>
              <p>Liberação: <strong className="text-slate-900">{getLiberacaoPedidoLabel(getLiberacaoPedidoStatus(cobrancasStats.filter((item) => item.id_int === cobranca.id_int)))}</strong></p>
            </div>

            <div className="mt-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => router.push(`/cobrancas/${cobranca.id}`)}
                  className="btn-primary rounded-2xl px-4 py-2 text-sm font-semibold"
                >
                  Ver cobrança
                </button>
                {cobranca.os_ideal && (
                  <a
                    href={`https://www.ingressoideal.com.br/sistema/restrito/DetalhePedido.aspx?pedido=${encodeURIComponent(String(cobranca.os_ideal))}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => copiarResumoParaOsIdeal(cobranca)}
                    className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
                    title="Abre a OS no sistema antigo e copia o resumo da cobrança"
                  >
                    OS Ideal
                  </a>
                )}
              </div>
              <CobrancaActionsMenu cobranca={cobranca} label="Mais" />
            </div>
          </article>
        )}
      />

      {empresaEmEdicao ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4">
          <div className="w-full max-w-xl rounded-3xl bg-white p-6 shadow-2xl">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Atualizar empresa</p>
            <h2 className="mt-2 text-lg font-semibold text-slate-950">Escolha a empresa da cobrança {getNumeroCobranca(empresaEmEdicao)}</h2>
            <p className="mt-2 text-sm text-slate-600">
              Empresa atual: <span className="font-semibold text-slate-900">{getEmpresaExibicao(empresaEmEdicao)}</span>
            </p>

            <div className="mt-4 grid gap-3">
              {EMPRESAS_RECEBEDORAS_FIXAS.map((empresaOption) => {
                const selected = empresaDestinoSelecionada?.id === empresaOption.id;
                return (
                  <button
                    key={empresaOption.id}
                    type="button"
                    onClick={() => setEmpresaDestinoId(empresaOption.id)}
                    className={[
                      "rounded-2xl border px-4 py-3 text-left transition",
                      selected ? "border-[#0b2f4a] bg-slate-50" : "border-slate-200 bg-white hover:bg-slate-50"
                    ].join(" ")}
                  >
                    <p className="text-sm font-semibold text-slate-900">{empresaOption.nome}</p>
                    <p className="text-xs text-slate-500">{empresaOption.labelCurta}</p>
                  </button>
                );
              })}
            </div>

            <div className="mt-5 rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">
              <p className="font-semibold text-slate-900">Confirmação</p>
              <p className="mt-1">
                {empresaDestinoSelecionada
                  ? `Salvar empresa como ${empresaDestinoSelecionada.nome} nesta cobrança pendente?`
                  : "Selecione uma empresa para liberar o botão de salvar."}
              </p>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={fecharEdicaoEmpresa}
                disabled={isSavingEmpresa}
                className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void confirmarEdicaoEmpresa()}
                disabled={!empresaDestinoSelecionada || isSavingEmpresa}
                className="btn-primary rounded-2xl px-4 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSavingEmpresa ? "Salvando..." : "Salvar empresa"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

    </div>
  );
}

function ConferenceStatCard({
  title,
  count,
  total,
  helper,
  tone,
  isActive,
  onClick
}: {
  title: string;
  count: number;
  total: number;
  helper: string;
  tone: "success" | "warning";
  isActive?: boolean;
  onClick?: () => void;
}) {
  const baseClass = onClick ? "cursor-pointer hover:shadow-sm transition-all duration-200" : "";
  
  let stateClass = "";
  if (isActive) {
    stateClass = tone === "success"
      ? "border-teal-500 bg-teal-50/30 ring-1 ring-teal-500/20 text-slate-900"
      : "border-orange-500 bg-orange-50/30 ring-1 ring-orange-500/20 text-slate-900";
  } else {
    stateClass = "border-slate-200/80 bg-white text-slate-900 hover:bg-slate-50/50 hover:border-slate-300";
  }

  return (
    <section
      onClick={onClick}
      className={`rounded-2xl border p-4 shadow-sm ${baseClass} ${stateClass}`}
    >
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{title}</p>
        {tone === "success" ? (
          <span className="h-2 w-2 rounded-full bg-teal-500" />
        ) : (
          <span className="h-2 w-2 rounded-full bg-orange-500" />
        )}
      </div>
      <div className="mt-2.5 flex items-baseline justify-between gap-2">
        <p className="text-2xl font-bold tracking-tight text-slate-900">{count}</p>
        <p className="text-sm font-semibold text-slate-700">{formatCurrency(total)}</p>
      </div>
      <p className="mt-1 text-[11px] leading-4 text-slate-500 truncate" title={helper}>{helper}</p>
    </section>
  );
}
