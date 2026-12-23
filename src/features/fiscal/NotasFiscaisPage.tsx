"use client";

import { CONTORNO_RETRABALHO, SeloRetrabalho } from "@/components/common/SeloRetrabalho";
import { ehNotaDeVenda, ehTipoDevolucao } from "@/lib/fiscal/tipo-nota";
import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { getSupabaseClient } from "@/lib/supabase/client";
import { useUrlFilters } from "@/hooks/useUrlFilters";
import { useDebouncedInput } from "@/hooks/useDebouncedValue";
import { codecs } from "@/lib/url-state";
import { AlertTriangle, Copy, ExternalLink, FilePlus2, FileText, Play, Loader2, X } from "lucide-react";
import { ActionsMenu, type ActionMenuItem } from "@/components/common/ActionsMenu";
import { BotaoDanfe } from "@/components/common/BotaoDanfe";
import { PageHeader } from "@/components/common/PageHeader";
import { NovaNotaAvulsaModal } from "@/features/fiscal/components/NovaNotaAvulsaModal";
import { ResponsiveList, type Column } from "@/components/common/ResponsiveList";
import { StatusBadge } from "@/components/common/StatusBadge";
import { useAppToast } from "@/components/common/AppToast";
import { formatCurrency } from "@/lib/formatters/currency";
import { humanizeStatus } from "@/lib/formatters/status";
import {
  opcoesStatusDaFila,
  statusVigenteDaFila,
  recortarPorStatus
} from "@/features/fiscal/lib/fila-status";
import { useNfeReadOnlyData } from "@/features/nfe/hooks/useNfeReadOnlyData";
import { useNfseReadOnlyData } from "@/features/nfse/hooks/useNfseReadOnlyData";
import type { NfeReadModel } from "@/features/nfe/types";
import type { NfseReadModel } from "@/features/nfse/types";
import { acoesFinanceirasDaNfse, seloFinanceiroDaNfse } from "@/features/nfse/lib/financeiro-nfse";
import {
  getCobrancaFaturadaParaLancar,
  getCondicaoDaNfseParaLancar,
  getTitulosAtivosPorIdInt,
  type CondicaoInicialDoLancamento,
  type TitulosAtivos
} from "@/features/nfse/services/nfse-financeiro.service";
import type { SupabaseBoletoRow } from "@/features/contas-a-receber/types.supabase";
import { useRouter, useSearchParams } from "next/navigation";
import { lerPedidoParaReconferir } from "@/lib/fiscal/correcao-de-cadastro";
import { createOrReuseNfeDraft, getFaturaveisPropostas, updateNfeDraft, previewNfeRascunho, getNfeFinanceiroStatus, getFaturadoEmAbertoPorIdInt, getNfePagamentos, getNfeDisplayStatus, prepararEnvioNfe, getNotaEventosForRefs, excluirRascunhoNfe, STATUS_DESCARTAVEIS_NFE, type FaturadoEmAberto, type SupabaseNotaEventoRow } from "@/features/nfe/services/nfe.service";
import { PrepararBoletosModal, type OrigemNfeLancamento } from "@/features/cobrancas/PrepararBoletosModal";
import { PAGAMENTOS_V2_SELECT } from "@/features/cobrancas/services/pagamentos-v2.service";
import { mapSupabasePagamentoV2RowToCobranca } from "@/features/cobrancas/mappers";
import type { SupabasePagamentoV2Row } from "@/features/cobrancas/types.supabase";
import type { Cobranca } from "@/features/cobrancas/types";
import { RevisarGeracaoBancariaModal } from "@/features/contas-a-receber/components/RevisarGeracaoBancariaModal";
import { useAuth } from "@/features/auth/AuthProvider";
import { hasPermissao } from "@/features/auth/usuarios.service";
import { marcarFaturadoNoSistemaAntigo } from "@/features/fiscal/services/faturado-fora.client";
import { MarcarEntregueModal } from "@/features/orcamentos/components/MarcarEntregueModal";
import { podeVerMarcarComoEntregue } from "@/features/orcamentos/lib/marcar-entregue";
import { marcarPedidoComoEntreguePeloServidor } from "@/features/orcamentos/services/marcar-entregue.service";
import { criarRascunhoRemessa, criarRascunhoRemessaAntecipada } from "@/features/nfe/services/remessa.service";
import { COLUNAS_NOTA_DO_PEDIDO } from "@/lib/fiscal/nota-do-pedido";
import { danfeDaNota } from "@/lib/fiscal/danfes-do-pedido";
import {
  abrirLinkDeDocumentoFiscal,
  linkCompartilhavelDoLinkGravado
} from "@/lib/fiscal/documento-nota";

// Fase 1 MVP
import type { FaturavelOrigem } from "./types";
import { EmissaoNfeModal } from "./components/EmissaoNfeModal";
import { ConferenciaFaturamentoModal } from "./components/ConferenciaFaturamentoModal";
import { MarcarNotaSistemaAntigoModal } from "./components/MarcarNotaSistemaAntigoModal";
import { MENSAGEM_PEDIDO_FATURADO_FORA } from "./lib/faturado-fora";
import { conferirFaturamento, type ResultadoConferencia } from "./services/conferencia-faturamento";
import { partesDaConfirmacaoDeSegundaNota } from "./lib/confirmacao-segunda-nota";
import { ConfirmarAcaoModal } from "@/features/expedicao/components/ConfirmarAcaoModal";
import { DevolucaoVendaModal } from "./components/DevolucaoVendaModal";
import { resolverAmbienteFiscal } from "./services/ambiente-fiscal";
import { GerarNfseModal } from "@/features/nfse/components/GerarNfseModal";
import { useNfseDosPedidos } from "@/features/nfse/hooks/useNfseDosPedidos";
import { usePrevisaoDaProducao } from "@/features/fiscal/hooks/usePrevisaoDaProducao";
import { SeloDaPrevisao } from "@/features/fiscal/components/SeloDaPrevisao";
import { useAvisoDeRemessa } from "@/features/fiscal/hooks/useAvisoDeRemessa";
import { SeloDeRemessa } from "@/features/fiscal/components/AvisoDeRemessa";
import { avisoDeRemessaDaLinha } from "@/features/fiscal/lib/aviso-remessa";
import { useObservacoesDoPedido } from "@/features/fiscal/hooks/useObservacoesDoPedido";
import { SelosDeObservacao } from "@/features/fiscal/components/SelosDeObservacao";
import { dataHoraDeBrasilia, hojeEmBrasilia, linhaDaPrevisao, ordenarPelaPrevisao } from "@/features/fiscal/lib/fila-producao-desde";
import { decidirNfseDoPedido, empresaLiberadaParaNfse, rotuloDoBotaoNfse } from "@/features/nfse/lib/regras-emissao";
import { pedidoOcultoPorNfse, rotuloDosOcultosPorNfse } from "@/features/nfse/lib/fila-nfse";
import {
  FILTRO_AMBIENTE_NFSE,
  FILTRO_AMBIENTE_NFSE_PADRAO,
  FILTRO_STATUS_NFSE,
  STATUS_CONHECIDOS_NFSE,
  STATUS_EM_ANALISE,
  itemCancelarNfse,
  notaPassaNoFiltroDeAmbiente,
  notaPassaNoFiltroDeStatus,
  nfsePassaNaBusca,
  ordenarNfsePorEmissao,
  seloDoAmbiente,
  statusExibidoDaNfse
} from "@/features/nfse/lib/historico-nfse";
import { prazoDoCancelamento } from "@/lib/fiscal/cancelamento-nfe";
import { chaveParaCopiar, MENSAGEM_CHAVE_COPIADA } from "@/lib/fiscal/chave-de-acesso";
import { nomeDoComprovanteDeCancelamento } from "@/lib/fiscal/comprovante-cancelamento";
import { cartasDaNota, nomeDaCartaDeCorrecao, rotulosDaCarta } from "@/lib/fiscal/carta-correcao-arquivo";
import { fetchComSessao } from "@/lib/supabase/sessao";
import { statusFinanceiroDaNfe } from "@/features/fiscal/lib/financeiro-status-nfe";


type ActiveTab = "FILA_FATURAMENTO" | "HISTORICO_FISCAL";

/**
 * Filtros na URL. NF-e (produto) e NFS-e (serviço) têm conjuntos próprios, com
 * prefixo, para não sobrescreverem um ao outro — os dois convivem na mesma URL.
 * Vazio significa "todos" e, por ser o padrão, não entra na URL.
 */
const ABAS = ["FILA_FATURAMENTO", "HISTORICO_FISCAL"] as const;
/**
 * As duas abas do Histórico (04/11/2026), no lugar das seções empilhadas: a NFS-e
 * ficava no fim da lista de NF-e. Abre em NF-e; a escolha vai na URL (`hist`).
 */
const ABAS_HISTORICO = ["nfe", "nfse"] as const;
type AbaHistorico = (typeof ABAS_HISTORICO)[number];
const ROTULO_ABA_HISTORICO: Record<AbaHistorico, string> = { nfe: "NF-e (Produtos)", nfse: "NFS-e (Serviços)" };
const EMPRESAS_EMITENTES = ["", "1", "2", "3"] as const;
/**
 * Os status que o filtro do HISTORICO oferece.
 *
 * So os que existem la: desde o 6e8104d o Historico lista apenas AUTORIZADA e
 * CANCELADA, e as demais moram na secao "Notas em processo", dentro da aba Fila.
 * Oferecer "Pendente" aqui devolvia lista vazia sem explicar por que.
 *
 * URL antiga com um status removido (`?nfe-status=PENDENTE`) nao quebra: o
 * `enumOf` recusa o valor desconhecido e cai no padrao, que e "todos".
 */
const STATUS_NFE = ["", "AUTORIZADA", "CANCELADA"] as const;
// Histórico NFS-e: os status conhecidos e "Em análise", que agrupa o que a tela
// não conhece (lib/historico-nfse).
const STATUS_NFSE = FILTRO_STATUS_NFSE;

/**
 * `E-Faturado` e `E-FATURADO` convivem na base — 173 e 104 registros. A leitura
 * normaliza; os registros ficam como estão.
 */
function ehFaturado(tipoCobranca: string | null | undefined): boolean {
  return String(tipoCobranca ?? "").trim().toUpperCase() === "E-FATURADO";
}

/* ---- Visual da Fila de Faturamento (pedido da Edina, 17/12/2026) ----
   So aparencia: o que cada botao faz e quando aparece nao mudou. */
const BOTAO_FILA =
  "inline-flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-semibold shadow-sm transition disabled:opacity-50";
/** Emitir NF-e (produto): o principal, azul forte. */
const BOTAO_FILA_NFE = `${BOTAO_FILA} bg-blue-700 text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500`;
/** Emitir NFS-e (servico): roxo. */
const BOTAO_FILA_NFSE = `${BOTAO_FILA} bg-violet-600 text-white hover:bg-violet-700 dark:bg-violet-500 dark:hover:bg-violet-400`;
/** NFS-e ja autorizada ou em analise: roxo de contorno (abre a nota existente). */
const BOTAO_FILA_NFSE_CONTORNO = `${BOTAO_FILA} border-2 border-violet-600 bg-transparent text-violet-700 hover:bg-violet-50 dark:border-violet-400 dark:text-violet-200 dark:hover:bg-violet-500/15`;
/** Marcar como entregue: secundario, com contorno. */
const BOTAO_FILA_SECUNDARIO = `${BOTAO_FILA} border border-slate-400 bg-transparent text-slate-700 hover:bg-slate-100 dark:border-slate-500 dark:text-slate-200 dark:hover:bg-white/10`;
/** Remessa e FATURAR PF: pequenos, cinza, com contorno; o nome inteiro fica na dica do mouse. */
const BOTAO_FILA_REMESSA =
  "inline-flex min-h-[32px] items-center whitespace-nowrap rounded-lg border border-slate-300 bg-transparent px-3 py-1 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50 dark:border-slate-600 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-200";

/** "NFS-e" simples vira "Emitir NFS-e (servico)"; nota com numero, em analise ou reenviar ficam como sao. */
function rotuloDaFilaParaNfse(rotulo: string): string {
  return rotulo === "NFS-e" ? "Emitir NFS-e (serviço)" : rotulo;
}

const ETIQUETA_FILA = "inline-block max-w-[9rem] rounded-lg border px-2.5 py-1 text-center text-xs font-bold leading-tight";
const COR_ETIQUETA = {
  ambar: "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200",
  verde: "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-200",
  azul: "border-blue-300 bg-blue-50 text-blue-800 dark:border-blue-500/40 dark:bg-blue-500/15 dark:text-blue-200",
  ceu: "border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-500/40 dark:bg-sky-500/15 dark:text-sky-200",
  roxo: "border-violet-300 bg-violet-50 text-violet-800 dark:border-violet-500/40 dark:bg-violet-500/15 dark:text-violet-200",
  laranja: "border-orange-300 bg-orange-50 text-orange-800 dark:border-orange-500/40 dark:bg-orange-500/15 dark:text-orange-200",
  cinza: "border-slate-300 bg-slate-50 text-slate-700 dark:border-slate-500/40 dark:bg-slate-500/15 dark:text-slate-200"
} as const;
/** Cor por forma de cobranca: PIX verde, cartao azul, faturado ambar, credito roxo. */
const COR_DA_COBRANCA: Record<string, string> = {
  PIX: COR_ETIQUETA.verde,
  CREDIT_CARD: COR_ETIQUETA.azul,
  CARD_PARCELADO: COR_ETIQUETA.azul,
  "E-CREDITO": COR_ETIQUETA.roxo,
  BOLETO: COR_ETIQUETA.cinza
};
/** Cor por status do pedido: producao azul, revisao laranja, expedicao roxo, transito ceu, entregue verde. */
function corDoStatusDoPedido(status: string): string {
  const s = status.toUpperCase().replace(/_/g, " ");
  if (s.startsWith("REVISAO")) return COR_ETIQUETA.laranja;
  if (s === "ENTREGUE") return COR_ETIQUETA.verde;
  if (s === "EM TRANSITO") return COR_ETIQUETA.ceu;
  if (s === "EXPEDICAO" || s === "A RETIRAR") return COR_ETIQUETA.roxo;
  if (s === "EM PRODUCAO" || s === "APROVADO" || s === "NOVO" || s === "AGUARDANDO") return COR_ETIQUETA.azul;
  return COR_ETIQUETA.cinza;
}

/** Rótulo legível da forma de cobrança, com cor por tipo (17/12/2026). */
function EtiquetaCobranca({ tipo }: { tipo?: string | null }) {
  const texto = String(tipo ?? "").trim();
  if (!texto) {
    return <span className="text-xs text-slate-400">Sem cobrança</span>;
  }

  const NOMES: Record<string, string> = {
    "E-FATURADO": "Faturado",
    PIX: "PIX",
    BOLETO: "Boleto",
    CARD_PARCELADO: "Cartão parcelado",
    CREDIT_CARD: "Cartão",
    "E-CREDITO": "Crédito"
  };
  const chave = texto.toUpperCase();
  const rotulo = NOMES[chave] || texto;

  const estilo = ehFaturado(texto) ? COR_ETIQUETA.ambar : (COR_DA_COBRANCA[chave] ?? COR_ETIQUETA.cinza);

  return (
    <span className={`${ETIQUETA_FILA} ${estilo}`}>
      {rotulo}
    </span>
  );
}

/**
 * Devolver a nota para rascunho apaga tambem os campos da rejeicao anterior.
 *
 * Sem isso a nota volta para PENDENTE carregando status_focus, status_sefaz e
 * mensagem_sefaz da tentativa que falhou, e passa a parecer rascunho comum na
 * lista - foi o que aconteceu com a NFE-17536-001, que guarda uma rejeicao 539
 * invisivel. O historico da tentativa continua em payload_retorno e nos eventos
 * da nota; o que se limpa e so o estado atual.
 */
const VOLTA_PARA_RASCUNHO = {
  status: "PENDENTE",
  status_focus: null,
  status_sefaz: null,
  codigo_status_sefaz: null,
  mensagem_sefaz: null,
  erro_codigo: null,
  erro_mensagem: null
} as const;

/**
 * Título com o sócio pagador quando houver; abaixo, o cliente dono da proposta.
 *
 * Sócio de verdade é `propostas.id_faturado` apontando para OUTRO cadastro que
 * não o `id_cliente` — `id_faturado` preenchido e igual ao cliente é o próprio,
 * e aí só o cliente aparece.
 */
function ClienteComSocio({
  socio,
  clienteNome,
  idCliente,
  aoAbrirCadastro,
  grande
}: {
  socio?: string | null;
  clienteNome: string;
  idCliente?: number | null;
  /**
   * Abre a edição do cadastro. Opcional: onde não for passado — a fila de
   * NFS-e, por exemplo — o nome continua sendo texto, como sempre foi.
   */
  aoAbrirCadastro?: (idCliente: number) => void;
  /** Letra maior (Fila de Faturamento, 17/12/2026). */
  grande?: boolean;
}) {
  const temSocio = Boolean(String(socio ?? "").trim());
  const podeAbrir = Boolean(idCliente) && Boolean(aoAbrirCadastro);
  const texto = `${idCliente ? `${idCliente} - ` : ""}${clienteNome}`;
  return (
    <div className="flex flex-col">
      {podeAbrir ? (
        <button
          type="button"
          onClick={() => aoAbrirCadastro!(Number(idCliente))}
          className={`w-fit text-left ${grande ? "text-base font-semibold" : "font-medium"} text-[#0b2f4a] underline decoration-[#0b2f4a]/30 underline-offset-2 transition hover:decoration-[#0b2f4a]`}
          title="Abrir o cadastro do cliente"
        >
          {texto}
        </button>
      ) : (
        <span className={`${grande ? "text-base font-semibold" : "font-medium"} text-slate-950`}>{texto}</span>
      )}
      {temSocio && (
        <span className="text-xs font-medium text-indigo-700">Sócio pagador: {socio}</span>
      )}
    </div>
  );
}

/** Vendedor do pedido, dobrado sob o numero do pedido. Some quando nao ha. */
function VendedorDoPedido({ valor }: { valor?: string | null }) {
  const texto = String(valor ?? "").trim();
  if (!texto) return null;
  return <span className="text-xs text-slate-500">Vendedor: {texto}</span>;
}

/** Status do pedido, só informativo: não barra nem filtra emissão. */
function StatusDoPedido({ valor }: { valor?: string | null }) {
  const texto = String(valor ?? "").trim();
  if (!texto) return <span className="text-slate-400">-</span>;
  return (
    <span className={`${ETIQUETA_FILA} ${corDoStatusDoPedido(texto)}`}>
      {humanizeStatus(texto)}
    </span>
  );
}

export function NotasFiscaisPage() {
  const router = useRouter();

  /** Modal da NF-e avulsa — a nota que nao nasce de pedido. */
  const [novaAvulsaAberta, setNovaAvulsaAberta] = useState(false);
  const { showToast } = useAppToast();
  const { user } = useAuth();
  const canEmitNfe = user?.isSuperAdmin || user?.isAdmin || hasPermissao(user, "fiscal.emit_nfe");
  const canEmitNfse = user?.isSuperAdmin || user?.isAdmin || hasPermissao(user, "fiscal.emit_nfse");
  const canCancelNf = user?.isSuperAdmin || user?.isAdmin || hasPermissao(user, "fiscal.cancel_nf");
  // Mesma chave que a rota POST /api/fiscal/carta-correcao confere no servidor.
  const canCartaCorrecao = user?.isSuperAdmin || user?.isAdmin || hasPermissao(user, "fiscal.carta_correcao");
  // Mesma chave que a rota POST /api/fiscal/faturado-fora confere no servidor.
  const canMarcarFaturadoFora = user?.isSuperAdmin || user?.isAdmin || hasPermissao(user, "propostas.release_nf");
  // Aba e filtros na URL: sobrevivem ao F5, ao histórico do navegador e a um
  // link copiado. Modais e fluxos fiscais continuam em estado local.
  const filtrosSchema = useMemo(
    () => ({
      aba: { codec: codecs.enumOf(ABAS), default: "FILA_FATURAMENTO" as const },
      hist: { codec: codecs.enumOf(ABAS_HISTORICO), default: "nfe" as AbaHistorico },
      "nfe-q": { codec: codecs.texto(), default: "" },
      "nfe-emp": { codec: codecs.enumOf(EMPRESAS_EMITENTES), default: "" as const },
      "nfe-status": { codec: codecs.enumOf(STATUS_NFE), default: "" as const },
      // Fila: recorta para as cobranças do tipo faturado, que são as do Financeiro.
      "fila-so-faturados": { codec: codecs.booleano(), default: false },
      // Fila: traz de volta os pedidos cuja NFS-e já foi autorizada (saem por padrão).
      "fila-nfse-emitida": { codec: codecs.booleano(), default: false },
      // Fila: recorta por status do pedido. `texto` e não `enumOf` de propósito —
      // `propostas.status_interno` é texto livre, e a lista de opções nasce do
      // que está na fila, não de um enum que envelheceria em silêncio.
      "fila-status": { codec: codecs.texto(), default: "" },
      "nfse-q": { codec: codecs.texto(), default: "" },
      "nfse-emp": { codec: codecs.enumOf(EMPRESAS_EMITENTES), default: "" as const },
      "nfse-status": { codec: codecs.enumOf(STATUS_NFSE), default: "" as const },
      // A aba NFS-e abre em Produção; "todos" e "homologacao" continuam à escolha.
      "nfse-amb": { codec: codecs.enumOf(FILTRO_AMBIENTE_NFSE), default: FILTRO_AMBIENTE_NFSE_PADRAO }
    }),
    []
  );
  const { filters, setFilter, setFilters } = useUrlFilters(filtrosSchema);

  const activeTab: ActiveTab = filters.aba;
  const [isFaturando, setIsFaturando] = useState(false);
  const [focusConfirmNote, setFocusConfirmNote] = useState<NfeReadModel | null>(null);
  /**
   * A confirmação de segunda nota que está aberta agora, ou `null`.
   *
   * Guarda o texto JÁ montado, e não as notas: entre abrir e confirmar não há
   * nova leitura, então o operador decide sobre exatamente o que leu.
   * Cancelar é `null` e mais nada — nenhuma nota é criada.
   */
  const [segundaNotaPendente, setSegundaNotaPendente] = useState<{
    idInt: number;
    tipo: "VENDA" | "REMESSA";
    titulo: string;
    corpo: string;
  } | null>(null);
  // O passo em que o modal de emissao abre: IDLE pede confirmacao, QUERYING
  // ja entra consultando. Todo o resto do acompanhamento mora no componente.
  const [passoDoModal, setPassoDoModal] = useState<"IDLE" | "QUERYING">("IDLE");

  // Conferência do Faturar: quando trava, a nota não abre e este painel diz por quê.
  const [conferenciaPendente, setConferenciaPendente] = useState<{
    idInt: number;
    pedido: string;
    resultado: ResultadoConferencia;
  } | null>(null);
  const [reconferindo, setReconferindo] = useState(false);

  // Volta da edição do cadastro ("Abrir para corrigir" do painel acima), com
  // ?reconferir=<id_int>: reconfere o pedido sem o operador recomeçar. Faz o
  // mesmo que o botão Reconferir — não cria rascunho.
  const searchParams = useSearchParams();
  const pedidoParaReconferir = lerPedidoParaReconferir(searchParams);
  const reconferidoDaUrl = useRef<number | null>(null);
  useEffect(() => {
    if (!pedidoParaReconferir || reconferidoDaUrl.current === pedidoParaReconferir) return;
    reconferidoDaUrl.current = pedidoParaReconferir;
    const restantes = new URLSearchParams(searchParams.toString());
    restantes.delete("reconferir");
    const query = restantes.toString();
    router.replace(query ? `?${query}` : window.location.pathname, { scroll: false });
    (async () => {
      showToast({ type: "info", title: `Reconferindo o pedido #${pedidoParaReconferir}...` });
      const resultado = await conferirFaturamento(pedidoParaReconferir);
      if (resultado.ok) {
        showToast({
          type: "success",
          title: `Pendências do pedido #${pedidoParaReconferir} resolvidas. Pode faturar.`
        });
        return;
      }
      setConferenciaPendente({
        idInt: pedidoParaReconferir,
        pedido: `#${pedidoParaReconferir}`,
        resultado
      });
    })().catch((erro) => {
      console.error("[NotasFiscaisPage] Reconferencia da volta do cadastro falhou:", erro);
      showToast({ type: "error", title: `Não foi possível reconferir o pedido #${pedidoParaReconferir}.` });
    });
  }, [pedidoParaReconferir, searchParams, router, showToast]);

  // State para fila faturável
  const [faturaveisList, setFaturaveisList] = useState<FaturavelOrigem[]>([]);
  /** Pedido com a janela "Gerar NFS-e" aberta, e o contador que manda reler o estado dos botões. */
  const [nfsePedidoAberto, setNfsePedidoAberto] = useState<number | null>(null);
  const [nfseVersao, setNfseVersao] = useState(0);
  const [isFilaLoading, setIsFilaLoading] = useState(true);
  const [gerandoRemessaId, setGerandoRemessaId] = useState<number | null>(null);
  /** A venda cuja devolução está sendo escolhida (modal aberto). */
  const [devolucaoDaVenda, setDevolucaoDaVenda] = useState<string | null>(null);
  /** O rascunho que o operador pediu para descartar, esperando confirmação. */
  const [descartePendente, setDescartePendente] = useState<{ ref: string; status: string } | null>(null);
  const [descartandoRef, setDescartandoRef] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    async function loadFila() {
      setIsFilaLoading(true);
      try {
        const realPropostas = await getFaturaveisPropostas();
        if (isMounted) {
          setFaturaveisList(realPropostas);
        }
      } catch (err) {
        console.error("[NotasFiscaisPage] Error loading faturaveis:", err);
      } finally {
        if (isMounted) {
          setIsFilaLoading(false);
        }
      }
    }
    void loadFila();
    return () => {
      isMounted = false;
    };
  }, []);

  // Filtros vindos da URL. As buscas respondem a cada tecla e só gravam na URL
  // depois da pausa; os selects gravam na hora.
  const nfeStatus = filters["nfe-status"];
  const nfeEmpresa = filters["nfe-emp"];
  const nfseStatus = filters["nfse-status"];
  const nfseAmbiente = filters["nfse-amb"];
  const historicoAba = filters.hist;
  const nfseEmpresa = filters["nfse-emp"];
  const soFaturados = filters["fila-so-faturados"];
  const mostrarComNfseEmitida = filters["fila-nfse-emitida"];
  const filaStatus = filters["fila-status"];

  const [nfeSearch, setNfeSearch] = useDebouncedInput(filters["nfe-q"], (valor) =>
    setFilter("nfe-q", valor)
  );
  const [nfseSearch, setNfseSearch] = useDebouncedInput(filters["nfse-q"], (valor) =>
    setFilter("nfse-q", valor)
  );

  /**
   * Trocar de aba limpa os filtros de NF-e, como já era antes da migração — os
   * de NFS-e continuam intocados de propósito. Tudo numa escrita só.
   */
  // Hooks de leitura original do banco
  const nfeData = useNfeReadOnlyData();
  const nfseData = useNfseReadOnlyData();

  /**
   * HISTORICO SEMPRE ATUAL (14/10/2026). As duas listas eram lidas uma vez, na
   * abertura da pagina: a NFS-e emitida pela Fila (NFS-23733-001) so aparecia
   * no Historico com F5. Agora o Historico se rele, sem piscar a lista, ao
   * entrar na aba, ao voltar para a janela do navegador e quando a janela da
   * NFS-e conclui ou fecha (logo abaixo, no GerarNfseModal).
   */
  const nfeRefresh = nfeData.refresh;
  const nfseRefresh = nfseData.refresh;
  const atualizarHistorico = useCallback(() => {
    void nfeRefresh({ silencioso: true });
    void nfseRefresh({ silencioso: true });
  }, [nfeRefresh, nfseRefresh]);

  const trocarAba = (aba: ActiveTab) => {
    setNfeSearch("");
    setFilters({ aba, "nfe-q": "", "nfe-emp": "", "nfe-status": "" });
    if (aba === "HISTORICO_FISCAL" && activeTab !== "HISTORICO_FISCAL") atualizarHistorico();
  };

  // A nota pode ter sido emitida em outra aba do navegador (rascunho da NF-e).
  useEffect(() => {
    if (activeTab !== "HISTORICO_FISCAL") return;
    const aoVoltar = () => {
      if (document.visibilityState === "visible") atualizarHistorico();
    };
    document.addEventListener("visibilitychange", aoVoltar);
    return () => document.removeEventListener("visibilitychange", aoVoltar);
  }, [activeTab, atualizarHistorico]);

  // Históricos adicionados localmente via simulação (Fase 1 MVP)
  // Sem lista simulada: o que a tela mostra vem do banco, e so.
  const nfeListCombined = nfeData.nfeList;

  // O ícone de DANFE de cada linha baixa o documento DA PRÓPRIA NOTA
  // (`danfeDaNota`, 16/11/2026). Antes ele recebia as DANFEs autorizadas do
  // pedido inteiro: na linha de uma nota cancelada a própria nota ficava de
  // fora e o ícone baixava a nota que a substituiu (NFE-25028-001 baixava a 002).
  const nfseListCombined = nfseData.nfseList;

  const [nfePaymentsCountMap, setNfePaymentsCountMap] = useState<Record<string, number>>({});
  const [boletosMap, setBoletosMap] = useState<Record<string, SupabaseBoletoRow[]>>({});

  /**
   * Faturado em aberto por proposta (`id_int`).
   *
   * Decide se a nota pode oferecer "Lançar no Contas a Receber": só venda
   * faturada vira título. PIX, cartão, crédito e boleto à vista se resolvem no
   * próprio checkout e não entram em contas a receber.
   *
   * Serve só para MOSTRAR a ação — os números que valem no lançamento são
   * reconsultados no clique, nunca lidos deste mapa.
   */
  const [faturadoEmAbertoMap, setFaturadoEmAbertoMap] = useState<Record<number, FaturadoEmAberto>>({});

  // Refs cuja leitura do financeiro falhou (25/11/2026): o selo mostra "Não foi
  // possível carregar", nunca "Sem vencimentos fiscais".
  const [financeiroFalhouMap, setFinanceiroFalhouMap] = useState<Record<string, boolean>>({});

  /**
   * Aplica uma leitura do financeiro às refs lidas. Leitura boa substitui a
   * contagem e os títulos dessas refs (ref sem linha volta a zero, não fica com
   * o valor velho); leitura que falhou só marca as refs.
   */
  const aplicarFinanceiro = (
    refs: string[],
    leitura: Awaited<ReturnType<typeof getNfeFinanceiroStatus>>
  ) => {
    setFinanceiroFalhouMap(prev => ({ ...prev, ...Object.fromEntries(refs.map(r => [r, leitura.falhou])) }));
    if (leitura.falhou) return;
    setNfePaymentsCountMap(prev => ({ ...prev, ...Object.fromEntries(refs.map(r => [r, leitura.paymentsCountMap[r] ?? 0])) }));
    setBoletosMap(prev => ({ ...prev, ...Object.fromEntries(refs.map(r => [r, leitura.boletosMap[r] ?? []])) }));
  };

  const refreshFinanceiroStatusForRef = async (ref: string) => {
    try {
      aplicarFinanceiro([ref], await getNfeFinanceiroStatus([ref]));
    } catch (err) {
      console.error("[NotasFiscaisPage] refreshFinanceiroStatusForRef failed:", err);
      setFinanceiroFalhouMap(prev => ({ ...prev, [ref]: true }));
    }
  };

  useEffect(() => {
    let active = true;
    const refs = nfeListCombined.map(n => n.ref).filter(Boolean);
    if (refs.length > 0) {
      void (async () => {
        try {
          const leitura = await getNfeFinanceiroStatus(refs);
          if (active) aplicarFinanceiro(refs, leitura);
        } catch (err) {
          console.error("[NotasFiscaisPage] loadFinanceiroStatus failed:", err);
          if (active) setFinanceiroFalhouMap(prev => ({ ...prev, ...Object.fromEntries(refs.map(r => [r, true])) }));
        }
      })();
    }
    return () => {
      active = false;
    };
  }, [nfeListCombined]);

  useEffect(() => {
    let active = true;
    // Os pedidos das NFS-e entram no mesmo mapa (14/10/2026): o menu do
    // Historico NFS-e decide o "Lancar no Contas a Receber" pela mesma regra.
    // A chave e o id_int: o valor de um pedido e o mesmo nas duas listas.
    const idInts = [...nfeListCombined, ...nfseListCombined]
      .map((n) => Number(n.id_int))
      .filter((n) => Number.isFinite(n) && n > 0);
    if (idInts.length === 0) return;

    void (async () => {
      try {
        const mapa = await getFaturadoEmAbertoPorIdInt(idInts);
        if (active) setFaturadoEmAbertoMap((prev) => ({ ...prev, ...mapa }));
      } catch (err) {
        console.error("[NotasFiscaisPage] loadFaturadoEmAberto failed:", err);
      }
    })();

    return () => {
      active = false;
    };
  }, [nfeListCombined, nfseListCombined]);

  /**
   * Titulos ATIVOS de contas a receber por pedido das NFS-e (14/10/2026).
   * Por pedido, e nao pela ref da nota: parcelado usa a referencia `P...`.
   */
  const [titulosNfseMap, setTitulosNfseMap] = useState<Record<number, TitulosAtivos>>({});
  const recarregarTitulosNfse = useCallback(async (idInts: number[]) => {
    try {
      const mapa = await getTitulosAtivosPorIdInt(idInts);
      setTitulosNfseMap((prev) => {
        const proximo = { ...prev };
        idInts.forEach((id) => {
          proximo[id] = mapa[id] ?? { qtd: 0, soma: 0, boletos: [] };
        });
        return proximo;
      });
    } catch (err) {
      console.error("[NotasFiscaisPage] loadTitulosNfse failed:", err);
    }
  }, []);
  useEffect(() => {
    let active = true;
    const idInts = nfseListCombined.map((n) => Number(n.id_int)).filter((n) => Number.isFinite(n) && n > 0);
    if (idInts.length === 0) return;
    void (async () => {
      try {
        const mapa = await getTitulosAtivosPorIdInt(idInts);
        if (!active) return;
        setTitulosNfseMap((prev) => {
          const proximo = { ...prev };
          idInts.forEach((id) => {
            proximo[id] = mapa[id] ?? { qtd: 0, soma: 0, boletos: [] };
          });
          return proximo;
        });
      } catch (err) {
        console.error("[NotasFiscaisPage] loadTitulosNfse failed:", err);
      }
    })();
    return () => {
      active = false;
    };
  }, [nfseListCombined]);

  const [cceEventsMap, setCceEventsMap] = useState<Record<string, SupabaseNotaEventoRow[]>>({});

  const refreshCceEventsForRefs = useCallback(async (refs: string[]) => {
    try {
      const events = await getNotaEventosForRefs("NFE", refs);
      setCceEventsMap(prev => {
        const next = { ...prev };
        refs.forEach(r => {
          delete next[r];
        });
        events.forEach(e => {
          if (e.ref) {
            if (!next[e.ref]) {
              next[e.ref] = [];
            }
            next[e.ref].push(e);
          }
        });
        return next;
      });
    } catch (err) {
      console.error("[NotasFiscaisPage] refreshCceEventsForRefs failed:", err);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const refs = nfeListCombined.map(n => n.ref).filter(Boolean);
    if (refs.length > 0) {
      void (async () => {
        try {
          const events = await getNotaEventosForRefs("NFE", refs);
          if (active) {
            const map: Record<string, SupabaseNotaEventoRow[]> = {};
            events.forEach(e => {
              if (e.ref) {
                if (!map[e.ref]) {
                  map[e.ref] = [];
                }
                map[e.ref].push(e);
              }
            });
            setCceEventsMap(map);
          }
        } catch (err) {
          console.error("[NotasFiscaisPage] loadCceEvents failed:", err);
        }
      })();
    }
    return () => {
      active = false;
    };
  }, [nfeListCombined]);

  /**
   * Lançamento em contas a receber a partir da NF — sempre pelo
   * PrepararBoletosModal, o único ponto de lançamento do sistema.
   *
   * O modal quer uma `Cobranca`. Vindo da NF, ela é montada sobre a PRIMEIRA
   * cobrança faturada em aberto do `id_int` (para trazer cliente, documento e
   * empresa reais, via o mesmo mapper do resto do módulo) com o `valor`
   * substituído pela SOMA de todas — porque a conferência é por totais da
   * proposta, e a venda pode ter sido dividida em vários pagamentos.
   */
  const [lancamentoNfe, setLancamentoNfe] = useState<{ cobranca: Cobranca; origem: OrigemNfeLancamento } | null>(null);
  const [isPreparandoLancamento, setIsPreparandoLancamento] = useState(false);

  const handleOpenLaunchBoletoModal = async (item: NfeReadModel) => {
    if (isPreparandoLancamento) return;
    setIsPreparandoLancamento(true);
    try {
      const client = getSupabaseClient();
      if (!client) throw new Error("Sistema indisponível no momento.");

      // Parcelas fiscais: `getNfePagamentos` já filtra ativo = true e ordena por
      // numero_parcela.
      const parcelasFiscais = await getNfePagamentos(item.id);
      if (!parcelasFiscais || parcelasFiscais.length === 0) {
        showToast({
          type: "error",
          title: "Nota sem parcela fiscal ativa",
          description: "Esta NF-e não tem vencimento fiscal gravado. Não há o que lançar no contas a receber."
        });
        return;
      }

      // Cobranças faturadas do id_int — RECONSULTADAS AQUI, no clique. Nunca do
      // mapa em memória: era exatamente isso que deixava o lançamento passar da
      // tela e estourar no índice do Postgres.
      const { data: linhasV2, error: erroV2 } = await client
        .from("pagamentos_v2")
        .select(PAGAMENTOS_V2_SELECT)
        .eq("id_int", item.id_int)
        .returns<SupabasePagamentoV2Row[]>();

      if (erroV2) throw new Error(erroV2.message || "Falha ao consultar o financeiro da proposta.");

      const TIPOS_FATURADOS = new Set(["E-FATURADO", "FATURADO", "E-RETRABALHO", "E-PERMUTA", "E-AMOSTRA"]);
      const MORTAS = new Set(["PAID", "CANCELADO", "CANCELADA", "EXTORNADO", "RECUSADO"]);
      const faturadasEmAberto = (linhasV2 || []).filter((linha) => {
        const tipo = String(linha.tipo_cobranca ?? "").trim().toUpperCase().replace(/_/g, "-");
        const status = String(linha.status ?? "").trim().toUpperCase();
        return TIPOS_FATURADOS.has(tipo) && !MORTAS.has(status) && !linha.paid_at;
      });

      if (faturadasEmAberto.length === 0) {
        showToast({
          type: "warning",
          title: "Sem faturado em aberto",
          description: "Esta proposta não tem cobrança faturada em aberto. Só venda faturada entra em contas a receber."
        });
        setFaturadoEmAbertoMap((prev) => ({ ...prev, [Number(item.id_int)]: { qtd: 0, soma: 0 } }));
        return;
      }

      const base = mapSupabasePagamentoV2RowToCobranca(faturadasEmAberto[0]);
      if (!base) throw new Error("Não foi possível interpretar a cobrança faturada da proposta.");

      const somaFaturado =
        Math.round(faturadasEmAberto.reduce((acc, linha) => acc + (Number(linha.valor) || 0), 0) * 100) / 100;

      setLancamentoNfe({
        cobranca: { ...base, valor: somaFaturado },
        origem: {
          ref: item.ref,
          numeroNf: item.numero_nf ? String(item.numero_nf) : null,
          parcelas: parcelasFiscais.map((pg) => ({
            numero_parcela: pg.numero_parcela,
            total_parcelas: pg.total_parcelas,
            data_vencimento: pg.data_vencimento,
            valor: Number(pg.valor) || 0
          })),
          totalFaturadoEmAberto: somaFaturado
        }
      });
    } catch (err) {
      console.error("[NotasFiscaisPage] failed to prepare launch from NF-e:", err);
      showToast({
        type: "error",
        title: "Erro ao preparar o lançamento",
        description: err instanceof Error ? err.message : String(err)
      });
    } finally {
      setIsPreparandoLancamento(false);
    }
  };

  const [selectedNfeForReview, setSelectedNfeForReview] = useState<NfeReadModel | null>(null);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);

  const handleOpenReviewModal = (item: NfeReadModel) => {
    setSelectedNfeForReview(item);
    setReviewModalOpen(true);
  };

  /**
   * NFS-E FATURADA -> CONTAS A RECEBER (14/10/2026, nota 138 do 23733). Entra
   * pela PORTA DA COBRANCA: a janela "Preparar boletos" recebe so a cobranca
   * faturada em aberto e acha a NFS-e do pedido sozinha (sem NF-e autorizada).
   * Nao ha parcelas fiscais de NFS-e: as parcelas saem da condicao da cobranca.
   */
  const [lancamentoNfse, setLancamentoNfse] = useState<{
    cobranca: Cobranca;
    idInt: number;
    ref: string;
    /** A condição escrita na nota (04/11/2026): a janela abre preenchida. Nula = abre vazia, como antes. */
    condicao: CondicaoInicialDoLancamento | null;
  } | null>(null);
  const [revisaoNfse, setRevisaoNfse] = useState<NfseReadModel | null>(null);

  const handleLancarNfse = async (item: NfseReadModel) => {
    if (isPreparandoLancamento) return;
    setIsPreparandoLancamento(true);
    try {
      const idInt = Number(item.id_int);
      const cobranca = await getCobrancaFaturadaParaLancar(idInt);
      if (!cobranca) {
        showToast({
          type: "warning",
          title: "Sem faturado em aberto",
          description: "Esta proposta não tem cobrança faturada em aberto. Só venda faturada entra em contas a receber."
        });
        setFaturadoEmAbertoMap((prev) => ({ ...prev, [idInt]: { qtd: 0, soma: 0 } }));
        return;
      }
      const condicao = await getCondicaoDaNfseParaLancar(idInt);
      setLancamentoNfse({ cobranca, idInt, ref: item.ref, condicao });
    } catch (err) {
      console.error("[NotasFiscaisPage] failed to prepare launch from NFS-e:", err);
      showToast({
        type: "error",
        title: "Erro ao preparar o lançamento",
        description: err instanceof Error ? err.message : String(err)
      });
    } finally {
      setIsPreparandoLancamento(false);
    }
  };

  const atualizarFinanceiroDoPedidoNfse = (idInt: number) => {
    void recarregarTitulosNfse([idInt]);
    void getFaturadoEmAbertoPorIdInt([idInt])
      .then((mapa) => setFaturadoEmAbertoMap((prev) => ({ ...prev, [idInt]: mapa[idInt] ?? { qtd: 0, soma: 0 } })))
      .catch((err: unknown) => console.error("[NotasFiscaisPage] refresh faturado NFS-e failed:", err));
  };

  // States para Carta de Correção (CCe)
  const [cceModalOpen, setCceModalOpen] = useState(false);
  const [cceText, setCceText] = useState("");
  const [cceLoading, setCceLoading] = useState(false);
  const [cceNote, setCceNote] = useState<NfeReadModel | null>(null);

  // States para Cancelamento
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelJustificativa, setCancelJustificativa] = useState("");
  const [cancelLoading, setCancelLoading] = useState(false);
  const [cancelNoteNfe, setCancelNoteNfe] = useState<NfeReadModel | null>(null);
  const [cancelNoteNfse, setCancelNoteNfse] = useState<NfseReadModel | null>(null);
  // Nota fora do prazo de cancelamento (ou sem data de autorização): a janela só
  // explica e orienta a contabilidade. Nada é enviado à Focus.
  const [cancelForaDoPrazo, setCancelForaDoPrazo] = useState<{ ref: string; mensagem: string } | null>(null);

  const handleOpenCceModal = (note: NfeReadModel) => {
    if (!note.id_empresa) {
      showToast({ type: "error", title: "Empresa não identificada", description: "Não é possível emitir Carta de Correção sem identificar a empresa emitente." });
      return;
    }
    setCceNote(note);
    setCceText("");
    setCceModalOpen(true);
  };

  const handleOpenCancelNfeModal = (note: NfeReadModel) => {
    if (!note.id_empresa) {
      showToast({ type: "error", title: "Empresa não identificada", description: "Não é possível cancelar NF-e sem identificar a empresa emitente." });
      return;
    }
    setCancelNoteNfe(note);
    setCancelNoteNfse(null);
    setCancelJustificativa("");
    setCancelModalOpen(true);
  };

  // O "Cancelar NFS-e" do menu está desligado (lib/historico-nfse): o cancelamento
  // de NFS-e ainda não funciona pelo Vibe. Quando voltar, o item reabre a janela de
  // cancelamento com `setCancelNoteNfse(nota)`, como o da NF-e faz logo acima.

  const handleSendCce = async () => {
    if (!cceNote) return;
    if (!cceNote.id_empresa) {
      showToast({ type: "error", title: "Erro de validação", description: "A empresa emitente não foi identificada." });
      return;
    }
    if (cceText.trim().length < 15) {
      showToast({ type: "error", title: "Erro de validação", description: "A correção deve conter pelo menos 15 caracteres." });
      return;
    }
    setCceLoading(true);
    try {
      // A carta passa pelo servidor: é lá que a sessão e a permissão
      // fiscal.carta_correcao são conferidas, que a empresa é relida do banco e
      // que o evento é gravado com a autoria. A tela não alcança mais o webhook.
      const sessionResult = await getSupabaseClient()?.auth.getSession();
      const accessToken = sessionResult?.data?.session?.access_token ?? "";
      if (!accessToken) {
        throw new Error("Sessão expirada. Faça login novamente.");
      }

      const response = await fetch("/api/fiscal/carta-correcao", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`
        },
        body: JSON.stringify({
          ref: cceNote.ref,
          correcao: cceText.trim()
        })
      });

      let envelope: { success?: boolean; message?: string } | null = null;
      try {
        envelope = await response.json();
      } catch {
        throw new Error("A resposta da API de Carta de Correção não é um JSON válido.");
      }

      if (!response.ok || !envelope?.success) {
        throw new Error(envelope?.message || `Erro HTTP ${response.status}`);
      }

      void refreshCceEventsForRefs([cceNote.ref]);

      showToast({
        type: "success",
        title: "Sucesso!",
        description: "A solicitação foi enviada. Atualize a nota para conferir o status final."
      });
      setCceModalOpen(false);
      void nfeData.refresh();
    } catch (err) {
      console.error("[NotasFiscaisPage] Error emitting CCe:", err);
      showToast({
        type: "error",
        title: "Falha ao emitir Carta de Correção",
        description: err instanceof Error ? err.message : "Erro desconhecido."
      });
    } finally {
      setCceLoading(false);
    }
  };

  const handleSendCancel = async () => {
    const note = cancelNoteNfe || cancelNoteNfse;
    if (!note) return;
    if (!note.id_empresa) {
      showToast({ type: "error", title: "Erro de validação", description: "A empresa emitente não foi identificada." });
      return;
    }
    if (cancelJustificativa.trim().length < 15) {
      showToast({ type: "error", title: "Erro de validação", description: "A justificativa deve conter pelo menos 15 caracteres." });
      return;
    }
    setCancelLoading(true);
    try {
      const isNfse = !!cancelNoteNfse;

      // O cancelamento passa pelo servidor: é lá que a sessão, a permissão
      // fiscal.cancel_nf e a trava contra chamada concorrente são conferidas, e
      // é lá que a autoria é gravada. A tela não alcança mais o webhook do n8n —
      // e não escolhe mais entre NF-e e NFS-e: quem decide é o servidor, pela
      // tabela em que a referência existe.
      const sessionResult = await getSupabaseClient()?.auth.getSession();
      const accessToken = sessionResult?.data?.session?.access_token ?? "";
      if (!accessToken) {
        throw new Error("Sessão expirada. Faça login novamente.");
      }

      const response = await fetch("/api/fiscal/cancelar-nfe", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`
        },
        body: JSON.stringify({
          ref: note.ref,
          justificativa: cancelJustificativa.trim()
        })
      });

      let envelope;
      try {
        envelope = await response.json();
      } catch {
        throw new Error("A resposta da API de cancelamento não é um JSON válido.");
      }

      // Quem decide se cancelou é a rota (lib/fiscal/cancelamento-nfe): só
      // "cancelado" + cStat 135/155 + XML do evento. É ela que grava a nota e o
      // evento; a tela só mostra o que voltou. Recusa da SEFAZ vem como 422 com
      // o motivo, e a nota continua AUTORIZADA.
      if (!response.ok || !envelope?.success) {
        const errorMsg =
          envelope?.message || envelope?.erro?.mensagem || envelope?.error || `Erro HTTP ${response.status}`;
        throw new Error(errorMsg);
      }

      if (!isNfse && envelope.notaAtualizada) {
        nfeData.setState(prev => ({
          ...prev,
          nfeList: prev.nfeList.map(n => n.id === note.id ? { ...n, status: "CANCELADA" } : n)
        }));
      }
      void refreshCceEventsForRefs([note.ref]);

      showToast({
        type: envelope.notaAtualizada === false ? "warning" : "success",
        title: envelope.notaAtualizada === false ? "Cancelada na SEFAZ" : "Nota cancelada",
        description: envelope.message || "A SEFAZ confirmou o cancelamento."
      });
      setCancelModalOpen(false);
      void nfeData.refresh();
    } catch (err) {
      console.error("[NotasFiscaisPage] Error canceling note:", err);
      showToast({
        type: "error",
        title: "Falha ao cancelar nota fiscal",
        description: err instanceof Error ? err.message : "Erro desconhecido."
      });
    } finally {
      setCancelLoading(false);
    }
  };

  const isMockActive = activeTab === "FILA_FATURAMENTO"
    ? false
    : false
    ? true
    : activeTab === "HISTORICO_FISCAL"
    ? nfeData.source === "mock"
    : nfseData.source === "mock";

  const isLoading = activeTab === "FILA_FATURAMENTO"
    ? isFilaLoading
    : false
    ? false
    : activeTab === "HISTORICO_FISCAL"
    ? nfeData.isLoading
    : nfseData.isLoading;

  /**
   * Um PDF e um XML por carta de correção registrada (135), em ordem de
   * sequência (lib/fiscal/carta-correcao-arquivo). Os arquivos vêm pela rota
   * /api/fiscal/carta-correcao/arquivo, do XML que o n8n guarda; o link da
   * Focus não é aberto direto (o PDF de lá só sai com o token da empresa).
   */
  function itensDasCartasDeCorrecao(item: NfeReadModel): ActionMenuItem[] {
    const cartas = cartasDaNota(cceEventsMap[item.ref] || []);
    return cartas.flatMap((sequencia) => {
      const rotulos = rotulosDaCarta(sequencia, cartas.length);
      return [
        { label: rotulos.pdf, onClick: () => void baixarArquivoFiscal(item, { tipo: "carta", sequencia, formato: "pdf" }) },
        { label: rotulos.xml, onClick: () => void baixarArquivoFiscal(item, { tipo: "carta", sequencia, formato: "xml" }) }
      ];
    });
  }

  /** Baixa a carta de correção (PDF ou XML) pelo servidor e salva com nome legível. */
  async function baixarArquivoFiscal(
    item: NfeReadModel,
    pedido: { tipo: "carta"; sequencia: number; formato: "xml" | "pdf" }
  ) {
    const endereco = `/api/fiscal/carta-correcao/arquivo?ref=${encodeURIComponent(item.ref)}&seq=${pedido.sequencia}&formato=${pedido.formato}`;
    const nome = nomeDaCartaDeCorrecao(
      { numero: item.numero_nf, idInt: item.id_int, ref: item.ref, sequencia: pedido.sequencia },
      pedido.formato
    );
    try {
      const resposta = await fetchComSessao(endereco, { cache: "no-store" });
      if (!resposta.ok) {
        const dados = (await resposta.json().catch(() => ({}))) as { message?: string };
        showToast({
          type: "error",
          title: "Carta de correção indisponível",
          description: dados.message || "Não foi possível baixar a carta de correção."
        });
        return;
      }
      const arquivo = await resposta.blob();
      const link = document.createElement("a");
      const objeto = URL.createObjectURL(arquivo);
      link.href = objeto;
      link.download = nome;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objeto), 60_000);
    } catch (err) {
      showToast({
        type: "error",
        title: "Não foi possível baixar a carta de correção.",
        description: err instanceof Error ? err.message : undefined
      });
    }
  }

  /** Baixa o comprovante de cancelamento (XML do evento ou o PDF gerado dele) pelo servidor e salva com nome legível. */
  async function baixarComprovanteDeCancelamento(item: NfeReadModel, formato: "xml" | "pdf") {
    try {
      const resposta = await fetchComSessao(
        `/api/fiscal/comprovante-cancelamento?ref=${encodeURIComponent(item.ref)}&formato=${formato}`,
        { cache: "no-store" }
      );
      if (!resposta.ok) {
        const dados = (await resposta.json().catch(() => ({}))) as { message?: string };
        showToast({
          type: "error",
          title: "Comprovante de cancelamento indisponível",
          description: dados.message || "Não foi possível baixar o comprovante."
        });
        return;
      }
      const arquivo = await resposta.blob();
      const endereco = URL.createObjectURL(arquivo);
      const link = document.createElement("a");
      link.href = endereco;
      link.download = nomeDoComprovanteDeCancelamento({ numero: item.numero_nf, idInt: item.id_int, ref: item.ref }, formato);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(endereco), 60_000);
    } catch (err) {
      showToast({
        type: "error",
        title: "Não foi possível baixar o comprovante.",
        description: err instanceof Error ? err.message : undefined
      });
    }
  }

  async function copyToClipboard(text: string, title: string) {
    try {
      await navigator.clipboard.writeText(text);
      showToast({ type: "success", title });
    } catch {
      showToast({ type: "warning", title: "Erro ao copiar para a área de transferência." });
    }
  }

  function formatDate(isoString: string | null | undefined) {
    if (!isoString) return "-";
    try {
      const date = new Date(isoString);
      if (Number.isNaN(date.getTime())) return isoString;
      const day = String(date.getDate()).padStart(2, "0");
      const month = String(date.getMonth() + 1).padStart(2, "0");
      const year = date.getFullYear();
      return `${day}/${month}/${year}`;
    } catch {
      return isoString;
    }
  }

  /**
   * A nota e AVULSA — nao nasceu de pedido.
   *
   * O sinal e o `id_int` negativo, que vem da sequence dedicada. Nenhuma
   * proposta tem id_int negativo, entao o teste nao tem falso positivo.
   */
  function ehNotaAvulsa(idInt: number | null | undefined): boolean {
    return Number(idInt) < 0;
  }

  function getEmpresaName(id: number) {
    if (id === 1) return "INGRESSO IDEAL";
    if (id === 2) return "BIRÔ IDEAL";
    if (id === 3) return "E3 BRINDES";
    return `EMPRESA #${id}`;
  }

  function formatTime(isoString: string | null | undefined) {
    if (!isoString) return "-";
    try {
      const date = new Date(isoString);
      if (Number.isNaN(date.getTime())) return "-";
      const hours = String(date.getHours()).padStart(2, "0");
      const minutes = String(date.getMinutes()).padStart(2, "0");
      return `${hours}:${minutes}`;
    } catch {
      return "-";
    }
  }

  function getStatusTone(status: string) {
    const s = status.toUpperCase();
    if (s === "AUTORIZADA") return "success";
    if (["ERRO_ENVIO", "ERRO_AUTORIZACAO", "REJEITADA", "DENEGADA", "FALHA_INTEGRACAO", "RETORNO_FOCUS", "NAO_ENCONTRADA_FOCUS"].includes(s)) return "danger";
    if (["PENDENTE", "PRONTA_PARA_ENVIO", "PROCESSANDO", "PROCESSANDO_AUTORIZACAO"].includes(s)) return "warning";
    return "neutral";
  }

  /**
   * Selo da coluna Contas a Receber. A regra mora em `statusFinanceiroDaNfe`
   * (lib/financeiro-status-nfe, 25/11/2026); aqui só se junta o que a tela leu,
   * inclusive se a leitura desta ref falhou.
   */
  function getFinanceiroStatus(
    ref: string,
    valorTotalNf: number,
    nfePaymentsCount: number | undefined,
    boletos: SupabaseBoletoRow[] | undefined
  ) {
    return statusFinanceiroDaNfe({
      valorTotalNf,
      qtdParcelasAtivas: nfePaymentsCount,
      boletos,
      leituraFalhou: financeiroFalhouMap[ref] === true
    });
  }

  /**
   * Selo "Contas a Receber" da NFS-e (14/10/2026): o MESMO selo e a MESMA
   * funcao da NF-e. Sem titulo e com faturado em aberto, "Nao lancado no contas
   * a receber"; com titulo ativo, o indicativo da NF-e sobre os titulos do
   * pedido. A NFS-e nao tem parcelas fiscais: a contagem passa como 1 para a
   * funcao seguir para os titulos. Regra em lib/financeiro-nfse.
   */
  function seloFinanceiroNfse(item: NfseReadModel) {
    const idInt = Number(item.id_int);
    const titulos = titulosNfseMap[idInt];
    const situacao = seloFinanceiroDaNfse(
      acoesFinanceirasDaNfse({
        status: item.status,
        ambiente: item.ambiente,
        faturadoEmAberto: faturadoEmAbertoMap[idInt],
        titulosAtivos: titulos
      })
    );
    if (!situacao) return null;
    const finStatus = getFinanceiroStatus(
      item.ref,
      Number(item.valor_servicos) || 0,
      1,
      situacao === "pelos_titulos" ? titulos?.boletos : []
    );
    return <StatusBadge status={finStatus.label} tone={finStatus.tone} />;
  }

  function getNfeActions(item: NfeReadModel) {
    const status = (item.status || "").toUpperCase();
    // `ActionMenuItem`, e não um tipo local recortado: o menu já aceita
    // `destructive`, e o descarte de rascunho precisa dele para sair em
    // vermelho, como toda ação que apaga.
    const actions: ActionMenuItem[] = [];

    // 1. PENDENTE / RASCUNHO
    if (status === "PENDENTE" || status === "RASCUNHO") {
      actions.push({
        label: "Editar",
        onClick: () => {
          router.push(`/notas-fiscais/${item.id}`);
        }
      });
      actions.push({
        label: "DANFE Preview",
        onClick: () => {
          void handleDanfePreview(item.ref);
        }
      });
    }

    // 2. PRONTA_PARA_ENVIO
    if (status === "PRONTA_PARA_ENVIO") {
      actions.push({
        label: "Editar última hora",
        onClick: () => {
          void handleEditarUltimaHora(item);
        }
      });
      actions.push({
        label: "DANFE Preview",
        onClick: () => {
          void handleDanfePreview(item.ref);
        }
      });
      // Quem nao pode emitir nao ve o gatilho. O servidor ja recusava com 403;
      // esconder evita o clique que so podia dar errado.
      if (canEmitNfe) {
        actions.push({
          label: "Enviar para Focus",
          onClick: () => {
            setPassoDoModal("IDLE");
            setFocusConfirmNote(item);
          }
        });
      }
    }

    // 3. PROCESSANDO / PROCESSANDO_AUTORIZACAO
    if (status === "PROCESSANDO" || status === "PROCESSANDO_AUTORIZACAO") {
      actions.push({
        label: "Consultar status",
        onClick: () => {
          setPassoDoModal("QUERYING");
          setFocusConfirmNote(item);
        }
      });
      actions.push({
        label: "Visualizar detalhes",
        onClick: () => {
          router.push(`/notas-fiscais/${item.id}`);
        }
      });
    }

    // 4. Status recuperáveis: RETORNO_FOCUS, ERRO_ENVIO, ERRO_AUTORIZACAO, NAO_ENCONTRADA_FOCUS, REJEITADA
    if (["RETORNO_FOCUS", "ERRO_ENVIO", "ERRO_AUTORIZACAO", "NAO_ENCONTRADA_FOCUS", "REJEITADA"].includes(status)) {
      actions.push({
        label: "Ver detalhes",
        onClick: () => {
          router.push(`/notas-fiscais/${item.id}`);
        }
      });
      actions.push({
        label: "Corrigir rascunho",
        onClick: () => {
          void handleCorrigirRascunho(item);
        }
      });
      actions.push({
        label: "Reenviar NF-e",
        onClick: () => {
          void handleReenviarNfe(item);
        }
      });
      actions.push({
        label: "Atualizar status",
        onClick: () => {
          setPassoDoModal("QUERYING");
          setFocusConfirmNote(item);
        }
      });
    }

    // 5. AUTORIZADA
    if (status === "AUTORIZADA") {
      // As duas portas de "gerar outra nota deste pedido", lado a lado: a segunda
      // nota de VENDA (faturamento parcial, que antes so comecava pela Fila com o
      // checkbox marcado) e a de REMESSA, no nome de quem recebe. As duas so
      // aparecem na VENDA autorizada de producao — remessa e avulsa nao geram.
      if (
        ehNotaDeVenda(item.tipo_nota) &&
        String(item.ambiente ?? "").trim().toUpperCase() === "PRODUCAO" &&
        !ehNotaAvulsa(item.id_int)
      ) {
        actions.push({
          label: isFaturando
            ? "Gerando outra nota de venda..."
            : "Gerar outra nota de venda (faturamento parcial)",
          onClick: () => {
            void handleGerarOutraVenda(item);
          }
        });
        actions.push({
          label: gerandoRemessaId === item.id_int ? "Gerando nota de remessa..." : "Gerar nota de remessa",
          onClick: () => {
            void handleGerarRemessa(item);
          }
        });
        // Devolução de venda (21/12/2026): NF-e de entrada que referencia esta
        // venda. Precisa da chave gravada; sem ela não há o que referenciar.
        if (canEmitNfe && String(item.chave_nfe ?? "").replace(/\D/g, "").length === 44) {
          actions.push({
            label: "Gerar nota de devolução",
            onClick: () => setDevolucaoDaVenda(String(item.ref))
          });
        }
      }
      if (item.url_danfe) {
        actions.push({
          label: "Abrir DANFE (PDF)",
          onClick: () => {
            // O link gravado vence em 7 dias: abre com um assinado agora.
            abrirLinkDeDocumentoFiscal(item.url_danfe);
          }
        });
        actions.push({
          label: "Copiar Link (PDF)",
          onClick: () => {
            void linkCompartilhavelDoLinkGravado(item.url_danfe)
              .then((link) => copyToClipboard(link, "Link do DANFE copiado! Vale por 7 dias."))
              .catch((err: unknown) =>
                showToast({
                  type: "error",
                  title: "Não foi possível gerar o link do DANFE.",
                  description: err instanceof Error ? err.message : undefined
                })
              );
          }
        });
      }
      if (item.url_xml) {
        actions.push({
          label: "Baixar XML",
          onClick: () => {
            const xmlUrl = `https://pay.ai-ideal.com.br/functions/v1/download-nfe-xml?ref=${encodeURIComponent(item.ref)}`;
            window.open(xmlUrl, "_blank");
          }
        });
        actions.push({
          label: "Copiar Link (XML)",
          onClick: () => {
            void linkCompartilhavelDoLinkGravado(item.url_xml)
              .then((link) => copyToClipboard(link, "Link do XML copiado! Vale por 7 dias."))
              .catch((err: unknown) =>
                showToast({
                  type: "error",
                  title: "Não foi possível gerar o link do XML.",
                  description: err instanceof Error ? err.message : undefined
                })
              );
          }
        });
      }
      actions.push({
        label: "Visualizar detalhes",
        onClick: () => {
          router.push(`/notas-fiscais/${item.id}`);
        }
      });

      const count = nfePaymentsCountMap[item.ref] || 0;
      const bInfo = boletosMap[item.ref];
      const finStatus = getFinanceiroStatus(item.ref, item.valor_total_nf, count, bInfo);

      // Contas a receber é só para venda faturada: precisa existir cobrança
      // faturada EM ABERTO para este id_int. PIX, cartão, crédito e boleto à
      // vista se resolvem no próprio checkout e não geram título — oferecer a
      // ação neles convidava a um lançamento sem lastro.
      const faturado = faturadoEmAbertoMap[Number(item.id_int)];
      // Nota de REMESSA nao gera titulo: ela acompanha a mercadoria, nao cobra
      // nada. Sem esta exclusao, a remessa de um pedido faturado ofereceria o
      // lancamento, porque a cobranca em aberto e do pedido, nao da nota.
      // A DEVOLUCAO (21/12/2026) tambem nao cobra nada.
      const vendaFaturada = Boolean(faturado && faturado.qtd > 0) && ehNotaDeVenda(item.tipo_nota);

      if (
        vendaFaturada &&
        finStatus.status !== "BOLETO_REGISTRADO" &&
        finStatus.status !== "BOLETO_EM_PROCESSAMENTO" &&
        finStatus.status !== "DEPOSITO_CONTA" &&
        finStatus.status !== "A_RECEBER_CRIADO" &&
        finStatus.status !== "SEM_VENCIMENTOS" &&
        // Leitura falhou: não se sabe se já foi lançado. Não oferece o lançamento.
        finStatus.status !== "ERRO_LEITURA"
      ) {
        actions.push({
          label: "Lançar no Contas a Receber",
          onClick: () => {
            void handleOpenLaunchBoletoModal(item);
          }
        });
      }

      if (bInfo && bInfo.length > 0) {
        actions.push({
          label: "Revisar para gerar boletos",
          onClick: () => {
            void handleOpenReviewModal(item);
          }
        });
        actions.push({
          label: "Ver contas a receber",
          onClick: () => {
            router.push(`/contas-a-receber?search=${encodeURIComponent(item.ref)}`);
          }
        });
      }

      if (canCancelNf) {
        // Prazo de 168 h da autorização (lib/fiscal/cancelamento-nfe). Fora dele,
        // o item não abre o pedido: explica e orienta procurar a contabilidade.
        // A rota confere a mesma regra antes de chamar a Focus.
        const prazo = prazoDoCancelamento(item.data_autorizacao, new Date());
        if (prazo.dentro) {
          actions.push({
            label: "Cancelar NF-e",
            onClick: () => handleOpenCancelNfeModal(item)
          });
        } else {
          actions.push({
            label: "Cancelar NF-e (fora do prazo)",
            onClick: () => setCancelForaDoPrazo({ ref: item.ref, mensagem: prazo.mensagem })
          });
        }
      }

      actions.push(...itensDasCartasDeCorrecao(item));

      if (canCartaCorrecao) {
        actions.push({
          label: "Carta de Correção",
          onClick: () => handleOpenCceModal(item)
        });
      }
    }

    // 6. CANCELADA / DENEGADA
    if (status === "CANCELADA" || status === "DENEGADA") {
      actions.push({
        label: "Visualizar detalhes",
        onClick: () => {
          router.push(`/notas-fiscais/${item.id}`);
        }
      });
      if (item.url_xml) {
        actions.push({
          label: "Abrir XML",
          onClick: () => {
            abrirLinkDeDocumentoFiscal(item.url_xml);
          }
        });
      }
      // XML do evento de cancelamento, guardado pelo n8n ao cancelar
      // (rota /api/fiscal/comprovante-cancelamento). Só CANCELADA: denegada
      // não tem evento.
      if (status === "CANCELADA") {
        actions.push(...itensDasCartasDeCorrecao(item));
        // PDF gerado pelo Vibe a partir do XML do evento (a Focus não gera PDF
        // do cancelamento da NF-e). O XML, que é o documento fiscal, continua.
        actions.push({
          label: "Baixar comprovante de cancelamento (PDF)",
          onClick: () => {
            void baixarComprovanteDeCancelamento(item, "pdf");
          }
        });
        actions.push({
          label: "Baixar comprovante de cancelamento (XML)",
          onClick: () => {
            void baixarComprovanteDeCancelamento(item, "xml");
          }
        });
      }
    }

    const chaveNfe = chaveParaCopiar({ modelo: "nfe", status, chave_nfe: item.chave_nfe });
    if (chaveNfe) {
      actions.push({
        label: "Copiar chave de acesso",
        onClick: () => {
          void copyToClipboard(chaveNfe, MENSAGEM_CHAVE_COPIADA);
        }
      });
    }

    // DESCARTAR: rascunho que nunca foi transmitido não precisa ficar na lista.
    //
    // Só nos status que `fn_excluir_rascunho_nfe` aceita. O banco ainda pode
    // recusar por outro motivo (número, chave, protocolo, evento) e aí o motivo
    // dele aparece no toast — a tela não repete a checagem.
    if ((STATUS_DESCARTAVEIS_NFE as readonly string[]).includes(status)) {
      actions.push({
        label: descartandoRef === item.ref ? "Descartando..." : "Descartar rascunho",
        destructive: true,
        onClick: () => {
          setDescartePendente({ ref: item.ref, status });
        }
      });
    }

    // Copiar Ref (sempre disponível no final)
    actions.push({
      label: "Copiar Ref",
      onClick: () => {
        copyToClipboard(item.ref, "Referência copiada!");
      }
    });

    return actions;
  }

  function getNfseActions(item: NfseReadModel) {
    // Tipo declarado: a lista mistura itens com ação e o "Cancelar NFS-e", que é
    // desligado e não tem `onClick`.
    const actions: (ActionMenuItem & { icon?: typeof Copy })[] = [
      {
        label: "Copiar Ref",
        onClick: () => {
          copyToClipboard(item.ref, "Referência copiada!");
        },
        icon: Copy
      }
    ];

    const nfseStatus = (item.status || "").toUpperCase();
    // Chave de 50 dígitos da NFS-e Nacional (lib/fiscal/chave-de-acesso).
    const chaveNfse = chaveParaCopiar({ modelo: "nfse", status: nfseStatus, payload_retorno: item.payload_retorno });
    if (chaveNfse) {
      actions.push({
        label: "Copiar chave de acesso",
        onClick: () => {
          void copyToClipboard(chaveNfse, MENSAGEM_CHAVE_COPIADA);
        },
        icon: Copy
      });
    }
    if (nfseStatus === "AUTORIZADA") {
      if (canCancelNf) {
        // À vista, DESLIGADO e sem ação: o cancelamento de NFS-e ainda não
        // funciona pelo Vibe (o primeiro é pelo portal nacional). Não chama a
        // rota. O cancelamento de NF-e é outro item e continua como está.
        actions.push(itemCancelarNfse());
      }
    }

    // Contas a receber da NFS-e faturada (lib/financeiro-nfse): mesma condicao
    // da NF-e, com os titulos contados por pedido.
    const financeiroNfse = acoesFinanceirasDaNfse({
      status: item.status,
      ambiente: item.ambiente,
      faturadoEmAberto: faturadoEmAbertoMap[Number(item.id_int)],
      titulosAtivos: titulosNfseMap[Number(item.id_int)]
    });
    if (financeiroNfse.lancar) {
      actions.push({
        label: "Lançar no Contas a Receber",
        onClick: () => {
          void handleLancarNfse(item);
        }
      });
    }
    if (financeiroNfse.revisar) {
      actions.push({
        label: "Revisar para gerar boletos",
        onClick: () => setRevisaoNfse(item)
      });
    }
    if (financeiroNfse.verContasAReceber) {
      actions.push({
        label: "Ver contas a receber",
        onClick: () => {
          // Pelo pedido: parcelado tem referencia `P...`, que nao traz a ref da nota.
          router.push(`/contas-a-receber?search=${encodeURIComponent(String(item.id_int))}`);
        }
      });
    }

    if (item.url_pdf) {
      actions.push({
        label: "Abrir PDF",
        onClick: () => {
          abrirLinkDeDocumentoFiscal(item.url_pdf);
        },
        icon: ExternalLink
      });
      actions.push({
        label: "Copiar Link (PDF)",
        onClick: () => {
          void linkCompartilhavelDoLinkGravado(item.url_pdf)
            .then((link) => copyToClipboard(link, "Link do PDF copiado! Vale por 7 dias."))
            .catch((err: unknown) =>
              showToast({
                type: "error",
                title: "Não foi possível gerar o link do PDF.",
                description: err instanceof Error ? err.message : undefined
              })
            );
        },
        icon: Copy
      });
    }

    if (item.url_xml) {
      actions.push({
        label: "Abrir XML",
        onClick: () => {
          abrirLinkDeDocumentoFiscal(item.url_xml);
        },
        icon: FileText
      });
      actions.push({
        label: "Copiar Link (XML)",
        onClick: () => {
          void linkCompartilhavelDoLinkGravado(item.url_xml)
            .then((link) => copyToClipboard(link, "Link do XML copiado! Vale por 7 dias."))
            .catch((err: unknown) =>
              showToast({
                type: "error",
                title: "Não foi possível gerar o link do XML.",
                description: err instanceof Error ? err.message : undefined
              })
            );
        },
        icon: Copy
      });
    }

    return actions;
  }

  async function handleDanfePreview(ref: string) {
    try {
      showToast({ type: "info", title: "Gerando preview da DANFE..." });
      const res = await previewNfeRascunho(ref);

      if (res.success) {
        if (res.url) {
          window.open(res.url, "_blank");
          showToast({ type: "success", title: "DANFE Preview aberto!" });
        } else if (res.blob) {
          const fileURL = URL.createObjectURL(res.blob);
          window.open(fileURL, "_blank");
          showToast({ type: "success", title: "DANFE Preview aberto!" });
        } else {
          throw new Error("A resposta não conteve a URL ou o arquivo PDF.");
        }
      } else {
        throw new Error(res.error || "Erro desconhecido ao gerar preview.");
      }
    } catch (err) {
      console.error("[NotasFiscaisPage] Edge Function preview failed:", err);
      const errMsg = err instanceof Error ? err.message : String(err);
      showToast({ 
        type: "error", 
        title: "Não foi possível gerar o preview da DANFE.",
        description: errMsg
      });
    }
  }

  async function handleEditarUltimaHora(item: NfeReadModel) {
    try {
      showToast({ type: "info", title: "Retornando nota ao status de rascunho..." });
      const res = await updateNfeDraft(item.id, { ref: item.ref, ...VOLTA_PARA_RASCUNHO }, [], []);
      if (res.success) {
        showToast({ type: "success", title: "Rascunho reaberto. Redirecionando..." });
        await nfeData.refresh();
        router.push(`/notas-fiscais/${item.id}`);
      } else {
        showToast({ type: "error", title: res.error || "Erro ao atualizar status da nota." });
      }
    } catch (err) {
      console.error(err);
      showToast({ type: "error", title: "Erro ao abrir edição de última hora." });
    }
  }

  async function handleCorrigirRascunho(item: NfeReadModel) {
    try {
      showToast({ type: "info", title: "Retornando nota ao status de rascunho..." });
      const res = await updateNfeDraft(item.id, { ref: item.ref, ...VOLTA_PARA_RASCUNHO }, [], []);
      if (res.success) {
        showToast({ type: "success", title: "Rascunho reaberto para correção. Redirecionando..." });
        await nfeData.refresh();
        router.push(`/notas-fiscais/${item.id}`);
      } else {
        showToast({ type: "error", title: res.error || "Erro ao atualizar status da nota." });
      }
    } catch (err) {
      console.error(err);
      showToast({ type: "error", title: "Erro ao abrir correção de rascunho." });
    }
  }

  async function handleReenviarNfe(item: NfeReadModel) {
    try {
      showToast({ type: "info", title: "Preparando reenvio da nota..." });
      
      const client = getSupabaseClient();
      if (!client) throw new Error("Sistema indisponível no momento. Tente novamente.");

      // 1. Ambiente atual da empresa — mesma regra que a rota de emissão usa,
      //    pelo mesmo módulo. Antes havia aqui uma cópia da leitura e um palpite
      //    (`id_empresa === 1 ? producao : homologacao`) para quando ela falhava;
      //    o palpite saiu, porque errar o ambiente em silêncio é pior do que
      //    recusar o reenvio.
      const ambienteResolvido = await resolverAmbienteFiscal(client, item.id_empresa, "NFE");

      if (!ambienteResolvido.ok) {
        showToast({
          type: "error",
          title: "Ambiente da empresa não definido",
          description: ambienteResolvido.mensagem
        });
        return;
      }

      const activeEnv = ambienteResolvido.ambiente;

      // 2. Se ambiente for diferente, ou se o payload_envio tiver o ambiente incorreto, atualizar no banco
      const needsEnvUpdate = activeEnv !== item.ambiente;
      const needsPayloadUpdate = !item.payload_envio || (item.payload_envio as { ambiente?: string }).ambiente !== activeEnv;

      if (needsEnvUpdate || needsPayloadUpdate) {
        console.log(`[Reenviar NFe] Atualizando ambiente para ${activeEnv} e sincronizando payload_envio`);
        const updatedPayload = item.payload_envio ? { ...item.payload_envio, ambiente: activeEnv } : null;
        const { error: updErr } = await client
          .from("notas_fiscais")
          .update({ 
            ambiente: activeEnv,
            payload_envio: updatedPayload
          })
          .eq("id", item.id);
        
        if (updErr) throw updErr;
      }

      // 3. Chamar RPC para remontar o payload e validar
      console.log("[Reenviar NFe] Executando fn_preparar_envio_nfe");
      const prepRes = await prepararEnvioNfe(item.ref);
      if (!prepRes || !prepRes.ok) {
        throw new Error(prepRes?.mensagem || "Não foi possível preparar a nota para envio. Tente novamente.");
      }

      // 4. Atualizar a listagem para refletir novo status / dados
      const refreshed = await nfeData.refresh();
      const updatedNote = refreshed?.nfeList?.find(n => n.id === item.id) || {
        ...item,
        status: "PRONTA_PARA_ENVIO",
        ambiente: activeEnv,
        payload_envio: prepRes.payload || (item.payload_envio ? { ...item.payload_envio, ambiente: activeEnv } : null)
      };

      showToast({ type: "success", title: "Nota preparada para reenvio!" });

      // 5. Abrir modal de confirmação de envio
      setPassoDoModal("IDLE");
      setFocusConfirmNote(updatedNote);
    } catch (err) {
      console.error("[Reenviar NFe] Erro ao preparar reenvio:", err);
      showToast({
        type: "error",
        title: "Erro ao preparar reenvio",
        description: err instanceof Error ? err.message : String(err)
      });
    }
  }

  // Faturamento de pedido: cria/recupera o rascunho e leva o operador ate ele.

  /**
   * FATURAR PF (23/12/2026, pedido da Edina): a nota já foi emitida fora do Vibe.
   * É o antigo "Nota emitida no sistema antigo", que saiu da Fila em 17/12.
   *
   * Grava só `propostas.faturado_fora_em/por`, pela rota do servidor, que confere
   * `propostas.release_nf` e recusa pedido com nota autorizada no Vibe. Número,
   * observação, quem e quando vão para o Histórico do pedido.
   *
   * O DESFAZER NÃO MORA AQUI: o pedido some desta lista. Fica no menu da linha em
   * Pedidos.
   */
  const [filaParaMarcarFora, setFilaParaMarcarFora] = useState<number | null>(null);
  const [marcandoFaturadoForaId, setMarcandoFaturadoForaId] = useState<number | null>(null);

  async function confirmarMarcarFaturadoFora(numeroNota: string, observacao: string | null) {
    const idInt = filaParaMarcarFora;
    if (idInt === null || marcandoFaturadoForaId !== null) return;
    setMarcandoFaturadoForaId(idInt);
    try {
      const res = await marcarFaturadoNoSistemaAntigo(idInt, numeroNota, observacao);
      setFilaParaMarcarFora(null);
      if (!res.success) {
        showToast({ type: "error", title: "Não foi possível marcar", description: res.errorMessage || "Tente novamente." });
        return;
      }
      setFaturaveisList((lista) => lista.filter((f) => Number(f.id_int) !== idInt));
      showToast({
        type: res.aviso ? "warning" : "success",
        title: `Pedido #${idInt} marcado como faturado fora do Vibe`,
        description: res.aviso || `Nota nº ${numeroNota} registrada no Histórico. Para desfazer: tela Pedidos, menu da linha.`
      });
    } finally {
      setMarcandoFaturadoForaId(null);
    }
  }

  function renderBotaoFaturadoFora(item: FaturavelOrigem) {
    const idInt = Number(item.id_int);
    if (!canMarcarFaturadoFora || !Number.isInteger(idInt) || idInt <= 0) return null;
    return (
      <button
        type="button"
        data-botao-faturar-pf
        onClick={() => setFilaParaMarcarFora(idInt)}
        disabled={marcandoFaturadoForaId !== null || isFaturando}
        title="Marcar como faturado: nota já emitida fora do Vibe. Não emite nota."
        className={BOTAO_FILA_REMESSA}
      >
        {marcandoFaturadoForaId === idInt ? "Marcando..." : "FATURAR PF"}
      </button>
    );
  }

  /**
   * "Marcar como entregue" na Fila (13/10/2026): só ADM do cadastro (`isAdmNoCadastro`, o
   * mesmo teste do servidor, desde 15/10/2026). Aparece no pedido LIBERADO ou APROVADO e
   * no que foi só à Fila de Faturamento, sem produção (REVISAO ATENDENTE com a flag
   * de produção desligada; toda linha daqui já tem `libera_nf`). Mesma rota, mesmo
   * modal e mesmos efeitos da lista de Pedidos; a linha continua na Fila.
   */
  const [filaParaMarcarEntregue, setFilaParaMarcarEntregue] = useState<FaturavelOrigem | null>(null);
  const [marcandoEntregueNaFila, setMarcandoEntregueNaFila] = useState(false);

  async function confirmarMarcarEntregueNaFila() {
    if (!filaParaMarcarEntregue || marcandoEntregueNaFila) return;
    const idInt = Number(filaParaMarcarEntregue.id_int);
    setMarcandoEntregueNaFila(true);
    try {
      const resposta = await marcarPedidoComoEntreguePeloServidor(idInt);
      if (!resposta.success) {
        showToast({ type: "error", title: "Não foi possível marcar como entregue", description: resposta.message });
      } else {
        if (resposta.idempotente) showToast({ type: "info", title: "Já estava entregue", description: resposta.message });
        else if (resposta.aviso) showToast({ type: "warning", title: `Proposta #${idInt} marcada como entregue, com aviso`, description: resposta.aviso });
        else showToast({ type: "success", title: "Pedido marcado como entregue", description: resposta.message });
        // A linha fica na Fila; so o status exibido muda.
        setFaturaveisList((lista) => lista.map((f) => (Number(f.id_int) === idInt ? { ...f, status_interno: "ENTREGUE" } : f)));
      }
      setFilaParaMarcarEntregue(null);
    } finally {
      setMarcandoEntregueNaFila(false);
    }
  }

  function renderBotaoMarcarEntregue(item: FaturavelOrigem) {
    if (!podeVerMarcarComoEntregue(user, item.status_interno, { liberaNf: true, isPrdAprovado: item.is_prd_aprovado })) return null;
    return (
      <button
        type="button"
        onClick={() => setFilaParaMarcarEntregue(item)}
        disabled={marcandoEntregueNaFila || isFaturando}
        title="Só administrador. Marca o pedido como ENTREGUE, com a data de hoje. Não há desmarcar."
        className={BOTAO_FILA_SECUNDARIO}
      >
        Marcar como entregue
      </button>
    );
  }

  /**
   * "Gerar nota de remessa (antes da venda)" (14/12/2026). A mercadoria sai agora
   * com a remessa no nome de quem recebe; a venda para o comprador continua pelo
   * Faturar, depois. Cria só o RASCUNHO (o serviço recusa pedido com venda
   * autorizada ou com remessa antecipada autorizada) e abre a nota para conferir.
   * O pedido continua na Fila.
   */
  const [gerandoRemessaAntecipadaId, setGerandoRemessaAntecipadaId] = useState<number | null>(null);

  async function handleGerarRemessaAntecipada(idInt: number) {
    if (gerandoRemessaAntecipadaId !== null) return;
    if (!Number.isInteger(idInt) || idInt <= 0) {
      showToast({ type: "warning", title: "Pedido não identificado." });
      return;
    }
    // O botão fica logo abaixo do Emitir NF-e (produto): pergunta antes (23/12/2026).
    const ok = window.confirm(
      `Gerar a nota de REMESSA do pedido #${idInt}?\n\n` +
        `Esta não é a nota de venda. A venda ainda precisa ser emitida, pelo Emitir NF-e (produto).`
    );
    if (!ok) return;
    setGerandoRemessaAntecipadaId(idInt);
    try {
      showToast({ type: "info", title: "Montando a nota de remessa antes da venda..." });
      const res = await criarRascunhoRemessaAntecipada(idInt);
      if (!res.ok) {
        showToast({ type: "error", title: "Não foi possível gerar a remessa", description: res.motivo });
        return;
      }
      showToast({
        type: "success",
        title: res.reaproveitado ? `Rascunho de remessa ${res.ref} já existia` : `Rascunho de remessa ${res.ref} criado`,
        description: "Confira quem recebe, os itens e o transporte antes de emitir. A venda sai depois, pelo Emitir NF-e (produto)."
      });
      router.push(`/notas-fiscais/${res.id}`);
    } catch (err) {
      console.error("[NotasFiscaisPage] Erro ao gerar remessa antecipada:", err);
      showToast({ type: "error", title: err instanceof Error ? err.message : "Erro ao gerar a nota de remessa." });
    } finally {
      setGerandoRemessaAntecipadaId(null);
    }
  }

  function renderBotaoRemessaAntecipada(item: FaturavelOrigem) {
    if (!canEmitNfe) return null;
    const idInt = Number(item.id_int);
    if (!Number.isInteger(idInt) || idInt <= 0) return null;
    const gerando = gerandoRemessaAntecipadaId === idInt;
    return (
      <button
        type="button"
        onClick={() => void handleGerarRemessaAntecipada(idInt)}
        disabled={gerandoRemessaAntecipadaId !== null || isFaturando}
        title="Gerar nota de remessa antes da venda"
        aria-label="Gerar nota de remessa antes da venda"
        className={BOTAO_FILA_REMESSA}
      >
        {gerando ? "Gerando..." : "Remessa"}
      </button>
    );
  }

  /**
   * Confirma com o operador ANTES de o pedido ganhar uma segunda nota.
   *
   * As duas ações do menu — outra venda e remessa — criam documento fiscal novo
   * para um pedido que JÁ tem nota. A pergunta cita o que existe, com número e
   * ref, e diz o que vai ser criado. É o passo que separa quem sabe de quem
   * clicou sem querer.
   *
   * AS NOTAS VÊM DO BANCO, não da lista da tela: a lista está filtrada pelo que
   * o operador escolheu ver, e citar "o que existe" a partir de um recorte seria
   * pior do que não citar nada.
   *
   * Só pergunta: não cria, não altera e não emite. Quem faz isso é o caminho de
   * sempre, depois do sim.
   */
  async function confirmarSegundaNota(idInt: number, tipo: "VENDA" | "REMESSA"): Promise<void> {
    const client = getSupabaseClient();
    if (!client) {
      showToast({ type: "warning", title: "Sem conexão com o banco para conferir as notas deste pedido." });
      return;
    }

    // Uma venda, uma NF-e: pedido com nota emitida fora do Vibe não ganha
    // outra nota de venda. A conferência também recusa; aqui é só para não
    // perguntar o que vai ser barrado logo depois.
    if (tipo === "VENDA") {
      const { data: marca } = await client
        .from("propostas")
        .select("faturado_fora_em")
        .eq("id_int", idInt)
        .maybeSingle();
      if ((marca as { faturado_fora_em?: string | null } | null)?.faturado_fora_em) {
        showToast({
          type: "error",
          title: MENSAGEM_PEDIDO_FATURADO_FORA,
          description: `Pedido #${idInt}: o Vibe não emite outra nota de venda.`
        });
        return;
      }
    }

    const { data, error } = await client
      .from("notas_fiscais")
      .select(`ref, ${COLUNAS_NOTA_DO_PEDIDO}`)
      .eq("id_int", idInt);

    if (error) {
      showToast({
        type: "error",
        title: "Não foi possível conferir as notas deste pedido.",
        description: error.message
      });
      return;
    }

    const { titulo, corpo } = partesDaConfirmacaoDeSegundaNota({
      idInt,
      tipo,
      notas: (data ?? []) as never
    });
    setSegundaNotaPendente({ idInt, tipo, titulo, corpo });
  }

  /**
   * O "sim" do modal: fecha e segue pelo caminho de sempre.
   *
   * Fecha ANTES de começar, para o segundo clique não achar o botão no lugar —
   * as duas funções abaixo também se protegem sozinhas (`isFaturando` e
   * `gerandoRemessaId`).
   */
  function seguirComSegundaNota() {
    const pendente = segundaNotaPendente;
    if (!pendente) return;
    setSegundaNotaPendente(null);
    if (pendente.tipo === "VENDA") {
      void abrirRascunhoDeVenda(pendente.idInt);
      return;
    }
    void criarRemessaConfirmada(pendente.idInt);
  }

  /**
   * "Gerar outra nota de venda (faturamento parcial)": confirma e segue pelo
   * caminho de sempre.
   *
   * A confirmação mora AQUI, e não em `abrirRascunhoDeVenda`, porque aquele
   * caminho é compartilhado com o botão Faturar da Fila — onde o pedido ainda
   * não tem nota e a pergunta não teria o que citar.
   */
  async function handleGerarOutraVenda(item: NfeReadModel) {
    if (isFaturando) return;
    const idInt = Number(item.id_int);
    if (!Number.isInteger(idInt) || idInt <= 0) {
      showToast({ type: "warning", title: "Pedido não identificado nesta nota." });
      return;
    }
    await confirmarSegundaNota(idInt, "VENDA");
  }

  /**
   * "Gerar nota de remessa": a segunda nota do pedido, no nome de quem recebe.
   *
   * Cria só o RASCUNHO e leva o operador até ele — nada é transmitido aqui. O
   * destinatário sai do endereço de entrega vigente, e o serviço bloqueia,
   * com a mensagem que aparece no toast, quando esse endereço não tem recebedor
   * ou CPF. Nunca cai no pagador.
   */
  async function handleGerarRemessa(item: NfeReadModel) {
    if (gerandoRemessaId !== null) return;
    const idInt = Number(item.id_int);
    if (!Number.isInteger(idInt) || idInt <= 0) {
      showToast({ type: "warning", title: "Pedido não identificado nesta nota." });
      return;
    }
    await confirmarSegundaNota(idInt, "REMESSA");
  }

  /** O que a remessa faz DEPOIS do sim: criar o rascunho e abrir a nota. */
  async function criarRemessaConfirmada(idInt: number) {
    if (gerandoRemessaId !== null) return;
    setGerandoRemessaId(idInt);
    try {
      showToast({ type: "info", title: "Montando a nota de remessa..." });
      const res = await criarRascunhoRemessa(idInt);
      if (!res.ok) {
        showToast({ type: "error", title: "Não foi possível gerar a remessa", description: res.motivo });
        return;
      }
      showToast({
        type: "success",
        title: res.reaproveitado ? `Rascunho de remessa ${res.ref} já existia` : `Rascunho de remessa ${res.ref} criado`,
        description: "Revise o destinatário e os itens antes de emitir."
      });
      router.push(`/notas-fiscais/${res.id}`);
    } catch (err) {
      console.error("[NotasFiscaisPage] Erro ao gerar remessa:", err);
      showToast({ type: "error", title: err instanceof Error ? err.message : "Erro ao gerar a nota de remessa." });
    } finally {
      setGerandoRemessaId(null);
    }
  }

  /**
   * O "sim" do descarte: apaga o rascunho e recarrega as duas listas.
   *
   * As DUAS: o rascunho segurava o pedido fora da Fila de Faturamento (ele
   * contava como nota viva) e ocupava uma linha no Histórico. Recarregar só uma
   * deixaria a outra mentindo até o próximo F5.
   */
  async function confirmarDescarteDeRascunho() {
    const alvo = descartePendente;
    if (!alvo || descartandoRef !== null) return;

    setDescartandoRef(alvo.ref);
    try {
      const res = await excluirRascunhoNfe(alvo.ref);
      if (!res.ok) {
        showToast({
          type: "error",
          title: "Não foi possível descartar",
          description: res.mensagem || "O banco recusou a exclusão."
        });
        return;
      }

      showToast({ type: "success", title: `Rascunho ${alvo.ref} descartado` });
      setDescartePendente(null);

      await nfeData.refresh();
      try {
        setFaturaveisList(await getFaturaveisPropostas());
      } catch (err) {
        console.error("[NotasFiscaisPage] Erro ao recarregar a fila apos o descarte:", err);
      }
    } finally {
      setDescartandoRef(null);
    }
  }

  async function handleFaturarClick(item: FaturavelOrigem) {
    // OS e CONTRATO virariam NFS-e, que ainda nao tem caminho de emissao real.
    // Antes isso abria um painel que simulava a nota com Math.random() e DANFE
    // de exemplo. Sem caminho real, o operador ouve o motivo real.
    if (item.tipo === "OS" || item.tipo === "CONTRATO") {
      showToast({
        type: "warning",
        title: "Emissão de NFS-e ainda não disponível.",
        description: "O faturamento de Ordem de Serviço e Contrato depende da integração de NFS-e, que ainda não está ligada."
      });
      return;
    }

    const match = item.ref_origem.match(/\d+/);
    const idInt = match ? parseInt(match[0], 10) : null;
    if (!idInt) {
      showToast({ type: "warning", title: "Referência de origem inválida para faturamento." });
      return;
    }
    await abrirRascunhoDeVenda(idInt);
  }

  /**
   * Conferir, criar (ou recuperar) o rascunho de VENDA e abrir a nota.
   *
   * É o caminho ÚNICO das duas portas: o botão Faturar da Fila e a ação
   * "Gerar outra nota de venda (faturamento parcial)" do Histórico. Elas chegam
   * de lugares diferentes — uma do pedido, outra da nota já autorizada — mas
   * daqui para a frente fazem exatamente a mesma coisa, inclusive o painel de
   * pendências quando a conferência reprova.
   *
   * `createOrReuseNfeDraft` REAPROVEITA rascunho PENDENTE: pedido com rascunho
   * aberto abre aquele, em vez de acumular notas pela metade. É o que a Fila já
   * fazia, e a segunda porta herda isso.
   */
  async function abrirRascunhoDeVenda(idInt: number) {
    if (isFaturando) return;
    setIsFaturando(true);

    try {
      // A conferência roda ANTES de criar o rascunho. Faltando dado, a nota não
      // abre: o painel diz o que está errado, quem corrige e onde.
      showToast({ type: "info", title: "Conferindo os dados do pedido..." });
      const conferencia = await conferirFaturamento(idInt);
      if (!conferencia.ok) {
        setConferenciaPendente({ idInt, pedido: `#${idInt}`, resultado: conferencia });
        setIsFaturando(false);
        return;
      }

      showToast({ type: "info", title: "Criando ou recuperando rascunho de NF-e..." });
      const draft = await createOrReuseNfeDraft(idInt);
      showToast({ type: "success", title: `Rascunho ${draft.ref} carregado com sucesso!` });

      router.push(`/notas-fiscais/${draft.id}`);
    } catch (err) {
      console.error("[NotasFiscaisPage] Erro ao faturar:", err);
      const msg = err instanceof Error ? err.message : "Erro ao gerar rascunho da NF-e.";
      showToast({ type: "error", title: msg });
    } finally {
      setIsFaturando(false);
    }
  }

  /**
   * As notas de serviço dos pedidos da Fila, lidas em lote de `notas_servico`.
   *
   * Leitura À PARTE: a consulta que monta a Fila (`getFaturaveisPropostas`) não
   * muda e não sabe de NFS-e. Cobre TODOS os pedidos carregados de empresa
   * liberada para NFS-e (hoje a Ideal Birô), e não só os que os filtros deixam
   * na tela — é ela que diz quem sai da Fila e o texto do botão "NFS-e".
   * Quem só visualiza a Fila também lê: a leitura esconde linha, e o botão
   * continua exigindo `fiscal.emit_nfse`.
   */
  const pedidosComNfsePossivel = faturaveisList
    .filter((item) => empresaLiberadaParaNfse(item.id_empresa) && Number(item.id_int) > 0)
    .map((item) => Number(item.id_int));
  const leituraDasNfse = useNfseDosPedidos(pedidosComNfsePossivel, true, nfseVersao);

  /**
   * A previsão de entrega da produção (a "data prevista de entrega" do boletim),
   * lida em lote para TODOS os pedidos carregados — a segunda linha da coluna
   * "Em produção desde". Leitura à parte, como a das NFS-e: a consulta da Fila
   * não muda. Se não chegar, a coluna mostra só data e hora.
   */
  const leituraDasPrevisoes = usePrevisaoDaProducao(
    faturaveisList.map((item) => Number(item.id_int)).filter((id) => Number.isFinite(id) && id > 0)
  );
  /**
   * O aviso de NOTA DE REMESSA (08/10/2026): pedido entregue em endereço
   * diferente do que vai na NF-e. Leitura à parte, em lote, para os pedidos
   * carregados — a consulta da Fila não muda. Se não chegar, o selo não aparece.
   * É só aviso: não mexe no Faturar.
   */
  const leituraDosAvisosDeRemessa = useAvisoDeRemessa(
    faturaveisList.map((item) => Number(item.id_int)).filter((id) => Number.isFinite(id) && id > 0)
  );
  /**
   * As observacoes do pedido (11/11/2026): "Obs. para a NF" (vai na nota) e
   * "Obs. interna" (bloco 10, nao vai). Leitura a parte, em lote, como a remessa.
   */
  const observacoesDosPedidos = useObservacoesDoPedido(
    faturaveisList.map((item) => Number(item.id_int)).filter((id) => Number.isFinite(id) && id > 0)
  );
  const hojeDeBrasilia = hojeEmBrasilia();
  /** As duas linhas de "Em produção desde": data e hora (Brasília) e, embaixo, a previsão. */
  const renderEmProducaoDesde = (item: FaturavelOrigem, compacto = false) => {
    const desde = dataHoraDeBrasilia(item.liberado_producao_em);
    const previsao = linhaDaPrevisao(item.id_int, leituraDasPrevisoes, hojeDeBrasilia);
    return (
      <div className="flex flex-col items-start gap-1" data-em-producao-desde>
        {desde ? (
          <span className="whitespace-nowrap text-xs font-medium text-slate-700">{desde}</span>
        ) : (
          <span className="text-xs font-medium text-slate-400">-</span>
        )}
        <SeloDaPrevisao previsao={previsao} compacto={compacto} />
      </div>
    );
  };
  const nfseDosPedidos = leituraDasNfse.porPedido;
  /** Pedido com NFS-e AUTORIZADA sai da Fila, salvo com a caixa marcada. Leitura não pronta não esconde nada. */
  const ocultoPorNfse = (item: FaturavelOrigem) => pedidoOcultoPorNfse(item.id_int, leituraDasNfse, mostrarComNfseEmitida);

  // Filtragem da Fila de Faturamento (Unificada: NF-e e NFS-e)
  const filaFaturados = faturaveisList.filter((item) => ehFaturado(item.tipo_cobranca) && !ocultoPorNfse(item)).length;

  /**
   * TODOS os filtros da fila MENOS o de status do pedido.
   *
   * Fica separado porque o drop de status precisa contar quantos pedidos cada
   * status teria DEPOIS dos outros filtros — senão o operador escolhe "Entregue
   * (27)" com "Só faturados" ligado e recebe 3. A contagem é do conjunto
   * corrente, não do total da tabela.
   *
   * Filtrar aqui, no cliente, e não no servidor: `getFaturaveisPropostas` traz
   * a fila INTEIRA (lida em páginas desde 04/11/2026, por causa do teto de
   * 1.000 linhas do banco) — não há paginação na tela para acompanhar. Levar o status para o SQL custaria uma ida a
   * mais por troca de filtro e tornaria a contagem por status impossível sem
   * uma segunda consulta de agregação. É também como os outros quatro filtros
   * desta aba já funcionam.
   */
  const filaPassaSemContarNfse = (item: FaturavelOrigem) => {
    // JÁ TEM NOTA VIVA: sai da fila, e não há como pedir de volta.
    //
    // Havia um checkbox que trazia esses pedidos de volta, para o faturamento
    // parcial começar por aqui. Ele saiu em 16/09/2026: a fila é a lista de
    // trabalho de quem ainda precisa emitir, e pedido já faturado no meio dela
    // só fazia a operação perguntar "este aqui já saiu ou não?".
    //
    // Faturar de novo continua existindo, e num lugar mais honesto: a ação
    // "Gerar outra nota de venda (faturamento parcial)" no menu da nota, no
    // Histórico — onde a nota que já existe está à vista e a confirmação cita o
    // número dela.
    if ((item.notas_vivas ?? 0) > 0) return false;

    if (soFaturados && !ehFaturado(item.tipo_cobranca)) return false;

    if (nfeSearch) {
      const search = nfeSearch.toLowerCase().trim();
      const refStr = item.ref_origem.toLowerCase();
      const idCliStr = String(item.id_cliente);
      const nomeStr = item.cliente_nome.toLowerCase();
      const fantStr = item.cliente_fantasia.toLowerCase();

      const socioStr = String(item.socio_pagador_nome || "").toLowerCase();
      const vendedorStr = String(item.vendedor || "").toLowerCase();

      const matchesSearch =
        refStr.includes(search) ||
        idCliStr.includes(search) ||
        nomeStr.includes(search) ||
        fantStr.includes(search) ||
        socioStr.includes(search) ||
        vendedorStr.includes(search);

      if (!matchesSearch) return false;
    }

    if (nfeEmpresa) {
      if (String(item.id_empresa) !== nfeEmpresa) return false;
    }

    return true;
  };

  /**
   * Os status que DE FATO existem na fila agora, com quantos pedidos cada um
   * tem — já considerando busca, empresa e os dois checkboxes.
   *
   * A lista é construída do conjunto, nunca de um enum fixo: `status_interno`
   * é texto livre e a fila mostra hoje seis valores, dois deles sem tradução em
   * `humanizeStatus` ("EM PRODUCAO" e "REVISAO PRODUCAO", que usam espaço onde
   * o mapa espera underscore). Um enum cravado deixaria o operador escolher
   * opção que devolve zero, ou esconderia status que apareceu depois.
   */
  /**
   * Os outros filtros MAIS o recorte da NFS-e: é o que conta para a lista, para
   * o número da aba e para a contagem de cada status — todos mostram o que está
   * visível. `filaPassaSemContarNfse` fica à parte só para contar os ocultos.
   */
  const filaPassaNosOutrosFiltros = (item: FaturavelOrigem) => filaPassaSemContarNfse(item) && !ocultoPorNfse(item);

  const statusDaFila = opcoesStatusDaFila(faturaveisList, filaPassaNosOutrosFiltros, humanizeStatus);

  /** Ver `statusVigenteDaFila`: escolha que saiu da fila é ignorada, não zera a tela. */
  const filaStatusVigente = statusVigenteDaFila(filaStatus, statusDaFila);

  const filteredFilaNfe = recortarPorStatus(
    faturaveisList.filter(filaPassaNosOutrosFiltros),
    filaStatusVigente
  );

  /**
   * A ORDEM da lista (14/10/2026): pela previsão de entrega da produção — atrasados e
   * os do dia no topo (o mais atrasado primeiro), depois as datas futuras, e os sem
   * previsão no fim. Calculada na leitura, nada gravado. Só a ordem: quem entra na
   * fila, as contagens e as ações não mudam. Regra em `ordenarPelaPrevisao`.
   */
  const filaOrdenadaPelaPrevisao = ordenarPelaPrevisao(filteredFilaNfe, leituraDasPrevisoes, hojeDeBrasilia);

  /** Quantos pedidos os filtros atuais deixariam na tela, mas a NFS-e emitida escondeu. */
  const ocultosPorNfse =
    recortarPorStatus(faturaveisList.filter(filaPassaSemContarNfse), filaStatusVigente).length - filteredFilaNfe.length;

  /**
   * Botão "NFS-e" da linha do pedido.
   *
   * Só existe para pedido de empresa liberada (lista fechada no código, hoje a
   * Ideal Gráfica e a Ideal Birô) e para quem tem `fiscal.emit_nfse`; nas outras linhas não
   * aparece, nem desligado. A empresa é a que a própria Fila já resolveu
   * (`item.id_empresa`, mesma regra de `resolverEmpresaEmitente`).
   *
   * O texto vem do estado da NFS-e do pedido (`nfseDosPedidos`, lido em lote
   * logo acima). Pedido com NFS-e autorizada sai da Fila por padrão e volta com
   * a caixa "Mostrar também pedidos com NFS-e emitida", com o botão "NFS-e nº N".
   */

  function renderBotaoNfse(item: FaturavelOrigem) {
    const idInt = Number(item.id_int);
    if (!canEmitNfse || !empresaLiberadaParaNfse(item.id_empresa) || !(idInt > 0)) return null;
    const decisao = decidirNfseDoPedido(nfseDosPedidos.get(idInt) ?? []);
    return (
      <button
        type="button"
        data-botao-nfse={decisao.acao}
        onClick={() => setNfsePedidoAberto(idInt)}
        title="Nota fiscal de serviço (NFS-e) deste pedido"
        // Emitir e reenviar: roxo cheio. Nota ja autorizada ou em analise: roxo de
        // contorno, porque abre a nota existente (17/12/2026).
        className={decisao.acao === "MOSTRAR_AUTORIZADA" || decisao.acao === "EM_ANALISE" ? BOTAO_FILA_NFSE_CONTORNO : BOTAO_FILA_NFSE}
      >
        {rotuloDaFilaParaNfse(rotuloDoBotaoNfse(decisao))}
      </button>
    );
  }

  // Filtragem da Fila de Faturamento (NFS-e)
  const filteredFilaNfse = faturaveisList.filter((item) => {
    if (item.tipo !== "OS" && item.tipo !== "CONTRATO") return false;

    if (nfseSearch) {
      const search = nfseSearch.toLowerCase().trim();
      const refStr = item.ref_origem.toLowerCase();
      const idCliStr = String(item.id_cliente);
      const nomeStr = item.cliente_nome.toLowerCase();
      const fantStr = item.cliente_fantasia.toLowerCase();

      const matchesSearch =
        refStr.includes(search) ||
        idCliStr.includes(search) ||
        nomeStr.includes(search) ||
        fantStr.includes(search);

      if (!matchesSearch) return false;
    }

    if (nfseEmpresa) {
      if (String(item.id_empresa) !== nfseEmpresa) return false;
    }

    return true;
  });

  // Filtragem Histórico NF-e
  /**
   * AUTORIZADA e CANCELADA sao fato consumado: tem numero, serie, chave e
   * existem na SEFAZ. So elas ficam no Historico.
   *
   * A regra e por EXCLUSAO de proposito: todo o resto — pendente, em erro,
   * processando e qualquer status que venha a existir — e nota em processo, e
   * nasce visivel na lista de trabalho em vez de sumir das duas listas.
   */
  const ehNotaFinalizada = (item: NfeReadModel) =>
    ["AUTORIZADA", "CANCELADA"].includes(String(item.status || "").toUpperCase());

  /**
   * As colunas e o cartao da lista de NOTAS, em um lugar so: o Historico e a
   * secao "Notas em processo" da Fila mostram a MESMA coisa, com as mesmas
   * acoes — que `getNfeActions` ja escolhe pelo status de cada nota.
   */
  const colunasDeNota: Column<NfeReadModel>[] = [
              {
                header: "Nº Nota",
                cell: (item) => <span className="font-semibold text-slate-900">{item.numero_nf ?? "****"}</span>,
                align: "center"
              },
              {
                header: "Pedido",
                cell: (item) => (
                  <div className="flex flex-col">
                    <span className="font-medium text-slate-950">
                      {ehNotaAvulsa(item.id_int) ? "Avulsa" : `#${item.id_int}`}
                    </span>
                    <span className="text-xs text-slate-500 font-mono">{item.ref}</span>
                    {ehTipoDevolucao(item.tipo_nota) ? (
                      <span className="mt-0.5 inline-flex w-fit rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-800 ring-1 ring-inset ring-rose-600/20 dark:bg-rose-500/15 dark:text-rose-200">
                        Devolução
                      </span>
                    ) : null}
                    <VendedorDoPedido valor={item.vendedor_pedido} />
                  </div>
                )
              },
              {
                header: "Status",
                cell: (item) => {
                  const displayStatus = getNfeDisplayStatus(item);
                  return (
                    <div className="flex flex-col items-center gap-1">
                      <StatusBadge status={displayStatus} tone={getStatusTone(displayStatus)} />
                      <StatusDoPedido valor={item.status_pedido} />
                    </div>
                  );
                },
                align: "center"
              },
              {
                header: "Cliente",
                cell: (item) => (
                  <ClienteComSocio
                    socio={item.socio_pagador_nome}
                    clienteNome={item.cliente_principal_nome || item.nome || item.fantasia || "Sem nome cadastrado"}
                    idCliente={item.cliente_principal_id ?? item.id_cliente}
                  />
                )
              },
              {
                header: "Empresa Emitente",
                cell: (item) => (
                  <div className="flex flex-col">
                    <span className="font-medium text-slate-900">{getEmpresaName(item.id_empresa)}</span>
                    <span className="text-xs text-slate-400">ID: {item.id_empresa}</span>
                  </div>
                )
              },
              {
                header: "Valor Total",
                cell: (item) => formatCurrency(item.valor_total_nf),
                align: "right"
              },
              {
                header: "Contas a Receber",
                cell: (item) => {
                  // O alerta so faz sentido no faturado: nas demais formas a
                  // cobranca ja foi paga na origem e nao ha nada a lancar.
                  if (item.status !== "AUTORIZADA" || !ehFaturado(item.tipo_cobranca)) {
                    return <span className="text-slate-400 font-medium">-</span>;
                  }
                  const count = nfePaymentsCountMap[item.ref] || 0;
                  const bInfo = boletosMap[item.ref];
                  const finStatus = getFinanceiroStatus(item.ref, item.valor_total_nf, count, bInfo);
                  return <StatusBadge status={finStatus.label} tone={finStatus.tone} />;
                },
                align: "center"
              },
              {
                header: "Data / Hora",
                cell: (item) => (
                  <div className="flex flex-col items-center">
                    <span>{formatDate(item.created_at)}</span>
                    <span className="text-xs text-slate-400">{formatTime(item.created_at)}</span>
                  </div>
                ),
                align: "center"
              },
              {
                header: "Ações",
                cell: (item) => (
                  <div className="flex items-center justify-end gap-1">
                    <BotaoDanfe danfes={danfeDaNota(item)} />
                    <ActionsMenu items={getNfeActions(item)} />
                  </div>
                ),
                align: "right"
              }
  ];

  const cartaoDeNota = (item: NfeReadModel) => (
              <article key={`nfe-card-${item.id}`} className="rounded-3xl border border-[#d7e5e8] bg-white p-5 shadow-sm space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold px-2 py-0.5 bg-slate-100 rounded-lg text-slate-700">
                        Nº {item.numero_nf ?? "****"}
                      </span>
                      <span className="text-xs text-slate-500 font-medium">
                        {ehNotaAvulsa(item.id_int) ? "Avulsa" : `Pedido #${item.id_int}`} • {item.ref}
                      </span>
                      {ehTipoDevolucao(item.tipo_nota) ? (
                      <span className="mt-0.5 inline-flex w-fit rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-800 ring-1 ring-inset ring-rose-600/20 dark:bg-rose-500/15 dark:text-rose-200">
                        Devolução
                      </span>
                    ) : null}
                    </div>
                    <div className="mt-2">
                      <ClienteComSocio
                        socio={item.socio_pagador_nome}
                        clienteNome={item.cliente_principal_nome || item.nome || item.fantasia || "Sem nome cadastrado"}
                        idCliente={item.cliente_principal_id ?? item.id_cliente}
                      />
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Vendedor: {String(item.vendedor_pedido || "").trim() || "-"}
                      {String(item.status_pedido || "").trim()
                        ? ` • Pedido: ${humanizeStatus(String(item.status_pedido))}`
                        : ""}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    {(() => {
                      const displayStatus = getNfeDisplayStatus(item);
                      return <StatusBadge status={displayStatus} tone={getStatusTone(displayStatus)} />;
                    })()}
                    {item.status === "AUTORIZADA" && ehFaturado(item.tipo_cobranca) && (
                      (() => {
                        const count = nfePaymentsCountMap[item.ref] || 0;
                        const bInfo = boletosMap[item.ref];
                        const finStatus = getFinanceiroStatus(item.ref, item.valor_total_nf, count, bInfo);
                        return <StatusBadge status={finStatus.label} tone={finStatus.tone} />;
                      })()
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-sm text-slate-600">
                  <p>Empresa: <strong>{getEmpresaName(item.id_empresa)}</strong></p>
                  <p className="text-right">Valor: <strong>{formatCurrency(item.valor_total_nf)}</strong></p>
                  <p>Data: {formatDate(item.created_at)} {formatTime(item.created_at)}</p>
                </div>
                <div className="flex items-center justify-end gap-1 pt-2">
                  <BotaoDanfe danfes={danfeDaNota(item)} />
                  <ActionsMenu items={getNfeActions(item)} label="Ações" />
                </div>
              </article>
  );

  const filteredNfeList = nfeListCombined.filter((item) => {
    if (nfeSearch) {
      const search = nfeSearch.toLowerCase().trim();
      const numNfStr = item.numero_nf ? String(item.numero_nf) : "";
      const refStr = item.ref ? item.ref.toLowerCase() : "";
      const idCliStr = item.id_cliente ? String(item.id_cliente) : "";
      const nomeStr = item.nome ? item.nome.toLowerCase() : "";
      const fantStr = item.fantasia ? item.fantasia.toLowerCase() : "";
      // A lista mostra o sócio no título, então a busca tem de achar por ele —
      // e pelo cliente dono, que virou subtítulo.
      const socioStr = String(item.socio_pagador_nome || "").toLowerCase();
      const donoStr = String(item.cliente_principal_nome || "").toLowerCase();
      const vendedorStr = String(item.vendedor_pedido || "").toLowerCase();

      const matchesSearch =
        numNfStr.includes(search) ||
        refStr.includes(search) ||
        idCliStr.includes(search) ||
        nomeStr.includes(search) ||
        fantStr.includes(search) ||
        socioStr.includes(search) ||
        donoStr.includes(search) ||
        vendedorStr.includes(search);

      if (!matchesSearch) return false;
    }

    if (nfeEmpresa) {
      if (String(item.id_empresa) !== nfeEmpresa) return false;
    }

    if (nfeStatus) {
      const displayStatus = getNfeDisplayStatus(item);
      if (displayStatus.toUpperCase() !== nfeStatus.toUpperCase()) return false;
    }

    return true;
  });

  /** O Historico: so o que ja e documento fiscal, depois dos filtros da tela. */
  const notasDoHistorico = filteredNfeList.filter(ehNotaFinalizada);

  /**
   * A secao da Fila: tudo que ainda esta em processo.
   *
   * NAO passa pelos filtros da tela — ela e a lista do que travou, e esconder
   * uma nota presa atras de uma busca e o oposto do que ela existe para fazer.
   * Sai do MESMO array que o Historico ja carregou, sem segunda consulta, e por
   * isso alcanca o que a lista de PEDIDOS nunca mostraria: nota avulsa, nota de
   * pedido marcado como teste e nota de pedido faturado no sistema antigo.
   */
  const notasEmProcesso = nfeListCombined.filter((item) => !ehNotaFinalizada(item));

  // Filtragem Histórico NFS-e
  // Busca própria da aba NFS-e (nº da nota, referência, pedido, nome e ID do
  // cliente) e ordem pela data de emissão, da mais nova (lib/historico-nfse).
  const filteredNfseList = ordenarNfsePorEmissao(nfseListCombined.filter((item) => {
    if (!nfsePassaNaBusca(item, nfseSearch)) return false;

    if (nfseEmpresa) {
      if (String(item.id_empresa) !== nfseEmpresa) return false;
    }

    // Status desconhecido conta como "Em análise": nunca some nem escapa do filtro.
    if (!notaPassaNoFiltroDeStatus(item.status, nfseStatus)) return false;
    if (!notaPassaNoFiltroDeAmbiente(item.ambiente, nfseAmbiente)) return false;

    return true;
  }));

  /** Selo do ambiente da nota de serviço: vazio ou desconhecido é HOMOLOGAÇÃO. */
  const renderSeloDoAmbienteNfse = (ambiente: string | null | undefined) => {
    const selo = seloDoAmbiente(ambiente);
    return (
      <span
        data-ambiente-nfse={selo.ambiente}
        className={
          selo.ambiente === "producao"
            ? "inline-flex items-center rounded-full border border-red-700 bg-red-600 px-2.5 py-1 text-[11px] font-bold tracking-wide text-white"
            : "inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-bold tracking-wide text-amber-800"
        }
      >
        {selo.rotulo}
      </span>
    );
  };

  /** Status da nota de serviço: o conhecido como sempre; o resto como "Em análise", com o real na dica. */
  const renderStatusNfse = (status: string | null | undefined) => {
    const exibido = statusExibidoDaNfse(status);
    if (!exibido.emAnalise) {
      return (
        <span title={`Status: ${exibido.real}`} data-status-nfse-lista={exibido.chave}>
          <StatusBadge status={exibido.real} tone={getStatusTone(exibido.real)} />
        </span>
      );
    }
    return (
      <span
        title={`Status real: ${exibido.real}`}
        data-status-nfse-lista={exibido.chave}
        className="inline-flex items-center rounded-full border border-orange-200 bg-orange-50 px-2.5 py-1 text-xs font-semibold text-orange-700"
      >
        {exibido.rotulo}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notas fiscais"
        subtitle="Central de faturamento e consulta de notas de produto (NF-e) e serviços (NFS-e)."
        context="Fiscal / Emissão e Histórico"
        action={
          <button
            type="button"
            onClick={() => setNovaAvulsaAberta(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-4 py-2.5 text-sm font-bold text-white ring-1 ring-inset ring-white/25 backdrop-blur transition hover:bg-white/25"
          >
            <FilePlus2 className="h-4 w-4" />
            Nova nota avulsa
          </button>
        }
      />

      {isMockActive && !isLoading ? (
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 shadow-sm">
          <AlertTriangle className="h-5 w-5 shrink-0 text-red-600 mt-0.5 animate-bounce" />
          <div>
            <strong className="font-semibold block sm:inline">DADOS DE SIMULAÇÃO (MOCK):</strong>
            <span className="sm:ml-1">Esta tela exibe dados simulados. Nenhum registro fiscal real está sendo utilizado.</span>
          </div>
        </div>
      ) : null}

      {/* Seleção de Abas */}
      <section className="rounded-3xl border border-[#d7e5e8] bg-white p-2 shadow-sm">
        <div className="flex gap-2 overflow-x-auto">
          <button
            type="button"
            onClick={() => trocarAba("FILA_FATURAMENTO")}
            className={`shrink-0 rounded-2xl px-5 py-3 text-sm font-semibold transition ${
              activeTab === "FILA_FATURAMENTO" ? "bg-[#0b2f4a] text-white" : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            Fila Faturamento ({filteredFilaNfe.length})
            {ocultosPorNfse > 0 && (
              <span data-ocultos-nfse className="ml-1.5 text-xs font-medium opacity-80">
                {rotuloDosOcultosPorNfse(ocultosPorNfse)}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => trocarAba("HISTORICO_FISCAL")}
            className={`shrink-0 rounded-2xl px-5 py-3 text-sm font-semibold transition ${
              activeTab === "HISTORICO_FISCAL" ? "bg-[#0b2f4a] text-white" : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            Histórico NF-e / NFS-e
          </button>
        </div>
      </section>

      {/* Renderização da Fila NF-e */}
      {nfsePedidoAberto !== null && (
        <GerarNfseModal
          idInt={nfsePedidoAberto}
          onClose={() => {
            setNfsePedidoAberto(null);
            void nfseData.refresh({ silencioso: true });
          }}
          onMudou={() => {
            setNfseVersao((v) => v + 1);
            void nfseData.refresh({ silencioso: true });
          }}
        />
      )}

      {activeTab === "FILA_FATURAMENTO" ? (
        <div className="space-y-4">
          {/* Os TRES campos de pesquisa lado a lado no desktop e empilhados no
              mobile. Os dois checkboxes continuam ocupando a linha inteira
              abaixo deles, com `lg:col-span-3` no lugar do `sm:col-span-2`. */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 rounded-3xl border border-[#d7e5e8] bg-white p-4 shadow-sm">
            <div className="relative">
              <input
                type="text"
                placeholder="Buscar fila por Ref, ID Cliente ou Nome..."
                value={nfeSearch}
                onChange={(e) => setNfeSearch(e.target.value)}
                className="w-full rounded-2xl border border-[#d7e5e8] bg-slate-50 px-4 py-3 text-sm text-slate-800 placeholder-slate-400 outline-none transition focus:border-[#0b2f4a] focus:bg-white"
              />
            </div>
            <div>
              <select
                value={nfeEmpresa}
                onChange={(e) => setFilter("nfe-emp", e.target.value as (typeof EMPRESAS_EMITENTES)[number])}
                className="w-full rounded-2xl border border-[#d7e5e8] bg-slate-50 px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-[#0b2f4a] focus:bg-white"
              >
                <option value="">Todas as Empresas Emitentes</option>
                <option value="1">INGRESSO IDEAL</option>
                <option value="2">BIRÔ IDEAL</option>
                <option value="3">E3 BRINDES</option>
              </select>
            </div>
            {/* Status do pedido. As opções e as contagens saem do conjunto que
                os outros filtros já recortaram — nunca de um enum fixo —, para
                não oferecer escolha que devolve zero. */}
            <div>
              <select
                value={filaStatusVigente}
                onChange={(e) => setFilter("fila-status", e.target.value)}
                className="w-full rounded-2xl border border-[#d7e5e8] bg-slate-50 px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-[#0b2f4a] focus:bg-white"
              >
                <option value="">
                  Todos os status do pedido ({statusDaFila.reduce((s, x) => s + x.quantidade, 0)})
                </option>
                {statusDaFila.map((s) => (
                  <option key={s.valor} value={s.valor}>
                    {s.rotulo} ({s.quantidade})
                  </option>
                ))}
              </select>
            </div>
            <label className="lg:col-span-3 flex items-center gap-2.5 text-sm text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={soFaturados}
                onChange={(e) => setFilter("fila-so-faturados", e.target.checked)}
                className="h-4 w-4 rounded border-[#d7e5e8] text-[#0b2f4a] focus:ring-[#0b2f4a]"
              />
              <span>
                Só faturados
                <strong className="ml-1 font-semibold text-slate-800">({filaFaturados})</strong>
                <span className="ml-1 text-xs text-slate-400">— as cobranças do Financeiro</span>
              </span>
            </label>
            <label className="lg:col-span-3 flex items-center gap-2.5 text-sm text-slate-600 cursor-pointer select-none">
              <input
                id="fila-mostrar-nfse-emitida"
                type="checkbox"
                checked={mostrarComNfseEmitida}
                onChange={(e) => setFilter("fila-nfse-emitida", e.target.checked)}
                className="h-4 w-4 rounded border-[#d7e5e8] text-[#0b2f4a] focus:ring-[#0b2f4a]"
              />
              <span>
                Mostrar também pedidos com NFS-e emitida
                {ocultosPorNfse > 0 && <strong className="ml-1 font-semibold text-slate-800">{rotuloDosOcultosPorNfse(ocultosPorNfse)}</strong>}
                <span className="ml-1 text-xs text-slate-400">— inclui pedidos que ainda podem ter NF-e a emitir</span>
              </span>
            </label>
          </div>

          <ResponsiveList<FaturavelOrigem>
            items={filaOrdenadaPelaPrevisao}
            getKey={(item) => `fila-nfe-${item.id}`}
            // Retrabalho (19/10/2026): so o contorno; nenhuma acao, ordem ou filtro muda.
            getRowOutline={(item) => (item.isRetrabalho ? "var(--retrabalho)" : null)}
            isLoading={isLoading}
            emptyTitle="Nenhuma proposta disponível para faturamento"
            emptyDescription="Nenhum pedido aprovado aguardando faturamento."
            columns={[
              {
                header: "Pedido",
                cell: (item) => {
                  // `id_int` vem da consulta; o `ref_origem` fica de reserva para
                  // a linha antiga que ainda não o traga. Sem número não há para
                  // onde ir, e aí o texto não vira link.
                  const idInt = item.id_int ?? Number(item.ref_origem.match(/\d+/)?.[0]) ?? 0;
                  const temDestino = Number.isFinite(idInt) && idInt > 0;
                  return (
                    <div className="flex flex-col">
                      {temDestino ? (
                        <button
                          type="button"
                          onClick={() => router.push(`/orcamentos/${idInt}`)}
                          data-numero-retrabalho={item.isRetrabalho ? "sim" : undefined}
                          className={`w-fit text-base font-semibold underline underline-offset-2 transition ${
                            item.isRetrabalho
                              ? "text-[var(--retrabalho)] decoration-[var(--retrabalho)]"
                              : "text-[#0b2f4a] decoration-[#0b2f4a]/30 hover:decoration-[#0b2f4a]"
                          }`}
                          title="Abrir a proposta"
                        >
                          #{idInt}
                        </button>
                      ) : (
                        <span className="font-medium text-slate-950">{item.ref_origem}</span>
                      )}
                      {item.isRetrabalho ? <SeloRetrabalho idIntOriginal={item.retrabalhoOriginal} /> : null}
                      {item.os_ideal && (
                        <span className="text-xs text-slate-500 font-mono">OS: {item.os_ideal}</span>
                      )}
                      {/* O selo "Já tem N notas" saiu junto com o checkbox: ele
                          só era alcançável naquele modo, e agora nenhum pedido
                          da fila tem nota viva. */}
                      <VendedorDoPedido valor={item.vendedor} />
                    </div>
                  );
                }
              },
              {
                header: "Cliente / Destinatário",
                cell: (item) => (
                  <div className="flex flex-col items-start gap-1">
                    <ClienteComSocio
                      socio={item.socio_pagador_nome}
                      clienteNome={item.cliente_nome}
                      idCliente={item.id_cliente}
                      aoAbrirCadastro={(id) => router.push(`/cadastros/${id}/editar`)}
                      grande
                    />
                    <SeloDeRemessa aviso={avisoDeRemessaDaLinha(item.id_int, leituraDosAvisosDeRemessa)} />
                    <SelosDeObservacao observacoes={observacoesDosPedidos.get(Number(item.id_int))} />
                  </div>
                )
              },
              {
                /**
                 * Quando o pedido ENTROU EM PRODUÇÃO — `liberado_producao_em`,
                 * da migration 20260827170336. Na fila de faturamento responde
                 * há quanto tempo o pedido está rodando sem virar nota.
                 *
                 * Linha 1: data e hora juntas, no horário de Brasília (o carimbo
                 * é um instante real, guardado em UTC). Linha 2: a previsão de
                 * entrega que a produção definiu — ver lib/fila-producao-desde.
                 */
                header: "Em produção desde",
                cell: (item) => renderEmProducaoDesde(item, true)
              },
              {
                header: "Empresa Emitente",
                cell: (item) => (
                  <div className="flex flex-col">
                    <span className="font-medium text-slate-900">{getEmpresaName(item.id_empresa)}</span>
                    <span className="text-xs text-slate-400">ID: {item.id_empresa}</span>
                  </div>
                )
              },
              {
                header: "Valor Total",
                cell: (item) => <span className="whitespace-nowrap text-base font-semibold text-slate-900">{formatCurrency(item.valor_total)}</span>,
                align: "right"
              },
              {
                header: "Tipo de cobrança",
                cell: (item) => <EtiquetaCobranca tipo={item.tipo_cobranca} />,
                align: "center"
              },
              {
                header: "Status do pedido",
                cell: (item) => <StatusDoPedido valor={item.status_interno} />,
                align: "center"
              },
              {
                header: "Ação",
                cell: (item) => (
                  <div className="ml-auto flex w-[12.5rem] flex-col items-stretch gap-2">
                    {canEmitNfe ? (
                      <button
                        type="button"
                        onClick={() => handleFaturarClick(item)}
                        disabled={isFaturando}
                        className={BOTAO_FILA_NFE}
                      >
                        <Play className="h-3.5 w-3.5" />
                        Emitir NF-e (produto)
                      </button>
                    ) : null}
                    {renderBotaoNfse(item)}
                    {renderBotaoMarcarEntregue(item)}
                    {/* Lado a lado, somando a largura dos botões de emitir; sozinho, fica à direita. */}
                    <div className="flex justify-end gap-2 [&>button:not(:only-child)]:flex-1 [&>button:not(:only-child)]:justify-center [&>button:not(:only-child)]:px-1">
                      {renderBotaoRemessaAntecipada(item)}
                      {renderBotaoFaturadoFora(item)}
                    </div>
                  </div>
                ),
                align: "right"
              }
            ]}
            renderCard={(item) => (
              <article
                key={`fila-nfe-card-${item.id}`}
                className="rounded-3xl border border-[#d7e5e8] bg-white p-5 shadow-sm space-y-4"
                data-retrabalho={item.isRetrabalho ? "sim" : undefined}
                style={item.isRetrabalho ? CONTORNO_RETRABALHO : undefined}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        data-numero-retrabalho={item.isRetrabalho ? "sim" : undefined}
                        className={`text-xs font-semibold px-2 py-0.5 bg-slate-100 rounded-lg ${item.isRetrabalho ? "text-[var(--retrabalho)]" : "text-slate-700"}`}
                      >
                        Pedido #{item.ref_origem.match(/\d+/)?.[0] || "-"}
                      </span>
                      {item.isRetrabalho ? <SeloRetrabalho idIntOriginal={item.retrabalhoOriginal} /> : null}
                      {item.os_ideal && (
                        <span className="text-xs text-slate-500 font-mono">OS: {item.os_ideal}</span>
                      )}
                    </div>
                    <div className="mt-2 flex flex-col items-start gap-1">
                      <ClienteComSocio
                        socio={item.socio_pagador_nome}
                        clienteNome={item.cliente_nome}
                        idCliente={item.id_cliente}
                      />
                      <SeloDeRemessa aviso={avisoDeRemessaDaLinha(item.id_int, leituraDosAvisosDeRemessa)} />
                      <SelosDeObservacao observacoes={observacoesDosPedidos.get(Number(item.id_int))} />
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Vendedor: {String(item.vendedor || "").trim() || "-"}
                    </p>
                  </div>
                  <span className="text-xs font-semibold px-2 py-0.5 bg-amber-50 text-amber-800 border border-amber-200 rounded-lg">
                    Pendente
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-sm text-slate-600">
                  <p>Empresa: <strong>{getEmpresaName(item.id_empresa)}</strong></p>
                  <p className="text-right">Valor: <strong>{formatCurrency(item.valor_total)}</strong></p>
                  <p>Data: {formatDate(item.created_at)}</p>
                </div>
                <div className="flex items-start justify-between gap-3 text-sm text-slate-600">
                  <span>Em produção desde</span>
                  <div className="[&>div]:items-end">{renderEmProducaoDesde(item)}</div>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                  <div className="mr-auto">{renderBotaoFaturadoFora(item)}</div>
                  {renderBotaoRemessaAntecipada(item)}
                  {renderBotaoMarcarEntregue(item)}
                  {renderBotaoNfse(item)}
                  {canEmitNfe && (
                    <button
                      type="button"
                      onClick={() => handleFaturarClick(item)}
                      disabled={isFaturando}
                      className={BOTAO_FILA_NFE}
                    >
                      <Play className="h-3.5 w-3.5" />
                      Emitir NF-e (produto)
                    </button>
                  )}
                </div>
              </article>
            )}
          />

          {/* NOTAS EM PROCESSO — sempre visivel, inclusive vazia.
              Nota que ainda nao virou documento fiscal nao e historico: ela
              esta em processo e precisa aparecer onde a operacao a resolve. A
              lista de PEDIDOS acima nao serve para isso — 11 das 16 notas de
              hoje nao tem pedido nela (avulsa, pedido de teste, pedido
              faturado fora, pedido ja escondido pela propria nota).

              Vem DEPOIS da lista de pedidos: o dia a dia do financeiro e
              faturar, e isso continua no topo da aba. Duas tabelas separadas,
              nunca linhas misturadas. */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b px-4 py-2">
              <h2 className="text-xl font-bold text-slate-900">
                Notas em processo ({notasEmProcesso.length})
              </h2>
              <span className="text-xs text-slate-500">
                Pendente, em erro ou processando — ainda nao sao documento fiscal.
              </span>
            </div>
            <ResponsiveList<NfeReadModel>
              items={notasEmProcesso}
              getKey={(item) => `nfe-processo-${item.id}`}
              isLoading={nfeData.isLoading}
              emptyTitle="Nenhuma nota em processo"
              emptyDescription="Toda nota criada ja virou documento fiscal. Nada preso aqui."
              columns={colunasDeNota}
              renderCard={cartaoDeNota}
            />
          </section>
        </div>
      ) : null}

      {/* Renderização da Fila NFS-e */}
      {false && false ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 rounded-3xl border border-[#d7e5e8] bg-white p-4 shadow-sm">
            <div className="relative">
              <input
                type="text"
                placeholder="Buscar fila por Ref, ID Cliente ou Nome..."
                value={nfseSearch}
                onChange={(e) => setNfseSearch(e.target.value)}
                className="w-full rounded-2xl border border-[#d7e5e8] bg-slate-50 px-4 py-3 text-sm text-slate-800 placeholder-slate-400 outline-none transition focus:border-[#0b2f4a] focus:bg-white"
              />
            </div>
            <div>
              <select
                value={nfseEmpresa}
                onChange={(e) => setFilter("nfse-emp", e.target.value as (typeof EMPRESAS_EMITENTES)[number])}
                className="w-full rounded-2xl border border-[#d7e5e8] bg-slate-50 px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-[#0b2f4a] focus:bg-white"
              >
                <option value="">Todas as Empresas Emitentes</option>
                <option value="1">INGRESSO IDEAL</option>
                <option value="2">BIRÔ IDEAL</option>
                <option value="3">E3 BRINDES</option>
              </select>
            </div>
          </div>

          <ResponsiveList<FaturavelOrigem>
            items={filteredFilaNfse}
            getKey={(item) => `fila-nfse-${item.id}`}
            isLoading={isLoading}
            emptyTitle="Nenhum serviço pendente"
            emptyDescription="Não há Ordens de Serviços liberadas para faturamento."
            columns={[
              {
                header: "Pedido",
                cell: (item) => {
                  const idInt = item.ref_origem.match(/\d+/)?.[0] || "-";
                  return (
                    <div className="flex flex-col">
                      <span className="font-medium text-slate-950">#{idInt}</span>
                      {item.os_ideal && (
                        <span className="text-xs text-slate-500 font-mono">OS: {item.os_ideal}</span>
                      )}
                    </div>
                  );
                }
              },
              {
                header: "Cliente / Tomador",
                cell: (item) => (
                  <div className="flex flex-col">
                    <span className="font-medium text-slate-950">{item.cliente_nome}</span>
                    <span className="text-xs text-slate-500">ID: {item.id_cliente}</span>
                  </div>
                )
              },
              {
                header: "Empresa Emitente",
                cell: (item) => (
                  <div className="flex flex-col">
                    <span className="font-medium text-slate-900">{getEmpresaName(item.id_empresa)}</span>
                    <span className="text-xs text-slate-400">ID: {item.id_empresa}</span>
                  </div>
                )
              },
              {
                header: "Valor Serviço",
                cell: (item) => formatCurrency(item.valor_total),
                align: "right"
              },
              {
                header: "Data Liberação",
                cell: (item) => formatDate(item.created_at),
                align: "center"
              },
              {
                header: "Ação",
                cell: (item) => (
                  canEmitNfse ? (
                    <button
                      type="button"
                      onClick={() => handleFaturarClick(item)}
                      disabled={isFaturando}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b2f4a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#061d2e] disabled:opacity-50 transition"
                    >
                      <Play className="h-3 w-3" />
                      Faturar
                    </button>
                  ) : null
                ),
                align: "right"
              }
            ]}
            renderCard={(item) => (
              <article key={`fila-nfse-card-${item.id}`} className="rounded-3xl border border-[#d7e5e8] bg-white p-5 shadow-sm space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold px-2 py-0.5 bg-slate-100 rounded-lg text-slate-700">
                        Pedido #{item.ref_origem.match(/\d+/)?.[0] || "-"}
                      </span>
                      {item.os_ideal && (
                        <span className="text-xs text-slate-500 font-mono">OS: {item.os_ideal}</span>
                      )}
                    </div>
                    <h3 className="mt-2 font-semibold text-slate-950">{item.cliente_nome}</h3>
                    <p className="text-xs text-slate-500">Cliente ID: {item.id_cliente}</p>
                  </div>
                  <span className="text-xs font-semibold px-2 py-0.5 bg-amber-50 text-amber-800 border border-amber-200 rounded-lg">
                    Pendente
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-sm text-slate-600">
                  <p>Empresa: <strong>{getEmpresaName(item.id_empresa)}</strong></p>
                  <p className="text-right">Valor: <strong>{formatCurrency(item.valor_total)}</strong></p>
                  <p>Data: {formatDate(item.created_at)}</p>
                </div>
                <div className="flex justify-end pt-2">
                  {canEmitNfse && (
                    <button
                      type="button"
                      onClick={() => handleFaturarClick(item)}
                      disabled={isFaturando}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b2f4a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#061d2e] disabled:opacity-50 transition"
                    >
                      <Play className="h-3 w-3" />
                      Faturar
                    </button>
                  )}
                </div>
              </article>
            )}
          />
        </div>
      ) : null}

      {/* Abas do Histórico: NF-e (Produtos) e NFS-e (Serviços) */}
      {activeTab === "HISTORICO_FISCAL" ? (
        <div role="tablist" aria-label="Tipo de nota do histórico" className="flex gap-2 overflow-x-auto rounded-3xl border border-[#d7e5e8] bg-white p-2 shadow-sm">
          {ABAS_HISTORICO.map((aba) => (
            <button
              key={aba}
              type="button"
              role="tab"
              aria-selected={historicoAba === aba}
              data-aba-historico={aba}
              onClick={() => setFilter("hist", aba)}
              className={`shrink-0 rounded-2xl px-5 py-2.5 text-sm font-semibold transition ${
                historicoAba === aba ? "bg-[#0b2f4a] text-white" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              {ROTULO_ABA_HISTORICO[aba]}
            </button>
          ))}
        </div>
      ) : null}

      {/* Renderização do Histórico NF-e */}
      {activeTab === "HISTORICO_FISCAL" && historicoAba === "nfe" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 rounded-3xl border border-[#d7e5e8] bg-white p-4 shadow-sm">
            <div className="relative">
              <input
                type="text"
                placeholder="Buscar por Nº Nota, Ref, ID ou Nome..."
                value={nfeSearch}
                onChange={(e) => setNfeSearch(e.target.value)}
                className="w-full rounded-2xl border border-[#d7e5e8] bg-slate-50 px-4 py-3 text-sm text-slate-800 placeholder-slate-400 outline-none transition focus:border-[#0b2f4a] focus:bg-white"
              />
            </div>
            <div>
              <select
                value={nfeEmpresa}
                onChange={(e) => setFilter("nfe-emp", e.target.value as (typeof EMPRESAS_EMITENTES)[number])}
                className="w-full rounded-2xl border border-[#d7e5e8] bg-slate-50 px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-[#0b2f4a] focus:bg-white"
              >
                <option value="">Todas as Empresas Emitentes</option>
                <option value="1">INGRESSO IDEAL</option>
                <option value="2">BIRÔ IDEAL</option>
                <option value="3">E3 BRINDES</option>
              </select>
            </div>
            <div>
              <select
                value={nfeStatus}
                onChange={(e) => setFilter("nfe-status", e.target.value as (typeof STATUS_NFE)[number])}
                className="w-full rounded-2xl border border-[#d7e5e8] bg-slate-50 px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-[#0b2f4a] focus:bg-white"
              >
                <option value="">Todos os Status</option>
                <option value="AUTORIZADA">Autorizada</option>
                <option value="CANCELADA">Cancelada</option>
              </select>
            </div>
          </div>

          <ResponsiveList<NfeReadModel>
            items={notasDoHistorico}
            getKey={(item) => `nfe-${item.id}`}
            isLoading={isLoading}
            emptyTitle="Nenhuma NF-e encontrada"
            emptyDescription="Nenhuma nota fiscal de produto registrada."
            columns={colunasDeNota}
            renderCard={cartaoDeNota}
          />
        </div>
      ) : null}

      {/* Renderização do Histórico NFS-e */}
      {activeTab === "HISTORICO_FISCAL" && historicoAba === "nfse" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 rounded-3xl border border-[#d7e5e8] bg-white p-4 shadow-sm">
            <div className="relative">
              <input
                type="text"
                placeholder="Nº, Ref, Pedido ou Cliente..."
                aria-label="Buscar NFS-e"
                value={nfseSearch}
                onChange={(e) => setNfseSearch(e.target.value)}
                className="w-full rounded-2xl border border-[#d7e5e8] bg-slate-50 px-4 py-3 text-sm text-slate-800 placeholder-slate-400 outline-none transition focus:border-[#0b2f4a] focus:bg-white"
              />
            </div>
            <div>
              <select
                value={nfseEmpresa}
                onChange={(e) => setFilter("nfse-emp", e.target.value as (typeof EMPRESAS_EMITENTES)[number])}
                className="w-full rounded-2xl border border-[#d7e5e8] bg-slate-50 px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-[#0b2f4a] focus:bg-white"
              >
                <option value="">Todas as Empresas Emitentes</option>
                <option value="1">INGRESSO IDEAL</option>
                <option value="2">BIRÔ IDEAL</option>
                <option value="3">E3 BRINDES</option>
              </select>
            </div>
            <div>
              <select
                value={nfseStatus}
                onChange={(e) => setFilter("nfse-status", e.target.value as (typeof STATUS_NFSE)[number])}
                className="w-full rounded-2xl border border-[#d7e5e8] bg-slate-50 px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-[#0b2f4a] focus:bg-white"
              >
                <option value="">Todos os Status</option>
                {STATUS_CONHECIDOS_NFSE.map((s) => (
                  <option key={s.valor} value={s.valor}>
                    {s.rotulo}
                  </option>
                ))}
                <option value={STATUS_EM_ANALISE}>Em análise</option>
              </select>
            </div>
            <div>
              <select
                id="nfse-filtro-ambiente"
                aria-label="Ambiente"
                value={nfseAmbiente}
                onChange={(e) => setFilter("nfse-amb", e.target.value as (typeof FILTRO_AMBIENTE_NFSE)[number])}
                className="w-full rounded-2xl border border-[#d7e5e8] bg-slate-50 px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-[#0b2f4a] focus:bg-white"
              >
                <option value="todos">Ambiente: Todos</option>
                <option value="producao">Produção</option>
                <option value="homologacao">Homologação</option>
              </select>
            </div>
          </div>

          <ResponsiveList<NfseReadModel>
            items={filteredNfseList}
            getKey={(item) => `nfse-${item.id}`}
            isLoading={isLoading}
            emptyTitle="Nenhuma NFS-e encontrada"
            emptyDescription="Nenhuma nota fiscal de serviço registrada."
            columns={[
              {
                header: "Nº NFS-e",
                cell: (item) => <span className="font-semibold text-slate-900">{item.numero_nfse ?? "****"}</span>,
                align: "center"
              },
              {
                header: "Referência",
                cell: (item) => <strong className="text-slate-950">{item.ref}</strong>
              },
              {
                header: "Status",
                cell: (item) => renderStatusNfse(item.status),
                align: "center"
              },
              {
                header: "Ambiente",
                cell: (item) => renderSeloDoAmbienteNfse(item.ambiente),
                align: "center"
              },
              {
                header: "Cliente / Tomador",
                cell: (item) => (
                  <div className="flex flex-col">
                    <span className="font-medium text-slate-950">{item.nome || item.fantasia || "Sem nome cadastrado"}</span>
                    <span className="text-xs text-slate-500">ID: {item.id_cliente}</span>
                  </div>
                )
              },
              {
                header: "Empresa Emitente",
                cell: (item) => (
                  <div className="flex flex-col">
                    <span className="font-medium text-slate-900">{getEmpresaName(item.id_empresa)}</span>
                    <span className="text-xs text-slate-400">ID: {item.id_empresa}</span>
                  </div>
                )
              },
              {
                header: "Valor Serviço",
                cell: (item) => formatCurrency(item.valor_servicos),
                align: "right"
              },
              {
                header: "Contas a Receber",
                cell: (item) => seloFinanceiroNfse(item) ?? <span className="text-slate-400 font-medium">-</span>,
                align: "center"
              },
              {
                header: "Data / Hora",
                cell: (item) => (
                  <div className="flex flex-col items-center">
                    <span>{formatDate(item.created_at)}</span>
                    <span className="text-xs text-slate-400">{formatTime(item.created_at)}</span>
                  </div>
                ),
                align: "center"
              },
              {
                header: "Ações",
                cell: (item) => <ActionsMenu items={getNfseActions(item)} />,
                align: "right"
              }
            ]}
            renderCard={(item) => (
              <article key={`nfse-card-${item.id}`} className="rounded-3xl border border-[#d7e5e8] bg-white p-5 shadow-sm space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold px-2 py-0.5 bg-slate-100 rounded-lg text-slate-700">
                        Nº {item.numero_nfse ?? "****"}
                      </span>
                      <span className="text-xs text-slate-500 font-medium">{item.ref}</span>
                    </div>
                    <h3 className="mt-2 font-semibold text-slate-950">{item.nome || item.fantasia || "Sem nome cadastrado"}</h3>
                    <p className="text-xs text-slate-500">Cliente ID: {item.id_cliente}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    {renderStatusNfse(item.status)}
                    {renderSeloDoAmbienteNfse(item.ambiente)}
                    {seloFinanceiroNfse(item)}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-sm text-slate-600">
                  <p>Empresa: <strong>{getEmpresaName(item.id_empresa)}</strong></p>
                  <p className="text-right">Valor: <strong>{formatCurrency(item.valor_servicos)}</strong></p>
                  <p>Data: {formatDate(item.created_at)} {formatTime(item.created_at)}</p>
                </div>
                <div className="flex justify-end pt-2">
                  <ActionsMenu items={getNfseActions(item)} label="Ações" />
                </div>
              </article>
            )}
          />
        </div>
      ) : null}

      {!isLoading ? (
        <section className="rounded-3xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-500 flex justify-between items-center">
          <span>Notas fiscais atualizadas.</span>
        </section>
      ) : null}

      {novaAvulsaAberta && (
      <NovaNotaAvulsaModal
        onFechar={() => setNovaAvulsaAberta(false)}
        onCriada={(idNota) => {
          setNovaAvulsaAberta(false);
          // Leva direto para a nota: os itens, a natureza e o transporte se
          // resolvem la, com as mesmas regras de qualquer outra.
          router.push(`/notas-fiscais/${idNota}`);
        }}
      />
      )}

      {/* O descarte de rascunho: some das duas listas, e não dá para desfazer. */}
      {descartePendente && (
        <ConfirmarAcaoModal
          titulo={`Descartar o rascunho ${descartePendente.ref}?`}
          descricao={
            `Este rascunho está em ${humanizeStatus(descartePendente.status)} e nunca foi transmitido.\n\n` +
            "Ele sai do Histórico e do caminho da Fila de Faturamento, junto com os itens e a parcela. " +
            "O pedido não é tocado: dá para faturar de novo depois, num rascunho novo."
          }
          detalhe="Não dá para desfazer. Nota já autorizada, cancelada ou com evento registrado o banco recusa apagar."
          rotuloConfirmar="Descartar rascunho"
          salvando={descartandoRef !== null}
          onConfirmar={() => {
            void confirmarDescarteDeRascunho();
          }}
          onClose={() => setDescartePendente(null)}
        />
      )}

      {/* A confirmação de segunda nota. O conteúdo é o mesmo texto de antes,
          montado por `textoDeConfirmacaoDeSegundaNota`; o que mudou foi a
          moldura, que deixou de ser o diálogo do navegador. */}
      {segundaNotaPendente && (
        <ConfirmarAcaoModal
          titulo={segundaNotaPendente.titulo}
          descricao={segundaNotaPendente.corpo}
          rotuloConfirmar={
            segundaNotaPendente.tipo === "VENDA" ? "Gerar outra nota de venda" : "Gerar nota de remessa"
          }
          salvando={false}
          onConfirmar={seguirComSegundaNota}
          onClose={() => setSegundaNotaPendente(null)}
        />
      )}

      {devolucaoDaVenda && (
        <DevolucaoVendaModal
          refVenda={devolucaoDaVenda}
          onClose={() => setDevolucaoDaVenda(null)}
          onCriada={(res) => {
            setDevolucaoDaVenda(null);
            showToast({
              type: "success",
              title: res.reaproveitado ? `Rascunho de devolução ${res.ref} já existia` : `Rascunho de devolução ${res.ref} criado`,
              description: "Revise os itens antes de emitir."
            });
            router.push(`/notas-fiscais/${res.id}`);
          }}
        />
      )}

      {conferenciaPendente && (
        <ConferenciaFaturamentoModal
          pedido={conferenciaPendente.pedido}
          resultado={conferenciaPendente.resultado}
          reconferindo={reconferindo}
          onFechar={() => setConferenciaPendente(null)}
          onIrPara={(rota) => {
            setConferenciaPendente(null);
            router.push(rota);
          }}
          onReconferir={async () => {
            setReconferindo(true);
            try {
              const resultado = await conferirFaturamento(conferenciaPendente.idInt);
              if (resultado.ok) {
                setConferenciaPendente(null);
                showToast({ type: "success", title: "Pendências resolvidas. Pode faturar." });
                return;
              }
              setConferenciaPendente({ ...conferenciaPendente, resultado });
            } finally {
              setReconferindo(false);
            }
          }}
        />
      )}

      {focusConfirmNote && (
        <EmissaoNfeModal
          key={focusConfirmNote.id}
          nota={focusConfirmNote}
          passoInicial={passoDoModal}
          onFechar={() => setFocusConfirmNote(null)}
          recarregar={async () => {
            const atualizado = await nfeData.refresh();
            return atualizado?.nfeList?.find((n) => n.ref === focusConfirmNote.ref) ?? null;
          }}
          onAbrirNota={(idNota) => {
            setFocusConfirmNote(null);
            router.push(`/notas-fiscais/${idNota}`);
          }}
        />
      )}

      {/* Lançamento em contas a receber: PrepararBoletosModal, o mesmo do
          Registro de Recebíveis. A `key` pela ref garante que as parcelas de
          uma nota não vazem para a próxima abertura. */}
      {lancamentoNfe && (
        <PrepararBoletosModal
          key={lancamentoNfe.origem.ref}
          isOpen
          onClose={() => setLancamentoNfe(null)}
          cobranca={lancamentoNfe.cobranca}
          origemNfe={lancamentoNfe.origem}
          onSuccess={(extReference) => {
            void refreshFinanceiroStatusForRef(extReference);
          }}
        />
      )}

      {/* NFS-e faturada: mesma janela, pela porta da cobranca (sem origemNfe). */}
      {lancamentoNfse && (
        <PrepararBoletosModal
          key={lancamentoNfse.ref}
          isOpen
          onClose={() => {
            atualizarFinanceiroDoPedidoNfse(lancamentoNfse.idInt);
            setLancamentoNfse(null);
          }}
          cobranca={lancamentoNfse.cobranca}
          condicaoInicial={lancamentoNfse.condicao ?? undefined}
          onSuccess={() => {
            atualizarFinanceiroDoPedidoNfse(lancamentoNfse.idInt);
          }}
        />
      )}

      {revisaoNfse && (
        <RevisarGeracaoBancariaModal
          isOpen
          onClose={() => {
            atualizarFinanceiroDoPedidoNfse(Number(revisaoNfse.id_int));
            setRevisaoNfse(null);
          }}
          extReference={revisaoNfse.ref}
          nomeCliente={revisaoNfse.nome || revisaoNfse.fantasia || undefined}
          valorTotalNf={revisaoNfse.valor_servicos}
          idInt={Number(revisaoNfse.id_int) || undefined}
          onSaveSuccess={() => atualizarFinanceiroDoPedidoNfse(Number(revisaoNfse.id_int))}
        />
      )}


      {/* Modal de Revisão e Edição de Boletos */}
      <RevisarGeracaoBancariaModal
        isOpen={reviewModalOpen}
        onClose={() => setReviewModalOpen(false)}
        extReference={selectedNfeForReview?.ref || ""}
        nomeCliente={selectedNfeForReview?.nome || selectedNfeForReview?.fantasia || undefined}
        valorTotalNf={selectedNfeForReview?.valor_total_nf}
        idInt={selectedNfeForReview?.id_int || undefined}
        onSaveSuccess={() => {
          if (selectedNfeForReview) {
            void refreshFinanceiroStatusForRef(selectedNfeForReview.ref);
          }
        }}
      />

      {/* Modal de Carta de Correção (CCe) */}
      {cceModalOpen && cceNote && (
        <div className="fixed inset-0 z-[10000] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-100 max-w-md w-full overflow-hidden flex flex-col transform transition-all scale-100 animate-in fade-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="px-6 py-5 flex items-center justify-between border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">Carta de Correção (CCe)</h3>
              <button
                type="button"
                onClick={() => setCceModalOpen(false)}
                className="p-1.5 hover:bg-slate-100 rounded-xl transition text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {/* Content */}
            <div className="px-6 py-6 space-y-4">
              <p className="text-xs text-slate-500 leading-normal font-sans">
                Digite o texto de correção para a nota <strong className="font-mono text-slate-700">{cceNote.ref}</strong> (mínimo 15 caracteres).
              </p>
              <textarea
                value={cceText}
                onChange={(e) => setCceText(e.target.value)}
                disabled={cceLoading}
                className="w-full h-32 p-3 text-xs rounded-xl border border-slate-200 bg-white focus:border-[#0b2f4a] outline-none resize-none font-sans"
                placeholder="Exemplo: Correção do endereço de entrega para Rua das Flores, 123..."
              />
              {cceText.trim().length < 15 && cceText.trim().length > 0 && (
                <p className="text-[11px] text-amber-600 font-medium font-sans">
                  Faltam {15 - cceText.trim().length} caracteres para atingir o mínimo de 15.
                </p>
              )}
            </div>
            {/* Footer */}
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end items-center gap-3">
              <button
                type="button"
                onClick={() => setCceModalOpen(false)}
                disabled={cceLoading}
                className="px-4 py-2 text-xs font-bold text-slate-500 hover:text-slate-800 transition rounded-xl font-sans"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSendCce}
                disabled={cceLoading || cceText.trim().length < 15}
                className="px-5 py-2.5 text-xs font-bold text-white bg-[#0b2f4a] hover:bg-[#061d2e] disabled:opacity-50 rounded-xl shadow-sm transition flex items-center justify-center gap-1.5 min-w-[120px] font-sans"
              >
                {cceLoading ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Enviando...
                  </>
                ) : (
                  "Enviar CCe"
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Cancelamento */}
      {cancelModalOpen && (cancelNoteNfe || cancelNoteNfse) && (
        <div className="fixed inset-0 z-[10000] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-100 max-w-md w-full overflow-hidden flex flex-col transform transition-all scale-100 animate-in fade-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="px-6 py-5 flex items-center justify-between border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">
                Cancelar {cancelNoteNfe ? "NF-e" : "NFS-e"}
              </h3>
              <button
                type="button"
                onClick={() => setCancelModalOpen(false)}
                className="p-1.5 hover:bg-slate-100 rounded-xl transition text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {/* Content */}
            <div className="px-6 py-6 space-y-4">
              <p className="text-xs text-slate-500 leading-normal font-sans">
                Informe a justificativa de cancelamento para a nota <strong className="font-mono text-slate-700">{(cancelNoteNfe || cancelNoteNfse)?.ref}</strong> (mínimo 15 caracteres).
              </p>
              <textarea
                value={cancelJustificativa}
                onChange={(e) => setCancelJustificativa(e.target.value)}
                disabled={cancelLoading}
                className="w-full h-32 p-3 text-xs rounded-xl border border-slate-200 bg-white focus:border-[#0b2f4a] outline-none resize-none font-sans"
                placeholder="Exemplo: Duplicidade na emissão ou desistência da venda do serviço..."
              />
              {cancelJustificativa.trim().length < 15 && cancelJustificativa.trim().length > 0 && (
                <p className="text-[11px] text-amber-600 font-medium font-sans">
                  Faltam {15 - cancelJustificativa.trim().length} caracteres para atingir o mínimo de 15.
                </p>
              )}
            </div>
            {/* Footer */}
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end items-center gap-3">
              <button
                type="button"
                onClick={() => setCancelModalOpen(false)}
                disabled={cancelLoading}
                className="px-4 py-2 text-xs font-bold text-slate-500 hover:text-slate-800 transition rounded-xl font-sans"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSendCancel}
                disabled={cancelLoading || cancelJustificativa.trim().length < 15}
                className="px-5 py-2.5 text-xs font-bold text-white bg-red-650 hover:bg-red-700 disabled:opacity-50 rounded-xl shadow-sm transition flex items-center justify-center gap-1.5 min-w-[120px] font-sans"
              >
                {cancelLoading ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Cancelando...
                  </>
                ) : (
                  "Confirmar"
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cancelamento fora do prazo: só explica. Nenhuma chamada à Focus. */}
      {cancelForaDoPrazo && (
        <div className="fixed inset-0 z-[10000] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-100 max-w-md w-full overflow-hidden flex flex-col">
            <div className="px-6 py-5 flex items-center justify-between border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">Cancelamento indisponível</h3>
              <button
                type="button"
                onClick={() => setCancelForaDoPrazo(null)}
                className="p-1.5 hover:bg-slate-100 rounded-xl transition text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="px-6 py-6 space-y-3">
              <p className="text-xs text-slate-500 font-sans">
                Nota <strong className="font-mono text-slate-700">{cancelForaDoPrazo.ref}</strong>
              </p>
              <p className="text-sm text-slate-700 leading-relaxed font-sans">{cancelForaDoPrazo.mensagem}</p>
            </div>
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => setCancelForaDoPrazo(null)}
                className="px-5 py-2.5 text-xs font-bold text-white bg-[#0b2f4a] hover:opacity-90 rounded-xl shadow-sm transition font-sans"
              >
                Entendi
              </button>
            </div>
          </div>
        </div>
      )}

      {filaParaMarcarFora !== null && (
        <MarcarNotaSistemaAntigoModal
          idInt={filaParaMarcarFora}
          salvando={marcandoFaturadoForaId !== null}
          onConfirmar={(numero, observacao) => void confirmarMarcarFaturadoFora(numero, observacao)}
          onFechar={() => setFilaParaMarcarFora(null)}
        />
      )}

      {filaParaMarcarEntregue && (
        <MarcarEntregueModal
          isOpen
          propostaId={Number(filaParaMarcarEntregue.id_int)}
          daFilaSemProducao={String(filaParaMarcarEntregue.status_interno || "").trim().toUpperCase() === "REVISAO ATENDENTE"}
          isSubmitting={marcandoEntregueNaFila}
          onClose={() => setFilaParaMarcarEntregue(null)}
          onConfirm={() => void confirmarMarcarEntregueNaFila()}
        />
      )}
    </div>
  );
}
