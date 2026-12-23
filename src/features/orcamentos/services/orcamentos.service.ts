import { SupabaseClient } from "@supabase/supabase-js";
import { PROPOSTA_STATUS_GROUP_ATIVO_CLIENTE } from "@/features/orcamentos/constants";
import { getSupabaseClient } from "@/lib/supabase/client";
import { margemParaGravar } from "@/features/orcamentos/services/config-frete.service";
import {
  categoriaDerivadaDaEscolha,
  categoriaEfetiva,
  ehTransporteCategoria,
  type TransporteCategoria
} from "@/features/orcamentos/lib/transporte-categoria";
import { calculateResumo, calculateItemSubtotal, itensComOBonusDoSalvar } from "@/features/orcamentos/orcamento-utils";
import { resumoNoCentavo } from "@/features/orcamentos/lib/total-no-centavo";
import { motivoDaExclusaoRecusada } from "@/features/orcamentos/lib/motivo-exclusao-produto";
import { FORMA_RETRABALHO, cobrancaEhRetrabalho } from "@/lib/retrabalho";
import {
  TIPO_DESCONTO_TABELA_ESPECIAL,
  bonusDaEdicao,
  bonusDaProposta,
  percentualGravado
} from "@/features/orcamentos/lib/bonus-da-proposta";
import { gravarBonusDaVenda, lerBonusGravado } from "@/features/orcamentos/services/bonus-da-proposta.service";
import { totaisDaProposta } from "@/features/orcamentos/lib/total-da-proposta";
import { cobrancasNaFilaPorPedido, type CobrancaNaFilaDaLista } from "@/features/orcamentos/lib/cobrancas-na-fila";
import {
  congelarChecklistDosItensNovos,
  type ItemNovoParaCongelar
} from "@/features/orcamentos/services/boletim-snapshot.service";
// O criterio de "pedido em aberto" e o da Expedicao. Nao duplicar a lista aqui.
import { STATUS_PEDIDO_EM_ABERTO } from "@/features/expedicao/lib/pedido-em-aberto";
import {
  atualizarEnderecoDoOrcamento,
  inserirEnderecoDoOrcamento,
  salvarEnderecoDeEntrega,
  type ResultadoEndereco
} from "@/features/orcamentos/lib/endereco-entrega-proposta";
import {
  categoriaDoServico,
  categoriaPorNomeConhecido,
  ehCategoriaDeclaravel,
  ehCategoriaFrete,
  type CategoriaFrete
} from "@/features/orcamentos/lib/categoria-frete";
import {
  aplicarModalidadeNosFretes,
  exigeCotacaoEscolhida,
  faltaTransportadoraEmFob,
  estaNaFaseDeOrcamento,
  freteSeRecalculaNaGravacao,
  modalidadeCobraFrete,
  nomeTransportadoraCadastro,
  nomeTransporteEfetivo,
  valorFreteEfetivo,
  type ModalidadeFrete
} from "@/features/orcamentos/lib/modalidade-frete";
// As MESMAS barreiras da correção de frete da Expedição — ver `barreirasDaTrocaDeFrete`.
import { barreirasDaTrocaDeFrete } from "@/features/expedicao/services/corrigir-frete-simulacao";
import { vinculoPeloCardEscolhido } from "@/features/orcamentos/lib/transportadoras-parceiras";
import { transportadoraDoUltimoAbono } from "@/features/expedicao/lib/abono-frete";
import {
  freteValorDigitadoParaGravar,
  origemParaGravar,
  recusaDoFreteCalculado,
  valorDigitadoRelido
} from "@/features/orcamentos/lib/origem-frete";
import { freteCifZeroRecusado, MENSAGEM_FRETE_CIF_ZERO } from "@/features/orcamentos/lib/frete-cif-zero";
import { verificarPermissaoServerSide } from "@/lib/auth/verificar-permissao";
import type {
  SupabasePagamentoTipoCobrancaRow,
  SupabasePropostaRow,
  SupabaseProdutoPropostaRow,
  SupabaseProdutoPropostaVariacaoRow
} from "@/features/orcamentos/types.supabase";
import {
  mapSupabasePropostaRowsToListItems,
  type OrcamentoListItem,
  type OrcamentoListSource
} from "@/features/orcamentos/mappers";
import { getCadastroCompleto } from "@/features/cadastros/services/cadastros.service";
import { getProdutoByIdProduto } from "@/features/produtos/services/produtos.service";
import { listVariacoesGlobais } from "@/features/produtos/services/produto-variacoes.service";
import { buildPropostaInformalText, formatVariacoesItem, getClienteBonusPercent, isItemPrateleira, pesoUnitarioSemVariacoes, STATUS_INICIAL_MODELO } from "@/features/orcamentos/orcamento-utils";
import { listarCotacoesFrete } from "@/features/orcamentos/services/frete.service";
import { semCorreiosAcimaDoLimite } from "@/features/orcamentos/lib/cotacao-sedex";
import { freteDoTextoGravado } from "@/features/orcamentos/lib/frete-do-texto";
import { lerSituacaoFretePedido } from "@/features/orcamentos/services/situacao-frete-pedido";
import { avaliarFreteParaLiberacao, formatarPesoGramas } from "@/features/orcamentos/services/frete-desatualizado";
import { linhaParaGravarFreteManual, normalizarFreteManual, validarFreteManual } from "@/features/orcamentos/lib/frete-manual";
import { parseCurrencyBR } from "@/lib/formatters/currency";
import type { Cadastro, CadastroEndereco } from "@/features/cadastros/types";
import type { Produto } from "@/features/produtos/types";
import type {
  DadosFreteManual,
  PedidoModeloState,
  Proposta,
  PropostaFormState,
  PropostaItem,
  PropostaVariacaoEscolhida,
  PropostaFrete,
  PropostaStatus,
  TipoDescontoProposta
} from "@/features/orcamentos/types";
import {
  anularColunasEscondidas,
  checklistVisivel,
  mostraCampo,
  omitirColunasEscondidas,
  type ChecklistVisivel
} from "@/features/orcamentos/lib/checklist-lote";
import { conferirFimAntesDeGravar } from "@/features/orcamentos/services/conferir-fim-dos-lotes";
import { aplicarCorrecoesDoFim, statusCorrigeOFim, type CorrecaoDoFim } from "@/features/orcamentos/numeracao-modelo-utils";
import {
  divergenciasDeLotes,
  mensagemDasDivergencias,
  type DivergenciaDeLote
} from "@/features/orcamentos/lib/divergencia-lotes";
import { danfesDoPedido } from "@/lib/fiscal/danfes-do-pedido";
import { primeiroContatoAtivo } from "@/features/cadastros/lib/contatos-ativos";
import { padraoBuscaSemAcento, valorParaOr, digitosDeDocumentoParaBusca } from "@/features/orcamentos/lib/padrao-busca";
import {
  STATUS_CANCELADO,
  ativosValem,
  condicoesDosAtivosParaOServidor,
  statusEhEspecifico
} from "@/features/orcamentos/lib/status-ativos";
// Grupos "Aguardando financeiro" e "Pago / A liberar" da lista de Pedidos: a
// MESMA regra que a Conferencia usa por cobranca, sem copia.
import { getConferenciaStatusLabel } from "@/features/cobrancas/cobrancas-utils";
import { grafiasDoFiltroCobranca } from "@/features/cobrancas/tipos-cobranca";
import { lerTodas, type ConsultaPaginavel } from "@/lib/supabase/ler-todas";
import {
  idsComCobrancaDoTipo,
  juntarLotesNaOrdem,
  lotesDaConsulta,
  type ConsultaCobrancas
} from "@/features/orcamentos/lib/filtro-cobranca-leitura";
import { mensagensDaCopia, type MotivoDaCopia } from "@/features/orcamentos/lib/motivo-copia";
import {
  CODIGO_COBERTURA_INCOMPLETA,
  lerCobertura,
  mensagemCoberturaIncompleta
} from "@/features/cobrancas/lib/cobertura-integral";
import { recusaPorPedidoEntregue } from "@/features/orcamentos/services/pedido-entregue";
import {
  COLUNAS_NOTA_DO_PEDIDO,
  escolherNotaAutorizadaDoPedido,
  type NotaCandidata
} from "@/lib/fiscal/nota-do-pedido";


/** Limite de public.propostas.id_cliente (integer / int4). */
const MAX_INT4 = 2147483647;

/**
 * Colunas de `vw_propostas_lista` que a lista de Pedidos lê. Exportada para a
 * tela da proposta montar a MESMA linha da lista (menu Ações, 05/11/2026).
 */
export const COLUNAS_DA_LISTA_DE_PEDIDOS = "id, id_int, id_cliente, cliente, created_at, updated_at, status_alterado_em, vendedor, status_interno, valor_total, valor, is_avulso, empresa, valor_frete, em_arte, is_prd_aprovado, libera_nf, encerrado_teste_em, encerrado_teste_por, faturado_fora_em, faturado_fora_por, id_faturado, id_int_pedido_principal, modalidade_frete, frete_escolhido, motivo_copia, id_int_origem_copia";

export type OrcamentosReadFilters = {
  search?: string;
  status?: string;
  modelo?: string;
  vendedor?: string;
  filterTipoCobranca?: string;
  /**
   * `produtos.id_produto` escolhido no drop "Todos produtos". A proposta entra
   * quando tem PELO MENOS UM item daquele produto.
   */
  produto?: number;
  activeCard?: "ORCAMENTOS" | "EM_ARTE" | "ARTE_APROVADA" | "LIBERADAS" | "REVISAO_ATENDENTE" | "EM_PRODUCAO" | null;
  /**
   * Busca ampla: há texto na pesquisa ou dropdown específico selecionado.
   * Nesse modo o período é ignorado e a consulta varre o lote de até
   * LOTE_BUSCA_AMPLA registros, do mais recentemente atualizado ao mais antigo.
   */
  ignorarPeriodo?: boolean;
  /**
   * A lista mostra os cancelados (21/12/2026, lib/status-ativos
   * `listaIncluiCancelados`): "Todos, inclusive cancelados" ou busca pelo número
   * exato. Só a LISTA manda; a base dos cards não, e eles seguem sem cancelados.
   * Com um card ligado não muda nada (o card continua sem cancelados).
   */
  incluirCancelados?: boolean;
  /**
   * Visibilidade dos pedidos de TESTE encerrados (`encerrado_teste_em`).
   *
   *   OCULTAR (padrao) — fora da lista. Encerrado nao polui a operacao.
   *   SOMENTE          — so os encerrados. E a opcao "ENCERRADOS" do drop de
   *                      modelos, o atalho para revisar e reabrir.
   *   INCLUIR          — nao filtra. Usado quando ha termo de busca: quem
   *                      procura um numero ou nome especifico quer achar, mesmo
   *                      que o registro esteja encerrado.
   *
   * Mudou em 20/08/2026: antes o padrao era mostrar tudo com badge, e um botao
   * separado recortava so os encerrados. O badge continua — ele e o que permite
   * reconhecer e reabrir o registro depois de encontra-lo.
   */
  encerradosTeste?: "OCULTAR" | "SOMENTE" | "INCLUIR";
};

/**
 * Teto de registros varridos quando o período é ignorado (busca ampla).
 *
 * PRECISA SER IGUAL AO `PAGE_SIZE` DA LISTA (OrcamentosListPageReal). Na busca
 * ampla o lote é único e `from` é sempre 0, então `totalPages` só resulta em 1
 * — a página única que este modo sabe entregar — enquanto o tamanho de página
 * não for menor que este lote. Baixar um sem o outro faz a tela oferecer uma
 * página seguinte que repete a primeira: com página de 100 e lote de 200,
 * qualquer visão filtrada com mais de 100 resultados anunciava 2 páginas.
 */
const LOTE_BUSCA_AMPLA = 100;

export type OrcamentosReadResult = {
  source: OrcamentoListSource;
  propostas: OrcamentoListItem[];
  warnings: string[];
  detectedColumns: string[];
  errorMessage?: string;
  diagnostics: OrcamentosDiagnostics;
  totalCount?: number;
  page?: number;
  pageSize?: number;
  totalPages?: number;
};

export type OrcamentosDiagnostics = {
  source: OrcamentoListSource;
  hasSupabaseUrl: boolean;
  hasSupabaseAnonKey: boolean;
  clientImportPath: string;
  clientShape: string;
  queryExecuted: boolean;
  registrosRetornados: number;
  firstRowColumns: string[];
  supabaseError: string | null;
  fallbackReason: string | null;
  smoke: OrcamentosSmokeDiagnostics;
};

export type OrcamentosSmokeDiagnostics = {
  resultExists: boolean;
  resultKeys: string[];
  dataIsArray: boolean;
  dataCount: number;
  firstIdInts: Array<number | string | null>;
  errorMessage: string | null;
  status: number | null;
  statusText: string | null;
};


function getErrorMessage(error: unknown) {
  if (!error) {
    return null;
  }

  if (error instanceof Error) {
    return error.message;
  }

  if (typeof error === "string") {
    return error;
  }

  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    return typeof message === "string" ? message : JSON.stringify(error);
  }

  return JSON.stringify(error);
}

function normalizeSmokeIdInt(value: unknown): number | string | null {
  if (typeof value === "number" || typeof value === "string") {
    return value;
  }

  if (typeof value === "bigint") {
    const asNumber = Number(value);
    return Number.isFinite(asNumber) ? asNumber : value.toString();
  }

  return null;
}



function logSupabaseEnv() {
  const hasSupabaseUrl = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const hasSupabaseAnonKey = Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  let supabaseUrlHost: string | null = null;

  if (hasSupabaseUrl) {
    try {
      supabaseUrlHost = new URL(String(process.env.NEXT_PUBLIC_SUPABASE_URL)).host;
    } catch {
      supabaseUrlHost = "url-invalida";
    }
  }

  console.log("[Orcamentos][Env]", {
    hasSupabaseUrl,
    hasSupabaseAnonKey,
    supabaseUrlHost,
    supabaseAnonKeyPresent: hasSupabaseAnonKey
  });

  return {
    hasSupabaseUrl,
    hasSupabaseAnonKey
  };
}

function normalizeTipoCobranca(value: unknown) {
  if (value === null || value === undefined) {
    return "";
  }

  const text = String(value).trim();
  if (!text) {
    return "";
  }

  return text.toUpperCase();
}

function uniqueTiposCobranca(values: string[]) {
  return Array.from(new Set(values.map(normalizeTipoCobranca).filter(Boolean)));
}

function joinTiposCobranca(values: string[]) {
  const unique = uniqueTiposCobranca(values);
  return unique.length ? unique.join(" / ") : "Não gerada";
}

/**
 * Sentinela do periodo "Ultimos 15 dias (alterados)".
 *
 * Nao e um mes: os demais valores de periodo sao "AAAA-MM" e recortam por
 * `created_at`. Este recorta por `updated_at`, respondendo "o que MEXEU
 * recentemente" em vez de "o que nasceu no mes".
 *
 * `updated_at` e carimbado por DOIS triggers BEFORE UPDATE de `propostas`
 * (`propostas_set_timestamp` e `trg_set_updated_at`), os dois sem condicao: toda
 * escrita na linha recarimba, inclusive a feita por outro trigger ou por
 * migration. Medido em 01/09/2026: das 820 propostas no recorte, 78 tinham sido
 * criadas antes dele — e 59 dessas por mudanca real de `status_interno`, ou
 * seja, o pedido andou mesmo. O ruido conhecido e uma migration em massa, que
 * joga tudo que ela tocar para dentro da janela; por isso as migrations desta
 * base desarmam esses dois triggers durante backfill.
 */
export const PERIODO_ULTIMOS_15_DIAS = "ULT15";

type OrcamentosPeriodoFilter = {
  periodoKey: string;
  /** Coluna recortada. Os meses usam `created_at`; ULT15 usa `updated_at`. */
  coluna: "created_at" | "updated_at";
  inicioIso: string;
  /** Nulo = janela aberta no fim. So ULT15 usa isso; os meses seguem fechados. */
  fimExclusivoIso: string | null;
};

function getSaoPauloMidnightIso(year: number, month: number) {
  return new Date(Date.UTC(year, month - 1, 1, 3, 0, 0)).toISOString();
}

function buildPeriodoFilter(periodo: string): OrcamentosPeriodoFilter | null {
  if (!periodo || periodo === "all") {
    return null;
  }

  // Janela movel de 15 dias sobre `updated_at`, aberta no fim: sem teto, uma
  // proposta alterada durante a navegacao continua no recorte.
  if (periodo === PERIODO_ULTIMOS_15_DIAS) {
    const inicio = new Date();
    inicio.setDate(inicio.getDate() - 15);
    return {
      periodoKey: PERIODO_ULTIMOS_15_DIAS,
      coluna: "updated_at",
      inicioIso: inicio.toISOString(),
      fimExclusivoIso: null
    };
  }

  const [yearText, monthText] = periodo.split("-");
  const year = Number(yearText);
  const month = Number(monthText);

  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return null;
  }

  const inicioIso = getSaoPauloMidnightIso(year, month);
  const nextMonth = month === 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 };

  return {
    periodoKey: periodo,
    coluna: "created_at",
    inicioIso,
    fimExclusivoIso: getSaoPauloMidnightIso(nextMonth.year, nextMonth.month)
  };
}

/**
 * Os status de arte que colocam o pedido no card EM_ARTE. Decisao do dono
 * (14/09/2026; "Pendente Informacao" entrou em 15/09/2026). Lista exaustiva:
 * outro status — APROVADO inclusive — e pedido sem linha em `pedidos_artes`
 * ficam fora. "Dados Pendentes" saiu em 04/11/2026 (pedido da gerencia) e foi
 * para o card "Arte Aprovada" — ver `statusArteEntraNoCardArteAprovada`.
 *
 * Substituiu o criterio antigo (`status_interno` com " / EM ARTE" ou
 * `propostas.em_arte`). O sufixo continua na EXIBICAO do status e pode
 * divergir do card; essa divergencia e autorizada.
 */
const STATUS_ARTE_DO_CARD_EM_ARTE = [
  "Em Arte",
  "Enviar Arte",
  "Em Aprovacao",
  "Em Alteracao",
  "Apr Parcial",
  // 30/09/2026, decisao do dono: o mesmo significado de "Apr Parcial".
  "APROVADO PARCIAL",
  "Corrigir Dados",
  "Pendente Informacao"
];

/**
 * A chave de comparacao, aplicada aos dois lados: pontas aparadas (quebra de
 * linha inclusive), espacos internos colapsados, sem acento, caixa alta.
 *
 * A tabela grava "ENVIAR ARTE", "Em Alteração" e "Dados Pendentes\r\n"; a
 * comparacao absorve isso sem que ninguem altere o dado gravado.
 */
function chaveStatusArte(status: string | null | undefined): string {
  return String(status ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .toUpperCase();
}

const CHAVES_DO_CARD_EM_ARTE = new Set(STATUS_ARTE_DO_CARD_EM_ARTE.map(chaveStatusArte));

/**
 * O pedido entra no card EM_ARTE? UMA definicao, usada pelo filtro do servidor
 * e pela lista e pelo contador da tela.
 */
export function statusArteEntraNoCardEmArte(status: string | null | undefined): boolean {
  return CHAVES_DO_CARD_EM_ARTE.has(chaveStatusArte(status));
}

/**
 * ORDEM DO CARD EM_ARTE (30/09/2026, decisao do dono): com o card ligado, a
 * lista inteira vai por grupo de Status Arte, nesta ordem, e dentro do grupo
 * fica a ordem de sempre. Valores reais de `pedidos_artes.status`, comparados
 * pela mesma chave do card (sem acento, caixa alta):
 *   1. Pendente Informacao (fundo vermelho na tela)
 *   2. Enviar Arte (fundo laranja na tela)
 *   3. Em Alteracao
 *   4. Corrigir Dados
 *   5. Em Aprovacao
 *   6. Apr Parcial e APROVADO PARCIAL
 *   7. EM ARTE
 *   8. os demais
 * 04/11/2026 (gerencia): Pendente Informacao passou para o topo, antes de
 * Enviar Arte, e Dados Pendentes saiu do card (estava no grupo 4).
 */
const GRUPOS_STATUS_ARTE_DO_CARD_EM_ARTE: string[][] = [
  ["Pendente Informacao"],
  ["Enviar Arte"],
  ["Em Alteracao"],
  ["Corrigir Dados"],
  ["Em Aprovacao"],
  ["Apr Parcial", "APROVADO PARCIAL"],
  ["EM ARTE"]
];

/** Grupo de cada destaque da tela na ordem acima — a tela pinta por eles, nao por numero solto. */
export const GRUPO_PENDENTE_INFORMACAO_DO_CARD_EM_ARTE = 1;
export const GRUPO_ENVIAR_ARTE_DO_CARD_EM_ARTE = 2;

const GRUPO_POR_CHAVE_DO_CARD_EM_ARTE = new Map<string, number>(
  GRUPOS_STATUS_ARTE_DO_CARD_EM_ARTE.flatMap((valores, i) =>
    valores.map((v) => [chaveStatusArte(v), i + 1] as [string, number])
  )
);

/** Grupos 1 a 7 da ordem acima; 8 para o resto. */
export const GRUPO_DEMAIS_DO_CARD_EM_ARTE = GRUPOS_STATUS_ARTE_DO_CARD_EM_ARTE.length + 1;

/**
 * Grupo do pedido na ordem do card EM_ARTE. Recebe TODOS os status de arte do
 * pedido (`statusArteDoCard`) e fica com o mais prioritario — hoje cada pedido
 * tem uma linha so em `pedidos_artes`, mas nada no banco garante isso. Usada
 * pelo servidor (a lista inteira) e pela tela (a pagina carregada).
 */
export function grupoStatusArteDoCardEmArte(
  statuses: readonly (string | null | undefined)[] | null | undefined
): number {
  let melhor = GRUPO_DEMAIS_DO_CARD_EM_ARTE;
  for (const status of statuses ?? []) {
    const grupo = GRUPO_POR_CHAVE_DO_CARD_EM_ARTE.get(chaveStatusArte(status));
    if (grupo !== undefined && grupo < melhor) melhor = grupo;
  }
  return melhor;
}

/**
 * O pedido entra no card "Arte Aprovada" (26/09/2026)? Status Arte =
 * APROVADO, com a mesma chave de comparacao dos demais status de arte ("APROVADO
 * PARCIAL" e "Apr Parcial" nao entram). Usada pelo filtro do servidor e pela
 * lista e pelo contador da tela.
 */
export function statusArteEhAprovado(status: string | null | undefined): boolean {
  return chaveStatusArte(status) === "APROVADO";
}

/**
 * O status de arte coloca o pedido no card "Arte Aprovada"? APROVADO e, desde
 * 04/11/2026 (pedido da gerencia), tambem "Dados Pendentes" — que saiu do card
 * EM_ARTE. "Apr Parcial" e "APROVADO PARCIAL" continuam fora. Mesma chave de
 * comparacao dos demais status de arte. Usada pelo filtro do servidor e pela
 * lista da tela (`pedidoEntraNoCardArteAprovada`).
 */
export function statusArteEntraNoCardArteAprovada(status: string | null | undefined): boolean {
  const chave = chaveStatusArte(status);
  return chave === "APROVADO" || chave === "DADOS PENDENTES";
}

/**
 * Status do pedido que TIRAM o pedido do card "Arte Aprovada" (27/09/2026,
 * decisao do dono): ja entrou na producao, saiu dela ou foi cancelado. Cada um
 * com e sem " / PENDENTE". Comparacao exata com `status_interno`, igual no
 * servidor e na tela.
 */
const STATUS_BASE_FORA_DO_CARD_ARTE_APROVADA = [
  "CANCELADO",
  "ENTREGUE",
  "EM TRANSITO",
  "A RETIRAR",
  "EXPEDICAO",
  "REVISAO PRODUCAO",
  "EM PRODUCAO",
  "EM IMPRESSAO",
  "EM ACABAMENTO",
];
export const STATUS_FORA_DO_CARD_ARTE_APROVADA: readonly string[] = STATUS_BASE_FORA_DO_CARD_ARTE_APROVADA.flatMap(
  (status) => [status, `${status} / PENDENTE`]
);
const CONJUNTO_FORA_DO_CARD_ARTE_APROVADA = new Set(STATUS_FORA_DO_CARD_ARTE_APROVADA);

/**
 * O pedido entra no card "Arte Aprovada"? (27/09/2026) Status Arte = APROVADO
 * (ou "Dados Pendentes", desde 04/11/2026 — `statusArteEntraNoCardArteAprovada`),
 * `is_prd_aprovado` falso (ou vazio) e `status_interno` fora de
 * `STATUS_FORA_DO_CARD_ARTE_APROVADA`. A flag e reforco: sozinha nao basta,
 * porque ha pedido em producao e entregue com ela falsa. Status vazio entra.
 * O servidor aplica o mesmo criterio em `consultaFiltrada`.
 */
export function pedidoEntraNoCardArteAprovada(
  statusArte: string | null | undefined,
  pedido: { statusInterno?: string | null; is_prd_aprovado?: boolean | null }
): boolean {
  if (!statusArteEntraNoCardArteAprovada(statusArte)) return false;
  if (pedido.is_prd_aprovado === true) return false;
  return !CONJUNTO_FORA_DO_CARD_ARTE_APROVADA.has(String(pedido.statusInterno ?? ""));
}

/**
 * Leitura de `pedidos_artes` dos cards EM_ARTE e "Arte Aprovada" (04/11/2026):
 * em paginas de 1000 ate esgotar, em ordem estavel (`id`). Antes era uma leitura
 * so, e o banco devolve no maximo 1000 linhas por leitura: com 1579 linhas na
 * tabela, o "Arte Aprovada" perdia 579 sem ordem definida e a visao padrao
 * mostrava 5 pedidos em vez de 32. O EM_ARTE so le fora de APROVADO (262 linhas
 * hoje) e passava por estar abaixo do teto. A lista e o contador de cada card
 * saem desta mesma leitura.
 *
 * Leitura que falha em qualquer pagina devolve vazio, como antes: o card fica
 * vazio em vez de mostrar um pedaco.
 */
async function lerStatusDasArtesDosCards(
  client: SupabaseClient,
  card: "EM_ARTE" | "ARTE_APROVADA"
): Promise<{ id_int: number | string | null; status: string | null }[]> {
  const linhas: { id_int: number | string | null; status: string | null }[] = [];
  for (let inicio = 0; ; inicio += 1000) {
    let consulta = client.from("pedidos_artes").select("id, id_int, status");
    // O `.neq` so poupa trazer os aprovados, que nunca entram no EM_ARTE.
    if (card === "EM_ARTE") consulta = consulta.neq("status", "APROVADO");
    const { data, error } = await consulta.order("id", { ascending: true }).range(inicio, inicio + 999);
    if (error) {
      console.warn(`[OrcamentosService] Falha ao ler pedidos_artes para o card ${card}:`, error.message);
      return [];
    }
    linhas.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return linhas;
}

/**
 * Os status que pintam o card EM_ARTE de laranja: basta UMA proposta da lista
 * do card com um deles. Decisao do dono (15/09/2026). Os dois tambem estao em
 * `STATUS_ARTE_DO_CARD_EM_ARTE`, entao toda proposta que acende o laranja ja
 * esta no card.
 */
const STATUS_ARTE_PENDENCIA_DO_CARD_EM_ARTE = ["Pendente Informacao", "Corrigir Dados"];

const CHAVES_PENDENCIA_DO_CARD_EM_ARTE = new Set(STATUS_ARTE_PENDENCIA_DO_CARD_EM_ARTE.map(chaveStatusArte));

/** O status de arte e uma pendencia que pinta o card EM_ARTE de laranja? */
export function statusArteEhPendenciaDoCardEmArte(status: string | null | undefined): boolean {
  return CHAVES_PENDENCIA_DO_CARD_EM_ARTE.has(chaveStatusArte(status));
}

/**
 * Teto de ids de socio dobrados na busca. A condicao vai na URL do PostgREST;
 * sem limite, um termo curto como "ltda" traria milhares de ids e estouraria a
 * requisicao. 200 cobre com folga qualquer busca util — ao atingir o teto,
 * avisamos no log em vez de truncar em silencio.
 */
const LIMITE_IDS_SOCIO_BUSCA = 200;

/**
 * IDs de clientes cujo nome casa com o termo. Serve a busca por SOCIO PAGADOR
 * (`propostas.id_faturado` guarda o id, e o nome vive em `clientes`) e, desde
 * 06/10/2026, a busca pelo nome fantasia do proprio cliente (`id_cliente`).
 * Somente leitura.
 */
async function buscarIdsClientesPorNome(
  client: NonNullable<ReturnType<typeof getSupabaseClient>>,
  termo: string
): Promise<number[]> {
  const alvo = termo.trim();
  const padrao = padraoBuscaSemAcento(alvo);
  if (alvo.length < 2 || !padrao) return [];
  // `imatch` no lugar do `ilike` (06/10/2026): alem da caixa, ignora o acento e
  // o espaco sobrando — ver `padrao-busca.ts`.
  const valor = valorParaOr(padrao);
  try {
    const { data, error } = await client
      .from("clientes")
      .select("id_cliente")
      .or(`nome.imatch.${valor},fantasia.imatch.${valor},apelido.imatch.${valor}`)
      .limit(LIMITE_IDS_SOCIO_BUSCA);

    if (error) {
      console.warn("[OrcamentosService] Falha ao resolver socios na busca:", error.message);
      return [];
    }
    const ids = (data ?? [])
      .map((linha) => Number(linha.id_cliente))
      .filter((id) => Number.isFinite(id) && id > 0);

    // TETO ATINGIDO = DESISTE DA AMPLIACAO, em vez de aplicar um recorte
    // arbitrario. Medido em 21/08/2026: termos correntes como "silva" (6.831
    // clientes), "santos" (3.962), "eduardo" (805) e "joao" (526) estouram o
    // teto com folga. Como a consulta nao tem ordenacao definida, os 200
    // primeiros seriam um subconjunto imprevisivel — a mesma busca poderia
    // trazer socios diferentes a cada execucao.
    //
    // Desistir e seguro porque a condicao de socio SOMA ao `.or()`: sem ela a
    // busca continua exatamente como era antes desta mudanca, achando por
    // numero, cliente e vendedor. O usuario perde so o alcance extra, e o log
    // diz o porque — nada fica silenciosamente pela metade.
    if (ids.length >= LIMITE_IDS_SOCIO_BUSCA) {
      console.warn(
        `[OrcamentosService] Termo "${alvo}" casa com ${LIMITE_IDS_SOCIO_BUSCA}+ clientes; ` +
          `a busca por SOCIO PAGADOR foi desligada para este termo (seria um recorte arbitrario). ` +
          `A busca por numero, cliente e vendedor segue normal. Use um termo mais especifico.`
      );
      return [];
    }
    return ids;
  } catch (e) {
    console.warn("[OrcamentosService] Excecao ao resolver socios na busca:", e);
    return [];
  }
}

/**
 * IDs de clientes cujo DOCUMENTO (CPF/CNPJ) contem os digitos do termo
 * (10/10/2026). Serve so a busca pelo cliente do pedido (`id_cliente`); o socio
 * pagador continua achado pelo nome. `clientes.documento` guarda so digitos, e
 * `digitosDeDocumentoParaBusca` tira a pontuacao do termo e recusa o que e
 * numero de pedido ou nome — ver `padrao-busca.ts`. Somente leitura, sem
 * indice novo (varredura de `clientes`, a mesma tabela que a busca por nome ja
 * varre).
 */
async function buscarIdsClientesPorDocumento(
  client: NonNullable<ReturnType<typeof getSupabaseClient>>,
  termo: string
): Promise<number[]> {
  const digitos = digitosDeDocumentoParaBusca(termo);
  if (!digitos) return [];
  try {
    const { data, error } = await client
      .from("clientes")
      .select("id_cliente")
      .like("documento", `%${digitos}%`)
      .limit(LIMITE_IDS_SOCIO_BUSCA);

    if (error) {
      console.warn("[OrcamentosService] Falha ao resolver documento na busca:", error.message);
      return [];
    }
    const ids = Array.from(
      new Set(
        (data ?? [])
          .map((linha) => Number(linha.id_cliente))
          .filter((id) => Number.isFinite(id) && id > 0)
      )
    );

    // Mesmo teto e mesma decisao da busca por nome: no limite, desiste da
    // ampliacao em vez de aplicar um recorte arbitrario.
    if (ids.length >= LIMITE_IDS_SOCIO_BUSCA) {
      console.warn(
        `[OrcamentosService] Termo de documento casa com ${LIMITE_IDS_SOCIO_BUSCA}+ clientes; ` +
          `a busca por DOCUMENTO foi desligada para este termo. Digite mais digitos.`
      );
      return [];
    }
    return ids;
  } catch (e) {
    console.warn("[OrcamentosService] Excecao ao resolver documento na busca:", e);
    return [];
  }
}

/**
 * IDs de pedidos cujo NOME DO EVENTO casa com o termo (18/09/2026).
 *
 * O evento mora em `pedidos_artes.nome_evento`, e a lista so o lia por PAGINA —
 * entao "HALLOWEEN" so achava o pedido se ele ja estivesse na tela. Mesma
 * inversao que a busca por socio pagador faz com `clientes`: pre-consulta a
 * tabela do texto e dobra os ids achados no `.or()` da consulta principal.
 *
 * BARATO: 153 linhas e 304 kB em 18/09/2026, sem indice em `nome_evento` — a
 * tabela inteira cabe numa varredura, e a consulta so roda quando ha termo de
 * busca. Nenhum indice foi criado.
 *
 * SOMA, nao substitui: sem ids o `.or()` fica exatamente como era, e a busca por
 * numero, cliente, vendedor e socio segue igual. Somente leitura.
 */
async function buscarIdsPedidosPorEvento(
  client: NonNullable<ReturnType<typeof getSupabaseClient>>,
  termo: string
): Promise<number[]> {
  const alvo = termo.trim();
  const padrao = padraoBuscaSemAcento(alvo);
  if (alvo.length < 2 || !padrao) return [];
  try {
    const { data, error } = await client
      .from("pedidos_artes")
      .select("id_int")
      .filter("nome_evento", "imatch", padrao)
      .limit(LIMITE_IDS_SOCIO_BUSCA);

    if (error) {
      console.warn("[OrcamentosService] Falha ao resolver eventos na busca:", error.message);
      return [];
    }

    const ids = Array.from(
      new Set(
        (data ?? [])
          .map((linha) => Number(linha.id_int))
          .filter((id) => Number.isFinite(id) && id > 0)
      )
    );

    // Mesmo teto e mesma decisao da busca por socio: no limite, desiste da
    // ampliacao em vez de aplicar um recorte arbitrario.
    if (ids.length >= LIMITE_IDS_SOCIO_BUSCA) {
      console.warn(
        `[OrcamentosService] Termo "${alvo}" casa com ${LIMITE_IDS_SOCIO_BUSCA}+ eventos; ` +
          `a busca por NOME DO EVENTO foi desligada para este termo. Use um termo mais especifico.`
      );
      return [];
    }
    return ids;
  } catch (e) {
    console.warn("[OrcamentosService] Excecao ao resolver eventos na busca:", e);
    return [];
  }
}

/**
 * IDs de pedidos que TEM pelo menos um item do produto escolhido (18/09/2026).
 *
 * `produtos_proposta.id_produto` e a referencia estruturada ao cadastro — nao
 * texto —, entao o recorte e exato e nao depende da grafia do nome gravado no
 * item. Mesma inversao do socio pagador e do nome do evento: pre-consulta a
 * tabela que tem o dado e dobra os ids na consulta principal.
 *
 * BARATO NA ESCALA DE HOJE: 63 produtos aparecem em pedidos e o mais usado esta
 * em 342 deles (18/09/2026), entao a lista de ids cabe folgada na URL do
 * PostgREST. O teto existe para o dia em que nao couber: atingido, a funcao
 * devolve `null` e quem chama RECUSA o filtro em vez de mostrar um recorte
 * arbitrario — melhor a lista dizer "nenhum" do que mentir.
 *
 * Somente leitura.
 */
const LIMITE_IDS_PRODUTO_FILTRO = 2000;

async function buscarIdsPedidosPorProduto(
  client: NonNullable<ReturnType<typeof getSupabaseClient>>,
  idProduto: number
): Promise<number[] | null> {
  if (!Number.isFinite(idProduto) || idProduto <= 0) return [];
  try {
    const { data, error } = await client
      .from("produtos_proposta")
      .select("id_int")
      .eq("id_produto", idProduto)
      .limit(LIMITE_IDS_PRODUTO_FILTRO);

    if (error) {
      console.warn("[OrcamentosService] Falha ao resolver o filtro de produto:", error.message);
      return null;
    }

    const ids = Array.from(
      new Set(
        (data ?? [])
          .map((linha) => Number(linha.id_int))
          .filter((id) => Number.isFinite(id) && id > 0)
      )
    );

    if ((data ?? []).length >= LIMITE_IDS_PRODUTO_FILTRO) {
      console.warn(
        `[OrcamentosService] Produto ${idProduto} tem ${LIMITE_IDS_PRODUTO_FILTRO}+ itens; ` +
          `o filtro por produto nao foi aplicado para nao recortar de forma arbitraria.`
      );
      return null;
    }
    return ids;
  } catch (e) {
    console.warn("[OrcamentosService] Excecao ao resolver o filtro de produto:", e);
    return null;
  }
}

async function fetchPropostaRows(
  periodo = "all",
  page = 1,
  pageSize = 200,
  filters?: OrcamentosReadFilters
) {
  const env = logSupabaseEnv();
  const client = getSupabaseClient();
  const hasFrom = Boolean(client && typeof client.from === "function");
  const clientShape = `from:${hasFrom ? "sim" : "nao"}`;
  // Busca ampla (texto ou dropdown ativo): o período deixa de recortar a consulta.
  const buscaAmpla = filters?.ignorarPeriodo === true;
  const periodoFilter = buscaAmpla ? null : buildPeriodoFilter(periodo);

  const safePageSize = Math.min(Math.max(1, pageSize), 200);
  const safePage = Math.max(1, page);
  // Na busca ampla o resultado é sempre o lote único de até LOTE_BUSCA_AMPLA
  // registros — não há paginação além dele.
  const from = buscaAmpla ? 0 : (safePage - 1) * safePageSize;
  const to = buscaAmpla ? LOTE_BUSCA_AMPLA - 1 : safePage * safePageSize - 1;

  const smoke: OrcamentosSmokeDiagnostics = {
    resultExists: false,
    resultKeys: [],
    dataIsArray: false,
    dataCount: 0,
    firstIdInts: [],
    errorMessage: null,
    status: null,
    statusText: null
  };

  if (!client) {
    const fallbackReason = !env.hasSupabaseUrl || !env.hasSupabaseAnonKey ? "envs ausentes" : "client compartilhado retornou null";
    return {
      rows: null,
      totalCount: 0,
      diagnostics: {
        source: "mock",
        hasSupabaseUrl: env.hasSupabaseUrl,
        hasSupabaseAnonKey: env.hasSupabaseAnonKey,
        clientImportPath: "@/lib/supabase/client",
        clientShape,
        queryExecuted: false,
        registrosRetornados: 0,
        firstRowColumns: [],
        supabaseError: null,
        fallbackReason,
        smoke
      }
    };
  }

  try {
    // `encerrado_teste_em/por` viajam para a lista de proposito: aqui o pedido de
    // teste NAO some, ganha badge. Orcamentos e o unico lugar onde ele continua
    // visivel depois de marcado — e portanto o unico de onde da para reabrir.
    // `faturado_fora_em/por` pelo mesmo motivo: o pedido marcado como faturado no
    // sistema antigo some da Fila de Faturamento, e o desfazer mora aqui.
    // `modalidade_frete` e `frete_escolhido` entram para a coluna ENVIO
    // (18/09/2026): sao colunas da PROPRIA proposta, entao viajam nesta mesma
    // consulta — a lista nao ganha nenhuma ida extra ao banco por causa delas.
    // `status_alterado_em` (26/09/2026): ultima mudanca REAL de `status_interno`,
    // de `vw_propostas_lista` — ver a migration 20260926_lista_pedidos_status_alterado_em.
    const columnsToSelect = COLUNAS_DA_LISTA_DE_PEDIDOS;

    // ── Pre-consultas: rodam UMA vez e viram listas de id_int. A consulta da
    //    lista e montada depois, quantas vezes a ordenacao por grupo precisar.

    // Encerrados fora da lista por padrao. Ver `encerradosTeste` no tipo.
    const visibilidadeEncerrados = filters?.encerradosTeste ?? "OCULTAR";

    // Status de arte de cada proposta do card EM_ARTE, da MESMA pre-consulta que
    // decide quem entra. Viaja ate a lista para o card saber se ha pendencia sem
    // uma leitura a mais. Fica `null` fora do card.
    let statusArteDoCardPorId: Map<number, string[]> | null = null;
    let idsCardEmArte: number[] | null = null;
    if (filters?.activeCard === "EM_ARTE") {
      // `pedidos_artes` decide quem entra — ver `statusArteEntraNoCardEmArte`.
      // Sem FK ate `propostas`, entao pre-consulta os id_int e dobra no `.in`,
      // no mesmo molde do filtro de tipo de cobranca com `pagamentos_v2`.
      // O `.neq` so poupa trazer os aprovados, que nunca entram; a decisao e
      // a chave normalizada, feita aqui do lado de ca.
      const arteRows = await lerStatusDasArtesDosCards(client, "EM_ARTE");
      idsCardEmArte = Array.from(
        new Set(
          (arteRows || [])
            .filter((linha) => statusArteEntraNoCardEmArte(linha.status))
            .map((linha) => Number(linha.id_int))
            .filter((id) => Number.isFinite(id) && id > 0)
        )
      );
      const porId = new Map<number, string[]>();
      for (const linha of arteRows || []) {
        const id = Number(linha.id_int);
        if (!Number.isFinite(id) || id <= 0 || !statusArteEntraNoCardEmArte(linha.status)) continue;
        porId.set(id, [...(porId.get(id) ?? []), String(linha.status ?? "")]);
      }
      statusArteDoCardPorId = porId;
    }

    let condicaoBusca: string | null = null;
    if (filters?.search && filters.search.trim()) {
      const term = filters.search.trim();
      const num = Number(term);

      // SOCIO PAGADOR na busca: `propostas.id_faturado` guarda o ID de quem
      // paga, nao o nome — entao o nome so pode ser alcancado invertendo a
      // consulta. Pre-consulta `clientes` pelo termo e dobra os ids achados no
      // MESMO `.or()`, como `id_faturado.in.(...)`. Mesmo padrao que o filtro de
      // tipo de cobranca ja usa com `pagamentos_v2`.
      //
      // SOMA, nao substitui: continua achando por numero, cliente e vendedor.
      const idsSocio = await buscarIdsClientesPorNome(client, term);
      const condicaoSocio = idsSocio.length > 0 ? `id_faturado.in.(${idsSocio.join(",")})` : null;

      // NOME DO EVENTO na busca, pela mesma inversao do socio: o texto vive em
      // `pedidos_artes` e so o id volta para ca. Sem isto a busca so achava o
      // evento das linhas que ja estavam na tela.
      const idsEvento = await buscarIdsPedidosPorEvento(client, term);
      const condicaoEvento = idsEvento.length > 0 ? `id_int.in.(${idsEvento.join(",")})` : null;

      // DOCUMENTO do cliente (10/10/2026): CPF/CNPJ por trecho, com ou sem
      // pontuacao. Soma ao `.or()` como `id_cliente.in`, igual ao nome fantasia.
      const idsDocumento = await buscarIdsClientesPorDocumento(client, term);

      const condicoes: string[] = [];
      if (Number.isInteger(num) && num > 0) {
        // id_int (nº da proposta) e id_cliente são colunas numéricas → comparação exata,
        // igual ao comportamento já existente do nº da proposta.
        condicoes.push(`id_int.eq.${num}`);
        // id_cliente é integer (int4): fora da faixa o Postgres aborta a consulta inteira.
        if (num <= MAX_INT4) condicoes.push(`id_cliente.eq.${num}`);
      }
      // Nome do cliente e atendente: `imatch` com o padrao que ignora acento,
      // caixa e espaco sobrando (06/10/2026). Com `ilike`, "grafica" nao achava
      // "GRÁFICA", e uma virgula no termo quebrava o `.or()` inteiro.
      const padrao = padraoBuscaSemAcento(term);
      if (padrao) {
        const valor = valorParaOr(padrao);
        condicoes.push(`cliente.imatch.${valor}`, `vendedor.imatch.${valor}`);
      }
      if (condicaoSocio) condicoes.push(condicaoSocio);
      // O NOME QUE A LISTA MOSTRA para o cliente e o fantasia do cadastro de
      // hoje, e `propostas.cliente` guarda a razao social congelada no pedido.
      // Os mesmos ids achados em `clientes` dobram aqui como `id_cliente.in`,
      // para a busca achar o pedido pelo nome que esta na tela.
      if (idsSocio.length > 0) condicoes.push(`id_cliente.in.(${idsSocio.join(",")})`);
      if (idsDocumento.length > 0) condicoes.push(`id_cliente.in.(${idsDocumento.join(",")})`);
      if (condicaoEvento) condicoes.push(condicaoEvento);
      condicaoBusca = condicoes.join(",");
    }

    /**
     * FILTRO DE PRODUTO — recorte por `id_int`, no servidor.
     *
     * Vizinho do filtro de tipo de cobranca logo abaixo, e pela mesma mecanica:
     * os dois estreitam `id_int` e o PostgREST combina as duas condicoes com E,
     * que e o comportamento pedido para a barra inteira.
     *
     * Produto sem nenhum pedido — ou teto atingido — vira `[-1]`: a lista volta
     * vazia, em vez de ignorar o filtro em silencio.
     */
    let idsProduto: number[] | null = null;
    if (filters?.produto !== undefined && filters.produto !== null) {
      const achados = await buscarIdsPedidosPorProduto(client, Number(filters.produto));
      idsProduto = achados && achados.length > 0 ? achados : [-1];
    }

    let idsTipoCobranca: number[] | null = null;
    if (filters?.filterTipoCobranca === FORMA_RETRABALHO) {
      // E-RETRABALHO (19/10/2026): so cobranca VIVA (`cobrancaEhRetrabalho`, a mesma regra
      // do destaque). O ilike solto das outras opcoes acharia tambem a cancelada.
      const { data: retrabalhos } = await client
        .from("pagamentos_v2")
        .select("id_int, tipo_cobranca, status")
        .ilike("tipo_cobranca", FORMA_RETRABALHO);
      const vivos = Array.from(new Set((retrabalhos || []).filter(cobrancaEhRetrabalho).map((p) => p.id_int).filter(Boolean)));
      idsTipoCobranca = vivos.length > 0 ? vivos : [-1];
    }
    // As outras opcoes (12/11/2026): grafias gravadas da constante unica
    // (cobrancas/tipos-cobranca). A leitura acontece DEPOIS de `consultaFiltrada`,
    // so entre as propostas que passam pelos outros filtros, e sem o corte de
    // 1.000 linhas (lib/filtro-cobranca-leitura). Opcao desconhecida: lista vazia.
    const grafiasDoFiltro =
      filters?.filterTipoCobranca && filters.filterTipoCobranca !== "TODOS" && filters.filterTipoCobranca !== FORMA_RETRABALHO
        ? grafiasDoFiltroCobranca(filters.filterTipoCobranca)
        : null;

    // Card "Arte Aprovada": os id_int vem de `pedidos_artes`, como no EM_ARTE.
    // Mas eles NAO vao para a URL (17/12/2026): sao mais de 3 mil pedidos com arte
    // aprovada, a URL passava de 26 mil caracteres e o banco respondia 400 em toda
    // contagem. A lista de ids fica aqui e e cruzada, mais abaixo, com os
    // candidatos que o servidor ja filtra (ver `idsCardArteAprovada`).
    let artesDoCardArteAprovada: Set<number> | null = null;
    if (filters?.activeCard === "ARTE_APROVADA") {
      const artesAprovadas = await lerStatusDasArtesDosCards(client, "ARTE_APROVADA");
      artesDoCardArteAprovada = new Set(
        (artesAprovadas || [])
          .filter((linha) => statusArteEntraNoCardArteAprovada(linha.status))
          .map((linha) => Number(linha.id_int))
          .filter((id) => Number.isFinite(id) && id > 0)
      );
    }
    let idsCardArteAprovada: number[] | null = null;

    /**
     * GRUPOS DA CONFERENCIA (26/09/2026): "Aguardando financeiro" e "Pago / A
     * liberar", pela MESMA funcao da pagina Conferencia (`getConferenciaStatusLabel`),
     * aplicada a cada cobranca. O pedido entra no grupo se tiver ao menos uma
     * cobranca naquele estado; com as duas, vale "Aguardando financeiro".
     * So cobranca nao confirmada e nao cancelada pode estar em qualquer dos dois,
     * entao a leitura se limita a elas, em paginas de 1000 (teto do PostgREST).
     */
    const idsAguardandoFinanceiro = new Set<number>();
    const idsPagoALiberar = new Set<number>();
    for (let inicio = 0; ; inicio += 1000) {
      const { data: abertas, error: erroAbertas } = await client
        .from("pagamentos_v2")
        .select("id, id_int, status, confirmado, confirmado_por, tipo_cobranca, valor")
        .or("confirmado.is.null,confirmado.eq.false")
        .neq("status", "CANCELADO")
        .order("id", { ascending: true })
        .range(inicio, inicio + 999);
      if (erroAbertas) {
        console.warn("[OrcamentosService] Falha ao ler pagamentos_v2 para os grupos da Conferencia:", erroAbertas.message);
        break;
      }
      for (const cobranca of abertas ?? []) {
        const id = Number(cobranca.id_int);
        if (!Number.isFinite(id) || id <= 0) continue;
        const rotulo = getConferenciaStatusLabel({
          ...cobranca,
          cliente_restricao: null,
          cliente_limite_credito: null,
          cliente_credito: null
        } as unknown as Parameters<typeof getConferenciaStatusLabel>[0]);
        if (rotulo === "Aguardando financeiro") idsAguardandoFinanceiro.add(id);
        else if (rotulo === "Pago / A liberar") idsPagoALiberar.add(id);
      }
      if (!abertas || abertas.length < 1000) break;
    }
    for (const id of idsAguardandoFinanceiro) idsPagoALiberar.delete(id);

    /**
     * A consulta da lista com TODOS os filtros da barra — os mesmos de sempre,
     * na mesma ordem. Montada de novo para cada grupo da ordenacao abaixo
     * (supabase-js nao clona consulta), sempre a partir das pre-consultas acima.
     */
    // `recorte` (12/11/2026, filtro Cobranca): `colunas` para ler so o id_int dos
    // candidatos; `idsCobranca` e o lote de numeros desta chamada (padrao: todos).
    const consultaFiltrada = (
      opcoes?: { count: "exact"; head?: boolean },
      // `semIdsDoCard` (17/12/2026): a leitura dos candidatos do card "Arte
      // Aprovada" roda antes de os ids do card existirem.
      recorte?: { colunas?: string; idsCobranca?: number[] | null; semIdsDoCard?: boolean }
    ) => {
      // A VIEW, nao a tabela: e `propostas` + `status_alterado_em`, com
      // security_invoker — a RLS e a de `propostas` para quem consulta.
      let query = client.from("vw_propostas_lista").select(recorte?.colunas ?? columnsToSelect, opcoes);
      const idsDaCobranca = recorte && "idsCobranca" in recorte ? recorte.idsCobranca ?? null : idsTipoCobranca;

      if (periodoFilter) {
        // A coluna vem do proprio filtro: os meses seguem em `created_at`, exatamente
        // como antes; so ULT15 recorta por `updated_at`. Teto so quando existe.
        query = query.gte(periodoFilter.coluna, periodoFilter.inicioIso);
        if (periodoFilter.fimExclusivoIso) {
          query = query.lt(periodoFilter.coluna, periodoFilter.fimExclusivoIso);
        }
      }

      if (filters?.vendedor && filters.vendedor !== "TODOS") {
        query = query.ilike("vendedor", filters.vendedor);
      }

      if (filters?.modelo && filters.modelo !== "TODOS_MODELOS") {
        if (filters.modelo === "AVULSO") {
          query = query.eq("is_avulso", true);
        } else if (filters.modelo === "PROPOSTA") {
          query = query.or("is_avulso.is.null,is_avulso.eq.false");
        }
      }

      if (visibilidadeEncerrados === "SOMENTE") {
        query = query.not("encerrado_teste_em", "is", null);
      } else if (visibilidadeEncerrados === "OCULTAR") {
        query = query.is("encerrado_teste_em", null);
      }

      // STATUS "ATIVOS" (11/10/2026): sem ENTREGUE, EM TRANSITO e CANCELADO e,
      // se nenhum modelo foi escolhido, sem avulsos (os encerrados ja saem pela
      // visibilidade acima). Vale com ou sem card ligado, para a lista do card e
      // as bases dos cards seguirem a lista. Com texto na busca nao recorta. A
      // regra e a de `status-ativos.ts`, a mesma que a tela confere.
      if (ativosValem({ status: filters?.status, temBusca: Boolean(condicaoBusca), filtroCobranca: filters?.filterTipoCobranca })) {
        const ativos = condicoesDosAtivosParaOServidor({ modelo: filters?.modelo });
        query = query.or(ativos.status);
        if (ativos.modelo) query = query.or(ativos.modelo);
      }

      if (filters?.activeCard) {
        const card = filters.activeCard;
        // CANCELADA FORA DE QUALQUER CARD (30/09/2026). O `neq CANCELADO` da lista
        // padrao mora no ramo SEM card (abaixo), entao com um card ligado nenhuma
        // cancelada era filtrada: a 22446 (Dados Pendentes) aparecia no EM_ARTE,
        // e o ORCAMENTOS e o ARTE_APROVADA ("cancelada" minuscula, 21824) tinham o
        // mesmo escape. `not.ilike CANCEL*` pega qualquer grafia e qualquer sufixo;
        // o status nulo fica. Em "SOMENTE" (encerrados) cancelada continua vindo.
        if (visibilidadeEncerrados !== "SOMENTE") {
          query = query.or("status_interno.is.null,status_interno.not.ilike.CANCEL*");
        }
        if (card === "EM_ARTE") {
          query = query.in("id_int", idsCardEmArte && idsCardEmArte.length > 0 ? idsCardEmArte : [-1]);
        } else if (card === "ARTE_APROVADA") {
          if (!recorte?.semIdsDoCard) {
            query = query.in("id_int", idsCardArteAprovada && idsCardArteAprovada.length > 0 ? idsCardArteAprovada : [-1]);
          }
          // Mesmo criterio de `pedidoEntraNoCardArteAprovada`. `not.in` sozinho
          // descartaria o status vazio (NULL), que entra no card.
          query = query.or("is_prd_aprovado.is.null,is_prd_aprovado.eq.false");
          const listaFora = STATUS_FORA_DO_CARD_ARTE_APROVADA.map((status) => `"${status}"`).join(",");
          query = query.or(`status_interno.is.null,status_interno.not.in.(${listaFora})`);
        } else if (card === "LIBERADAS") {
          query = query.or("status_interno.eq.LIBERADO,status_interno.eq.LIBERADO / EM ARTE");
        } else if (card === "REVISAO_ATENDENTE") {
          query = query.eq("status_interno", "REVISAO ATENDENTE");
        } else if (card === "EM_PRODUCAO") {
          query = query.in("status_interno", ["REVISAO PRODUCAO", "EM PRODUCAO", "EM IMPRESSAO", "EM IMPRESSAO / PENDENTE", "EM ACABAMENTO", "EM ACABAMENTO / PENDENTE"]);
        }
      } else if (filters?.status && statusEhEspecifico(filters.status)) {
        if (filters.status === "EM ARTE") {
          query = query.or("status_interno.ilike.%EM ARTE%,em_arte.eq.true");
        } else if (filters.status === STATUS_CANCELADO) {
          // "Cancelado" (21/12/2026): por prefixo, como os cards — há um "cancelada" legado.
          query = query.ilike("status_interno", "CANCEL%");
        } else {
          query = query.eq("status_interno", filters.status);
        }
      } else if (visibilidadeEncerrados !== "SOMENTE" && filters?.filterTipoCobranca !== FORMA_RETRABALHO) {
        // Cancelados entram só quando a lista pede (21/12/2026): "Todos, inclusive
        // cancelados" ou busca pelo número exato do pedido ou do cadastro.
        if (!filters?.incluirCancelados) query = query.neq("status_interno", "CANCELADO");
        // ENTREGUE fora da lista padrao (25/09/2026): o pedido ja saiu do fluxo.
        // Volta com o filtro de status ENTREGUE (ramo acima) ou com texto na
        // busca — quem procura um pedido pelo nome precisa acha-lo, entregue ou
        // nao. Vale para os tres grupos da ordenacao, que usam esta consulta.
        if (!condicaoBusca) query = query.neq("status_interno", "ENTREGUE");
      }
      // Filtro Cobranca = E-RETRABALHO (19/10/2026): a lista padrao NAO corta ENTREGUE
      // nem CANCELADO — quem procura retrabalho quer achar o pedido em qualquer fase
      // (o recorte por id ja deixou so os de retrabalho vivo). Mesma excecao do "Ativos".
      // Em "SOMENTE", CANCELADO nao e excluido: quem abre a lista de encerrados
      // quer a lista COMPLETA deles, inclusive os cancelados — senao um marcado
      // por engano ficaria fora do unico atalho que o encontra.

      if (condicaoBusca) query = query.or(condicaoBusca);
      if (idsProduto) query = query.in("id_int", idsProduto);
      if (idsDaCobranca) query = query.in("id_int", idsDaCobranca);

      return query;
    };

    // ── Card "Arte Aprovada" (17/12/2026): os candidatos vem do servidor com todos
    //    os filtros da barra e do card (sem arte em producao, nao cancelado...),
    //    lendo so o id_int, e o cruzamento com as artes aprovadas e feito aqui. So
    //    o resultado (dezenas de pedidos) vai para a URL das contagens e da lista.
    let erroCardArteAprovada: { message: string } | null = null;
    if (artesDoCardArteAprovada) {
      const artes = artesDoCardArteAprovada;
      const candidatos = await lerTodas(
        () => consultaFiltrada(undefined, { colunas: "id_int", semIdsDoCard: true }) as unknown as ConsultaPaginavel<{ id_int: number }>,
        { chave: "id_int" }
      );
      if (candidatos.error || !candidatos.completo) {
        erroCardArteAprovada = { message: `Card Arte Aprovada: não foi possível ler as propostas (${candidatos.error?.message ?? "leitura incompleta"}).` };
      } else {
        idsCardArteAprovada = Array.from(
          new Set(candidatos.data.map((linha) => Number(linha.id_int)).filter((id) => artes.has(id)))
        );
      }
    }

    // ── Filtro Cobranca (12/11/2026, lib/filtro-cobranca-leitura): candidatos com
    //    os outros filtros, cobrancas ATIVAS do tipo so entre eles, sem corte.
    let erroFiltroCobranca: { message: string } | null = null;
    if (grafiasDoFiltro) {
      const candidatos = await lerTodas(
        () => consultaFiltrada(undefined, { colunas: "id_int", idsCobranca: null }) as unknown as ConsultaPaginavel<{ id_int: number }>,
        { chave: "id_int" }
      );
      if (candidatos.error || !candidatos.completo) {
        erroFiltroCobranca = { message: `Filtro Cobrança: não foi possível ler as propostas (${candidatos.error?.message ?? "leitura incompleta"}).` };
      } else {
        const leitura = await idsComCobrancaDoTipo(
          () => client.from("pagamentos_v2").select("id, id_int") as unknown as ConsultaCobrancas,
          { candidatos: candidatos.data.map((linha) => Number(linha.id_int)).filter((id) => Number.isFinite(id) && id > 0), grafias: grafiasDoFiltro }
        );
        if (leitura.error) {
          erroFiltroCobranca = { message: `Filtro Cobrança: não foi possível ler as cobranças (${leitura.error.message}).` };
        } else {
          idsTipoCobranca = leitura.ids.length > 0 ? leitura.ids : [-1];
        }
      }
    }
    // Acima de LIMITE_IDS_POR_CONSULTA a consulta da lista roda em lotes.
    const lotesCobranca = lotesDaConsulta(idsTipoCobranca);

    /**
     * ORDEM DA LISTA (25/09/2026, pedido da direcao), para a lista INTEIRA e
     * nao so para a pagina carregada:
     *   1. REVISAO ATENDENTE;
     *   2. financeiro LIBERADO — o legado APROVADO conta como LIBERADO, com ou
     *      sem o sufixo " / EM ARTE" — e nao avulso;
     *   3. os demais.
     * Dentro de cada grupo, da ultima atualizacao para a mais antiga.
     *
     * O PostgREST so ordena por coluna, e o grupo nao e coluna: cada grupo vira
     * uma consulta com os MESMOS filtros e um recorte proprio, e a pagina pedida
     * e fatiada sobre a sequencia grupo 1 → 2 → 3. O grupo 3 e o complemento
     * exato dos dois primeiros (status nulo incluido), para nenhuma proposta
     * sumir nem aparecer duas vezes. Espelho na tela: `grupoDaLinha`, em
     * OrcamentosListPageReal.
     */
    //
    // 26/09/2026: cinco grupos — 3. "Aguardando financeiro" e 4. "Pago / A
    // liberar" (criterio da Conferencia, acima) entram entre LIBERADO e os demais.
    // Cada grupo exclui os anteriores; "demais" e o complemento exato.
    type Consulta = ReturnType<typeof consultaFiltrada>;
    const foraDeRevisao = (q: Consulta) => q.or("status_interno.is.null,status_interno.neq.REVISAO ATENDENTE");
    const foraDeLiberado = (q: Consulta) =>
      q.or("status_interno.is.null,and(status_interno.not.ilike.LIBERADO*,status_interno.not.ilike.APROVADO*),is_avulso.eq.true");
    const listaAguardando = Array.from(idsAguardandoFinanceiro);
    const listaPagoALiberar = Array.from(idsPagoALiberar);
    const listaConferencia = [...listaAguardando, ...listaPagoALiberar];
    const grupos: ((q: Consulta) => Consulta)[] = [
      (q) => q.eq("status_interno", "REVISAO ATENDENTE"),
      (q) =>
        q
          .or("status_interno.ilike.LIBERADO*,status_interno.ilike.APROVADO*")
          .or("is_avulso.is.null,is_avulso.eq.false"),
      (q) => foraDeLiberado(foraDeRevisao(q)).in("id_int", listaAguardando.length > 0 ? listaAguardando : [-1]),
      (q) => foraDeLiberado(foraDeRevisao(q)).in("id_int", listaPagoALiberar.length > 0 ? listaPagoALiberar : [-1]),
      (q) => {
        const resto = foraDeLiberado(foraDeRevisao(q));
        return listaConferencia.length > 0 ? resto.not("id_int", "in", `(${listaConferencia.join(",")})`) : resto;
      }
    ];

    // Contagem por grupo E por lote do filtro Cobranca (um lote so no caso comum).
    const contagensPorLote = await Promise.all(
      grupos.map((recorte) =>
        Promise.all(lotesCobranca.map((lote) => recorte(consultaFiltrada({ count: "exact", head: true }, { idsCobranca: lote }))))
      )
    );
    let error: { message: string } | null =
      erroCardArteAprovada ?? erroFiltroCobranca ?? contagensPorLote.flat().find((c) => c.error)?.error ?? null;
    const porGrupoELote = contagensPorLote.map((doGrupo) => doGrupo.map((c) => c.count ?? 0));
    const porGrupo = porGrupoELote.map((doGrupo) => doGrupo.reduce((soma, n) => soma + n, 0));
    const totalCount = porGrupo.reduce((soma, n) => soma + n, 0);
    /**
     * As linhas [primeiro, ultimo] do grupo `i`, na ordem da lista. Um lote: a
     * consulta de sempre. Varios lotes: cada um traz as primeiras `ultimo + 1`
     * e a juncao refaz a ordem do banco antes de fatiar.
     */
    const linhasDoGrupo = async (
      i: number,
      primeiro: number,
      ultimo: number
    ): Promise<{ data: SupabasePropostaRow[]; error: { message: string } | null }> => {
      const recorte = grupos[i];
      const ordenada = (lote: number[] | null) =>
        recorte(consultaFiltrada({ count: "exact" }, { idsCobranca: lote }))
          // Dentro do grupo: a ultima mudanca real de status, nao o `updated_at`
          // (que qualquer UPDATE carimba, ate a migracao APROVADO -> LIBERADO).
          .order("status_alterado_em", { ascending: false, nullsFirst: false })
          .order("id_int", { ascending: false });
      if (lotesCobranca.length === 1) {
        const r = await ordenada(lotesCobranca[0]).range(primeiro, ultimo).returns<SupabasePropostaRow[]>();
        return { data: r.data ?? [], error: r.error };
      }
      const porLote = await Promise.all(
        lotesCobranca.map((lote, l) =>
          porGrupoELote[i][l] === 0
            ? Promise.resolve({ data: [] as SupabasePropostaRow[], error: null })
            : ordenada(lote).range(0, Math.min(ultimo, porGrupoELote[i][l] - 1)).returns<SupabasePropostaRow[]>()
        )
      );
      const falha = porLote.find((r) => r.error)?.error ?? null;
      if (falha) return { data: [], error: falha };
      return { data: juntarLotesNaOrdem(porLote.map((r) => r.data ?? [])).slice(primeiro, ultimo + 1), error: null };
    };

    let data: SupabasePropostaRow[] | null = null;
    if (!error && statusArteDoCardPorId) {
      /**
       * CARD EM_ARTE (30/09/2026): a lista inteira vai por grupo de Status Arte
       * (`grupoStatusArteDoCardEmArte`) e, dentro dele, na ordem de sempre — os
       * cinco grupos acima e a data. O grupo de arte nao e coluna de `propostas`,
       * entao aqui cada grupo de sempre vem INTEIRO, na ordem de sempre, e a
       * sequencia e reordenada de forma ESTAVEL (a ordem de antes sobrevive
       * dentro de cada grupo de arte) antes de fatiar a pagina. O card e pequeno
       * por construcao — so pedido com arte fora de APROVADO —, entao ler o
       * conjunto inteiro e barato; a contagem continua sendo a das consultas.
       */
      const completos = await Promise.all(
        grupos.map((_recorte, i) =>
          porGrupo[i] === 0
            ? Promise.resolve({ data: [] as SupabasePropostaRow[], error: null })
            : linhasDoGrupo(i, 0, porGrupo[i] - 1)
        )
      );
      error = completos.find((r) => r.error)?.error ?? null;
      if (!error) {
        const mapaArte = statusArteDoCardPorId;
        const sequencia = completos
          .flatMap((r) => r.data ?? [])
          .map((row, posicao) => ({
            row,
            posicao,
            grupo: grupoStatusArteDoCardEmArte(mapaArte.get(Number(row.id_int)))
          }))
          .sort((a, b) => a.grupo - b.grupo || a.posicao - b.posicao)
          .map((x) => x.row);
        data = sequencia.slice(from, to + 1);
      }
    } else if (!error) {
      let inicioDoGrupo = 0;
      const fatias = grupos.map((_recorte, i) => {
        const primeiro = Math.max(from, inicioDoGrupo) - inicioDoGrupo;
        const ultimo = Math.min(to, inicioDoGrupo + porGrupo[i] - 1) - inicioDoGrupo;
        inicioDoGrupo += porGrupo[i];
        if (ultimo < primeiro) return Promise.resolve({ data: [] as SupabasePropostaRow[], error: null });
        return linhasDoGrupo(i, primeiro, ultimo);
      });
      const resultados = await Promise.all(fatias);
      error = resultados.find((r) => r.error)?.error ?? null;
      data = error ? null : resultados.flatMap((r) => r.data ?? []);
    }

    if (error) {
      const supabaseError = getErrorMessage(error) ?? "Erro desconhecido no Supabase";
      return {
        rows: null,
        totalCount: 0,
        diagnostics: {
          source: "mock",
          hasSupabaseUrl: env.hasSupabaseUrl,
          hasSupabaseAnonKey: env.hasSupabaseAnonKey,
          queryExecuted: true,
          registrosRetornados: 0,
          firstRowColumns: [],
          supabaseError,
          fallbackReason: "query com erro",
          smoke
        }
      };
    }

    if (!Array.isArray(data)) {
      return {
        rows: null,
        totalCount: 0,
        diagnostics: {
          source: "mock",
          hasSupabaseUrl: env.hasSupabaseUrl,
          hasSupabaseAnonKey: env.hasSupabaseAnonKey,
          queryExecuted: true,
          registrosRetornados: 0,
          firstRowColumns: [],
          supabaseError: "Payload invalido retornado pelo Supabase",
          fallbackReason: "payload invalido",
          smoke
        }
      };
    }

    const proposalRows = data as SupabasePropostaRow[];
    const proposalIds = uniqueTiposCobranca(
      proposalRows
        .map((row) => row.id_int)
        .filter((value): value is number | string | bigint => value !== null && value !== undefined)
        .map((value) => String(value))
    );

    const paymentMap = new Map<string, string[]>();
    /**
     * Propostas com dinheiro JÁ recebido e ainda sem conferência do financeiro.
     *
     * `propostas.status_interno` não distingue isso: a regra do banco
     * (`atualizar_status_financeiro_proposta`) mantém AGUARDANDO tanto para
     * "cliente ainda não pagou" quanto para "pagou, falta o financeiro
     * confirmar". Um pagamento às 18h com o financeiro já fora da empresa fica
     * horas indistinguível de uma proposta não paga — e o vendedor mexe na
     * proposta achando que o dinheiro não entrou.
     *
     * O status não é alterado aqui de propósito: só publicamos o sinal para a
     * lista exibir ao lado dele.
     */
    const pagoAConfirmarSet = new Set<string>();
    // Cobranças na Fila de Conferência, por pedido (menu Ações da lista).
    let cobrancasNaFilaPorId = new Map<string, CobrancaNaFilaDaLista[]>();
    // Registro mais recente de `pagamentos_v2` de cada pedido (26/09/2026): a data
    // abaixo do valor na lista. Qualquer status conta — e o ultimo registro.
    const ultimoPagamentoPorId = new Map<string, string>();

    if (proposalIds.length) {
      const { data: paymentData, error: paymentError } = await client
        .from("pagamentos_v2")
        // `id`, `confirmado_por`, `paid_at` e `valor` entram na MESMA leitura (nenhuma
        // consulta a mais): a Fila de Conferência (`isFilaPadrao`) precisa dos três
        // primeiros, e o menu Ações do valor.
        .select("id,id_int,tipo_cobranca,status,confirmado,confirmado_por,paid_at,valor,created_at")
        .in("id_int", proposalIds)
        .returns<SupabasePagamentoTipoCobrancaRow[]>();

      if (!paymentError && Array.isArray(paymentData)) {
        cobrancasNaFilaPorId = cobrancasNaFilaPorPedido(paymentData);
        paymentData.forEach((row) => {
          const idDoRegistro = row.id_int === null || row.id_int === undefined ? "" : String(row.id_int);
          const criadoEm = row.created_at ? String(row.created_at) : "";
          if (idDoRegistro && criadoEm) {
            const atual = ultimoPagamentoPorId.get(idDoRegistro);
            if (!atual || new Date(criadoEm) > new Date(atual)) ultimoPagamentoPorId.set(idDoRegistro, criadoEm);
          }

          const rawStatus = row.status === null || row.status === undefined ? "" : String(row.status).trim().toUpperCase();
          if (rawStatus === "CANCELADO" || rawStatus === "EXTORNADO" || rawStatus === "RECUSADO") {
            return;
          }

          const idInt = row.id_int === null || row.id_int === undefined ? "" : String(row.id_int);
          if (!idInt) {
            return;
          }

          // Só PAID: A_VENCER não confirmado é faturamento a vencer, não
          // dinheiro em caixa, e sinalizar como pago seria pior que não sinalizar.
          if (rawStatus === "PAID" && row.confirmado !== true) {
            pagoAConfirmarSet.add(idInt);
          }

          const tipo = normalizeTipoCobranca(row.tipo_cobranca);
          if (!tipo) {
            return;
          }

          const current = paymentMap.get(idInt) ?? [];
          if (!current.includes(tipo)) {
            paymentMap.set(idInt, [...current, tipo]);
          }
        });
      }
    }

    /**
     * A NOTA FISCAL DE CADA PROPOSTA — uma consulta para a pagina inteira.
     *
     * Mesmo molde do `pagamentos_v2` logo acima: `.in("id_int", proposalIds)`,
     * mapa em memoria, e o resultado entra no `enrichedRows`. `proposalIds` sai
     * das linhas ja buscadas, entao a busca ampla nao precisa de tratamento
     * proprio — ela so troca o RECORTE (lote unico de ate LOTE_BUSCA_AMPLA em
     * vez da pagina), e o lote continua sendo um so.
     *
     * `notas_fiscais` e 1:N por `id_int` — o formato `NFE-{id_int}-{seq}` existe
     * para faturamento parcial —, entao quem decide qual nota vale e
     * `escolherNotaAutorizadaDoPedido`: so AUTORIZADA, so com numero, so de
     * PRODUCAO, a mais recente por `data_autorizacao`. O mesmo criterio que a
     * etiqueta 10x15 e a conferencia ja usam. Nota de homologacao nao conta: ela
     * existe no banco, aparece nas telas fiscais, mas nao e nota emitida.
     *
     * `ref`, `url_danfe` e `url_xml` vem junto porque sao o que as acoes abrem;
     * pedi-las depois seria a consulta por linha que este bloco existe para
     * evitar.
     */
    type NotaDaPropostaRow = NotaCandidata & {
      id_int: number | string | null;
      ref: string | null;
      url_danfe: string | null;
      url_xml: string | null;
    };
    const notasPorProposta = new Map<string, NotaDaPropostaRow[]>();

    if (proposalIds.length) {
      const { data: notasData, error: notasError } = await client
        .from("notas_fiscais")
        .select(`id_int, ref, url_danfe, url_xml, ${COLUNAS_NOTA_DO_PEDIDO}`)
        .in("id_int", proposalIds)
        .returns<NotaDaPropostaRow[]>();

      if (!notasError && Array.isArray(notasData)) {
        notasData.forEach((linha) => {
          const idInt = linha.id_int === null || linha.id_int === undefined ? "" : String(linha.id_int);
          if (!idInt) return;
          const doPedido = notasPorProposta.get(idInt) ?? [];
          doPedido.push(linha);
          notasPorProposta.set(idInt, doPedido);
        });
      }
    }

    const notaEmitidaDaProposta = (idInt: string) => {
      const nota = escolherNotaAutorizadaDoPedido(notasPorProposta.get(idInt) ?? []);
      if (!nota) return null;
      return {
        numero: String(nota.numero_nf ?? "").trim(),
        ref: String(nota.ref ?? "").trim(),
        urlDanfe: nota.url_danfe,
        urlXml: nota.url_xml
      };
    };

    /**
     * O que a proposta tem para BAIXAR — outra pergunta, outra lista.
     *
     * `nota_emitida` continua sendo UMA nota, a que representa o pedido, e é
     * dela que sai o texto "Nota emitida · nº X". Esta lista é o inventário do
     * que existe de DANFE, com a remessa junto, para o botão da linha. Sai do
     * MESMO lote de `notas_fiscais` que já estava carregado.
     */
    const danfesDaProposta = (idInt: string) => danfesDoPedido(notasPorProposta.get(idInt) ?? []);

    const enrichedRows = proposalRows.map((row) => ({
      ...row,
      tipos_cobranca: paymentMap.get(String(row.id_int ?? "")) ?? [],
      pago_a_confirmar: pagoAConfirmarSet.has(String(row.id_int ?? "")),
      cobrancas_na_fila: cobrancasNaFilaPorId.get(String(row.id_int ?? "")) ?? [],
      ultimo_pagamento_em: ultimoPagamentoPorId.get(String(row.id_int ?? "")) ?? null,
      grupo_conferencia: idsAguardandoFinanceiro.has(Number(row.id_int))
        ? "AGUARDANDO_FINANCEIRO"
        : idsPagoALiberar.has(Number(row.id_int))
          ? "PAGO_A_LIBERAR"
          : null,
      nota_emitida: notaEmitidaDaProposta(String(row.id_int ?? "")),
      danfes: danfesDaProposta(String(row.id_int ?? "")),
      em_arte: row.em_arte === true
    }));

    return {
      rows: enrichedRows as SupabasePropostaRow[],
      totalCount,
      statusArteDoCardPorId,
      diagnostics: {
        source: "supabase",
        hasSupabaseUrl: env.hasSupabaseUrl,
        hasSupabaseAnonKey: env.hasSupabaseAnonKey,
        clientImportPath: "@/lib/supabase/client",
        clientShape,
        queryExecuted: true,
        registrosRetornados: enrichedRows.length,
        firstRowColumns: enrichedRows.length ? Object.keys(enrichedRows[0]).sort() : [],
        supabaseError: null,
        fallbackReason: enrichedRows.length === 0 ? "sem registros" : null,
        smoke
      }
    };
  } catch {
    return {
      rows: null,
      totalCount: 0,
      diagnostics: {
        source: "mock",
        hasSupabaseUrl: env.hasSupabaseUrl,
        hasSupabaseAnonKey: env.hasSupabaseAnonKey,
        clientImportPath: "@/lib/supabase/client",
        clientShape,
        queryExecuted: true,
        registrosRetornados: 0,
        firstRowColumns: [],
        supabaseError: "Excecao ao consultar Supabase",
        fallbackReason: "excecao na consulta",
        smoke: {
          resultExists: false,
          resultKeys: [],
          dataIsArray: false,
          dataCount: 0,
          firstIdInts: [],
          errorMessage: "Excecao no smoke/query",
          status: null,
          statusText: null
        }
      }
    };
  }
}

function detectColumns(rows: SupabasePropostaRow[]) {
  return rows.length ? Object.keys(rows[0]).sort() : [];
}

function buildRealResult(rows: SupabasePropostaRow[]): OrcamentosReadResult | null {
  const propostas = mapSupabasePropostaRowsToListItems(rows);

  if (!propostas.length) {
    console.log("[Orcamentos][Fallback] mapper retornou lista vazia.", {
      registrosOriginais: rows.length,
      colunas: rows.length ? Object.keys(rows[0]).sort() : []
    });
    return null;
  }

  console.log("[Orcamentos][Mapper]", {
    propostasMapeadas: propostas.length,
    primeiroIdInt: propostas[0]?.id_int ?? null,
    source: "supabase"
  });

  return {
    source: "supabase",
    propostas,
    warnings: [
      `Leitura real aplicada em public.propostas com ${propostas.length} registros.`,
      `Colunas detectadas: ${detectColumns(rows).join(", ")}`
    ],
    detectedColumns: detectColumns(rows),
    diagnostics: {
      source: "supabase",
      hasSupabaseUrl: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL),
      hasSupabaseAnonKey: Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
      clientImportPath: "@/lib/supabase/client",
      clientShape: "from:sim; returns:sim",
      queryExecuted: true,
      registrosRetornados: rows.length,
      firstRowColumns: rows.length ? Object.keys(rows[0]).sort() : [],
      supabaseError: null,
      fallbackReason: null,
      smoke: {
        resultExists: true,
        resultKeys: ["data", "error"],
        dataIsArray: true,
        dataCount: rows.length,
        firstIdInts: rows.slice(0, 5).map((row) => normalizeSmokeIdInt(row.id_int)),
        errorMessage: null,
        status: null,
        statusText: null
      }
    }
  };
}

function buildEmptyRealResult(
  rows: SupabasePropostaRow[],
  periodo: string,
  fetched: { diagnostics: Partial<OrcamentosDiagnostics> }
) {
  const periodoFilter = buildPeriodoFilter(periodo);

  return {
    source: "supabase",
    propostas: [],
    warnings: [
      periodoFilter
        ? `Nenhuma proposta encontrada para o período ${periodoFilter.periodoKey}.`
        : "Nenhuma proposta encontrada na consulta atual."
    ],
    detectedColumns: detectColumns(rows),
    diagnostics: {
      source: "supabase",
      hasSupabaseUrl: fetched.diagnostics.hasSupabaseUrl ?? Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL),
      hasSupabaseAnonKey:
        fetched.diagnostics.hasSupabaseAnonKey ?? Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
      clientImportPath: fetched.diagnostics.clientImportPath ?? "@/lib/supabase/client",
      clientShape: fetched.diagnostics.clientShape ?? "desconhecido",
      queryExecuted: fetched.diagnostics.queryExecuted ?? true,
      registrosRetornados: fetched.diagnostics.registrosRetornados ?? rows.length,
      firstRowColumns: fetched.diagnostics.firstRowColumns ?? detectColumns(rows),
      supabaseError: fetched.diagnostics.supabaseError ?? null,
      fallbackReason: "sem registros",
      smoke: {
        resultExists: true,
        resultKeys: ["data", "error"],
        dataIsArray: true,
        dataCount: rows.length,
        firstIdInts: [],
        errorMessage: null,
        status: null,
        statusText: null
      }
    }
  } satisfies OrcamentosReadResult;
}

export async function getOrcamentosReadOnlyData(
  periodo = "all",
  page = 1,
  pageSize = 200,
  filters?: OrcamentosReadFilters
): Promise<OrcamentosReadResult> {
  const safePageSize = Math.min(Math.max(1, pageSize), 200);
  const safePage = Math.max(1, page);
  const fetched = await fetchPropostaRows(periodo, safePage, safePageSize, filters);
  const rows = fetched.rows;
  // Na busca ampla o lote é único (até LOTE_BUSCA_AMPLA): o total exibido e a
  // paginação não podem prometer páginas que a consulta não vai entregar.
  const totalCount = filters?.ignorarPeriodo === true
    ? Math.min(fetched.totalCount || 0, LOTE_BUSCA_AMPLA)
    : fetched.totalCount || 0;
  const totalPages = Math.ceil(totalCount / safePageSize) || 1;


  if (!rows) {
    return {
      source: "supabase",
      propostas: [],
      warnings: [
        "A conexão com o banco de dados Supabase falhou na leitura real das propostas."
      ],
      detectedColumns: [],
      errorMessage: fetched.diagnostics.supabaseError || "Erro de conexão com o banco de dados Supabase",
      diagnostics: fetched.diagnostics as OrcamentosDiagnostics,
      totalCount: 0,
      page: safePage,
      pageSize: safePageSize,
      totalPages: 1
    };
  }

  if (!rows.length) {
    const emptyRes = buildEmptyRealResult(rows, periodo, fetched as { diagnostics: Partial<OrcamentosDiagnostics> });
    return {
      ...emptyRes,
      totalCount,
      page: safePage,
      pageSize: safePageSize,
      totalPages: Math.max(1, totalPages)
    };
  }

  try {
    const client = getSupabaseClient();
    if (client) {
      const idsToFetch = rows
        .map((r) => r.id_int)
        .filter((id) => typeof id === "number") as number[];

      if (idsToFetch.length > 0) {
        // Consultas em lote paralelas para evitar N+1 queries. O bônus do
        // cadastro não entra mais (Fase 4, 30/09/2026): vale o gravado na
        // proposta — ver `bonusDaProposta`.
        const [discountsRes, itemsRes] = await Promise.all([
          // Desconto geral e bônus gravado na venda (TABELA_ESPECIAL) numa leitura.
          client
            .from("desconto_proposta")
            .select("id_int, tipo_desconto, valor_percentual, valor_nominal")
            .in("id_int", idsToFetch)
            .in("tipo_desconto", ["DESCONTO_GERAL", TIPO_DESCONTO_TABELA_ESPECIAL]),
          client
            .from("produtos_proposta")
            // status_item: item CANCELADO fica fora do total (regra do save).
            .select("id_int, valor_unt, qtd, fixo, status_item")
            .in("id_int", idsToFetch)
        ]);

        const discountMap = new Map();
        const bonusGravadoMap = new Map<number, number | null>();
        if (discountsRes.data) {
          discountsRes.data.forEach((d) => {
            if (d.tipo_desconto === TIPO_DESCONTO_TABELA_ESPECIAL) {
              bonusGravadoMap.set(Number(d.id_int), percentualGravado(d));
            } else {
              discountMap.set(d.id_int, d);
            }
          });
        }

        const itemsMap = new Map();
        if (itemsRes.data) {
          itemsRes.data.forEach((item) => {
            if (!itemsMap.has(item.id_int)) {
              itemsMap.set(item.id_int, []);
            }
            itemsMap.get(item.id_int).push(item);
          });
        }

        // A regra do total mora em `totaisDaProposta` (lib/total-da-proposta.ts),
        // a única do sistema: a do "Salvar alterações", que exclui item cancelado.
        // Área do cliente, lista rápida e API da Lisiton usam a mesma.
        for (const row of rows) {
          const isAvulso = row.is_avulso === true || row.is_avulso === "true" || row.is_avulso === "1" || row.is_avulso === 1;
          // Total da lista em centavos exatos, a regra do banco (06/11/2026).
          const { totalNoCentavo: total } = totaisDaProposta({
            isAvulso,
            valorTotalGravado: row.valor_total,
            valor: row.valor,
            valorFrete: row.valor_frete,
            itens: itemsMap.get(row.id_int) || [],
            bonusPercent: bonusDaProposta(bonusGravadoMap.get(Number(row.id_int))),
            descontoGeral: discountMap.get(row.id_int) ?? null
          });
          row.valor_total = total;
          (row as any)._valor_total_calculado_view = total;
        }
      }
    }
  } catch (err) {
    console.warn("[OrcamentosService] Falha ao recalcular valor_total_calculado em lote", err);
  }

  const real = buildRealResult(rows);
  if (!real) {
    return {
      source: "supabase",
      propostas: [],
      warnings: [
        "Falha ao mapear propostas do Supabase."
      ],
      detectedColumns: [],
      errorMessage: "Erro ao processar mapeamento das propostas",
      diagnostics: fetched.diagnostics as OrcamentosDiagnostics,
      totalCount,
      page: safePage,
      pageSize: safePageSize,
      totalPages
    };
  }

  // Card EM_ARTE: cada item leva os status de arte que o puseram no card — ver
  // `statusArteDoCardPorId` em `fetchPropostaRows`. Fora do card nada muda.
  const statusArteDoCardPorId = "statusArteDoCardPorId" in fetched ? fetched.statusArteDoCardPorId : null;
  const propostasDaLista = statusArteDoCardPorId
    ? real.propostas.map((item) => ({ ...item, statusArteDoCard: statusArteDoCardPorId.get(item.id_int) ?? [] }))
    : real.propostas;

  return {
    ...real,
    propostas: propostasDaLista,
    totalCount,
    page: safePage,
    pageSize: safePageSize,
    totalPages,
    diagnostics: {
      ...fetched.diagnostics,
      source: "supabase",
      fallbackReason: null
    }
  };
}

/**
 * TODAS as propostas do card EM_ARTE no recorte vigente, base da contagem e da
 * soma do card. O contador precisa valer para o periodo inteiro, nao so para a
 * pagina carregada: em 14/09/2026 o periodo padrao tinha 724 propostas, os
 * elegiveis estavam nas posicoes 219 e 547, e o card mostrava 0 enquanto o
 * clique trazia 2.
 *
 * E a MESMA leitura da lista com o card ligado — mesmo `activeCard`, mesma
 * pre-consulta a `pedidos_artes`, mesmo `statusArteEntraNoCardEmArte` — e por
 * isso contador e lista nao tem como discordar. O total de cada linha tambem
 * sai do mesmo recalculo da lista; uma soma direta de `propostas.valor_total`
 * no banco daria outro numero.
 *
 * Percorre as paginas ate o fim. Na busca ampla o lote e unico, como na lista.
 * `null` quando a leitura falha.
 */
export async function listarPropostasDoCardEmArte(
  periodo: string,
  filters?: OrcamentosReadFilters
): Promise<OrcamentoListItem[] | null> {
  return listarPropostasDoCard("EM_ARTE", periodo, filters);
}

/**
 * Base da contagem e da soma do card "Arte Aprovada" (27/09/2026): o periodo
 * inteiro, pela MESMA leitura da lista com o card ligado — mesma razao e mesma
 * mecanica de `listarPropostasDoCardEmArte`. `null` quando a leitura falha.
 */
export async function listarPropostasDoCardArteAprovada(
  periodo: string,
  filters?: OrcamentosReadFilters
): Promise<OrcamentoListItem[] | null> {
  return listarPropostasDoCard("ARTE_APROVADA", periodo, filters);
}

/**
 * Base da contagem e da soma dos cards PEDIDOS, LIBERADAS, REVISAO ATENDENTE e EM
 * PRODUCAO (11/10/2026): o periodo inteiro, nao so as linhas da pagina carregada.
 * Antes eles contavam as ate 100 linhas da pagina, e o numero mudava com o filtro
 * e com a ordem da lista (Em producao: 40 em Ativos e 28 em Todos status, com 53
 * no banco nos dois).
 *
 * UMA leitura serve aos quatro: a lista como o usuario a ve, SEM card ligado, e
 * cada card conta sobre ela com o mesmo predicado de sempre (a tela os aplica).
 * Pelo caminho de card, o "Pedidos" nao serve: o ramo de card nao esconde os
 * ENTREGUE, e em Todos status a leitura passava de 5 mil linhas e 20 s. Sem card
 * o servidor aplica as mesmas regras da lista — inclusive a de "Ativos" — e a
 * leitura do periodo padrao tem de 200 a 700 linhas (de 1 a 3 s, em segundo plano).
 *
 * Mesmo laco e mesmo recalculo de total da lista e dos cards de Arte; o total de
 * cada linha sai do mesmo `totaisDaProposta`. `null` quando a leitura falha.
 */
export async function listarPropostasDaBaseDosCards(
  periodo: string,
  filters?: OrcamentosReadFilters
): Promise<OrcamentoListItem[] | null> {
  return lerTodasAsPaginas(periodo, { ...filters, activeCard: null });
}

async function listarPropostasDoCard(
  card: "EM_ARTE" | "ARTE_APROVADA",
  periodo: string,
  filters?: OrcamentosReadFilters
): Promise<OrcamentoListItem[] | null> {
  return lerTodasAsPaginas(periodo, { ...filters, activeCard: card });
}

/** Percorre as paginas da lista com os filtros dados, ate o fim. Na busca ampla o lote e unico, como na lista. */
async function lerTodasAsPaginas(
  periodo: string,
  filtros: OrcamentosReadFilters
): Promise<OrcamentoListItem[] | null> {
  const itens: OrcamentoListItem[] = [];
  for (let pagina = 1; ; pagina++) {
    const resultado = await getOrcamentosReadOnlyData(periodo, pagina, 200, filtros);
    if (resultado.errorMessage) return null;
    itens.push(...resultado.propostas);
    if (resultado.propostas.length === 0 || pagina >= (resultado.totalPages ?? 1)) break;
  }
  return itens;
}

export async function getPropostaDetailById(idInt: number, overrideClient?: SupabaseClient): Promise<Proposta | null> {
  const client = overrideClient || getSupabaseClient();
  if (!client) {
    console.warn("[OrcamentosService] Supabase client não inicializado.");
    return null;
  }

  try {
    // 1. Fetch proposal row
    const { data: proposalRow, error: proposalError } = await client
      .from("propostas")
      .select("*")
      .eq("id_int", idInt)
      .single();

    if (proposalError || !proposalRow) {
      console.warn(`[OrcamentosService] Proposta #${idInt} não encontrada no banco.`);
      return null;
    }

    // 2. Fetch items
    const { data: itemRows, error: itemsError } = await client
      .from("produtos_proposta")
      .select("*")
      .eq("id_int", idInt)
      .returns<SupabaseProdutoPropostaRow[]>();

    if (itemsError) {
      console.error("[OrcamentosService] Erro ao buscar itens da proposta:", itemsError);
    }

    const items = itemRows || [];

    // 3. Fetch variations for all items of this proposal
    let variationRows: SupabaseProdutoPropostaVariacaoRow[] = [];
    if (items.length > 0) {
      const itemIds = items.map((it) => it.id);
      const { data: varRows, error: varError } = await client
        .from("produtos_proposta_variacao")
        .select("*")
        .in("id_produto_proposta", itemIds)
        .returns<SupabaseProdutoPropostaVariacaoRow[]>();

      if (varError) {
        console.error("[OrcamentosService] Erro ao buscar variações dos itens:", varError);
      } else if (varRows) {
        variationRows = varRows;
      }
    }

    const isClienteNaoCadastrado = proposalRow.id_cliente === null || proposalRow.id_cliente === undefined || Number(proposalRow.id_cliente) === 0;

    // 4. Fetch customer details
    const { cadastro } = !isClienteNaoCadastrado
      ? await getCadastroCompleto(proposalRow.id_cliente)
      : { cadastro: null };
    
    // Construct fallback customer if not found in db
    const fallbackCliente: Cadastro = {
      id: isClienteNaoCadastrado ? "cli_nao_cadastrado" : `cli_${proposalRow.id_cliente}`,
      idCliente: (isClienteNaoCadastrado ? null : proposalRow.id_cliente) as unknown as number,
      nome: proposalRow.cliente || "Cliente Não Informado",
      categoria: "CLIENTE",
      documento: "",
      tipoPessoa: "FISICA",
      cidadeUf: "",
      vendedor: proposalRow.vendedor || "",
      ativo: true,
      restricao: false,
      verificado: false,
      riscoCredito: "BAIXO",
      limiteCredito: 0,
      creditoDisponivel: 0,
      padraoPagamento: "",
      ultimaCompra: "",
      totalCompras: 0,
      whatsapp: "",
      email: "",
      empresaPadrao: proposalRow.empresa || "",
      observacoes: "",
      enderecos: [],
      contatos: [],
      vinculosComerciais: []
    };

    const clientObj = cadastro || fallbackCliente;

    // Resolve contact and address
    //
    // A resolucao por `id_contato` continua DESLIGADA de proposito (10/09/2026).
    // Ela nunca chegou a funcionar: `contatos.id` chegava como NUMERO e
    // `propostas.id_contato` e uma coluna text, entao `c.id === id_contato` era
    // sempre falso e a proposta caia na busca por nome logo abaixo. Agora que o
    // id do contato virou string de verdade (ver `cadastros/mappers.ts`) essa
    // comparacao passaria a casar — e isso mudaria o contato exibido em 109
    // propostas antigas, cujo `id_contato` aponta para um contato de nome
    // diferente do gravado em `propostas.contato`. Religar e decisao do dono, em
    // rodada separada; ate la o comportamento fica exatamente como sempre foi.
    let contact = clientObj.contatos.find((c) => c.nome === proposalRow.contato);

    // O contato USADO (achado pelo nome acima) vale mesmo inativo. A reserva, quando
    // o nome não casa, é o primeiro ATIVO (lib/contatos-ativos), não um inativado.
    if (!contact) {
      contact = primeiroContatoAtivo(clientObj.contatos) || {
        id: "cont_default",
        nome: proposalRow.contato || "Contato Principal",
        cargo: "Representante",
        whatsapp: "",
        email: ""
      };
    }

    // Resolve address: prioritise id_endereco_ent (exact ID match)
    let address: CadastroEndereco | undefined;

    if (proposalRow.id_endereco_ent) {
      // 1. Try to find in client's already-loaded enderecos
      address = clientObj.enderecos.find((e) => e.id === proposalRow.id_endereco_ent);

      if (!address) {
        // 2. Fetch directly from enderecos by id (handles comprador addresses or other cases)
        const { data: endData } = await client
          .from("enderecos")
          .select("id, cep, endereco, numero, complemento, bairro, cidade, uf, tipo_endereco, recebedor, cpf_recebedor, ie_recebedor")
          .eq("id", proposalRow.id_endereco_ent)
          .maybeSingle();

        if (endData) {
          address = {
            id: endData.id,
            cep: endData.cep || "",
            endereco: endData.endereco || "",
            numero: endData.numero || "",
            complemento: endData.complemento || "",
            bairro: endData.bairro || "",
            cidade: endData.cidade || "",
            uf: endData.uf || "",
            tipo: ((endData.tipo_endereco ?? "").toLowerCase() as CadastroEndereco["tipo"]) || "entrega",
            recebedor: endData.recebedor || undefined,
            cpfRecebedor: endData.cpf_recebedor || undefined,
            ieRecebedor: endData.ie_recebedor || undefined,
          };
        }
      }
    }

    // 3. Fall back to CEP match
    if (!address) {
      address = clientObj.enderecos.find((e) => e.cep === proposalRow.cep);
    }

    // 4. Last resort: first address or empty placeholder
    if (!address) {
      address = clientObj.enderecos.find((e) => e.tipo === "entrega" || e.tipo === "principal") ||
        clientObj.enderecos[0] || {
          id: "end_default",
          tipo: "principal" as CadastroEndereco["tipo"],
          cep: proposalRow.cep || "",
          endereco: "Endereço principal",
          numero: "",
          bairro: "",
          cidade: "",
          uf: ""
        };
    }


    // Fetch global variations to get their nice names
    const globalVars = await listVariacoesGlobais();

    // Map database items and variations to UI PropostaItem
    const mappedItens: PropostaItem[] = [];

    for (const item of items) {
      const product = await getProdutoByIdProduto(item.id_produto, { client });
      const fallbackProduct: Produto = {
        id: `prod_${item.id_produto}`,
        created_at: null,
        id_produto: item.id_produto,
        nomeReal: item.nome_produto || "Produto Desconhecido",
        categoria: "OUTROS",
        formato: item.modelo_descri || "",
        valorUnt: item.valor_base ?? item.valor_unt ?? 0,
        valorFixo: item.fixo ?? 0,
        valor_custo: 0,
        peso: item.peso_base ?? item.peso_uni ?? 0,
        prazo: "",
        // Produto que nao existe mais no catalogo nao tem prazo a declarar.
        prazo_dias_uteis: null,
        nivelSeg: "NORMAL",
        fraseCons: "",
        descricao: "",
        personalizacao: "",
        apelidos: [],
        ativo: true,
        is_estoque: false,
        is_variacao: false,
        is_multiplo: false,
        cod_beneficio: "",
        ncm: item.ncm || "",
        descri_ncm: "",
        nome_fiscal: "",
        cest: "",
        origem: "",
        cod_origem: null,
        cod_bar: "",
        und_medida: "UN",
        cfop_interno: item.cfop || "",
        cfop_interestadual: "",
        unidade_comercial: "",
        unidade_tributavel: "",
        icms_origem: "",
        icms_situacao_tributaria: "",
        pis_situacao_tributaria: "",
        cofins_situacao_tributaria: "",
        informacoes_fiscais: "",
        fotos: [],
        variacoes: []
      };

      const finalProduct = product
        ? {
            ...product,
            ncm: item.ncm || product.ncm || "",
            cfop_interno: item.cfop || product.cfop_interno || ""
          }
        : fallbackProduct;

      // Extract variations selected for this item
      const itemVars = variationRows.filter((v) => v.id_produto_proposta === item.id);
      const variacoesEscolhidas: PropostaVariacaoEscolhida[] = itemVars.map((v) => {
        const globalVar = globalVars.find((gv) => gv.id_variacao === v.id_variacao);
        return {
          id: `pv_sel_${v.id}`,
          id_variacao: v.id_variacao,
          variacao: {
            id_variacao: v.id_variacao,
            nome: globalVar ? globalVar.nome : `Variação ${v.id_variacao}`,
            descricao: globalVar ? globalVar.descricao : "",
            is_ativo: globalVar ? globalVar.is_ativo : true
          },
          tipo: {
            id: String(v.id_tipo_variacao),
            id_variacao: v.id_variacao,
            variacao: v.nome_variacao || "",
            v_extra: Number(v.v_extra ?? 0),
            peso: Number(v.peso_uni ?? 0),
            ref: "",
            is_ativo: true
          }
        };
      });

      const variationExtraForLegacy = variacoesEscolhidas.reduce((tot, v) => tot + (v.tipo?.v_extra || 0), 0);
      const derivedBase = (item.valor_unt || 0) - variationExtraForLegacy;
      const finalBase = item.valor_base != null ? Number(item.valor_base) : Math.max(0, derivedBase);

      mappedItens.push({
        id: `item_${item.id}`,
        id_produto_proposta_origem: Number(item.id),
        id_int: Number(item.id_int),
        id_produto: Number(item.id_produto),
        produto: finalProduct,
        // Snapshot gravado; propostas anteriores a coluna vem false (default),
        // ou seja, seguem exigindo arte — padrao seguro.
        isEstoque: item.is_estoque === true,
        nome: item.nome_produto || finalProduct.nomeReal,
        nome_produto: item.nome_produto || finalProduct.nomeReal,
        nomeFiscal: item.nome_fiscal ?? null,
        formato: finalProduct.formato || "",
        descricaoModelo: item.modelo_descri || "",
        quantidade: item.qtd || 0,
        qtd: item.qtd || 0,
        valorUnitario: finalBase,
        valorFixo: item.fixo || 0,
        subtotalBruto: finalBase * (item.qtd || 0) + (item.fixo || 0) + (variationExtraForLegacy * (item.qtd || 0)),
        acrescimoBonus: 0,
        subtotal: item.valor_sub_total || 0,
        prazo: finalProduct.prazo || "7 dias",
        // `peso_uni` gravado = base + variacoes; o formulario soma as variacoes de novo em
        // `calculateItemWeight`, entao aqui volta a ser so a base (23542: 1.939,5 g, nao 2.757 g).
        pesoUnitario: pesoUnitarioSemVariacoes(item.peso_uni || 0, variacoesEscolhidas),
        pesoTotal: item.peso_total || 0,
        variacoesEscolhidas,
        statusItem: item.status_item || "PENDENTE"
      });
    }

    // ─── Recalcular bônus do cliente em todos os itens carregados ─────────────
    // A tabela produtos_proposta não possui coluna para acrescimo_bonus.
    // O valor_sub_total gravado pode ser o bruto (sem bônus) em propostas antigas.
    // Recalculamos aqui usando o cadastro já carregado para restaurar os campos:
    //   acrescimoBonus e subtotal corretos na UI.
    // Isso também protege contra dupla aplicação: se o valor_sub_total já estava
    // correto (líquido com bônus), o recalculo garante consistência via valorUnitario + qtd.
    //
    // Desde a Fase 4 (30/09/2026) vale SÓ o bônus gravado na proposta (linha
    // TABELA_ESPECIAL); sem ele, 0 — ver `bonusDaProposta`. O formulário decide
    // à parte (`bonusDaEdicao`): proposta sem pagamento confirmado segue o bônus
    // vigente do cliente, que o salvar grava.
    const { percentualDaLinha: bonusTabelaEspecial, congelada: pagamentoConfirmado } = await lerBonusGravado(
      client,
      idInt
    );
    const bonusPercentLoad = bonusDaProposta(bonusTabelaEspecial);
    if (bonusPercentLoad > 0) {
      for (const mappedItem of mappedItens) {
        const totals = calculateItemSubtotal(mappedItem, bonusPercentLoad);
        mappedItem.subtotalBruto = totals.subtotalBruto;
        mappedItem.acrescimoBonus = totals.acrescimoBonus;
        mappedItem.subtotal = totals.subtotal;
      }
    }

    // Determine status mapping
    const status = (proposalRow.status_interno || "NOVO") as PropostaStatus;

    // Reconstruct freight options
    let fretes: PropostaFrete[] = [];
    try {
      const realFretes = await listarCotacoesFrete(idInt);
      if (realFretes && realFretes.length > 0) {
        fretes = realFretes;
      }
    } catch (e) {
      console.error("[OrcamentosService] Erro ao listar cotacoes do banco, usando fallback mock:", e);
    }

    /**
     * PEDIDO COMPLEMENTAR nao ganha fretes reconstruidos. As quatro opcoes
     * abaixo sao fabricadas quando `cotacao_frete` volta vazia, e uma delas
     * nasce marcada: no complemento o salvamento a trataria como escolha e
     * cobraria um frete que ninguem cotou. O frete dele e a diferenca do peso
     * somado, aplicada por rota propria (docs/business/PEDIDO-COMPLEMENTAR.md).
     */
    const idIntPedidoPrincipal =
      proposalRow.id_int_pedido_principal !== null &&
      proposalRow.id_int_pedido_principal !== undefined &&
      Number(proposalRow.id_int_pedido_principal) > 0
        ? Number(proposalRow.id_int_pedido_principal)
        : null;

    if (fretes.length === 0 && idIntPedidoPrincipal === null) {
      const rawFreteValor = Number(proposalRow.valor_frete ?? 0);
      const rawFreteEscolhido = proposalRow.frete_escolhido || "RETIRADA";

      // QUAL opcao fica marcada e QUAL carrega o `valor_frete` salvo passou a
      // sair da CATEGORIA, nao da comparacao de texto.
      //
      // Antes eram comparacoes exatas e sensiveis a caixa contra "RETIRADA",
      // "SEDEX" e "PAC". As 27 propostas gravadas como `sedex`, `Sedex`,
      // `RETIRA BALCAO`, `Retirada Local` e `Retira` nao casavam, caiam no ramo
      // "transportadora" e levavam o valor do frete para a opcao errada.
      //
      // `categoriaEfetiva` usa `transporte_categoria` quando existe e, quando e
      // nula — toda proposta anterior a 22/08/2026, porque nao houve backfill —
      // cai na leitura tolerante. Rotulo que nao nomeia transporte ("Frete
      // Incluso", "A definir") devolve null e NAO marca opcao nenhuma, que e o
      // certo: ninguem escolheu.
      const categoriaDaProposta = categoriaEfetiva(
        (proposalRow as { transporte_categoria?: unknown }).transporte_categoria as string | null,
        proposalRow.frete_escolhido as string | null
      );
      // PAC nao tem categoria propria (e servico dos Correios, como o SEDEX).
      // Entre as duas opcoes de Correios da lista reconstruida, o rotulo antigo
      // e quem desempata; sem rotulo reconhecivel, SEDEX fica como o padrao
      // historico desta reconstrucao.
      const ehPac = /(^|[^A-Z])PAC([^A-Z]|$)/.test(String(rawFreteEscolhido).toUpperCase());

      // SEM CATEGORIA E SEM CLASSIFICACAO: repete EXATAMENTE a regra anterior.
      //
      // Medido em 22/08/2026 nas 6.114 propostas sem cotacao, que sao as unicas
      // em que esta reconstrucao roda: 5.930 tem rotulo nulo (a regra antiga
      // caia no default "RETIRADA") e 184 dizem "A definir" (caia em
      // transportadora). Deixar essas 184 sem nada marcado trocaria a opcao
      // pre-selecionada de transportadora para retirada — mudanca visivel, sem
      // nada a ganhar, num rotulo que significa justamente "ainda nao decidi".
      //
      // Entao a categoria manda quando existe, a leitura tolerante corrige as
      // grafias divergentes, e o que nao classifica fica como sempre esteve.
      const marcado = categoriaDaProposta
        ? {
            retirada: categoriaDaProposta === "RETIRA",
            sedex: categoriaDaProposta === "CORREIOS" && !ehPac,
            pac: categoriaDaProposta === "CORREIOS" && ehPac,
            transportadora:
              categoriaDaProposta === "TRANSPORTADORA" || categoriaDaProposta === "MOTOBOY"
          }
        : {
            retirada: rawFreteEscolhido === "RETIRADA",
            sedex: rawFreteEscolhido === "SEDEX",
            pac: rawFreteEscolhido === "PAC",
            transportadora: !["RETIRADA", "SEDEX", "PAC"].includes(rawFreteEscolhido)
          };

      fretes = [
        {
          id: "frete_retirada",
          id_int: idInt,
          transportadora: "Retirada Local",
          servico: "Retira na Fábrica",
          valor: marcado.retirada ? rawFreteValor : 0,
          prazo: "Imediato",
          observacao: "Sem custo de entrega",
          escolhido: marcado.retirada,
          pesoUsado: 0
        },
        {
          id: "frete_sedex",
          id_int: idInt,
          transportadora: "Correios SEDEX",
          servico: "Entrega Expressa",
          valor: marcado.sedex ? rawFreteValor : 80,
          prazo: "1 a 3 dias úteis",
          observacao: "Entrega rápida pelos Correios",
          escolhido: marcado.sedex,
          pesoUsado: 0
        },
        {
          id: "frete_pac",
          id_int: idInt,
          transportadora: "Correios PAC",
          servico: "Entrega Econômica",
          valor: marcado.pac ? rawFreteValor : 45,
          prazo: "5 a 10 dias úteis",
          observacao: "Entrega econômica pelos Correios",
          chosen: marcado.pac, // Compatibility
          escolhido: marcado.pac,
          pesoUsado: 0
        },
        {
          id: "frete_transportadora",
          id_int: idInt,
          transportadora: "Transportadora Parceira",
          servico: "Entrega Padrão",
          valor: marcado.transportadora ? rawFreteValor : 120,
          prazo: "4 a 7 dias úteis",
          observacao: "Transportadora parceira do ERP",
          escolhido: marcado.transportadora,
          pesoUsado: 0
        }
      ];
      // Correios só até 30 kg (23/12/2026): o card padrão também some.
      fretes = semCorreiosAcimaDoLimite(
        fretes,
        mappedItens.reduce((soma, it) => (it.statusItem === "CANCELADO" ? soma : soma + it.pesoTotal), 0)
      );
    }

    // Card calculado relido (21/10/2026): a transportadora dele e a gravada na
    // proposta, que a tela nao deixa trocar (lib/origem-frete.ts).
    fretes = fretes.map((f) =>
      f.escolhido && f.origem === "COTACAO"
        ? {
            ...f,
            idTransportadoraCotada:
              proposalRow.id_transportadora_cliente !== null && proposalRow.id_transportadora_cliente !== undefined
                ? Number(proposalRow.id_transportadora_cliente)
                : null
          }
        : f
    );
    // Motoboy interno (27/10/2026): com `frete_valor_digitado`, o valor gravado do
    // card escolhido e o digitado e sobrevive a recotacao automatica (lib/origem-frete).
    {
      const idTranspRelida =
        proposalRow.id_transportadora_cliente !== null && proposalRow.id_transportadora_cliente !== undefined
          ? Number(proposalRow.id_transportadora_cliente)
          : null;
      fretes = fretes.map((f) => (f.escolhido ? valorDigitadoRelido(f, proposalRow.frete_valor_digitado, idTranspRelida, cadastro?.podeEditarFrete === true) : f));
    }
    const chosenFrete = fretes.find((f) => f.escolhido) || fretes[0];
    const freteEscolhidoId = chosenFrete ? chosenFrete.id : "";

    /**
     * A MODALIDADE GRAVADA, lida uma vez e usada nas duas pontas: o dinheiro do
     * resumo, logo abaixo, e o campo `modalidadeFrete` da proposta devolvida.
     */
    const modalidadePersistidaProposta =
      (proposalRow.modalidade_frete as ModalidadeFrete | null) ?? null;

    /**
     * O FRETE QUE ESTA PROPOSTA COBRA, na fronteira de LEITURA.
     *
     * A regra ja valia na ESCRITA (`saveProposta`) desde 397cc14, mas nao aqui —
     * e quem paga a conta e o painel de cobranca: `proposta.resumo.valorTotal`
     * vira o saldo do formulario e, dali, o `valor` de `pagamentos_v2`. Com o
     * valor cru, um pedido RETIRA ou FOB com cotacao viva por baixo gerava
     * cobranca COM frete enquanto o resumo da tela ja mostrava sem — foi o que
     * aconteceu na 21699 (cobranca de R$ 212,43 sobre R$ 195,00 de produtos).
     *
     * `fretes` NAO e zerado de proposito: ele alimenta o formulario, onde o
     * valor cotado segue visivel como referencia e volta a valer se o vendedor
     * trocar a modalidade para CIF. Zerar o array apagaria a cotacao da tela e
     * gravaria zero num CIF — o oposto da regra. Quem zera e a fronteira de
     * consumo, um valor de cada vez, como no resto do modulo.
     */
    //
    // A PARTIR DE LIBERADO o frete que conta e o GRAVADO, nao o do card
    // (14/09/2026). Depois da liberacao o valor muda fora do orcamento — valor
    // negociado do bloco admin, recotacao da Expedicao — e nenhum desses toca
    // `cotacao_frete`. Com o card, o resumo (e o saldo da aba Pagamentos) seguia
    // mostrando o frete antigo. Mesmo corte da trava de modalidade.
    const freteValor = valorFreteEfetivo(
      estaNaFaseDeOrcamento(proposalRow.status_interno as string | null)
        ? (chosenFrete ? chosenFrete.valor : 0)
        : Number(proposalRow.valor_frete ?? 0),
      modalidadePersistidaProposta
    );

    const activeItens = mappedItens.filter((it) => it.statusItem !== "CANCELADO");

    // Calculate totals
    const subtotalProdutos = proposalRow.is_avulso
      ? Number(proposalRow.valor ?? 0)
      : activeItens.reduce((sum, it) => sum + it.subtotal, 0);

    // Fetch discount
    let descontoGeralTipo: "VALOR" | "PERCENTUAL" = "VALOR";
    let descontoGeralValor = 0;
    let descontoGeralCalculado = 0;

    const { data: discountRow, error: discountError } = await client
      .from("desconto_proposta")
      .select("*")
      .eq("id_int", idInt)
      .eq("tipo_desconto", "DESCONTO_GERAL")
      .maybeSingle();

    if (discountError) {
      console.error("[OrcamentosService] Erro ao buscar desconto da proposta:", discountError);
    } else if (discountRow) {
      const valorPercentual = Number(discountRow.valor_percentual ?? 0);
      const valorNominal = Number(discountRow.valor_nominal ?? 0);

      if (valorPercentual > 0) {
        descontoGeralTipo = "PERCENTUAL";
        descontoGeralValor = valorPercentual;
        descontoGeralCalculado = (subtotalProdutos * valorPercentual) / 100;
      } else {
        descontoGeralTipo = "VALOR";
        descontoGeralValor = valorNominal;
        descontoGeralCalculado = valorNominal;
      }
    }

    const pesoTotal = proposalRow.is_avulso
      ? 0
      : activeItens.reduce((sum, it) => sum + it.pesoTotal, 0);

    const totalRecalculado = subtotalProdutos + freteValor - descontoGeralCalculado;

    /**
     * AVULSA lê o total PERSISTIDO — menos quando a modalidade zera o frete.
     *
     * A avulsa não tem item: o total dela é montado pelo trigger
     * `tg_propostas_valor_total_avulsa`, e ler `valor_total` é o que sempre
     * valeu. Só que esse total carrega o frete que a modalidade diz não existir
     * (a 20891 é FOB e tem R$ 28,84 de SEDEX dentro dos R$ 128,84), e ele
     * chegaria inteiro ao painel de cobrança. Em RETIRA e FOB o total sai de
     * `valor` + frete efetivo — as mesmas duas parcelas do trigger, com a regra
     * aplicada. CIF e modalidade nula seguem lendo o persistido, sem mudança.
     */
    let valorTotal = proposalRow.is_avulso
      ? (modalidadeCobraFrete(modalidadePersistidaProposta)
          ? Number(proposalRow.valor_total ?? totalRecalculado)
          : totalRecalculado)
      : totalRecalculado;

    // Guardrail: never show only freight as total if there are products
    if (valorTotal === freteValor && subtotalProdutos > 0) {
      valorTotal = subtotalProdutos + freteValor - descontoGeralCalculado;
    }

    // Complementos abertos desta proposta, para o selo do cabecalho. Uma
    // consulta so, pelo indice parcial de `id_int_pedido_principal`.
    let complementos: Proposta["complementos"] = [];
    {
      const { data: complementoRows, error: complementoError } = await client
        .from("propostas")
        .select("id_int, status_interno")
        .eq("id_int_pedido_principal", idInt)
        .neq("status_interno", "CANCELADO")
        .order("id_int", { ascending: true });

      if (complementoError) {
        console.error("[OrcamentosService] Erro ao buscar complementos da proposta:", complementoError);
      } else {
        complementos = (complementoRows || []).map((row) => ({
          idInt: Number(row.id_int),
          statusInterno: String(row.status_interno ?? "")
        }));
      }
    }

    const proposta: Proposta = {
      id: `prop_${idInt}`,
      id_int: idInt,
      cliente: clientObj,
      bonusTabelaEspecial,
      pagamentoConfirmado,
      contato: contact,
      contatoGravado: {
        id: proposalRow.id_contato != null ? String(proposalRow.id_contato) : null,
        nome: proposalRow.contato != null ? String(proposalRow.contato) : ""
      },
      enderecoEntrega: address,
      compradorAutorizado: undefined,
      empresa: proposalRow.empresa || "Ideal Grafica",
      vendedor: proposalRow.vendedor || "Não informado",
      data: proposalRow.created_at || new Date().toISOString(),
      status,
      itens: mappedItens,
      fretes,
      freteEscolhidoId,
      modalidadeFrete: modalidadePersistidaProposta,
      idTransportadoraCliente:
        proposalRow.id_transportadora_cliente != null ? Number(proposalRow.id_transportadora_cliente) : null,
      // Total em centavos exatos, com a regra do banco (06/11/2026, pedido
      // 24606): é o que a aba Pagamentos, a tela e o texto mostram e comparam.
      // Quem grava a partir deste resumo usa `resumo.semArredondar`.
      resumo: resumoNoCentavo(
        {
          subtotalBrutoProdutos: subtotalProdutos,
          acrescimoBonus: 0,
          subtotalProdutos,
          descontoGeralTipo: descontoGeralTipo,
          descontoGeralValor: descontoGeralValor,
          descontoGeral: descontoGeralCalculado,
          frete: freteValor,
          valorTotal,
          pesoTotal,
          prazoProducao: "7 dias",
          // Sem cotacao nenhuma so no complemento (acima); proposta comum
          // sempre tem ao menos as opcoes reconstruidas.
          prazoEntrega: chosenFrete ? chosenFrete.prazo : ""
        },
        { itens: activeItens, bonusPercent: bonusPercentLoad, isAvulso: Boolean(proposalRow.is_avulso) }
      ),
      descontoGeralTipo: descontoGeralTipo,
      descontoGeralValor: descontoGeralValor,
      formaPagamento: proposalRow.forma_pagamento || "A combinar",
      cobrancaStatus: "NAO_GERADA",
      observacoes: proposalRow.obs_proposta || "",
      obsTecnica: proposalRow.obs_tecnica || "",
      obsEntrega: proposalRow.obs_entrega || "",
      obsNotaFiscal: proposalRow.obs_nota_fiscal ? String(proposalRow.obs_nota_fiscal) : "",
      is_avulso: proposalRow.is_avulso === true,
      clienteNaoCadastrado: isClienteNaoCadastrado,
      id_faturado: proposalRow.id_faturado ?? null,
      status_interno: proposalRow.status_interno,
      is_prd_aprovado: proposalRow.is_prd_aprovado === true,
      libera_nf: proposalRow.libera_nf === true,
      frete_escolhido: (proposalRow.frete_escolhido as string | null) ?? null,
      // So o valor canonico entra; lixo na coluna cai para null e a tela trata
      // como "ninguem escolheu", em vez de exibir categoria invalida.
      transporteCategoria: ehTransporteCategoria(
        (proposalRow as { transporte_categoria?: unknown }).transporte_categoria
      )
        ? ((proposalRow as { transporte_categoria: TransporteCategoria }).transporte_categoria)
        : null,
      // Mesmo criterio da linha acima: so o valor canonico entra, lixo vira
      // null. Sem esta leitura a declaracao do usuario se perderia ao reabrir a
      // proposta, e o salvamento seguinte gravaria null por cima dela.
      categoriaFrete: ehCategoriaFrete(
        (proposalRow as { categoria_frete?: unknown }).categoria_frete
      )
        ? ((proposalRow as { categoria_frete: CategoriaFrete }).categoria_frete)
        : null,
      dbValorTotal: proposalRow.valor_total != null ? Number(proposalRow.valor_total) : null,
      idIntPedidoPrincipal,
      complementos,
      copia:
        proposalRow.is_copia === true
          ? {
              idIntOrigem:
                proposalRow.id_int_origem_copia != null && Number(proposalRow.id_int_origem_copia) > 0
                  ? Number(proposalRow.id_int_origem_copia)
                  : null
            }
          : null,
    };

    return proposta;
  } catch (err) {
    console.error(`[OrcamentosService] Erro ao carregar proposta #${idInt} real:`, err);
    return null;
  }
}

function isNonEmpty(value: unknown): boolean {
  return value !== null && value !== undefined && String(value).trim() !== "";
}

/**
 * Linha de `produtos_proposta` correspondente a um item do formulário.
 *
 * Extraída de dentro do `saveProposta` para virar fonte única: o salvamento
 * completo e o salvamento isolado de um item (`salvarItemProposta`) precisam
 * gravar exatamente as mesmas colunas. Se as duas montagens divergirem, o
 * mesmo item passa a ter dois resultados diferentes conforme o botão clicado.
 */
export function montarDadosItemProposta(item: PropostaItem, idInt: number) {
  const pesoExtra = item.variacoesEscolhidas.reduce((sum, v) => sum + (v.tipo.peso || 0), 0);
  const pesoBase = Math.max(0, (item.produto.peso || 0));
  const pesoUni = pesoBase + pesoExtra;

  const valorExtra = item.variacoesEscolhidas.reduce((sum, v) => sum + (v.tipo.v_extra || 0), 0);

  return {
    id_int: idInt,
    id_produto: item.id_produto,
    nome_produto: item.nome,
    modelo_descri: item.descricaoModelo,
    valor_unt: item.valorUnitario,
    qtd: item.quantidade,
    fixo: item.valorFixo,
    // valor_sub_total = subtotal líquido do item (já inclui desconto manual e bônus do cliente).
    // item.subtotal é o valor calculado por calculateItemSubtotal() na UI — não recalcular aqui
    // para evitar aplicação dupla do bônus (o save deve persistir o que o usuário confirmou).
    valor_sub_total: item.subtotal,
    peso_uni: pesoUni,
    peso_base: pesoBase,
    peso_extra: pesoExtra,
    // valor_base = preço unitário SEM variações. item.valorUnitario já é o
    // preço base (calculateItemSubtotal soma os acréscimos por fora), então
    // subtrair valorExtra aqui zerava o acréscimo: o trigger
    // calcular_valor_sub_total refaz valor_unt = valor_base + valor_extra e
    // o item voltava ao preço base ao recarregar.
    valor_base: item.valorUnitario,
    valor_extra: valorExtra,
    ncm: item.produto.ncm || null,
    cfop: item.produto.cfop_interno || null,
    status_item: item.statusItem || "PENDENTE",
    // Produto de prateleira congelado no item (mesmo espirito de ncm/cfop):
    // desmarcar o produto depois nao pode reabrir exigencia de arte em
    // proposta ja fechada. Item ja gravado mantem o que veio do banco.
    is_estoque: isItemPrateleira(item)
  };
}

/**
 * Grava UM item já existente da proposta, e só ele.
 *
 * POR QUE ISSO EXISTE
 *   A aba Pedido grava cada modelo direto no banco e, antes de gravar, pergunta
 *   ao banco qual a quantidade do item para calcular o saldo. Só que a
 *   quantidade digitada na aba Orçamento vivia apenas na memória até alguém
 *   clicar em "Salvar proposta" — então o card do modelo era validado contra um
 *   número velho e recusava uma quantidade que a tela já mostrava como válida
 *   ("excede o saldo disponível", com o cabeçalho exibindo o valor novo).
 *   Com o item gravado no "Salvar item", os dois lados passam a olhar o mesmo
 *   número.
 *
 * POR QUE AS VARIAÇÕES VÃO JUNTO
 *   `montarDadosItemProposta` deriva `valor_extra`, `peso_extra` e `peso_uni`
 *   das variações escolhidas, e o trigger `calcular_valor_sub_total` refaz o
 *   preço a partir desses campos. Gravar a linha-pai sem regravar
 *   `produtos_proposta_variacao` deixaria o preço refletindo uma variação que
 *   a tabela filha não conhece: ao recarregar, a tela reconstrói a variação da
 *   filha e a escolha do usuário desaparece, com o valor gravado errado. É a
 *   mesma dupla de escritas que o `saveProposta` sempre fez no mesmo laço —
 *   aqui ela é repetida para UM item.
 *
 * O QUE ELA NÃO FAZ, DE PROPÓSITO
 *   Não toca em `propostas`, cobranças, modelos nem na lista de itens
 *   removidos. Não é um "salvar proposta menor": é a gravação de uma linha e
 *   das variações dela.
 */
export async function salvarItemProposta(
  idProdutoProposta: number,
  item: PropostaItem,
  idInt: number
): Promise<{ success: boolean; errorMessage?: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return { success: false, errorMessage: "Cliente Supabase não configurado." };
  }

  // `select` para distinguir "gravou" de "não achou a linha": sem ele o
  // Supabase devolve sucesso quando o UPDATE não atinge nada — por exemplo se
  // o item foi removido em outra aba —, e o card fecharia como se tivesse
  // gravado.
  const { data: atualizados, error } = await client
    .from("produtos_proposta")
    .update(montarDadosItemProposta(item, idInt))
    .eq("id", idProdutoProposta)
    .select("id");

  if (error) {
    console.error(`[OrcamentosService] Falha ao gravar o item #${idProdutoProposta}:`, error.message);
    return { success: false, errorMessage: error.message };
  }

  if (!atualizados || atualizados.length === 0) {
    return {
      success: false,
      errorMessage: "Este item não existe mais nesta proposta. Recarregue a página antes de continuar."
    };
  }

  const { error: erroApagarVariacoes } = await client
    .from("produtos_proposta_variacao")
    .delete()
    .eq("id_produto_proposta", idProdutoProposta);

  if (erroApagarVariacoes) {
    return {
      success: false,
      errorMessage: `Item gravado, mas as variações não puderam ser atualizadas: ${erroApagarVariacoes.message}`
    };
  }

  if (item.variacoesEscolhidas.length > 0) {
    const { error: erroGravarVariacoes } = await client
      .from("produtos_proposta_variacao")
      .insert(
        item.variacoesEscolhidas.map((escolha) => ({
          id_produto_proposta: idProdutoProposta,
          id_variacao: escolha.id_variacao,
          id_tipo_variacao: Number(escolha.tipo.id),
          nome_variacao: escolha.tipo.variacao,
          v_extra: escolha.tipo.v_extra,
          peso_uni: escolha.tipo.peso
        }))
      );

    if (erroGravarVariacoes) {
      return {
        success: false,
        errorMessage: `Item gravado, mas as variações não puderam ser atualizadas: ${erroGravarVariacoes.message}`
      };
    }
  }

  return { success: true };
}

/**
 * UPDATE de um lote que JÁ existe, no save da proposta (C.1).
 *
 * A montagem é a de sempre; a coluna que o produto não imprime SAI do patch
 * (lib/checklist-lote), então o valor gravado no lote fica como está. Sem
 * checklist (`visivel` null), o patch é exatamente o de antes.
 */
export function montarUpdateDeLoteDaProposta(m: PedidoModeloState, visivel: ChecklistVisivel) {
  return omitirColunasEscondidas(
    {
      nome_modelo: m.nome_modelo,
      padrao: m.padrao || null,
      quantidade: m.quantidade,
      tipo_numeracao: m.tipo_numeracao || null,
      numeracao_inicio: m.numeracao_inicio || null,
      numeracao_fim: m.numeracao_fim || null,
      verso_tipo: m.verso_tipo || null,
      bloco: m.bloco || null,
      gabarito_operacional: m.gabarito_operacional || null,
      Q_CAM: m.Q_CAM ?? null,
      L_CAM: m.L_CAM ?? null,
      C_INI: m.C_INI ?? null
      // status_arte, status_producao e amostra_arte_base64 ficam de
      // fora de propósito: pertencem ao fluxo de arte/produção, não
      // ao formulário da proposta.
    },
    visivel
  );
}

/**
 * INSERT de um lote NOVO, no save da proposta (C.2).
 *
 * A montagem é a de sempre; a coluna que o produto não imprime nasce NULL,
 * qualquer que seja o valor que veio da tela. Sem checklist, exatamente como
 * antes.
 */
export function montarInsertDeLoteDaProposta(
  m: PedidoModeloState,
  contexto: { idInt: number; idItem: number; variacoesTexto: string | null; ordem: number },
  visivel: ChecklistVisivel
) {
  return anularColunasEscondidas(
    {
      id_int: contexto.idInt,
      id_produto_proposta_origem: contexto.idItem,
      nome_modelo: m.nome_modelo,
      padrao: m.padrao || null,
      quantidade: m.quantidade,
      tipo_numeracao: m.tipo_numeracao || null,
      numeracao_inicio: m.numeracao_inicio || null,
      numeracao_fim: m.numeracao_fim || null,
      verso_tipo: m.verso_tipo || null,
      bloco: m.bloco || null,
      gabarito_operacional: m.gabarito_operacional || null,
      variacoes_texto: contexto.variacoesTexto,
      Q_CAM: m.Q_CAM ?? null,
      L_CAM: m.L_CAM ?? null,
      C_INI: m.C_INI ?? null,
      // Modelo novo entra no status inicial do fluxo, igual ao que o
      // criarModelo() grava. Herdar o status do modelo copiado fazia a
      // duplicata de um modelo aprovado nascer aprovada.
      status_arte: STATUS_INICIAL_MODELO,
      status_producao: STATUS_INICIAL_MODELO,
      ordem: m.ordem || contexto.ordem
    },
    visivel
  );
}

/**
 * Nº final dos lotes que este save vai gravar, conferido pelo cadastro do
 * numerador ANTES de qualquer escrita (29/10/2026). Devolve a recusa, ou as
 * correções. Só entram os lotes ligados a um item da tela, fora os excluídos,
 * e só os de produto que imprime a faixa — nos outros o Nº final nem é
 * gravado. Linha nova ou tocada é conferida; linha já gravada e intocada cujo
 * Nº final difere da conta do numerador de hoje volta em `correcoes` e sai
 * corrigida neste Salvar (o aviso "Salve para corrigir" dependia de a pessoa
 * mexer na linha — pedido 24420). Quem chama o save com lotes é a tela da
 * proposta e o editar-paga; o Maestro manda `pedidosModelos` vazio.
 */
async function fimDosLotesNoSave(
  client: import("@supabase/supabase-js").SupabaseClient,
  formState: PropostaFormState,
  checklistPorProduto: Map<number, string[]>,
  /** Salvamento parcial: só os itens que existem no banco têm lote gravado. */
  itemSeraGravado: (item: PropostaFormState["itens"][number]) => boolean = () => true
): Promise<{ recusa: string } | { correcoes: CorrecaoDoFim[] }> {
  const modelos = formState.pedidosModelos ?? [];
  if (formState.isAvulso || modelos.length === 0) return { correcoes: [] };
  const excluidos = new Set((formState.deletedModeloIds || []).map(Number));
  const itens = formState.itens || [];
  const aConferir = modelos.filter((m) => {
    if (m.id && excluidos.has(Number(m.id))) return false;
    const item = itens.find(
      (it) =>
        (m.id_produto_proposta_origem && Number(it.id_produto_proposta_origem) === Number(m.id_produto_proposta_origem)) ||
        (m.item_temp_id && it.id === m.item_temp_id)
    );
    if (!item || !itemSeraGravado(item)) return false;
    return mostraCampo(checklistVisivel(checklistPorProduto.get(Number(item.id_produto))), "numeracao_faixa");
  });
  const conferencia = await conferirFimAntesDeGravar(client, aConferir);
  return conferencia.ok ? { correcoes: conferencia.correcoes } : { recusa: conferencia.mensagem };
}

/** Lote novo gravado: o `tempId` da tela casado com o id do banco. */
type ModeloSincronizado = { tempId: string; id: number; idProdutoPropostaOrigem: number };

/**
 * Grava os lotes de UM item no save da proposta: exclui (C.0), atualiza os que
 * já existem (C.1) e insere os novos (C.2).
 *
 * Corpo único do salvamento completo e do parcial com cobrança
 * (`gravarLotesNoSalvamentoParcial`): a regra é a mesma nos dois. Lança em
 * qualquer falha, como o laço de itens sempre fez.
 */
async function gravarLotesDoItem(
  client: import("@supabase/supabase-js").SupabaseClient,
  params: {
    idInt: number;
    dbItemId: number;
    modelosDoItem: PedidoModeloState[];
    /** `deletedModeloIds` já filtrado; só os lotes DESTE item e desta proposta saem. */
    excluirIds: number[];
    visivel: ChecklistVisivel;
    variacoesTexto: string | null;
  }
): Promise<ModeloSincronizado[]> {
  const { idInt, dbItemId, modelosDoItem, excluirIds, visivel, variacoesTexto } = params;
  const sincronizados: ModeloSincronizado[] = [];

  if (excluirIds.length > 0) {
    const { error: deleteModelosError } = await client
      .from("pedidos_modelos")
      .delete()
      .in("id", excluirIds)
      .eq("id_produto_proposta_origem", dbItemId)
      .eq("id_int", idInt);
    if (deleteModelosError) {
      console.error(`[OrcamentosService] Erro ao excluir lotes do item #${dbItemId}:`, deleteModelosError);
      throw new Error(`Erro ao excluir lotes do item #${dbItemId}: ${deleteModelosError.message}`);
    }
  }
  const excluidos = new Set(excluirIds);

  const modelosNovos = modelosDoItem.filter(m => !m.isPersisted);
  const modelosExistentes = modelosDoItem.filter(m => m.isPersisted && m.id && m.id > 0 && !excluidos.has(Number(m.id)));

  // C.1 Modelos já gravados: o save da proposta precisa levar as edições
  // feitas na aba Pedido. Antes só os novos eram inseridos, então mudar
  // a cor ou a quantidade de um modelo existente e salvar a proposta não
  // gravava nada — a alteração revertia no recarregamento.
  for (const m of modelosExistentes) {
    // Coluna que o produto não imprime fica fora do UPDATE.
    const { error: updateModeloError } = await client
      .from("pedidos_modelos")
      .update(montarUpdateDeLoteDaProposta(m, visivel))
      .eq("id", m.id!);

    if (updateModeloError) {
      console.error(`[OrcamentosService] Erro ao atualizar modelo #${m.id} do item #${dbItemId}:`, updateModeloError);
      throw new Error(`Erro ao atualizar modelo #${m.id}: ${updateModeloError.message}`);
    }
  }

  // C.2a MAPA DE TEATRO (03/10/2026): modelo novo que veio do Duplicar de um
  // produto com mapa copia o vínculo — mapa, setor, revisão e retrato — do
  // modelo de origem, LIDO DO BANCO e desta mesma proposta. A tela só diz de
  // qual modelo copiar; se a origem não existe aqui, ou não é o setor que a
  // tela diz, nada é inserido. O vínculo é por id, nunca reconstruído por nome.
  const copiarDe = Array.from(
    new Set(
      modelosNovos
        .map((m) => Number(m.mapa_teatro_copiar_de))
        .filter((id) => Number.isInteger(id) && id > 0)
    )
  );
  const vinculoDeOrigem = new Map<number, Record<string, unknown>>();
  if (copiarDe.length > 0) {
    const { data: origens, error: origensError } = await client
      .from("pedidos_modelos")
      .select("id, mapa_teatro_id, mapa_teatro_setor_id, mapa_teatro_revisao, mapa_teatro_snapshot")
      .in("id", copiarDe)
      .eq("id_int", idInt);
    if (origensError) {
      throw new Error(`Erro ao ler os modelos de Mapa de Teatro a copiar: ${origensError.message}`);
    }
    for (const origem of origens || []) {
      vinculoDeOrigem.set(Number((origem as { id: number }).id), origem as Record<string, unknown>);
    }
  }

  // C.2 Modelos novos: inseridos um a um para poder devolver o id de cada
  // um casado com o tempId da tela (o insert em lote não garante a
  // correspondência por posição).
  let proximaOrdem = modelosExistentes.length;
  for (const m of modelosNovos) {
    proximaOrdem += 1;
    let vinculoDeMapa: Record<string, unknown> | null = null;
    if (m.mapa_teatro_copiar_de) {
      const origem = vinculoDeOrigem.get(Number(m.mapa_teatro_copiar_de));
      const retrato = origem?.mapa_teatro_snapshot as { mapa?: { id?: string }; setor?: { id?: string } } | null | undefined;
      const confere =
        origem &&
        String(origem.mapa_teatro_id ?? "") !== "" &&
        String(origem.mapa_teatro_id) === String(m.mapa_teatro_id ?? "") &&
        String(origem.mapa_teatro_setor_id ?? "") === String(m.mapa_teatro_setor_id ?? "") &&
        // O setor do retrato tem de ser o do vínculo, e do mesmo mapa.
        String(retrato?.mapa?.id ?? "") === String(origem.mapa_teatro_id) &&
        String(retrato?.setor?.id ?? "") === String(origem.mapa_teatro_setor_id);
      if (!origem || !confere) {
        throw new Error(
          `O modelo "${m.nome_modelo}" é de um Mapa de Teatro, mas o modelo de origem não foi encontrado nesta proposta. ` +
            "Remova o produto duplicado e duplique de novo."
        );
      }
      vinculoDeMapa = {
        mapa_teatro_id: origem.mapa_teatro_id,
        mapa_teatro_setor_id: origem.mapa_teatro_setor_id,
        mapa_teatro_revisao: origem.mapa_teatro_revisao,
        mapa_teatro_snapshot: origem.mapa_teatro_snapshot
      };
    }
    // Coluna que o produto não imprime nasce NULL.
    const { data: novoModelo, error: insertModeloError } = await client
      .from("pedidos_modelos")
      .insert({
        ...montarInsertDeLoteDaProposta(
          m,
          { idInt, idItem: dbItemId, variacoesTexto, ordem: proximaOrdem },
          visivel
        ),
        ...(vinculoDeMapa ?? {})
      })
      .select("id")
      .single();

    if (insertModeloError || !novoModelo) {
      console.error(`[OrcamentosService] Erro ao gravar modelo novo do item #${dbItemId}:`, insertModeloError);
      throw new Error(`Erro ao gravar modelos do item #${dbItemId}: ${insertModeloError?.message || "Sem ID de retorno"}`);
    }

    if (m.tempId) {
      sincronizados.push({
        tempId: m.tempId,
        id: Number(novoModelo.id),
        idProdutoPropostaOrigem: dbItemId,
      });
    }
  }

  return sincronizados;
}

/**
 * Lotes da aba Pedido no SALVAMENTO PARCIAL — proposta com cobrança ativa
 * ainda não paga (01/10/2026).
 *
 * O `editar-paga` libera a edição sem efeito financeiro dessa proposta, mas o
 * save cai no salvamento parcial, que só gravava as observações: os modelos
 * alterados na lista rápida eram descartados e a tela dizia "atualizada com
 * sucesso". Lote não carrega dinheiro — quem carrega é a quantidade do item,
 * que a rota já conferiu campo a campo contra o banco antes de chegar aqui.
 *
 * Só os lotes de itens que JÁ existem na proposta: o parcial não cria nem
 * altera produto. O checklist do boletim sai do produto gravado no item, e a
 * leitura que falha não grava nada.
 */
async function gravarLotesNoSalvamentoParcial(
  client: import("@supabase/supabase-js").SupabaseClient,
  formState: PropostaFormState,
  idInt: number,
  /** Status lido do banco pelo editar-paga (a única porta deste caminho). */
  statusDoBanco: string | null
): Promise<{ success: true; modelosSincronizados: ModeloSincronizado[] } | { success: false; errorMessage: string }> {
  let modelos = formState.pedidosModelos ?? [];
  const excluirIds = (formState.deletedModeloIds || []).map(Number).filter((id) => Number.isFinite(id) && id > 0);
  if (formState.isAvulso || (modelos.length === 0 && excluirIds.length === 0)) {
    return { success: true, modelosSincronizados: [] };
  }

  const { data: itensBanco, error: itensErro } = await client
    .from("produtos_proposta")
    .select("id, id_produto")
    .eq("id_int", idInt);
  if (itensErro) {
    return {
      success: false,
      errorMessage: "Não foi possível conferir os produtos da proposta. Nada foi gravado — tente salvar de novo."
    };
  }
  const produtoDoItem = new Map<number, number>(
    (itensBanco || []).map((it) => [Number(it.id), Number(it.id_produto)] as const)
  );

  const checklist = new Map<number, string[]>();
  const idsProduto = Array.from(new Set(produtoDoItem.values())).filter((id) => Number.isInteger(id) && id > 0);
  if (idsProduto.length > 0) {
    const { data: checklistRows, error: checklistError } = await client
      .from("produto_boletim_campos")
      .select("id_produto, campo")
      .in("id_produto", idsProduto);
    if (checklistError) {
      return {
        success: false,
        errorMessage: "Não foi possível ler o checklist do boletim dos produtos. Nada foi gravado — tente salvar de novo."
      };
    }
    for (const linha of checklistRows || []) {
      const id = Number((linha as { id_produto: number }).id_produto);
      const lista = checklist.get(id) ?? [];
      lista.push(String((linha as { campo: string }).campo));
      checklist.set(id, lista);
    }
  }

  // Nº final conferido pelo cadastro do numerador antes de qualquer escrita.
  const fimDosLotes = await fimDosLotesNoSave(client, formState, checklist, (item) =>
    produtoDoItem.has(Number(item.id_produto_proposta_origem))
  );
  if ("recusa" in fimDosLotes) return { success: false, errorMessage: fimDosLotes.recusa };
  // Correção da linha intocada só em pedido que ainda não saiu, pelo status do banco.
  if (statusCorrigeOFim(statusDoBanco)) modelos = aplicarCorrecoesDoFim(modelos, fimDosLotes.correcoes);

  const modelosSincronizados: ModeloSincronizado[] = [];
  try {
    for (const item of formState.itens) {
      const dbItemId = Number(item.id_produto_proposta_origem);
      if (!produtoDoItem.has(dbItemId)) continue;
      modelosSincronizados.push(
        ...(await gravarLotesDoItem(client, {
          idInt,
          dbItemId,
          modelosDoItem: modelos.filter((m) => Number(m.id_produto_proposta_origem) === dbItemId),
          excluirIds,
          visivel: checklistVisivel(checklist.get(produtoDoItem.get(dbItemId) ?? 0)),
          variacoesTexto: formatVariacoesItem(item) || null
        }))
      );
    }
  } catch (err) {
    return {
      success: false,
      errorMessage: err instanceof Error ? err.message : "Erro ao gravar os modelos da proposta."
    };
  }

  return { success: true, modelosSincronizados };
}

export async function saveProposta(
  formState: PropostaFormState,
  injectedClient?: import('@supabase/supabase-js').SupabaseClient,
  injectedUserId?: string,
  options?: {
    /**
     * Quando true, ignora o bloqueio de salvamento parcial para propostas com
     * cobrança ativa. Use apenas quando o usuário tem permissão "propostas.editar_paga".
     * O chamador é responsável por verificar a permissão antes de passar force=true.
     */
    force?: boolean;
    /**
     * Proposta com cobrança ativa ainda não paga, edição sem efeito financeiro:
     * o salvamento continua parcial, mas leva os lotes da aba Pedido. Quem passa
     * é o `editar-paga`, depois de conferir os valores contra o banco e a
     * permissão `propostas.editar_paga`.
     */
    gravarLotesComCobranca?: boolean;
    /**
     * `propostas.status_interno` como o editar-paga acabou de ler no banco.
     * Decide, no salvamento parcial, se a linha intocada com Nº final errado é
     * corrigida (só em pedido que ainda não saiu). Sem ele, não é corrigida.
     */
    statusDoBanco?: string | null;
    /**
     * Pedido ENTREGUE já conferido pelo `editar-paga` (23/11/2026): sem nota, sem
     * título, sem valor recebido, com a permissão e o motivo
     * (`lib/entregue-ajustavel.ts`). Só a rota passa; sem ele a trava do
     * ENTREGUE continua valendo aqui.
     */
    pedidoEntregueConferido?: boolean;
  }
): Promise<{
  success: boolean;
  id_int?: number;
  valor_total?: number;
  errorMessage?: string;
  /**
   * Modelos do pedido que foram inseridos agora: o tempId que a tela usa, o id
   * gerado no banco e o item ao qual ficaram vinculados. Quem chamou precisa
   * aplicar isso no estado (id + isPersisted) — sem essa devolução, o modelo
   * continua marcado como novo e um segundo save insere a mesma linha outra vez.
   */
  modelosSincronizados?: Array<{ tempId: string; id: number; idProdutoPropostaOrigem: number }>;
  /**
   * Itens que foram inseridos agora: o id local da tela (PropostaItem.id) e o id
   * gerado em produtos_proposta. Mesma razão dos modelos — sem devolver isto, o
   * item continua sem id_produto_proposta_origem no estado e o save seguinte o
   * trata como novo: insere outra linha e, no diff do passo 5b, apaga a linha
   * original (FK com ON DELETE CASCADE, levando modelos e variações junto).
   */
  itensSincronizados?: Array<{ itemId: string; id: number }>;
}> {
  const client = injectedClient ?? getSupabaseClient();
  if (!client) {
    return { success: false, errorMessage: "Cliente Supabase indisponível." };
  }

  const isUpdate = formState.id_int && Number.isInteger(Number(formState.id_int));
  let id_int: number | null = isUpdate ? Number(formState.id_int) : null;

  let hasActiveCharge = false;

  // Pedido entregue não pode ser alterado (02/11/2026), nem pelo editar-paga
  // (que chama este Salvar com force) nem pelo salvamento parcial. Status lido do
  // banco agora, nunca o do formulário. Roda no navegador no caminho normal.
  // Exceção (23/11/2026): o editar-paga já conferiu o pedido entregue ajustável.
  if (isUpdate && id_int && !options?.pedidoEntregueConferido) {
    const entregue = await recusaPorPedidoEntregue(client, id_int);
    if (entregue) return { success: false, errorMessage: entregue.message };
  }

  if (isUpdate && id_int) {
    // Revalidação de segurança no service antes de salvar
    const { data: billings, error: billingsError } = await client
      .from("pagamentos_v2")
      .select("id, status")
      .eq("id_int", id_int);

    if (billingsError) {
      console.error("Erro ao verificar cobranças antes de salvar proposta:", billingsError);
    } else if (billings && billings.length > 0) {
      hasActiveCharge = billings.some(b => b.status !== "CANCELADO" && b.status !== "CANCELADA" && b.status !== "EXTORNADO" && b.status !== "RECUSADO");
      
      if (hasActiveCharge) {
        // Se force=true, o usuário tem permissão propostas.editar_paga — salva completo
        if (options?.force) {
          if (process.env.NODE_ENV === "development") {
            console.log("[DEV][saveProposta] force=true: ignorando lock de cobrança para id_int:", id_int, "— salvamento completo autorizado.");
          }
          // Continua para o fluxo normal de salvamento abaixo
        } else {
          if (process.env.NODE_ENV === "development") {
            console.log("[DEV][saveProposta] hasActiveCharge=true para id_int:", id_int, "→ return early, nenhum DELETE de produto será feito.");
          }
          // Lotes da aba Pedido, ANTES das observações: se falharem, nada é
          // gravado e a tela mostra o motivo sem recarregar.
          let modelosSincronizadosParcial: ModeloSincronizado[] = [];
          if (options?.gravarLotesComCobranca) {
            const lotes = await gravarLotesNoSalvamentoParcial(client, formState, id_int, options?.statusDoBanco ?? null);
            if (!lotes.success) {
              return { success: false, errorMessage: lotes.errorMessage };
            }
            modelosSincronizadosParcial = lotes.modelosSincronizados;
          }

          // Salvamento Parcial Seguro (comportamento padrão sem permissão)
          const { error: partialUpdateError } = await client
            .from("propostas")
            .update({
              obs_proposta: formState.observacoes,
              // A orientacao tecnica acompanha o salvamento parcial: e o
              // unico texto que a producao le, e travar por causa de
              // cobranca ativa deixaria a bancada sem a instrucao.
              obs_tecnica: formState.obsTecnica,
              // As instrucoes de entrega seguem a mesma regra: a Expedicao
              // precisa do texto mesmo com cobranca ativa.
              obs_entrega: formState.obsEntrega,
              // A observacao para a nota fiscal (11/11/2026) tambem: o
              // faturamento precisa dela mesmo com cobranca ativa.
              obs_nota_fiscal: formState.obsNotaFiscal?.trim() ? formState.obsNotaFiscal : null
            })
            .eq("id_int", id_int);

          if (partialUpdateError) {
            return {
              success: false,
              errorMessage: "Erro ao salvar observações da proposta: " + partialUpdateError.message
            };
          }

          return {
            success: true,
            id_int: id_int,
            errorMessage: "Campos operacionais salvos. Produtos, valores, descontos e frete permanecem bloqueados porque existe cobrança gerada.",
            modelosSincronizados: modelosSincronizadosParcial
          };
        }
      }
    }
  }

  /**
   * CHECKLIST DO BOLETIM DOS PRODUTOS COM LOTE NA TELA (Etapa 6c).
   *
   * Lido AQUI, depois do retorno do salvamento parcial (proposta com cobrança,
   * que não toca em lote) e ANTES de qualquer escrita: se a leitura falhar,
   * nada é gravado — gravar lote sem saber o que o produto esconde deixaria
   * passar valor que ele não imprime. Só roda quando há lote na tela; o save
   * de proposta sem lote não ganha nenhuma consulta.
   */
  const checklistDosLotes = new Map<number, string[]>();
  /** Nº final de linha intocada a corrigir — aplicado só depois de ler o status do banco (gate). */
  let correcoesDoFim: CorrecaoDoFim[] = [];
  if ((formState.pedidosModelos?.length ?? 0) > 0 && !formState.isAvulso) {
    const idsProdutoComLote = Array.from(
      new Set(
        (formState.itens || [])
          .map((it) => Number(it.id_produto))
          .filter((id) => Number.isInteger(id) && id > 0)
      )
    );
    if (idsProdutoComLote.length > 0) {
      const { data: checklistRows, error: checklistError } = await client
        .from("produto_boletim_campos")
        .select("id_produto, campo")
        .in("id_produto", idsProdutoComLote);

      if (checklistError) {
        return {
          success: false,
          errorMessage:
            "Não foi possível ler o checklist do boletim dos produtos. Nada foi gravado — tente salvar de novo."
        };
      }
      for (const linha of checklistRows || []) {
        const id = Number((linha as { id_produto: number }).id_produto);
        const lista = checklistDosLotes.get(id) ?? [];
        lista.push(String((linha as { campo: string }).campo));
        checklistDosLotes.set(id, lista);
      }
    }

    // Nº final conferido pelo cadastro do numerador, ainda antes de qualquer
    // escrita (29/10/2026): recusa aqui não deixa item nem lote pela metade.
    const fimDosLotes = await fimDosLotesNoSave(client, formState, checklistDosLotes);
    if ("recusa" in fimDosLotes) return { success: false, errorMessage: fimDosLotes.recusa };
    correcoesDoFim = fimDosLotes.correcoes;
  }


  try {
    let clienteNome = "";
    let cadastro = null;
    if (formState.clienteNaoCadastrado) {
      if (!isNonEmpty(formState.nomeClienteLivre)) {
        return { success: false, errorMessage: "O nome do cliente/empresa é obrigatório." };
      }
      clienteNome = formState.nomeClienteLivre!;
    } else {
      /**
       * DUAS causas opostas, DUAS mensagens (03/09/2026).
       *
       * As duas diziam "Cliente é obrigatório e deve possuir cadastro válido",
       * e por isso o relato de erro nao distinguia um formulario sem cliente
       * selecionado de um cadastro que o banco nao devolveu — problemas de
       * lugares diferentes, com investigacoes diferentes. Agora cada uma diz o
       * que de fato aconteceu, e a segunda leva o numero do cadastro.
       *
       * O `console.warn` de `getCadastroDetailReadOnly` continua onde estava:
       * ele traz o erro tecnico do banco, que nao cabe na tela.
       */
      if (!isNonEmpty(formState.clienteId)) {
        return {
          success: false,
          errorMessage: "Nenhum cliente selecionado. Escolha o cliente da proposta antes de salvar."
        };
      }
      /**
       * `client` REPASSADO, e nao o default.
       *
       * `saveProposta` tambem roda no SERVIDOR: `/api/orcamentos/editar-paga` a
       * chama para toda proposta com pagamento confirmado. Sem o segundo
       * argumento, `getCadastroCompleto` cai em `getSupabaseClient()` — o cliente
       * do NAVEGADOR — que ali nao tem cookies nem sessao e fala como `anon`.
       * Desde 93e0a9b `anon` perdeu SELECT em `clientes`: a consulta voltava
       * vazia, o cadastro vinha nulo e a rota devolvia 500 com "Cliente e
       * obrigatorio".
       *
       * `client` aqui e o injetado pela rota (autenticado) ou, no navegador, o
       * de sessao — os dois falam como `authenticated`. O parametro existe desde
       * a31354e; faltava usa-lo neste ponto.
       */
      const fetched = await getCadastroCompleto(formState.clienteId, client);
      cadastro = fetched.cadastro;
      if (!cadastro) {
        return {
          success: false,
          errorMessage:
            `Cadastro do cliente #${formState.clienteId} nao foi encontrado. ` +
            `Confira se ele existe e se voce tem acesso a ele.`
        };
      }
      clienteNome = cadastro.nome;
    }

    if (!formState.isAvulso) {
      if (!formState.itens || formState.itens.length === 0) {
        return { success: false, errorMessage: "Pelo menos 1 produto é obrigatório." };
      }

      const hasInvalidQty = formState.itens.some((item) => item.quantidade <= 0);
      if (hasInvalidQty) {
        return { success: false, errorMessage: "A quantidade de todos os produtos deve ser maior que 0." };
      }

      const hasInvalidSubtotal = formState.itens.some((item) => item.subtotal <= 0);
      if (hasInvalidSubtotal) {
        return { success: false, errorMessage: "O subtotal de cada produto deve ser maior que R$ 0,00." };
      }
    }

    if (!isNonEmpty(formState.vendedor)) {
      return { success: false, errorMessage: "Selecione um vendedor antes de salvar o orçamento." };
    }

    if (!isNonEmpty(formState.empresa)) {
      return { success: false, errorMessage: "A empresa é obrigatória." };
    }

    // Find the contact selected
    let contatoNome = "";
    if (formState.clienteNaoCadastrado) {
      contatoNome = "Contato Rápido";
    } else {
      // Contato da tabela contatos NÃO é mais obrigatório (14/11/2026): os
      // contatos do pedido são as conversas do ChatGuru, gravadas pela rota
      // /api/orcamentos/conversa-whatsapp, que também acerta id_contato e
      // contato. A obrigatoriedade fica no Enviar para arte e na Liberação.
      // Ordem: o nome resolvido pela tela primeiro (única fonte que enxerga
      // contato adicionado na própria proposta), depois o cadastro.
      //
      // O fallback NUNCA é o contatoId. Era: contato novo nasce com id
      // sintético `cont_prop_<timestamp>`, some da busca em cadastro.contatos
      // e o ID ia parar em `propostas.contato` — foi assim que a #20560 ficou
      // com "cont_prop_1786556302575" e a #20556 com "cont_default" no lugar
      // do nome. Sem nome resolvido, grava vazio: melhor um campo em branco
      // do que um identificador interno aparecendo para o cliente.
      const selectedContact = cadastro?.contatos.find((c) => c.id === formState.contatoId);
      contatoNome = (formState.contatoNome || "").trim() || (selectedContact?.nome || "").trim();
    }

    // Find the address selected (searching client addresses and comprador addresses if comprador selected)
    let cepText = "";
    // Cidade e UF do texto do box 9 (linha "Cidade:"), as mesmas que a tela usa
    // (14/11/2026): o texto gravado tem de ser igual ao do box para o envio pelo ChatGuru.
    let cidadeDoTexto: string | undefined = formState.clienteNaoCadastrado ? formState.cidadeLivre : undefined;
    let ufDoTexto: string | undefined = formState.clienteNaoCadastrado ? formState.ufLivre : undefined;
    if (formState.clienteNaoCadastrado) {
      if (!isNonEmpty(formState.cepLivre)) {
        return { success: false, errorMessage: "O CEP é obrigatório para cálculo de frete." };
      }
      cepText = formState.cepLivre!.replace(/\D/g, "");
      if (cepText.length !== 8) {
        return { success: false, errorMessage: "O CEP informado deve conter 8 dígitos." };
      }
    } else {
      if (!isNonEmpty(formState.enderecoId)) {
        return { success: false, errorMessage: "Selecione um endereço de entrega antes de salvar o orçamento." };
      }
      let compradorAddresses: CadastroEndereco[] = [];
      if (formState.compradorId && cadastro) {
        const vinculo = (cadastro as Cadastro).vinculosComerciais?.find((v) => v.id === formState.compradorId);
        if (vinculo) {
          try {
            const { cadastro: compradorCadastro } = await getCadastroCompleto(vinculo.idClienteRelacionado);
            if (compradorCadastro) {
              compradorAddresses = compradorCadastro.enderecos || [];
            }
          } catch (err) {
            console.error("Erro ao carregar endereços do comprador ao salvar proposta:", err);
          }
        }
      }
      const allAddresses = [...((cadastro as Cadastro)?.enderecos || []), ...compradorAddresses];
      const selectedAddress = allAddresses.find((e) => e.id === formState.enderecoId);
      cepText = selectedAddress ? selectedAddress.cep : "";
      cidadeDoTexto = selectedAddress?.cidade;
      ufDoTexto = selectedAddress?.uf;
    }

    // Proposta não-avulsa sem produtos itemizados: salvar é permitido (decisão
    // do dono em 10/08/2026). Sem itens não há peso, não há cotação de frete e
    // o subtotal é zero — as exigências de frete e de subtotal > 0 passariam a
    // travar a gravação para sempre, que era o que prendia essas propostas no
    // ciclo de "salvar antes de acessar Pagamentos".
    const propostaSemItens =
      !formState.isAvulso &&
      formState.itens.filter((item) => item.statusItem !== "CANCELADO").length === 0;

    /**
     * PEDIDO COMPLEMENTAR (docs/business/PEDIDO-COMPLEMENTAR.md): salvamento
     * NEUTRO quanto ao frete e ao que foi herdado do principal.
     *   - as exigencias de frete escolhido nao valem, como em `propostaSemItens`:
     *     quem segura a cobranca sem frete complementar e a guarda da cobranca;
     *   - `cotacao_frete` nao e apagada nem inserida — a linha dele so e escrita
     *     pela rota do frete complementar;
     *   - endereco, contato, pagador, CEP, modalidade, transportadora e as
     *     colunas de frete ficam fora do UPDATE.
     * `valor` e `valor_total` continuam sendo gravados.
     */
    const ehComplemento = Boolean(formState.idIntPedidoPrincipal);

    /**
     * A cotação escolhida só é exigida onde a tela oferece cards — ver
     * `exigeCotacaoEscolhida`. Mesma forma da dispensa por `propostaSemItens`
     * logo acima, e pelo mesmo motivo: exigir o que a tela não pede trava a
     * gravação para sempre.
     *
     * Lido de `formState`, não da modalidade vigente calculada mais abaixo: o
     * que vale para a VALIDAÇÃO é o ramo que o vendedor está vendo agora.
     */
    const cotacaoObrigatoria = exigeCotacaoEscolhida(formState.modalidadeFrete);

    // Find the chosen freight option details
    if (!formState.isAvulso && !propostaSemItens && !ehComplemento && cotacaoObrigatoria) {
      if (!isNonEmpty(formState.freteEscolhidoId)) {
        return { success: false, errorMessage: "Selecione ou informe o frete antes de salvar o orçamento." };
      }
    }
    const chosenFrete = formState.isAvulso ? undefined : formState.fretes.find((f) => f.id === formState.freteEscolhidoId);
    if (formState.isAvulso) {
      const valFrete = parseCurrencyBR(formState.valorFreteManual);
      if (valFrete === null || valFrete < 0) {
        return { success: false, errorMessage: "Selecione ou informe o frete antes de salvar o orçamento." };
      }
      if (!isNonEmpty(formState.observacoesFreteManual)) {
        return { success: false, errorMessage: "Selecione ou informe o frete antes de salvar o orçamento." };
      }
    } else if (!propostaSemItens && !ehComplemento && cotacaoObrigatoria) {
      if (!chosenFrete) {
        return { success: false, errorMessage: "Selecione ou informe o frete antes de salvar o orçamento." };
      }
    }

    // A modalidade do form vale sempre para o CÁLCULO (numa proposta travada ela
    // é o que veio do banco, exibido somente leitura). O que a trava muda é a
    // GRAVAÇÃO: fora da fase de orçamento os dois campos não entram no UPDATE —
    // travado significa "não altera", nunca "apaga o que o vendedor declarou".
    //
    // O status que decide a trava é o do BANCO AGORA, não o que a tela carregou
    // na abertura. Era essa a origem de 0 gravações em 8.182 propostas: um
    // formulário aberto ainda na fase de orçamento seguia com os botões
    // habilitados depois de a proposta avançar, aceitava o clique e descartava a
    // declaração em silêncio. Falha de leitura cai no status da tela — o
    // comportamento anterior, nunca pior que ele.
    let statusParaGate: string = formState.status;
    let modalidadePersistida: ModalidadeFrete | null = null;
    let transportadoraPersistida: number | null = null;
    /** `propostas.valor_frete` como estava no banco na leitura do gate — cru, para a trava. */
    let valorFreteGravadoBruto: number | string | null = null;
    let gateLidoDoBanco = false;
    /** `status_interno` cru do banco; nulo se a leitura falhou (aí não há correção do Nº final). */
    let statusLidoDoBanco: string | null = null;

    if (isUpdate && id_int) {
      const { data: gateRow, error: gateError } = await client
        .from("propostas")
        .select("status_interno, modalidade_frete, id_transportadora_cliente, valor_frete")
        .eq("id_int", id_int)
        .maybeSingle();

      if (gateError) {
        console.warn("[OrcamentosService] Falha ao reler o status para o gate da modalidade:", gateError);
      } else if (gateRow) {
        gateLidoDoBanco = true;
        statusLidoDoBanco = (gateRow.status_interno as string | null) ?? null;
        statusParaGate = String(gateRow.status_interno ?? formState.status);
        modalidadePersistida = (gateRow.modalidade_frete as ModalidadeFrete | null) ?? null;
        transportadoraPersistida =
          gateRow.id_transportadora_cliente !== null && gateRow.id_transportadora_cliente !== undefined
            ? Number(gateRow.id_transportadora_cliente)
            : null;
        valorFreteGravadoBruto = (gateRow.valor_frete as number | string | null) ?? null;
      }
    }

    // Nº final da linha intocada (29/10/2026): corrigido só em pedido que ainda
    // não saiu, pelo status que ACABOU de ser lido do banco — nunca o da tela.
    // ENTREGUE, EM TRANSITO, CANCELADO (e status não listado, ou leitura que
    // falhou) gravam a linha como está. Linha tocada já foi conferida acima.
    if (correcoesDoFim.length > 0 && statusCorrigeOFim(statusLidoDoBanco)) {
      formState = { ...formState, pedidosModelos: aplicarCorrecoesDoFim(formState.pedidosModelos ?? [], correcoesDoFim) };
    }

    /**
     * O FRETE DESTA GRAVAÇÃO SAI DA TELA OU DO BANCO? (23/09/2026)
     *
     * A trava que deixava modalidade e transportadora somente leitura a partir de
     * LIBERADO saiu. Elas se trocam em qualquer status; o que sobrou da fase de
     * orçamento é a origem do frete quando a declaração NÃO mudou — depois da
     * liberação vale o `valor_frete` gravado (negociado, recotado). Quando a tela
     * diz que a declaração mudou, o frete sai dela em qualquer fase.
     *
     * `regravaFrete` substitui o antigo `modalidadeEditavel` em todos os pontos
     * abaixo com o mesmo papel: gravar a declaração, `valor_frete` e
     * `cotacao_frete`. Sem releitura do banco cai na tela, como antes.
     */
    const faseDeOrcamento = estaNaFaseDeOrcamento(statusParaGate);
    const regravaFrete =
      !gateLidoDoBanco ||
      freteSeRecalculaNaGravacao({
        faseDeOrcamento,
        declaracaoMudou: formState.freteDeclaracaoAlterada === true
      });
    const modalidadeFrete: ModalidadeFrete | null = formState.modalidadeFrete ?? null;
    // Troca abonando (26/11/2026, lib/abono-frete): o vínculo foi trocado sem mudar
    // o card cotado. Sem isto, o Salvar devolveria a transportadora ao SEDEX vendido.
    const vinculoAbonado = isUpdate && id_int ? await transportadoraDoUltimoAbono(client, Number(id_int)) : null;
    // O card escolhido grava o vínculo mesmo sem clique (09/11/2026): cotação
    // automática, "Atualizar fretes" e o Maestro deixavam o pedido dos Correios
    // sem transportadora, e a NF-e saía sem transportador. Regra única em
    // `vinculoPeloCardEscolhido`; avulso e complemento ficam com o da tela.
    const idTransportadoraCliente =
      formState.isAvulso || ehComplemento
        ? formState.idTransportadoraCliente ?? null
        : vinculoPeloCardEscolhido({
            modalidade: modalidadeFrete,
            card: chosenFrete ?? null,
            idDaTela: formState.idTransportadoraCliente ?? null,
            vinculoAbonado
          });

    /**
     * AS BARREIRAS DA EXPEDIÇÃO, e só fora da fase de orçamento.
     *
     * Trocar o frete de um pedido já liberado respeita a MESMA guarda da correção
     * de frete da Expedição: permissão `propostas.editar_paga`, NF autorizada e
     * despacho confirmado (decisão do dono, 23/09/2026). Na fase de orçamento não
     * há nota nem despacho, e exigir a permissão ali tiraria do vendedor o próprio
     * orçamento — por isso a guarda só entra quando a troca é depois dela.
     *
     * Roda ANTES de qualquer escrita: recusada, a proposta não é tocada.
     */
    if (!faseDeOrcamento && gateLidoDoBanco && formState.freteDeclaracaoAlterada === true && id_int) {
      let usuarioDaGravacao: string | undefined = injectedUserId;
      if (!usuarioDaGravacao) {
        const { data: { session } } = await client.auth.getSession();
        usuarioDaGravacao = session?.user?.id;
      }
      const temPermissaoEditarPaga = usuarioDaGravacao
        ? await verificarPermissaoServerSide(client, usuarioDaGravacao, "propostas.editar_paga")
        : false;
      const barreira = await barreirasDaTrocaDeFrete(client, { idInt: Number(id_int), temPermissaoEditarPaga });
      if (barreira) {
        return { success: false, errorMessage: barreira.mensagem ?? "A troca de frete deste pedido nao e permitida agora." };
      }
    }

    /**
     * A modalidade que governa o DINHEIRO e o RÓTULO desta gravação.
     *
     * Enquanto editável é a da tela — o vendedor está declarando agora. Depois de
     * travada é a do BANCO, e a diferença não é cosmética: se a gravação da
     * declaração foi recusada e o cálculo seguisse a tela, o salvamento
     * reescreveria `valor_frete` e `frete_escolhido` de uma proposta FOB com o
     * valor cotado e o nome do serviço. Seria a mesma incoerência deste eixo
     * entrando pela porta dos fundos: banco dizendo FOB, dinheiro dizendo SEDEX.
     * Travado vale para tudo, não só para as duas colunas.
     *
     * Se a releitura falhou não há valor persistido confiável para usar: cai na
     * tela, que é o comportamento anterior.
     */
    const usarDeclaracaoPersistida = !regravaFrete && gateLidoDoBanco;
    const modalidadeVigente = usarDeclaracaoPersistida ? modalidadePersistida : modalidadeFrete;

    // CARD CALCULADO (21/10/2026): transportadora e valor sao os do card. A mesma
    // regra da tela (lib/origem-frete.ts); recusa ANTES de qualquer escrita.
    if (regravaFrete && !formState.isAvulso && !ehComplemento && modalidadeVigente !== "FOB" && modalidadeVigente !== "RETIRA") {
      // "Pode editar valor do frete" vem do cadastro RELIDO do banco acima (getCadastroCompleto),
      // nunca do que a tela mandou (27/10/2026).
      const recusaCard = recusaDoFreteCalculado(chosenFrete, idTransportadoraCliente, cadastro?.podeEditarFrete === true);
      if (recusaCard) return { success: false, errorMessage: recusaCard };
    }
    const transportadoraVigente = usarDeclaracaoPersistida
      ? transportadoraPersistida
      : idTransportadoraCliente;

    // Motoboy é a exceção declarada: responde a mesma pergunta ("quem leva") sem
    // ter cadastro em `clientes` para vincular. A tela já abre essa exceção desde
    // 24/08/2026 ([OrcamentoFormPage] `fobPorMotoboy`); o service ficou para trás
    // e continuava recusando o salvamento. `faltaTransportadoraEmFob` segue
    // intacta — a exceção é do chamador, como na tela.
    const fobPorMotoboy = modalidadeFrete === "FOB" && formState.transporteCategoria === "MOTOBOY";
    if (
      regravaFrete &&
      !fobPorMotoboy &&
      faltaTransportadoraEmFob(modalidadeFrete, idTransportadoraCliente)
    ) {
      return {
        success: false,
        errorMessage: "Em FOB, escolha a transportadora que vai retirar, ou marque Motoboy, antes de salvar o orçamento."
      };
    }

    // FOB não cobra frete: o valor cotado continua visível na tela como
    // referência, mas o que a proposta grava é zero. Ponto único da regra —
    // `valor_frete`, `cotacao_frete.valor` e o resumo saem todos daqui.
    //
    // A PARTIR DE LIBERADO o frete e o GRAVADO (14/09/2026). Desde d3e0f77 este
    // salvamento nao escreve mais `valor_frete` depois da liberacao, mas seguia
    // somando o valor do CARD no `valor_total`. Depois de um valor negociado ou
    // de uma recotacao — que mudam o frete sem tocar `cotacao_frete` — o Salvar
    // devolvia o total antigo e mantinha o frete novo. Agora total e frete saem
    // do mesmo numero. Mesmo corte de `usarDeclaracaoPersistida`: sem leitura do
    // banco, fica o comportamento anterior.
    const usarFreteGravado = usarDeclaracaoPersistida;
    const freteValor = valorFreteEfetivo(
      usarFreteGravado
        ? Number(valorFreteGravadoBruto ?? 0)
        : formState.isAvulso
          ? (parseCurrencyBR(formState.valorFreteManual) ?? 0)
          : (chosenFrete ? chosenFrete.valor : 0),
      modalidadeVigente
    );

    // FRETE CIF NUNCA É R$ 0,00 (11/11/2026; trava em 16/11/2026, lib/frete-cif-zero).
    // Sobre o valor final: pega Motoboy digitado 0, card sem valor e a cópia que
    // trouxe frete zero. Só quando esta gravação regrava o frete (fase de
    // orçamento ou troca declarada): pedido existente não é corrigido aqui.
    // "Pode editar valor do frete" vem do cadastro relido do banco.
    if (
      regravaFrete &&
      !propostaSemItens &&
      freteCifZeroRecusado({
        modalidade: modalidadeVigente,
        valorFrete: freteValor,
        isAvulso: formState.isAvulso === true,
        ehComplemento,
        clientePodeEditarFrete: cadastro?.podeEditarFrete === true
      })
    ) {
      return { success: false, errorMessage: MENSAGEM_FRETE_CIF_ZERO };
    }

    // Map internal freight name
    let freteNome = "RETIRADA";
    if (formState.isAvulso) {
      freteNome = formState.observacoesFreteManual || "Frete Manual";
    } else if (chosenFrete) {
      if (chosenFrete.id === "frete_sedex" || chosenFrete.transportadora.toUpperCase().includes("SEDEX")) {
        freteNome = "SEDEX";
      } else if (chosenFrete.id === "frete_pac" || chosenFrete.transportadora.toUpperCase().includes("PAC")) {
        freteNome = "PAC";
      } else if (chosenFrete.id === "frete_retirada" || chosenFrete.transportadora.toUpperCase().includes("RETIRA")) {
        freteNome = "RETIRADA";
      } else {
        freteNome = chosenFrete.transportadora;
      }
    }

    // FOB: quem leva não é o serviço cotado, é a transportadora que o vendedor
    // declarou. `frete_escolhido` é lido pela lista, pelo Maestro e pelo
    // fallback de reconstrução dos fretes — gravar "SEDEX" num pedido que os
    // Correios nunca vão tocar era o começo da cadeia que terminava no PDF da OS
    // e na coluna FRETE da Expedição. Uma leitura só, e só em FOB.
    let nomeTransportadoraDeclarada: string | null = null;
    if (modalidadeVigente === "FOB" && transportadoraVigente !== null) {
      const { data: transpRow, error: transpError } = await client
        .from("clientes")
        .select("id_cliente, nome, fantasia")
        .eq("id_cliente", transportadoraVigente)
        .maybeSingle();

      if (transpError) {
        console.warn("[OrcamentosService] Falha ao resolver a transportadora declarada:", transpError);
      } else if (transpRow) {
        nomeTransportadoraDeclarada = nomeTransportadoraCadastro(transpRow);
      }
    }
    // FOB por motoboy: o nome é "Motoboy", não o fallback de transportadora
    // indefinida. Sem isto o teste dos quatro casos gravou "Transportadora a
    // definir" em `frete_escolhido` e em `cotacao_frete.servico` — texto que diz
    // o oposto do que foi escolhido, e que a Expedição leria como pendência. É o
    // mesmo nome que `transportadoraDerivada` já impõe no despacho.
    freteNome = fobPorMotoboy
      ? "Motoboy"
      : nomeTransporteEfetivo(freteNome, modalidadeVigente, nomeTransportadoraDeclarada);

    // O BÔNUS DA VENDA — `bonusDaEdicao`, a mesma regra do formulário
    // (`bonusDoFormulario`):
    //   sem pagamento confirmado → o bônus vigente do cliente, que este salvar
    //   grava na linha TABELA_ESPECIAL (mais abaixo, antes da cotação);
    //   com pagamento confirmado → a linha está CONGELADA: vale o gravado (sem
    //   linha, 0) e ela não é tocada — nem se o bônus do cliente mudar, nem se
    //   o cliente for trocado nesta edição.
    // O TOTAL vem dos subtotais dos itens REFEITOS com este mesmo percentual
    // (`itensComOBonusDoSalvar`, 16/10/2026): o formulario so recalcula item
    // editado, e a copia chega sem a linha. Somar o subtotal com outro bonus que
    // nao o gravado fazia o total oscilar com o gatilho do frete (23873).
    let bonusCongelado = false;
    let percentualDaLinhaAtual: number | null = null;
    if (isUpdate && id_int) {
      const gravado = await lerBonusGravado(client, id_int);
      bonusCongelado = gravado.congelada;
      percentualDaLinhaAtual = gravado.percentualDaLinha;
    }
    const bonusDaVenda = formState.isAvulso
      ? 0
      : bonusDaEdicao({
          congelada: bonusCongelado,
          percentualDaLinha: percentualDaLinhaAtual,
          bonusDoCliente: cadastro ? getClienteBonusPercent(cadastro as any) : 0
        });

    // Calculo de valores resumo e totais
    const activeItensDoFormulario = formState.itens.filter((item) => item.statusItem !== "CANCELADO");
    const activeItens = formState.isAvulso ? activeItensDoFormulario : itensComOBonusDoSalvar(activeItensDoFormulario, bonusDaVenda);

    const subtotalProdutosBase = formState.isAvulso
      ? (parseCurrencyBR(formState.valorProdutosManual) ?? 0)
      : (activeItens.reduce((total, item) => total + item.subtotal, 0));

    const resumoCalculado = formState.isAvulso ? {
      subtotalProdutos: subtotalProdutosBase,
      subtotalBrutoProdutos: subtotalProdutosBase,
      acrescimoBonus: 0,
      descontoGeralTipo: "VALOR" as TipoDescontoProposta,
      descontoGeralValor: 0,
      descontoGeral: 0,
      frete: freteValor,
      valorTotal: subtotalProdutosBase + freteValor,
      pesoTotal: 0,
      prazoProducao: "A combinar",
      prazoEntrega: "A combinar"
    } : calculateResumo(
      activeItens,
      aplicarModalidadeNosFretes(formState.fretes, modalidadeVigente),
      Number.isFinite(Number(formState.descontoGeralValor)) ? Number(formState.descontoGeralValor) : 0,
      formState.descontoGeralTipo
    );

    // `calculateResumo` soma o frete do CARD escolhido. Travado, o frete e o
    // gravado: mesma formula de `calculateResumo`, com o outro numero.
    const resumo = usarFreteGravado && !formState.isAvulso
      ? {
          ...resumoCalculado,
          frete: freteValor,
          valorTotal: Math.max(0, resumoCalculado.subtotalProdutos - resumoCalculado.descontoGeral + freteValor)
        }
      : resumoCalculado;

    const subtotalProdutos = resumo.subtotalProdutos;
    const valorTotal = resumo.valorTotal;

    // Proposta sem itens não passa por estas duas exigências: ela vale o que já
    // está gravado (preservado logo abaixo), não o zero calculado agora.
    if (!propostaSemItens) {
      if (subtotalProdutos <= 0) {
        return {
          success: false,
          errorMessage: formState.isAvulso
            ? "Informe o valor dos produtos antes de salvar a proposta avulsa."
            : "O subtotal dos produtos deve ser maior que R$ 0,00."
        };
      }
      if (!Number.isFinite(valorTotal) || valorTotal <= 0) {
        return { success: false, errorMessage: "O valor total financeiro da proposta é inválido ou nulo. Verifique os valores informados." };
      }
    }

    // QUARTA guarda de frete, e a mais escondida: peso + CEP presentes passaram a
    // significar "dava para cotar, então tinha de ter cotado". Em RETIRA e FOB
    // dava para cotar e NÃO era para cotar — e era esta que continuava recusando
    // o salvamento depois das outras três serem afrouxadas.
    const hasWeightAndCep = !formState.isAvulso && resumo.pesoTotal > 0 && cepText && isNonEmpty(cepText);
    if (hasWeightAndCep && cotacaoObrigatoria && !chosenFrete && !ehComplemento) {
      return { success: false, errorMessage: "Selecione ou informe o frete antes de salvar o orçamento." };
    }

    // FRETE MANUAL NOVO (20/12/2026): contato e número da cotação (ou "sem número"
    // com motivo) obrigatórios, antes de qualquer gravação. O banco repete a regra
    // nos CHECKs de `fretes_manuais`. Lançamento já gravado (com id) não é refeito.
    const freteManualNovo =
      !formState.isAvulso && modalidadeVigente === "CIF" && chosenFrete?.freteManual && !chosenFrete.freteManual.id
        ? normalizarFreteManual(chosenFrete.freteManual)
        : null;
    if (freteManualNovo) {
      const faltaNoFreteManual = validarFreteManual(freteManualNovo);
      if (faltaNoFreteManual) return { success: false, errorMessage: `Frete manual: ${faltaNoFreteManual}` };
    }

    const freteDesatualizadoParaGravar =
      !formState.isAvulso &&
      modalidadeVigente !== "RETIRA" &&
      modalidadeVigente !== "FOB" &&
      chosenFrete?.desatualizado === true;

    // Margem aplicada no card escolhido (Configurações → Fretes, 20/12/2026): vai
    // para a cotação, e a recotação do pedido usa esta (a "margem da época").
    const margemPercentualParaGravar = formState.isAvulso
      ? null
      : await margemParaGravar(
          client,
          chosenFrete,
          origemParaGravar(chosenFrete, { modalidade: modalidadeVigente, isAvulso: false }) === "COTACAO"
        );

    // Linha que o Salvar grava em `cotacao_frete` (o INSERT mais abaixo usa esta).
    // O frete do texto do box 9 sai dela, relido como o banco o devolve.
    const linhaDaCotacao = {
      margem_percentual: margemPercentualParaGravar,
      // Sem card (RETIRA/FOB), `freteNome` é a decisão real: a transportadora
      // declarada em FOB — ou "Motoboy" — e "RETIRADA" no balcão. É o mesmo
      // texto que vai para `propostas.frete_escolhido`, então as duas pontas
      // não divergem.
      //
      // RETIRA (15/09/2026): o card que sobrou marcado na tela NAO e o
      // transporte. `freteNome` ja saiu "RETIRADA" de `nomeTransporteEfetivo`,
      // e o prazo de balcao e imediato. A avulsa segue gravando o texto que o
      // vendedor digitou: ela nao tem card, e o formulario dela rele esse texto.
      servico: formState.isAvulso
        ? formState.observacoesFreteManual || "Frete Manual"
        : modalidadeVigente === "RETIRA"
          ? freteNome
          : chosenFrete?.servico || freteNome || "",
      valor: freteValor,
      prazo: formState.isAvulso
        ? "A combinar"
        : modalidadeVigente === "RETIRA"
          ? "Imediato"
          : (chosenFrete?.prazo || "A combinar"),
      // Peso COTADO, não o peso de agora. Esta linha é a única memória de
      // com quanto o frete foi calculado: gravar o peso atual aqui apagava
      // a própria evidência da divergência — depois de qualquer salvamento
      // a proposta parecia estar com o frete em dia, mesmo com a
      // quantidade alterada, e o aviso de "frete desatualizado" nunca
      // disparava.
      //
      // `||` e não `??`: os fretes sintetizados para proposta sem linha em
      // cotacao_frete nascem com pesoUsado 0, e `??` gravaria esse zero —
      // que é justamente o valor que desliga qualquer comparação.
      peso: formState.isAvulso ? 0 : (chosenFrete?.pesoUsado || resumo.pesoTotal || null),
      // COTACAO (card calculado, so leitura) ou MANUAL; nulo fora de CIF e no antigo.
      origem: origemParaGravar(chosenFrete, { modalidade: modalidadeVigente, isAvulso: formState.isAvulso === true }),
      // Frete "Preservado" com o peso antigo (19/12/2026, caso 26717): a marca vai
      // para o banco, com o porquê, e trava cobrança e liberação até o vendedor
      // escolher um frete novo. RETIRA, FOB e avulsa nunca levam a marca.
      desatualizado: freteDesatualizadoParaGravar,
      observacao: freteDesatualizadoParaGravar
        ? `Desatualizado (Preservado): a recotação por mudança de peso não trouxe o serviço escolhido. ` +
          `Cotado para ${formatarPesoGramas(Number(chosenFrete?.pesoUsado) || 0)}; o pedido tinha ${formatarPesoGramas(resumo.pesoTotal)} ` +
          `no Salvar de ${new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}.`
        : null
    };

    // Generate informal WhatsApp text
    const informalText = buildPropostaInformalText({
      id_int: formState.id_int || "NOVO",
      clienteNome,
      itens: activeItens,
      frete: formState.isAvulso ? {
        id: "frete_manual",
        id_int: Number(formState.id_int) || 0,
        transportadora: formState.observacoesFreteManual || "Frete Manual",
        servico: "",
        valor: freteValor,
        prazo: "A combinar",
        observacao: "",
        escolhido: true,
        pesoUsado: 0
      // Travado, a linha do frete do texto fala do valor GRAVADO, o mesmo do total.
      // Quando o Salvar regrava a cotação, o card do texto é a linha gravada relida
      // como o banco a devolve: o mesmo do box 9 depois de recarregar, para
      // qualquer frete (lib/frete-do-texto, 14/11/2026).
      } : freteDoTextoGravado(usarFreteGravado && chosenFrete ? { ...chosenFrete, valor: freteValor } : chosenFrete, {
        // Mesma condição do INSERT em cotacao_frete mais abaixo (sem avulsa: ela não usa card).
        regravaCotacao: regravaFrete && !ehComplemento,
        linha: linhaDaCotacao
      }),
      resumo,
      formaPagamento: formState.formaPagamento || "A combinar",
      isAvulso: formState.isAvulso,
      contatoNome: contatoNome,
      cidade: cidadeDoTexto,
      uf: ufDoTexto,
      bonusPercent: bonusDaVenda,
      // O texto gravado fala da modalidade que vai ser gravada, não do card.
      modalidade: modalidadeVigente
    });

    if (!isNonEmpty(informalText)) {
      return { success: false, errorMessage: "O texto/resumo informal da proposta é obrigatório." };
    }

    // userId: usa injectedUserId se fornecido (Maestro server-side), senão lê da sessão
    let userId: string | undefined = injectedUserId;
    if (!userId) {
      const { data: { session } } = await client.auth.getSession();
      userId = session?.user?.id;
    }

    if (!isUpdate && !userId) {
      return { success: false, errorMessage: "Usuário não identificado. Faça login novamente antes de criar a proposta." };
    }

    let id_faturado: number | null = null;
    if (!formState.clienteNaoCadastrado && cadastro) {
      if (!isNonEmpty(formState.compradorId)) {
        return { success: false, errorMessage: "Selecione um responsável para nota fiscal antes de salvar o orçamento." };
      }
      const vinculo = (cadastro as Cadastro).vinculosComerciais?.find((v) => v.id === formState.compradorId);
      if (vinculo) {
        id_faturado = vinculo.idClienteRelacionado;
      } else {
        id_faturado = Number(formState.clienteId);
      }
    }

    const propostaData: SupabasePropostaRow = {
      id_cliente: formState.clienteNaoCadastrado ? null : Number(formState.clienteId),
      id_faturado: id_faturado,
      id_endereco_ent: formState.enderecoId || null,
      id_contato: formState.clienteNaoCadastrado || !isNonEmpty(formState.contatoId) ? null : formState.contatoId,
      cliente: clienteNome,
      empresa: formState.empresa,
      vendedor: formState.vendedor,
      // `status_interno` NAO entra aqui (17/09/2026). Este objeto serve ao
      // UPDATE, e o status e do servidor: `formState.status` e o que a tela
      // leu ao abrir e nao acompanha o que outra sessao fez depois. Gravado
      // de volta, rebaixava pedido ja liberado — 21699, 22206 e 22328 —, tirava
      // a proposta da faixa protegida de `atualizar_status_financeiro_proposta`
      // e a reconciliacao AUTO_FINANCEIRO so conseguia leva-la ate REVISAO
      // ATENDENTE. O comentario em diferenca-financeira-proposta.ts ja avisava:
      // o status vindo do cliente nao e confiavel.
      //
      // Trava otimista sobre o status NAO serve: registrar cobranca na propria
      // tela move o banco para AGUARDANDO sem atualizar `form.status`, e o
      // caminho criar-cobrar-ajustar-salvar passaria a falhar sempre.
      //
      // O INSERT grava o status por conta propria, logo abaixo.
      obs_proposta: formState.observacoes,
      obs_tecnica: formState.obsTecnica,
      obs_entrega: formState.obsEntrega,
      obs_nota_fiscal: formState.obsNotaFiscal?.trim() ? formState.obsNotaFiscal : null,
      texto_whatsapp: informalText,
      contato: contatoNome,
      cep: cepText,
      is_avulso: formState.isAvulso || false
    };

    // Update de proposta já existente que não tem itens: preservar os valores
    // financeiros gravados. Gravar o zero calculado mudaria o total da proposta
    // e derrubaria o saldo restante da cobrança — justamente o que o usuário
    // está tentando gerar. Se o usuário removeu os produtos agora, aí sim os
    // valores são recalculados normalmente.
    const removeuItensNesteSave = (formState.deletedProdutoPropostaIds || []).length > 0;
    const preservarFinanceiroGravado = Boolean(isUpdate) && propostaSemItens && !removeuItensNesteSave;

    if (!preservarFinanceiroGravado) {
      propostaData.valor = subtotalProdutos;
      propostaData.valor_total = valorTotal;
      propostaData.frete_escolhido = freteNome;
      // FRETE SO SE GRAVA NA FASE DE ORCAMENTO (14/09/2026). A partir de
      // LIBERADO o `valor_frete` gravado permanece: e onde as correcoes feitas
      // fora do orcamento moram, e regravar aqui o valor do card as desfazia no
      // proximo "Salvar alteracoes". Desde 23/09/2026 a excecao e a troca de
      // frete: com a declaracao alterada nesta edicao o frete e o novo, em
      // qualquer fase (`regravaFrete`, status relido do banco acima).
      if (regravaFrete) {
        propostaData.valor_frete = freteValor;
      }
    }

    // Entram no UPDATE na fase de orçamento e, depois dela, quando a tela trocou
    // a declaração nesta edição (`regravaFrete`). Sem troca, depois de LIBERADO,
    // o que já está gravado permanece.
    //
    // POR QUE ISTO NÃO REPETE A 8475ff3. Aquela opção abria o gate DEPOIS de
    // `freteValor` e `freteNome` já terem saído de `modalidadeVigente` — que,
    // travada, era a modalidade JÁ GRAVADA —, e uma correção CIF→FOB gravava
    // `modalidade_frete = FOB` com o valor e o nome do SEDEX. Aqui `regravaFrete`
    // é decidido ANTES: com a troca, `modalidadeVigente` já é a da tela quando o
    // dinheiro e o nome são calculados.
    if (regravaFrete) {
      propostaData.modalidade_frete = modalidadeFrete;
      // Categoria do transporte: lista fechada, e NULA quando ninguem escolheu.
      // "Nao escolheu" e "escolheu retirada" sao estados diferentes — por isso
      // NAO se replica aqui o default de "RETIRADA" que `frete_escolhido` tem.
      // `frete_escolhido` continua sendo gravada como sempre, logo acima.
      //
      // Desde 24/08/2026 a categoria sai da ESCOLHA do usuario no ramo que a
      // modalidade abriu — card em CIF, drop ou Motoboy em FOB, nada em RETIRA —
      // e nao mais de quatro botoes que pediam o mesmo fato uma segunda vez.
      // O rotulo do card vai com transportadora E servico porque as duas metades
      // carregam vocabulario: "Correios SEDEX" tem a marca no nome e o servico
      // em "Entrega Expressa", e a cotacao real inverte isso.
      propostaData.transporte_categoria = categoriaDerivadaDaEscolha(
        modalidadeVigente,
        chosenFrete ? `${chosenFrete.transportadora ?? ""} ${chosenFrete.servico ?? ""}` : null,
        formState.transporteCategoria === "MOTOBOY"
      );
      propostaData.id_transportadora_cliente = idTransportadoraCliente;
      // Valor digitado do motoboy interno (27/10/2026): true so com a 997, o card
      // dela e o valor editado; senao null. So na fase de orcamento: pedido
      // liberado ou alem fica como esta (lib/origem-frete).
      if (faseDeOrcamento) {
        propostaData.frete_valor_digitado = ehComplemento
          ? null
          : freteValorDigitadoParaGravar(chosenFrete, {
              idTransportadora: idTransportadoraCliente,
              modalidade: modalidadeVigente,
              isAvulso: formState.isAvulso === true,
              clientePodeEditarFrete: cadastro?.podeEditarFrete === true
            });
      }

      /**
       * A COLUNA DO PAINEL DA EXPEDICAO — `categoria_frete`, sete valores.
       *
       * Fica no MESMO gate da modalidade, e nao por comodidade: as duas sao a
       * mesma declaracao comercial, e depois de LIBERADO o `formState` que chega
       * aqui pode estar velho. Escrever fora deste `if` reclassificaria pedido
       * ja liberado ou pago a partir de uma tela desatualizada.
       *
       * A DERIVACAO VENCE A DECLARACAO. `categoriaDoServico` responde sozinha
       * Correios, Motoboy, Veppo, Sao Miguel, Azul, a retirada e os rotulos de
       * EXTRAS; a escolha do usuario so entra onde ela devolve `null` — a
       * transportadora do cadastro em FOB e o frete manual. Assim quem declarou
       * aereo e depois trocou para um card do SEDEX fica com CORREIOS, e nao com
       * a declaracao velha.
       *
       * EM FOB A COTACAO NAO DECIDE. O card que sobrou ali e resíduo — o SEDEX
       * de valor zero que ninguem contratou, o mesmo que
       * `correiosResiduoDeCotacaoFob` ja trata no Kanban e no despacho. Por isso
       * o servico so entra fora de FOB; dentro dele vale `freteNome`, que a esta
       * altura ja e a transportadora declarada (ou "Motoboy").
       *
       * NAO HA DEFAULT. Sem sinal e sem declaracao a coluna fica NULA, que
       * significa "nao classificada" — o painel a exibe em EXTRAS sem confundir
       * com quem de fato e EXTRAS. Chutar RODOVIARIO por ser o mais comum seria
       * inventar informacao que ninguem deu.
       */
      const categoriaDerivada = categoriaDoServico(
        freteNome,
        modalidadeVigente === "FOB" ? null : (chosenFrete?.servico ?? null),
        modalidadeVigente
      );
      // So Rodoviario e Aereo sao declaracao do usuario (12/11/2026, caso 24974):
      // um CORREIOS relido do banco e resto do SEDEX anterior, e regrava-lo poria
      // na coluna Correios um pedido que vai por transportadora.
      const categoriaDeclarada = ehCategoriaDeclaravel(formState.categoriaFreteDeclarada)
        ? formState.categoriaFreteDeclarada
        : null;
      /**
       * A ORDEM DOS TRES, e ela e a regra inteira:
       *   1. a derivacao FORTE — Correios, Veppo, Sao Miguel, Azul, a retirada.
       *      Sao fatos que se sustentam sozinhos e vencem ate a declaracao;
       *   2. a DECLARACAO do usuario, feita olhando este pedido;
       *   3. a TABELA DE NOMES, que so lembra o que decidiram sobre um nome.
       *
       * A tabela vem por ultimo porque quem escolheu "aereo" para uma carga da
       * Braspress sabe algo que a lista nao sabe. Ela existe para o pedido que
       * ninguem declarou nao cair em EXTRAS por falta de resposta.
       */
      propostaData.categoria_frete =
        categoriaDerivada ?? categoriaDeclarada ?? categoriaPorNomeConhecido(freteNome, chosenFrete?.servico ?? null);
    }

    if (ehComplemento) {
      // Herdadas do principal e travadas: o salvamento do complemento nunca as
      // reescreve. `valor` e `valor_total` seguem no UPDATE.
      for (const coluna of [
        "frete_escolhido",
        "valor_frete",
        "modalidade_frete",
        "transporte_categoria",
        "id_transportadora_cliente",
        "categoria_frete",
        "id_endereco_ent",
        "contato",
        "id_contato",
        "id_faturado",
        "cep"
      ]) {
        delete propostaData[coluna];
      }
    }

    /**
     * TRAVA OTIMISTA do frete gravado (14/09/2026). O total acima foi calculado
     * com o `valor_frete` lido no gate. Se outra operacao mudou o frete desde
     * entao (valor negociado, recotacao, correcao da Expedicao), gravar este
     * total deixaria frete e total divergentes. As escritas de `valor_total`
     * deste salvamento so valem com o frete ainda igual ao lido; senao, recusa.
     * Antes de LIBERADO a trava nao se aplica e nada muda.
     */
    const MENSAGEM_FRETE_MUDOU =
      "O frete desta proposta foi alterado por outra operação enquanto ela estava aberta. Recarregue a página e salve de novo.";

    let persistedValorTotal = valorTotal;

    if (isUpdate) {
      // Contato do pedido (14/11/2026): na alteração, `id_contato` e `contato` são
      // da rota da conversa do ChatGuru (ponte com o contato que os avisos
      // exigem). Regravá-los com o que a tela carregou desfaria a ponte.
      if (!formState.clienteNaoCadastrado) {
        delete (propostaData as Record<string, unknown>).id_contato;
        delete (propostaData as Record<string, unknown>).contato;
      }
      // 2a. UPDATE PROPOSTA
      let atualizacaoProposta = client.from("propostas").update(propostaData).eq("id_int", id_int!);
      if (usarFreteGravado) {
        atualizacaoProposta = valorFreteGravadoBruto === null
          ? atualizacaoProposta.is("valor_frete", null)
          : atualizacaoProposta.eq("valor_frete", valorFreteGravadoBruto);
      }
      const { data: updatedProp, error: updateError } = await atualizacaoProposta
        .select("valor_total")
        .single();

      if (updateError) {
        // PGRST116: nenhuma linha casou — com a trava, e o frete que mudou.
        if (usarFreteGravado && updateError.code === "PGRST116") throw new Error(MENSAGEM_FRETE_MUDOU);
        throw new Error(`Erro ao atualizar proposta no banco: ${updateError.message}`);
      }
      if (updatedProp?.valor_total != null) {
        persistedValorTotal = Number(updatedProp.valor_total);
      }
    } else {
      // 2b. INSERT PROPOSTA
      propostaData.user_id = userId;
      propostaData.proposta = informalText || "Orçamento conforme solicitação.";
      // Proposta nova nasce em NOVO, fixo e nao lido da tela. A coluna nao tem
      // default e aceita nulo: sem esta linha a proposta nasceria sem status.
      // Os dois criadores de hoje (tela e Maestro) ja mandam NOVO; fixar aqui
      // impede que um terceiro chamador faca nascer em outro status.
      propostaData.status_interno = "NOVO";
      const { data: newProp, error: insertError } = await client
        .from("propostas")
        .insert(propostaData)
        .select("id_int, valor_total")
        .single();

      if (insertError || !newProp) {
        throw new Error(`Erro ao criar proposta no banco: ${insertError?.message || "Sem retorno de ID"}`);
      }

      id_int = Number(newProp.id_int);
      if (newProp?.valor_total != null) {
        persistedValorTotal = Number(newProp.valor_total);
      }
    }

    // Modelos inseridos nesta gravação (tempId da tela -> id do banco).
    const modelosSincronizados: Array<{ tempId: string; id: number; idProdutoPropostaOrigem: number }> = [];
    // Itens inseridos nesta gravação (id local da tela -> produtos_proposta.id).
    const itensSincronizados: Array<{ itemId: string; id: number }> = [];
    /**
     * Itens CRIADOS neste save. Só eles congelam o checklist do boletim, uma
     * vez só, depois do laço (Etapa 4 da reforma do boletim). Item que já
     * existia não entra aqui e por isso nunca tem o snapshot reescrito.
     */
    const itensNovosParaCongelar: ItemNovoParaCongelar[] = [];

    // 3. RECONCILE ITEMS in public.produtos_proposta
    if (formState.isAvulso) {
      // Deletar qualquer item existente se houver
      const { error: deleteItemsError } = await client
        .from("produtos_proposta")
        .delete()
        .eq("id_int", id_int!);
      
      if (deleteItemsError) {
        console.error("[OrcamentosService] Erro ao limpar itens de proposta avulsa:", deleteItemsError);
      }
    } else {
      // Fetch existing items for this proposal
      const { data: existingItems, error: fetchItemsError } = await client
        .from("produtos_proposta")
        .select("id")
        .eq("id_int", id_int!);

      if (fetchItemsError) {
        console.error("[OrcamentosService] Erro ao carregar itens existentes para conciliação:", fetchItemsError);
      }
      const existingIds = (existingItems || []).map((it) => it.id);
      const incomingItemIds: number[] = [];

      for (const item of formState.itens) {
        // Check if it is an existing item
        // Use the preserved ID or fallback to parsing for legacy compatibility
        let parsedItemId: number | null = item.id_produto_proposta_origem || null;
        if (!parsedItemId && item.id.startsWith("item_")) {
          const possibleId = Number(item.id.replace("item_", ""));
          if (!isNaN(possibleId)) parsedItemId = possibleId;
        }
        const isExistingItem = parsedItemId && existingIds.includes(parsedItemId);

        const itemData = montarDadosItemProposta(item, id_int!);

        let dbItemId: number;

        if (isExistingItem) {
          // Update item
          dbItemId = parsedItemId!;
          const { error: itemUpdateError } = await client
            .from("produtos_proposta")
            .update(itemData)
            .eq("id", dbItemId);

          if (itemUpdateError) {
            throw new Error(`Erro ao atualizar item #${dbItemId} da proposta: ${itemUpdateError.message}`);
          }
          incomingItemIds.push(dbItemId);
        } else {
          // Insert item
          const { data: newItem, error: itemInsertError } = await client
            .from("produtos_proposta")
            .insert(itemData)
            .select("id")
            .single();

          if (itemInsertError || !newItem) {
            throw new Error(`Erro ao inserir item na proposta: ${itemInsertError?.message || "Sem ID de retorno"}`);
          }

          dbItemId = newItem.id;
          incomingItemIds.push(dbItemId);
          // Item novo: entra na fila do congelamento do checklist do boletim.
          itensNovosParaCongelar.push({ idItem: dbItemId, idProduto: item.id_produto ?? null });
          // Devolve o id real para a tela casar com a linha local. O id local
          // (item.id) não é alterado: ele continua sendo a chave de render e o
          // vínculo item_temp_id dos modelos ainda não sincronizados.
          itensSincronizados.push({ itemId: item.id, id: dbItemId });
        }

        // 4. PERSIST VARIATIONS for this item in public.produtos_proposta_variacao
        // A. Delete old variations for this item
        const { error: deleteVarsError } = await client
          .from("produtos_proposta_variacao")
          .delete()
          .eq("id_produto_proposta", dbItemId);

        if (deleteVarsError) {
          console.error(`[OrcamentosService] Erro ao deletar variações antigas do item #${dbItemId}:`, deleteVarsError);
        }

        // B. Insert new variations (snapshot historical)
        if (item.variacoesEscolhidas.length > 0) {
          const variationsToInsert = item.variacoesEscolhidas.map((escolha) => ({
            id_produto_proposta: dbItemId,
            id_variacao: escolha.id_variacao,
            id_tipo_variacao: Number(escolha.tipo.id),
            nome_variacao: escolha.tipo.variacao,
            v_extra: escolha.tipo.v_extra,
            peso_uni: escolha.tipo.peso
          }));

          const { error: insertVarsError } = await client
            .from("produtos_proposta_variacao")
            .insert(variationsToInsert);

          if (insertVarsError) {
            throw new Error(`Erro ao gravar variações do item #${dbItemId}: ${insertVarsError.message}`);
          }
        }

        // C. Gravar modelos novos atrelados a este produto
        // Texto consolidado das variações DESTE item (não do produto): o mesmo
        // produto pode aparecer em várias linhas com variações diferentes.
        const variacoesTextoItem = formatVariacoesItem(item) || null;

        if (formState.pedidosModelos) {
          const modelosDoItem = formState.pedidosModelos.filter(m =>
            (m.id_produto_proposta_origem && m.id_produto_proposta_origem === parsedItemId) ||
            (m.item_temp_id && m.item_temp_id === item.id)
          );

          // C.0 Lotes excluídos na lista rápida de proposta com cobrança. Só no
          // caminho autorizado de proposta paga (`force`, que o editar-paga
          // passa depois de conferir a permissão). Sem cobrança a lista grava
          // pela rota própria e nunca manda esta lista. Limitado aos lotes
          // DESTE item e desta proposta.
          const excluirModelos = options?.force
            ? (formState.deletedModeloIds || []).map(Number).filter((id) => Number.isFinite(id) && id > 0)
            : [];

          // A regra do checklist para os lotes DESTE item — a mesma da grade,
          // da rota de lotes, dos cards e do PCP. Produto sem checklist: null.
          const visivelDoItem = checklistVisivel(checklistDosLotes.get(Number(item.id_produto)));

          // C.1 e C.2 (existentes e novos) no corpo único `gravarLotesDoItem`.
          modelosSincronizados.push(
            ...(await gravarLotesDoItem(client, {
              idInt: id_int!,
              dbItemId,
              modelosDoItem,
              excluirIds: excluirModelos,
              visivel: visivelDoItem,
              variacoesTexto: variacoesTextoItem
            }))
          );
        }

        // C2. Ressincroniza o texto de variações de TODOS os modelos deste item.
        // Cobre o caso de as variações terem sido alteradas em uma proposta que
        // já possuía modelos gravados. Não-fatal: falha aqui não impede o save.
        const { error: syncVariacoesError } = await client
          .from("pedidos_modelos")
          .update({ variacoes_texto: variacoesTextoItem })
          .eq("id_produto_proposta_origem", dbItemId);

        if (syncVariacoesError) {
          console.error(
            `[OrcamentosService] Erro ao sincronizar variacoes_texto do item #${dbItemId}:`,
            syncVariacoesError
          );
        }
      }

      // 4.D CONGELA O CHECKLIST DO BOLETIM dos itens criados agora.
      //     Uma vez só, na criação, e nunca reescrito: o boletim de um pedido
      //     fechado não muda quando o cadastro do produto muda depois.
      //     NÃO É FATAL — se falhar, o item fica sem carimbo e imprime como
      //     hoje. A proposta é o que importa; o snapshot não a derruba.
      if (itensNovosParaCongelar.length > 0) {
        const congelamento = await congelarChecklistDosItensNovos(client, itensNovosParaCongelar);

        if (congelamento.falha) {
          console.error(
            "[OrcamentosService] Snapshot do boletim não gravado (os itens seguem imprimindo como hoje):",
            congelamento.falha
          );
        } else if (process.env.NODE_ENV === "development") {
          console.log(
            `[DEV][saveProposta] Checklist do boletim congelado em ${congelamento.itensCongelados} item(ns), ${congelamento.linhasGravadas} linha(s).`
          );
        }
      }

      // 5a. DELETE EXPLÍCITO — fonte primária: lista rastreada no frontend
      //     Essa é a fonte confiável de exclusões confirmadas pelo usuário.
      const explicitDeleteIds = (formState.deletedProdutoPropostaIds || []).filter(
        (id) => !incomingItemIds.includes(id) // segurança: não deletar item que ainda está no form
      );

      if (process.env.NODE_ENV === "development") {
        console.log("[DEV][saveProposta] deletedProdutoPropostaIds recebidos:", formState.deletedProdutoPropostaIds);
        console.log("[DEV][saveProposta] explicitDeleteIds (após filtro):", explicitDeleteIds);
        console.log("[DEV][saveProposta] existingIds do banco:", existingIds);
        console.log("[DEV][saveProposta] incomingItemIds do form:", incomingItemIds);
      }

      if (explicitDeleteIds.length > 0) {
        const isPaidEdit = !!options?.force;
        
        if (isPaidEdit) {
          // Inativação lógica para proposta paga (preserva vínculos financeiros/fiscais)
          if (process.env.NODE_ENV === "development") {
            console.log("[DEV][saveProposta] Executando INATIVAÇÃO LÓGICA (CANCELADO) em produtos_proposta para IDs:", explicitDeleteIds);
          }
          
          const { error: logicalDeleteError } = await client
            .from("produtos_proposta")
            .update({ status_item: "CANCELADO" })
            .in("id", explicitDeleteIds);
            
          if (logicalDeleteError) {
            throw new Error("Não foi possível inativar os produtos da proposta paga. Recarregue e tente novamente.");
          }
        } else {
          // Deleção física para propostas comuns
          // Primeiro limpar variações (boa prática, mesmo com cascade)
          const { error: deleteExplicitVarsError } = await client
            .from("produtos_proposta_variacao")
            .delete()
            .in("id_produto_proposta", explicitDeleteIds);

          if (deleteExplicitVarsError) {
            console.error("[OrcamentosService] Erro ao deletar variações dos itens explicitamente removidos:", deleteExplicitVarsError);
          }

          if (process.env.NODE_ENV === "development") {
            console.log("[DEV][saveProposta] Executando DELETE físico em produtos_proposta para IDs:", explicitDeleteIds);
          }

          const { data: explicitDeletedRows, error: explicitDeleteError } = await client
            .from("produtos_proposta")
            .delete()
            .in("id", explicitDeleteIds)
            .select("id");

          if (process.env.NODE_ENV === "development") {
            console.log("[DEV][saveProposta] Retorno do DELETE explícito:", { explicitDeletedRows, explicitDeleteError });
          }

          if (explicitDeleteError) {
            throw new Error(motivoDaExclusaoRecusada(explicitDeleteError));
          }
        }
      }

      // 5b. DELETE por diff — proteção secundária
      //     Captura produtos que possam ter sumido do form sem passar pelo confirmRemoveProduct
      const deletedItemIds = existingIds.filter(
        (id) => !incomingItemIds.includes(id) && !explicitDeleteIds.includes(id)
      );
      if (deletedItemIds.length > 0) {
        const isPaidEdit = !!options?.force;
        
        if (isPaidEdit) {
          if (process.env.NODE_ENV === "development") {
            console.log("[DEV][saveProposta] INATIVAÇÃO LÓGICA por diff (secundário) para IDs:", deletedItemIds);
          }
          const { error: logicalDeleteDiffError } = await client
            .from("produtos_proposta")
            .update({ status_item: "CANCELADO" })
            .in("id", deletedItemIds);
            
          if (logicalDeleteDiffError) {
            throw new Error("Não foi possível inativar os produtos ausentes da proposta paga.");
          }
        } else {
          if (process.env.NODE_ENV === "development") {
            console.log("[DEV][saveProposta] DELETE físico por diff (secundário) para IDs:", deletedItemIds);
          }

          const { error: deleteRemovedVarsError } = await client
            .from("produtos_proposta_variacao")
            .delete()
            .in("id_produto_proposta", deletedItemIds);

          if (deleteRemovedVarsError) {
            console.error("[OrcamentosService] Erro ao deletar variações dos itens excluídos (diff):", deleteRemovedVarsError);
          }

          const { data: diffDeletedRows, error: deleteRemovedItemsError } = await client
            .from("produtos_proposta")
            .delete()
            .in("id", deletedItemIds)
            .select("id");

          if (process.env.NODE_ENV === "development") {
            console.log("[DEV][saveProposta] Retorno do DELETE por diff:", { diffDeletedRows, deleteRemovedItemsError });
          }

          if (deleteRemovedItemsError) {
            throw new Error(motivoDaExclusaoRecusada(deleteRemovedItemsError));
          }
        }
      }
    }

    /**
     * O BÔNUS DA VENDA NA LINHA TABELA_ESPECIAL (Fase 4, 30/09/2026).
     *
     * Gravado ANTES da cotação de frete: o trigger `trg_recalc_after_frete` roda
     * `recalcular_proposta_v3`, que lê esta linha. Proposta com pagamento
     * confirmado: a linha está congelada e não é tocada. Aberta: o bônus vigente
     * vai para a linha; bônus zero apaga a linha (sem linha = 0%).
     */
    if (!formState.isAvulso && !bonusCongelado && id_int) {
      await gravarBonusDaVenda(client, id_int, bonusDaVenda);
    }

    /**
     * A COTACAO DE FRETE E GRAVADA AQUI, DEPOIS DOS ITENS — e nao antes deles.
     *
     * `cotacao_frete` carrega o trigger `trg_recalc_after_frete`, que chama
     * `recalcular_proposta_v3` e grava `propostas.valor` com a SOMA de
     * `produtos_proposta`. Enquanto este bloco rodava ANTES da reconciliacao, na
     * criacao ele somava uma tabela ainda VAZIA e gravava zero. Medido na
     * proposta 22009 (10/09/2026): o app inseriu `valor` 1.100,00, o trigger
     * zerou 280 ms depois, o item so entrou 224 ms mais tarde, e a consolidacao
     * final do fim desta funcao recupera apenas `valor_total` — `valor` ficava
     * em 0 para sempre. 47% das propostas com itens nasciam assim (341 de 723
     * em 60 dias).
     *
     * Valia tambem no re-save que TROCA o produto (proposta 21996): o item
     * antigo ja tinha saido e o novo ainda nao tinha entrado quando o trigger
     * rodava. Por isso o bloco e unico e serve aos dois caminhos.
     *
     * Aqui embaixo `produtos_proposta` ja esta no estado final, entao o trigger
     * soma o que a proposta realmente tem. NENHUM trigger foi alterado, e nada
     * mais depende de a cotacao existir antes: nenhuma linha abaixo le
     * `cotacao_frete`, e o `peso` do payload sai de `chosenFrete.pesoUsado` /
     * `resumo.pesoTotal`, que sao memoria e nao banco.
     */
    /**
     * RETIRA e FOB também gravam a linha, mesmo sem card escolhido.
     *
     * Sem isto, dispensar a exigência acima deixaria `cotacao_frete` VAZIA nesses
     * dois casos — e quem lê a proposta depois (a Expedição, o PDF da OS, a
     * reconstrução dos fretes) não teria linha nenhuma para encontrar. O que
     * entra é o que de fato foi decidido: `freteNome` (a transportadora
     * declarada em FOB, "RETIRADA" no balcão) e `freteValor`, que é zero pelas
     * regras que já existem.
     *
     * MESMO bloco DELETE + INSERT de sempre — nada de caminho novo. Os três
     * triggers de `cotacao_frete` continuam vendo exatamente a mesma operação
     * que já viam quando havia card.
     */
    const gravaCotacaoSemCard = !formState.isAvulso && !propostaSemItens && !cotacaoObrigatoria;

    // Persistir o frete escolhido no banco de dados (public.cotacao_frete)
    // Complemento: `cotacao_frete` nao e tocada (ver `ehComplemento`).
    // A partir de LIBERADO `cotacao_frete` nao e tocada — nem DELETE, nem INSERT.
    // Mesmo corte do `valor_frete` acima: a cotacao gravada fica como esta, e os
    // triggers dela nao disparam por causa de um Salvar de pedido ja liberado.
    if (regravaFrete && !ehComplemento && (formState.isAvulso || chosenFrete || gravaCotacaoSemCard)) {
      try {
        // FRETE MANUAL COM RASTREIO (20/12/2026): o lançamento vai para
        // `fretes_manuais` (autor e hora do banco) ANTES do DELETE — se falhar,
        // a cotação gravada fica como estava. Já gravado: só o vínculo.
        let idFreteManual =
          linhaDaCotacao.origem === "MANUAL" && chosenFrete?.freteManual
            ? chosenFrete.freteManual.id ?? (freteManualNovo ? await gravarLancamentoFreteManual(client, freteManualNovo, Number(id_int)) : null)
            : null;
        // Quem não lê `fretes_manuais` (o RLS só abre para quem vê propostas)
        // recebe o card sem o lançamento: o Salvar dele não pode apagar o
        // vínculo do mesmo card gravado.
        if (!idFreteManual && linhaDaCotacao.origem === "MANUAL" && chosenFrete && !chosenFrete.freteManual) {
          const { data: gravada } = await client
            .from("cotacao_frete")
            .select("id, id_frete_manual")
            .eq("id_int", id_int!)
            .eq("escolhido", true)
            .not("id_frete_manual", "is", null)
            .limit(1)
            .maybeSingle();
          const linhaGravada = gravada as { id: number | string; id_frete_manual: number | null } | null;
          if (linhaGravada?.id_frete_manual && String(linhaGravada.id) === String(chosenFrete.id)) {
            idFreteManual = Number(linhaGravada.id_frete_manual);
          }
        }

        // Deletar os fretes antigos apenas daquela proposta
        const { error: deleteError } = await client
          .from("cotacao_frete")
          .delete()
          .eq("id_int", id_int!);

        if (deleteError) {
          console.error("Erro ao limpar cotações de frete antigas:", deleteError);
          throw new Error(`Erro ao limpar cotações antigas de frete: ${deleteError.message}`);
        }

        // Inserir apenas o frete escolhido atual
        const insertPayload: Record<string, unknown> = {
          id_int: id_int!,
          // Serviço, valor, prazo, peso e origem: a mesma linha que montou o
          // frete do texto do box 9 (`linhaDaCotacao`, acima do texto).
          ...linhaDaCotacao,
          cep: cepText || null,
          escolhido: true
        };

        if (!formState.isAvulso && chosenFrete?.id_cotacao !== undefined) {
          insertPayload.id_cotacao = chosenFrete.id_cotacao;
        }

        if (idFreteManual) insertPayload.id_frete_manual = idFreteManual;

        const { error: insertFreteError } = await client
          .from("cotacao_frete")
          .insert(insertPayload);

        if (insertFreteError) {
          console.error("Erro ao inserir cotação de frete escolhida:", insertFreteError);
          throw new Error(`Erro ao salvar cotação de frete escolhida: ${insertFreteError.message}`);
        }
      } catch (freteErr) {
        console.error("Erro ao persistir cotação de frete no banco:", freteErr);
        throw freteErr;
      }
    }

    if (formState.isAvulso) {
      let atualizacaoAvulsa = client
        .from("propostas")
        .update({
          is_avulso: true,
          valor: subtotalProdutos,
          // Mesmo corte do frete: depois de LIBERADO o `valor_frete` gravado fica.
          ...(regravaFrete ? { valor_frete: freteValor } : {}),
          valor_total: valorTotal
        })
        .eq("id_int", id_int!);
      if (usarFreteGravado) {
        atualizacaoAvulsa = valorFreteGravadoBruto === null
          ? atualizacaoAvulsa.is("valor_frete", null)
          : atualizacaoAvulsa.eq("valor_frete", valorFreteGravadoBruto);
      }
      const { data: finalUpdated, error: finalUpdateError } = await atualizacaoAvulsa
        .select("valor_total")
        .single();

      if (finalUpdateError) {
        if (usarFreteGravado && finalUpdateError.code === "PGRST116") throw new Error(MENSAGEM_FRETE_MUDOU);
        console.error("[OrcamentosService] Erro no update final da proposta avulsa:", finalUpdateError);
        throw new Error(`Erro ao finalizar gravação da proposta avulsa: ${finalUpdateError.message}`);
      }
      if (finalUpdated?.valor_total != null) {
        persistedValorTotal = Number(finalUpdated.valor_total);
      }
    }

    // --- PERSISTÊNCIA DO DESCONTO GERAL DA PROPOSTA ---
    const descontoValor = Number(formState.descontoGeralValor) || 0;
    const isPercent = formState.descontoGeralTipo === "PERCENTUAL";
    const valorNominal = isPercent ? 0 : descontoValor;
    const valorPercentual = isPercent ? descontoValor : 0;

    // 1. Verificar se já existe um registro DESCONTO_GERAL para o id_int
    const { data: existingDiscount, error: checkError } = await client
      .from("desconto_proposta")
      .select("id")
      .eq("id_int", id_int!)
      .eq("tipo_desconto", "DESCONTO_GERAL")
      .maybeSingle();

    if (checkError) {
      console.error("[OrcamentosService] Erro ao verificar desconto_proposta:", checkError);
    }

    if (existingDiscount) {
      // 2. Fazer UPDATE
      const { error: updateDiscountError } = await client
        .from("desconto_proposta")
        .update({
          valor_nominal: valorNominal,
          valor_percentual: valorPercentual,
          descricao: "Desconto geral da proposta",
          validade: null
        })
        .eq("id", existingDiscount.id);

      if (updateDiscountError) {
        console.error("[OrcamentosService] Erro ao atualizar desconto_proposta:", updateDiscountError);
        throw new Error(`Erro ao atualizar desconto geral da proposta: ${updateDiscountError.message}`);
      }
    } else if (descontoValor > 0) {
      // 3. Fazer INSERT
      const { error: insertDiscountError } = await client
        .from("desconto_proposta")
        .insert({
          id_int: id_int!,
          tipo_desconto: "DESCONTO_GERAL",
          valor_nominal: valorNominal,
          valor_percentual: valorPercentual,
          descricao: "Desconto geral da proposta"
        });

      if (insertDiscountError) {
        console.error("[OrcamentosService] Erro ao criar desconto_proposta:", insertDiscountError);
        throw new Error(`Erro ao criar desconto geral da proposta: ${insertDiscountError.message}`);
      }
    }

    // --- CONSOLIDAÇÃO FINAL DO VALOR TOTAL ---
    // Força o update do valor total calculado para garantir a persistência
    // caso alguma trigger de itens tenha sobrescrito como null.
    if (!formState.isAvulso) {
      let consolidacaoTotal = client.from("propostas").update({ valor_total: valorTotal }).eq("id_int", id_int!);
      if (usarFreteGravado) {
        consolidacaoTotal = valorFreteGravadoBruto === null
          ? consolidacaoTotal.is("valor_frete", null)
          : consolidacaoTotal.eq("valor_frete", valorFreteGravadoBruto);
      }
      const { data: finalProp, error: finalError } = await consolidacaoTotal
        .select("valor_total")
        .single();
        
      if (finalError) {
        if (usarFreteGravado && finalError.code === "PGRST116") throw new Error(MENSAGEM_FRETE_MUDOU);
        console.error("[OrcamentosService] Erro ao consolidar valor_total final:", finalError);
      } else if (finalProp?.valor_total != null) {
        persistedValorTotal = Number(finalProp.valor_total);
      }
    }

    return {
      success: true,
      id_int: id_int!,
      valor_total: persistedValorTotal,
      modelosSincronizados,
      itensSincronizados
    };
  } catch (err) {
    console.error("[OrcamentosService] Falha ao salvar proposta:", err);
    if (!isUpdate && id_int) {
      console.warn(`[OrcamentosService] Falha durante salvamento de itens. Removendo proposta #${id_int} órfã.`);
      try {
        await client.from("propostas").delete().eq("id_int", id_int);
      } catch (cleanErr) {
        console.error("[OrcamentosService] Erro ao realizar cleanup da proposta órfã:", cleanErr);
      }
    }
    const msg = err instanceof Error ? err.message : "Erro interno desconhecido.";
    return { success: false, errorMessage: msg };
  }
}

export type UsuarioVendedor = {
  user_id: string;
  email: string;
  nome_usuario: string;
  is_vendedor: boolean;
  id_empresa: number | null;
  setor: string | null;
};

export async function listVendedoresReais(): Promise<UsuarioVendedor[]> {
  const client = getSupabaseClient();
  if (!client) {
    return [];
  }

  const { data, error } = await client
    .from("usuarios")
    .select("user_id, email, nome_usuario, is_vendedor, id_empresa, setor")
    .eq("is_vendedor", true)
    .order("nome_usuario");

  if (error) {
    console.error("[OrcamentosService] Erro ao buscar vendedores reais:", error);
    return [];
  }

  return (data || []) as UsuarioVendedor[];
}

/**
 * PDF da proposta pela Edge Function `proposta_comencial`.
 * documento "orcamento" usa o modelo de empresas.url_pdf_base_prop;
 * "oc" (autorização de faturamento) usa empresas.url_pdf_base_oc.
 * id_modelo segue no corpo para quem ainda lê o parâmetro antigo.
 */
export async function gerarPDFProposta(
  idInt: number,
  idEmpresa: number | string | null | undefined,
  documento: "orcamento" | "oc" = "orcamento"
): Promise<{ success: boolean; url?: string; errorMessage?: string }> {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !anonKey) {
      return { success: false, errorMessage: "Configurações do Supabase ausentes no cliente." };
    }

    if (!idInt) {
      return { success: false, errorMessage: "ID da proposta inválido." };
    }

    const idEmpresaNum = idEmpresa !== null && idEmpresa !== undefined ? Number(idEmpresa) : null;

    if (idEmpresaNum === null || isNaN(idEmpresaNum) || ![1, 2, 3].includes(idEmpresaNum)) {
      return { success: false, errorMessage: "Empresa inválida ou não suportada para geração de PDF." };
    }

    let idModelo = 10;
    if (idEmpresaNum === 2) {
      idModelo = 11;
    } else if (idEmpresaNum === 3) {
      idModelo = 12;
    }

    const url = `${supabaseUrl}/functions/v1/proposta_comencial`;
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${anonKey}`
      },
      body: JSON.stringify({
        id_int: idInt,
        id_empresa: idEmpresaNum,
        id_modelo: idModelo,
        documento
      })
    });

    if (!response.ok) {
      const text = await response.text();
      return { success: false, errorMessage: `Edge Function retornou erro HTTP ${response.status}: ${text || response.statusText}` };
    }

    const data = await response.json();
    if (data && data.success && data.url) {
      // Registrar timeline de forma assíncrona (não-bloqueante)
      void registrarMensagemSistemaProposta({
        idInt: idInt,
        mensagem: documento === "oc" ? "PDF da OC gerado." : "PDF da proposta gerado.",
        setor: "Comercial"
      }).catch((err) => console.warn("[PDF Timeline Error]", err));

      return { success: true, url: data.url };
    }

    return { 
      success: false, 
      errorMessage: data?.message || data?.error || "A resposta da Edge Function não continha a URL do PDF." 
    };
  } catch (error) {
    console.error("[OrcamentosService] Erro ao gerar PDF da proposta:", error);
    return { 
      success: false, 
      errorMessage: error instanceof Error ? error.message : "Erro desconhecido ao chamar Edge Function." 
    };
  }
}

/**
 * A proposta ja e copia? So para o modal "Duplicacao ou Retrabalho?" saber o que
 * oferecer (copia so gera retrabalho). `null` quando a leitura falha: o modal
 * mostra as duas e o banco decide.
 */
export async function lerSePropostaEhCopia(idInt: number): Promise<boolean | null> {
  const client = getSupabaseClient();
  if (!client || !idInt || idInt <= 0) return null;
  const { data, error } = await client.from("propostas").select("is_copia").eq("id_int", idInt).maybeSingle();
  if (error || !data) return null;
  return (data as { is_copia: boolean | null }).is_copia === true;
}

/**
 * Ponto UNICO do "Duplicar proposta" (lista, detalhe e edicao, via
 * `useDuplicarProposta`). O motivo e obrigatorio desde 19/10/2026 e vai para
 * `copiar_proposta_v2`, que o grava em `propostas.motivo_copia` (lib/motivo-copia.ts).
 */
export async function duplicarProposta(
  idIntOrigem: number,
  motivo: MotivoDaCopia
): Promise<{ success: boolean; novoIdInt?: number; errorMessage?: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return { success: false, errorMessage: "Cliente Supabase não configurado." };
  }

  if (!idIntOrigem || idIntOrigem <= 0) {
    return { success: false, errorMessage: "ID de origem inválido." };
  }

  try {
    const { data, error } = await client.rpc("copiar_proposta_v2", {
      p_id_int_origem: idIntOrigem,
      p_motivo: motivo
    });

    if (error) {
      console.error("[OrcamentosService] Erro ao duplicar proposta:", error);
      let msg = error.message || "Erro desconhecido ao duplicar proposta.";
      if (msg.includes("já é cópia") || msg.toLowerCase().includes("ja e copia")) {
        msg = "Não é permitido duplicar uma proposta que já é cópia. Ela só pode gerar um retrabalho.";
      }
      return { success: false, errorMessage: msg };
    }

    const novoIdInt = Number(data);
    if (!novoIdInt || isNaN(novoIdInt)) {
      return { success: false, errorMessage: "Retorno da duplicação inválido." };
    }

    // Copiar desconto geral se existir e não foi copiado pela RPC
    try {
      const { data: origDiscount } = await client
        .from("desconto_proposta")
        .select("*")
        .eq("id_int", idIntOrigem)
        .eq("tipo_desconto", "DESCONTO_GERAL")
        .maybeSingle();

      if (origDiscount) {
        // Verificar se já foi copiado pela RPC
        const { data: newDiscount } = await client
          .from("desconto_proposta")
          .select("id")
          .eq("id_int", novoIdInt)
          .eq("tipo_desconto", "DESCONTO_GERAL")
          .maybeSingle();

        if (!newDiscount) {
          await client.from("desconto_proposta").insert({
            id_int: novoIdInt,
            tipo_desconto: "DESCONTO_GERAL",
            valor_nominal: origDiscount.valor_nominal,
            valor_percentual: origDiscount.valor_percentual,
            descricao: origDiscount.descricao || "Desconto geral da proposta"
          });
        }
      }
    } catch (discountCopyErr) {
      console.error("[OrcamentosService] Erro ao duplicar desconto geral da proposta:", discountCopyErr);
    }

    // Registrar mensagens nos chats de forma assíncrona (não-bloqueante)
    const mensagens = mensagensDaCopia(motivo, idIntOrigem, novoIdInt);
    void registrarMensagemSistemaProposta({
      idInt: idIntOrigem,
      mensagem: mensagens.naOrigem,
      setor: "Comercial"
    }).catch((err) => console.warn("[Duplicação Timeline Error Original]", err));

    void registrarMensagemSistemaProposta({
      idInt: novoIdInt,
      mensagem: mensagens.naNova,
      setor: "Comercial"
    }).catch((err) => console.warn("[Duplicação Timeline Error Nova]", err));

    return { success: true, novoIdInt };
  } catch (err) {
    console.error("[OrcamentosService] Erro inesperado ao duplicar proposta:", err);
    return { 
      success: false, 
      errorMessage: err instanceof Error ? err.message : "Erro interno desconhecido." 
    };
  }
}

/**
 * Status em que a proposta ainda NAO saiu da casa — a mesma lista do gate 6 da
 * funcao `criar_pedido_complementar` (migration 20260914_criar_pedido_complementar.sql).
 *
 * Aqui ela so decide se o item "Criar Complemento" aparece no menu da
 * lista. Quem tranca e o banco: pago integralmente, sem `data_despacho`, sem
 * complemento aberto e a permissao sao conferidos la, sob `FOR UPDATE`.
 * Mudou a lista na funcao, muda aqui.
 */
export const STATUS_ACEITAM_PEDIDO_COMPLEMENTAR: readonly string[] = [
  "LIBERADO",
  "LIBERADO / EM ARTE",
  "REVISAO ATENDENTE",
  "REVISAO PRODUCAO",
  "EM PRODUCAO",
  "EM IMPRESSAO",
  "EM IMPRESSAO / PENDENTE",
  "EM ACABAMENTO",
  "EM ACABAMENTO / PENDENTE",
  "EXPEDICAO"
];

/**
 * Cria o PEDIDO COMPLEMENTAR de uma proposta paga e nao expedida.
 *
 * Regra: docs/business/PEDIDO-COMPLEMENTAR.md. A funcao do banco cria so o
 * cabecalho (sem itens), herdando cliente, endereco, contato, pagador,
 * modalidade e transportadora, e devolve o `id_int` novo. As duas mensagens de
 * chat sao gravadas aqui, depois da funcao, no mesmo molde de
 * `duplicarProposta`; falha no chat nao desfaz o complemento.
 *
 * A mensagem de erro da funcao comeca pelo codigo do gate (`COMPL_NAO_PAGA: ...`,
 * `PERM: ...`); o codigo volta separado em `codigo` e o texto sem ele em
 * `errorMessage`.
 */
export async function criarPedidoComplementar(
  idIntOrigem: number
): Promise<{ success: boolean; novoIdInt?: number; codigo?: string; errorMessage?: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return { success: false, errorMessage: "Cliente Supabase não configurado." };
  }

  if (!idIntOrigem || idIntOrigem <= 0) {
    return { success: false, errorMessage: "ID de origem inválido." };
  }

  try {
    const { data, error } = await client.rpc("criar_pedido_complementar", {
      p_id_int_origem: idIntOrigem
    });

    if (error) {
      console.error("[OrcamentosService] Erro ao criar pedido complementar:", error);
      const bruto = error.message || "Erro desconhecido ao criar o complemento.";
      const casamento = bruto.match(/^([A-Z_]+):\s*([\s\S]*)$/);
      return casamento
        ? { success: false, codigo: casamento[1], errorMessage: casamento[2] }
        : { success: false, errorMessage: bruto };
    }

    const novoIdInt = Number(data);
    if (!novoIdInt || isNaN(novoIdInt)) {
      return { success: false, errorMessage: "Retorno da criação do complemento inválido." };
    }

    await Promise.allSettled([
      registrarMensagemSistemaProposta({
        idInt: idIntOrigem,
        mensagem: `Pedido complementar #${novoIdInt} criado a partir desta proposta (mesmo evento). O complemento herda endereço, contato, pagador, modalidade e transportadora, e cobra só a diferença de frete do peso somado. Os dois saem juntos na Expedição.`,
        setor: "Comercial"
      }),
      registrarMensagemSistemaProposta({
        idInt: novoIdInt,
        mensagem: `Pedido complementar da proposta #${idIntOrigem}. Endereço, contato, pagador, modalidade e transportadora herdados do principal e travados. Sem itens: inclua os produtos e depois cote o frete complementar na aba Fretes.`,
        setor: "Comercial"
      })
    ]).then((resultados) => {
      resultados.forEach((resultado, indice) => {
        const falhou = resultado.status === "rejected" || !resultado.value.success;
        if (falhou) {
          console.warn(`[Pedido complementar] Falha ao registrar chat ${indice === 0 ? "do original" : "do complemento"}`, resultado);
        }
      });
    });

    return { success: true, novoIdInt };
  } catch (err) {
    console.error("[OrcamentosService] Erro inesperado ao criar pedido complementar:", err);
    return {
      success: false,
      errorMessage: err instanceof Error ? err.message : "Erro interno desconhecido."
    };
  }
}

export interface PropostaChatAnexo {
  url: string;
  name: string;
  type: string;
  size: number;
}

export interface PropostaChatMessage {
  id: number;
  id_int: number;
  mensagem: string;
  tipo: "MENSAGEM" | "SISTEMA" | "FINANCEIRO" | "PRODUCAO";
  autor_uid: string | null;
  autor_nome: string | null;
  autor_email: string | null;
  setor: string | null;
  created_at: string;
  updated_at: string | null;
  editado: boolean;
  visivel_externo: boolean;
  anexos: PropostaChatAnexo[] | null;
  id_cliente: number | null;
  avatar: string | null;
  is_pendente: boolean;
  is_recusado: boolean;
}

export async function listPropostaChatMessages(
  idInt: number
): Promise<{ success: boolean; data: PropostaChatMessage[]; errorMessage?: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return { success: false, data: [], errorMessage: "Cliente Supabase não configurado." };
  }

  try {
    const { data, error } = await client
      .from("propostas_chat")
      .select("*")
      .eq("id_int", idInt)
      .order("created_at", { ascending: true });

    if (error) {
      console.error("[OrcamentosService] Erro ao buscar mensagens do chat:", error);
      return { success: false, data: [], errorMessage: error.message };
    }

    return { success: true, data: data as PropostaChatMessage[] };
  } catch (err) {
    console.error("[OrcamentosService] Exceção ao buscar mensagens do chat:", err);
    return { 
      success: false, 
      data: [], 
      errorMessage: err instanceof Error ? err.message : "Erro inesperado ao listar mensagens." 
    };
  }
}

function isValidUUID(val: string | null | undefined): boolean {
  if (!val) return false;
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(val);
}

export async function sendPropostaChatMessage(payload: {
  id_int: number;
  mensagem: string;
  tipo: "MENSAGEM" | "SISTEMA" | "FINANCEIRO" | "PRODUCAO";
  autor_uid: string | null;
  autor_nome: string | null;
  autor_email: string | null;
  setor: string | null;
  avatar: string | null;
  visivel_externo: boolean;
  anexos: PropostaChatAnexo[] | null;
  id_cliente: number | null;
}): Promise<{ success: boolean; data?: PropostaChatMessage; errorMessage?: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return { success: false, errorMessage: "Cliente Supabase não configurado." };
  }

  // Se a mensagem for vazia e tiver anexos, gravar mensagem padrão
  let msg = payload.mensagem?.trim() || "";
  if (!msg && payload.anexos && payload.anexos.length > 0) {
    msg = "Enviou um anexo.";
  }

  const isValidUserUuid = isValidUUID(payload.autor_uid);

  try {
    const { data, error } = await client
      .from("propostas_chat")
      .insert([
        {
          id_int: payload.id_int,
          mensagem: msg,
          tipo: payload.tipo,
          autor_uid: isValidUserUuid ? payload.autor_uid : null,
          autor_nome: payload.autor_nome,
          autor_email: payload.autor_email,
          setor: payload.setor,
          avatar: payload.avatar,
          visivel_externo: payload.visivel_externo,
          anexos: payload.anexos,
          id_cliente: payload.id_cliente
        }
      ])
      .select("*")
      .single();

    if (error) {
      console.error("[OrcamentosService] Erro ao enviar mensagem:", error);
      return { success: false, errorMessage: error.message };
    }

    return { success: true, data: data as PropostaChatMessage };
  } catch (err) {
    console.error("[OrcamentosService] Exceção ao enviar mensagem:", err);
    return { 
      success: false, 
      errorMessage: err instanceof Error ? err.message : "Erro inesperado ao enviar mensagem." 
    };
  }
}

export async function uploadChatAnexo(
  idInt: number,
  file: File
): Promise<{ success: boolean; anexo?: PropostaChatAnexo; errorMessage?: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return { success: false, errorMessage: "Cliente Supabase não configurado." };
  }

  // Sanitizar nome do arquivo:
  const parts = file.name.split(".");
  const extension = parts.length > 1 ? parts.pop() : "";
  const baseName = parts.join(".") || "anexo";
  const normalizedBaseName = baseName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9-_]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
  const normalizedExtension = extension?.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
  const sanitizedName = normalizedExtension 
    ? `${normalizedBaseName}.${normalizedExtension}`
    : normalizedBaseName;

  const timestamp = Date.now();
  const filePath = `propostas/${idInt}/${timestamp}_${sanitizedName}`;
  const uploadPath = filePath;

  console.log("[CHAT_UPLOAD] bucket:", "chat-ideal");
  console.log("[CHAT_UPLOAD] path:", uploadPath);
  console.log("[CHAT_UPLOAD] file:", file);
  console.log("[CHAT_UPLOAD] contentType:", file.type);

  try {
    const uploadResult = await client.storage
      .from("chat-ideal")
      .upload(uploadPath, file, {
        cacheControl: "3600",
        contentType: file.type
      });

    const uploadData = uploadResult.data;
    const uploadError = uploadResult.error;

    console.log("[CHAT_UPLOAD] uploadData:", uploadData);
    if (uploadError || !uploadData) {
      console.error("[CHAT_UPLOAD] uploadError:", uploadError);
      return { success: false, errorMessage: uploadError?.message || "Erro no upload para o storage." };
    }

    const publicUrlResult = client.storage
      .from("chat-ideal")
      .getPublicUrl(uploadData.path);

    console.log("[CHAT_UPLOAD] publicUrlResult:", publicUrlResult);

    const publicUrl = publicUrlResult.data?.publicUrl;
    if (!publicUrl) {
      return { success: false, errorMessage: "Falha ao gerar URL pública do anexo." };
    }

    const anexo: PropostaChatAnexo = {
      url: publicUrl,
      name: file.name,
      type: file.type || "application/octet-stream",
      size: file.size
    };

    return { success: true, anexo };
  } catch (error) {
    console.error("[OrcamentosService] Exceção no upload do anexo:", error);
    return { 
      success: false, 
      errorMessage: error instanceof Error ? error.message : "Erro inesperado ao fazer upload do anexo." 
    };
  }
}

export interface RegistrarMensagemSistemaParams {
  idInt: number;
  idCliente?: string | number | null;
  mensagem: string;
  setor?: string;
  anexos?: PropostaChatAnexo[] | null;
  // Parâmetros para expansão futura (não salvos no banco por enquanto)
  metadata?: Record<string, unknown>;
  entityType?: string;
  entityId?: string | number;
}

export async function registrarMensagemSistemaProposta(
  params: RegistrarMensagemSistemaParams
): Promise<{ success: boolean; data?: PropostaChatMessage; errorMessage?: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return { success: false, errorMessage: "Cliente Supabase não configurado." };
  }

  const { idInt, idCliente, mensagem, setor, anexos } = params;
  const parsedIdCliente = idCliente && !isNaN(Number(idCliente)) ? Number(idCliente) : null;

  try {
    const { data, error } = await client
      .from("propostas_chat")
      .insert([
        {
          id_int: idInt,
          id_cliente: parsedIdCliente,
          mensagem: mensagem,
          tipo: "SISTEMA",
          autor_nome: "Sistema",
          setor: setor || "Sistema",
          visivel_externo: false,
          anexos: anexos || null
        }
      ])
      .select()
      .single();

    if (error) {
      console.warn("[timeline] Falha ao registrar mensagem do sistema:", error);
      return { success: false, errorMessage: error.message };
    }

    return { success: true, data: data as PropostaChatMessage };
  } catch (err) {
    console.warn("[timeline] Erro inesperado ao registrar mensagem do sistema:", err);
    return { success: false, errorMessage: err instanceof Error ? err.message : String(err) };
  }
}

export interface ChatReadRecord {
  last_read_id: number;
  last_read_created_at: string;
}

export function getChatReadLocalStorageKey(
  user: { id?: string | null; email?: string | null } | null | undefined
): string {
  const identifier = user?.id || user?.email || "mock-user";
  return `erpideal_chat_read:${identifier}`;
}

export function loadChatReadInfo(
  user: { id?: string | null; email?: string | null } | null | undefined
): Record<number, ChatReadRecord> {
  if (typeof window === "undefined") {
    return {};
  }
  try {
    const key = getChatReadLocalStorageKey(user);
    const stored = localStorage.getItem(key);
    if (stored) {
      return JSON.parse(stored) || {};
    }
  } catch (err) {
    console.error("[ChatReadHelper] Erro ao ler localStorage:", err);
  }
  return {};
}

export function saveChatReadInfo(
  user: { id?: string | null; email?: string | null } | null | undefined,
  idInt: number,
  lastReadId: number,
  lastReadCreatedAt: string
): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    const key = getChatReadLocalStorageKey(user);
    const data = loadChatReadInfo(user);
    
    const existing = data[idInt];
    const newId = existing ? Math.max(existing.last_read_id, lastReadId) : lastReadId;
    
    let newDate = lastReadCreatedAt;
    if (existing?.last_read_created_at) {
      const existingTime = new Date(existing.last_read_created_at).getTime();
      const newTime = new Date(lastReadCreatedAt).getTime();
      if (existingTime > newTime) {
        newDate = existing.last_read_created_at;
      }
    }

    data[idInt] = {
      last_read_id: newId,
      last_read_created_at: newDate
    };
    
    localStorage.setItem(key, JSON.stringify(data));
  } catch (err) {
    console.error("[ChatReadHelper] Erro ao gravar no localStorage:", err);
  }
}

export interface PropostaChatResumo {
  id_int: number;
  total_mensagens: number;
  total_anexos: number;
  ultima_mensagem: string | null;
  ultima_data: string | null;
  has_pendente: boolean;
  has_recusado: boolean;
  nao_lidas_count: number;
  ultima_mensagem_id: number | null;
  ultima_mensagem_created_at: string | null;
}

export async function getPropostaChatResumos(
  idInts: number[],
  currentUserUid?: string | null,
  readInfo?: Record<number, ChatReadRecord>
): Promise<Record<number, PropostaChatResumo>> {
  const result: Record<number, PropostaChatResumo> = {};
  if (!idInts || idInts.length === 0) {
    return result;
  }

  const client = getSupabaseClient();
  if (!client) {
    return result;
  }

  try {
    const { data, error } = await client
      .from("propostas_chat")
      .select("id_int, id, created_at, mensagem, anexos, is_pendente, is_recusado, autor_uid")
      .in("id_int", idInts)
      .order("created_at", { ascending: true });

    if (error) {
      console.error("[OrcamentosService] Erro ao buscar resumos do chat em lote:", error);
      return result;
    }

    if (!data || data.length === 0) {
      return result;
    }

    for (const row of data) {
      const idInt = Number(row.id_int);
      if (isNaN(idInt)) continue;

      if (!result[idInt]) {
        result[idInt] = {
          id_int: idInt,
          total_mensagens: 0,
          total_anexos: 0,
          ultima_mensagem: null,
          ultima_data: null,
          has_pendente: false,
          has_recusado: false,
          nao_lidas_count: 0,
          ultima_mensagem_id: null,
          ultima_mensagem_created_at: null
        };
      }

      const resumo = result[idInt];
      resumo.total_mensagens += 1;

      // Tratar anexos com segurança:
      // - null = 0
      // - array = tamanho do array
      // - objeto inválido = 0
      let anexoCount = 0;
      if (row.anexos !== null && row.anexos !== undefined) {
        if (Array.isArray(row.anexos)) {
          anexoCount = row.anexos.length;
        }
      }
      resumo.total_anexos += anexoCount;

      resumo.ultima_mensagem = row.mensagem || null;
      resumo.ultima_data = row.created_at || null;
      resumo.ultima_mensagem_id = row.id;
      resumo.ultima_mensagem_created_at = row.created_at || null;

      if (row.is_pendente === true) {
        resumo.has_pendente = true;
      }
      if (row.is_recusado === true) {
        resumo.has_recusado = true;
      }

      // Calcular quantidade de mensagens não lidas
      // 1. Ignorar mensagens enviadas pelo próprio usuário
      const isPropria = currentUserUid && row.autor_uid === currentUserUid;
      if (!isPropria) {
        // 2. Se houver informações de leitura para essa proposta
        const propRead = readInfo?.[idInt];
        if (propRead) {
          const isPostId = row.id > propRead.last_read_id;
          const isPostDate = propRead.last_read_created_at && row.created_at
            ? new Date(row.created_at).getTime() > new Date(propRead.last_read_created_at).getTime()
            : true;

          // Se for posterior pelo ID e pela data (salvo como fallback defensivo)
          if (isPostId && isPostDate) {
            resumo.nao_lidas_count += 1;
          }
        } else {
          // Se localStorage falhar ou não possuir registro, assume tudo como não lido
          resumo.nao_lidas_count += 1;
        }
      }
    }

    return result;
  } catch (err) {
    console.error("[OrcamentosService] Exceção ao buscar resumos do chat em lote:", err);
    return result;
  }
}

export interface ChatUsuario {
  user_id: string;
  email: string;
  nome_usuario: string;
  setor?: string | null;
  avatar?: string | null;
}

export async function listAllUsuarios(): Promise<ChatUsuario[]> {
  const client = getSupabaseClient();
  const mockUsers: ChatUsuario[] = [
    {
      user_id: "d3b07384-d113-4ec5-a55e-85a02e693b31",
      nome_usuario: "Everton Martins",
      email: "everton@ideal.local",
      setor: "ADMIN",
      avatar: null
    },
    {
      user_id: "a8a760c6-3023-455e-b9b5-685b5420d440",
      nome_usuario: "Caroline Silva",
      email: "caroline@ideal.local",
      setor: "COMERCIAL",
      avatar: null
    },
    {
      user_id: "b5d7d9a1-cb6c-48be-8f35-4cb5c8a417cd",
      nome_usuario: "Marielle Fonseca",
      email: "marielle@ideal.local",
      setor: "FINANCEIRO",
      avatar: null
    }
  ];

  if (!client) {
    return mockUsers;
  }

  try {
    const { data, error } = await client
      .from("usuarios")
      .select("user_id, email, nome_usuario, setor, avatar")
      .order("nome_usuario", { ascending: true });

    if (error) {
      console.warn("[OrcamentosService] Erro ao buscar usuários no Supabase, usando mock:", error);
      return mockUsers;
    }

    if (!data || data.length === 0) {
      console.log("[OrcamentosService] Nenhum usuário retornado do Supabase, usando mock.");
      return mockUsers;
    }

    return data as ChatUsuario[];
  } catch (err) {
    console.error("[OrcamentosService] Exceção ao buscar usuários:", err);
    return mockUsers;
  }
}

export async function createPropostaChatMentions(
  chatId: number,
  idInt: number,
  mentions: Array<{
    user_id: string;
    nome_usuario: string;
    email: string;
  }>,
  author: {
    id?: string | null;
    name?: string | null;
  } | null
): Promise<{ success: boolean; errorMessage?: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return { success: false, errorMessage: "Cliente Supabase indisponível." };
  }

  if (!mentions || mentions.length === 0) {
    return { success: true };
  }

  // Deduplicate mentions by user_id
  const uniqueMentionsMap = new Map<string, typeof mentions[0]>();
  for (const m of mentions) {
    if (m.user_id) {
      uniqueMentionsMap.set(m.user_id, m);
    }
  }
  const uniqueMentions = Array.from(uniqueMentionsMap.values());

  // Filter out mock UUIDs to avoid DB constraint failures
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  
  const validByUserId = author?.id && uuidRegex.test(author.id) ? author.id : null;

  const rows = uniqueMentions
    .filter((m) => uuidRegex.test(m.user_id))
    .map((m) => ({
      chat_id: chatId,
      id_int: idInt,
      mentioned_user_id: m.user_id,
      mentioned_user_name: m.nome_usuario,
      mentioned_user_email: m.email,
      mentioned_by_user_id: validByUserId,
      mentioned_by_name: author?.name || null,
      source_type: "CHAT"
    }));

  // Log mock mentions in local development
  const mockMentions = uniqueMentions.filter((m) => !uuidRegex.test(m.user_id));
  if (mockMentions.length > 0) {
    console.log(
      "[OrcamentosService] Simulação de menções locais (IDs mockados ignorados no insert do Supabase):",
      mockMentions.map((m) => `${m.nome_usuario} (${m.user_id})`)
    );
  }

  if (rows.length === 0) {
    return { success: true };
  }

  try {
    const { error } = await client
      .from("propostas_chat_mentions")
      .insert(rows);

    if (error) {
      console.error("[OrcamentosService] Erro ao gravar menções no Supabase:", error);
      return { success: false, errorMessage: error.message };
    }

    return { success: true };
  } catch (err) {
    console.error("[OrcamentosService] Exceção ao gravar menções:", err);
    return { success: false, errorMessage: String(err) };
  }
}

export async function markPropostaChatMentionsAsRead(
  userId: string | null | undefined,
  idInt: number
): Promise<{ success: boolean; errorMessage?: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return { success: false, errorMessage: "Cliente Supabase indisponível." };
  }

  if (!userId) {
    return { success: true };
  }

  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(userId)) {
    console.log(`[OrcamentosService] markPropostaChatMentionsAsRead: UID mockado '${userId}' ignorado.`);
    return { success: true };
  }

  try {
    const { error } = await client
      .from("propostas_chat_mentions")
      .update({ read_at: new Date().toISOString() })
      .eq("mentioned_user_id", userId)
      .eq("id_int", idInt)
      .is("read_at", null);

    if (error) {
      console.error("[OrcamentosService] Erro ao marcar menções como lidas:", error);
      return { success: false, errorMessage: error.message };
    }

    return { success: true };
  } catch (err) {
    console.error("[OrcamentosService] Exceção ao marcar menções como lidas:", err);
    return { success: false, errorMessage: String(err) };
  }
}

export interface PropostaChatMentionJoined {
  id: number;
  chat_id: number;
  id_int: number;
  mentioned_user_id: string;
  mentioned_user_name: string;
  mentioned_user_email: string;
  mentioned_by_user_id: string | null;
  mentioned_by_name: string | null;
  read_at: string | null;
  source_type: string;
  created_at: string;
  propostas_chat?: {
    mensagem: string;
    tipo: string;
  } | null;
}

export async function listPropostaChatMentionsForUser(
  userId: string
): Promise<PropostaChatMentionJoined[]> {
  const client = getSupabaseClient();
  if (!client) {
    return [];
  }

  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(userId)) {
    return [];
  }

  try {
    const { data, error } = await client
      .from("propostas_chat_mentions")
      .select(`
        id,
        chat_id,
        id_int,
        mentioned_user_id,
        mentioned_user_name,
        mentioned_user_email,
        mentioned_by_user_id,
        mentioned_by_name,
        read_at,
        source_type,
        created_at,
        propostas_chat (
          mensagem,
          tipo
        )
      `)
      .eq("mentioned_user_id", userId)
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) {
      console.error("[OrcamentosService] Erro ao buscar menções do usuário:", error);
      return [];
    }

    return (data || []) as unknown as PropostaChatMentionJoined[];
  } catch (err) {
    console.error("[OrcamentosService] Exceção ao buscar menções do usuário:", err);
    return [];
  }
}

export async function getEligiblePropostas(): Promise<Proposta[]> {
  const client = getSupabaseClient();
  if (!client) {
    console.warn("[OrcamentosService] Supabase client não inicializado em getEligiblePropostas.");
    return [];
  }

  try {
    const { data: proposalRows, error } = await client
      .from("propostas")
      .select("id_int")
      .in("status_interno", PROPOSTA_STATUS_GROUP_ATIVO_CLIENTE)
      .order("id_int", { ascending: false });

    if (error || !proposalRows) {
      console.error("[OrcamentosService] Erro ao buscar propostas elegíveis:", error);
      return [];
    }

    const propostas: Proposta[] = [];
    for (const row of proposalRows) {
      const prop = await getPropostaDetailById(row.id_int);
      if (prop) {
        propostas.push(prop);
      }
    }

    return propostas;
  } catch (err) {
    console.error("[OrcamentosService] Exceção em getEligiblePropostas:", err);
    return [];
  }
}
export async function insertEnderecoProposta(
  endereco: Omit<CadastroEndereco, "id"> & { id_cliente: number }
): Promise<{ success: boolean; data?: CadastroEndereco; errorMessage?: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return { success: false, errorMessage: "Cliente Supabase indisponível." };
  }

  // Nunca cria PRINCIPAL e grava o tipo em maiusculas: lib/endereco-entrega-proposta.
  const resultado = await inserirEnderecoDoOrcamento(client, endereco);
  if (!resultado.success) {
    console.error("[OrcamentosService] Erro ao salvar endereco:", resultado.errorMessage);
  }
  return resultado;
}

/**
 * O "Salvar" do modal de endereco aberto sobre um endereco existente (botao
 * "Salvar endereco" e lapis do bloco 5). Endereco PRINCIPAL nunca e alterado
 * por aqui: o digitado vira um endereco de ENTREGA novo, ou reaproveita um
 * igual. Regra e motivo (pedido 23320) em lib/endereco-entrega-proposta.
 */
export async function salvarEnderecoDeEntregaDaProposta(
  idVinculado: string,
  endereco: Omit<CadastroEndereco, "id">
): Promise<ResultadoEndereco> {
  const client = getSupabaseClient();
  if (!client) {
    return { success: false, errorMessage: "Cliente Supabase indisponível." };
  }
  return salvarEnderecoDeEntrega(client, idVinculado, endereco);
}

/**
 * QUANTOS OUTROS PEDIDOS EM ABERTO USAM ESTE ENDERECO (19/09/2026).
 *
 * `enderecos` e compartilhado: 697 enderecos servem a mais de uma proposta, um
 * deles a 67. Editar o recebedor de um endereco muda a etiqueta de todos os
 * pedidos que entregam nele, e ate aqui a tela nao dizia isso. O numero e so
 * informativo — quem decide continua sendo quem atende.
 *
 * "EM ABERTO" E O CRITERIO DA EXPEDICAO, nao um corte novo: painel
 * (`is_prd_aprovado`, status do funil, sem `encerrado_teste_em`) e ainda nao
 * ENTREGUE. Pedido fora disso nao imprime etiqueta.
 *
 * Conta PEDIDOS distintos, nao linhas: o endereco pode chegar pelo que a
 * proposta gravou (`propostas.id_endereco_ent`) ou pelo que o despacho gravou
 * (`expedicoes.id_endereco_entrega`), e o mesmo pedido costuma ter os dois.
 *
 * Leitura com a sessao do usuario. Falha nao vira alarme: devolve 0 e a tela
 * simplesmente nao avisa — melhor calar do que inventar um numero.
 */
export async function contarOutrosPedidosNoEndereco(
  idEndereco: string,
  idIntAtual: number | null
): Promise<number> {
  const client = getSupabaseClient();
  if (!client || !idEndereco) return 0;

  const pedidos = new Set<number>();
  const somar = (linhas: { id_int: number | null }[] | null) => {
    (linhas || []).forEach((linha) => {
      const idInt = Number(linha.id_int);
      if (Number.isInteger(idInt) && idInt > 0 && idInt !== idIntAtual) pedidos.add(idInt);
    });
  };

  try {
    const [porProposta, porDespacho] = await Promise.all([
      client
        .from("propostas")
        .select("id_int")
        .eq("id_endereco_ent", idEndereco)
        .eq("is_prd_aprovado", true)
        .is("encerrado_teste_em", null)
        .in("status_interno", STATUS_PEDIDO_EM_ABERTO),
      client.from("expedicoes").select("id_int").eq("id_endereco_entrega", idEndereco)
    ]);

    if (porProposta.error) {
      console.error("[OrcamentosService] Erro ao contar pedidos no endereco:", porProposta.error);
      return 0;
    }
    somar(porProposta.data);

    // O despacho pode apontar para um endereco que a proposta nao gravou. Esses
    // pedidos so entram se tambem estiverem em aberto — mesma regra.
    const idsDoDespacho = (porDespacho.data || [])
      .map((linha) => Number(linha.id_int))
      .filter((idInt) => Number.isInteger(idInt) && idInt > 0 && idInt !== idIntAtual && !pedidos.has(idInt));

    if (idsDoDespacho.length > 0) {
      const { data: aindaAbertos } = await client
        .from("propostas")
        .select("id_int")
        .in("id_int", idsDoDespacho)
        .eq("is_prd_aprovado", true)
        .is("encerrado_teste_em", null)
        .in("status_interno", STATUS_PEDIDO_EM_ABERTO);
      somar(aindaAbertos);
    }

    return pedidos.size;
  } catch (err) {
    console.error("[OrcamentosService] Excecao ao contar pedidos no endereco:", err);
    return 0;
  }
}

export async function updateEnderecoProposta(
  id: string,
  endereco: Omit<CadastroEndereco, "id">
): Promise<{ success: boolean; data?: CadastroEndereco; errorMessage?: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return { success: false, errorMessage: "Cliente Supabase indisponível." };
  }

  // Recusa linha PRINCIPAL (o endereco fiscal): lib/endereco-entrega-proposta.
  const resultado = await atualizarEnderecoDoOrcamento(client, id, endereco);
  if (!resultado.success && process.env.NODE_ENV === "development") {
    console.error("[OrcamentosService] Erro ao atualizar endereco:", resultado.errorMessage);
  }
  return resultado;
}

/**
 * Grava o PAGADOR da proposta. So o pagador (24/08/2026).
 *
 * Ate hoje esta funcao recebia tambem um `idEnderecoEnt` e o gravava junto,
 * na mesma transacao — foi assim que a troca de pagador passou a SUBSTITUIR o
 * endereco de entrega que o usuario tinha escolhido (proposta 21055,
 * 21/08/2026 15:07:23: `id_faturado` 8469→342 e `id_endereco_ent`
 * Garanhuns-PE → Porto Alegre-RS, no mesmo UPDATE).
 *
 * `propostas.id_endereco_ent` passa a ser escrito SO por `saveProposta`, a
 * partir do que o usuario selecionou na secao 5. Trocar pagador nao mexe em
 * endereco.
 *
 * O parametro saiu da assinatura de proposito: mante-lo opcional deixaria a
 * porta aberta para o arrasto voltar sem ninguem perceber.
 */
export async function updatePropostaFiscalDados(
  idInt: number,
  idFaturado: number
): Promise<{ success: boolean; data?: any; errorMessage?: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return { success: false, errorMessage: "Cliente Supabase indisponível." };
  }

  const updatePayload: any = { id_faturado: idFaturado };

  const { data, error } = await client
    .from("propostas")
    .update(updatePayload)
    .eq("id_int", idInt)
    .select("id_int, id_cliente, id_faturado, id_endereco_ent")
    .single();

  if (error) {
    if (process.env.NODE_ENV === "development") {
      console.error("[OrcamentosService] Erro ao atualizar dados fiscais da proposta:", error);
    }
    return { success: false, errorMessage: error.message || "Erro ao atualizar dados fiscais no banco." };
  }

  return { success: true, data };
}


export async function updatePropostaStatusInterno(
  idInt: number,
  statusInterno: string
): Promise<{ success: boolean; data?: any; errorMessage?: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return { success: false, errorMessage: "Cliente Supabase indisponível." };
  }

  const { data, error } = await client
    .from("propostas")
    .update({ status_interno: statusInterno })
    .eq("id_int", idInt)
    .select("id_int, status_interno")
    .single();

  if (error) {
    console.error("[OrcamentosService] Erro ao atualizar status_interno da proposta:", error);
    return { success: false, errorMessage: error.message || "Erro ao atualizar status interno no banco." };
  }

  return { success: true, data };
}

export type CancelarPropostaResult = {
  success: boolean;
  alreadyCancelled?: boolean;
  code?: string;
  errorMessage?: string;
};

export async function cancelarProposta(idInt: number, motivo: string): Promise<CancelarPropostaResult> {
  const client = getSupabaseClient();
  if (!client) {
    return { success: false, errorMessage: "Cliente Supabase indisponível." };
  }

  const sessionResponse = await client.auth.getSession();
  const token = sessionResponse.data.session?.access_token || "";
  if (!token) {
    return { success: false, errorMessage: "Sessão não encontrada. Faça login novamente." };
  }

  try {
    const response = await fetch("/api/orcamentos/cancelar-proposta", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
      body: JSON.stringify({ id_int: idInt, motivo })
    });

    const data = await response.json();
    if (!response.ok || !data.success) {
      return { success: false, code: data.code, errorMessage: data.message || "Erro ao cancelar a proposta." };
    }

    return { success: true, alreadyCancelled: !!data.alreadyCancelled };
  } catch (err) {
    return { success: false, errorMessage: err instanceof Error ? err.message : "Falha na comunicação com a API." };
  }
}

export type ResultadoLiberacao = {
  success: boolean;
  errorMessage?: string;
  /**
   * `LOTES_DIVERGENTES`: trava de quantidade. `SEM_CONTATO_CHATGURU`: pedido sem
   * contato do ChatGuru (14/11/2026). `COBERTURA_INCOMPLETA`: as cobranças
   * conferidas não cobrem o total ao centavo (08/12/2026, caso 26226).
   */
  code?: "LOTES_DIVERGENTES" | "SEM_CONTATO_CHATGURU" | "FRETE_DESATUALIZADO" | typeof CODIGO_COBERTURA_INCOMPLETA;
  /** Cada item cuja quantidade vendida não bate com a soma dos lotes. */
  divergencias?: DivergenciaDeLote[];
};

/**
 * A ÚNICA porta que liga `is_prd_aprovado` no sistema. Os dois caminhos passam
 * por aqui, e os dois rodam NO SERVIDOR:
 *   - o botão "Liberar para Produção" da lista de orçamentos, pela rota
 *     `POST /api/orcamentos/liberar-producao` (Etapa 7 — antes chamava esta
 *     função direto do navegador);
 *   - a liberação AUTOMÁTICA de prateleira, em `/api/cobrancas/confirmar`,
 *     quando a proposta é 100% de prateleira e fica coberta.
 * O pedido complementar não é uma terceira entrada: `criar_pedido_complementar`
 * cria o cabeçalho com `is_prd_aprovado = false` e `status_interno = 'NOVO'`
 * (literais no INSERT), e ele entra em produção por aqui, como qualquer outro.
 *
 * @param clientExterno Client já autenticado com a sessão do usuário, para a
 *   chamada que vem do servidor. Sem ele a função usa `getSupabaseClient()`,
 *   que é `createBrowserClient` e não funciona dentro de uma Route Handler. As
 *   validações abaixo valem igual nos dois casos: o parâmetro troca por onde a
 *   consulta sai, não o que ela exige.
 */
export const MENSAGEM_SEM_CONTATO_CHATGURU =
  "Escolha o contato do pedido na aba Geral (Conversas do WhatsApp). Cliente sem conversa: cadastre a conversa no ChatGuru.";

/** O pedido tem contato do ChatGuru (linha da tabela ou chatguru_chat_id antigo)? null = falha de leitura. */
/**
 * Grava o lançamento do frete manual (20/12/2026) e devolve o id. O Salvar
 * seguinte da mesma tela (o card ainda sem id) e o Salvar que falhou depois
 * deste passo não duplicam: o mesmo lançamento (mesmo pedido, autor e dados,
 * nas últimas 24 h) é reaproveitado.
 */
async function gravarLancamentoFreteManual(client: SupabaseClient, dados: DadosFreteManual, idInt: number): Promise<number> {
  const linha = linhaParaGravarFreteManual(dados, idInt);
  const { data: sessao } = await client.auth.getUser();
  const autor = sessao?.user?.id ?? null;

  if (autor) {
    let busca = client
      .from("fretes_manuais")
      .select("id")
      .eq("id_int", idInt)
      .eq("lancado_por", autor)
      .eq("id_transportadora", linha.id_transportadora)
      .eq("servico", linha.servico)
      .eq("valor", linha.valor)
      .eq("prazo", linha.prazo)
      .eq("peso_considerado", linha.peso_considerado)
      .eq("contato", linha.contato)
      .gte("lancado_em", new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString())
      .order("id", { ascending: false })
      .limit(5);
    busca = linha.numero_cotacao ? busca.eq("numero_cotacao", linha.numero_cotacao) : busca.is("numero_cotacao", null);
    const { data: iguais } = await busca;
    const reaproveitado = ((iguais ?? []) as Array<{ id: number }>)[0];
    if (reaproveitado) return Number(reaproveitado.id);
  }

  const { data, error } = await client
    .from("fretes_manuais")
    .insert({ ...linha, lancado_por: autor })
    .select("id")
    .single();
  if (error || !data) {
    throw new Error(`Não foi possível gravar o frete manual: ${error?.message ?? "sem retorno do banco"}`);
  }
  return Number((data as { id: number }).id);
}

async function temContatoDoChatGuru(client: SupabaseClient, idInt: number): Promise<boolean | null> {
  const [linhas, proposta] = await Promise.all([
    client.from("propostas_contatos_chatguru").select("chat_id", { count: "exact", head: true }).eq("id_int", idInt),
    client.from("propostas").select("chatguru_chat_id").eq("id_int", idInt).maybeSingle()
  ]);
  if (linhas.error || proposta.error) return null;
  const chat = String((proposta.data as { chatguru_chat_id?: string | null } | null)?.chatguru_chat_id ?? "").trim();
  return (linhas.count ?? 0) > 0 || chat !== "";
}

/**
 * Só no servidor: sem contato gravado, grava a ÚNICA conversa do cliente no Guru
 * (a que a aba Geral pré-marca) e diz se o pedido passou a ter contato.
 * Ver `contatoUnicoNaLiberacao` em contatos-do-pedido.server.ts.
 */
export type ContatoUnicoNaLiberacao = (idInt: number) => Promise<boolean | null>;

export async function liberarPropostaParaProducao(
  idInt: number,
  clientExterno?: SupabaseClient,
  contatoUnico?: ContatoUnicoNaLiberacao
): Promise<ResultadoLiberacao> {
  const client = clientExterno ?? getSupabaseClient();
  if (!client) return { success: false, errorMessage: "Cliente Supabase indisponível." };

  // 1. Validar contexto da proposta
  const { data: prop, error: propErr } = await client
    .from("propostas")
    .select("is_avulso, status_interno, is_prd_aprovado")
    .eq("id_int", idInt)
    .single();

  if (propErr || !prop) return { success: false, errorMessage: "Erro ao buscar proposta." };
  if (prop.is_prd_aprovado) return { success: false, errorMessage: "Proposta já está liberada para produção." };
  if (prop.is_avulso) return { success: false, errorMessage: "Propostas avulsas não vão para produção." };
  if (prop.status_interno?.toUpperCase() !== "REVISAO ATENDENTE") return { success: false, errorMessage: "Status precisa ser REVISAO ATENDENTE." };

  // 2. Validar pagamentos
  const { data: pagamentos, error: pagErr } = await client
    .from("pagamentos_v2")
    .select("status, confirmado")
    .eq("id_int", idInt)
    .not("status", "in", '("CANCELADO","CANCELADA")');

  if (pagErr) return { success: false, errorMessage: "Erro ao buscar pagamentos." };
  const hasValid = pagamentos?.some(p => ["PAID", "A_VENCER"].includes(p.status?.toUpperCase()) && p.confirmado === true);
  const hasInvalid = pagamentos?.some(p => !["PAID", "A_VENCER"].includes(p.status?.toUpperCase()) || p.confirmado !== true);
  
  if (!hasValid || hasInvalid) {
    return { success: false, errorMessage: "Pendências financeiras. Todos os pagamentos ativos precisam estar confirmados (Paid/A Vencer) e deve haver pelo menos um." };
  }

  // 2b. Cobertura integral conferida, ao centavo (08/12/2026, caso 26226: uma
  //     E-Retrabalho de R$ 1,00 conferida liberou um pedido de R$ 1.040,00).
  //     Todas conferidas não basta: têm de cobrir o total. A conta é a do banco
  //     (`cobertura_integral_conferida`, a mesma dos gatilhos de status), e vale
  //     para o botão, a janela de aviso e a liberação automática de prateleira,
  //     que passam todos por aqui. Falha de leitura recusa: liberar sem conferir
  //     a cobertura é o que deixou o 26226 entrar.
  const { data: dadosCobertura, error: coberturaErr } = await client.rpc("cobertura_integral_conferida", { p_id_int: idInt });
  if (coberturaErr) return { success: false, errorMessage: "Erro ao conferir a cobertura das cobranças do pedido." };
  const cobertura = lerCobertura(dadosCobertura);
  if (!cobertura) return { success: false, errorMessage: "Erro ao conferir a cobertura das cobranças do pedido." };
  if (!cobertura.cobre) {
    return { success: false, code: CODIGO_COBERTURA_INCOMPLETA, errorMessage: mensagemCoberturaIncompleta(cobertura) };
  }

  // 3. Validar artes
  const { data: artes, error: artesErr } = await client
    .from("pedidos_artes")
    .select("status")
    .eq("id_int", idInt);

  if (artesErr) return { success: false, errorMessage: "Erro ao buscar artes." };
  const hasPendenciasArte = artes?.some(a => a.status?.toUpperCase() !== "APROVADO");
  
  if (hasPendenciasArte) {
    return { success: false, errorMessage: "Pendências de arte. Todas as artes devem estar com status APROVADO." };
  }

  // 3b. Contato do pedido pelo ChatGuru (14/11/2026, decisão da diretoria):
  //     obrigatório na liberação. Vale a tabela propostas_contatos_chatguru ou,
  //     no pedido antigo, a conversa já gravada em chatguru_chat_id. Vale também
  //     para a liberação automática de prateleira, que deixa o pedido em REVISAO
  //     ATENDENTE e avisa no chat (conferencia-nucleo).
  //     16/11/2026 (caso 25289): sem nada gravado e com UMA conversa do cliente
  //     no Guru, é a que a aba Geral mostra como principal ("única conversa") e
  //     a que os avisos usam. O servidor a grava aqui, pela mesma gravação do
  //     Salvar, em vez de recusar. Com duas ou mais, alguém escolhe na aba Geral.
  let contatoDoPedido = await temContatoDoChatGuru(client, idInt);
  if (contatoDoPedido === false && contatoUnico) contatoDoPedido = await contatoUnico(idInt);
  if (contatoDoPedido === null) return { success: false, errorMessage: "Erro ao buscar os contatos do pedido no ChatGuru." };
  if (!contatoDoPedido) {
    return { success: false, code: "SEM_CONTATO_CHATGURU", errorMessage: MENSAGEM_SEM_CONTATO_CHATGURU };
  }

  // 4. Quantidade vendida × soma dos lotes (Etapa 7).
  //    Vale a soma dos modelos: cada item ativo precisa ter `qtd` igual à soma
  //    dos seus lotes — soma maior, menor e item sem lote nenhum reprovam,
  //    prateleira inclusive. Só a rota lotes-em-massa sincroniza a quantidade
  //    do item; o saveProposta e os cards não, então é aqui que se confere.
  //    Item CANCELADO (inativação lógica de proposta paga) não é produzido e
  //    não entra. Se a leitura falhar, recusa: liberar sem conferir é o que
  //    deixou o 22194 entrar com a Triband sem lote.
  const { data: itensAtivos, error: itensErr } = await client
    .from("produtos_proposta")
    .select("id, nome_produto, qtd")
    .eq("id_int", idInt)
    .or("status_item.is.null,status_item.neq.CANCELADO");

  if (itensErr) return { success: false, errorMessage: "Erro ao conferir os itens da proposta." };

  const { data: lotesDaProposta, error: lotesErr } = await client
    .from("pedidos_modelos")
    .select("id_produto_proposta_origem, quantidade")
    .eq("id_int", idInt);

  if (lotesErr) return { success: false, errorMessage: "Erro ao conferir os lotes da proposta." };

  const divergencias = divergenciasDeLotes(
    (itensAtivos || []).map((i) => ({ id: Number(i.id), nome: i.nome_produto, qtd: i.qtd })),
    lotesDaProposta || []
  );

  if (divergencias.length > 0) {
    return {
      success: false,
      code: "LOTES_DIVERGENTES",
      divergencias,
      errorMessage: mensagemDasDivergencias(divergencias)
    };
  }

  // 4b. Frete cotado para o peso de agora (19/12/2026, decisão do Everton,
  //     caso 26717: liberado com frete de 366,7 g e o pedido pesando 19,7 kg).
  //     Peso dos itens ACIMA do cotado, ou frete marcado como desatualizado
  //     (card "Preservado" numa recotação), recusa — sem confirmação para
  //     passar por cima. Vale para "Liberar e enviar", "Liberar sem enviar" e a
  //     liberação automática de prateleira, que passam todos por aqui. RETIRA,
  //     FOB e frete sem custo não entram (regra em frete-desatualizado.ts).
  //     Falha de leitura recusa, como as conferências acima.
  const leituraFrete = await lerSituacaoFretePedido(client, idInt);
  if (!leituraFrete.ok) return { success: false, errorMessage: "Erro ao conferir o frete do pedido." };
  const vereditoFrete = avaliarFreteParaLiberacao(leituraFrete.situacao);
  if (vereditoFrete.bloqueia) {
    return { success: false, code: "FRETE_DESATUALIZADO", errorMessage: vereditoFrete.mensagem };
  }

  // 5. Efetivar liberação
  /**
   * `libera_nf` entra AQUI, no mesmo UPDATE da liberação.
   *
   * A Fila de Faturamento é uma consulta sobre `propostas.libera_nf = true`
   * (`getFaturaveisPropostas`), e até 20/08/2026 essa flag só era ligada por uma
   * ação manual separada, no painel geral da Produção — uma segunda decisão,
   * depois e em outro lugar, para quem já tinha decidido liberar o pedido.
   * Quem revisa e libera para produção já decidiu que o pedido é faturável.
   *
   * No mesmo statement de propósito: é uma escrita atômica na mesma linha, então
   * não existe janela em que o pedido esteja liberado e fora da fila. As guardas
   * acima (avulsa, status, pagamentos, artes) continuam valendo integralmente —
   * nada aqui afrouxa validação, e nenhuma proposta avulsa chega a este ponto.
   *
   * Não mexe em `status_interno` além do que já mudava, não emite nota e não
   * dispara integração fiscal: `libera_nf` apenas HABILITA o faturamento.
   */
  /**
   * `liberado_producao_em` entra AQUI pelo mesmo motivo de `libera_nf`: é o
   * único instante em que a decisão de liberar existe, e escrever na mesma linha
   * do UPDATE não abre janela entre "está liberado" e "sabe-se desde quando".
   *
   * RE-LIBERAÇÃO SOBRESCREVE, de propósito. A coluna responde há quanto tempo o
   * pedido está na produção AGORA, não quando entrou pela primeira vez. O
   * histórico completo das idas e vindas continua em `audit.logs_v2`.
   *
   * O carimbo NÃO é apagado por `retirarPropostaDaProducao` nem por
   * `devolverPropostaParaRevisaoAtendente` — ver o comentário nas duas.
   *
   * A hora vem do RELÓGIO DE QUEM CHAMA, e não do banco — desde a Etapa 7, o
   * do servidor nos dois caminhos (antes o botão manual rodava no navegador).
   * Criar uma RPC só para o carimbo custaria mais do que o campo vale. O desvio
   * é detectável quando importar — `audit.logs_v2.occurred_at` registra o mesmo
   * evento com o relógio do banco, e as 41 linhas do backfill vieram de lá.
   */
  const { error: updateErr } = await client
    .from("propostas")
    .update({
      is_prd_aprovado: true,
      status_interno: "REVISAO PRODUCAO",
      libera_nf: true,
      liberado_producao_em: new Date().toISOString()
    })
    .eq("id_int", idInt);

  if (updateErr) return { success: false, errorMessage: "Erro ao atualizar chave de liberação." };
  return { success: true };
}

/**
 * O botão "Liberar para Produção" chama ISTO, e não a função acima: a
 * liberação é conferida NO SERVIDOR, pela rota `/api/orcamentos/liberar-producao`,
 * que roda `liberarPropostaParaProducao` com a sessão do usuário. Assim a trava
 * de quantidade (e as outras validações) não dependem do código que roda no
 * navegador.
 */
export async function liberarPropostaParaProducaoPeloServidor(idInt: number): Promise<ResultadoLiberacao> {
  const client = getSupabaseClient();
  if (!client) return { success: false, errorMessage: "Cliente Supabase indisponível." };

  const sessionResponse = await client.auth.getSession();
  const token = sessionResponse.data.session?.access_token || "";
  if (!token) return { success: false, errorMessage: "Sessão não encontrada. Faça login novamente." };

  try {
    const response = await fetch("/api/orcamentos/liberar-producao", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ id_int: idInt })
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data?.success) {
      return {
        success: false,
        code: data?.code,
        divergencias: data?.divergencias,
        errorMessage: data?.message || "Não foi possível liberar a proposta para produção."
      };
    }
    return { success: true };
  } catch (err) {
    return { success: false, errorMessage: err instanceof Error ? err.message : "Falha na comunicação com o servidor." };
  }
}

/**
 * PRESERVA `liberado_producao_em` de propósito.
 *
 * Desligar `is_prd_aprovado` já apaga a evidência de que o pedido chegou a
 * entrar na fábrica: retirado fica indistinguível de nunca liberado. O carimbo é
 * o que sobra dessa passagem, então ele NÃO entra neste UPDATE. Quem lê a coluna
 * com `is_prd_aprovado = false` está lendo histórico, não estado atual — as duas
 * se leem juntas, como diz o `comment on column` da migration.
 *
 * Desde 13/10/2026 a rota também devolve o STATUS ao atendente (REVISAO ATENDENTE),
 * como o "Devolver para o atendente"; só vale em REVISAO PRODUCAO sem OS.
 */
export async function retirarPropostaDaProducao(
  idInt: number
): Promise<{ success: boolean; errorMessage?: string; idempotente?: boolean; aviso?: string | null }> {
  // Pela rota do servidor (02/10/2026), que confere a sessão e a permissão
  // "Liberar para Produção". Até então a gravação saía direto do navegador.
  const client = getSupabaseClient();
  if (!client) return { success: false, errorMessage: "Cliente Supabase indisponível." };

  const sessionResponse = await client.auth.getSession();
  const token = sessionResponse.data.session?.access_token || "";
  if (!token) return { success: false, errorMessage: "Sessão não encontrada. Faça login novamente." };

  try {
    const response = await fetch("/api/orcamentos/retirar-producao", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ id_int: idInt })
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data?.success) {
      return { success: false, errorMessage: data?.message || "Erro ao retirar proposta da produção." };
    }
    return {
      success: true,
      idempotente: data.idempotente === true,
      aviso: typeof data.aviso === "string" ? data.aviso : null
    };
  } catch {
    return { success: false, errorMessage: "Erro ao retirar proposta da produção." };
  }
}
/**
 * PRESERVA `liberado_producao_em`, pela mesma razão de
 * `retirarPropostaDaProducao`: a devolução para o atendente tira o pedido da
 * fila, não desfaz o fato de ele ter sido liberado. Se ele voltar,
 * `liberarPropostaParaProducao` sobrescreve o carimbo com a data nova.
 */
export async function devolverPropostaParaRevisaoAtendente(
  idInt: number
): Promise<{ success: boolean; errorMessage?: string; idempotente?: boolean; aviso?: string | null }> {
  // Pela rota do servidor (13/10/2026): confere a sessão e quem pode, recusa pedido
  // com nota fiscal emitida e registra quem devolveu. Até então era um UPDATE direto
  // do navegador. A gravação é a mesma (`PAYLOAD_DEVOLUCAO_AO_ATENDENTE`).
  const client = getSupabaseClient();
  if (!client) return { success: false, errorMessage: "Cliente Supabase indisponível." };

  const sessionResponse = await client.auth.getSession();
  const token = sessionResponse.data.session?.access_token || "";
  if (!token) return { success: false, errorMessage: "Sessão não encontrada. Faça login novamente." };

  try {
    const response = await fetch("/api/orcamentos/devolver-atendente", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ id_int: idInt })
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data?.success) {
      return { success: false, errorMessage: data?.message || "Erro ao devolver proposta para revisão." };
    }
    return {
      success: true,
      idempotente: data.idempotente === true,
      aviso: typeof data.aviso === "string" ? data.aviso : null
    };
  } catch {
    return { success: false, errorMessage: "Erro ao devolver proposta para revisão." };
  }
}
