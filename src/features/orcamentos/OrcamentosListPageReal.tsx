"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { BadgeCheck, CalendarDays, CreditCard, FileText, Loader2, Search, WalletCards, MessageSquare, Paperclip, Palette, Printer, Link as LinkIcon } from "lucide-react";
import { ActionsMenu } from "@/components/common/ActionsMenu";
import { BotaoDanfe } from "@/components/common/BotaoDanfe";
import { urlDownloadXmlNfe } from "@/lib/fiscal/download-xml-nfe";
import { abrirLinkDeDocumentoFiscal } from "@/lib/fiscal/documento-nota";
import { useAppToast } from "@/components/common/AppToast";
import { PageHeader } from "@/components/common/PageHeader";
import { ResponsiveList } from "@/components/common/ResponsiveList";
import { StatusBadge } from "@/components/common/StatusBadge";
import { SummaryCard } from "@/components/common/SummaryCard";
import { formatCurrency } from "@/lib/formatters/currency";
import { formatDateTime } from "@/lib/formatters/date";
import { buildPropostaInformalText } from "@/features/orcamentos/orcamento-utils";
import { useOrcamentosReadOnlyData } from "@/features/orcamentos/hooks/useOrcamentosReadOnlyData";
import type { OrcamentoListItem } from "@/features/orcamentos/mappers";
import { COR_RETRABALHO } from "@/lib/retrabalho";
import { SeloRetrabalho } from "@/components/common/SeloRetrabalho";
import { encerrarTeste, reabrirTeste } from "@/features/pedidos/services/encerrar-teste.client";
import { desmarcarFaturadoNoSistemaAntigo } from "@/features/fiscal/services/faturado-fora.client";
import { podeVerDesfazerNotaAntecipada, podeVerLiberarNotaAntecipada } from "@/features/orcamentos/lib/nota-antecipada";
import { desfazerNotaAntecipada, liberarNotaAntecipada } from "@/features/orcamentos/services/nota-antecipada.client";
import { buscarRastreioDasPropostas, type RastreioDaProposta } from "@/features/orcamentos/services/rastreio-lista.service";
import { VerConhecimentoModal } from "@/features/expedicao/components/VerConhecimentoModal";
import { buscarPrazoEnvioDosPedidos } from "@/features/orcamentos/services/prazo-envio-lista.service";
import { idEmpresaDoPdf } from "@/features/orcamentos/lib/empresa-pdf";
import { montarOpcoesDeVendedor } from "@/features/orcamentos/lib/opcoes-vendedor";
import { podeVerMarcarComoEntregue } from "@/features/orcamentos/lib/marcar-entregue";
import { marcarPedidoComoEntreguePeloServidor } from "@/features/orcamentos/services/marcar-entregue.service";
import { MarcarEntregueModal } from "@/features/orcamentos/components/MarcarEntregueModal";
import { EnviarFilaFaturamentoModal } from "@/features/orcamentos/components/EnviarFilaFaturamentoModal";
import { useDuplicarProposta } from "@/features/orcamentos/hooks/useDuplicarProposta";
import { estaNaFilaSemProducao, podeVerEnviarParaFila } from "@/features/orcamentos/lib/enviar-fila-faturamento";
import { enviarPedidoParaFilaPeloServidor } from "@/features/orcamentos/services/enviar-fila-faturamento.service";
import { RetirarProducaoModal } from "@/features/orcamentos/components/RetirarProducaoModal";
import { podeVerRetirarDaProducao } from "@/features/orcamentos/lib/retirar-producao";
import { useNotasQueImpedemDevolucao } from "@/features/orcamentos/hooks/useNotasQueImpedemDevolucao";
import { listarNomesDeVendedores } from "@/features/orcamentos/services/vendedores-do-filtro.service";
import {
  STATUS_ATIVOS,
  STATUS_CANCELADO,
  STATUS_PADRAO_DA_LISTA,
  STATUS_TODOS,
  STATUS_TODOS_COM_CANCELADOS,
  buscaPorNumeroExato,
  listaIncluiCancelados,
  passaAtivos,
  statusEhAtivos,
  statusEhEspecifico
} from "@/features/orcamentos/lib/status-ativos";
import { mostraSeloDoStatusNaLista, statusDoPedidoSemArte } from "@/features/orcamentos/lib/selo-aguardando-da-lista";
import { RastreioPropostaModal } from "@/features/orcamentos/components/RastreioPropostaModal";
import { buscarNomesDosSocios } from "@/features/orcamentos/services/socio-pagador.service";
import { FiltroProdutoDrop, type OpcaoProduto } from "@/features/orcamentos/components/FiltroProdutoDrop";
import { getSupabaseClient } from "@/lib/supabase/client";
import {
  buscarArtesDasPropostas,
  buscarLinksClienteDasPropostas,
  classeDoStatusArte
} from "@/features/orcamentos/services/status-arte-lista.service";
import {
  gerarPDFProposta,
  STATUS_ACEITAM_PEDIDO_COMPLEMENTAR,
  getPropostaChatResumos,
  loadChatReadInfo,
  getPropostaDetailById,
  updatePropostaStatusInterno,
  retirarPropostaDaProducao,
  PERIODO_ULTIMOS_15_DIAS,
  listarPropostasDaBaseDosCards,
  listarPropostasDoCardEmArte,
  grupoStatusArteDoCardEmArte,
  GRUPO_ENVIAR_ARTE_DO_CARD_EM_ARTE,
  GRUPO_PENDENTE_INFORMACAO_DO_CARD_EM_ARTE,
  listarPropostasDoCardArteAprovada,
  pedidoEntraNoCardArteAprovada,
  statusArteEhPendenciaDoCardEmArte,
  statusArteEntraNoCardEmArte,
  type PropostaChatResumo
} from "@/features/orcamentos/services/orcamentos.service";
import { useGlobalChat } from "@/features/chat/context/GlobalChatContext";
import { useAuth } from "@/features/auth/AuthProvider";
import { hasPermissao, getDataScope, getNomeParaEscopo } from "@/features/auth/usuarios.service";
import { CobrancasSobDemanda } from "@/features/cobrancas/CobrancasSobDemanda";
import { codecs, type ParamCodec } from "@/lib/url-state";
import { useUrlFilters } from "@/hooks/useUrlFilters";
import { useDebouncedInput } from "@/hooks/useDebouncedValue";
import { PropostaCobrancaPanel } from "@/features/cobrancas/PropostaCobrancaPanel";
import { AvisoProducaoModal } from "@/features/orcamentos/components/AvisoProducaoModal";
import { CancelPropostaModal } from "@/features/orcamentos/components/CancelPropostaModal";
import { ConfirmarLiberacaoModal } from "@/features/cobrancas/ConfirmarLiberacaoModal";
import { isFilaPadrao } from "@/features/cobrancas/cobrancas-utils";
import { lerCobrancaPorId, listarCobrancasDaProposta } from "@/features/cobrancas/services/pagamentos-v2.service";
import type { Cobranca } from "@/features/cobrancas/types";
import { opcoesDoFiltroCobranca, tipoEntraNoFiltroCobranca, VALORES_FILTRO_COBRANCA } from "@/features/cobrancas/tipos-cobranca";
import {
  podeVerConfirmarConferenciaNaLista,
  rotuloDaOpcaoDeConferencia
} from "@/features/orcamentos/lib/cobrancas-na-fila";
import { CriarComplementoModal } from "@/features/orcamentos/components/CriarComplementoModal";
import { RegistrarDevolucaoModal } from "@/features/cobrancas/RegistrarDevolucaoModal";
import { podeRegistrarDevolucao } from "@/features/cobrancas/lib/devolucao-pagamento";
import type { Proposta } from "@/features/orcamentos/types";
import { copiarLinkPagamentoExterno } from "@/features/area-cliente/lib/copiar-link-pagamento";
import { criarRascunhoRemessaAntecipada } from "@/features/nfe/services/remessa.service";


const filterClass = "rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none";
/** Largura cheia dentro do bloco do rotulo: sem o grid esticando, o select voltaria ao tamanho do texto. */
const filterSelectClass = `${filterClass} w-full`;

/**
 * Titulo pequeno acima de um filtro da barra (10/10/2026). Os filtros so mostravam
 * o valor escolhido ("Todos status", "15 dias"), e nao dava para saber o que cada
 * um filtra. Mesmo estilo de rotulo de campo das demais telas. Com `htmlFor` e um
 * `<label>`; sem ele (o filtro de produto e um botao proprio) e um grupo rotulado.
 */
function CampoFiltro({ titulo, htmlFor, children }: { titulo: string; htmlFor?: string; children: ReactNode }) {
  const classeTitulo = "text-[11px] font-bold uppercase tracking-wider text-slate-500";
  if (htmlFor) {
    return (
      <div className="flex min-w-0 flex-col gap-1">
        <label htmlFor={htmlFor} className={classeTitulo}>
          {titulo}
        </label>
        {children}
      </div>
    );
  }
  const idTitulo = `titulo-filtro-${titulo.toLowerCase()}`;
  return (
    <div className="flex min-w-0 flex-col gap-1" role="group" aria-labelledby={idTitulo}>
      <span id={idTitulo} className={classeTitulo}>
        {titulo}
      </span>
      {children}
    </div>
  );
}

/**
 * Proposta parada esperando o atendente olhar. É a fila que trava o fluxo, e por
 * isso ganha o topo da lista e um fundo próprio — o status sozinho, num badge no
 * meio de dezenas de linhas iguais, passava batido.
 */
function ehRevisaoAtendente(item: { statusInterno: string }): boolean {
  return normalizeProposalStatus(item.statusInterno) === "REVISAO ATENDENTE";
}

/**
 * Azul claro da linha em revisão. Vai em `style` inline (é o contrato do
 * `getRowHighlight` do ResponsiveList): o hover da linha também é inline e
 * venceria qualquer classe, apagando o destaque assim que o mouse saísse.
 */
const DESTAQUE_REVISAO = { base: "#eff6ff", hover: "#dbeafe" };

/**
 * Verde claro do pedido LIBERADO (25/09/2026, pedido da direcao), no mesmo
 * contrato inline do azul acima.
 */
const DESTAQUE_LIBERADO = { base: "#ecfdf5", hover: "#d1fae5" };

/**
 * Amarelo do grupo "Aguardando financeiro" (26/09/2026): a MESMA cor da linha
 * na pagina Conferencia (`--row-highlight`, o destaque do E-Faturado — e so
 * cobranca E-Faturado chega a "Aguardando financeiro"). Variavel CSS, entao o
 * modo escuro acompanha.
 */
const DESTAQUE_AGUARDANDO_FINANCEIRO = { base: "var(--row-highlight)", hover: "var(--row-highlight-hover)" };

/**
 * "Pago / A liberar": a Conferencia nao pinta a linha, e o selo desse estado e
 * o azul-claro (`sky-50`, tom "info" do CobrancaStatusBadge) — e essa a cor.
 */
const DESTAQUE_PAGO_A_LIBERAR = { base: "#f0f9ff", hover: "#e0f2fe" };

/**
 * Card EM_ARTE ligado (30/09/2026): "Enviar Arte" em laranja e "Pendente
 * Informacao" em vermelho (grupos de `grupoStatusArteDoCardEmArte`).
 * Valem so com o card ligado e passam na frente dos destaques de sempre.
 * 04/11/2026 (gerencia): o vermelho ficou mais forte (antes #fef2f2/#fee2e2,
 * quase igual ao laranja claro) e virou token de tema (`--row-pendente-informacao`),
 * que acompanha o modo escuro com o texto legivel.
 */
const DESTAQUE_ENVIAR_ARTE = { base: "#fff7ed", hover: "#ffedd5" };
const DESTAQUE_PENDENTE_INFORMACAO = { base: "var(--row-pendente-informacao)", hover: "var(--row-pendente-informacao-hover)" };

/**
 * Grupo da linha na ordem da lista: 0 = REVISAO ATENDENTE, 1 = financeiro
 * LIBERADO e nao avulso (o legado APROVADO conta, com ou sem " / EM ARTE"),
 * 2 = "Aguardando financeiro", 3 = "Pago / A liberar" (os dois pelo criterio da
 * Conferencia, marcado no servidor — `grupoConferencia`), 4 = os demais.
 * ESPELHO do recorte do servidor em `fetchPropostaRows` (orcamentos.service),
 * que ordena a lista INTEIRA; aqui so reordena o que ja veio, com a mesma regra.
 */
function grupoDaLinha(item: {
  statusInterno: string;
  isAvulsoRaw: boolean | null | undefined;
  grupoConferencia: "AGUARDANDO_FINANCEIRO" | "PAGO_A_LIBERAR" | null;
}): 0 | 1 | 2 | 3 | 4 {
  if (ehRevisaoAtendente(item)) return 0;
  const status = String(item.statusInterno || "").trim().toUpperCase();
  const liberado = status.startsWith("LIBERADO") || status.startsWith("APROVADO");
  if (liberado && item.isAvulsoRaw !== true) return 1;
  if (item.grupoConferencia === "AGUARDANDO_FINANCEIRO") return 2;
  if (item.grupoConferencia === "PAGO_A_LIBERAR") return 3;
  return 4;
}

const FORMATO_DIA_MES_HORA = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit"
});

/** "26/09 13:10", sem ano, em horario de Brasilia. Vazio sem data valida. */
function diaMesHora(iso: string | null | undefined): string {
  if (!iso) return "";
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return "";
  return FORMATO_DIA_MES_HORA.format(data).replace(",", "");
}

// Opcoes do filtro "Cobranca": da constante unica (cobrancas/tipos-cobranca, 12/11/2026).
// E-RETRABALHO (19/10/2026): so cobranca viva, e o "Ativos" nao esconde o pedido (lib/status-ativos).
const TIPOS_COBRANCA = VALORES_FILTRO_COBRANCA;
type TipoCobrancaFiltro = (typeof TIPOS_COBRANCA)[number];
const OPCOES_FILTRO_COBRANCA = opcoesDoFiltroCobranca();

/**
 * O que a LISTA mostra no lugar do valor gravado. So o cartao entra (18/09/2026,
 * pedido da diretoria): `CARD_PARCELADO` e vocabulario de banco de dados, e o
 * drop de filtro desta mesma tela ja chama isso de CARTAO.
 *
 * SO EXIBICAO, e por isso a troca acontece AQUI e nao no mapper:
 *   - `item.tipoCobrancaLabel` continua cru e e ele que alimenta o indice de
 *     busca da tela — quem procura por "CARD" continua achando, exatamente como
 *     antes;
 *   - o filtro de cobranca nunca leu o rotulo: ele olha `item.tiposCobranca`, os
 *     valores crus, e ja aceita CARD e CARTAO;
 *   - no banco nada muda.
 *
 * O rotulo pode trazer mais de um tipo ("CARD_PARCELADO / PIX"), por isso a
 * troca e por parte, e nao no texto inteiro.
 */
const ROTULO_COBRANCA_NA_TELA: Record<string, string> = { CARD_PARCELADO: "CARTAO" };

function rotuloCobrancaNaTela(rotulo: string) {
  return rotulo
    .split(" / ")
    .map((parte) => ROTULO_COBRANCA_NA_TELA[parte.trim().toUpperCase()] ?? parte)
    .join(" / ");
}

/** Card de Arte cuja contagem falhou (17/12/2026): aviso no lugar do numero, sem nova tentativa sozinha. */
const AVISO_FALHA_CONTAGEM_DO_CARD = "Não foi possível contar. Atualize a página para tentar de novo.";

const CARDS_FILTRO = ["ORCAMENTOS", "EM_ARTE", "ARTE_APROVADA", "LIBERADAS", "REVISAO_ATENDENTE", "EM_PRODUCAO"] as const;
type CardFiltro = (typeof CARDS_FILTRO)[number] | null;
const defaultStatusOrder = [
  "NOVO", 
  "AGUARDANDO", 
  "AGUARDANDO / PENDENTE",
  "EM ARTE",
  "LIBERADO", 
  "REVISAO ATENDENTE", 
  "REVISAO PRODUCAO",
  "EM PRODUCAO",
  "EM IMPRESSAO",
  "EM IMPRESSAO / PENDENTE",
  "EM ACABAMENTO",
  "EM ACABAMENTO / PENDENTE",
  "EXPEDICAO",
  "A RETIRAR", 
  "EM TRANSITO", 
  "ENTREGUE", 
  "CANCELADO"
];

function normalize(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function getMonthKeyFromDate(value: Date) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit"
  }).format(value);
}

function getMonthKeyFromIso(value: string) {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? getMonthKeyFromDate(date) : "";
}

function getPeriodKeyFromProposal(item: OrcamentoListItem) {
  return item.periodoKey || getMonthKeyFromIso(item.createdAt) || "";
}

type PeriodOption = {
  value: string;
  /**
   * Texto por extenso. E o que `getSelectedPeriodLabel` devolve, entao e o que
   * aparece no rodape dos cards ("Soma em ..."), onde ha espaco e o leitor
   * precisa do criterio inteiro.
   */
  label: string;
  /**
   * Texto curto, so para o `<option>` do select, que e estreito. Ausente = o
   * `label` serve para os dois (caso dos meses, "Ago/26", que ja e curto).
   */
  labelCurto?: string;
};

function formatPeriodLabel(date: Date) {
  const monthLabel = new Intl.DateTimeFormat("pt-BR", {
    month: "short"
  })
    .format(date)
    .replace(".", "");

  const formattedMonth = monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1);
  const year = String(date.getFullYear()).slice(2);

  return `${formattedMonth}/${year}`;
}

function getPeriodValue(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

/**
 * "Ultimos 15 dias (alterados)" — a primeira opcao do drop e o ponto de partida
 * da tela.
 *
 * O rotulo diz "alterados" de proposito: este recorte le `propostas.updated_at`,
 * nao `created_at` como os meses. Sao perguntas diferentes — "o que mexeu" contra
 * "o que nasceu no mes" —, e sem o aviso no rotulo a diferenca ficaria invisivel
 * para quem so olha o numero.
 *
 * Entra em `periodOptions` como qualquer outra opcao, entao
 * `getSelectedPeriodLabel` ja resolve o rotulo dos cards sem nenhuma alteracao.
 */
const OPCAO_ULTIMOS_15_DIAS: PeriodOption = {
  value: PERIODO_ULTIMOS_15_DIAS,
  label: "Últimos 15 dias (alterados)",
  // O select nao comporta o texto inteiro. O criterio segue por extenso no
  // rodape dos cards, que e onde ele importa para a leitura do numero.
  labelCurto: "15 dias"
};

// Retorno anotado: sem isto o `satisfies` infere o tipo literal dos meses, que
// nao tem `labelCurto`, e o campo some do array inteiro.
function buildLastSixPeriodOptions(): PeriodOption[] {
  const today = new Date();
  const periods = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(today.getFullYear(), today.getMonth() - index, 1);

    return {
      label: formatPeriodLabel(date),
      value: getPeriodValue(date)
    } satisfies PeriodOption;
  });

  // A janela movel na frente; os seis meses seguem exatamente como estavam.
  return [OPCAO_ULTIMOS_15_DIAS, ...periods] satisfies PeriodOption[];
}

/**
 * Codec do periodo: aceita "AAAA-MM" — a mesma regra de `codecs.mesIso()` — ou o
 * sentinela da janela movel.
 *
 * Local, e nao uma mudanca em `codecs.mesIso()`, porque aquele codec descreve um
 * MES ISO e passar a aceitar "ULT15" faria o nome mentir. Sem esta extensao, o
 * valor novo seria rejeitado na leitura da URL e um link salvo apontando para ele
 * cairia silenciosamente no padrao.
 */
function codecPeriodo(): ParamCodec<string> {
  return {
    parse: (bruto) => {
      const valor = (bruto ?? "").trim();
      if (valor === "") return undefined;
      if (valor === PERIODO_ULTIMOS_15_DIAS) return valor;
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(valor)) return undefined;
      return valor;
    },
    serialize: (valor) => (valor === "" ? null : valor)
  };
}

function getSelectedPeriodLabel(periodo: string, periodOptions: PeriodOption[]) {
  return periodOptions.find((option) => option.value === periodo)?.label ?? "período selecionado";
}

function normalizeProposalStatus(status: string | null | undefined) {
  return String(status ?? "").trim().toUpperCase() || "SEM_STATUS";
}

/**
 * A proposta entra no card EM ARTE? Usada pela lista do clique no card, com a
 * mesma funcao que o servidor aplica. A contagem do card nao passa por aqui: ela
 * conta sobre o periodo inteiro, ja filtrado no servidor — ver
 * `listarPropostasDoCardEmArte`.
 *
 * Recebe `pedidos_artes.status` do pedido (o mapa da coluna "Status Arte") e
 * decide por `statusArteEntraNoCardEmArte`. Desde 14/09/2026 o sufixo
 * " / EM ARTE" e `propostas.em_arte` nao decidem mais a entrada no card: o sufixo
 * segue so na exibicao do status, e pode divergir do card de proposito.
 *
 * O filtro "EM ARTE" do select de status NAO usa esta funcao e continua no
 * sufixo — e outro filtro, fora deste criterio.
 */
function ehEmArte(statusArte: string | null | undefined): boolean {
  return statusArteEntraNoCardEmArte(statusArte);
}

/**
 * A proposta esta LIBERADA? UMA definicao, usada pelo card, pelo clique no card
 * e — por construcao — igual ao filtro do select.
 *
 * Le `item.status`, o status de EXIBICAO, e compara por IGUALDADE, que e
 * exatamente o que o select faz (`item.status === status`, com status =
 * "LIBERADO"). A igualdade e o ponto: ela EXCLUI as exibidas como
 * "LIBERADO / EM ARTE", que aparecem no card "Em arte".
 *
 * Mesma raiz do bug do card "Em arte" (corrigido em d3b03b8): o card lia
 * `normalizeProposalStatus(item.statusInterno)` — o texto CRU do banco, onde o
 * sufixo nunca existe — e contava toda proposta LIBERADO, inclusive as em arte.
 * Em Ago/26 isso dava 961 contra as 960 do filtro: uma proposta a mais, de
 * R$ 362,77, que aparecia nos dois cards ao mesmo tempo.
 *
 * Nao ha caso ambiguo: nenhuma proposta tem "LIBERADO / EM ARTE" gravado direto
 * em `status_interno` (a unica com sufixo cru e a 17823, "AGUARDANDO / EM ARTE").
 */
function ehLiberada(item: { status?: string | null }): boolean {
  return (item.status ?? "") === "LIBERADO";
}

/**
 * Recorte de escopo do usuario (vendedor so ve as proprias). Saiu do `useMemo`
 * de `propostas` sem mudar nada, para a base do card EM ARTE passar pelo mesmo.
 */
function filtrarPeloEscopo(lista: OrcamentoListItem[], user: Parameters<typeof getDataScope>[0]): OrcamentoListItem[] {
  const escopo = getDataScope(user, "propostas");
  if (escopo === "all") return lista;

  const meuNome = getNomeParaEscopo(user).trim().toLowerCase();
  if (!meuNome) return lista;

  return lista.filter((p) => {
    const vendedorProposta = (p.vendedor || "").trim().toLowerCase();
    return vendedorProposta === meuNome;
  });
}

/**
 * Os recortes que TODOS os cards respeitam na contagem: modelo, vendedor, tipo
 * de cobranca e, com o status "Ativos" (11/10/2026), a exclusao de status e de
 * modelo dos Ativos (`passaAtivos`, a mesma regra da lista). Saiu do laco de
 * `cardsSummary` sem mudar nada, para o card EM ARTE — que conta sobre outra
 * base — aplicar exatamente os mesmos.
 */
function passaFiltrosDosCards(
  item: OrcamentoListItem,
  filtros: { modelo: string; vendedor: string; filterTipoCobranca: string; status: string; temBusca: boolean }
): boolean {
  const { modelo, vendedor, filterTipoCobranca } = filtros;
  if (!passaAtivos(item, { status: filtros.status, modelo, temBusca: filtros.temBusca, filtroCobranca: filterTipoCobranca })) return false;
  // ENCERRADOS nao recorta por is_avulso: a consulta ja trouxe so encerrados,
  // e cair no `else` da ternaria (item.isAvulsoRaw !== true) sumiria com as
  // avulsas encerradas — tanto da lista quanto da contagem dos cards.
  const matchesModelo =
    modelo === "TODOS_MODELOS" ||
    modelo === "ENCERRADOS" ||
    (modelo === "AVULSO" ? item.isAvulsoRaw === true : item.isAvulsoRaw !== true);
  if (!matchesModelo) return false;

  const matchesVendedor = vendedor === "TODOS" || item.vendedor === vendedor;
  if (!matchesVendedor) return false;

  if (filterTipoCobranca === "E-RETRABALHO") {
    // A mesma regra do destaque: so cobranca de retrabalho VIVA.
    if (!item.isRetrabalho) return false;
  } else if (filterTipoCobranca !== "TODOS") {
    if (!item.tiposCobranca.some((t) => tipoEntraNoFiltroCobranca(t, filterTipoCobranca))) return false;
  }
  return true;
}

function sumPropostaTotal(items: OrcamentoListItem[]) {
  return items.reduce((acc, item) => acc + (Number(item.total) || 0), 0);
}


function getStatusTone(status: string) {
  const normalized = normalize(status);
  if (normalized.includes("aprov") || normalized.includes("liberad")) return "success";
  if (normalized.includes("aguard") || normalized.includes("pend")) return "warning";
  if (normalized.includes("cancel")) return "neutral";
  return "info";
}

export function OrcamentosListPageReal() {
  const router = useRouter();
  const { showToast } = useAppToast();
  // "Duplicar proposta": modal Duplicacao ou Retrabalho (19/10/2026), ponto unico.
  const { pedirDuplicacao, duplicando, modalDuplicar } = useDuplicarProposta();
  const { user } = useAuth();

  const canCancelarProposta = Boolean(
    user?.isSuperAdmin ||
    hasPermissao(user, "propostas.cancel")
  );

  useEffect(() => {
    if (user) {
      console.log("[Auditoria Homologação Fase 4.1] Listagem de Propostas:", {
        usuario: user.email || user.name || `ID: ${user.id}`,
        acao: "visualizar_botao_cancelamento_listagem",
        permissaoAvaliada: "propostas.cancel",
        resultado: canCancelarProposta
      });
    }
  }, [user, canCancelarProposta]);
  const [selectedPropostaForCobranca, setSelectedPropostaForCobranca] = useState<Proposta | null>(null);
  const [isCobrancaModalOpen, setIsCobrancaModalOpen] = useState(false);
  const [isLoadingCobrancaProposta, setIsLoadingCobrancaProposta] = useState(false);

  const [isLiberarModalOpen, setIsLiberarModalOpen] = useState(false);
  const [selectedPropostaForLiberar, setSelectedPropostaForLiberar] = useState<OrcamentoListItem | null>(null);
  // "liberar": Liberar para Produção com o aviso "Pedido em Produção"; "avisar": pedido já liberado (07/11/2026).
  const [modoAvisoProducao, setModoAvisoProducao] = useState<"liberar" | "avisar">("liberar");

  const [isCancelPropostaModalOpen, setIsCancelPropostaModalOpen] = useState(false);
  // "Registrar devolução e cancelar pedido" (13/11/2026): pedido escolhido no menu.
  const [pedidoParaDevolver, setPedidoParaDevolver] = useState<number | null>(null);
  const [selectedPropostaForCancel, setSelectedPropostaForCancel] = useState<OrcamentoListItem | null>(null);

  const [selectedPropostaForComplemento, setSelectedPropostaForComplemento] = useState<OrcamentoListItem | null>(null);

  // "Confirmar Conferência" no menu Ações: a cobrança aberta no modal da Conferência.
  const [cobrancaParaConferir, setCobrancaParaConferir] = useState<Cobranca | null>(null);
  const [abrindoConferenciaId, setAbrindoConferenciaId] = useState<string | null>(null);

  // 100, e nao 200: a consulta custa menos de 1 ms, mas cada linha e DOM e
  // payload — 200 linhas eram ~96 kB e o dobro de render antes de a tela ficar
  // utilizavel.
  //
  // CASADO COM `LOTE_BUSCA_AMPLA` (orcamentos.service.ts): na busca ampla o
  // lote e unico e a paginacao e ignorada, entao `totalPages` so continua
  // valendo 1 enquanto os dois numeros forem iguais. Mudar um sem o outro faz a
  // tela prometer uma pagina que a consulta nao entrega.
  const PAGE_SIZE = 100;

  const periodOptions = useMemo(() => buildLastSixPeriodOptions(), []);

  // Filtros da tela na URL: sobrevivem a atualizar a página, sair e voltar, ao
  // histórico do navegador e a um link copiado.
  // Padrão oficial: docs/technical/PADRAO-FILTROS-URL-NAVEGACAO.md
  const filtrosSchema = useMemo(
    () => ({
      q: { codec: codecs.texto(), default: "" },
      // Abre em "Ativos" (11/10/2026). "TODOS" continua valendo: por nao ser mais
      // o padrao, aparece na URL como `status=TODOS`, e um link antigo com ele
      // segue mostrando todos os status.
      status: { codec: codecs.texto(), default: STATUS_PADRAO_DA_LISTA },
      modelo: { codec: codecs.texto(), default: "TODOS_MODELOS" },
      // `prod` guarda o `produtos.id_produto` como texto, do mesmo jeito que os
      // vizinhos: "TODOS" e o padrao e, por ser o default do schema, sai da URL
      // e volta ao padrao no "Limpar filtros" sem tratamento proprio.
      prod: { codec: codecs.texto(), default: "TODOS" },
      vend: { codec: codecs.texto(), default: "TODOS" },
      cob: { codec: codecs.enumOf(TIPOS_COBRANCA), default: "TODOS" as TipoCobrancaFiltro },
      card: { codec: codecs.enumOpcional(CARDS_FILTRO), default: null as CardFiltro },
      periodo: {
        // `periodOptions[0]` agora e a janela movel: a tela ABRE nela, e
        // `clearFilters()` — que devolve tudo ao padrao do schema — volta para
        // ela tambem, sem precisar de tratamento proprio.
        codec: codecPeriodo(),
        default: periodOptions[0]?.value ?? getPeriodValue(new Date())
      },
      pag: { codec: codecs.numero({ min: 1 }), default: 1 }
    }),
    [periodOptions]
  );

  // pageKey: mudar qualquer filtro devolve a lista para a primeira página.
  const { filters, setFilter, setFilters, clearFilters } = useUrlFilters(filtrosSchema, {
    pageKey: "pag"
  });

  // Nomes locais preservados: o restante da tela continua lendo estas variáveis.
  const periodo = filters.periodo;
  const search = filters.q;
  const status = filters.status;
  /**
   * Status que o select assume ao ligar ou desligar um card. O card e uma escolha
   * de status por si so, entao o select volta a "Todos status" — menos em
   * "Ativos", que o clique mantem: a lista do card e as somas dos cards seguem
   * com a exclusao dos Ativos (a base dos cards EM ARTE e ARTE APROVADA tambem).
   */
  const statusAoLigarCard = statusEhAtivos(status) ? STATUS_ATIVOS : STATUS_TODOS;
  const modelo = filters.modelo;
  const vendedor = filters.vend;
  const filterTipoCobranca = filters.cob;
  const produtoFiltro = filters.prod;
  const idProdutoFiltro = produtoFiltro !== "TODOS" ? Number(produtoFiltro) : null;
  const activeCard = filters.card;
  /**
   * Encerrados fora da lista por padrao (20/08/2026). Duas excecoes:
   *   - o drop de modelos em "ENCERRADOS" pede so eles;
   *   - havendo termo de busca, nao escondemos nada: quem procura um numero ou
   *     nome especifico espera achar, encerrado ou nao.
   */
  const somenteEncerrados = modelo === "ENCERRADOS";
  const pageIndex = filters.pag - 1;

  // O campo responde a cada tecla; a URL — e a consulta ao banco — só depois da
  // pausa. Antes desta migração cada tecla disparava uma busca no Supabase.
  const [buscaDigitada, setBuscaDigitada] = useDebouncedInput(search, (valor) =>
    setFilter("q", valor)
  );

  // Termo digitado que ainda nao virou consulta (a pausa da digitacao). Conta
  // como busca em andamento: a lista de baixo ainda e a do termo anterior.
  const buscaPendente = buscaDigitada.trim() !== search.trim();
  /** Texto na busca: com ele o status "Ativos" nao recorta nada (ver `status-ativos.ts`). */
  const temBusca = Boolean(search.trim());
  /**
   * Cancelados na lista (21/12/2026, caso 24516): "Cancelado", "Todos, inclusive
   * cancelados" ou busca pelo número exato do pedido ou do cadastro. Só a lista;
   * os cards seguem sem cancelados (`filtrosDoCardEmArte` zera a marca).
   */
  const buscaNumeroExato = buscaPorNumeroExato(search);
  const incluirCancelados = listaIncluiCancelados({ status, busca: search });

  // Busca ampla: pesquisa textual ou dropdown específico selecionado pelo usuário.
  // Nesse modo o período deixa de recortar a consulta — senão não há como achar
  // registro de outro mês. O vendedor herdado do ESCOPO não conta aqui: ele é
  // restrição de acesso, não escolha de filtro. Os cards também não entram, pois
  // as somas deles são declaradamente por período.
  // O filtro Cobrança NÃO liga a busca ampla (12/11/2026, decisão do Everton): ele
  // respeita o período escolhido, com a paginação normal da lista.
  const ignorarPeriodo = Boolean(
    search.trim() ||
    statusEhEspecifico(status) ||
    modelo !== "TODOS_MODELOS" ||
    vendedor !== "TODOS" ||
    produtoFiltro !== "TODOS"
  );

  const queryFilters = useMemo(() => {
    const escopo = user ? getDataScope(user, "propostas") : "all";
    const meuNome = user ? getNomeParaEscopo(user).trim() : "";
    const escopoVendedor = escopo !== "all" && meuNome ? meuNome : undefined;

    return {
      search: search.trim() || undefined,
      status: status !== "TODOS" ? status : undefined,
      modelo: modelo !== "TODOS_MODELOS" ? modelo : undefined,
      vendedor: vendedor !== "TODOS" ? vendedor : escopoVendedor,
      filterTipoCobranca: filterTipoCobranca !== "TODOS" ? filterTipoCobranca : undefined,
      // O recorte por produto e do SERVIDOR (`buscarIdsPedidosPorProduto`), como
      // os vizinhos: filtrar a pagina ja carregada acharia so o que ja estava na
      // tela.
      produto: idProdutoFiltro !== null && Number.isFinite(idProdutoFiltro) ? idProdutoFiltro : undefined,
      activeCard: activeCard || undefined,
      ignorarPeriodo: ignorarPeriodo || undefined,
      incluirCancelados: incluirCancelados || undefined,
      encerradosTeste: somenteEncerrados
        ? ("SOMENTE" as const)
        : search.trim()
          ? ("INCLUIR" as const)
          : ("OCULTAR" as const)
    };
  }, [search, status, modelo, vendedor, filterTipoCobranca, idProdutoFiltro, activeCard, ignorarPeriodo, incluirCancelados, somenteEncerrados, user]);

  const {
    propostas: rawPropostas,
    source,
    warnings,
    detectedColumns,
    loadedCount,
    isLoading,
    errorMessage,
    totalCount = 0,
    totalPages = 1,
    triggerRefresh
  } = useOrcamentosReadOnlyData(periodo, pageIndex + 1, PAGE_SIZE, queryFilters);

  const propostas = useMemo(() => filtrarPeloEscopo(rawPropostas, user), [rawPropostas, user]);

  // Indicador do campo de busca: do primeiro toque no teclado ate a resposta
  // do termo atual chegar. So aparece quando ha busca envolvida — carregar a
  // lista por troca de filtro ou de pagina continua com o esqueleto de sempre.
  const buscando = buscaPendente || (isLoading && Boolean(search.trim()));

  /**
   * Base da contagem e da soma do card EM ARTE: o PERIODO INTEIRO, e nao a
   * pagina carregada — ver `listarPropostasDoCardEmArte`. Os filtros sao os que
   * a lista tera DEPOIS do clique no card, que zera o select de status; por isso
   * `status` sai e `ignorarPeriodo` e recalculado sem ele. A unica excecao e o
   * status "Ativos": o clique no card o mantem (ver `statusAoLigarCard`), e a
   * base aplica a mesma exclusao dos Ativos que a lista.
   *
   * Recarrega junto com a lista (`rawPropostas` muda a cada leitura, inclusive
   * no `triggerRefresh` das acoes), para o contador nao ficar para tras.
   */
  const filtrosDoCardEmArte = useMemo(
    () => ({
      ...queryFilters,
      status: statusEhAtivos(status) ? STATUS_ATIVOS : undefined,
      // Os cards nunca contam cancelados (21/12/2026): a marca é só da lista.
      incluirCancelados: undefined,
      ignorarPeriodo:
        Boolean(
          search.trim() ||
            modelo !== "TODOS_MODELOS" ||
            vendedor !== "TODOS" ||
            produtoFiltro !== "TODOS"
        ) ||
        undefined
    }),
    [queryFilters, search, status, modelo, vendedor, produtoFiltro]
  );
  /**
   * QUANDO AS BASES DOS CARDS SAO LIDAS (17/12/2026): uma vez por leitura da
   * lista, depois que ela chega. Antes o efeito dependia do objeto `user` e do
   * objeto dos filtros: o login republica o usuario (mesmo conteudo, objeto
   * novo) ao montar a tela e a cada volta da aba, e cada vez as tres bases eram
   * relidas inteiras — quatro rodadas so para abrir a lista. Com a base do Arte
   * Aprovada respondendo 400, isso virou uma chuva de erros no banco.
   * Agora a chave e o CONTEUDO dos filtros, o escopo vem do `user` na tela, e a
   * leitura espera a lista (`isLoading`) para rodar junto com ela, nao antes.
   * Em falha a base fica `null`, o card mostra o aviso e nada e repetido sozinho:
   * a proxima leitura e a da proxima mudanca de filtro ou acao na lista.
   */
  const chaveFiltrosDosCards = JSON.stringify(filtrosDoCardEmArte);
  const filtrosDosCardsEstaveis = useMemo(
    () => JSON.parse(chaveFiltrosDosCards) as typeof filtrosDoCardEmArte,
    [chaveFiltrosDosCards]
  );
  type BaseDoCard = OrcamentoListItem[] | null | undefined; // undefined = ainda nao chegou; null = falhou
  const [basesDosCards, setBasesDosCards] = useState<{ emArte: BaseDoCard; status: BaseDoCard; arteAprovada: BaseDoCard }>({
    emArte: undefined,
    status: undefined,
    arteAprovada: undefined
  });

  useEffect(() => {
    if (isLoading) return;
    let ativo = true;
    void (async () => {
      const [emArte, status, arteAprovada] = await Promise.all([
        listarPropostasDoCardEmArte(periodo, filtrosDosCardsEstaveis),
        listarPropostasDaBaseDosCards(periodo, filtrosDosCardsEstaveis),
        listarPropostasDoCardArteAprovada(periodo, filtrosDosCardsEstaveis)
      ]);
      if (!ativo) return;
      setBasesDosCards({ emArte, status, arteAprovada });
    })();
    return () => {
      ativo = false;
    };
  }, [periodo, filtrosDosCardsEstaveis, rawPropostas, isLoading]);

  /** Card de Arte cuja base falhou: mostra o aviso em vez de um zero falso. */
  const falhaBaseEmArte = basesDosCards.emArte === null;
  const falhaBaseArteAprovada = basesDosCards.arteAprovada === null;
  const baseCardEmArte = useMemo(() => filtrarPeloEscopo(basesDosCards.emArte ?? [], user), [basesDosCards.emArte, user]);
  /**
   * Base dos cards PEDIDOS, LIBERADAS, REVISAO ATENDENTE e EM PRODUCAO (11/10/2026):
   * o periodo inteiro, com os MESMOS filtros das bases de Arte (os que a lista tera
   * depois do clique em um card). `null` enquanto nao chegou ou se a leitura falhou:
   * ai os cards contam as linhas da pagina, como antes, em vez de zerar.
   */
  const baseCardsDeStatus = useMemo(
    () => (basesDosCards.status ? filtrarPeloEscopo(basesDosCards.status, user) : null),
    [basesDosCards.status, user]
  );
  /**
   * Base do card "Arte Aprovada" (27/09/2026): o periodo inteiro, com os MESMOS
   * filtros da base do EM ARTE (os que a lista tera depois do clique) — assim o
   * numero do card e o total da lista filtrada saem do mesmo criterio e periodo.
   */
  const baseCardArteAprovada = useMemo(
    () => filtrarPeloEscopo(basesDosCards.arteAprovada ?? [], user),
    [basesDosCards.arteAprovada, user]
  );

  const [chatResumos, setChatResumos] = useState<Record<number, PropostaChatResumo>>({});

  const { openChat } = useGlobalChat();

  function handleOpenChat(item: OrcamentoListItem) {
    openChat(item.id_int, {
      clienteNome: item.clienteNome,
      idCliente: item.clienteId,
      onMessagesUpdated: (summary) => {
        setChatResumos((prev) => ({
          ...prev,
          [summary.id_int]: summary
        }));
      },
      onClose: async () => {
        try {
          const freshReadInfo = loadChatReadInfo(user);
          const singleRes = await getPropostaChatResumos([item.id_int], user?.id, freshReadInfo);
          if (singleRes && singleRes[item.id_int]) {
            setChatResumos((prev) => ({
              ...prev,
              [item.id_int]: singleRes[item.id_int]
            }));
          }
        } catch (err) {
          console.error("[OrcamentosListPageReal] Erro ao carregar resumo unitário pós-fechamento:", err);
        }
      }
    });
  }

  const statusOptions = useMemo(() => {
    const doLote = propostas.map((item) => {
      if (item.status && item.status.includes("EM ARTE")) {
        return "EM ARTE";
      }
      return item.status;
    });

    // Base fixa de status do sistema. Sem ela, o dropdown se limita ao que o
    // período atual trouxe — e um perfil sem proposta no mês (caso comum fora
    // de admin, cujo escopo é "all") ficava com o filtro vazio, sem conseguir
    // nem acionar a busca ampla. CANCELADO fica de fora: a listagem padrão
    // continua escondendo cancelados, como sempre.
    const baseFixa = defaultStatusOrder.filter((s) => s !== "CANCELADO");
    const values = Array.from(new Set([...baseFixa, ...doLote])).filter(Boolean);

    const ordered = values.sort((a, b) => {
      const indexA = defaultStatusOrder.indexOf(a as string);
      const indexB = defaultStatusOrder.indexOf(b as string);
      if (indexA === -1 && indexB === -1) return (a as string).localeCompare(b as string, "pt-BR");
      if (indexA === -1) return 1;
      if (indexB === -1) return -1;
      return indexA - indexB;
    });

    return ["TODOS", ...ordered];
  }, [propostas]);

  /**
   * Opções do filtro Vendedor (11/10/2026): os usuários com `is_vendedor`, e nao
   * mais os nomes das linhas carregadas — ver `lib/opcoes-vendedor.ts`. Escopo
   * restrito (own/team/company): so o proprio nome, que tambem permite acionar a
   * busca ampla mesmo sem proposta no periodo; o cadastro nem e lido para ele.
   */
  const escopoRestritoDoVendedor =
    getDataScope(user, "propostas") !== "all" && Boolean(getNomeParaEscopo(user).trim());
  const [nomesDeVendedores, setNomesDeVendedores] = useState<string[] | null>(null);
  const [leituraDeVendedoresFalhou, setLeituraDeVendedoresFalhou] = useState(false);

  // So depois de saber quem e o usuario: antes disso o escopo ainda nao esta
  // resolvido e um perfil restrito leria o cadastro sem precisar.
  const usuarioCarregado = Boolean(user);

  useEffect(() => {
    if (!usuarioCarregado || escopoRestritoDoVendedor) return;
    let ativo = true;
    void (async () => {
      const nomes = await listarNomesDeVendedores();
      if (!ativo) return;
      setNomesDeVendedores(nomes);
      setLeituraDeVendedoresFalhou(nomes === null);
    })();
    return () => {
      ativo = false;
    };
  }, [usuarioCarregado, escopoRestritoDoVendedor]);

  const vendedorOptions = useMemo(
    () =>
      montarOpcoesDeVendedor({
        nomesDoCadastro: nomesDeVendedores,
        // So entram se a leitura do cadastro falhou: melhor o que a pagina tem do
        // que um filtro vazio.
        nomesDasLinhas: leituraDeVendedoresFalhou ? propostas.map((item) => item.vendedor).filter(Boolean) : [],
        leituraFalhou: leituraDeVendedoresFalhou,
        escopoRestrito: escopoRestritoDoVendedor,
        meuNome: getNomeParaEscopo(user),
        selecionado: vendedor
      }),
    [nomesDeVendedores, leituraDeVendedoresFalhou, propostas, escopoRestritoDoVendedor, user, vendedor]
  );

  const modeloOptions = useMemo(
    () => [
      { value: "TODOS_MODELOS", label: "Todos modelos" },
      { value: "AVULSO", label: "AVULSO" },
      { value: "PROPOSTA", label: "PROPOSTA" },
      // Dimensao diferente das duas de cima (AVULSO/PROPOSTA olham is_avulso;
      // esta olha encerrado_teste_em). Elas nao se anulam — um encerrado pode
      // ser avulso ou proposta —, mas sao exclusivas no mesmo drop: escolher
      // ENCERRADOS abre mao de recortar por avulso.
      { value: "ENCERRADOS", label: "ENCERRADOS (teste)" }
    ],
    []
  );

  /** Nomes dos socios pagadores (linha "Nota fiscal") e fantasia dos clientes, ja resolvidos. */
  const [nomesSocios, setNomesSocios] = useState<Record<number, string>>({});

  /**
   * Status da arte por id_int (`pedidos_artes.status`). Declarado aqui, acima
   * da lista filtrada, porque a lista do card EM ARTE consome este mapa. A busca mora mais abaixo, junto dos demais enriquecimentos.
   */
  const [statusArtePorId, setStatusArtePorId] = useState<Record<number, string>>({});
  /**
   * Nome do evento e designer do pedido (`pedidos_artes.nome_evento` e
   * `designer_nome`), da MESMA consulta do status da arte — nenhuma ida extra ao
   * banco. Pedido sem arte nao aparece nos mapas, e as linhas somem da tela.
   */
  const [eventoPorId, setEventoPorId] = useState<Record<number, string>>({});
  const [designerPorId, setDesignerPorId] = useState<Record<number, string>>({});
  /** Ultima mudanca do status da arte (26/09/2026); so para mudanca feita depois de ligar o registro. */
  const [statusArteDesdePorId, setStatusArteDesdePorId] = useState<Record<number, string>>({});
  const fetchedStatusArteIdsRef = useRef<Set<number>>(new Set());

  /**
   * O TEXTO DA BUSCA NAO E REFILTRADO AQUI (06/10/2026). Quem decide o que casa
   * com o termo e o servidor, que procura na base inteira (`fetchPropostaRows`).
   *
   * Ate entao a tela conferia de novo cada linha devolvida contra um indice
   * proprio, e esse indice so conhecia o nome da "Nota fiscal" DEPOIS de
   * carrega-lo — e ele so era carregado para as linhas que passavam no filtro.
   * O pedido achado no servidor pelo nome da nota era descartado antes de o
   * nome chegar, e a busca so dava certo quando o nome ja estava em memoria de
   * uma lista aberta antes: a mesma digitacao ora achava, ora nao.
   */
  const filteredPropostas = useMemo(() => {
    const result: typeof propostas = [];
    for (let i = 0; i < propostas.length; i++) {
      const item = propostas[i];

      let matchesStatus = true;
      if (activeCard) {
        const s = normalizeProposalStatus(item.statusInterno);
        // Cancelada fora de qualquer card (30/09/2026), como no servidor.
        if (modelo !== "ENCERRADOS" && s.startsWith("CANCEL")) continue;
        if (activeCard === "EM_ARTE") {
          // Mesmo criterio do servidor — ver `ehEmArte`.
          matchesStatus = ehEmArte(statusArtePorId[item.id_int]);
        } else if (activeCard === "ARTE_APROVADA") {
          // Mesmo criterio do servidor — `pedidoEntraNoCardArteAprovada`.
          matchesStatus = pedidoEntraNoCardArteAprovada(statusArtePorId[item.id_int], item);
        } else if (activeCard === "LIBERADAS") {
          // Mesmo predicado do filtro do select — ver `ehLiberada`.
          matchesStatus = ehLiberada(item);
        } else if (activeCard === "REVISAO_ATENDENTE") {
          matchesStatus = s === "REVISAO ATENDENTE";
        } else if (activeCard === "EM_PRODUCAO") {
          matchesStatus = ["REVISAO PRODUCAO", "EM PRODUCAO", "EM IMPRESSAO", "EM IMPRESSAO / PENDENTE", "EM ACABAMENTO", "EM ACABAMENTO / PENDENTE"].includes(s);
        }
      } else {
        // "Ativos" e "Todos status" nao escolhem um status; a exclusao dos Ativos
        // vem logo abaixo, e vale tambem com um card ligado.
        // Com o filtro E-RETRABALHO o cancelado com retrabalho vivo fica (19/10/2026),
        // como no servidor.
        // Cancelados (21/12/2026): entram com "Todos, inclusive cancelados" e na
        // busca pelo número exato; "Cancelado" pega por prefixo, como o servidor.
        matchesStatus = status === STATUS_TODOS || status === STATUS_TODOS_COM_CANCELADOS || statusEhAtivos(status)
          ? (incluirCancelados || filterTipoCobranca === "E-RETRABALHO" || item.status !== "CANCELADO")
          : status === "EM ARTE"
            ? item.status?.includes("EM ARTE")
            : status === STATUS_CANCELADO
              ? normalizeProposalStatus(item.statusInterno).startsWith("CANCEL")
              : item.status === status;
      }
      if (!matchesStatus) continue;

      // Status "Ativos" (11/10/2026): sem ENTREGUE, EM TRANSITO e CANCELADO e, se
      // nenhum modelo foi escolhido, sem Avulso e Encerrados — a mesma regra que o
      // servidor aplica (`status-ativos.ts`).
      if (!passaAtivos(item, { status, modelo, temBusca, filtroCobranca: filterTipoCobranca })) continue;

      // ENCERRADOS nao recorta por is_avulso: a consulta ja trouxe so encerrados,
      // e cair no `else` da ternaria (item.isAvulsoRaw !== true) sumiria com as
      // avulsas encerradas — tanto da lista quanto da contagem dos cards.
      const matchesModelo =
        modelo === "TODOS_MODELOS" ||
        modelo === "ENCERRADOS" ||
        (modelo === "AVULSO" ? item.isAvulsoRaw === true : item.isAvulsoRaw !== true);
      if (!matchesModelo) continue;

      const matchesVendedor = vendedor === "TODOS" || item.vendedor === vendedor;
      if (!matchesVendedor) continue;

      // Na busca ampla o período já não recorta a consulta; recortar aqui
      // devolveria o bug (o registro de outro mês voltaria a sumir).
      const matchesPeriodo =
        ignorarPeriodo ||
        periodo === "all" ||
        // A janela movel NAO e reconferida aqui, de proposito. O corte depende
        // de "agora", e o "agora" do navegador nao e o do banco: recalcular no
        // cliente faria uma linha na borda sumir da lista que o servidor acabou
        // de devolver. O servidor ja aplicou `updated_at >= inicio` e e a
        // autoridade sobre esta janela — os meses, cujo corte e uma data fixa,
        // seguem reconferidos exatamente como antes.
        periodo === PERIODO_ULTIMOS_15_DIAS ||
        (() => {
          const target = new Date(item.createdAt);
          const [y, m] = periodo.split("-").map(Number);
          return target.getFullYear() === y && target.getMonth() + 1 === m;
        })();
      if (!matchesPeriodo) continue;

      if (filterTipoCobranca === "E-RETRABALHO") {
        // A mesma regra do destaque: so cobranca de retrabalho VIVA.
        if (!item.isRetrabalho) continue;
      } else if (filterTipoCobranca !== "TODOS") {
        if (!item.tiposCobranca.some((t) => tipoEntraNoFiltroCobranca(t, filterTipoCobranca))) continue;
      }

      result.push(item);
    }

    return result.sort((a, b) => {
      // ORDEM DA LISTA (25/09/2026): REVISAO ATENDENTE, depois LIBERADO nao
      // avulso, depois o resto — dentro do grupo, a atualizacao mais recente
      // primeiro. Quem ordena a lista INTEIRA e o servidor (`fetchPropostaRows`),
      // grupo a grupo; aqui a mesma regra so mantem a pagina carregada na ordem
      // que veio, inclusive depois dos filtros locais.
      // Com o card EM_ARTE, antes de tudo o grupo de Status Arte (30/09/2026).
      if (activeCard === "EM_ARTE") {
        const arteA = grupoStatusArteDoCardEmArte(a.statusArteDoCard);
        const arteB = grupoStatusArteDoCardEmArte(b.statusArteDoCard);
        if (arteA !== arteB) return arteA - arteB;
      }
      const grupoA = grupoDaLinha(a);
      const grupoB = grupoDaLinha(b);
      if (grupoA !== grupoB) return grupoA - grupoB;

      const dateA = new Date(a.statusAlteradoEm || a.createdAt).getTime();
      const dateB = new Date(b.statusAlteradoEm || b.createdAt).getTime();
      return dateB - dateA;
    });
  }, [modelo, periodo, ignorarPeriodo, incluirCancelados, propostas, status, temBusca, vendedor, activeCard, filterTipoCobranca, statusArtePorId]);

  const visibleIdInts = useMemo(() => {
    return filteredPropostas.slice(0, 100).map((p) => p.id_int);
  }, [filteredPropostas]);

  /**
   * Previsao de envio, abaixo da forma de envio, em TODAS as linhas (11/10/2026).
   * Antes so aparecia com o card "Em Producao" ligado (27/09/2026). Fonte e
   * formato em `buscarPrazoEnvioDosPedidos`: UMA leitura pequena das linhas da
   * pagina (propostas_os_setores tem poucas linhas por pedido). Pedido sem
   * previsao nao entra no mapa e a celula nao mostra nada alem da forma de envio.
   *
   * A chave e a lista de numeros, e nao o array: `filteredPropostas` e refeito a
   * cada enriquecimento da tela, e sem a chave cada um refaria a leitura.
   */
  const [prazoEnvioPorId, setPrazoEnvioPorId] = useState<Record<number, string>>({});
  const chaveIdsPrazoEnvio = useMemo(
    () => filteredPropostas.map((p) => p.id_int).join(","),
    [filteredPropostas]
  );

  useEffect(() => {
    if (!chaveIdsPrazoEnvio) return;
    const ids = chaveIdsPrazoEnvio.split(",").map(Number);
    let ativo = true;
    void (async () => {
      const mapa = await buscarPrazoEnvioDosPedidos(ids);
      if (ativo) setPrazoEnvioPorId(mapa);
    })();
    return () => {
      ativo = false;
    };
  }, [chaveIdsPrazoEnvio, rawPropostas]);

  /**
   * Rastreio das linhas da pagina. Consulta a parte porque nem o tipo de frete
   * nem o codigo moram em `propostas`.
   *
   * NAO reaproveita `visibleIdInts`: aquele corta em 100 por conta do
   * enriquecimento de chat, que e mais caro, enquanto a lista RENDERIZA a
   * pagina inteira. Com PAGE_SIZE em 100 os dois passaram a coincidir, mas a
   * separacao FICA: sao tetos de coisas diferentes, e reuni-los devolveria o
   * defeito assim que a pagina voltasse a ser maior que o corte do chat.
   * Enquanto reusou aquele corte com a pagina em 200, toda linha da metade de
   * baixo ficava sem dado e a acao Rastrear simplesmente nao aparecia — foi
   * assim que o #20481, que esta na posicao 523 da lista padrao, ficou sem a
   * acao mesmo tendo codigo valido gravado nas tres colunas.
   */
  const idsParaRastreio = useMemo(
    () => filteredPropostas.map((p) => p.id_int),
    [filteredPropostas]
  );
  const [rastreioPorId, setRastreioPorId] = useState<Record<number, RastreioDaProposta>>({});
  const [pedidoRastreio, setPedidoRastreio] = useState<{ idInt: number; codigo: string } | null>(null);
  // "Ver conhecimento": so leitura do numero de transportadora/motoboy (nao consulta os Correios).
  const [pedidoConhecimento, setPedidoConhecimento] = useState<{ idInt: number; codigo: string } | null>(null);
  const fetchedRastreioIdsRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    const naoBuscados = idsParaRastreio.filter((id) => !fetchedRastreioIdsRef.current.has(id));
    if (naoBuscados.length === 0) return;
    let ativo = true;
    void (async () => {
      try {
        const dados = await buscarRastreioDasPropostas(naoBuscados);
        if (!ativo) return;
        naoBuscados.forEach((id) => fetchedRastreioIdsRef.current.add(id));
        setRastreioPorId((atual) => ({ ...atual, ...dados }));
      } catch (err) {
        console.error("[OrcamentosListPageReal] Erro ao buscar rastreio das propostas:", err);
      }
    })();
    return () => {
      ativo = false;
    };
  }, [idsParaRastreio]);

  /**
   * Status da arte das linhas da pagina, para a coluna "Status Arte".
   *
   * `pedidos_artes.status`, CRU — ver `status-arte-lista.service`. Consulta a
   * parte porque nao ha FK entre `pedidos_artes` e `propostas`, entao nem o
   * select da lista nem um embed do PostgREST alcancam. Uma consulta por
   * pagina, nunca por linha.
   *
   * Cobre a PAGINA INTEIRA, como `idsParaRastreio` e nao como `visibleIdInts`:
   * a coluna renderiza em toda linha, e o corte em 100 do enriquecimento de
   * chat deixaria a metade de baixo com celula vazia — que aqui significa
   * "pedido sem arte registrada", uma informacao errada.
   *
   * Parte de `propostas`, e nao de `filteredPropostas`: a lista do card EM ARTE
   * filtra com este mapa, entao ele precisa existir antes do filtro — partindo da
   * lista filtrada, o card ativo nunca buscaria nada e ficaria vazio.
   */
  const idsParaStatusArte = useMemo(
    () => propostas.map((p) => p.id_int),
    [propostas]
  );

  useEffect(() => {
    const naoBuscados = idsParaStatusArte.filter((id) => !fetchedStatusArteIdsRef.current.has(id));
    if (naoBuscados.length === 0) return;
    let ativo = true;
    void (async () => {
      try {
        const dados = await buscarArtesDasPropostas(naoBuscados);
        if (!ativo) return;
        naoBuscados.forEach((id) => fetchedStatusArteIdsRef.current.add(id));
        setStatusArtePorId((atual) => ({ ...atual, ...dados.status }));
        setEventoPorId((atual) => ({ ...atual, ...dados.evento }));
        setDesignerPorId((atual) => ({ ...atual, ...dados.designer }));
        setStatusArteDesdePorId((atual) => ({ ...atual, ...dados.desde }));
      } catch (err) {
        console.error("[OrcamentosListPageReal] Erro ao buscar status da arte das propostas:", err);
      }
    })();
    return () => {
      ativo = false;
    };
  }, [idsParaStatusArte]);

  /**
   * Link do painel do cliente das linhas da pagina, destino do botao da coluna
   * "Status Arte".
   *
   * Consulta propria, no mesmo lote de ids do status da arte: sao duas tabelas
   * diferentes e `pedidos_links_cliente` tem grant so para `authenticated`,
   * entao um erro de acesso nela nao pode derrubar a coluna inteira. Uma
   * consulta por pagina, nunca por linha.
   */
  const [linkClientePorId, setLinkClientePorId] = useState<Record<number, string>>({});
  const fetchedLinkClienteIdsRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    const naoBuscados = idsParaStatusArte.filter((id) => !fetchedLinkClienteIdsRef.current.has(id));
    if (naoBuscados.length === 0) return;
    let ativo = true;
    void (async () => {
      try {
        const dados = await buscarLinksClienteDasPropostas(naoBuscados);
        if (!ativo) return;
        naoBuscados.forEach((id) => fetchedLinkClienteIdsRef.current.add(id));
        setLinkClientePorId((atual) => ({ ...atual, ...dados }));
      } catch (err) {
        // Sem o link o botao apenas nao aparece. Mensagem seca: o erro do
        // Supabase carrega o payload, e o payload carrega URLs com token.
        console.error(
          "[OrcamentosListPageReal] Erro ao buscar links do cliente:",
          err instanceof Error ? err.message : "erro desconhecido"
        );
      }
    })();
    return () => {
      ativo = false;
    };
  }, [idsParaStatusArte]);

  /**
   * Os cadastros cujo NOME a pagina precisa resolver: o pagador indicado em
   * Dados de Faturamento (linha "Nota fiscal") e, desde 18/09/2026, o PROPRIO
   * CLIENTE — a lista passou a mostrar o nome fantasia dele, e `propostas.cliente`
   * guarda a razao social congelada no pedido, nao o fantasia de hoje.
   *
   * CONTINUA SENDO UMA CONSULTA POR PAGINA: o que mudou foi a quantidade de ids
   * dentro dela. `buscarNomesDosSocios` ja devolve fantasia na frente da razao
   * social, que e exatamente a regra pedida para as duas linhas.
   */
  const idsSocioDaPagina = useMemo(() => {
    const ids = new Set<number>();
    for (const p of filteredPropostas) {
      const cliente = Number(p.clienteId);
      if (Number.isFinite(cliente) && cliente > 0) ids.add(cliente);
      const faturado = p.idFaturado;
      if (!faturado) continue;
      if (faturado === cliente) continue;
      ids.add(faturado);
    }
    return Array.from(ids);
  }, [filteredPropostas]);

  const fetchedSocioIdsRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    const naoBuscados = idsSocioDaPagina.filter((id) => !fetchedSocioIdsRef.current.has(id));
    if (naoBuscados.length === 0) return;
    let ativo = true;
    void (async () => {
      try {
        const nomes = await buscarNomesDosSocios(naoBuscados);
        if (!ativo) return;
        naoBuscados.forEach((id) => fetchedSocioIdsRef.current.add(id));
        setNomesSocios((atual) => ({ ...atual, ...nomes }));
      } catch (err) {
        console.error("[OrcamentosListPageReal] Erro ao buscar socios pagadores:", err);
      }
    })();
    return () => {
      ativo = false;
    };
  }, [idsSocioDaPagina]);

  /** Nome do socio pagador da linha, ou null quando o proprio cliente paga. */
  /**
   * Linha "Nota fiscal": o nome fantasia de quem esta indicado em Dados de
   * Faturamento. Sem indicacao — ou com o proprio cliente indicado — a linha
   * SOME: repetir o cliente logo abaixo do nome dele nao informa nada.
   */
  function socioDaLinha(item: OrcamentoListItem): string | null {
    const faturado = item.idFaturado;
    if (!faturado || faturado === Number(item.clienteId)) return null;
    return nomesSocios[faturado] ?? null;
  }

  /**
   * Nome fantasia do cliente, com a razao social como reserva.
   *
   * `nomesSocios` ja resolve fantasia na frente de razao social. Enquanto a
   * consulta da pagina nao volta — ou para cliente sem cadastro — vale o nome
   * que veio na propria proposta, que e o que a lista sempre mostrou.
   */
  function fantasiaDaLinha(item: OrcamentoListItem): string {
    const cliente = Number(item.clienteId);
    if (Number.isFinite(cliente) && cliente > 0) {
      const resolvido = nomesSocios[cliente];
      if (resolvido) return resolvido;
    }
    return item.clienteNome;
  }

  /**
   * Opcoes do drop "Todos produtos": UMA consulta na abertura da tela, so com os
   * produtos ATIVOS (`ativo = true`; 11/10/2026). Antes os inativos entravam
   * para os pedidos antigos continuarem alcancaveis por produto; o dono decidiu
   * tirar: produto inativo nao aparece na lista nem na pesquisa do filtro.
   */
  const [opcoesProduto, setOpcoesProduto] = useState<OpcaoProduto[]>([]);
  const [carregandoProdutos, setCarregandoProdutos] = useState(true);

  useEffect(() => {
    let ativo = true;
    void (async () => {
      try {
        const client = getSupabaseClient();
        if (!client) return;
        const { data, error } = await client
          .from("produtos")
          .select("id_produto, nomeReal")
          .eq("ativo", true)
          .order("id_produto", { ascending: true })
          .returns<{ id_produto: number | null; nomeReal: string | null }[]>();
        if (!ativo) return;
        if (error) {
          console.warn("[OrcamentosListPageReal] Falha ao carregar produtos do filtro:", error.message);
          return;
        }
        setOpcoesProduto(
          (data ?? [])
            .map((linha) => ({
              id: Number(linha.id_produto),
              nome: String(linha.nomeReal ?? "").trim() || `Produto ${linha.id_produto}`
            }))
            .filter((o) => Number.isFinite(o.id) && o.id > 0)
        );
      } catch (err) {
        console.warn("[OrcamentosListPageReal] Erro ao carregar produtos do filtro:", err);
      } finally {
        if (ativo) setCarregandoProdutos(false);
      }
    })();
    return () => {
      ativo = false;
    };
  }, []);

  // Produto da URL que nao esta entre as opcoes (inativo, apagado ou valor
  // invalido, como num link antigo): sem isto a lista ficaria filtrada por ele
  // enquanto o drop mostra "Todos produtos". Volta ao padrao, o que o tira da
  // URL. So age com as opcoes carregadas: se a consulta falhou, nao limpa nada.
  useEffect(() => {
    if (carregandoProdutos || opcoesProduto.length === 0) return;
    if (produtoFiltro === "TODOS") return;
    if (opcoesProduto.some((opcao) => opcao.id === idProdutoFiltro)) return;
    setFilter("prod", "TODOS");
  }, [carregandoProdutos, opcoesProduto, produtoFiltro, idProdutoFiltro, setFilter]);

  const fetchedChatIdsRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    const uncachedIds = visibleIdInts.filter((id) => !fetchedChatIdsRef.current.has(id));
    if (uncachedIds.length === 0) return;
    let active = true;
    void (async () => {
      try {
        const freshReadInfo = loadChatReadInfo(user);
        const resMap = await getPropostaChatResumos(uncachedIds, user?.id, freshReadInfo);
        if (!active) return;
        uncachedIds.forEach((id) => fetchedChatIdsRef.current.add(id));
        setChatResumos((prev) => ({ ...prev, ...resMap }));
      } catch (err) {
        console.error("[OrcamentosListPageReal] Erro ao buscar resumos do chat em lote:", err);
      }
    })();
    return () => {
      active = false;
    };
  }, [visibleIdInts, user]);

  // Com o período ignorado, o rótulo das somas precisa dizer a verdade. Os seis
  // cards contam sobre as bases de `filtrosDoCardEmArte`, cujo `ignorarPeriodo` e
  // calculado SEM o status do select (o clique no card o zera): com um status
  // específico escolhido a lista ignora o período, mas os cards seguem no período.
  const cardsIgnoramPeriodo = Boolean(filtrosDoCardEmArte.ignorarPeriodo);
  const periodoSelecionadoLabel = useMemo(
    () => (cardsIgnoramPeriodo ? "todos os períodos" : getSelectedPeriodLabel(periodo, periodOptions)),
    [cardsIgnoramPeriodo, periodOptions, periodo]
  );

  const cardsSummary = useMemo(() => {
    let orcCnt = 0, orcTotal = 0;
    let emArteCnt = 0, emArteTotal = 0;
    let emArteTemPendencia = false;
    let arteAprovadaCnt = 0, arteAprovadaTotal = 0;
    let liberadasCnt = 0, liberadasTotal = 0;
    let revisaoCnt = 0, revisaoTotal = 0;
    let producaoCnt = 0, producaoTotal = 0;

    const filtrosDosCards = { modelo, vendedor, filterTipoCobranca, status, temBusca };

    // O periodo inteiro (`baseCardsDeStatus`), nao so a pagina: os mesmos predicados
    // de sempre sobre outra base. Sem ela (carregando ou leitura falha), a pagina.
    for (const item of baseCardsDeStatus ?? propostas) {
      if (!passaFiltrosDosCards(item, filtrosDosCards)) continue;

      const v = Number(item.total) || 0;
      orcCnt++;
      orcTotal += v;

      const s = normalizeProposalStatus(item.statusInterno);
      // Mesmo predicado do filtro do select e do clique no card — ver `ehLiberada`.
      if (ehLiberada(item)) {
        liberadasCnt++; liberadasTotal += v;
      }
      if (s === "REVISAO ATENDENTE") {
        revisaoCnt++; revisaoTotal += v;
      }
      if (["REVISAO PRODUCAO", "EM PRODUCAO", "EM IMPRESSAO", "EM IMPRESSAO / PENDENTE", "EM ACABAMENTO", "EM ACABAMENTO / PENDENTE"].includes(s)) {
        producaoCnt++; producaoTotal += v;
      }
    }

    // EM ARTE conta sobre o periodo inteiro (`baseCardEmArte`), nao sobre a
    // pagina: a base ja vem da mesma leitura da lista com o card ligado, e aqui
    // so recebe os mesmos recortes dos demais cards.
    for (const item of baseCardEmArte) {
      if (!passaFiltrosDosCards(item, filtrosDosCards)) continue;
      emArteCnt++;
      emArteTotal += Number(item.total) || 0;
      // Laranja com UMA proposta contada em "Pendente Informacao" ou
      // "Corrigir Dados". Sai da mesma base do contador, sem leitura a mais.
      if ((item.statusArteDoCard ?? []).some(statusArteEhPendenciaDoCardEmArte)) emArteTemPendencia = true;
    }

    // "Arte Aprovada" conta sobre o periodo inteiro (`baseCardArteAprovada`),
    // que ja vem filtrado pelo criterio do card no servidor.
    for (const item of baseCardArteAprovada) {
      if (!passaFiltrosDosCards(item, filtrosDosCards)) continue;
      arteAprovadaCnt++;
      arteAprovadaTotal += Number(item.total) || 0;
    }

    return {
      orcamentos: { count: orcCnt,        total: orcTotal        },
      emArte:     { count: emArteCnt,      total: emArteTotal, temPendencia: emArteTemPendencia },
      arteAprovada: { count: arteAprovadaCnt, total: arteAprovadaTotal },
      liberadas:  { count: liberadasCnt,   total: liberadasTotal  },
      revisao:    { count: revisaoCnt,     total: revisaoTotal    },
      producao:   { count: producaoCnt,    total: producaoTotal   }
    };
  }, [propostas, baseCardsDeStatus, baseCardEmArte, baseCardArteAprovada, modelo, vendedor, filterTipoCobranca, status, temBusca]);

  useEffect(() => {
    console.info("[Orcamentos][ReadOnly]", {
      source,
      loadedCount,
      warnings,
      detectedColumns: detectedColumns.slice(0, 20)
    });
  }, [detectedColumns, loadedCount, source, warnings]);



  /** "Gerar PDF da proposta" (orcamento) e "Gerar OC": os mesmos do menu de dentro da proposta. */
  async function handleGerarPDFForListItem(item: OrcamentoListItem, documento: "orcamento" | "oc" = "orcamento") {
    const isUnregistered = !item.clienteId || item.clienteId === "0" || item.clienteId === "null";
    if (isUnregistered) {
      showToast({
        type: "warning",
        title: "Geração de PDF bloqueada",
        description: "Para gerar PDF, primeiro cadastre ou vincule um cliente à proposta."
      });
      return;
    }

    // Mesma checagem da proposta: ignora acento ("GRÁFICA", "BIRÔ").
    const idEmpresa = idEmpresaDoPdf(item.empresaLabel);

    if (idEmpresa === null) {
      showToast({
        type: "error",
        title: "Empresa inválida",
        description: "A empresa selecionada para a proposta não é suportada para geração de PDF (use Ideal Grafica, Ideal Biro ou E3 Brindes)."
      });
      return;
    }

    const nomeDoc = documento === "oc" ? "a OC" : "o PDF da proposta";
    showToast({
      type: "info",
      title: documento === "oc" ? "Gerando OC" : "Gerando PDF",
      description: documento === "oc" ? "Aguarde enquanto geramos a OC..." : "Aguarde enquanto geramos o PDF da proposta comercial..."
    });

    try {
      const res = await gerarPDFProposta(item.id_int, idEmpresa, documento);
      if (res.success && res.url) {
        window.open(res.url, "_blank");
        showToast({
          type: "success",
          title: documento === "oc" ? "OC gerada" : "PDF Gerado",
          description: documento === "oc" ? "A OC foi aberta em uma nova aba." : "O PDF da proposta foi aberto em uma nova aba."
        });
      } else {
        showToast({
          type: "error",
          title: "Falha na geração",
          description: `Não foi possível gerar ${nomeDoc}.`
        });
        console.error("[Edge Function Error] Falha ao gerar PDF da proposta:", res.errorMessage);
      }
    } catch (err) {
      showToast({
        type: "error",
        title: "Erro inesperado",
        description: "Ocorreu um erro ao tentar gerar o PDF."
      });
      console.error("[PDF Error] Erro ao chamar Edge Function:", err);
    }
  }

  function handleDuplicarPropostaForListItem(item: OrcamentoListItem) {
    if (duplicando) return;
    pedirDuplicacao(item.id_int);
  }

  /**
   * "Confirmar Conferência" pelo menu Ações — a MESMA ação da Conferência.
   *
   * Aqui só se ABRE o mesmo modal (`ConfirmarLiberacaoModal`), que confirma pela
   * rota oficial `POST /api/cobrancas/confirmar`: permissão conferida no
   * servidor, cobrança já confirmada responde "já estava confirmada" sem gravar
   * de novo, `confirmado_por` e `data_confirmacao` gravados pela rota, e o
   * alerta de quitação quando a cobrança não fecha o pedido. A opção só aparece
   * para a cobrança que a Fila da Conferência (`isFilaPadrao`) aponta.
   *
   * A cobrança é relida antes de abrir: o modal precisa do objeto completo, e
   * se ela já saiu da Fila (outra pessoa conferiu) a lista só é atualizada.
   */
  async function abrirConferenciaDaCobranca(idCobranca: string) {
    if (abrindoConferenciaId) return;
    setAbrindoConferenciaId(idCobranca);
    try {
      const cobranca = await lerCobrancaPorId(idCobranca);
      if (!cobranca) {
        showToast({ type: "error", title: "Não foi possível abrir a conferência", description: "A cobrança não foi encontrada. Atualize a lista e tente de novo." });
        return;
      }
      if (!isFilaPadrao(cobranca)) {
        showToast({ type: "info", title: "Esta cobrança já não está na Fila de Conferência", description: "A lista foi atualizada." });
        triggerRefresh();
        return;
      }
      setCobrancaParaConferir(cobranca);
    } finally {
      setAbrindoConferenciaId(null);
    }
  }

  async function handleOpenCobrancaModal(item: OrcamentoListItem) {
    if (isLoadingCobrancaProposta) return;
    setIsLoadingCobrancaProposta(true);
    showToast({
      type: "info",
      title: "Carregando proposta",
      description: "Aguarde enquanto os dados da proposta são carregados..."
    });

    try {
      // Cobranças da proposta pela consulta POR PROPOSTA: desde 15/10/2026 a lista
      // não carrega mais o pagamentos_v2 inteiro. Falha de leitura não vira "sem
      // cobranças" — sem saber o que já foi cobrado, o painel não abre.
      const [data, cobrancasDaProposta] = await Promise.all([
        getPropostaDetailById(item.id_int),
        listarCobrancasDaProposta(item.id_int)
      ]);
      if (data) {
        if (!cobrancasDaProposta) {
          showToast({
            type: "error",
            title: "Não foi possível conferir as cobranças",
            description: "As cobranças desta proposta não carregaram. Tente de novo em instantes."
          });
          return;
        }
        const cobrancasAtivas = cobrancasDaProposta.filter((c) => c.status !== "CANCELADO");
        const totalCobradoReal = cobrancasAtivas.reduce((total, c) => total + (c.cartao_valor_final ?? c.valor), 0);
        const totalPropostaRounded = Math.round(data.resumo.valorTotal * 100) / 100;
        const totalCobradoRealRounded = Math.round(totalCobradoReal * 100) / 100;
        const saldoRestante = totalPropostaRounded - totalCobradoRealRounded;

        if (saldoRestante <= 0) {
          showToast({
            type: "warning",
            title: "Ação bloqueada",
            description: "Esta proposta já foi totalmente cobrada (saldo restante é R$ 0,00)."
          });
          return;
        }

        setSelectedPropostaForCobranca(data);
        setIsCobrancaModalOpen(true);
      } else {
        throw new Error("Proposta não encontrada.");
      }
    } catch (err) {
      console.error("[OrcamentosListPageReal] Error loading proposal for cobranca:", err);
      showToast({
        type: "error",
        title: "Erro ao carregar proposta",
        description: err instanceof Error ? err.message : "Não foi possível carregar os detalhes."
      });
    } finally {
      setIsLoadingCobrancaProposta(false);
    }
  }

  async function handleLiberarProducao(item: OrcamentoListItem, modo: "liberar" | "avisar" = "liberar") {
    setSelectedPropostaForLiberar(item);
    setModoAvisoProducao(modo);
    setIsLiberarModalOpen(true);
  }

  /**
   * "Retirar da Produção" (13/10/2026): o clique só ABRE o modal; quem grava é a rota
   * `/api/orcamentos/retirar-producao`, que devolve o pedido ao atendente
   * (REVISAO ATENDENTE) e recusa o que já é da produção. O modal substitui o
   * `window.confirm`: diz o que acontece e põe o foco em "Cancelar".
   */
  const [pedidoParaRetirar, setPedidoParaRetirar] = useState<OrcamentoListItem | null>(null);
  const [retirandoDaProducao, setRetirandoDaProducao] = useState(false);

  async function confirmarRetirarProducao() {
    if (!pedidoParaRetirar || retirandoDaProducao) return;
    const idInt = pedidoParaRetirar.id_int;
    setRetirandoDaProducao(true);
    try {
      const res = await retirarPropostaDaProducao(idInt);
      if (!res.success) {
        showToast({
          type: "error",
          title: "Não foi possível retirar da produção",
          description: res.errorMessage || "Erro desconhecido."
        });
      } else if (res.idempotente) {
        showToast({ type: "info", title: "Já estava com o atendente", description: `A proposta #${idInt} já está em REVISAO ATENDENTE. Nada foi gravado.` });
      } else if (res.aviso) {
        showToast({ type: "warning", title: `Proposta #${idInt} retirada, com aviso`, description: res.aviso });
      } else {
        showToast({
          type: "success",
          title: "Proposta retirada",
          description: "Saiu da fila de Produção e voltou para o atendente (REVISAO ATENDENTE)."
        });
      }
      // Em qualquer desfecho a lista relê: o pedido pode ter mudado de status por outro caminho.
      setPedidoParaRetirar(null);
      triggerRefresh();
    } finally {
      setRetirandoDaProducao(false);
    }
  }

  /**
   * Encerrar / reabrir pedido de TESTE.
   *
   * Este e o UNICO lugar do ERP com os dois lados. Nos paineis de Producao e
   * Expedicao so existe "Encerrar": o pedido marcado sai da lista na hora, entao
   * um "Reabrir" la seria codigo inalcancavel. Aqui ele continua visivel, com
   * badge — por isso o caminho de volta mora aqui.
   *
   * Nao confundir com "Retirar da Producao" logo acima: aquele desliga
   *  (o pedido deixa de ser um pedido de fabrica e so volta
   * pelo fluxo oficial, que exige REVISAO ATENDENTE). Este apenas esconde das
   * filas, sem tocar em status nem em .
   *
   * Chave `propostas.encerrar_teste` (14/09/2026), que so o Super Administrador
   * tem, pelo curinga. Sem o atalho `isAdmin`: quem nao tem a chave nao ve nem
   * "Encerrar" nem "Reabrir". A rota confere a mesma chave.
   */
  const canEncerrarTeste = hasPermissao(user, "propostas.encerrar_teste");

  /**
   * "Liberar para Produção" e "Retirar da Produção" seguem a MESMA chave do
   * catalogo (02/10/2026). Esconder o item nao protege nada: quem tranca a
   * liberacao e POST /api/orcamentos/liberar-producao, que confere a chave no
   * servidor.
   */
  const canLiberarProducao = Boolean(
    user?.isSuperAdmin || user?.isAdmin || hasPermissao(user, "propostas.release_producao")
  );
  // Só ADM vê "Confirmar Conferência" aqui; a rota confere a permissão no servidor.
  const canConfirmarConferenciaNaLista = podeVerConfirmarConferenciaNaLista(user);

  /**
   * Nota fiscal emitida trava "Retirar da Produção" (13/10/2026): o item fica
   * desligado, com o motivo. Só olha os pedidos onde o item apareceria. A trava de
   * verdade é a da rota; sem esta leitura o item fica ligado e o servidor recusa.
   */
  const idsQuePodemSerRetirados = useMemo(
    () =>
      canLiberarProducao
        ? filteredPropostas
            .filter((p) => podeVerRetirarDaProducao({ statusInterno: p.statusInterno, isPrdAprovado: p.is_prd_aprovado }))
            .map((p) => p.id_int)
        : [],
    [canLiberarProducao, filteredPropostas]
  );
  const notaQueImpedeRetirar = useNotasQueImpedemDevolucao(idsQuePodemSerRetirados, canLiberarProducao);

  // "Marcar como entregue" (11/10/2026, paliativo da migracao): so ADM e so em
  // LIBERADO. Quem grava e a rota `/api/orcamentos/marcar-entregue`, que confere
  // o ADM no servidor; aqui so o modal e a atualizacao da lista.
  const [pedidoParaMarcarEntregue, setPedidoParaMarcarEntregue] = useState<OrcamentoListItem | null>(null);
  const [marcandoEntregue, setMarcandoEntregue] = useState(false);

  async function confirmarMarcarEntregue() {
    if (!pedidoParaMarcarEntregue || marcandoEntregue) return;
    const idInt = pedidoParaMarcarEntregue.id_int;
    setMarcandoEntregue(true);
    try {
      const resposta = await marcarPedidoComoEntreguePeloServidor(idInt);
      if (!resposta.success) {
        showToast({ type: "error", title: "Não foi possível marcar como entregue", description: resposta.message });
      } else if (resposta.idempotente) {
        showToast({ type: "info", title: "Já estava entregue", description: resposta.message });
      } else if (resposta.aviso) {
        showToast({ type: "warning", title: `Proposta #${idInt} marcada como entregue, com aviso`, description: resposta.aviso });
      } else {
        showToast({ type: "success", title: "Pedido marcado como entregue", description: resposta.message });
      }
      // Em qualquer desfecho a lista relê: o pedido pode ter mudado de status por outro caminho.
      setPedidoParaMarcarEntregue(null);
      triggerRefresh();
    } finally {
      setMarcandoEntregue(false);
    }
  }
  /**
   * "Enviar para Fila de Faturamento" (13/10/2026): só ADM, só em REVISAO ATENDENTE
   * fora da fila e fora da produção. O clique ABRE o modal; quem grava (só
   * `libera_nf`) é a rota `/api/orcamentos/enviar-fila-faturamento`.
   */
  const [pedidoParaEnviarAFila, setPedidoParaEnviarAFila] = useState<OrcamentoListItem | null>(null);
  const [enviandoAFila, setEnviandoAFila] = useState(false);

  async function confirmarEnviarAFila() {
    if (!pedidoParaEnviarAFila || enviandoAFila) return;
    const idInt = pedidoParaEnviarAFila.id_int;
    setEnviandoAFila(true);
    try {
      const resposta = await enviarPedidoParaFilaPeloServidor(idInt);
      if (!resposta.success) {
        showToast({ type: "error", title: "Não foi possível enviar à Fila de Faturamento", description: resposta.message });
      } else if (resposta.idempotente) {
        showToast({ type: "info", title: "Já estava na fila", description: resposta.message });
      } else if (resposta.aviso) {
        showToast({ type: "warning", title: `Proposta #${idInt} enviada à fila, com aviso`, description: resposta.aviso });
      } else {
        showToast({ type: "success", title: "Enviado à Fila de Faturamento", description: "O pedido não passa pela Produção nem pela Expedição." });
      }
      // Em qualquer desfecho a lista relê: o pedido pode ter mudado por outro caminho.
      setPedidoParaEnviarAFila(null);
      triggerRefresh();
    } finally {
      setEnviandoAFila(false);
    }
  }
  const [encerrandoTesteId, setEncerrandoTesteId] = useState<number | null>(null);

  async function handleEncerrarTeste(item: OrcamentoListItem, encerrar: boolean) {
    if (encerrandoTesteId !== null) return;
    const ok = window.confirm(
      encerrar
        ? `Encerrar a proposta #${item.id_int} como pedido de TESTE?

` +
            `Ela sai do painel de Producao, do Kanban, da fila de impressao e da Expedicao.
` +
            `Continua nesta lista, com badge, e segue contando no faturamento.`
        : `Reabrir a proposta #${item.id_int}?

Ela volta a aparecer nas listas operacionais.`
    );
    if (!ok) return;
    setEncerrandoTesteId(item.id_int);
    try {
      const res = encerrar ? await encerrarTeste(item.id_int) : await reabrirTeste(item.id_int);
      if (res.success) {
        showToast({
          type: "success",
          title: encerrar ? "Teste encerrado" : "Proposta reaberta",
          description: encerrar
            ? `#${item.id_int} saiu das listas operacionais.`
            : `#${item.id_int} voltou para as listas operacionais.`
        });
        triggerRefresh();
      } else {
        showToast({
          type: "error",
          title: "Erro na marcacao",
          description: res.errorMessage || "Nao foi possivel concluir."
        });
      }
    } finally {
      setEncerrandoTesteId(null);
    }
  }

  /**
   * Desfazer "Nota emitida no sistema antigo" (Fila de Faturamento).
   *
   * Mora aqui pelo mesmo motivo do "Reabrir" do teste: o pedido marcado some da
   * fila, e Orcamentos e onde ele continua visivel, com badge. Limpa
   * `faturado_fora_em/por` pela rota do servidor, que confere
   * `propostas.release_nf` — a mesma chave da marcacao.
   */
  const canDesmarcarFaturadoFora = Boolean(
    user?.isSuperAdmin || user?.isAdmin || hasPermissao(user, "propostas.release_nf")
  );
  const [desmarcandoFaturadoForaId, setDesmarcandoFaturadoForaId] = useState<number | null>(null);

  async function handleDesmarcarFaturadoFora(item: OrcamentoListItem) {
    if (desmarcandoFaturadoForaId !== null) return;
    const ok = window.confirm(
      `Voltar o pedido #${item.id_int} para a Fila de Faturamento?\n\n` +
        `Remove a marca de nota emitida no sistema antigo. O pedido volta a aparecer na fila quando estiver liberado para nota, e o Faturar deixa de recusá-lo.`
    );
    if (!ok) return;
    setDesmarcandoFaturadoForaId(item.id_int);
    try {
      const res = await desmarcarFaturadoNoSistemaAntigo(item.id_int);
      if (res.success) {
        showToast({
          type: "success",
          title: "Marca removida",
          description: `#${item.id_int}: marca de nota no sistema antigo removida.`
        });
        triggerRefresh();
      } else {
        showToast({
          type: "error",
          title: "Erro ao desfazer",
          description: res.errorMessage || "Nao foi possivel concluir."
        });
      }
    } finally {
      setDesmarcandoFaturadoForaId(null);
    }
  }

  /**
   * "Liberar nota antecipada" (29/10/2026): pedido em AGUARDANDO entra na Fila de
   * Faturamento antes do pagamento (só `libera_nf`). Mesma permissão do desfazer
   * da marca de sistema antigo (`propostas.release_nf`).
   * A regra e as recusas (nota de venda, produção, sistema antigo) são do servidor.
   */
  const [notaAntecipadaEmCurso, setNotaAntecipadaEmCurso] = useState<number | null>(null);

  async function handleNotaAntecipada(item: OrcamentoListItem, liberar: boolean) {
    if (notaAntecipadaEmCurso !== null) return;
    const ok = window.confirm(
      liberar
        ? `Liberar o pedido #${item.id_int} para nota antecipada?\n\n` +
            `Ele entra na Fila de Faturamento ainda em AGUARDANDO, antes do pagamento, e a NF-e sai pelo Faturar.\n` +
            `Status, produção e cobranças não mudam. Depois de emitida a nota, não dá para desfazer.`
        : `Desfazer a liberação de nota antecipada do pedido #${item.id_int}?\n\n` +
            `Ele sai da Fila de Faturamento. Só vale enquanto não houver NF-e de venda (nem rascunho).`
    );
    if (!ok) return;
    setNotaAntecipadaEmCurso(item.id_int);
    try {
      const res = liberar ? await liberarNotaAntecipada(item.id_int) : await desfazerNotaAntecipada(item.id_int);
      if (res.success) {
        showToast({ type: res.aviso ? "warning" : "success", title: res.message, description: res.aviso || undefined });
        triggerRefresh();
      } else {
        showToast({ type: "error", title: "Não foi possível concluir", description: res.message });
      }
    } finally {
      setNotaAntecipadaEmCurso(null);
    }
  }

  /**
   * "Gerar nota de remessa (antes da venda)" (14/12/2026, caso 26634): rascunho
   * de REMESSA para quem recebe, antes da NF-e de venda. As recusas (venda já
   * autorizada, outra remessa antecipada autorizada) são de
   * `decidirRemessaAntecipada`; o rascunho abre para a conferência do Fiscal.
   */
  const canEmitNfe = Boolean(user?.isSuperAdmin || user?.isAdmin || hasPermissao(user, "fiscal.emit_nfe"));
  const [remessaAntecipadaEmCurso, setRemessaAntecipadaEmCurso] = useState<number | null>(null);

  async function handleRemessaAntecipada(item: OrcamentoListItem) {
    if (remessaAntecipadaEmCurso !== null) return;
    const ok = window.confirm(
      `Gerar a nota de remessa do pedido #${item.id_int} antes da venda?\n\n` +
        `Sai um rascunho de remessa (CFOP 5949/6949, sem cobrança) para quem recebe, no endereço de entrega do pedido. ` +
        `A nota de venda continua pelo Faturar, para o comprador, e cita a remessa.`
    );
    if (!ok) return;
    setRemessaAntecipadaEmCurso(item.id_int);
    try {
      const res = await criarRascunhoRemessaAntecipada(item.id_int);
      if (res.ok) {
        showToast({ type: "success", title: res.reaproveitado ? "Rascunho de remessa reaberto" : "Rascunho de remessa criado", description: "Confira e emita na tela da nota." });
        router.push(`/notas-fiscais/${res.id}`);
      } else {
        showToast({ type: "error", title: "Não foi possível gerar a remessa", description: res.motivo });
      }
    } finally {
      setRemessaAntecipadaEmCurso(null);
    }
  }

  async function handleCopiarPropostaInformal(item: OrcamentoListItem) {
    showToast({
      type: "info",
      title: "Carregando proposta",
      description: "Aguarde enquanto os dados da proposta são carregados..."
    });

    try {
      const data = await getPropostaDetailById(item.id_int);
      if (data) {
        const frete = data.fretes.find((freteItem) => freteItem.id === data.freteEscolhidoId);
        const text = buildPropostaInformalText({
          id_int: data.id_int,
          clienteNome: data.cliente?.nome || "Cliente não cadastrado",
          itens: data.itens,
          frete,
          resumo: data.resumo,
          formaPagamento: data.formaPagamento,
          cidade: data.enderecoEntrega?.cidade,
          uf: data.enderecoEntrega?.uf,
          modalidade: data.modalidadeFrete
        });

        await navigator.clipboard?.writeText(text);
        showToast({ type: "success", title: "Resumo copiado", description: "Proposta informal copiada para WhatsApp." });
      } else {
        throw new Error("Proposta não encontrada.");
      }
    } catch (err) {
      console.error("[OrcamentosListPageReal] Error copying proposal informal text:", err);
      showToast({
        type: "error",
        title: "Erro ao copiar proposta",
        description: err instanceof Error ? err.message : "Não foi possível carregar os detalhes."
      });
    }
  }

  function getActions(item: OrcamentoListItem) {
    const isClienteNaoCadastrado = !item.clienteId || item.clienteId === "0" || item.clienteId === "null";
    const rastreio = rastreioPorId[item.id_int];
    const chatResumo = chatResumos[item.id_int];
    const chatLabel = chatResumo && chatResumo.nao_lidas_count > 0
      ? `Ver chat interno (${chatResumo.nao_lidas_count} não lidas)`
      : "Ver chat interno";

    return [
      {
        label: "Ver proposta",
        onClick: () => {
          const tab = item.isAvulsoRaw === true ? "pagamentos" : "produtos";
          router.push(`/orcamentos/${item.id_int}?tab=${tab}`);
        }
      },
      { label: chatLabel, onClick: () => handleOpenChat(item) },
      {
        label: "Editar proposta",
        onClick: () => {
          const tab = item.isAvulsoRaw === true ? "pagamentos" : "produtos";
          router.push(`/orcamentos/${item.id_int}/editar?tab=${tab}`);
        }
      },
      { label: "Duplicar proposta", onClick: () => handleDuplicarPropostaForListItem(item) },
      /**
       * PEDIDO COMPLEMENTAR (docs/business/PEDIDO-COMPLEMENTAR.md). O menu so
       * filtra o obvio: permissao, nao avulsa, nao e ela mesma complemento e
       * status ainda antes do despacho. Pago integralmente, sem despacho
       * registrado e sem complemento aberto sao conferidos pela funcao do
       * banco no clique, e a recusa aparece no modal.
       */
      ...(hasPermissao(user, "propostas.complementar") &&
      item.isAvulsoRaw !== true &&
      item.idIntPedidoPrincipal == null &&
      STATUS_ACEITAM_PEDIDO_COMPLEMENTAR.includes(String(item.statusInterno || "").trim().toUpperCase())
        ? [{ label: "Criar Complemento", onClick: () => setSelectedPropostaForComplemento(item) }]
        : []),
      {
        label: "Copiar proposta informal",
        onClick: () => void handleCopiarPropostaInformal(item)
      },
      // O mesmo "Link pgto. externo" do menu de dentro da proposta (29/09/2026):
      // helper único, mesma rota e mesmas permissões.
      { label: "Link pgto. externo", onClick: () => void copiarLinkPagamentoExterno(item.id_int, showToast) },
      { label: "Gerar PDF da proposta", onClick: () => void handleGerarPDFForListItem(item) },
      { label: "Gerar OC", onClick: () => void handleGerarPDFForListItem(item, "oc") },
      // NOTA EMITIDA (11/09/2026): so existem quando ha nota que passa no
      // criterio unico, e cada uma so aparece se o provedor devolveu o arquivo.
      // Pedido com mais de uma AUTORIZADA oferece a ESCOLHIDA — a mais recente
      // por `data_autorizacao` —, a mesma que a etiqueta 10x15 imprime e a
      // conferencia le. Duas telas apontando para notas diferentes do mesmo
      // pedido foi o que criou `escolherNotaAutorizadaDoPedido`.
      ...(item.notaEmitida?.urlDanfe
        ? [{
            label: "Abrir DANFE (PDF)",
            onClick: () => { abrirLinkDeDocumentoFiscal(item.notaEmitida!.urlDanfe); }
          }]
        : []),
      // `url_xml` diz que HA xml; quem entrega o arquivo e a Edge Function, pela
      // `ref` — o mesmo caminho da tela de Notas Fiscais.
      ...(item.notaEmitida?.urlXml && item.notaEmitida.ref
        ? [{
            label: "Baixar XML",
            onClick: () => { window.open(urlDownloadXmlNfe(item.notaEmitida!.ref), "_blank"); }
          }]
        : []),
      ...(!isClienteNaoCadastrado ? [{ label: "Gerar cobrança", onClick: () => void handleOpenCobrancaModal(item) }] : []),
      // Uma opção por cobrança que está na Fila de Conferência (ver `abrirConferenciaDaCobranca`).
      ...(canConfirmarConferenciaNaLista
        ? item.cobrancasNaFila.map((cobrancaNaFila) => ({
            label: rotuloDaOpcaoDeConferencia(cobrancaNaFila, item.cobrancasNaFila.length),
            disabled: abrindoConferenciaId !== null,
            onClick: () => void abrirConferenciaDaCobranca(cobrancaNaFila.id)
          }))
        : []),
      // Devolução feita no app do banco: só super admin. A janela lê as cobranças
      // do pedido e diz quando não há cobrança paga em dinheiro para devolver.
      ...(podeRegistrarDevolucao(user) && item.status !== "CANCELADO" ? [{
        label: "Registrar devolução e cancelar pedido",
        destructive: true,
        onClick: () => setPedidoParaDevolver(item.id_int)
      }] : []),
      ...(canCancelarProposta && item.status !== "CANCELADO" ? [{
        label: "Cancelar proposta",
        destructive: true,
        onClick: () => {
          setSelectedPropostaForCancel(item);
          setIsCancelPropostaModalOpen(true);
        }
      }] : []),
      /**
       * "Liberar para Produção" e, no lugar dela depois de liberada, um MARCADOR
       * DE ESTADO desabilitado.
       *
       * Até 01/09/2026 "Retirar da Produção" ocupava esta posição assim que a
       * flag virava true: liberar recarregava a lista, e quem reabria o menu e
       * clicava no mesmo lugar disparava a ação OPOSTA. Aconteceu com a proposta
       * 21330 — liberada e retirada em 9 segundos pelo mesmo usuário, e parada
       * quatro dias com o cliente já tendo pago.
       *
       * O item desabilitado resolve as duas metades do problema de uma vez: o
       * clique cego não cai em nada, e quem reabre o menu vê que a liberação
       * funcionou — que era justamente a dúvida que levava ao segundo clique.
       * "Retirar" foi para o fim do menu, junto das outras ações destrutivas.
       */
      ...(!item.is_prd_aprovado && item.isAvulsoRaw !== true && item.statusInterno === "REVISAO ATENDENTE" && canLiberarProducao ? [{ label: "Liberar para Produção", onClick: () => void handleLiberarProducao(item) }] : []),
      ...(item.is_prd_aprovado && item.isAvulsoRaw !== true ? [{ label: "✓ Liberada para produção", disabled: true }] : []),
      // Aviso "Pedido em Produção" depois da liberação: enviar ou reenviar (07/11/2026).
      ...(item.is_prd_aprovado && item.isAvulsoRaw !== true && canLiberarProducao
        ? [{ label: "Aviso: pedido em produção", onClick: () => void handleLiberarProducao(item, "avisar") }]
        : []),
      // So a Fila de Faturamento, sem Producao nem Expedicao (13/10/2026). So ADM; some depois de enviado.
      ...(podeVerEnviarParaFila(user, { statusInterno: item.statusInterno, liberaNf: item.libera_nf, isPrdAprovado: item.is_prd_aprovado, faturadoForaEm: item.faturadoForaEm })
        ? [{ label: "Enviar para Fila de Faturamento", onClick: () => setPedidoParaEnviarAFila(item) }]
        : []),
      // Rastrear: so quando o frete e Correios E ha codigo gravado. Sem uma das
      // duas coisas o item nem aparece — botao que abre modal para dizer "sem
      // codigo" e ruido.
      ...(rastreio?.ehCorreios && rastreio.codigo
        ? [{
            label: "Rastrear objeto",
            onClick: () => setPedidoRastreio({ idInt: item.id_int, codigo: rastreio.codigo })
          }]
        : []),
      ...(rastreio?.ehConhecimento && rastreio.codigo
        ? [{
            label: "Ver conhecimento",
            onClick: () => setPedidoConhecimento({ idInt: item.id_int, codigo: rastreio.codigo })
          }]
        : []),
      ...(canEncerrarTeste ? [
        item.encerradoTesteEm
          ? {
              label: encerrandoTesteId === item.id_int ? "Reabrindo..." : "Reabrir (desfazer encerramento de teste)",
              onClick: () => void handleEncerrarTeste(item, false)
            }
          : {
              label: encerrandoTesteId === item.id_int ? "Encerrando teste..." : "Encerrar teste",
              destructive: true,
              onClick: () => void handleEncerrarTeste(item, true)
            }
      ] : []),
      // Nota antecipada pelo Vibe (29/10/2026): AGUARDANDO entra na Fila antes do pagamento.
      ...(podeVerLiberarNotaAntecipada(canDesmarcarFaturadoFora, { statusInterno: item.statusInterno, liberaNf: item.libera_nf, isPrdAprovado: item.is_prd_aprovado, faturadoForaEm: item.faturadoForaEm })
        ? [{
            label: notaAntecipadaEmCurso === item.id_int ? "Liberando..." : "Liberar nota antecipada (Fila de Faturamento)",
            onClick: () => void handleNotaAntecipada(item, true)
          }]
        : []),
      ...(podeVerDesfazerNotaAntecipada(canDesmarcarFaturadoFora, { statusInterno: item.statusInterno, liberaNf: item.libera_nf, isPrdAprovado: item.is_prd_aprovado, faturadoForaEm: item.faturadoForaEm })
        ? [{
            label: notaAntecipadaEmCurso === item.id_int ? "Desfazendo..." : "Desfazer nota antecipada",
            onClick: () => void handleNotaAntecipada(item, false)
          }]
        : []),
      // Remessa antes da venda (14/12/2026): pedido sem NF-e de venda autorizada.
      ...(canEmitNfe && !item.notaEmitida && item.status !== "NOVO" && item.status !== "CANCELADO"
        ? [{
            label: remessaAntecipadaEmCurso === item.id_int ? "Gerando remessa..." : "Gerar nota de remessa (antes da venda)",
            onClick: () => void handleRemessaAntecipada(item)
          }]
        : []),
      // Desfazer da acao "Nota emitida no sistema antigo" da Fila de Faturamento.
      // So aparece no pedido marcado: nao ha "marcar" aqui, a marcacao e da fila.
      ...(item.faturadoForaEm && canDesmarcarFaturadoFora
        ? [{
            label: desmarcandoFaturadoForaId === item.id_int
              ? "Voltando para a fila..."
              : "Voltar para a Fila de Faturamento (desfazer nota no sistema antigo)",
            onClick: () => void handleDesmarcarFaturadoFora(item)
          }]
        : []),
      // So ADM do cadastro (is_admin / is_super_adm, o mesmo teste do servidor), sem "desmarcar": em
      // LIBERADO (11/10/2026), no pedido que foi so a Fila de Faturamento (13/10/2026) e em APROVADO
      // sem producao (15/10/2026; OS e nota o servidor confere).
      ...(podeVerMarcarComoEntregue(user, item.statusInterno, { liberaNf: item.libera_nf, isPrdAprovado: item.is_prd_aprovado })
        ? [{
            label: "Marcar como entregue",
            destructive: true,
            onClick: () => setPedidoParaMarcarEntregue(item)
          }]
        : []),
      /**
       * ULTIMO item do menu, de proposito. Estava logo abaixo de "Liberar para
       * Producao" e herdava a posicao dela assim que a proposta era liberada —
       * ver o comentario do marcador de estado, acima. Aqui no fim, junto das
       * demais destrutivas, nenhum clique por memoria muscular a alcanca.
       *
       * Condicao, permissao e o que ela grava: tudo intocado.
       */
      // So onde a retirada vale (REVISAO PRODUCAO com a flag ligada): de EM PRODUCAO em
      // diante o item some em vez de oferecer o que o servidor recusaria. Ja e o ULTIMO
      // item do menu, longe das acoes do dia a dia.
      ...(canLiberarProducao && podeVerRetirarDaProducao({ statusInterno: item.statusInterno, isPrdAprovado: item.is_prd_aprovado })
        ? [
            notaQueImpedeRetirar.has(item.id_int)
              ? // Com nota fiscal emitida o item fica desligado e diz por que.
                { label: "Retirar da Produção (nota emitida)", destructive: true, disabled: true, title: notaQueImpedeRetirar.get(item.id_int) }
              : { label: "Retirar da Produção", destructive: true, onClick: () => setPedidoParaRetirar(item) }
          ]
        : [])
    ];
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Orcamentos"
        subtitle="Monte e acompanhe propostas comerciais com cliente, cobrança vinculada e resumo operacional."
        context="Pedidos"
        action={
          <button
            type="button"
            onClick={() => router.push("/orcamentos/novo")}
            className="rounded-2xl bg-[#0b2f4a] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#123f61]"
          >
            + Nova proposta
          </button>
        }
      />

      {isLoading ? (
        <section className="grid gap-4 md:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="h-36 animate-pulse rounded-3xl border border-slate-200 bg-white dark:bg-slate-800/40 dark:border-slate-700" />
          ))}
        </section>
      ) : (
        <section className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
          <div onClick={() => setFilters({ card: activeCard === "ORCAMENTOS" ? null : "ORCAMENTOS", status: statusAoLigarCard })} className={`cursor-pointer transition rounded-3xl ${activeCard === "ORCAMENTOS" ? "ring-4 ring-teal-500 scale-[1.02]" : "hover:scale-[1.02]"}`}>
            <SummaryCard
              title="Pedidos"
              value={cardsSummary.orcamentos.count.toString()}
              description={
                <span>
                  Soma em {periodoSelecionadoLabel}:{" "}
                  <strong className="text-base font-bold text-slate-900">{formatCurrency(cardsSummary.orcamentos.total)}</strong>
                </span>
              }
              tone={activeCard === "ORCAMENTOS" ? "info" : "neutral"}
              icon={FileText}
            />
          </div>
          <div onClick={() => setFilters({ card: activeCard === "EM_ARTE" ? null : "EM_ARTE", status: statusAoLigarCard })} className={`cursor-pointer transition rounded-3xl ${activeCard === "EM_ARTE" ? "ring-4 ring-teal-500 scale-[1.02]" : "hover:scale-[1.02]"}`}>
            <SummaryCard
              title="Em arte"
              value={falhaBaseEmArte ? "—" : cardsSummary.emArte.count.toString()}
              description={
                falhaBaseEmArte ? (
                  <span role="alert" className="font-semibold text-red-700">{AVISO_FALHA_CONTAGEM_DO_CARD}</span>
                ) : (
                <span>
                  Soma em {periodoSelecionadoLabel}:{" "}
                  <strong className="text-base font-bold text-slate-900">{formatCurrency(cardsSummary.emArte.total)}</strong>
                </span>
                )
              }
              tone={cardsSummary.emArte.temPendencia ? "warning" : activeCard === "EM_ARTE" ? "info" : "neutral"}
              icon={Palette}
            />
          </div>
          <div onClick={() => setFilters({ card: activeCard === "ARTE_APROVADA" ? null : "ARTE_APROVADA", status: statusAoLigarCard })} className={`cursor-pointer transition rounded-3xl ${activeCard === "ARTE_APROVADA" ? "ring-4 ring-teal-500 scale-[1.02]" : "hover:scale-[1.02]"}`}>
            <SummaryCard
              title="Arte Aprovada"
              value={falhaBaseArteAprovada ? "—" : cardsSummary.arteAprovada.count.toString()}
              description={
                falhaBaseArteAprovada ? (
                  <span role="alert" className="font-semibold text-red-700">{AVISO_FALHA_CONTAGEM_DO_CARD}</span>
                ) : (
                <span>
                  Soma em {periodoSelecionadoLabel}:{" "}
                  <strong className="text-base font-bold text-slate-900">{formatCurrency(cardsSummary.arteAprovada.total)}</strong>
                </span>
                )
              }
              tone={activeCard === "ARTE_APROVADA" ? "success" : "neutral"}
              icon={BadgeCheck}
            />
          </div>
          <div onClick={() => setFilters({ card: activeCard === "LIBERADAS" ? null : "LIBERADAS", status: statusAoLigarCard })} className={`cursor-pointer transition rounded-3xl ${activeCard === "LIBERADAS" ? "ring-4 ring-teal-500 scale-[1.02]" : "hover:scale-[1.02]"}`}>
            <SummaryCard
              title="Liberadas"
              value={cardsSummary.liberadas.count.toString()}
              description={
                <span>
                  Soma em {periodoSelecionadoLabel}:{" "}
                  <strong className="text-base font-bold text-slate-900">{formatCurrency(cardsSummary.liberadas.total)}</strong>
                </span>
              }
              tone={activeCard === "LIBERADAS" ? "success" : "neutral"}
              icon={WalletCards}
            />
          </div>
          <div onClick={() => setFilters({ card: activeCard === "REVISAO_ATENDENTE" ? null : "REVISAO_ATENDENTE", status: statusAoLigarCard })} className={`cursor-pointer transition rounded-3xl ${activeCard === "REVISAO_ATENDENTE" ? "ring-4 ring-teal-500 scale-[1.02]" : "hover:scale-[1.02]"}`}>
            <SummaryCard
              title="Revisão atendente"
              value={cardsSummary.revisao.count.toString()}
              description={
                <span>
                  Soma em {periodoSelecionadoLabel}:{" "}
                  <strong className="text-base font-bold text-slate-900">{formatCurrency(cardsSummary.revisao.total)}</strong>
                </span>
              }
              tone={activeCard === "REVISAO_ATENDENTE" ? "warning" : "neutral"}
              icon={CalendarDays}
            />
          </div>
          <div onClick={() => setFilters({ card: activeCard === "EM_PRODUCAO" ? null : "EM_PRODUCAO", status: statusAoLigarCard })} className={`cursor-pointer transition rounded-3xl ${activeCard === "EM_PRODUCAO" ? "ring-4 ring-teal-500 scale-[1.02]" : "hover:scale-[1.02]"}`}>
            <SummaryCard
              title="Em produção"
              value={cardsSummary.producao.count.toString()}
              description={
                <span>
                  Soma em {periodoSelecionadoLabel}:{" "}
                  <strong className="text-base font-bold text-slate-900">{formatCurrency(cardsSummary.producao.total)}</strong>
                </span>
              }
              tone={activeCard === "EM_PRODUCAO" ? "success" : "neutral"}
              icon={Printer}
            />
          </div>
        </section>
      )}

      <section className="rounded-3xl border border-[#d7e5e8] bg-white p-4 shadow-sm">
        <div className="grid gap-3 xl:grid-cols-[1fr_170px_170px_190px_170px_150px_auto] xl:items-end">
          <label className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
            {buscando ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#0f9f9a]" aria-hidden="true" />
            ) : (
              <Search className="h-4 w-4 shrink-0 text-[#0f9f9a]" />
            )}
            <input
              value={buscaDigitada}
              onChange={(event) => setBuscaDigitada(event.target.value)}
              className="w-full bg-transparent text-sm text-slate-900 outline-none"
              placeholder="Buscar por número, cliente, CPF/CNPJ, ID do cliente, nota fiscal, atendente ou evento"
              aria-busy={buscando}
            />
            {buscando ? <span className="shrink-0 text-xs font-medium text-[#0f9f9a]">Buscando...</span> : null}
            {!buscando && buscaNumeroExato ? (
              <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800" title="O número exato do pedido ou do cadastro acha o pedido em qualquer data e em qualquer status, inclusive cancelado.">
                Busca em todas as datas
              </span>
            ) : null}
          </label>

          <CampoFiltro titulo="Status" htmlFor="filtro-status">
            <select
              id="filtro-status"
              value={status}
              onChange={(event) => setFilters({ status: event.target.value, card: null })}
              className={filterSelectClass}
            >
              <option value={STATUS_ATIVOS}>Ativos</option>
              <option value={STATUS_TODOS}>Todos status</option>
              <option value={STATUS_TODOS_COM_CANCELADOS}>Todos, inclusive cancelados</option>
              {statusOptions.filter((item) => item !== "TODOS" && !String(item).toUpperCase().startsWith("CANCEL")).map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
              <option value={STATUS_CANCELADO}>Cancelado</option>
            </select>
          </CampoFiltro>

          <CampoFiltro titulo="Modelo" htmlFor="filtro-modelo">
            <select id="filtro-modelo" value={modelo} onChange={(event) => setFilter("modelo", event.target.value)} className={filterSelectClass}>
              {modeloOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </CampoFiltro>

          <CampoFiltro titulo="Produto">
            <FiltroProdutoDrop
              opcoes={opcoesProduto}
              selecionado={idProdutoFiltro}
              onSelecionar={(id) => setFilter("prod", id === null ? "TODOS" : String(id))}
              className={`${filterSelectClass} h-12`}
              carregando={carregandoProdutos}
            />
          </CampoFiltro>

          <CampoFiltro titulo="Vendedor" htmlFor="filtro-vendedor">
            <select id="filtro-vendedor" value={vendedor} onChange={(event) => setFilter("vend", event.target.value)} className={filterSelectClass}>
              <option value="TODOS">Todos vendedores</option>
              {vendedorOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </CampoFiltro>

          <CampoFiltro titulo="Cobrança" htmlFor="filtro-cobranca">
            <select id="filtro-cobranca" value={filterTipoCobranca} onChange={(event) => setFilter("cob", event.target.value as TipoCobrancaFiltro)} className={filterSelectClass}>
              <option value="TODOS">Todas cobranças</option>
              {OPCOES_FILTRO_COBRANCA.map((opcao) => (
                <option key={opcao.valor} value={opcao.valor}>
                  {opcao.rotulo}
                </option>
              ))}
            </select>
          </CampoFiltro>

          <CampoFiltro titulo="Período" htmlFor="filtro-periodo">
            <select id="filtro-periodo" value={periodo} onChange={(event) => setFilter("periodo", event.target.value)} className={filterSelectClass}>
              {periodOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {/* Curto quando existe; o `value` nao muda, e o rodape dos cards
                      segue com o `label` por extenso. */}
                  {option.labelCurto ?? option.label}
                </option>
              ))}
            </select>
          </CampoFiltro>

          <button
            type="button"
            onClick={() => {
              // Volta todos os filtros ao padrão, o que os remove da URL.
              clearFilters();
              setBuscaDigitada("");
            }}
            className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Limpar filtros
          </button>
        </div>
      </section>

      <ResponsiveList<OrcamentoListItem>
        items={filteredPropostas}
        getKey={(proposta) => proposta.id}
        isLoading={isLoading || buscaPendente}
        onRowClick={(proposta) => {
          const tab = proposta.isAvulsoRaw === true ? "pagamentos" : "produtos";
          router.push(`/orcamentos/${proposta.id_int}/editar?tab=${tab}`);
        }}
        // Leitura com erro nao e "nenhuma proposta" (17/12/2026): o aviso diz que falhou.
        emptyTitle={errorMessage ? "Não foi possível carregar os pedidos" : "Nenhuma proposta encontrada"}
        emptyDescription={
          errorMessage
            ? "A lista não tenta de novo sozinha. Atualize a página ou mude um filtro para tentar de novo."
            : "Ajuste os filtros ou crie uma nova proposta para comecar."
        }
        // Retrabalho (17/10/2026): contorno por cima do destaque de status, que continua valendo.
        getRowOutline={(proposta) => (proposta.destaqueRetrabalho ? COR_RETRABALHO : null)}
        getRowHighlight={(proposta) => {
          if (activeCard === "EM_ARTE") {
            const arte = grupoStatusArteDoCardEmArte(proposta.statusArteDoCard);
            if (arte === GRUPO_PENDENTE_INFORMACAO_DO_CARD_EM_ARTE) return DESTAQUE_PENDENTE_INFORMACAO;
            if (arte === GRUPO_ENVIAR_ARTE_DO_CARD_EM_ARTE) return DESTAQUE_ENVIAR_ARTE;
          }
          const grupo = grupoDaLinha(proposta);
          if (grupo === 0) return DESTAQUE_REVISAO;
          if (grupo === 1) return DESTAQUE_LIBERADO;
          if (grupo === 2) return DESTAQUE_AGUARDANDO_FINANCEIRO;
          if (grupo === 3) return DESTAQUE_PAGO_A_LIBERAR;
          return null;
        }}
        columns={[
          // Dois pontos maior que o corpo da tabela (text-sm, 14px) e em negrito:
          // o numero do pedido e por onde a operacao inteira se refere a linha.
          // Retrabalho: numero na cor do token e selo de texto (o destaque nao depende so da cor).
          { header: "N°", cell: (proposta) => <NumeroDoPedido idInt={proposta.id_int} retrabalho={proposta.destaqueRetrabalho} original={proposta.retrabalhoOriginal} /> },
          {
            header: "id - Cliente",
            // Clique da coluna (25/09/2026): abre a edicao do cadastro do cliente,
            // a mesma rota da lista de Clientes — e a propria tela do cadastro que
            // decide o que o usuario pode editar. Sem cadastro, vale o clique da
            // linha.
            onCellClick: (proposta) => {
              const semCadastro = !proposta.clienteId || proposta.clienteId === "0";
              if (semCadastro) {
                const tab = proposta.isAvulsoRaw === true ? "pagamentos" : "produtos";
                router.push(`/orcamentos/${proposta.id_int}/editar?tab=${tab}`);
                return;
              }
              router.push(`/cadastros/${proposta.clienteId}/editar`);
            },
            cell: (proposta) => {
              const isClienteNaoCadastrado = !proposta.clienteId || proposta.clienteId === "0";
              return (
                // O espaco que a coluna MODELO liberou (115px) vem para ca: esta
                // e a celula com mais conteudo da lista — numero, nome, fantasia,
                // "Nota fiscal" e evento — e a que mais quebrava linha. O piso de
                // 240px + 40px de padding devolve a coluna ~280px sem alargar a
                // tabela alem do que ela ja ocupava.
                <div className="min-w-[15rem]">
                  {/* 1. UMA linha para o cliente (18/09/2026): o NOME FANTASIA,
                      que e como a operacao chama o cliente. Sem fantasia — ou
                      enquanto a consulta de nomes nao volta — vale a razao
                      social, que e o que `fantasiaDaLinha` ja devolve. Os dois
                      juntos era o que a diretoria pediu para acabar. */}
                  <p className="font-medium text-slate-900">
                    {isClienteNaoCadastrado ? (
                      <>
                        {proposta.clienteNome}
                        <span className="ml-2 inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-600/20">Sem cadastro</span>
                      </>
                    ) : (
                      <>{proposta.clienteId} - {fantasiaDaLinha(proposta)}</>
                    )}
                  </p>
                  {/* 2. Nota fiscal: o fantasia de quem esta em Dados de
                      Faturamento. Sem indicacao, a linha SOME — o proprio
                      cliente nunca aparece aqui no lugar dele. */}
                  {socioDaLinha(proposta) && (
                    <p className="text-xs font-medium text-indigo-700">
                      Nota fiscal: {socioDaLinha(proposta)}
                    </p>
                  )}
                  {/* 3. Nome do Evento / Tema, do menu Artes (`pedidos_artes`).
                      Pedido sem arte nao tem evento, e a linha some. */}
                  {eventoPorId[proposta.id_int] ? (
                    <p className="text-sm font-bold text-[#0b2f4a]">{eventoPorId[proposta.id_int]}</p>
                  ) : null}
                </div>
              );
            }
          },
          {
            header: "Status",
            cell: (proposta) => (
              <div className="flex flex-col items-center gap-1">
                {/* So o status do pedido, sem " / EM ARTE" nem " / Arte aprovada":
                    a arte tem a coluna dela. E "Aguardando" some quando o pedido
                    esta pago a conferir, ficando so o "Pago / A liberar"
                    (lib/selo-aguardando-da-lista). A cor sai do rotulo exibido. */}
                {mostraSeloDoStatusNaLista(proposta.statusLabel, proposta.pagoAConfirmar) ? (
                  <StatusBadge
                    status={statusDoPedidoSemArte(proposta.statusLabel)}
                    tone={getStatusTone(statusDoPedidoSemArte(proposta.statusLabel))}
                  />
                ) : null}
                {/* Ultima mudanca real de status (26/09/2026) — `status_alterado_em`. */}
                {proposta.statusAlteradoEm || proposta.createdAt ? (
                  <span className="text-[11px] text-slate-500">{diaMesHora(proposta.statusAlteradoEm || proposta.createdAt)}</span>
                ) : null}
                {/* O status do banco não separa "não pagou" de "pagou e falta o
                    financeiro confirmar" — sem este selo o vendedor lê
                    "Aguardando" e mexe na proposta com o dinheiro já em caixa. */}
                {proposta.pagoAConfirmar ? <StatusBadge status="PAGO_A_LIBERAR" tone="info" /> : null}
                {/* NOTA EMITIDA (11/09/2026) — texto pequeno, nao badge: os
                    badges vizinhos sinalizam algo A FAZER, e nota emitida e fato
                    consumado. So aparece com nota que passa no criterio unico. */}
                {proposta.notaEmitida ? (
                  <span className="text-[10px] font-semibold whitespace-nowrap text-slate-500">
                    Nota emitida
                    {proposta.notaEmitida.numero ? ` · nº ${proposta.notaEmitida.numero}` : ""}
                  </span>
                ) : null}
                {/* Pedido de teste encerrado: sumiu dos paineis operacionais,
                    mas continua aqui. O badge E o caminho de volta — sem ele,
                    ninguem acha o que marcou para desfazer. */}
                {proposta.encerradoTesteEm ? (
                  <span
                    title={`Teste encerrado em ${formatDateTime(proposta.encerradoTesteEm)}${proposta.encerradoTestePor ? ` por ${proposta.encerradoTestePor}` : ""}. Fora dos paineis de Producao e Expedicao; segue contando no faturamento.`}
                    className="inline-flex items-center rounded-full bg-violet-50 px-2 py-0.5 text-[10px] font-semibold text-violet-800 ring-1 ring-inset ring-violet-600/20 whitespace-nowrap"
                  >
                    teste encerrado
                  </span>
                ) : null}
                {/* Nota emitida no sistema antigo: saiu da Fila de Faturamento.
                    O badge aponta o pedido; o desfazer esta no menu da linha. */}
                {proposta.faturadoForaEm ? (
                  <span
                    title={`Nota emitida no sistema antigo. Marcado em ${formatDateTime(proposta.faturadoForaEm)}${proposta.faturadoForaPor ? ` por ${proposta.faturadoForaPor}` : ""}. Fora da Fila de Faturamento; para desfazer, use o menu da linha.`}
                    className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-600/20 whitespace-nowrap"
                  >
                    faturado no sistema antigo
                  </span>
                ) : null}
                {/* Pedido complementar: aponta o pedido principal do mesmo evento. */}
                {proposta.idIntPedidoPrincipal ? (
                  <span
                    title={`Pedido complementar do #${proposta.idIntPedidoPrincipal} (mesmo evento).`}
                    className="inline-flex items-center rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-800 ring-1 ring-inset ring-sky-600/20 whitespace-nowrap"
                  >
                    Compl. de #{proposta.idIntPedidoPrincipal}
                  </span>
                ) : null}
              </div>
            ),
            align: "center"
          },
          {
            // As duas viram uma: o tipo em cima, o valor embaixo e em negrito.
            header: "Tipo cobrança / Valor total",
            // Clique da coluna (25/09/2026): abre o pedido na aba Pagamentos.
            onCellClick: (proposta) => router.push(`/orcamentos/${proposta.id_int}/editar?tab=pagamentos`),
            cell: (proposta) => (
              <div className="flex flex-col items-center">
                <span>{rotuloCobrancaNaTela(proposta.tipoCobrancaLabel)}</span>
                <span className={`font-bold ${grupoDaLinha(proposta) === 1 ? "text-emerald-800" : "text-slate-950"}`}>
                  {formatCurrency(proposta.total)}
                </span>
                {/* Registro mais recente de pagamentos_v2 (26/09/2026); sem pagamento, nada. */}
                {proposta.ultimoPagamentoEm ? (
                  <span className="text-[11px] text-slate-500">{diaMesHora(proposta.ultimoPagamentoEm)}</span>
                ) : null}
              </div>
            ),
            align: "center"
          },
          {
            // `min-w` no conteudo: a tabela e `w-full` com largura automatica, e
            // este piso e o que da a folga de ~50% pedida — a coluna media 115px
            // e passa a nao ficar abaixo de 176px (136px + os 40px de padding).
            // `whitespace-nowrap` cumpre o "sem quebrar" mesmo em nome comprido,
            // e o nome do designer, quando existe, alarga a coluna sozinho.
            header: "Atendente",
            cell: (proposta) => (
              <div className="min-w-[8.5rem]">
                <p className="whitespace-nowrap">{proposta.vendedor}</p>
                {/* Designer do pedido (`pedidos_artes.designer_nome`), da mesma
                    consulta do status da arte. Pedido sem arte nao tem designer. */}
                {designerPorId[proposta.id_int] ? (
                  <p className="whitespace-nowrap text-xs text-slate-500">{designerPorId[proposta.id_int]}</p>
                ) : null}
              </div>
            )
          },
          {
            /**
             * Status da arte, sem substituir o Status (que fica logo depois de
             * id - Cliente; esta coluna nao mudou de lugar). O sufixo
             * " / EM ARTE" do Status diz APENAS que ha arte pendente; em que pe
             * ela esta so se descobria abrindo a proposta.
             *
             * `pedidos_artes.status` CRU, desde 13/09/2026 — o mesmo valor que o
             * cabecalho do pedido mostra. Ver `status-arte-lista.service` para
             * o que a derivacao anterior fazia e por que saiu.
             */
            header: "Status Arte",
            cell: (proposta) => {
              const statusArte = statusArtePorId[proposta.id_int];
              // Pedido sem linha em `pedidos_artes`: nao ha arte registrada.
              // Celula vazia e nenhum botao.
              if (!statusArte) return null;

              const linkCliente = linkClientePorId[proposta.id_int];
              // O botao aparece sempre que houver link ATIVO, qualquer que seja
              // o status da arte (15/09/2026). A restricao aos quatro status com
              // acao do cliente, decidida em be0535d, foi revogada pelo dono.
              // Sem link ativo o botao continua sumindo: nao ha para onde levar.
              const mostraLink = Boolean(linkCliente);

              const statusArteDesde = statusArteDesdePorId[proposta.id_int];
              return (
                <div className="flex flex-col items-center gap-1">
                <div className="flex items-center justify-center gap-1.5">
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${classeDoStatusArte(statusArte)}`}
                  >
                    {statusArte}
                  </span>
                  {mostraLink ? (
                    <a
                      href={linkCliente}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Abrir o painel do cliente em nova aba"
                      className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 p-1.5 text-slate-500 transition hover:bg-slate-200 hover:text-slate-700"
                    >
                      <LinkIcon className="h-3.5 w-3.5" />
                    </a>
                  ) : null}
                </div>
                {/* Ultima mudanca do status da arte (26/09/2026); sem registro, nada. */}
                {statusArteDesde ? (
                  <span className="text-[11px] text-slate-500">{diaMesHora(statusArteDesde)}</span>
                ) : null}
                </div>
              );
            },
            align: "center"
          },
          {
            /*
              A coluna MODELO saiu da tabela em 18/09/2026, por decisao do dono.
              O CAMPO continua vivo: `item.modelo` alimenta o drop "Todos modelos
              / AVULSO / PROPOSTA / ENCERRADOS" e o indice de busca da tela, que
              leem o dado e nunca dependeram da celula. O card do mobile tambem
              segue mostrando "Modelo:", onde nao ha disputa por largura.
            */
            /**
             * ENVIO: o transporte do pedido — SEDEX, RETIRADA, a transportadora,
             * o motoboy. NAO e a modalidade (RETIRA/FOB/CIF), que e outra
             * dimensao e continua fora desta lista.
             *
             * Vem de `item.envio`, ja resolvido no mapper por
             * `nomeTransporteEfetivo` — a mesma funcao da coluna FRETE da
             * Expedicao. Pedido antigo, sem rotulo gravado, mostra "—".
             */
            header: "Envio",
            // Clique da coluna (25/09/2026): abre o pedido na aba Fretes.
            onCellClick: (proposta) => router.push(`/orcamentos/${proposta.id_int}/editar?tab=fretes`),
            cell: (proposta) => {
              // Previsao de envio (data e hora do boletim) em toda linha que tem;
              // sem previsao, so a forma de envio — sem traco nem texto de ausencia.
              const prazoEnvio = prazoEnvioPorId[proposta.id_int];
              if (!prazoEnvio) return proposta.envio || "—";
              return (
                <div className="flex flex-col items-center gap-1">
                  <span>{proposta.envio || "—"}</span>
                  <span title="Previsão de envio" className="text-[11px] text-slate-500">{prazoEnvio}</span>
                </div>
              );
            },
            align: "center"
          },
          {
            header: "Ações",
            cell: (proposta) => {
              const resumo = chatResumos[proposta.id_int];
              let btnClass = "text-slate-400 hover:bg-slate-100 hover:text-[#0b2f4a]";
              let titleText = "Chat interno";

              if (resumo) {
                if (resumo.has_recusado) {
                  btnClass = "text-red-600 bg-red-50/60 hover:bg-red-100 hover:text-red-700";
                  titleText = `Chat interno (${resumo.total_mensagens} msg) - Recusado`;
                } else if (resumo.has_pendente) {
                  btnClass = "text-amber-600 bg-amber-50/60 hover:bg-amber-100 hover:text-amber-700";
                  titleText = `Chat interno (${resumo.total_mensagens} msg) - Pendência`;
                } else if (resumo.nao_lidas_count > 0) {
                  btnClass = "text-blue-600 bg-blue-50/60 hover:bg-blue-100 hover:text-blue-700";
                  titleText = `Chat interno (${resumo.nao_lidas_count} não lida(s) de ${resumo.total_mensagens} total)`;
                } else if (resumo.total_mensagens > 0) {
                  btnClass = "text-slate-600 bg-slate-50 hover:bg-slate-100 hover:text-slate-800";
                  titleText = `Chat interno (${resumo.total_mensagens} msg)`;
                }
              }

              return (
                <div className="flex items-center justify-end gap-1">
                  <button
                    type="button"
                    onClick={() => handleOpenChat(proposta)}
                    className={`relative rounded-xl p-2 transition flex items-center justify-center ${btnClass}`}
                    title={titleText}
                  >
                    <MessageSquare className="h-4 w-4" />
                    {resumo && resumo.nao_lidas_count > 0 && (
                      <span className={`absolute -top-1 -right-1 inline-flex items-center justify-center rounded-full px-1 text-[8px] font-extrabold leading-none h-4 min-w-[16px] text-white ${
                        resumo.has_recusado
                          ? "bg-red-600"
                          : resumo.has_pendente
                          ? "bg-amber-500"
                          : "bg-blue-600"
                      }`}>
                        {resumo.nao_lidas_count}
                      </span>
                    )}
                    {resumo && resumo.total_anexos > 0 && (
                      <span className="absolute -bottom-0.5 -right-0.5 bg-slate-500 text-white rounded-full p-0.5 border border-white" title={`${resumo.total_anexos} anexo(s)`}>
                        <Paperclip className="h-2 w-2" />
                      </span>
                    )}
                  </button>
                  {/* A DANFE a um clique, na própria linha: o vendedor com o
                      cliente ao telefone não precisa abrir o menu, nem ir ao
                      Histórico de Notas. Com mais de uma nota no pedido, o
                      botão abre a lista e diz qual é qual. */}
                  <BotaoDanfe danfes={proposta.danfes} />
                  <ActionsMenu items={getActions(proposta)} />
                </div>
              );
            },
            align: "right"
          }
        ]}
        renderCard={(proposta) => (
          // O card do mobile tem estilo próprio e não passa pelo getRowHighlight
          // da tabela: o mesmo destaque é aplicado aqui, senão a revisão pendente
          // ficaria evidente só no desktop.
          <article
            key={proposta.id}
            data-retrabalho={proposta.destaqueRetrabalho ? "sim" : undefined}
            className={`rounded-3xl border p-5 shadow-sm ${
              ehRevisaoAtendente(proposta)
                ? "border-blue-200 bg-blue-50"
                : "border-[#d7e5e8] bg-white"
            }`}
            // Retrabalho: contorno na cor do token, por cima da borda do status.
            style={proposta.destaqueRetrabalho ? { outline: `2px solid ${COR_RETRABALHO}`, outlineOffset: "-2px" } : undefined}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                {proposta.destaqueRetrabalho ? (
                  <p className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[var(--retrabalho)]">
                    N° {proposta.id_int}
                    <SeloRetrabalho idIntOriginal={proposta.retrabalhoOriginal} />
                  </p>
                ) : (
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">N° {proposta.id_int}</p>
                )}
                <h3 className="mt-2 font-semibold text-slate-950">
                  {(!proposta.clienteId || proposta.clienteId === "0") ? (
                    <>
                      {proposta.clienteNome}
                      <span className="ml-2 inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-600/20">Sem cadastro</span>
                    </>
                  ) : (
                    /* Mesma regra da tabela: o fantasia, com a razao social como
                       recurso (card do mobile). */
                    <>{proposta.clienteId || "—"} - {fantasiaDaLinha(proposta)}</>
                  )}
                </h3>
                {/* Mesmo subtitulo da tabela (card do mobile). */}
                {socioDaLinha(proposta) && (
                  <p className="mt-1 text-xs font-medium text-indigo-700">
                    Nota fiscal: {socioDaLinha(proposta)}
                  </p>
                )}
                <p className="mt-1 text-sm text-slate-500">{proposta.vendedor}</p>
              </div>
              <div className="flex flex-col items-end gap-1">
                {/* Mesma regra da tabela (card do mobile). */}
                {mostraSeloDoStatusNaLista(proposta.statusLabel, proposta.pagoAConfirmar) ? (
                  <StatusBadge
                    status={statusDoPedidoSemArte(proposta.statusLabel)}
                    tone={getStatusTone(statusDoPedidoSemArte(proposta.statusLabel))}
                  />
                ) : null}
                {/* Status Arte: o mesmo selo da coluna da tabela, com o dado que a
                    lista ja carrega (`statusArtePorId`). Entrou aqui em 10/10/2026,
                    quando o complemento de arte saiu do selo do status: sem isto o
                    cartao deixaria de dizer como esta a arte. Pedido sem arte: nada. */}
                {statusArtePorId[proposta.id_int] ? (
                  <span data-status-arte-do-cartao className="flex items-center gap-1.5">
                    {/* No cartao nao ha cabecalho de coluna: a palavra diz de que e o selo. */}
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Arte</span>
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${classeDoStatusArte(statusArtePorId[proposta.id_int])}`}
                    >
                      {statusArtePorId[proposta.id_int]}
                    </span>
                  </span>
                ) : null}
                {/* Mesmo sinal do layout de tabela (card do mobile). */}
                {proposta.pagoAConfirmar ? <StatusBadge status="PAGO_A_LIBERAR" tone="info" /> : null}
                {/* NOTA EMITIDA (11/09/2026) — texto pequeno, nao badge: os
                    badges vizinhos sinalizam algo A FAZER, e nota emitida e fato
                    consumado. So aparece com nota que passa no criterio unico. */}
                {proposta.notaEmitida ? (
                  <span className="text-[10px] font-semibold whitespace-nowrap text-slate-500">
                    Nota emitida
                    {proposta.notaEmitida.numero ? ` · nº ${proposta.notaEmitida.numero}` : ""}
                  </span>
                ) : null}
                {/* Pedido de teste encerrado: sumiu dos paineis operacionais,
                    mas continua aqui. O badge E o caminho de volta — sem ele,
                    ninguem acha o que marcou para desfazer. */}
                {proposta.encerradoTesteEm ? (
                  <span
                    title={`Teste encerrado em ${formatDateTime(proposta.encerradoTesteEm)}${proposta.encerradoTestePor ? ` por ${proposta.encerradoTestePor}` : ""}. Fora dos paineis de Producao e Expedicao; segue contando no faturamento.`}
                    className="inline-flex items-center rounded-full bg-violet-50 px-2 py-0.5 text-[10px] font-semibold text-violet-800 ring-1 ring-inset ring-violet-600/20 whitespace-nowrap"
                  >
                    teste encerrado
                  </span>
                ) : null}
                {/* Nota emitida no sistema antigo: saiu da Fila de Faturamento.
                    O badge aponta o pedido; o desfazer esta no menu da linha. */}
                {proposta.faturadoForaEm ? (
                  <span
                    title={`Nota emitida no sistema antigo. Marcado em ${formatDateTime(proposta.faturadoForaEm)}${proposta.faturadoForaPor ? ` por ${proposta.faturadoForaPor}` : ""}. Fora da Fila de Faturamento; para desfazer, use o menu da linha.`}
                    className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-600/20 whitespace-nowrap"
                  >
                    faturado no sistema antigo
                  </span>
                ) : null}
                {/* Pedido complementar: aponta o pedido principal do mesmo evento. */}
                {proposta.idIntPedidoPrincipal ? (
                  <span
                    title={`Pedido complementar do #${proposta.idIntPedidoPrincipal} (mesmo evento).`}
                    className="inline-flex items-center rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-800 ring-1 ring-inset ring-sky-600/20 whitespace-nowrap"
                  >
                    Compl. de #{proposta.idIntPedidoPrincipal}
                  </span>
                ) : null}
              </div>
            </div>
            <div className="mt-4 space-y-2 text-sm text-slate-600">
              <p>Tipo cobrança: {rotuloCobrancaNaTela(proposta.tipoCobrancaLabel)}</p>
              <p>Status desde: {diaMesHora(proposta.statusAlteradoEm || proposta.createdAt) || "-"}</p>
              {proposta.ultimoPagamentoEm ? <p>Último pagamento: {diaMesHora(proposta.ultimoPagamentoEm)}</p> : null}
              <p>Modelo: {proposta.modelo}</p>
              <p>Envio: {proposta.envio || "—"}</p>
              <p className="font-semibold text-slate-900">Valor total: {formatCurrency(proposta.total)}</p>
            </div>
            <div className="mt-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const tab = proposta.isAvulsoRaw === true ? "pagamentos" : "produtos";
                    router.push(`/orcamentos/${proposta.id_int}?tab=${tab}`);
                  }}
                  className="rounded-2xl bg-[#0b2f4a] px-4 py-2 text-sm font-semibold text-white"
                >
                  Ver
                </button>
                {(() => {
                  const resumo = chatResumos[proposta.id_int];
                  let btnStyle = "border-slate-200 bg-white text-slate-700 hover:bg-slate-50";
                  let badgeBg = "bg-blue-600";
                  if (resumo) {
                    if (resumo.has_recusado) {
                      btnStyle = "border-red-200 bg-red-50 text-red-700 hover:bg-red-100";
                      badgeBg = "bg-red-600";
                    } else if (resumo.has_pendente) {
                      btnStyle = "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100";
                      badgeBg = "bg-amber-500";
                    } else if (resumo.nao_lidas_count > 0) {
                      btnStyle = "border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100";
                      badgeBg = "bg-blue-600";
                    } else if (resumo.total_mensagens > 0) {
                      btnStyle = "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100";
                    }
                  }
                  return (
                    <button
                      type="button"
                      onClick={() => handleOpenChat(proposta)}
                      className={`inline-flex items-center gap-1.5 rounded-2xl border px-3 py-2 text-sm font-semibold transition ${btnStyle}`}
                    >
                      <MessageSquare className="h-4 w-4" />
                      <span>Chat</span>
                      {resumo && resumo.nao_lidas_count > 0 && (
                        <span className={`inline-flex items-center justify-center rounded-full px-1.5 py-0.5 text-[9px] font-extrabold text-white leading-none ${badgeBg}`}>
                          {resumo.nao_lidas_count}
                        </span>
                      )}
                      {resumo && resumo.total_anexos > 0 && (
                        <span className="text-slate-400" title={`${resumo.total_anexos} anexo(s)`}>
                          <Paperclip className="h-3.5 w-3.5" />
                        </span>
                      )}
                    </button>
                  );
                })()}
              </div>
              <BotaoDanfe danfes={proposta.danfes} />
              <ActionsMenu label="Mais" items={getActions(proposta).filter((item) => item.label !== "Ver proposta")} />
            </div>
          </article>
        )}
      />

      <section className="flex flex-col gap-3 rounded-3xl border border-[#d7e5e8] bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="text-sm text-slate-600">
          <p className="font-semibold text-slate-900">
            Página {pageIndex + 1} de {totalPages || 1} · {loadedCount} propostas nesta página
          </p>
          <p className="text-xs text-slate-500">
            Total de propostas encontradas: {totalCount}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFilter("pag", Math.max(filters.pag - 1, 1))}
            disabled={pageIndex === 0 || isLoading}
            className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Anterior
          </button>
          <button
            type="button"
            onClick={() => setFilter("pag", filters.pag + 1)}
            disabled={pageIndex + 1 >= (totalPages || 1) || loadedCount < PAGE_SIZE || isLoading}
            className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Próxima
          </button>
        </div>
      </section>

      {!isLoading ? (
        <section className={`rounded-3xl border border-dashed p-4 text-sm ${
          errorMessage
            ? "border-red-300 bg-red-50 text-red-800 dark:bg-red-950/20 dark:border-red-800 dark:text-red-300"
            : "border-slate-300 bg-slate-50 text-slate-600 dark:bg-slate-800/20 dark:border-slate-700 dark:text-slate-400"
        }`}>
          <div className="flex items-start gap-3">
            <CalendarDays className={`mt-0.5 h-4 w-4 ${errorMessage ? "text-red-600" : "text-[#0f9f9a]"}`} />
            <div>
              <p className="font-semibold">
                {errorMessage
                  ? "Não foi possível carregar os pedidos. Tente novamente."
                  : `${loadedCount} pedidos carregados.`}
              </p>
              {errorMessage && (
                <p className="mt-1 text-xs">
                  {errorMessage}
                </p>
              )}
            </div>
          </div>
          {!errorMessage ? (
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Colunas detectadas: {detectedColumns.slice(0, 20).join(", ")}
              {detectedColumns.length > 20 ? "..." : ""}
            </p>
          ) : null}
        </section>
      ) : null}

      {/* As três ações que usam a lista completa de cobranças (painel de cobrança,
          Cancelar proposta e Confirmar Conferência) montam o provider SÓ quando
          abrem, e só aparecem com a carga completa — ver CobrancasSobDemanda. */}
      {isCobrancaModalOpen && selectedPropostaForCobranca && (
        <CobrancasSobDemanda
          onFechar={() => {
            setIsCobrancaModalOpen(false);
            setSelectedPropostaForCobranca(null);
          }}
        >
          <PropostaCobrancaPanel
            proposta={selectedPropostaForCobranca}
            isModalOpen={isCobrancaModalOpen}
            onOpenModal={() => setIsCobrancaModalOpen(true)}
            onCloseModal={() => {
              setIsCobrancaModalOpen(false);
              setSelectedPropostaForCobranca(null);
            }}
            onlyModal={true}
          />
        </CobrancasSobDemanda>
      )}

      {selectedPropostaForLiberar && isLiberarModalOpen && (
        <AvisoProducaoModal
          key={`${selectedPropostaForLiberar.id_int}-${modoAvisoProducao}`}
          idInt={selectedPropostaForLiberar.id_int}
          modo={modoAvisoProducao}
          onClose={() => {
            setIsLiberarModalOpen(false);
            setSelectedPropostaForLiberar(null);
          }}
          onConcluido={(liberou) => {
            setIsLiberarModalOpen(false);
            setSelectedPropostaForLiberar(null);
            if (liberou) triggerRefresh();
          }}
        />
      )}

      {selectedPropostaForCancel && isCancelPropostaModalOpen && (
        <CobrancasSobDemanda
          onFechar={() => {
            setIsCancelPropostaModalOpen(false);
            setSelectedPropostaForCancel(null);
          }}
        >
          <CancelPropostaModal
            isOpen={isCancelPropostaModalOpen}
            idInt={selectedPropostaForCancel.id_int}
            onClose={() => {
              setIsCancelPropostaModalOpen(false);
              setSelectedPropostaForCancel(null);
            }}
            onSuccess={() => {
              setSelectedPropostaForCancel(null);
              triggerRefresh();
            }}
          />
        </CobrancasSobDemanda>
      )}

      {modalDuplicar}

      {pedidoParaDevolver !== null ? (
        <RegistrarDevolucaoModal
          aberto
          idInt={pedidoParaDevolver}
          onFechar={() => setPedidoParaDevolver(null)}
          onConcluido={() => triggerRefresh()}
        />
      ) : null}

      {pedidoParaEnviarAFila && (
        <EnviarFilaFaturamentoModal
          isOpen
          propostaId={pedidoParaEnviarAFila.id_int}
          isSubmitting={enviandoAFila}
          onClose={() => setPedidoParaEnviarAFila(null)}
          onConfirm={() => void confirmarEnviarAFila()}
        />
      )}

      {pedidoParaRetirar && (
        <RetirarProducaoModal
          isOpen
          propostaId={pedidoParaRetirar.id_int}
          isSubmitting={retirandoDaProducao}
          onClose={() => setPedidoParaRetirar(null)}
          onConfirm={() => void confirmarRetirarProducao()}
        />
      )}

      {pedidoParaMarcarEntregue && (
        <MarcarEntregueModal
          isOpen
          propostaId={pedidoParaMarcarEntregue.id_int}
          daFilaSemProducao={estaNaFilaSemProducao({
            statusInterno: pedidoParaMarcarEntregue.statusInterno,
            liberaNf: pedidoParaMarcarEntregue.libera_nf,
            isPrdAprovado: pedidoParaMarcarEntregue.is_prd_aprovado
          })}
          isSubmitting={marcandoEntregue}
          onClose={() => setPedidoParaMarcarEntregue(null)}
          onConfirm={() => void confirmarMarcarEntregue()}
        />
      )}

      {cobrancaParaConferir && (
        <CobrancasSobDemanda onFechar={() => setCobrancaParaConferir(null)}>
          <ConfirmarLiberacaoModal
            isOpen
            cobranca={cobrancaParaConferir}
            onClose={() => setCobrancaParaConferir(null)}
            // A rota já respondeu quando o modal chama isto: a lista relê e a opção some do pedido.
            onSuccess={() => triggerRefresh()}
          />
        </CobrancasSobDemanda>
      )}

      {selectedPropostaForComplemento && (
        <CriarComplementoModal
          isOpen
          idInt={selectedPropostaForComplemento.id_int}
          onClose={() => setSelectedPropostaForComplemento(null)}
        />
      )}

      {pedidoConhecimento && (
        <VerConhecimentoModal
          idInt={pedidoConhecimento.idInt}
          numero={pedidoConhecimento.codigo}
          onClose={() => setPedidoConhecimento(null)}
        />
      )}

      {pedidoRastreio && (
        <RastreioPropostaModal
          idInt={pedidoRastreio.idInt}
          codigo={pedidoRastreio.codigo}
          onClose={() => setPedidoRastreio(null)}
        />
      )}
    </div>
  );
}

/**
 * O numero do pedido na coluna N°. Retrabalho: na cor do token e com o selo. A classe
 * troca (e nao se sobrepoe): no tema escuro `.text-slate-950` e `!important`.
 */
function NumeroDoPedido({ idInt, retrabalho, original }: { idInt: number; retrabalho: boolean; original: number | null }) {
  if (!retrabalho) return <span className="text-base font-bold text-slate-950">{idInt}</span>;
  return (
    <span className="flex flex-col items-start gap-1">
      <span data-numero-retrabalho className="text-base font-bold text-[var(--retrabalho)]">{idInt}</span>
      <SeloRetrabalho idIntOriginal={original} />
    </span>
  );
}
