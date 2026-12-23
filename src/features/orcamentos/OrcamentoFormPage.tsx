"use client";

import Link from "next/link";
import Image from "next/image";
import type { ReactNode } from "react";
import { Fragment, useMemo, useState, useEffect, useRef, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useUrlFilters } from "@/hooks/useUrlFilters";
import { codecs } from "@/lib/url-state";
import { Copy, Search, Trash2, X, Edit2, AlertTriangle, AlertOctagon, Check, ExternalLink, Paperclip, Truck } from "lucide-react";
import { EnviarOrcamentoChatGuru } from "@/features/orcamentos/components/EnviarOrcamentoChatGuru";
import { useAppToast } from "@/components/common/AppToast";
import { ContactEditModal } from "@/features/orcamentos/components/ContactEditModal";
import { CampoObservacaoNotaFiscal } from "@/features/orcamentos/components/CampoObservacaoNotaFiscal";
import { PedidoModelosTab, type AcoesDaAbaPedido } from "@/features/orcamentos/components/PedidoModelosTab";
import { copiarLinkPagamentoExterno } from "@/features/area-cliente/lib/copiar-link-pagamento";
import {
  checklistVisivel,
  pendenciasDoLoteParaArtes,
  produtoTemCoresParaEscolher
} from "@/features/orcamentos/lib/checklist-lote";
import { useCoresDeProducao } from "@/features/orcamentos/hooks/useCoresDeProducao";
import { listChecklistDeProdutos } from "@/features/produtos/services/produto-boletim-campos.service";
import { ArtesTab, type BriefingArtesDraft } from "@/features/orcamentos/components/ArtesTab";
import { ContatosDoPedido, useConversaDaArte } from "./components/ArtesCompradorCard";
import { ProductSearchSelector } from "@/features/orcamentos/components/ProductSearchSelector";
import { LiberarFaturadoModal } from "@/features/orcamentos/components/LiberarFaturadoModal";
import { PropostaChatPanel } from "@/features/orcamentos/components/PropostaChatPanel";
import { PedidoDoSiteQuadro } from "@/features/orcamentos/components/PedidoDoSiteQuadro";
import { validarStatusProposta } from "@/features/orcamentos/services/status-shadow.service";
import {
  avaliarEdicaoFaturado,
  avaliarElegibilidadeFaturado,
  type CobrancaParaFaturado,
  type TituloParaFaturado
} from "@/features/orcamentos/services/faturado-editavel";
import { listarTitulosDaProposta } from "@/features/orcamentos/services/faturado-titulos.service";
import { PageHeader } from "@/components/common/PageHeader";
import { TituloNumeroCliente } from "@/components/common/TituloNumeroCliente";
import { StatusBadge } from "@/components/common/StatusBadge";
import { useAuth } from "@/features/auth/AuthProvider";
import { getSupabaseClient } from "@/lib/supabase/client";
import type { Cadastro, CadastroContato, CadastroEndereco } from "@/features/cadastros/types";
import { formatDocument } from "@/lib/formatters/document";
import { normalizarTipoContribuinte, OPCOES_TIPO_CONTRIBUINTE } from "@/lib/fiscal/tipo-contribuinte";
import { hasPermissao } from "@/features/auth/usuarios.service";
import type {
  Proposta,
  PropostaFormState,
  PropostaItem,
  TipoDescontoProposta,
  DadosFreteManual,
  PropostaFrete,
  PedidoModeloState
} from "@/features/orcamentos/types";
import {
  buildPropostaInformalText,
  propostaDispensaArte,
  resumirEnderecoDoOrcamento,
  type DestinoDoResumo
} from "@/features/orcamentos/orcamento-utils";
import { formatCurrency, parseCurrencyBR, formatCurrencyWithoutPrefix } from "@/lib/formatters/currency";
import { formatWeightFromGrams } from "@/lib/formatters/weight";
import { mockCompanies } from "@/lib/mocks/empresas.mock";
import {
  calculateItemSubtotal,
  calculateItemWeight,
  calculateResumo,
  pesoDivergeDaCotacao,
  createFretesMock,
  createItemFromProduto,
  formatVariacoesItem,
  getClienteBonusPercent,
  getClienteVendedorPadrao,
  novoItemId,
  sortEnderecosPorPrioridade
} from "@/features/orcamentos/orcamento-utils";
import { bonusDaEdicao } from "@/features/orcamentos/lib/bonus-da-proposta";
import { motivoDaExclusaoRecusada } from "@/features/orcamentos/lib/motivo-exclusao-produto";
import { bonusPercentDosItens, resumoNoCentavo } from "@/features/orcamentos/lib/total-no-centavo";
import { contatosDaEdicao } from "@/features/orcamentos/lib/contato-da-edicao";
import { contatosParaEscolher, primeiroContatoAtivo } from "@/features/cadastros/lib/contatos-ativos";
import { CampoCargoContato } from "@/features/cadastros/components/CampoCargoContato";
import { createCadastroContatos, getCadastrosReadOnlyList, getCadastroCompleto } from "@/features/cadastros/services/cadastros.service";
import { gravarContatoNovoNoCadastro, type DependenciasContatoNovo } from "@/features/orcamentos/lib/contato-novo-no-cadastro";
import { listProdutos } from "@/features/produtos/services/produtos.service";
import { listProdutoVariacaoVinculos } from "@/features/produtos/services/produto-variacoes.service";
import { idEmpresaDoPdf } from "@/features/orcamentos/lib/empresa-pdf";
import { saveProposta, listVendedoresReais, insertEnderecoProposta, salvarEnderecoDeEntregaDaProposta, contarOutrosPedidosNoEndereco, updatePropostaFiscalDados, registrarMensagemSistemaProposta, gerarPDFProposta, retirarPropostaDaProducao, type UsuarioVendedor } from "@/features/orcamentos/services/orcamentos.service";
import { ActionsMenu } from "@/components/common/ActionsMenu";
import { classificarTransporte } from "@/features/orcamentos/lib/transporte-categoria";
import { useGlobalChat } from "@/features/chat/context/GlobalChatContext";
import { salvarBriefingArtes } from "@/features/pedidos/services/pedidos-artes.service";
import { useOrcamentoDetail } from "@/features/orcamentos/hooks/useOrcamentoDetail";
import { composeStatusEmArte } from "@/features/orcamentos/mappers";
import {
  TITULO_DO_ESTADO_DE_EDICAO,
  estadoDeEdicaoDaProposta,
  tomDoStatusDoCabecalho
} from "@/features/orcamentos/lib/estado-de-edicao";
import { buscarStatusArteDaProposta, classeDoStatusArte } from "@/features/orcamentos/services/status-arte-lista.service";
import { solicitarCotacaoSedex, solicitarCotacaoAzulCargo, solicitarCotacaoTransportadoras, solicitarCotacaoVeppo } from "@/features/orcamentos/services/frete.service";
import { rotuloMargemAzul } from "@/features/orcamentos/lib/cotacao-azul";
import { fontesQueNaoCotaram, type ResultadoDaFonte } from "@/features/orcamentos/lib/cotacao-sem-valor";
import { idIntParaCorteVeppo, rotuloMargemVeppo } from "@/features/orcamentos/lib/cotacao-veppo";
import { rotuloDaMargem } from "@/features/orcamentos/lib/config-frete";
import {
  resolverTransportadoraParceira,
  transportadoraPrecisaCorrecao,
  vinculoPeloCardEscolhido
} from "@/features/orcamentos/lib/transportadoras-parceiras";
import { PermissionGuard } from "@/components/common/PermissionGuard";
import { TrocarAbonandoPanel } from "./components/TrocarAbonandoPanel";
import { PERMISSAO_TROCAR_ABONANDO, transportadoraDoUltimoAbono } from "@/features/expedicao/lib/abono-frete";
import {
  aplicarModalidadeNosFretes,
  exigeCotacaoEscolhida,
  faltaTransportadoraEmFob,
  LABEL_MODALIDADE,
  MODALIDADES_ORCAMENTO,
  modalidadeCobraFrete,
  AVISO_TROCA_FRETE_APOS_LIBERACAO,
  estaNaFaseDeOrcamento,
  freteSeRecalculaNaGravacao,
  nomeTransportadoraCadastro,
  valorFreteEfetivo
} from "@/features/orcamentos/lib/modalidade-frete";
import { contarModelosCopiados, copiaLevouCabecalho, montarAvisoDaCopia } from "@/features/orcamentos/lib/aviso-copia";
import { useDuplicarProposta } from "@/features/orcamentos/hooks/useDuplicarProposta";
import { useAcoesDaListaNaProposta } from "@/features/orcamentos/hooks/useAcoesDaListaNaProposta";
import { box10Expandido, boxEstaNaLateral } from "@/features/orcamentos/lib/boxes-da-lateral";
import { RetirarProducaoModal } from "@/features/orcamentos/components/RetirarProducaoModal";
import { EnviarFilaFaturamentoModal } from "@/features/orcamentos/components/EnviarFilaFaturamentoModal";
import { podeVerEnviarParaFila } from "@/features/orcamentos/lib/enviar-fila-faturamento";
import { deveAvisarNotaDivergente, valoresMudaram, type NotaViva, type ValoresDoPedido } from "@/features/orcamentos/lib/nota-x-pedido";
import { NotaDivergenteModal } from "@/features/orcamentos/components/NotaDivergenteModal";
import {
  consultarNotasVivasDoPedido,
  registrarSalvoComNotaDivergente
} from "@/features/orcamentos/services/nota-do-pedido.client";
import { consultarEntregueAjustavel, type ConsultaEntregueAjustavel } from "@/features/orcamentos/services/entregue-ajustavel.client";
import { MotivoPedidoEntregueModal } from "@/features/orcamentos/components/MotivoPedidoEntregueModal";
import { enviarPedidoParaFilaPeloServidor } from "@/features/orcamentos/services/enviar-fila-faturamento.service";
import { podeVerRetirarDaProducao } from "@/features/orcamentos/lib/retirar-producao";
import { useNotasQueImpedemDevolucao } from "@/features/orcamentos/hooks/useNotasQueImpedemDevolucao";
import { cepExibicao, semTraco, textoDoEndereco } from "@/features/orcamentos/lib/campos-do-endereco";
import { CartaoEndereco } from "@/features/orcamentos/components/CartaoEndereco";
import { FreteManualModal } from "@/features/orcamentos/components/FreteManualModal";
import { fetchComSessao } from "@/lib/supabase/sessao";
import { cardDoFreteManual, textoNumeroCotacao } from "@/features/orcamentos/lib/frete-manual";
import { cepsDivergem, formatarCep } from "@/features/orcamentos/lib/cep-da-cotacao";
import { barreiraNfAutorizada, barreirasDaTrocaDeFrete } from "@/features/expedicao/services/corrigir-frete-simulacao";
import {
  aplicarValorDigitado,
  atualizarCotadoDoDigitado,
  ehFreteManual,
  freteTravadoPeloCard,
  limparValorDigitadoForaDe,
  marcarComoCotacao,
  podeRemoverFreteManual,
  preservadoSemCotacao,
  reaplicarValorDigitadoDoCliente,
  removerFreteManualDaLista,
  recotacaoAutomaticaDoEscolhido,
  semValorDigitado,
  valorDigitadoDoCliente,
  valorTravadoPeloCard
} from "@/features/orcamentos/lib/origem-frete";
import { origemExibida, tituloDoCardFrete } from "@/features/orcamentos/lib/rotulo-card-frete";
import { avisoDaDiferencaNaTela, salvarItemSoNaTela, salvarSemMudancaEmPropostaPaga } from "@/features/orcamentos/lib/salvar-item-paga";
import {
  MENSAGEM_DESCONTO_DA_GERENCIA,
  assinaturaDeValor,
  conferirDescontoDaGerencia,
  temDescontoGeral,
  type AssinaturaDeValor
} from "@/features/orcamentos/lib/desconto-da-gerencia";
import { verificarPermissaoServerSide } from "@/lib/auth/verificar-permissao";
import {
  CATEGORIAS_DECLARAVEIS,
  categoriaDoServico,
  LABEL_CATEGORIA_FRETE,
  type CategoriaFrete
} from "@/features/orcamentos/lib/categoria-frete";
import { getTransportadoras } from "@/features/nfe/services/nfe.service";
import type { Produto } from "@/features/produtos/types";
import { useCobrancas } from "@/features/cobrancas/CobrancasProvider";
import { PropostaCobrancaPanel } from "@/features/cobrancas/PropostaCobrancaPanel";
import {
  DocumentoRecebedorFields,
  type ResultadoValidacaoRecebedor
} from "@/features/cadastros/components/DocumentoRecebedorFields";
import { DiferencaFinanceiraModal } from "@/features/orcamentos/components/DiferencaFinanceiraModal";
import { FreteComplementarCard } from "@/features/orcamentos/components/FreteComplementarCard";
import { AcompanharPedidoCard } from "@/features/orcamentos/components/AcompanharPedidoCard";
import { ReenviosDoFreteCard } from "@/features/orcamentos/components/ReenviosDoFreteCard";
import { cardEhDoReenvio, foiDevolvido, useReenviosDoPedido } from "@/features/orcamentos/hooks/useReenviosDoPedido";
import { TarefasDoPedido } from "@/features/tarefas/components/TarefasDoPedido";
import { SocioPagadorInline, type SocioConfirmado } from "@/features/orcamentos/components/SocioPagadorInline";
import type { AcaoFinanceiraDiferenca } from "@/features/cobrancas/types";
import { MENSAGEM_PEDIDO_ENTREGUE, statusEhEntregue } from "@/features/orcamentos/services/pedido-entregue";
import {
  calcularValorPagoConfirmado,
  calcularDiferencaFinanceira
} from "@/features/cobrancas/cobrancas-utils";
import {
  getSaldoContaCorrente
} from "@/features/cobrancas/services/movimento-credito.service";

// Imposicao (app externo Ideal Imposition): abre o pedido correspondente a
// proposta. So existe destino quando a proposta ja tem numero (id_int) — em
// proposta nova o botao nao e exibido.
const IMPOSITION_BASE_URL = "https://imposition.ai-ideal.com.br";
const IMPOSITION_ICON_SRC = "/logos/ideal-icone.png";

const removeAccents = (str: string): string => {
  return str.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
};

const normalizeName = (val: string | undefined | null) => {
  if (!val) return "";
  return val.trim().toLowerCase().replace(/\s+/g, " ");
};

const normalizeFreteKey = (f: { transportadora: string; servico: string }): string => {
  let trans = removeAccents(f.transportadora || "")
    .toUpperCase()
    .trim()
    .replace(/\s+/g, " ");

  // Remover termos genéricos como "TRANSPORTADORA", "TRANS.", "TRANSP."
  trans = trans
    .replace(/\bTRANSPORTADORA\b/g, "")
    .replace(/\bTRANS\.\b/g, "")
    .replace(/\bTRANSP\.\b/g, "")
    .replace(/\bTRANS\b/g, "")
    .replace(/\bTRANSP\b/g, "")
    .trim()
    .replace(/\s+/g, " ");

  let serv = removeAccents(f.servico || "")
    .toUpperCase()
    .trim()
    .replace(/\s+/g, " ");

  // Quando serviço for igual ou contido no nome da transportadora, não usar serviço como diferenciador.
  if (trans.includes(serv) || serv.includes(trans)) {
    serv = "";
  }

  return `${trans}|${serv}`.trim();
};

/** Rótulo da margem do card ("+15%"): a gravada no card; sem ela, a regra de antes. */
function rotuloMargemDoCard(frete: PropostaFrete): string | null {
  if (typeof frete.margemPercentual === "number") return rotuloDaMargem(frete.margemPercentual);
  return frete.transportadora === "Azul Cargo" ? rotuloMargemAzul(frete.servico) : rotuloMargemVeppo();
}

const areFreightsEqual = (f1: PropostaFrete, f2: PropostaFrete) => {
  return normalizeFreteKey(f1) === normalizeFreteKey(f2);
};

const getStableFreightKey = (f: PropostaFrete): string => {
  return normalizeFreteKey(f);
};

/** SEDEX (Correios) — modalidade padrão de novas cotações. */
const isSedexFrete = (f: PropostaFrete): boolean => {
  const alvo = removeAccents(`${f.transportadora || ""} ${f.servico || ""}`).toUpperCase();
  return alvo.includes("SEDEX");
};

/**
 * Opção pré-selecionada de uma cotação nova: SEDEX quando disponível,
 * senão a primeira da lista (comportamento anterior).
 */
const escolherFretePadrao = (fretes: PropostaFrete[]): PropostaFrete | undefined => {
  return fretes.find(isSedexFrete) ?? fretes[0];
};

type OrcamentoFormPageProps = {
  mode: "new" | "edit";
  idInt?: number;
  proposta?: Proposta;
};

type ContactDraft = Pick<CadastroContato, "nome" | "cargo" | "whatsapp" | "email">;
type AddressDraft = Omit<CadastroEndereco, "id">;

const inputClass =
  "w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-[#0f9f9a] focus:ring-4 focus:ring-[#dff8f6]";


function normalize(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function getDestinationKey(
  clienteNaoCadastrado: boolean,
  cepLivre: string | undefined,
  cidadeLivre: string | undefined,
  ufLivre: string | undefined,
  nomeClienteLivre: string | undefined,
  enderecoId: string | undefined,
  currentAddress: { cep?: string; cidade?: string; uf?: string } | undefined
): string {
  if (clienteNaoCadastrado) {
    const cep = cepLivre ? cepLivre.replace(/\D/g, "") : "";
    const city = cidadeLivre ? normalizeName(cidadeLivre) : "";
    const uf = ufLivre ? ufLivre.toLowerCase().trim() : "";
    const name = nomeClienteLivre ? normalizeName(nomeClienteLivre) : "";
    return `free_${cep}_${city}_${uf}_${name}`;
  } else {
    const cep = currentAddress?.cep ? currentAddress.cep.replace(/\D/g, "") : "";
    const city = currentAddress?.cidade ? normalizeName(currentAddress.cidade) : "";
    const uf = currentAddress?.uf ? currentAddress.uf.toLowerCase().trim() : "";
    // O frete depende do lugar, nao do registro: com CEP, trocar de endereco no
    // mesmo CEP, cidade e UF nao recota nem desfaz o frete escolhido. Importa desde
    // 23/12/2026, quando corrigir o recebedor de um endereco compartilhado passou a
    // criar outro registro.
    const addrId = cep ? "" : enderecoId || "";
    return `db_${addrId}_${cep}_${city}_${uf}`;
  }
}

function getItensKey(itens: PropostaItem[]): string {
  return (itens || []).map((it) => {
    const varStr = (it.variacoesEscolhidas || [])
      .map((v) => v.id_variacao)
      .sort((a, b) => a - b)
      .join(",");
    return `${it.id_produto}:${it.quantidade}:${varStr}`;
  }).join("|");
}

function getShipmentKey(
  pesoTotal: number,
  volumes: number,
  itens: PropostaItem[]
): string {
  return `${pesoTotal.toFixed(3)}_${volumes}_${getItensKey(itens)}`;
}

/**
 * Abas do editor. O parâmetro conserva o nome legado `tab`, porque links
 * antigos (e o retorno da resolução de pendência) já apontam para ele.
 * "geral" é o padrão e, por isso, não aparece na URL.
 */
const ABAS_EDITOR = [
  "geral",
  "produtos",
  "fretes",
  "pagamentos",
  "artes",
  "pedido",
  "producao",
  "boletim",
  "historico"
] as const;

/** Aviso de salvamento que precisa sobreviver ao recarregamento da página. */
const CHAVE_AVISO_POS_SALVAMENTO = "orcamento:aviso-pos-salvamento";

/** Lista rápida com modelo não gravado: sair da aba ou da página descarta. */
const MENSAGEM_LOTES_NAO_GRAVADOS =
  "Há modelos não gravados na lista rápida da aba Pedido. Sair e descartar as alterações? Para manter, cancele e use Salvar alterações.";

type AvisoPosSalvamento = {
  title: string;
  description?: string;
  type: "success" | "info" | "warning";
};

function lerAvisoPosSalvamento(): AvisoPosSalvamento | null {
  try {
    const bruto = sessionStorage.getItem(CHAVE_AVISO_POS_SALVAMENTO);
    if (!bruto) return null;
    sessionStorage.removeItem(CHAVE_AVISO_POS_SALVAMENTO);
    const aviso = JSON.parse(bruto) as AvisoPosSalvamento;
    return aviso && typeof aviso.title === "string" ? aviso : null;
  } catch {
    return null;
  }
}

/**
 * O bônus de tabela especial que vale no formulário — `bonusDaEdicao`, a mesma
 * regra que o salvar grava:
 *   proposta com pagamento confirmado → CONGELADA: o percentual gravado na
 *   linha TABELA_ESPECIAL (sem linha, 0), mesmo que o bônus do cliente mude ou
 *   o cliente seja trocado;
 *   proposta aberta ou nova → o bônus vigente do cliente escolhido.
 */
function bonusDoFormulario(proposta: Proposta | undefined, cliente: Cadastro | null | undefined): number {
  if (proposta?.pagamentoConfirmado === true) {
    return bonusDaEdicao({ congelada: true, percentualDaLinha: proposta.bonusTabelaEspecial, bonusDoCliente: 0 });
  }
  if (!cliente) return 0;
  return bonusDaEdicao({ congelada: false, percentualDaLinha: null, bonusDoCliente: getClienteBonusPercent(cliente) });
}

export function OrcamentoFormPage({ mode, idInt, proposta }: OrcamentoFormPageProps) {
  const { getCobrancasByProposta } = useCobrancas();
  const targetIdInt = idInt ?? proposta?.id_int;

  if (mode === "edit" && !proposta && idInt) {
    return <OrcamentoFormLoader idInt={idInt} />;
  }

  return <OrcamentoFormInner mode={mode} proposta={proposta} />;
}

/**
 * Teto de espera do snapshot do guard de alterações. Passado esse tempo o
 * snapshot é tirado mesmo com carregamento pendente — o guard nunca pode ficar
 * desligado por causa de uma requisição travada.
 */
const TEMPO_MAXIMO_ESPERA_SNAPSHOT_MS = 8000;
const INTERVALO_VERIFICACAO_SNAPSHOT_MS = 150;

function OrcamentoFormLoader({ idInt }: { idInt: number }) {
  const { proposta, loading, error, reload } = useOrcamentoDetail(idInt);

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="text-center space-y-2">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#0b2f4a] border-t-transparent mx-auto"></div>
          <p className="text-slate-500 font-semibold text-sm">Carregando dados do orçamento...</p>
        </div>
      </div>
    );
  }

  if (error || !proposta) {
    return (
      <div className="rounded-3xl border border-red-200 bg-red-50 p-6 text-center max-w-lg mx-auto mt-12 space-y-4">
        <h2 className="text-lg font-bold text-red-800">Falha ao carregar orçamento</h2>
        <p className="text-sm text-red-600">{error || "Não foi possível carregar a proposta para edição."}</p>
        <div className="pt-2">
          <Link
            href="/orcamentos"
            className="inline-flex items-center gap-2 rounded-2xl bg-[#0b2f4a] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#123f61]"
          >
            Voltar para a lista
          </Link>
        </div>
      </div>
    );
  }

  return <OrcamentoFormInner mode="edit" proposta={proposta} onReload={reload} />;
}

function OrcamentoFormInner({ mode, proposta, onReload }: { mode: "new" | "edit"; proposta?: Proposta; onReload?: (silent?: boolean) => void }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast } = useAppToast();
  // "Duplicar proposta": modal Duplicacao ou Retrabalho (19/10/2026), ponto unico.
  const { pedirDuplicacao, duplicando, modalDuplicar } = useDuplicarProposta();
  const { user } = useAuth();
  const { getCobrancasByProposta } = useCobrancas();

  const canAlterarVendedor = Boolean(
    user?.isSuperAdmin ||
    user?.isAdmin ||
    user?.isGerente ||
    hasPermissao(user, "propostas.alterar_vendedor") || // Legado V1
    hasPermissao(user, "propostas.edit_vendedor")       // V2.1
  );

  const canEditarDescontoGeral = Boolean(
    user?.isSuperAdmin ||
    user?.isAdmin ||
    user?.isGerente ||
    hasPermissao(user, "propostas.desconto_geral")
  );

  // Edição manual de "Valor Unitário (R$)" e "Fixo (R$)" do item.
  // Regra de negócio: apenas ADM/Admin e SuperAdmin (não inclui Gerente/vendedor).
  // Além de habilitar os inputs, controla o repricing automático em recalculateItem:
  // usuários sem permissão continuam tendo o preço reaplicado (produto/tabela do cliente).
  const canEditarValoresItem = Boolean(
    user?.isSuperAdmin ||
    user?.isAdmin
  );

  // — Permissões do fluxo de edição de proposta paga —
  const canEditarPropostaPaga = Boolean(
    user?.isSuperAdmin ||
    hasPermissao(user, "propostas.editar_paga")
  );
  // Permissão estreita do financeiro: libera SÓ a proposta cuja cobrança é
  // faturada a vencer (dinheiro ainda não recebido). Quem já pode editar
  // proposta paga naturalmente também pode este caso, que é mais brando.
  const canEditarFaturado = Boolean(
    canEditarPropostaPaga ||
    hasPermissao(user, "propostas.editar_faturado")
  );
  const canBonificar = Boolean(
    user?.isSuperAdmin ||
    hasPermissao(user, "financeiro.bonificar")
  );
  const canDevolver = Boolean(
    user?.isSuperAdmin ||
    hasPermissao(user, "financeiro.devolver")
  );
  const canDebitoFuturo = Boolean(
    user?.isSuperAdmin ||
    hasPermissao(user, "financeiro.debito_futuro")
  );
  const canUsarCredito = Boolean(
    user?.isSuperAdmin ||
    hasPermissao(user, "credito.usar")
  );
  void canUsarCredito;     // reservado para fluxo de nova proposta

  useEffect(() => {
    if (user) {
      console.log("[Auditoria Homologação Fase 4.1] Formulário de Proposta:", {
        usuario: user.email || user.name || `ID: ${user.id}`,
        permissoesAvaliadas: {
          "propostas.alterar_vendedor": canAlterarVendedor,
          "propostas.desconto_geral": canEditarDescontoGeral
        }
      });
    }
  }, [user, canAlterarVendedor, canEditarDescontoGeral]);

  // Catalog state from Supabase
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [loadingProdutos, setLoadingProdutos] = useState(true);
  const [deleteProductConfirmOpen, setDeleteProductConfirmOpen] = useState(false);
  const [consolidarConfirmOpen, setConsolidarConfirmOpen] = useState(false);
  const [isConsolidating, setIsConsolidating] = useState(false);
  const [deletingProductId, setDeletingProductId] = useState<string | null>(null);
  const [isDeletingProduct, setIsDeletingProduct] = useState(false);
  type EditTabType = (typeof ABAS_EDITOR)[number];

  // A aba vive na URL, nos dois sentidos: o link define qual abre, e trocar de
  // aba atualiza o endereço. Aba desconhecida cai em "geral".
  const abaSchema = useMemo(
    () => ({ tab: { codec: codecs.enumOf(ABAS_EDITOR), default: "geral" as const } }),
    []
  );
  const { filters: filtrosAba, setFilter: setFiltroAba } = useUrlFilters(abaSchema);
  const activeFormTab: EditTabType = filtrosAba.tab;
  const setActiveFormTab = useCallback(
    (aba: EditTabType) => {
      setFiltroAba("tab", aba);
    },
    [setFiltroAba]
  );

  const [form, setForm] = useState<PropostaFormState>(() => createInitialState(proposta));

  /**
   * Confirma o salvamento e recarrega a página no mesmo lugar.
   *
   * Substitui o antigo modal "Proposta Salva!" com três destinos: salvar não é
   * uma bifurcação, é o fim da tarefa. O recarregamento é o que o botão
   * "Salvar e ficar" já fazia — traz cobranças, status e modelos frescos, que
   * um refresh só do estado local não alcança.
   *
   * O aviso viaja pelo sessionStorage porque o recarregamento mataria um toast
   * disparado agora; assim ele aparece na página já atualizada.
   */
  const concluirSalvamentoERecarregar = useCallback((aviso: AvisoPosSalvamento) => {
    try {
      sessionStorage.setItem(CHAVE_AVISO_POS_SALVAMENTO, JSON.stringify(aviso));
    } catch {
      // Aba anônima ou storage cheio: perde-se o aviso, não o recarregamento.
    }
    saindoIntencionalmenteRef.current = true;
    window.location.reload();
  }, []);

  useEffect(() => {
    const aviso = lerAvisoPosSalvamento();
    if (!aviso) return;
    // Adiado um tick: toast é estado, e disparar direto no corpo do efeito
    // encadeia render. Também deixa o aviso entrar depois da primeira pintura.
    const timer = setTimeout(() => showToast(aviso), 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * Carregamentos de inicialização que ainda vão escrever no `form` depois da
   * montagem: modelos do pedido, engine de status e variações dos itens.
   * Enquanto houver algum pendente o snapshot do guard de alterações não é
   * tirado — antes ele era congelado num timer fixo de 600ms e qualquer um
   * desses retornos chegando depois deixava o formulário "sujo" sem o usuário
   * ter tocado em nada, o que fazia a aba Pagamentos exigir salvar a cada
   * tentativa de gerar cobrança.
   */
  const inicializacoesPendentes = useRef(0);

  // Espelho do form para o efeito de captura do snapshot, que roda uma vez só:
  // sem isso ele enxergaria o form da primeira renderização.
  const formRef = useRef(form);
  formRef.current = form;

  /**
   * Modelos que vieram do "Duplicar proposta" — os que carregam a marca
   * "Cópia do pedido #X" na observação de arte. Fica FORA do `form` de
   * propósito: é só leitura para o aviso da cópia, e dentro do `form` entraria
   * no retrato do guard de alterações.
   */
  const [modelosCopiados, setModelosCopiados] = useState(0);

  /** "Entendi" no aviso da cópia: a dispensa fica guardada neste navegador. */
  const chaveAvisoDaCopia = proposta?.id_int ? `vibe:aviso-copia:${proposta.id_int}` : null;
  // Lido uma vez, na montagem: este formulário só monta no navegador, depois
  // de a proposta carregar (`OrcamentoFormLoader`), e não troca de proposta.
  const [avisoDaCopiaDispensado, setAvisoDaCopiaDispensado] = useState(() => {
    if (!chaveAvisoDaCopia || typeof window === "undefined") return false;
    try {
      return window.localStorage.getItem(chaveAvisoDaCopia) === "1";
    } catch {
      // Aba anônima ou storage bloqueado: o aviso só não é lembrado.
      return false;
    }
  });
  function dispensarAvisoDaCopia() {
    setAvisoDaCopiaDispensado(true);
    if (!chaveAvisoDaCopia) return;
    try {
      window.localStorage.setItem(chaveAvisoDaCopia, "1");
    } catch {
      // Sem storage o aviso volta na próxima abertura, e só.
    }
  }

  const loadModelos = useCallback(async () => {
    if (proposta?.id_int && form.id_int !== "NOVO") {
      const client = getSupabaseClient();
      if (!client) return;
      inicializacoesPendentes.current += 1;
      try {
      const { data } = await client
          .from("pedidos_modelos")
          .select("*")
          .eq("id_int", proposta.id_int)
          .order("ordem", { ascending: true })
          .order("created_at", { ascending: true })
          .order("id", { ascending: true });
        
        if (data) {
          const modelos: PedidoModeloState[] = data.map((m: any) => ({
            id: Number(m.id),
            isPersisted: true,
            id_produto_proposta_origem: m.id_produto_proposta_origem !== null ? Number(m.id_produto_proposta_origem) : null,
            nome_modelo: String(m.nome_modelo || ""),
            padrao: m.padrao as string | null,
            quantidade: Number(m.quantidade || 0),
            tipo_numeracao: m.tipo_numeracao as string | null,
            numeracao_inicio: m.numeracao_inicio !== null ? Number(m.numeracao_inicio) : null,
            numeracao_fim: m.numeracao_fim !== null ? Number(m.numeracao_fim) : null,
            verso_tipo: m.verso_tipo as string | null,
            status_arte: String(m.status_arte || "PENDENTE"),
            status_producao: String(m.status_producao || "PENDENTE"),
            amostra_arte_base64: m.amostra_arte_base64 ? String(m.amostra_arte_base64) : null,
            verso_amostra_arte_base64: m.verso_amostra_arte_base64 ? String(m.verso_amostra_arte_base64) : null,
            variacoes_texto: m.variacoes_texto !== null && m.variacoes_texto !== undefined ? String(m.variacoes_texto) : null,
            ordem: Number(m.ordem || 0),
            gabarito_operacional: m.gabarito_operacional as string | null,
            bloco: m.bloco as string | null,
            Q_CAM: m.Q_CAM !== null && m.Q_CAM !== undefined ? Number(m.Q_CAM) : null,
            L_CAM: m.L_CAM !== null && m.L_CAM !== undefined ? Number(m.L_CAM) : null,
            C_INI: m.C_INI !== null && m.C_INI !== undefined ? Number(m.C_INI) : null,
            // Mapa de Teatro: só os ids e o nome. A revisão e o retrato ficam
            // no banco — a tela não precisa deles e não os regrava.
            mapa_teatro_id: m.mapa_teatro_id ? String(m.mapa_teatro_id) : null,
            mapa_teatro_setor_id: m.mapa_teatro_setor_id ? String(m.mapa_teatro_setor_id) : null,
            mapa_teatro_nome: m.mapa_teatro_id ? String(m.mapa_teatro_snapshot?.mapa?.nome ?? "") || null : null,
          }));
          setForm((prev) => ({ ...prev, pedidosModelos: modelos }));
          setModelosCopiados(
            contarModelosCopiados(data.map((m: { observacao_arte?: string | null }) => m.observacao_arte))
          );
        }
      } finally {
        inicializacoesPendentes.current -= 1;
      }
    }
  }, [proposta?.id_int, form.id_int]);

  useEffect(() => {
    loadModelos();
  }, [loadModelos]);

  // Sincronização automática do status via Engine Oficial
  useEffect(() => {
    let mounted = true;

    async function checkAndSyncStatus() {
      if (!proposta?.id_int || form.id_int === "NOVO") return;
      inicializacoesPendentes.current += 1;
      try {

      // Executa a engine com o status_interno atual do form
      const diagnostic = await validarStatusProposta(proposta.id_int, !!form.isAvulso, form.status);
      
      // Update emArte state even if status didn't change
      if (mounted && diagnostic) {
        setForm(prev => ({ ...prev, emArte: diagnostic.emArte }));
      }

      if (mounted && diagnostic && diagnostic.mudariaStatus) {
        try {
          const client = getSupabaseClient();
          if (!client) return;
          const { data: { session } } = await client.auth.getSession();
          
          const response = await fetch('/api/orcamentos/sync-status', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${session?.access_token || ''}`
            },
            body: JSON.stringify({ idInt: Number(proposta.id_int) })
          });

          const result = await response.json();
          
          if (result.success && mounted) {
            setForm(prev => ({ ...prev, status: diagnostic.statusRecomendado as any, emArte: diagnostic.emArte }));
            showToast({ 
              type: "success", 
              title: "Status Atualizado", 
              description: `O status foi atualizado automaticamente pela Engine para ${diagnostic.statusRecomendado}.` 
            });
          } else if (!result.success) {
            console.warn("Auto-sync de status falhou:", result.errorMessage);
          }
        } catch (err) {
          console.error("Erro ao sincronizar status automaticamente:", err);
        }
        }
      } finally {
        inicializacoesPendentes.current -= 1;
      }
    }

    checkAndSyncStatus();

    return () => {
      mounted = false;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [proposta?.id_int]); // Executa apenas no carregamento da proposta


  // Inclui o contato gravado na proposta quando ele não é do cadastro — ver
  // `contatosDaEdicao`. O `contatoId` inicial (createInitialState) usa a mesma regra.
  // Contato inativo fica fora da escolha, menos o que a proposta já usa (lib/contatos-ativos).
  const [proposalContacts, setProposalContacts] = useState<CadastroContato[]>(() => {
    if (!proposta) return [];
    const daEdicao = contatosDaEdicao(proposta.cliente.contatos ?? [], proposta.contato?.id ?? "", proposta.contatoGravado, proposta.id_int);
    return contatosParaEscolher(daEdicao.contatos, daEdicao.contatoId);
  });
  const [proposalAddresses, setProposalAddresses] = useState<CadastroEndereco[]>(() => {
    if (proposta?.cliente?.enderecos && proposta.cliente.enderecos.length > 0) return proposta.cliente.enderecos;
    return [];
  });
  const [cliente, setCliente] = useState<Cadastro | null>(() => proposta?.cliente ?? null);
  const shouldShowRest = mode !== "new" || cliente !== null || form.clienteNaoCadastrado;

  // — Estado do modal de diferença financeira (obrigatório) —
  type DiferencaModalState = {
    isOpen: boolean;
    idInt: number;
    idCliente: number;
    idPendencia: number | null; // criado pela API editar-paga
    nomeCliente: string;
    valorPagoConfirmado: number;
    novoTotal: number;
    diferenca: number;
    /** Callback de conclusão após resolver a diferença */
    onResolve: (tipoAcao?: string) => void;
  };
  const [diferencaModal, setDiferencaModal] = useState<DiferencaModalState | null>(null);

  // Abre automaticamente o modal de criação de cobrança ao entrar na aba Pagamentos
  // logo após registrar um débito complementar ("Registrar débito e gerar a cobrança").
  const [autoAbrirCobranca, setAutoAbrirCobranca] = useState(false);
  useEffect(() => {
    if (autoAbrirCobranca && activeFormTab === "pagamentos") {
      // O painel já leu defaultModalOpen no mount; zeramos o flag para não reabrir
      // em visitas futuras à aba.
      const t = setTimeout(() => setAutoAbrirCobranca(false), 0);
      return () => clearTimeout(t);
    }
  }, [autoAbrirCobranca, activeFormTab]);

  // — Status da arte (pedidos_artes.status), para o selo do cabeçalho —
  const [statusArte, setStatusArte] = useState<string | null>(null);

  useEffect(() => {
    if (!proposta?.id_int) return;
    let ativo = true;
    buscarStatusArteDaProposta(Number(proposta.id_int))
      .then((valor) => {
        if (ativo) setStatusArte(valor);
      })
      .catch(() => {
        if (ativo) setStatusArte(null);
      });
    return () => {
      ativo = false;
    };
  }, [proposta?.id_int]);

  // — Pendência de revisão financeira aberta (detectada ao carregar a proposta) —
  const [pendenciaRevisaoAberta, setPendenciaRevisaoAberta] = useState<{
    id: number;
    descricao: string;
  } | null>(null);

  useEffect(() => {
    if (mode !== "edit" || !proposta?.id_int || !hasActiveCobranca || !canEditarPropostaPaga) return;
    // Verificar pendência ABERTA/PARCIALMENTE_RESOLVIDA de Conta Corrente
    // (public.conta_corrente_pendencias — fora do domínio de propostas_pendencias)
    import("@/features/cobrancas/services/conta-corrente.service")
      .then(({ listPendenciasByProposta }) => listPendenciasByProposta(proposta.id_int))
      .then((pendenciasCC) => {
        const aberta = pendenciasCC.find(p => p.status === "ABERTA" || p.status === "PARCIALMENTE_RESOLVIDA");
        if (aberta) {
          const valorPendente = Math.round((aberta.valor_saldo + aberta.valor_reservado) * 100) / 100;
          setPendenciaRevisaoAberta({
            id: aberta.id,
            descricao: `Diferença pendente: R$ ${valorPendente.toFixed(2).replace(".", ",")} (${aberta.direcao === "FAVOR_CLIENTE" ? "a favor do cliente" : "a favor da empresa"}). Motivo: ${aberta.motivo}.`,
          });
        } else {
          setPendenciaRevisaoAberta(null);
        }
      })
      .catch(() => setPendenciaRevisaoAberta(null));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [proposta?.id_int, mode]);

  // — Títulos do Contas a Receber ligados a esta proposta —
  // Precisam ser conhecidos antes de qualquer edição de proposta faturada: são
  // eles que a avaliação usa para barrar título quitado e para montar a lista
  // do modal de confirmação.
  //
  // `null` = ainda não lidos, ou a leitura falhou. Não é o mesmo que "não tem
  // título": tratar falha de leitura como lista vazia liberaria a edição de
  // uma proposta cujo título pode estar quitado. Enquanto for null o caminho
  // do faturado fica fechado.
  const [titulosDaProposta, setTitulosDaProposta] = useState<TituloParaFaturado[] | null>(null);

  useEffect(() => {
    if (mode !== "edit" || !proposta?.id_int) return;
    let ativo = true;
    void listarTitulosDaProposta(proposta.id_int).then((titulos) => {
      if (ativo) setTitulosDaProposta(titulos);
    });
    return () => {
      ativo = false;
    };
  }, [proposta?.id_int, mode]);

  // Pedido ENTREGUE com valor ajustável (23/11/2026, lib/entregue-ajustavel):
  // sem nota, sem título e sem valor recebido, quem tem Editar Proposta Paga ou
  // Editar Faturado edita, com motivo. Lido do banco pelo servidor; `null` =
  // não lido ou falhou, e a trava do entregue continua. O editar-paga reconfere.
  const [entregueAjustavel, setEntregueAjustavel] = useState<ConsultaEntregueAjustavel | null>(null);
  useEffect(() => {
    if (mode !== "edit" || !proposta?.id_int || !statusEhEntregue(proposta?.status_interno)) return;
    let ativo = true;
    void consultarEntregueAjustavel(proposta.id_int).then((r) => {
      if (ativo) setEntregueAjustavel(r);
    });
    return () => {
      ativo = false;
    };
  }, [proposta?.id_int, proposta?.status_interno, mode]);
  /** Motivo digitado para salvar o pedido entregue; vale para UMA ida ao editar-paga. */
  const motivoEntregueRef = useRef<string | null>(null);
  const [pedirMotivoEntregue, setPedirMotivoEntregue] = useState<{ opcoes: { faturadoConfirmado?: boolean; permanecerNaTela?: boolean; lotesJaGravados?: boolean } } | null>(null);

  // Dados do modal de confirmação da edição faturada; null = modal fechado.
  const [liberarFaturado, setLiberarFaturado] = useState<{
    faturadoId: string;
    titulos: TituloParaFaturado[];
    valorAtual: number;
    valorNovo: number;
    valorOutrasCobrancas: number;
  } | null>(null);

  // Reabertura automática do modal de resolução via query string (retomada da listagem)
  useEffect(() => {
    if (
      searchParams?.get("resolver-pendencia") === "true" &&
      pendenciaRevisaoAberta &&
      proposta?.id_int &&
      proposta.resumo
    ) {
      const cobrs = getCobrancasByProposta(proposta.id_int) || [];
      if (cobrs.length > 0) {
        const valorPago = calcularValorPagoConfirmado(cobrs);
        const novoTotal = proposta.resumo.valorTotal;
        const diff = calcularDiferencaFinanceira(novoTotal, valorPago);

        setDiferencaModal({
          isOpen: true,
          idInt: proposta.id_int,
          idCliente: proposta.cliente?.idCliente ?? 0,
          idPendencia: pendenciaRevisaoAberta.id,
          nomeCliente: proposta.cliente?.nome ?? "Cliente",
          valorPagoConfirmado: valorPago,
          novoTotal,
          diferenca: diff,
          onResolve: (tipoAcao?: string) => {
            setPendenciaRevisaoAberta(null);
            if (tipoAcao === "DEBITO_PENDENTE_COBRANCA") {
              setActiveFormTab("pagamentos");
              setAutoAbrirCobranca(true);
            }
          },
        });

        // Limpar a query string de forma segura e silenciosa
        const url = new URL(window.location.href);
        url.searchParams.delete("resolver-pendencia");
        window.history.replaceState({}, "", url.toString());
      }
    }
    // `setActiveFormTab` acompanha a query, a mesma origem de `searchParams`:
    // entra nas dependências sem criar disparo novo deste efeito.
  }, [searchParams, pendenciaRevisaoAberta, proposta, getCobrancasByProposta, setActiveFormTab]);

  /**
   * Cliente pré-selecionado por `?id_cliente=` — usado por quem cria a proposta
   * de DENTRO do detalhe de um cadastro, onde o cliente já é conhecido.
   *
   * Só vale em `mode === "new"` e só quando o parâmetro vem na URL: sem ele,
   * absolutamente nada muda e os demais caminhos continuam pedindo o cliente.
   *
   * Chama `selectCliente`, a MESMA função do clique manual na busca — de
   * propósito. Ela é quem carrega endereços, contatos, vendedor padrão, empresa
   * padrão e recalcula os itens pelo bônus do cliente. Um atalho que preenchesse
   * só `form.clienteId` deixaria a proposta pela metade e divergiria do caminho
   * normal na primeira mudança que alguém fizesse lá. Nenhuma validação é
   * pulada: o campo continua editável e tudo que roda na seleção manual roda
   * aqui também.
   *
   * O `ref` trava em uma execução: `searchParams` muda quando outra parte da
   * tela mexe na query, e repetir a seleção sobrescreveria o que o usuário já
   * tivesse preenchido.
   */
  const clientePreSelecionadoRef = useRef(false);
  useEffect(() => {
    if (mode !== "new" || clientePreSelecionadoRef.current) return;

    const bruto = searchParams?.get("id_cliente");
    const idCliente = Number(bruto);
    if (!bruto || !Number.isFinite(idCliente) || idCliente <= 0) return;

    clientePreSelecionadoRef.current = true;

    /**
     * Entra na conta de `inicializacoesPendentes`: o snapshot que decide se o
     * formulário está "alterado" espera as escritas de abertura terminarem. Sem
     * isto, a seleção chegaria DEPOIS do snapshot e a proposta abriria já suja —
     * o usuário levaria o aviso de alterações não salvas sem ter tocado em nada.
     */
    inicializacoesPendentes.current += 1;

    void (async () => {
      try {
        const { cadastro } = await getCadastroCompleto(idCliente);
        if (!cadastro) {
          // Cadastro inexistente ou sem acesso: a proposta abre normalmente e o
          // usuário escolhe o cliente na mão. Nunca trava a tela.
          showToast({
            type: "warning",
            title: "Cadastro não encontrado",
            description: `Não foi possível carregar o cadastro #${idCliente}. Selecione o cliente manualmente.`
          });
          return;
        }
        await selectCliente(cadastro);
      } catch (err) {
        console.error("[OrcamentoFormPage] Falha ao pré-selecionar o cliente da URL:", err);
        showToast({
          type: "warning",
          title: "Cliente não pré-selecionado",
          description: "Escolha o cliente manualmente para continuar."
        });
      } finally {
        inicializacoesPendentes.current -= 1;
      }
    })();
    // `selectCliente` e `showToast` são estáveis dentro do ciclo de vida da tela
    // e o `ref` já garante execução única — incluí-las só reintroduziria o risco
    // de reexecutar e apagar o que o usuário digitou.
  }, [mode, searchParams]); // eslint-disable-line react-hooks/exhaustive-deps

  // — Histórico de movimentos financeiros da proposta —
  const [historicoMovimentos, setHistoricoMovimentos] = useState<any[]>([]);
  const [loadingHistorico, setLoadingHistorico] = useState(false);

  useEffect(() => {
    if (activeFormTab === "historico" && proposta?.id_int && form.id_int !== "NOVO") {
      setLoadingHistorico(true);
      const client = getSupabaseClient();
      if (client) {
        (async () => {
          try {
            const { data, error } = await client
              .from("movimento_credito")
              .select("*")
              .eq("id_int", proposta.id_int)
              .order("created_at", { ascending: true }); // Ordenação cronológica linear ascendente
            if (!error && data) {
              setHistoricoMovimentos(data);
            }
          } catch (e) {
            console.error("Erro ao obter historico de movimentos:", e);
          } finally {
            setLoadingHistorico(false);
          }
        })();
      } else {
        setLoadingHistorico(false);
      }
    }
  }, [activeFormTab, proposta?.id_int, form.id_int]);

  // — Saldo de conta corrente do cliente selecionado (com sinal) —
  // saldoCredito (>=0): crédito disponível para aplicar em pagamento (banner existente).
  // saldoDevedor (>=0): valor em aberto quando o cliente está devedor (novo lembrete).
  const [saldoCredito, setSaldoCredito] = useState<number>(0);
  const [saldoDevedor, setSaldoDevedor] = useState<number>(0);

  // Lembrete de débito é informativo — visível a quem edita a proposta, sem gate
  // de permissão de crédito (o objetivo é lembrar o vendedor, não liberar consumo).
  const fetchSaldoCredito = useCallback(async () => {
    if (!cliente?.idCliente) {
      setSaldoCredito(0);
      setSaldoDevedor(0);
      return;
    }
    try {
      const saldoReal = await getSaldoContaCorrente(cliente.idCliente);
      setSaldoCredito(canUsarCredito ? Math.max(0, saldoReal) : 0);
      setSaldoDevedor(saldoReal < 0 ? Math.round(Math.abs(saldoReal) * 100) / 100 : 0);
    } catch (e) {
      setSaldoCredito(0);
      setSaldoDevedor(0);
    }
  }, [cliente?.idCliente, canUsarCredito]);

  useEffect(() => {
    fetchSaldoCredito();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cliente?.idCliente, form.clienteId]);

  const [openItemIds, setOpenItemIds] = useState<Record<string, boolean>>({});
  /** Item cuja linha está sendo gravada pelo "Salvar item" — trava o botão contra clique duplo. */
  const [savingItemId, setSavingItemId] = useState<string | null>(null);
  /**
   * Trava de gravação do item, em ref e não em estado: o blur do campo e o
   * clique em "Salvar item" chegam no mesmo instante (o clique no botão tira
   * o foco do campo), e um estado ainda não teria sido renderizado quando o
   * segundo chegasse. Com a ref, o segundo pedido enxerga o primeiro em voo.
   */
  const itemEmGravacaoRef = useRef<string | null>(null);
  /** Itens cujo "Salvar item" chegou durante um salvamento automático: fecham ao terminar. */
  const fecharAoTerminarRef = useRef<Set<string>>(new Set());
  /**
   * Produto recém-incluído no orçamento: o cursor vai direto para a Quantidade,
   * que é sempre o primeiro campo a preencher. Só na inclusão — ao editar um
   * item já existente o foco fica onde o vendedor clicou.
   */
  const [itemNovoParaFocar, setItemNovoParaFocar] = useState<string | null>(null);
  const [duplicateProductPrompt, setDuplicateProductPrompt] = useState<{
    productId: string;
    nomeProduto: string;
    idProduto: number;
    existingItemId: string;
    totalLinhas: number;
  } | null>(null);
  const [clientSearch, setClientSearch] = useState(() => proposta?.cliente ? `${proposta.cliente.idCliente} - ${proposta.cliente.nome}` : (mode === "new" ? "#" : ""));
  const [showClientResults, setShowClientResults] = useState(false);
  const [clientResults, setClientResults] = useState<Cadastro[]>([]);
  /** Por id_cliente: o campo que trouxe o cliente (telefone, WhatsApp ou e-mail). */
  const [acertosDaBuscaCliente, setAcertosDaBuscaCliente] = useState<Record<number, string>>({});
  const [isSearchingClients, setIsSearchingClients] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [showArtesBlockModal, setShowArtesBlockModal] = useState<{ nome: string; faltam: string[] }[] | null>(null);
  /** Aba Orçamento: exibe os itens removidos (inativos), com o Restaurar. */
  const [mostrarRemovidos, setMostrarRemovidos] = useState(false);
  const qtdItensRemovidos = form.itens.filter((it) => it.statusItem === "CANCELADO").length;
  /**
   * Itens a produzir: o removido (`status_item = CANCELADO`, inativação lógica)
   * não vai para a aba Pedido nem para a trava "Modelos incompletos" da aba Artes.
   */
  const itensAtivos = useMemo(() => form.itens.filter((it) => it.statusItem !== "CANCELADO"), [form.itens]);

  /**
   * Checklist do boletim dos produtos da proposta, para a trava "Modelos
   * incompletos" da aba Artes não cobrar campo que o card não mostra. Produto
   * ausente do mapa (sem checklist, ou leitura que falhou) = cobrança de sempre.
   */
  const [checklistPorProduto, setChecklistPorProduto] = useState<Map<number, string[]>>(new Map());
  /** Formatos e cores do cadastro de produção: dizem se o produto tem cor de papel para escolher. */
  const coresDeProducao = useCoresDeProducao();
  const idsProdutoDosItens = form.itens
    .map((it) => Number(it.id_produto))
    .filter((id) => Number.isInteger(id) && id > 0)
    .sort((a, b) => a - b)
    .join(",");

  useEffect(() => {
    const ids = idsProdutoDosItens.split(",").map(Number).filter((id) => Number.isInteger(id) && id > 0);
    if (ids.length === 0) return;
    let ativo = true;
    void (async () => {
      const mapa = await listChecklistDeProdutos(ids);
      if (ativo) setChecklistPorProduto(mapa as Map<number, string[]>);
    })();
    return () => {
      ativo = false;
    };
  }, [idsProdutoDosItens]);
  const [cepLivreLoading, setCepLivreLoading] = useState(false);
  const [errorFields, setErrorFields] = useState<string[]>([]);
  const [isContactModalOpen, setIsContactModalOpen] = useState(false);
  const [isAddressModalOpen, setIsAddressModalOpen] = useState(false);
  const [addressModalMode, setAddressModalMode] = useState<"create" | "edit">("create");
  const [editingAddressId, setEditingAddressId] = useState<string | null>(null);
  /**
   * O QUE O MODAL ACABOU DE GRAVAR, por id de endereco (19/09/2026).
   *
   * O bloco 5 monta a lista de tres fontes — o endereco gravado na proposta
   * (`proposta.enderecoEntrega`, uma foto tirada no carregamento da pagina),
   * os enderecos do cliente e os do pagador. Regravar so uma delas deixava a
   * tela mostrando o nome antigo: a foto da proposta entra primeiro e tapa a
   * versao nova, e o endereco do pagador nem era atualizado. Sem saber de qual
   * fonte veio o card, `combinedAddresses` aplica por cima o que a gravacao
   * devolveu. Vale so enquanto a tela esta aberta; o banco ja tem o valor.
   */
  const [enderecosRegravados, setEnderecosRegravados] = useState<Record<string, CadastroEndereco>>({});
  /**
   * Outros pedidos em aberto que entregam no endereço aberto para edição.
   *
   * Guarda O ENDEREÇO junto com o número. Sem isso seria preciso zerar o estado
   * ao abrir o modal — um `setState` no corpo do efeito, que o eslint barra com
   * razão: ele renderiza duas vezes. Com o id ao lado, contagem de outro
   * endereço simplesmente não casa e a tela trata como "ainda contando".
   */
  const [usosDoEnderecoEditado, setUsosDoEnderecoEditado] = useState<{ idEndereco: string; total: number } | null>(null);
  const [pendingEnderecoSelection, setPendingEnderecoSelection] = useState<string | null>(null);
  const [contactDraft, setContactDraft] = useState<ContactDraft>({ nome: "", cargo: "", whatsapp: "", email: "" });
  const [editingContactId, setEditingContactId] = useState<string | null>(null);
  const [editContactDraft, setEditContactDraft] = useState<ContactDraft>({ nome: "", cargo: "", whatsapp: "", email: "" });
  const [addressDraft, setAddressDraft] = useState<AddressDraft>({
    tipo: "entrega",
    cep: "",
    endereco: "",
    numero: "",
    bairro: "",
    cidade: "",
    uf: "",
    complemento: "",
    recebedor: "",
    cpfRecebedor: ""
  });
  const [isSavingAddress, setIsSavingAddress] = useState(false);

  const [isQuotingSedex, setIsQuotingSedex] = useState(false);
  const [isQuotingAzul, setIsQuotingAzul] = useState(false);
  const [isQuotingTransp, setIsQuotingTransp] = useState(false);
  const [isQuotingVeppo, setIsQuotingVeppo] = useState(false);
  /** Fontes que não cotaram na última cotação (lib/cotacao-sem-valor, 11/11/2026). */
  const [fretesNaoCotados, setFretesNaoCotados] = useState<string[]>([]);
  const [compradorAddresses, setCompradorAddresses] = useState<CadastroEndereco[]>([]);
  /**
   * Cadastro COMPLETO do pagador quando ele e um vinculo (05/09/2026).
   *
   * E o MESMO resultado da chamada que ja monta `compradorAddresses` no efeito
   * abaixo — ate aqui ela guardava so `enderecos` e descartava o resto. O
   * painel do card 4 precisa de IE, contribuinte e e-mail do pagador, entao o
   * resultado passa a ser guardado inteiro. ZERO consultas novas: nenhuma
   * chamada foi acrescentada nem mudou de momento.
   */
  const [compradorCadastro, setCompradorCadastro] = useState<Cadastro | null>(null);
  const [loadingCompradorAddresses, setLoadingCompradorAddresses] = useState(false);
  const [lastDestinationKey, setLastDestinationKey] = useState<string>(() => {
    if (!proposta) return "";
    const isNaoCadastrado = proposta.clienteNaoCadastrado ?? (proposta.cliente ? (proposta.cliente.idCliente === null || proposta.cliente.idCliente === undefined || Number(proposta.cliente.idCliente) === 0) : false);
    const cepLivre = isNaoCadastrado ? (proposta.enderecoEntrega?.cep ?? "") : "";
    const cidadeLivre = isNaoCadastrado ? (proposta.enderecoEntrega?.cidade ?? "") : "";
    const ufLivre = isNaoCadastrado ? (proposta.enderecoEntrega?.uf ?? "") : "";
    const nomeClienteLivre = isNaoCadastrado ? (proposta.cliente?.nome ?? "") : "";
    const enderecoId = isNaoCadastrado ? "" : (proposta.enderecoEntrega?.id ?? "");
    return getDestinationKey(
      isNaoCadastrado,
      cepLivre,
      cidadeLivre,
      ufLivre,
      nomeClienteLivre,
      enderecoId,
      proposta.enderecoEntrega
    );
  });

  const [lastShipmentKey, setLastShipmentKey] = useState<string>(() => {
    if (!proposta) return "";
    const w = proposta.resumo.pesoTotal;
    const v = Math.max(1, Math.ceil(w / 14500));
    return getShipmentKey(w, v, proposta.itens);
  });
  /**
   * Valor cobrado em CIF, enquanto digitado. `null` = o campo mostra o frete
   * efetivo. Substitui o modal do "+ Frete manual" (23/09/2026).
   */
  const [valorCobradoCifDraft, setValorCobradoCifDraft] = useState<string | null>(null);
  /** Formulário "Frete manual" da aba Fretes aberto (20/12/2026). */
  const [freteManualAberto, setFreteManualAberto] = useState(false);

  const [dbVendedores, setDbVendedores] = useState<UsuarioVendedor[]>([]);
  const [loadingVendedores, setLoadingVendedores] = useState(true);

  /**
   * Transportadoras do cadastro (clientes com `categoria = TRANSPORTADORA` e
   * `ativo = true`, filtro que já vive em `getTransportadoras`). É a mesma fonte
   * do modal de despacho da Expedição — a proposta grava a FK, não texto livre,
   * justamente para o despacho reaproveitar o vínculo.
   */
  const [salvandoTransportadoraAdmin, setSalvandoTransportadoraAdmin] = useState(false);
  // Valor negociado do frete (bloco admin). `null` = o campo mostra o gravado.
  const [valorFreteAdminDraft, setValorFreteAdminDraft] = useState<string | null>(null);
  const [salvandoValorFreteAdmin, setSalvandoValorFreteAdmin] = useState(false);
  const [transportadoras, setTransportadoras] = useState<
    { id_cliente: number; nome: string | null; fantasia: string | null }[]
  >([]);

  useEffect(() => {
    let ativo = true;
    void getTransportadoras().then((lista) => {
      if (ativo) setTransportadoras(lista as { id_cliente: number; nome: string | null; fantasia: string | null }[]);
    });
    return () => {
      ativo = false;
    };
  }, []);

  // ── Unsaved changes guard ─────────────────────────────────────────────────
  const initialFormSnapshot = useRef<string>("");
  const snapshotCaptured    = useRef(false);
  const isDirtyRef          = useRef(false);
  /** Lista rápida com lote não gravado (sem cobrança): fica fora do formulário. */
  const lotesNaoGravadosRef = useRef(false);
  // O mesmo sinal, em estado: a guarda do botão voltar é um efeito e precisa reagir.
  const [lotesNaoGravados, setLotesNaoGravados] = useState(false);
  // Ações da aba Pedido para o Salvar (null fora da aba): ver `AcoesDaAbaPedido`.
  const acoesDaAbaPedidoRef = useRef<AcoesDaAbaPedido | null>(null);
  /** Saída de página disparada por nós (reload pós-salvamento): não avisar. */
  const saindoIntencionalmenteRef = useRef(false);
  const handleNavigateRef   = useRef<(href: string) => void>(() => {});
  const searchInputRef      = useRef<HTMLInputElement>(null);

  // ── Vinculação de cliente cadastrado a proposta manual (orçamento rápido) ──
  // Snapshot completo do estado pré-vinculação: selectCliente recalcula itens
  // (bônus/preço fixo) e zera fretes — restaurar campo a campo seria frágil.
  const [isVinculandoCliente, setIsVinculandoCliente] = useState(false);
  const vinculacaoBackupRef = useRef<{
    form: PropostaFormState;
    cliente: Cadastro | null;
    clientSearch: string;
    proposalContacts: CadastroContato[];
    proposalAddresses: CadastroEndereco[];
    lastDestinationKey: string;
    lastShipmentKey: string;
    nomeClienteManual: string;
  } | null>(null);
  // Época da cotação automática: incrementada ao iniciar/cancelar a
  // vinculação. Respostas TARDIAS de cotação (fetches já em voo quando o
  // estado foi trocado/restaurado) são descartadas comparando a época
  // capturada no início da cotação com a atual — sem isso, uma cotação do
  // destino antigo sobrescreveria os fretes do estado restaurado.
  const cotacaoEpochRef = useRef(0);
  /**
   * PESO DA COTACAO GRAVADA x RECOTAR (13/10/2026). A chave de embarque guarda o peso da
   * ABERTURA da tela; se a cotacao gravada ja estava com outro peso (23542: 2.757 g gravados
   * para 1.939,5 g reais), mexer num item nao recotava, ou recotava com peso inflado. Agora,
   * depois que um item foi mexido, o peso atual e comparado ao `pesoUsado` do frete escolhido.
   * Abrir a tela NAO recota sozinho. `pesoJaCotadoRef` evita repetir a tentativa para o mesmo
   * peso quando a cotacao falha.
   */
  const itensKeyNaAberturaRef = useRef<string>(getItensKey(proposta?.itens ?? []));
  const pesoJaCotadoRef = useRef<number | null>(null);

  useEffect(() => {
    if (mode === "new" && !cliente && searchInputRef.current) {
      searchInputRef.current.focus();
      const length = searchInputRef.current.value.length;
      searchInputRef.current.setSelectionRange(length, length);
    }
  }, [mode, cliente]);
  const [isUnsavedModalOpen, setIsUnsavedModalOpen] = useState(false);
  const [unsavedModalMode, setUnsavedModalMode] = useState<"default" | "pagamentos">("default");
  const [carteiraWarning, setCarteiraWarning] = useState<string | null>(null);
  /** Confirmação de "Proposta avulsa" quando já há produto configurado. */
  const [confirmAvulsaOpen, setConfirmAvulsaOpen] = useState(false);
  const [pendingNavigation,  setPendingNavigation]  = useState<string | null>(null);
  // ─────────────────────────────────────────────────────────────────────────

  useEffect(() => {
    let active = true;
    async function loadSellers() {
      try {
        const result = await listVendedoresReais();
        if (active) {
          setDbVendedores(result);
        }
      } catch (err) {
        console.error("Erro ao buscar vendedores reais:", err);
      } finally {
        if (active) {
          setLoadingVendedores(false);
        }
      }
    }
    void loadSellers();
    return () => {
      active = false;
    };
  }, []);

  const vendedorOptions = useMemo(() => {
    const list: { label: string; value: string }[] = [];
    if (!loadingVendedores && dbVendedores.length > 0) {
      dbVendedores.forEach((v) => {
        list.push({
          label: v.nome_usuario,
          value: v.nome_usuario
        });
      });
    }

    // Preservar vendedor salvo ao editar proposta existente
    const savedVendedor = proposta?.vendedor;
    if (savedVendedor && savedVendedor.trim() !== "") {
      const exists = list.some(
        (opt) => opt.value.toLowerCase() === savedVendedor.toLowerCase()
      );
      if (!exists) {
        list.unshift({
          label: savedVendedor,
          value: savedVendedor
        });
      }
    }

    return list;
  }, [dbVendedores, loadingVendedores, proposta?.vendedor]);

  // Orçamento rápido: quem abre a cotação é o vendedor, então não há o que
  // perguntar. `propostas.vendedor` guarda o NOME, e `user.name` já vem de
  // `usuarios.nome_usuario` — então casa direto com a lista de vendedores.
  // Procura mesmo assim para pegar a grafia canônica; se o usuário não estiver
  // cadastrado como vendedor (um admin abrindo uma cotação, por exemplo), usa
  // o nome da sessão em vez de deixar em branco.
  const nomeSessaoVendedor = (user?.name ?? "").trim();
  const vendedorDoUsuarioLogado =
    vendedorOptions.find(
      (opt) => opt.value.trim().toLowerCase() === nomeSessaoVendedor.toLowerCase()
    )?.value ?? nomeSessaoVendedor;

  const vendedorExibido = canAlterarVendedor
    ? form.vendedor
    : (cliente && getClienteVendedorPadrao(cliente) && getClienteVendedorPadrao(cliente) !== "Não informado")
      ? getClienteVendedorPadrao(cliente)
      : form.vendedor;

  const freteEscolhido = form.fretes.find((frete) => frete.id === form.freteEscolhidoId);
  /**
   * A transportadora do frete escolhido de fato (11/11/2026), a mesma que o
   * Salvar grava (`vinculoPeloCardEscolhido`). Frete manual com os Correios que
   * sobraram de um SEDEX anterior mostra vazio, nunca os Correios.
   */
  /**
   * Transportadora do último abono (26/11/2026, lib/abono-frete). A troca
   * abonando muda o vínculo sem mudar o card cotado: sem isto a tela mostraria
   * "Corrigir a transportadora" e o Salvar devolveria o vínculo ao card.
   */
  const [vinculoAbonado, setVinculoAbonado] = useState<{ idInt: number; id: number | null } | null>(null);
  const idIntDoAbono = proposta?.id_int ? Number(proposta.id_int) : null;
  useEffect(() => {
    if (idIntDoAbono === null) return;
    let ativo = true;
    void transportadoraDoUltimoAbono(getSupabaseClient(), idIntDoAbono).then((id) => {
      if (ativo) setVinculoAbonado({ idInt: idIntDoAbono, id });
    });
    return () => { ativo = false; };
    // `proposta` muda a cada recarga: depois de um abono a leitura acompanha.
  }, [idIntDoAbono, proposta]);
  const vinculoAbonadoAtual = vinculoAbonado && vinculoAbonado.idInt === idIntDoAbono ? vinculoAbonado.id : null;

  const transportadoraDoFreteEscolhido =
    form.modalidadeFrete === "CIF"
      ? vinculoPeloCardEscolhido({
          modalidade: form.modalidadeFrete,
          card: freteEscolhido ?? null,
          idDaTela: form.idTransportadoraCliente ?? null,
          vinculoAbonado: vinculoAbonadoAtual
        })
      : form.idTransportadoraCliente ?? null;
  /** Card calculado escolhido (origem COTACAO): transportadora e "Valor cobrado" so leitura (lib/origem-frete). */
  const freteTravadoNoCard = freteTravadoPeloCard(freteEscolhido);
  /**
   * So o "Valor cobrado": card calculado trava, menos com o motoboy interno (997)
   * escolhido, que fica editavel para todos (lib/origem-frete, 27/10/2026).
   */
  /** Cliente com "Pode editar valor do frete" (clientes.pode_editar_frete, 27/10/2026). */
  const clientePodeEditarFrete = cliente?.podeEditarFrete === true;
  const valorTravadoNoCard = valorTravadoPeloCard(freteEscolhido, form.idTransportadoraCliente, clientePodeEditarFrete);
  /**
   * "Valor cobrado" em CIF (20/12/2026): some no card automático travado e no
   * frete manual lançado pelo formulário (o valor é o do lançamento). Fica onde
   * o valor do card é livre (997, cliente com "Pode editar valor do frete") e no
   * frete manual ou linha antigos, sem lançamento.
   */
  const mostrarValorCobradoCif = Boolean(freteEscolhido) && !freteEscolhido?.freteManual && !valorTravadoNoCard;

  /**
   * MODALIDADE E TRANSPORTADORA SE TROCAM EM QUALQUER STATUS (23/09/2026).
   *
   * A trava de "somente leitura a partir de LIBERADO" saiu. O que a fase de
   * orçamento ainda decide é de onde vem o frete quando a declaração NÃO mudou:
   * depois dela, do valor GRAVADO (negociado, recotado), e não do card. Quando a
   * declaração muda nesta edição, o frete sai da declaração nova em qualquer
   * fase. Mesma regra do `saveProposta` — `freteSeRecalculaNaGravacao`.
   *
   * A MUDANÇA É MEDIDA CONTRA O QUE A TELA CARREGOU (`proposta`), campo a campo,
   * e o card pela mesma chave estável que a recotação usa para preservar a
   * escolha. Assim um card recotado com preço novo não conta como troca — só a
   * escolha de outro card conta.
   */
  const faseDeOrcamento = estaNaFaseDeOrcamento(form.status);
  const freteEscolhidoGravado = proposta
    ? (proposta.fretes.find((f) => f.id === proposta.freteEscolhidoId) ?? proposta.fretes.find((f) => f.escolhido))
    : undefined;
  const freteDeclaracaoAlterada =
    Boolean(proposta) &&
    ((form.modalidadeFrete ?? null) !== (proposta?.modalidadeFrete ?? null) ||
      (form.idTransportadoraCliente ?? null) !== (proposta?.idTransportadoraCliente ?? null) ||
      (form.transporteCategoria === "MOTOBOY") !== (proposta?.transporteCategoria === "MOTOBOY") ||
      (freteEscolhido ? normalizeFreteKey(freteEscolhido) : "") !==
        (freteEscolhidoGravado ? normalizeFreteKey(freteEscolhidoGravado) : ""));
  const recalculaFrete =
    !proposta || freteSeRecalculaNaGravacao({ faseDeOrcamento, declaracaoMudou: freteDeclaracaoAlterada });

  /**
   * PEDIDO COMPLEMENTAR (docs/business/PEDIDO-COMPLEMENTAR.md). Endereco,
   * contato, pagador, modalidade e transportadora sao herdados do principal e
   * ficam travados; a tela nao cota frete — o frete do complemento e a
   * diferenca do peso somado, aplicada por rota propria.
   */
  const ehComplemento = Boolean(form.idIntPedidoPrincipal);

  /**
   * AS BARREIRAS DA EXPEDIÇÃO, consultadas na abertura (23/09/2026).
   *
   * Depois da fase de orçamento a troca de frete respeita a MESMA guarda da
   * correção de frete da Expedição — permissão `propostas.editar_paga`, NF
   * autorizada e despacho confirmado. O `saveProposta` confere de novo antes de
   * gravar; aqui ela serve para travar os campos COM o motivo, em vez de deixar
   * o usuário trocar e só descobrir no Salvar.
   *
   * Guarda o id junto, pelo mesmo motivo de `usosDoEnderecoEditado`: resultado
   * de outra proposta não casa, e não é preciso zerar o estado no efeito.
   */
  const [barreiraFrete, setBarreiraFrete] = useState<{ idInt: number; mensagem: string | null } | null>(null);
  const idIntDaBarreira = !faseDeOrcamento && !ehComplemento && proposta?.id_int ? Number(proposta.id_int) : null;
  useEffect(() => {
    if (idIntDaBarreira === null) return;
    let ativo = true;
    void (async () => {
      const client = getSupabaseClient();
      if (!client) return;
      const { data: { session } } = await client.auth.getSession();
      const uid = session?.user?.id;
      const temPermissaoEditarPaga = uid
        ? await verificarPermissaoServerSide(client, uid, "propostas.editar_paga")
        : false;
      const barreira = await barreirasDaTrocaDeFrete(client, { idInt: idIntDaBarreira, temPermissaoEditarPaga });
      if (ativo) setBarreiraFrete({ idInt: idIntDaBarreira, mensagem: barreira?.mensagem ?? null });
    })();
    return () => { ativo = false; };
  }, [idIntDaBarreira]);
  /** Motivo que trava a troca de frete, ou `null` quando ela está liberada. */
  const bloqueioTrocaFrete =
    idIntDaBarreira !== null && barreiraFrete?.idInt === idIntDaBarreira ? barreiraFrete.mensagem : null;

  /**
   * NF-e VIVA TRAVA O VALOR NEGOCIADO (02/11/2026). Só a barreira da nota, a MESMA
   * do Corrigir frete: o valor negociado tem permissão própria e não olha despacho.
   * Aqui só desabilita o campo com o motivo; quem recusa é a rota, lendo a nota.
   */
  const [nfVivaValorNegociado, setNfVivaValorNegociado] = useState<{ idInt: number; mensagem: string | null } | null>(null);
  const idIntDoValorNegociado = !faseDeOrcamento && proposta?.id_int ? Number(proposta.id_int) : null;
  useEffect(() => {
    if (idIntDoValorNegociado === null) return;
    let ativo = true;
    void (async () => {
      const client = getSupabaseClient();
      if (!client) return;
      const barreira = await barreiraNfAutorizada(client, idIntDoValorNegociado);
      if (ativo) setNfVivaValorNegociado({ idInt: idIntDoValorNegociado, mensagem: barreira?.mensagem ?? null });
    })();
    return () => { ativo = false; };
  }, [idIntDoValorNegociado]);
  const bloqueioValorNegociadoPorNota =
    idIntDoValorNegociado !== null && nfVivaValorNegociado?.idInt === idIntDoValorNegociado
      ? nfVivaValorNegociado.mensagem
      : null;

  /**
   * ENVIO ATUAL DO PEDIDO REENVIADO (19/11/2026), so na aba Fretes. O frete da
   * proposta e o da venda (total e NF) e o reenvio nao o muda; a tela passa a
   * chamar o card dele de "Envio original", destaca o envio do ultimo reenvio e
   * marca o card dessa opcao como "Envio atual". Com reenvio ou NF autorizada
   * (a mesma leitura do valor negociado) nao ha "Escolher": a frase explica.
   * Pedido sem reenvio e sem NF fica como antes.
   */
  const idIntDosReenvios = form.id_int !== "NOVO" && !form.isAvulso && Number(form.id_int) > 0 ? Number(form.id_int) : null;
  const reenviosDoPedido = useReenviosDoPedido(idIntDosReenvios);
  const reenvioAtual = reenviosDoPedido.length > 0 ? reenviosDoPedido[reenviosDoPedido.length - 1] : null;
  const pedidoReenviado = reenvioAtual !== null;
  const pedidoDevolvido = foiDevolvido(reenviosDoPedido);
  const freteDaVendaFixo = pedidoReenviado || Boolean(bloqueioValorNegociadoPorNota);

  /**
   * FOB entregue por motoboy — a outra resposta possivel para "quem leva".
   *
   * Nao existe estado novo: o proprio `transporteCategoria` guarda a escolha.
   * Ele deixou de ser preenchido por botao em 24/08/2026 e passou a sair do
   * fluxo, e este e o unico ramo em que o usuario ainda o marca diretamente —
   * porque motoboy nao tem cadastro em `clientes` para sair do drop.
   */
  const fobPorMotoboy = form.modalidadeFrete === "FOB" && form.transporteCategoria === "MOTOBOY";

  /**
   * A categoria que o sistema resolve SOZINHO com a escolha atual — e `null`
   * quando ele nao tem como saber.
   *
   * Mesma funcao que o `saveProposta` chama na hora de gravar, com as mesmas
   * entradas: em FOB a cotacao e residuo (o SEDEX de valor zero que ninguem
   * contratou), entao vale o nome declarado; fora de FOB vale o card escolhido.
   * Duas leituras da mesma regra divergiriam, e a tela perguntaria justamente
   * onde o salvamento ja sabia responder.
   */
  const categoriaDerivadaAtual = useMemo<CategoriaFrete | null>(() => {
    if (form.modalidadeFrete === "FOB") {
      const nome = fobPorMotoboy
        ? "Motoboy"
        : (nomeTransportadoraCadastro(
            transportadoras.find((t) => t.id_cliente === form.idTransportadoraCliente)
          ) ?? "");
      return categoriaDoServico(nome, null, form.modalidadeFrete);
    }
    const escolhido = form.fretes.find((f) => f.id === form.freteEscolhidoId);
    return categoriaDoServico(
      escolhido?.transportadora ?? null,
      escolhido?.servico ?? null,
      form.modalidadeFrete
    );
  }, [
    form.modalidadeFrete,
    form.idTransportadoraCliente,
    form.fretes,
    form.freteEscolhidoId,
    fobPorMotoboy,
    transportadoras
  ]);

  /**
   * HA TRANSPORTE ESCOLHIDO? Sem isto a pergunta apareceria em proposta recem
   * aberta, antes de existir o que classificar — ruido puro.
   */
  const temTransporteEscolhido =
    form.modalidadeFrete === "FOB"
      ? fobPorMotoboy || form.idTransportadoraCliente !== null
      : Boolean(form.fretes.find((f) => f.id === form.freteEscolhidoId));

  /**
   * A PERGUNTA APARECE SO ONDE A DERIVACAO NAO RESPONDE.
   *
   * Sao os dois pontos do mapeamento — transportadora do cadastro em FOB e frete
   * manual —, mas o criterio nao e "qual controle o usuario usou": e a propria
   * derivacao dizendo que nao sabe. Um controle so, no lugar onde a modalidade
   * ja e declarada, em vez de dois campos soltos em pontos diferentes da tela.
   */
  const precisaDeclararCategoria =
    recalculaFrete && temTransporteEscolhido && categoriaDerivadaAtual === null;

  /**
   * Liga/desliga o motoboy em FOB. Ligar zera o vinculo da transportadora: sao
   * respostas mutuamente exclusivas para a mesma pergunta, e deixar o id gravado
   * mandaria para a Expedicao uma transportadora que ninguem escolheu.
   */
  function alternarMotoboyFob(ligar: boolean) {
    setForm((current) => ({
      ...current,
      transporteCategoria: ligar ? "MOTOBOY" : null,
      ...(ligar ? { idTransportadoraCliente: null } : {})
    }));
  }

  /**
   * Declaração de frete que a TELA tem e o BANCO ainda não.
   *
   * A saída da página já era coberta pelo guarda geral de alterações não salvas
   * (beforeunload + interceptação de links + botão voltar): `isDirty` compara o
   * formulário inteiro, e modalidade/transportadora entram nessa comparação. O
   * que faltava era dizer isso NO PONTO DA DECISÃO — o vendedor clica em FOB, vê
   * o Resumo zerar na hora e não tem como saber que o clique ainda não é um dado
   * gravado. Foi assim que a 20890 atravessou o fluxo inteiro sem modalidade.
   */
  const declaracaoFreteNaoSalva =
    (form.modalidadeFrete ?? null) !== (proposta?.modalidadeFrete ?? null) ||
    (form.idTransportadoraCliente ?? null) !== (proposta?.idTransportadoraCliente ?? null);
  const bonusPercent = bonusDoFormulario(proposta, cliente);
  
  const resumo = useMemo(() => {
    if (form.isAvulso) {
      const subtotalProdutos = parseCurrencyBR(form.valorProdutosManual) ?? 0;
      // Mesma regra da proposta normal: em FOB o frete manual não é cobrado.
      const frete = valorFreteEfetivo(parseCurrencyBR(form.valorFreteManual) ?? 0, form.modalidadeFrete);
      return resumoNoCentavo({
        subtotalProdutos,
        subtotalBrutoProdutos: subtotalProdutos,
        acrescimoBonus: 0,
        descontoGeralTipo: "VALOR" as TipoDescontoProposta,
        descontoGeralValor: 0,
        descontoGeral: 0,
        frete,
        valorTotal: subtotalProdutos + frete,
        pesoTotal: 0,
        prazoProducao: "A combinar",
        prazoEntrega: "A combinar"
      }, { itens: [], bonusPercent: 0, isAvulso: true });
    }
    // FOB não cobra frete: o resumo tem de mostrar o mesmo zero que o
    // salvamento vai gravar, senão o total na tela mente.
    const calculado = calculateResumo(
      form.itens,
      aplicarModalidadeNosFretes(form.fretes, form.modalidadeFrete),
      Number(form.descontoGeralValor) || 0,
      form.descontoGeralTipo
    );
    // A partir de LIBERADO, sem troca de frete nesta edição, o frete é o GRAVADO,
    // não o do card (14/09/2026): é o que o `saveProposta` soma e o que a aba
    // Pagamentos cobra. O carregamento já entrega esse valor em
    // `proposta.resumo.frete`. Com a troca (23/09/2026), vale o card, como no
    // salvamento — `recalculaFrete`.
    // Total em centavos exatos, com a regra do banco (06/11/2026, pedido 24606).
    // O bônus é o que os itens carregam — o mesmo que a soma de antes usava.
    const noCentavo = (r: typeof calculado) =>
      resumoNoCentavo(r, { itens: form.itens, bonusPercent: bonusPercentDosItens(form.itens) });
    if (!recalculaFrete && proposta) {
      const freteGravado = Number(proposta.resumo.frete) || 0;
      return noCentavo({
        ...calculado,
        frete: freteGravado,
        valorTotal: Math.max(0, calculado.subtotalProdutos - calculado.descontoGeral + freteGravado)
      });
    }
    return noCentavo(calculado);
  }, [form.isAvulso, form.valorProdutosManual, form.valorFreteManual, form.itens, form.fretes, form.modalidadeFrete, form.descontoGeralValor, form.descontoGeralTipo, recalculaFrete, proposta]);

  // Desconto concedido pela gerência (lib/desconto-da-gerencia): o que afeta o
  // valor, como estava gravado quando a tela abriu. Só para proposta existente.
  const valorNaAberturaRef = useRef<{ assinatura: AssinaturaDeValor; temDesconto: boolean } | null>(null);
  if (proposta && valorNaAberturaRef.current === null) {
    valorNaAberturaRef.current = {
      assinatura: assinaturaDeValor(form, resumo),
      temDesconto: temDescontoGeral(form.descontoGeralValor)
    };
  }

  const volumes = Math.max(1, Math.ceil(resumo.pesoTotal / 14500));

  const combinedAddresses = useMemo(() => {
    const seenIds = new Set<string>();
    const list: (CadastroEndereco & { _isSocioAddr?: boolean })[] = [];
    const isSocioSelected = Boolean(
      form.compradorId && 
      form.compradorId !== form.clienteId && 
      form.compradorId !== `cli_${form.clienteId}`
    );

    // Inject the saved proposal address ONLY if it is currently selected, to prevent premature overwrites while loading
    if (proposta?.enderecoEntrega && proposta.enderecoEntrega.id === form.enderecoId && !seenIds.has(proposta.enderecoEntrega.id)) {
      seenIds.add(proposta.enderecoEntrega.id);
      list.push({
        ...proposta.enderecoEntrega,
        _isSocioAddr: isSocioSelected
      });
    }

    if (!isSocioSelected) {
      proposalAddresses.forEach((addr) => {
        if (!seenIds.has(addr.id)) {
          seenIds.add(addr.id);
          list.push({
            ...addr,
            _isSocioAddr: false
          });
        }
      });
    } else {
      const sortedComprador = sortEnderecosPorPrioridade(compradorAddresses);
      sortedComprador.forEach((addr) => {
        if (!seenIds.has(addr.id)) {
          seenIds.add(addr.id);
          list.push({
            ...addr,
            _isSocioAddr: true
          });
        }
      });
      // Também exibir endereços do cliente principal quando sócio está selecionado
      proposalAddresses.forEach((addr) => {
        if (!seenIds.has(addr.id)) {
          seenIds.add(addr.id);
          list.push({
            ...addr,
            _isSocioAddr: false
          });
        }
      });
    }

    // O que o modal regravou vale mais que qualquer uma das tres fontes.
    return list.map((addr) => {
      const regravado = enderecosRegravados[addr.id];
      return regravado ? { ...addr, ...regravado } : addr;
    });
  }, [proposalAddresses, compradorAddresses, enderecosRegravados, proposta?.enderecoEntrega, form.compradorId, form.clienteId, form.enderecoId]);

  // isDirty: compares current form (excluding system-generated fretes) with saved snapshot
  const isDirty = useMemo(() => {
    if (!snapshotCaptured.current || !initialFormSnapshot.current) return false;
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { fretes: _f, ...curr } = form;
    return JSON.stringify(curr) !== initialFormSnapshot.current;
  }, [form]);

  // Keep ref in sync so event handlers always see the latest value
  handleNavigateRef.current = (href: string) => {
    if (isDirty) {
      setPendingNavigation(href);
      setIsUnsavedModalOpen(true);
    } else if (lotesNaoGravadosRef.current && !window.confirm(MENSAGEM_LOTES_NAO_GRAVADOS)) {
      // Só a lista rápida tem pendência e o usuário preferiu ficar.
    } else {
      lotesNaoGravadosRef.current = false;
      router.push(href);
    }
  };
  isDirtyRef.current = isDirty;

  /**
   * Comprador da aba Artes (10/11/2026): a conversa do WhatsApp (ChatGuru) do
   * cliente, gravada em `propostas.chatguru_chat_id`. Lida aqui, e não na aba,
   * para a Geral mostrar a escolhida só para leitura. Não mexe no Contato
   * responsável (`propostas.id_contato`), que voltou a ser só do cadastro.
   */
  const conversaDaArte = useConversaDaArte(
    form.id_int === "NOVO" ? null : Number(form.id_int),
    form.clienteId || null
  );

  /**
   * Depois do Salvar (11/11/2026): grava a conversa do WhatsApp escolhida na tela
   * (proposta nova, cliente trocado ou a única conversa ainda não gravada), pela
   * mesma rota da aba Artes. Falha aqui não desfaz o Salvar: só avisa.
   */
  const gravarConversaDoSalvar = async (idSalvo: number, avisarSucesso = false) => {
    if (form.clienteNaoCadastrado) return;
    const r = await conversaDaArte.gravarAoSalvar(idSalvo);
    if (!r.ok) {
      showToast({ type: "warning", title: "Proposta salva, mas a conversa do WhatsApp não foi gravada", description: r.erro });
    } else if (avisarSucesso) {
      showToast({ type: "success", title: "Contatos do pedido gravados", description: "A conversa marcada na aba Geral foi gravada no pedido." });
    }
  };

  /**
   * A aba Geral mostra uma escolha que o pedido ainda não tem (a única conversa
   * pré-marcada, ou marcada antes do cliente ser gravado). Conta como alteração
   * no Salvar (16/11/2026), inclusive em proposta paga ou com cobrança.
   * Complemento herda os contatos do principal: fica de fora.
   */
  const contatosDoPedidoPorGravar =
    !form.clienteNaoCadastrado && !ehComplemento && conversaDaArte.pendente && !conversaDaArte.carregando;

  const currentAddress = useMemo(() => {
    return combinedAddresses.find((a) => a.id === form.enderecoId);
  }, [combinedAddresses, form.enderecoId]);

  // O destino que o bloco 8 mostra. Sai de `currentAddress`, que já está
  // resolvido aqui para a cotação de frete usar — nenhuma consulta nova.
  const destinoDoResumo = useMemo(
    () =>
      resumirEnderecoDoOrcamento({
        clienteNaoCadastrado: form.clienteNaoCadastrado,
        endereco: currentAddress,
        cepLivre: form.cepLivre,
        cidadeLivre: form.cidadeLivre,
        ufLivre: form.ufLivre
      }),
    [form.clienteNaoCadastrado, currentAddress, form.cepLivre, form.cidadeLivre, form.ufLivre]
  );

  const isFreightOutdated = useMemo(() => {
    const currentDestKey = getDestinationKey(
      form.clienteNaoCadastrado ?? false,
      form.cepLivre,
      form.cidadeLivre,
      form.ufLivre,
      form.nomeClienteLivre,
      form.enderecoId,
      currentAddress
    );
    const currentShipKey = getShipmentKey(resumo.pesoTotal, volumes, form.itens);
    return lastDestinationKey !== currentDestKey || lastShipmentKey !== currentShipKey;
  }, [
    form.clienteNaoCadastrado,
    form.nomeClienteLivre,
    form.cepLivre,
    form.cidadeLivre,
    form.ufLivre,
    form.enderecoId,
    currentAddress,
    resumo.pesoTotal,
    volumes,
    form.itens,
    lastDestinationKey,
    lastShipmentKey
  ]);

  const hasValidCepForFreight = useMemo(() => {
    const cep = form.clienteNaoCadastrado ? form.cepLivre : currentAddress?.cep;
    return Boolean(cep && String(cep).replace(/\D/g, "").length === 8);
  }, [form.clienteNaoCadastrado, form.cepLivre, currentAddress?.cep]);

  const hasProductsAndWeight = useMemo(() => {
    return form.itens.length > 0 && resumo.pesoTotal > 0;
  }, [form.itens.length, resumo.pesoTotal]);

  const isCotandoFrete = isQuotingSedex || isQuotingAzul || isQuotingTransp || isQuotingVeppo;

  /**
   * FRETE DESATUALIZADO NA TELA (19/12/2026, caso 26717). O card escolhido ficou
   * "Preservado" com o peso antigo, ou foi cotado para outro peso e a recotação
   * já terminou sem trocá-lo. A mesma situação que, no servidor, trava a
   * cobrança (vendedor e área do cliente) e a liberação para produção — aqui
   * ela só aparece, com destaque, para o vendedor escolher um frete novo.
   * RETIRA, FOB, frete sem custo, avulsa e complemento não entram.
   */
  const freteDesatualizadoNaTela = useMemo(() => {
    if (form.isAvulso || ehComplemento) return null;
    if (form.modalidadeFrete === "RETIRA" || form.modalidadeFrete === "FOB") return null;
    const card = form.fretes.find((f) => f.id === form.freteEscolhidoId || f.escolhido);
    if (!card || !(Number(card.valor) > 0)) return null;
    const pesoDiverge = !isCotandoFrete && !isFreightOutdated && pesoDivergeDaCotacao(resumo.pesoTotal, card.pesoUsado);
    // Cotado para outro CEP (23/12/2026, pedido 26918): mesma trava, outro texto.
    // So antes da liberacao: depois dela quem recota e a Expedicao, que nao regrava
    // `cotacao_frete`, e a tela avisaria de um frete que ja foi refeito.
    const cepAtual = form.clienteNaoCadastrado ? form.cepLivre : currentAddress?.cep;
    const cepDiverge = proposta?.is_prd_aprovado !== true && !isCotandoFrete && !isFreightOutdated && cepsDivergem(card.cepCotado, cepAtual);
    if (card.desatualizado !== true && !pesoDiverge && !cepDiverge) return null;
    return { card, pesoCotado: Number(card.pesoUsado) || 0, pesoAtual: resumo.pesoTotal, cepDiverge, cepAtual };
  }, [form.isAvulso, ehComplemento, form.modalidadeFrete, form.fretes, form.freteEscolhidoId, form.clienteNaoCadastrado, form.cepLivre, currentAddress?.cep, proposta?.is_prd_aprovado, isCotandoFrete, isFreightOutdated, resumo.pesoTotal]);

  /**
   * Existe cotação de frete a caminho — já em rede OU ainda no debounce.
   *
   * POR QUE UM REF, E POR QUE INCLUI O DEBOUNCE
   *   Incluir um item muda o peso, o que muda a `shipmentKey` e agenda uma
   *   recotação com 600 ms de espera (ver o efeito de cotação automática).
   *   Nessa janela `form.freteEscolhidoId` está vazio e QUALQUER save falha na
   *   validação de frete — foi o que passou a acontecer quando "Salvar item"
   *   virou o salvamento completo. `isQuoting*` sozinho não cobre o caso: o
   *   debounce ainda não disparou, então nada está "em voo".
   *
   *   `isFreightOutdated` é justamente "as chaves de destino/embarque mudaram e
   *   a cotação aplicada ficou velha" — verdadeiro desde a inclusão do item até
   *   o efeito gravar o resultado. É o sinal do debounce pendente sem precisar
   *   tocar no efeito.
   *
   *   O ref existe porque quem espera é um handler assíncrono: o valor lido
   *   dentro do laço precisa ser o do render atual, não o do render em que o
   *   clique aconteceu.
   *
   *   As condições de "vai cotar" espelham a guarda do próprio efeito
   *   (não avulsa, com CEP e com peso) — sem isso a espera ficaria eterna
   *   justamente quando nenhuma cotação viria. `volumes` fica de fora por ser
   *   sempre >= 1.
   */
  const cotacaoDeFretePendenteRef = useRef(false);
  useEffect(() => {
    const cep = form.clienteNaoCadastrado ? form.cepLivre : currentAddress?.cep;
    const vaiCotar = !form.isAvulso && !ehComplemento && Boolean(cep) && resumo.pesoTotal > 0;
    cotacaoDeFretePendenteRef.current = isCotandoFrete || (vaiCotar && isFreightOutdated);
  });

  /**
   * Segura o fluxo até a cotação pendente terminar.
   *
   * O teto de tempo é rede travada, não regra de negócio: estourando, o save
   * segue e a validação de frete decide — mesmo desfecho de antes desta espera,
   * nunca um save com frete pela metade.
   */
  async function aguardarCotacaoDeFrete(timeoutMs = 20000) {
    const inicio = Date.now();
    while (cotacaoDeFretePendenteRef.current) {
      if (Date.now() - inicio >= timeoutMs) return;
      await new Promise((resolve) => setTimeout(resolve, 120));
    }
  }

  /**
   * Sempre o `handleSave` do render mais recente.
   *
   * `handleSaveItem` espera a cotação antes de salvar, e nesse meio-tempo a
   * cotação re-renderiza o formulário. Chamar o `handleSave` capturado no
   * clique leria o `form` velho — sem os fretes que acabaram de chegar — e
   * reproduziria exatamente o erro que a espera existe para evitar.
   */
  // Aviso "NF-e de venda viva x valor do pedido" (02/11/2026): o modal resolve a promessa.
  const [avisoNotaDivergente, setAvisoNotaDivergente] = useState<{ notas: NotaViva[]; totalNovo: number } | null>(null);
  const respostaAvisoNotaRef = useRef<((salvar: boolean) => void) | null>(null);
  const registrarNotaDivergenteRef = useRef(false);
  const valoresPendentesRef = useRef<ValoresDoPedido | null>(null);
  const valoresGravadosRef = useRef<ValoresDoPedido | null>(null);
  const handleSaveRef = useRef<((opcoes?: { faturadoConfirmado?: boolean; permanecerNaTela?: boolean; lotesJaGravados?: boolean }) => Promise<boolean | undefined>) | null>(null);
  useEffect(() => {
    handleSaveRef.current = handleSave;
  });


  const selectedContact = proposalContacts.find((c) => c.id === form.contatoId);
  // Contato do pedido (14/11/2026): a conversa principal do ChatGuru; pedido
  // antigo sem escolha segue com o contato da tabela contatos.
  const nomeDoContatoPrincipal = conversaDaArte.contatos.find((c) => c.principal)?.nome ?? "";
  const contatoNome = form.clienteNaoCadastrado
    ? "Contato Rápido"
    : nomeDoContatoPrincipal || (selectedContact ? selectedContact.nome : "");

  const informalText = buildPropostaInformalText({
    id_int: form.id_int || "NOVO",
    clienteNome: form.clienteNaoCadastrado ? (form.nomeClienteLivre || "Cliente não cadastrado") : (cliente?.nome ?? "Cliente não definido"),
    itens: form.itens,
    frete: form.isAvulso ? {
      id: "frete_manual",
      id_int: Number(form.id_int) || 0,
      transportadora: form.observacoesFreteManual || "Frete Manual",
      servico: "",
      valor: resumo.frete,
      prazo: "A combinar",
      observacao: "",
      escolhido: true,
      pesoUsado: 0
    // A partir de LIBERADO, sem troca, a linha do frete fala do valor gravado, o mesmo do total.
    } : (!recalculaFrete && freteEscolhido ? { ...freteEscolhido, valor: resumo.frete } : freteEscolhido),
    resumo,
    formaPagamento: form.formaPagamento,
    isAvulso: form.isAvulso,
    contatoNome,
    cidade: form.clienteNaoCadastrado ? form.cidadeLivre : currentAddress?.cidade,
    uf: form.clienteNaoCadastrado ? form.ufLivre : currentAddress?.uf,
    bonusPercent: bonusPercent,
    // Ao vivo: clicar em RETIRA ou FOB muda o texto na hora, sem esperar o
    // Salvar — antes ele seguia anunciando o valor do card escolhido embaixo.
    modalidade: form.modalidadeFrete
  });

  // Fetch products catalog
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const list = await listProdutos({ ativo: true });
        if (active) {
          setProdutos(list);
        }
      } catch (err) {
        console.error("Erro ao carregar catálogo de produtos:", err);
      } finally {
        if (active) setLoadingProdutos(false);
      }
    })();
    return () => { active = false; };
  }, []);

  // Load variations for initial items in edit mode
  useEffect(() => {
    if (mode !== "edit" || !proposta || proposta.itens.length === 0) {
      return;
    }

    let active = true;
    inicializacoesPendentes.current += 1;
    void (async () => {
      try {
        const enrichedItens = await Promise.all(
          proposta.itens.map(async (item) => {
            try {
              const vinculos = await listProdutoVariacaoVinculos(item.id_produto, { soAtivasNoProduto: true });
              return {
                ...item,
                produto: {
                  ...item.produto,
                  variacoes: vinculos
                }
              };
            } catch (err) {
              console.error(`Erro ao carregar variações do produto #${item.id_produto} na inicialização:`, err);
              return item;
            }
          })
        );

        if (active) {
          setForm((current) => ({
            ...current,
            itens: enrichedItens
          }));
        }
      } catch (err) {
        console.error("Erro na inicialização de variações da proposta:", err);
      } finally {
        inicializacoesPendentes.current -= 1;
      }
    })();

    return () => {
      active = false;
    };
  }, [mode, proposta]);

  // Debounced client search
  useEffect(() => {
    const search = clientSearch.trim();
    if (!search || search.length < 2) {
      const t = setTimeout(() => {
        setClientResults([]);
        setSearchError(null);
      }, 0);
      return () => clearTimeout(t);
    }

    const isSelectionString = /^\d+\s*-\s*/.test(search);
    if (isSelectionString) {
      return;
    }

    let active = true;
    const timeout = setTimeout(async () => {
      setIsSearchingClients(true);
      setSearchError(null);
      try {
        const res = await getCadastrosReadOnlyList({
          search,
          categoria: "CLIENTE",
          pageSize: 10,
          pageIndex: 0
        });
        if (active) {
          if (res && res.cadastros) {
            setClientResults(res.cadastros);
            setAcertosDaBuscaCliente(res.acertos ?? {});
          } else {
            setClientResults([]);
            setAcertosDaBuscaCliente({});
          }
        }
      } catch (err) {
        console.error("Erro ao buscar clientes:", err);
        if (active) {
          setSearchError("Erro ao carregar clientes do servidor.");
          setClientResults([]);
        }
      } finally {
        if (active) setIsSearchingClients(false);
      }
    }, 300);

    return () => {
      active = false;
      clearTimeout(timeout);
    };
  }, [clientSearch]);

  // Automatic city/state lookup for quick budgets
  useEffect(() => {
    if (!form.clienteNaoCadastrado) return;
    const cleanCep = (form.cepLivre || "").replace(/\D/g, "");
    if (cleanCep.length === 8) {
      let active = true;
      void (async () => {
        setCepLivreLoading(true);
        try {
          const response = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`);
          if (response.ok && active) {
            const data = await response.json();
            if (!data.erro) {
              updateField("cidadeLivre", data.localidade || "");
              updateField("ufLivre", data.uf || "");
              showToast({
                type: "success",
                title: "Localização encontrada",
                description: `${data.localidade}/${data.uf}`
              });
            } else {
              showToast({
                type: "warning",
                title: "CEP não encontrado",
                description: "Verifique o número digitado ou preencha cidade/UF manualmente."
              });
            }
          }
        } catch (err) {
          console.error("Erro ao buscar CEP via ViaCEP:", err);
        } finally {
          if (active) setCepLivreLoading(false);
        }
      })();
      return () => {
        active = false;
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.cepLivre, form.clienteNaoCadastrado]);

  // Load comprador's addresses when compradorId changes
  useEffect(() => {
    if (!form.compradorId || !cliente) {
      setTimeout(() => {
        setCompradorAddresses([]);
        setCompradorCadastro(null);
      }, 0);
      return;
    }
    const vinculo = cliente.vinculosComerciais?.find((v) => v.id === form.compradorId);
    if (!vinculo) {
      setTimeout(() => {
        setCompradorAddresses([]);
        setCompradorCadastro(null);
      }, 0);
      return;
    }

    let active = true;
    setLoadingCompradorAddresses(true);
    void (async () => {
      try {
        const { cadastro } = await getCadastroCompleto(vinculo.idClienteRelacionado);
        if (active && cadastro) {
          const addrs = cadastro.enderecos || [];
          setTimeout(() => {
            setCompradorAddresses(addrs);
            setCompradorCadastro(cadastro);
          }, 0);
        }
      } catch (err) {
        console.error("Erro ao carregar endereços do comprador/autorizado:", err);
        if (active) {
          setTimeout(() => {
            setCompradorAddresses([]);
            setCompradorCadastro(null);
          }, 0);
        }
      } finally {
        if (active) setLoadingCompradorAddresses(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [form.compradorId, cliente]);

  // Fallback: recarregar endereços do cliente principal se proposalAddresses estiver vazio
  useEffect(() => {
    if (!cliente || form.clienteNaoCadastrado || proposalAddresses.length > 0) return;
    let active = true;
    void (async () => {
      try {
        const { cadastro } = await getCadastroCompleto(cliente.idCliente);
        if (active && cadastro && (cadastro.enderecos || []).length > 0) {
          setProposalAddresses(cadastro.enderecos);
        }
      } catch (err) {
        console.error("[OrcamentoForm] Erro ao recarregar endereços do cliente principal:", err);
      }
    })();
    return () => { active = false; };
  }, [cliente?.idCliente]); // eslint-disable-line react-hooks/exhaustive-deps

  /**
   * ENDERECO COMPARTILHADO: quantos outros pedidos e orcamentos em aberto o usam.
   *
   * Conta ao ABRIR o lapis, nao a cada tecla, e so em edicao — endereco novo
   * ainda nao serve a ninguem. O aviso e informativo e nao trava o Salvar; por
   * isso a contagem nunca vira erro na tela: falhou, devolve 0 e nada aparece.
   */
  useEffect(() => {
    if (!isAddressModalOpen || addressModalMode !== "edit" || !editingAddressId) return;
    let active = true;
    const idEndereco = editingAddressId;
    const idIntAtual = form.id_int === "NOVO" ? null : Number(form.id_int) || null;
    void (async () => {
      const total = await contarOutrosPedidosNoEndereco(idEndereco, idIntAtual);
      if (active) setUsosDoEnderecoEditado({ idEndereco, total });
    })();
    return () => { active = false; };
  }, [isAddressModalOpen, addressModalMode, editingAddressId, form.id_int]);

  // Capture initial snapshot once (after mount effects settle)
  //
  // A janela fixa de 600ms não bastava: modelos, engine de status e variações
  // dos itens escrevem no form quando a rede responde, e o que chegasse depois
  // marcava o formulário como alterado sem o usuário ter mexido em nada. Agora
  // a captura espera esses carregamentos (`inicializacoesPendentes`), com um
  // teto de tempo para que uma requisição travada nunca deixe o guard de
  // alterações desligado.
  useEffect(() => {
    const limite = Date.now() + TEMPO_MAXIMO_ESPERA_SNAPSHOT_MS;

    const capturar = () => {
      if (snapshotCaptured.current) return;
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { fretes: _f, ...snap } = formRef.current;
      initialFormSnapshot.current = JSON.stringify(snap);
      snapshotCaptured.current = true;
    };

    const intervalo = setInterval(() => {
      const esgotou = Date.now() >= limite;
      if (!esgotou && inicializacoesPendentes.current > 0) return;
      capturar();
      clearInterval(intervalo);
    }, INTERVALO_VERIFICACAO_SNAPSHOT_MS);

    return () => clearInterval(intervalo);
  }, []);

  // beforeunload — warn on tab close / refresh when dirty
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      // Recarregamento que nós mesmos disparamos depois de salvar não é saída
      // com pendência: nada se perde. Sem esta guarda o navegador perguntava
      // "as alterações feitas podem não ser salvas" logo após um salvamento
      // bem-sucedido — `isDirtyRef` só é reescrito no render seguinte, que não
      // chega a acontecer antes do reload.
      if (saindoIntencionalmenteRef.current) return;
      if (!isDirtyRef.current && !lotesNaoGravadosRef.current) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, []);

  // Intercept internal link clicks (sidebar, breadcrumbs, etc.) when dirty
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (!isDirtyRef.current && !lotesNaoGravadosRef.current) return;
      const anchor = (e.target as Element).closest('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;
      const href = anchor.getAttribute('href');
      if (!href || href.startsWith('#') || href.startsWith('http') || href.startsWith('mailto')) return;
      // Só a lista rápida tem pendência: pergunta aqui, sem o modal do formulário.
      if (!isDirtyRef.current) {
        if (window.confirm(MENSAGEM_LOTES_NAO_GRAVADOS)) {
          lotesNaoGravadosRef.current = false;
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      e.preventDefault();
      handleNavigateRef.current(href);
    };
    document.addEventListener('click', handler, true);
    return () => document.removeEventListener('click', handler, true);
  }, []);

  // Intercept browser back button when dirty — ou com modelo não gravado na
  // lista rápida, que não passa pelo `isDirty` do formulário.
  const guardaDoVoltar = isDirty || lotesNaoGravados;
  useEffect(() => {
    if (!guardaDoVoltar) return;
    window.history.pushState(null, '', window.location.href);
    const handler = () => {
      window.history.pushState(null, '', window.location.href);
      // Só a lista rápida tem pendência: pergunta aqui, sem o modal do formulário.
      if (!isDirtyRef.current) {
        if (window.confirm(MENSAGEM_LOTES_NAO_GRAVADOS)) {
          lotesNaoGravadosRef.current = false;
          router.push('/orcamentos');
        }
        return;
      }
      setPendingNavigation('/orcamentos');
      setIsUnsavedModalOpen(true);
    };
    window.addEventListener('popstate', handler);
    return () => window.removeEventListener('popstate', handler);
  }, [guardaDoVoltar, router]);

  /**
   * Selecao que saiu da lista e LIMPA, nao substituida (24/08/2026).
   *
   * Este efeito elegia sozinho um substituto — principal, depois entrega,
   * depois o primeiro da lista. Era o segundo mecanismo de troca automatica do
   * endereco de entrega, ao lado do arrasto que existia em
   * `handleSelectComprador`. Trocar o pagador reconstroi `combinedAddresses`, o
   * endereco escolhido some da lista, e o sistema escolhia outro no lugar sem
   * o usuario pedir.
   *
   * Agora: se o endereco selecionado continua na lista, nada acontece — ele
   * permanece. Se sai, a selecao fica VAZIA e quem escolhe e o usuario, na
   * propria secao 5. O sistema nunca elege um endereco de entrega.
   */
  useEffect(() => {
    if (loadingCompradorAddresses) return;
    // Complemento: o endereco e o do principal, travado.
    if (ehComplemento) return;

    const exists = combinedAddresses.some((addr) => addr.id === form.enderecoId);
    if (!exists) {
      updateField("enderecoId", "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [combinedAddresses, form.enderecoId, loadingCompradorAddresses, ehComplemento]);

  // Debounced auto-quote when address, weight, or volumes change
  useEffect(() => {
    // Complemento nao cota pela tela: o frete dele e o complementar.
    if (form.isAvulso || ehComplemento) {
      return;
    }
    const cep = form.clienteNaoCadastrado ? form.cepLivre : currentAddress?.cep;
    const cidade = form.clienteNaoCadastrado ? form.cidadeLivre : currentAddress?.cidade;
    const uf = form.clienteNaoCadastrado ? form.ufLivre : currentAddress?.uf;
    if (!cep || resumo.pesoTotal <= 0 || volumes <= 0) {
      return;
    }

    const currentDestKey = getDestinationKey(
      form.clienteNaoCadastrado ?? false,
      form.cepLivre,
      form.cidadeLivre,
      form.ufLivre,
      form.nomeClienteLivre,
      form.enderecoId,
      currentAddress
    );
    const currentShipKey = getShipmentKey(resumo.pesoTotal, volumes, form.itens);

    const freteEscolhidoAtual = form.fretes.find((f) => f.id === form.freteEscolhidoId || f.escolhido);
    const cotacaoComPesoDefasado =
      getItensKey(form.itens) !== itensKeyNaAberturaRef.current &&
      pesoDivergeDaCotacao(resumo.pesoTotal, freteEscolhidoAtual?.pesoUsado) &&
      pesoJaCotadoRef.current !== resumo.pesoTotal;

    if (currentDestKey === lastDestinationKey && currentShipKey === lastShipmentKey && !cotacaoComPesoDefasado) {
      return;
    }
    if (cotacaoComPesoDefasado) pesoJaCotadoRef.current = resumo.pesoTotal;

    const isDestChanged = currentDestKey !== lastDestinationKey;

    const timer = setTimeout(async () => {
      // Época capturada no início desta cotação: se a vinculação de cliente
      // for iniciada/cancelada enquanto os fetches estão em voo, a época muda
      // e o resultado desta cotação é descartado (ver cotacaoEpochRef).
      const epochAtStart = cotacaoEpochRef.current;
      setIsQuotingSedex(true);
      setIsQuotingAzul(true);
      setIsQuotingVeppo(true);

      // Fontes que não cotaram (lib/cotacao-sem-valor, 11/11/2026).
      const sedexFonte: ResultadoDaFonte = { fonte: "SEDEX" };
      const azulFonte: ResultadoDaFonte = { fonte: "AZUL" };
      const transpFonte: ResultadoDaFonte = { fonte: "TRANSPORTADORAS" };
      const veppoFonte: ResultadoDaFonte = { fonte: "VEPPO" };

      let transportadorasPromise = Promise.resolve([] as PropostaFrete[]);
      if (cidade && uf) {
        setIsQuotingTransp(true);
        transportadorasPromise = solicitarCotacaoTransportadoras({
          peso: resumo.pesoTotal,
          cidade,
          uf
        }).catch((err) => {
          console.error("Erro na cotação automática de Transportadoras:", err);
          transpFonte.erro = err;
          return [];
        }).finally(() => {
          setIsQuotingTransp(false);
        });
      }

      let sedexResults: PropostaFrete[] = [];
      let azulResults: PropostaFrete[] = [];
      let transpResults: PropostaFrete[] = [];
      let veppoResults: PropostaFrete[] = [];

      await Promise.all([
        (async () => {
          try {
            sedexResults = await solicitarCotacaoSedex({
              peso: resumo.pesoTotal,
              cep
            }, { aoDescartarSemValor: (s) => { sedexFonte.descartados = s; } });
          } catch (err) {
            console.error("Erro na cotação automática SEDEX:", err);
            sedexFonte.erro = err;
          } finally {
            setIsQuotingSedex(false);
          }
        })(),
        (async () => {
          if (uf?.toUpperCase() === "RS") {
            setIsQuotingAzul(false);
            return;
          }
          try {
            azulResults = await solicitarCotacaoAzulCargo({
              peso: resumo.pesoTotal,
              cep,
              valorTotal: resumo.subtotalProdutos,
              // Azul só onde há unidade de retirada (lib/unidades-azul).
              destino: { cidade, uf },
              // Pedido já cotado recota com a margem da época (Configurações → Fretes).
              id_int: idIntParaCorteVeppo(form.id_int),
              verificarUnidade: true
            }, { aoDescartarSemValor: (s) => { azulFonte.descartados = s; } });
          } catch (err) {
            console.error("Erro na cotação automática Azul Cargo:", err);
            azulFonte.erro = err;
          } finally {
            setIsQuotingAzul(false);
          }
        })(),
        (async () => {
          transpResults = await transportadorasPromise;
        })(),
        (async () => {
          if (!cidade || !uf) {
            setIsQuotingVeppo(false);
            return;
          }
          try {
            veppoResults = await solicitarCotacaoVeppo({
              peso: resumo.pesoTotal,
              valor: resumo.subtotalProdutos,
              cidade,
              uf,
              id_int: idIntParaCorteVeppo(form.id_int)
            }, { aoNaoCotar: () => { veppoFonte.naoCotou = true; } });
          } catch (err) {
            console.error("Erro na cotação automática VEPPO:", err);
            veppoFonte.erro = err;
          } finally {
            setIsQuotingVeppo(false);
          }
        })()
      ]);

      // Resposta tardia: o estado do formulário foi trocado/restaurado pela
      // vinculação de cliente depois que esta cotação começou — descarta tudo
      // (não grava fretes nem avança as chaves de destino/embarque).
      if (cotacaoEpochRef.current !== epochAtStart) {
        return;
      }
      setFretesNaoCotados(fontesQueNaoCotaram([sedexFonte, azulFonte, transpFonte, veppoFonte]));

      // Sem o card "Retirada Local" (14/09/2026): ele duplicava o botao RETIRA
      // da barra de modalidade. Retirada se declara la, nao escolhendo cotacao.
      // Cards de cotacao: origem COTACAO e valor cotado (lib/origem-frete, 21/10/2026).
      const allResults = marcarComoCotacao([...sedexResults, ...azulResults, ...transpResults, ...veppoResults], cep);

      setForm((prev) => {
        // Preservação de frete só vale para mudanças de peso/produto no mesmo destino. Mudança de endereço invalida a cotação anterior.
        let nextEscolhidoId = "";
        let foundMatch = false;

        const manualFretes = prev.fretes
          .filter((f) => f.id.startsWith("manual_") || f.observacao === "Cadastro manual")
          .map((f) => ({ ...f, escolhido: false }));

        let currentChosen = prev.fretes.find((f) => f.id === prev.freteEscolhidoId || f.escolhido);
        let isManual = currentChosen && (currentChosen.id.startsWith("manual_") || currentChosen.observacao === "Cadastro manual");

        if (isDestChanged) {
          currentChosen = undefined;
          isManual = false;
        }

        const updatedResults = allResults.map((newFrete) => {
          if (currentChosen && !isManual && areFreightsEqual(newFrete, currentChosen)) {
            nextEscolhidoId = newFrete.id;
            foundMatch = true;
            // Motoboy interno com valor digitado: fica o digitado, so o cotado
            // se atualiza (lib/origem-frete, 27/10/2026). Os demais: o card novo.
            return { ...recotacaoAutomaticaDoEscolhido(currentChosen, newFrete, prev.idTransportadoraCliente, clientePodeEditarFrete), escolhido: true };
          }
          return { ...newFrete, escolhido: false };
        });

        if (currentChosen && isManual) {
          nextEscolhidoId = currentChosen.id;
          foundMatch = true;
          manualFretes.forEach((f) => {
            if (f.id === currentChosen.id) {
              f.escolhido = true;
            }
          });
        }

        const preservedFretes: PropostaFrete[] = [];
        if (currentChosen && !foundMatch) {
          nextEscolhidoId = currentChosen.id;
          foundMatch = true;
          if (!isManual) {
            let obs = currentChosen.observacao;
            if (obs && obs.includes("(Preservado)")) {
              // Keep it
            } else {
              obs = obs ? `${obs} (Preservado)` : "Frete preservado";
            }

            const isRetirada = 
              normalizeName(currentChosen.transportadora).includes("retirada") || 
              normalizeName(currentChosen.transportadora).includes("retira") ||
              normalizeName(currentChosen.servico).includes("retirada") ||
              normalizeName(currentChosen.servico).includes("retira");

            // Escolhido fora da cotacao nova: o valor digitado do motoboy interno
            // nao fica as cegas, volta ao ultimo cotado (lib/origem-frete).
            preservedFretes.push(preservadoSemCotacao({
              ...currentChosen,
              escolhido: true,
              observacao: obs,
              pesoUsado: isRetirada ? resumo.pesoTotal : currentChosen.pesoUsado,
              valor: isRetirada ? 0.00 : currentChosen.valor,
              // Preservado com o peso antigo = frete desatualizado (19/12/2026,
              // caso 26717): trava cobrança e liberação até escolher outro.
              desatualizado: !isRetirada && (currentChosen.desatualizado === true || pesoDivergeDaCotacao(resumo.pesoTotal, currentChosen.pesoUsado))
            }));
          } else {
            manualFretes.forEach((f) => {
              if (f.id === currentChosen.id) {
                f.escolhido = true;
              }
            });
          }
        }

        // Cotação nova (sem escolha anterior e mesmo destino): pré-seleciona o
        // SEDEX quando disponível; sem SEDEX, mantém a primeira opção.
        if (!currentChosen && !isDestChanged && updatedResults.length > 0) {
          const padrao = escolherFretePadrao(updatedResults);
          if (padrao) {
            padrao.escolhido = true;
            nextEscolhidoId = padrao.id;
          }
        }

        const merged = [...updatedResults, ...manualFretes, ...preservedFretes];

        // De-duplicate by stable key (transportadora + servico)
        const uniqueMerged: PropostaFrete[] = [];
        const seenKeys = new Set<string>();

        // Add chosen freight first to guarantee it is kept if duplicate
        const chosenFreight = merged.find(f => f.escolhido || f.id === nextEscolhidoId);
        if (chosenFreight) {
          uniqueMerged.push(chosenFreight);
          seenKeys.add(getStableFreightKey(chosenFreight));
        }

        merged.forEach((f) => {
          const key = getStableFreightKey(f);
          if (!seenKeys.has(key)) {
            uniqueMerged.push(f);
            seenKeys.add(key);
          }
        });

        // Cliente com "Pode editar valor do frete": o digitado e do pedido e volta
        // ao card que ficou escolhido, mesmo com endereco novo (lib/origem-frete).
        const digitadoDoCliente = valorDigitadoDoCliente(prev.fretes, prev.freteEscolhidoId, clientePodeEditarFrete);
        return {
          ...prev,
          fretes: reaplicarValorDigitadoDoCliente(uniqueMerged, nextEscolhidoId, digitadoDoCliente),
          freteEscolhidoId: nextEscolhidoId
        };
      });

      setLastDestinationKey(currentDestKey);
      setLastShipmentKey(currentShipKey);
    }, 600);

    return () => clearTimeout(timer);
  }, [
    form.clienteNaoCadastrado,
    form.nomeClienteLivre,
    form.cepLivre,
    form.cidadeLivre,
    form.ufLivre,
    form.enderecoId,
    currentAddress,
    resumo.pesoTotal,
    volumes,
    lastDestinationKey,
    lastShipmentKey,
    resumo.subtotalProdutos,
    form.isAvulso,
    ehComplemento,
    showToast
  ]);



  const handleBriefingChange = useCallback((draft: BriefingArtesDraft) => {
    setForm((current) => {
      if (JSON.stringify(current.briefingArtesDraft) === JSON.stringify(draft)) {
        return current;
      }
      return { ...current, briefingArtesDraft: draft };
    });
  }, []);

  function updateField<K extends keyof PropostaFormState>(field: K, value: PropostaFormState[K]) {
    if (field === "vendedor" && !canAlterarVendedor && !form.clienteNaoCadastrado) {
      return;
    }

    setForm((current) => ({ ...current, [field]: value }));
    setErrorFields((current) => current.filter((item) => item !== field));
  }

  /**
   * Campos rotulados do painel do card 4 para o pagador `item` (05/09/2026).
   *
   * Cadastro principal: le de `cliente` e dos enderecos ja em `proposalAddresses`.
   * Vinculo: le de `compradorCadastro` — o resultado inteiro da chamada que ja
   * monta `compradorAddresses`. Enquanto essa chamada nao voltou, os campos
   * dizem "Carregando…". Nada aqui consulta o banco.
   */
  function camposFiscaisDoPagador(item: { id: string; documento: string }): CampoPainel[] {
    const ehPrincipal = cliente !== null && item.id === cliente.id.toString();
    const vinculo = ehPrincipal ? null : cliente?.vinculosComerciais?.find((v) => v.id === item.id) ?? null;
    const cadastro: Cadastro | null = ehPrincipal
      ? cliente
      : vinculo && compradorCadastro && compradorCadastro.idCliente === vinculo.idClienteRelacionado
        ? compradorCadastro
        : null;
    const enderecos = ehPrincipal ? proposalAddresses : compradorAddresses;
    const carregando = !ehPrincipal && cadastro === null && loadingCompradorAddresses;
    const pendente = carregando ? "Carregando…" : "—";

    const documento = item.documento ? formatDocument(item.documento) : "";
    const ie = cadastro ? cadastro.inscricaoEstadual || (cadastro.isentoInscricaoEstadual ? "Isento" : "") : "";
    const codigo = normalizarTipoContribuinte(cadastro?.tipoContribuinte);
    const contribuinte = codigo
      ? OPCOES_TIPO_CONTRIBUINTE.find((opcao) => opcao.valor === codigo)?.rotulo ?? codigo
      : cadastro?.tipoContribuinte || "";
    const email = cadastro?.email || "";
    const fiscal = enderecoFiscalDe(enderecos);

    return [
      { rotulo: rotuloDoDocumento(item.documento), valor: documento || "—", apagado: !documento },
      { rotulo: "Inscrição estadual", valor: ie || pendente, apagado: !ie },
      { rotulo: "Contribuinte", valor: contribuinte || pendente, apagado: !contribuinte },
      { rotulo: "E-mail", valor: email || pendente, apagado: !email, span: 3 },
      { rotulo: "Endereço fiscal (principal do pagador)", valor: fiscal || pendente, apagado: !fiscal, span: 4 }
    ];
  }

  function handleSelectEndereco(newEnderecoId: string) {
    if (ehComplemento) return;
    const isSocio = form.compradorId && form.compradorId !== form.clienteId;
    if (!isSocio) {
      updateField("enderecoId", newEnderecoId);
      return;
    }

    const principalAddr = compradorAddresses.find(a => (a as any).tipo_endereco === "Principal" || a.tipo === "principal") || compradorAddresses[0];
    if (principalAddr && newEnderecoId !== principalAddr.id) {
      setPendingEnderecoSelection(newEnderecoId);
    } else {
      updateField("enderecoId", newEnderecoId);
    }
  }

  function confirmEnderecoSocio() {
    if (ehComplemento) return;
    if (!pendingEnderecoSelection) return;
    const chosenAddr = combinedAddresses.find(a => a.id === pendingEnderecoSelection);
    if (!chosenAddr?.cpfRecebedor) {
      showToast({ type: "error", title: "Ação bloqueada", description: "Não posso selecionar este endereço. Precisa incluir CPF do RECEBEDOR." });
      setPendingEnderecoSelection(null);
      return;
    }
    updateField("enderecoId", pendingEnderecoSelection);
    setPendingEnderecoSelection(null);
  }

  function cancelEnderecoSocio() {
    setPendingEnderecoSelection(null);
  }

  /**
   * Trocar o PAGADOR nao escolhe endereco de entrega (24/08/2026).
   *
   * Ate aqui esta funcao calculava o endereco principal do pagador recem
   * escolhido, gravava no formulario e mandava junto para
   * `updatePropostaFiscalDados` — que persistia `id_endereco_ent` na mesma
   * transacao do `id_faturado`. Resultado: a escolha do usuario era
   * SUBSTITUIDA sem ele pedir. Comprovado na proposta 21055 (21/08/2026
   * 15:07:23): trocar o pagador de 8469 para 342 arrastou o endereco de
   * Garanhuns-PE, escolhido, para o principal do pagador em Porto Alegre-RS.
   *
   * O QUE CONTINUA
   *   A lista de opcoes SE RECONSTROI — por isso `setCompradorAddresses` fica:
   *   e ela que faz os enderecos do novo pagador aparecerem na secao 5. O que
   *   sai e apenas a ESCOLHA automatica.
   *
   *   Se o endereco ja selecionado seguir na lista nova, ele permanece
   *   selecionado sozinho: ninguem o toca. Se sair da lista, quem limpa e o
   *   efeito "Adjust selected address", logo acima — que desde hoje limpa em
   *   vez de eleger um substituto.
   *
   * `id_faturado` continua sendo gravado normalmente.
   */
  async function handleSelectComprador(id: string) {
    const nextId = form.compradorId === id ? "" : id;
    updateField("compradorId", nextId);

    if (form.id_int === "NOVO" || !cliente) return;
    
    const idIntNum = Number(form.id_int);
    let targetClienteIdRelacionado = cliente.idCliente;
    
    if (nextId && nextId !== cliente.id.toString()) {
       const vinculo = cliente.vinculosComerciais?.find((v) => v.id === nextId);
       if (vinculo) {
         targetClienteIdRelacionado = vinculo.idClienteRelacionado;
         
         try {
           const { cadastro } = await getCadastroCompleto(vinculo.idClienteRelacionado);
           if (cadastro) {
              // Reconstroi as opcoes da secao 5. NAO escolhe nada.
              setCompradorAddresses(cadastro.enderecos || []);

              // O aviso continua valendo, e agora vale mais: sem endereco do
              // pagador na lista, quem precisa escolher e o usuario.
              if ((cadastro.enderecos || []).length === 0) {
                 showToast({ type: "warning", title: "Pagador sem endereço", description: "Pagador alterado, mas ele não possui endereço cadastrado." });
              }
           }
         } catch(e) {
           console.error("Erro fetch enderecos do pagador:", e);
         }
       }
    }
    
    const { success, errorMessage } = await updatePropostaFiscalDados(idIntNum, targetClienteIdRelacionado);
    if (!success) {
      showToast({ type: "error", title: "Falha ao salvar pagador", description: errorMessage || "Não foi possível atualizar os dados fiscais na proposta." });
    }
  }

  /**
   * O sócio voltou pronto da rota: pagador já gravado no banco, vínculo criado.
   *
   * Aqui é só alinhar a TELA, sem recarregar a página: o vínculo entra na lista
   * "Outras opções de pagador" e vira o selecionado.
   *
   * ID DO VÍNCULO (15/12/2026): o pagador selecionado é o id da linha de
   * `clientes_socios`, o mesmo que a lista carregada do banco usa e que o Salvar
   * procura. Antes ia o número do cliente: o Salvar não achava o vínculo,
   * gravava o cliente principal como pagador e o CEP vazio, e só o segundo
   * Salvar (depois de sair e entrar) acertava — 37 casos em 60 dias, ex. 26626.
   *
   * ENTREGA (15/12/2026, regra do Everton): trocar o pagador não muda a entrega
   * nem o frete. O principal do sócio só é pré-escolhido quando a proposta ainda
   * não tem entrega; havendo uma, ela fica (e o frete, que depende dela, também).
   * Nada é gravado até o Salvar, como desde 21/08/2026.
   */
  function aplicarSocioPagador(socio: SocioConfirmado) {
    const jaListado = (cliente?.vinculosComerciais ?? []).find(
      (v) => Number(v.idClienteRelacionado) === Number(socio.idCliente)
    );
    const idDoVinculo = jaListado?.id ?? socio.idVinculo ?? String(socio.idCliente);

    setCliente((atual) => {
      if (!atual) return atual;
      const jaTem = (atual.vinculosComerciais ?? []).some(
        (v) => Number(v.idClienteRelacionado) === Number(socio.idCliente)
      );
      if (jaTem) return atual;
      return {
        ...atual,
        vinculosComerciais: [
          ...(atual.vinculosComerciais ?? []),
          {
            id: idDoVinculo,
            idClienteRelacionado: socio.idCliente,
            nome: socio.fantasia || socio.nome,
            documento: socio.documento,
            tipoRelacao: socio.tipoRelacao
          }
        ]
      };
    });

    updateField("compradorId", idDoVinculo);
    const entregaJaEscolhida = Boolean(formRef.current.enderecoId);

    void (async () => {
      try {
        const { cadastro } = await getCadastroCompleto(socio.idCliente);
        if (!cadastro) return;
        setCompradorAddresses(cadastro.enderecos || []);
        // Sem entrega escolhida, o principal do sócio (ou o primeiro) é
        // pré-escolhido; o usuário troca depois se quiser.
        if (entregaJaEscolhida || formRef.current.enderecoId) return;
        const principal =
          (cadastro.enderecos || []).find((e) => (e.tipo || "").trim().toLowerCase() === "principal") ||
          (cadastro.enderecos || [])[0];
        if (principal) updateField("enderecoId", principal.id);
      } catch (erro) {
        console.error("[OrcamentoFormPage] Falha ao carregar endereços do sócio novo:", erro);
      }
    })();
  }

  function recalculateItem(item: PropostaItem, nextBonusPercent = bonusPercent, nextClienteParam = cliente, preservePrice = false) {
    let nextValorUnitario = item.valorUnitario;
    let nextValorFixo = item.valorFixo;

    // preservePrice: mantém o valor unitário/fixo já presente no item (edição manual
    // autorizada). Quando false, reaplica o preço automático do produto ou da tabela
    // especial do cliente — comportamento padrão para quem não tem permissão e para
    // o repricing ao (re)selecionar o cliente.
    if (!preservePrice) {
      if (nextClienteParam?.usaPrecoFixo && nextClienteParam.precosFixos) {
        const pFixo = nextClienteParam.precosFixos.find(p => p.id_produto === item.id_produto);
        if (pFixo) {
          nextValorUnitario = pFixo.preco_fixo;
          nextValorFixo = 0;
        } else {
          nextValorUnitario = item.produto.valorUnt;
          nextValorFixo = item.produto.valorFixo;
        }
      } else {
        nextValorUnitario = item.produto.valorUnt;
        nextValorFixo = item.produto.valorFixo;
      }
    }

    const updatedItem = { ...item, valorUnitario: nextValorUnitario, valorFixo: nextValorFixo };
    const totals = calculateItemSubtotal(updatedItem, nextBonusPercent);

    return {
      ...updatedItem,
      ...totals,
      pesoTotal: calculateItemWeight(updatedItem)
    };
  }
  const handleClearCliente = useCallback((searchReset: string = "") => {
    setCliente(null);
    setClientSearch(searchReset);
    setProposalContacts([]);
    setProposalAddresses([]);
    updateField("clienteId", "");
    updateField("contatoId", "");
    updateField("enderecoId", "");
    updateField("compradorId", "");
    updateField("vendedor", "");
    updateField("empresa", "");
    if (searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [updateField]);

  // ── Vincular cliente cadastrado a proposta manual (modo edição) ───────────
  function iniciarVinculacaoCliente() {
    // Regra financeira completa: qualquer cobrança ativa OU pagamento
    // confirmado bloqueia a troca de cliente — inclusive para admin/superadmin.
    // (O save de proposta paga iria para /api/orcamentos/editar-paga, que
    // rejeita id_cliente divergente do banco; e trocar o cliente sob cobrança
    // emitida geraria inconsistência financeira.)
    if (hasActiveCobranca || isPropostaPagaAtual) {
      showToast({
        type: "error",
        title: "Vinculação bloqueada",
        description: "Esta proposta possui cobrança ativa ou pagamento confirmado. Cancele as cobranças antes de vincular um cliente cadastrado."
      });
      return;
    }

    vinculacaoBackupRef.current = {
      form,
      cliente,
      clientSearch,
      proposalContacts,
      proposalAddresses,
      lastDestinationKey,
      lastShipmentKey,
      nomeClienteManual: form.nomeClienteLivre || proposta?.cliente?.nome || "Cliente não cadastrado",
    };
    cotacaoEpochRef.current += 1; // descarta cotações em voo do destino manual
    setIsVinculandoCliente(true);
    setForm((prev) => ({
      ...prev,
      clienteNaoCadastrado: false,
      clienteId: "",
      contatoId: "",
      enderecoId: "",
      compradorId: "",
      nomeClienteLivre: "",
      cepLivre: "",
      cidadeLivre: "",
      ufLivre: ""
    }));
    setCliente(null);
    setClientSearch("");
    setClientResults([]);
    setShowClientResults(false);
    setProposalContacts([]);
    setProposalAddresses([]);
    window.setTimeout(() => searchInputRef.current?.focus(), 0);
    showToast({
      type: "info",
      title: "Vinculação de cliente",
      description: "Busque o cliente cadastrado. Preços e frete serão recalculados pelo cadastro selecionado."
    });
  }

  function cancelarVinculacaoCliente() {
    const backup = vinculacaoBackupRef.current;
    if (!backup) {
      setIsVinculandoCliente(false);
      return;
    }
    cotacaoEpochRef.current += 1; // descarta cotações tardias disparadas durante a vinculação
    setForm(backup.form);
    setCliente(backup.cliente);
    setClientSearch(backup.clientSearch);
    setProposalContacts(backup.proposalContacts);
    setProposalAddresses(backup.proposalAddresses);
    setLastDestinationKey(backup.lastDestinationKey);
    setLastShipmentKey(backup.lastShipmentKey);
    setClientResults([]);
    setShowClientResults(false);
    vinculacaoBackupRef.current = null;
    setIsVinculandoCliente(false);
  }

  // Conclui a vinculação após save bem-sucedido: registra a troca no
  // Histórico e limpa o backup ANTES de qualquer onReload — a prop `proposta`
  // recarregada já nasce com o cliente oficial e o backup não pode "vazar"
  // para um cancelamento posterior.
  function concluirVinculacaoAposSave(finalIdInt: number | string, formSalvo: PropostaFormState) {
    const backup = vinculacaoBackupRef.current;
    if (!backup) return;
    vinculacaoBackupRef.current = null;
    setIsVinculandoCliente(false);
    void registrarMensagemSistemaProposta({
      idInt: Number(finalIdInt) || 0,
      idCliente: Number(formSalvo.clienteId) || null,
      mensagem: `Cliente manual "${backup.nomeClienteManual}" vinculado ao cadastro #${formSalvo.clienteId}${cliente?.nome ? ` — ${cliente.nome}` : ""}.`,
      setor: "Sistema"
    }).catch((err) => {
      console.warn("[OrcamentoFormPage] Falha ao registrar histórico da vinculação de cliente:", err);
    });
  }

  async function selectCliente(basicCliente: Cadastro) {
    setShowClientResults(false);
    setClientSearch(`${basicCliente.idCliente} - ${basicCliente.nome}`);
    setErrorFields((current) => current.filter((item) => item !== "clienteId"));
    
    try {
      const res = await getCadastroCompleto(basicCliente.idCliente);
      const nextCliente = res.cadastro || basicCliente;
      const enderLista = nextCliente.enderecos || [];
      const nextEndereco = enderLista.find(e => e.tipo === "entrega") 
        || enderLista.find(e => e.tipo === "principal") 
        || enderLista[0];
      // Cliente escolhido agora: só os contatos ativos (lib/contatos-ativos).
      const nextContacts = contatosParaEscolher(nextCliente.contatos || []);
      const nextBonus = bonusDoFormulario(proposta, nextCliente);
      const recalculatedItems = form.itens.map((item) => recalculateItem(item, nextBonus, nextCliente));

      setCliente(nextCliente);
      setProposalContacts(nextContacts);
      setProposalAddresses(nextCliente.enderecos || []);
      
      const defaultVendedor = getClienteVendedorPadrao(nextCliente);
      const hasSeller = defaultVendedor && defaultVendedor !== "Não informado";
      if (!hasSeller) {
        showToast({
          type: "warning",
          title: "Vendedor não vinculado",
          description: "Este cliente não possui um vendedor padrão cadastrado. Selecione o vendedor manualmente."
        });
      }
      const fallbackEmpresa = nextCliente.empresaPadrao && nextCliente.empresaPadrao !== "Não informado"
        ? nextCliente.empresaPadrao
        : "Ideal Grafica";

      setForm((current) => ({
        ...current,
        clienteId: nextCliente.idCliente.toString(),
        contatoId: nextContacts[0]?.id ?? "",
        enderecoId: nextEndereco?.id ?? "",
        compradorId: nextCliente.id ? nextCliente.id.toString() : nextCliente.idCliente.toString(),
        vendedor: hasSeller ? defaultVendedor : "",
        empresa: fallbackEmpresa && fallbackEmpresa !== "Não informado" ? fallbackEmpresa : current.empresa,
        itens: recalculatedItems,
        fretes: [],
        freteEscolhidoId: ""
      }));

      const isApenasVendedor = user?.isSeller === true && !user?.isGerente && !user?.isAdmin && !user?.isSuperAdmin;
      if (isApenasVendedor && hasSeller && user?.name) {
        if (normalizeName(defaultVendedor) !== normalizeName(user.name)) {
          setCarteiraWarning(defaultVendedor);
        }
      }
    } catch (err) {
      console.error("Erro ao carregar detalhes do cliente selecionado:", err);
      showToast({
        type: "error",
        title: "Erro ao selecionar cliente",
        description: "Não foi possível carregar os endereços e contatos do cliente."
      });
      
      const nextBonus = bonusDoFormulario(proposta, basicCliente);
      const recalculatedItems = form.itens.map((item) => recalculateItem(item, nextBonus));
      setCliente(basicCliente);
      setProposalContacts([]);
      setProposalAddresses([]);
      const defaultVendedor = getClienteVendedorPadrao(basicCliente);
      const hasSeller = defaultVendedor && defaultVendedor !== "Não informado";
      if (!hasSeller) {
        showToast({
          type: "warning",
          title: "Vendedor não vinculado",
          description: "Este cliente não possui um vendedor padrão cadastrado. Selecione o vendedor manualmente."
        });
      }

      const isApenasVendedor = user?.isSeller === true && !user?.isGerente && !user?.isAdmin && !user?.isSuperAdmin;
      if (isApenasVendedor && hasSeller && user?.name) {
        if (normalizeName(defaultVendedor) !== normalizeName(user.name)) {
          setCarteiraWarning(defaultVendedor);
        }
      }

      setCliente(basicCliente);
      setProposalContacts([]);
      setProposalAddresses([]);
      setForm((current) => ({
        ...current,
        clienteId: basicCliente.idCliente.toString(),
        contatoId: "",
        enderecoId: "",
        compradorId: basicCliente.id ? basicCliente.id.toString() : basicCliente.idCliente.toString(),
        vendedor: hasSeller ? defaultVendedor : "",
        empresa: basicCliente.empresaPadrao && basicCliente.empresaPadrao !== "Não informado" ? basicCliente.empresaPadrao : current.empresa,
        itens: recalculatedItems,
        fretes: [],
        freteEscolhidoId: ""
      }));
    }
  }

  function addContact() {
    // trim antes de validar: só espaço passava no teste de vazio e virava um
    // contato sem nome, que depois aparece em branco na proposta.
    const nome = contactDraft.nome.trim();
    const whatsapp = contactDraft.whatsapp.trim();

    if (!nome) {
      showToast({ type: "warning", title: "Nome obrigatório", description: "Informe o nome do contato — ele aparece na proposta enviada ao cliente." });
      return;
    }
    if (!whatsapp) {
      showToast({ type: "warning", title: "WhatsApp obrigatório", description: "Informe o WhatsApp do contato para adicionar." });
      return;
    }

    const contact: CadastroContato = {
      id: `cont_prop_${Date.now()}`,
      ...contactDraft,
      nome,
      whatsapp,
      cargo: contactDraft.cargo.trim(),
      email: contactDraft.email.trim()
    };
    contatosNovosRef.current.add(contact.id);
    setProposalContacts((current) => [...current, contact]);
    updateField("contatoId", contact.id);
    setContactDraft({ nome: "", cargo: "", whatsapp: "", email: "" });
    setIsContactModalOpen(false);
    showToast({
      type: "success",
      title: "Contato adicionado à proposta.",
      description: "Clique em Salvar alterações para gravar. Ao salvar, ele também entra no cadastro do cliente."
    });
  }

  /**
   * Contatos NOVOS desta tela (criados em "+ Adicionar novo contato" e ainda não
   * gravados). Só eles vão para o cadastro no salvar — ver
   * `lib/contato-novo-no-cadastro`. Contato do cadastro, ou o gravado só na
   * proposta antiga (`contatosDaEdicao`), nunca entra aqui.
   */
  const contatosNovosRef = useRef<Set<string>>(new Set());

  const dependenciasContatoNovo: DependenciasContatoNovo = {
    listar: async (idCliente) => {
      const client = getSupabaseClient();
      if (!client) return { ok: false, motivo: "Conexão com o banco indisponível." };
      // Só os ativos: contato novo com o nome de um inativo vira contato novo e ativo,
      // em vez de a proposta apontar para o que foi inativado.
      const { data, error } = await client
        .from("contatos")
        .select("id,nome_contato,cargo,whats,e_mail")
        .eq("id_cliente", idCliente)
        .eq("ativo", true)
        .limit(1000);
      if (error) return { ok: false, motivo: `Não foi possível ler os contatos do cliente: ${error.message}` };
      return { ok: true, contatos: data ?? [] };
    },
    criar: async (idCliente, contato) => {
      const r = await createCadastroContatos([
        {
          id_cliente: idCliente,
          nome_contato: contato.nome.trim(),
          cargo: contato.cargo.trim() || null,
          whats: contato.whatsapp.trim() || null,
          e_mail: contato.email.trim() || null
        }
      ]);
      const id = r.ids?.[0];
      if (!r.success || !id) return { ok: false, motivo: r.errorMessage || "O cadastro não devolveu o contato criado." };
      return { ok: true, id };
    }
  };

  /**
   * Grava no cadastro os contatos novos da tela e troca, na lista e no
   * formulário, o id provisório pelo id real. Devolve as trocas para o
   * salvar montar `id_contato`/`contato` com o contato real.
   */
  async function gravarContatosNovosDaTela(): Promise<
    { ok: true; trocas: Map<string, CadastroContato> } | { ok: false; motivo: string }
  > {
    const idCliente = Number(form.clienteId);
    const trocas = new Map<string, CadastroContato>();
    let falha: string | null = null;

    for (const idLocal of Array.from(contatosNovosRef.current)) {
      const local = proposalContacts.find((c) => c.id === idLocal);
      if (!local) {
        contatosNovosRef.current.delete(idLocal);
        continue;
      }
      const r = await gravarContatoNovoNoCadastro(
        idCliente,
        { nome: local.nome, cargo: local.cargo ?? "", whatsapp: local.whatsapp ?? "", email: local.email ?? "" },
        dependenciasContatoNovo
      );
      if (!r.ok) {
        falha = `${local.nome}: ${r.motivo}`;
        break;
      }
      // Achou um igual no cadastro: a proposta passa a apontar para ele, como
      // ele está gravado (o cadastro não é alterado).
      const real: CadastroContato = r.existente
        ? {
            id: r.id,
            nome: String(r.existente.nome_contato ?? "").trim(),
            cargo: String(r.existente.cargo ?? ""),
            whatsapp: String(r.existente.whats ?? ""),
            email: String(r.existente.e_mail ?? "")
          }
        : { ...local, id: r.id };
      trocas.set(idLocal, real);
      contatosNovosRef.current.delete(idLocal);
    }

    // Aplica o que já gravou mesmo se um contato seguinte falhou: assim o
    // próximo salvar não cria de novo o que já está no cadastro.
    if (trocas.size > 0) {
      setProposalContacts((current) => {
        const resultado: CadastroContato[] = [];
        for (const c of current) {
          const real = trocas.get(c.id) ?? c;
          if (!resultado.some((r) => r.id === real.id)) resultado.push(real);
        }
        return resultado;
      });
      setForm((current) => {
        const real = trocas.get(current.contatoId);
        return real ? { ...current, contatoId: real.id } : current;
      });
    }

    return falha ? { ok: false, motivo: falha } : { ok: true, trocas };
  }

  // `openEditContact` saiu em 14/11/2026 com a lista da tabela contatos da aba
  // Geral (contatos do pedido pelo ChatGuru). A edição segue no cadastro do cliente.

  function saveEditedContact() {
    // Mesmo cuidado do addContact: sem trim, um espaço em branco passava e
    // apagava o nome de um contato que já estava correto.
    const nome = editContactDraft.nome.trim();
    const whatsapp = editContactDraft.whatsapp.trim();

    if (!nome) {
      showToast({ type: "warning", title: "Nome obrigatório", description: "Informe o nome do contato — ele aparece na proposta enviada ao cliente." });
      return;
    }
    if (!whatsapp) {
      showToast({ type: "warning", title: "WhatsApp obrigatório", description: "Informe o WhatsApp do contato para salvar." });
      return;
    }

    setProposalContacts((current) =>
      current.map((c) => (c.id === editingContactId ? { ...c, ...editContactDraft, nome, whatsapp } : c))
    );

    const ehContatoNovo = editingContactId !== null && contatosNovosRef.current.has(editingContactId);
    setEditingContactId(null);
    showToast({
      type: "success",
      title: "Contato alterado na proposta.",
      description: ehContatoNovo
        ? "Clique em Salvar alterações para gravar. Ao salvar, o contato entra no cadastro do cliente com estes dados."
        : "Clique em Salvar alterações para gravar. A alteração vale só para esta proposta; o cadastro do cliente não muda."
    });
  }

  async function addAddress() {
    if (!form.clienteId) {
      showToast({ type: "warning", title: "Cliente obrigatório", description: "Selecione o cliente da proposta antes de adicionar um novo endereço." });
      return;
    }

    if (!addressDraft.cep || !addressDraft.endereco || !addressDraft.numero || !addressDraft.cidade || !addressDraft.uf) {
      showToast({ type: "warning", title: "Endereço incompleto", description: "Preencha CEP, logradouro, número, cidade e UF." });
      return;
    }

    if (addressModalMode === "edit" && editingAddressId) {
      // Complemento: a entrega e a do principal; editar daqui mudaria o endereco dele.
      if (ehComplemento) {
        showToast({ type: "warning", title: `Endereço herdado do pedido #${form.idIntPedidoPrincipal}`, description: "Altere o endereço de entrega no pedido principal." });
        return;
      }
      setIsSavingAddress(true);
      try {
        /*
          ENDERECO PRINCIPAL NAO E ALTERADO POR AQUI (pedido 23320, 09/10/2026).
          O servico decide: endereco de entrega e editado como sempre; principal
          (ou o unico do cadastro) e o que outro pedido ou orcamento usa
          (23/12/2026, 26918) ficam intactos e o digitado vira um endereco de
          ENTREGA novo — ou reaproveita um identico. Nesses casos o pedido passa
          a apontar para ele, como em "Adicionar novo endereco".
        */
        const eraPrincipal = addressDraft.tipo === "principal";
        const idIntAtual = form.id_int === "NOVO" ? null : Number(form.id_int) || null;
        const { success, data, errorMessage, acao, compartilhado } = await salvarEnderecoDeEntregaDaProposta(
          editingAddressId,
          { ...addressDraft },
          idIntAtual
        );

        if (!success || !data) {
          showToast({ type: "error", title: "Erro ao atualizar endereço", description: errorMessage || "Não foi possível atualizar o endereço no banco." });
          return;
        }

        const fecharModalDeEndereco = () => {
          setAddressDraft({ tipo: "entrega", cep: "", endereco: "", numero: "", complemento: "", bairro: "", cidade: "", uf: "", recebedor: "", cpfRecebedor: "" });
          setEditingAddressId(null);
          setAddressModalMode("create");
          setIsAddressModalOpen(false);
        };

        if (acao === "sem_mudanca") {
          fecharModalDeEndereco();
          showToast({ type: "info", title: "Nada foi alterado no endereço." });
          return;
        }

        if (acao === "criado" || acao === "reutilizado") {
          // O endereco novo entra na mesma lista de onde veio o que foi aberto:
          // a do pagador, quando o card era dele; senao, a do cliente.
          const eraDoPagador = compradorAddresses.some((addr) => addr.id === editingAddressId);
          const incluir = (current: CadastroEndereco[]) =>
            current.some((addr) => addr.id === data.id)
              ? current.map((addr) => (addr.id === data.id ? { ...addr, ...data } : addr))
              : [...current, data];
          if (eraDoPagador) setCompradorAddresses(incluir);
          else setProposalAddresses(incluir);
          setEnderecosRegravados((current) => ({ ...current, [data.id]: data }));
          updateField("enderecoId", data.id);
          fecharModalDeEndereco();
          showToast({
            type: "success",
            title: acao === "criado" ? "Endereço de entrega criado." : "Endereço de entrega já cadastrado foi selecionado.",
            description:
              !eraPrincipal && compartilhado
                ? "O endereço anterior é usado em outro pedido e não foi alterado. Clique em Salvar alterações para este pedido usar o novo."
                : "O endereço principal não foi alterado: ele é o fiscal e só muda no cadastro do cliente. Clique em Salvar alterações para este pedido usar o novo."
          });
          return;
        }

        /*
          O registro devolvido pela gravacao entra nas tres pontas: nas duas
          listas que o bloco 5 usa (a do cliente e a do pagador, porque o card
          editado pode ser de qualquer uma) e no mapa que vence a foto antiga
          da proposta. O merge preserva o que o UPDATE nao escreve — a
          Referencia (`obs`) nao volta no SELECT e sumiria do card.
        */
        setProposalAddresses((current) =>
          current.map((addr) => (addr.id === editingAddressId ? { ...addr, ...data } : addr))
        );
        setCompradorAddresses((current) =>
          current.map((addr) => (addr.id === editingAddressId ? { ...addr, ...data } : addr))
        );
        setEnderecosRegravados((current) => ({ ...current, [editingAddressId]: data }));
        setAddressDraft({ tipo: "entrega", cep: "", endereco: "", numero: "", complemento: "", bairro: "", cidade: "", uf: "", recebedor: "", cpfRecebedor: "" });
        setEditingAddressId(null);
        setAddressModalMode("create");
        setIsAddressModalOpen(false);
        showToast({ type: "success", title: "Endereço salvo com sucesso." });
      } catch (err) {
        showToast({ type: "error", title: "Erro na requisição", description: "Não foi possível salvar o endereço." });
      } finally {
        setIsSavingAddress(false);
      }
      return;
    }

    setIsSavingAddress(true);
    try {
      const { success, data, errorMessage } = await insertEnderecoProposta({
        ...addressDraft,
        id_cliente: Number(form.clienteId)
      });

      if (!success || !data) {
        showToast({ type: "error", title: "Erro ao salvar endereço", description: errorMessage || "Não foi possível salvar o endereço no banco." });
        return;
      }

      setProposalAddresses((current) => [...current, data]);
      // Complemento: o endereco novo vai para o cadastro, mas a entrega continua
      // sendo a do principal.
      if (!ehComplemento) updateField("enderecoId", data.id);
      setAddressDraft({ tipo: "entrega", cep: "", endereco: "", numero: "", complemento: "", bairro: "", cidade: "", uf: "", recebedor: "", cpfRecebedor: "" });
      setIsAddressModalOpen(false);
      showToast({ type: "success", title: "Endereço adicionado à proposta." });
    } catch (err) {
      showToast({ type: "error", title: "Erro na requisição", description: "Ocorreu um problema ao tentar persistir o endereço." });
    } finally {
      setIsSavingAddress(false);
    }
  }

  /**
   * Produto repetido é permitido (mesmo produto com variações/configurações
   * diferentes na mesma proposta). Quando o id_produto já existe, o usuário
   * decide no modal: ajustar o item existente ou criar uma nova linha.
   */
  async function addProduct(productId: string) {
    const produto = produtos.find((item) => item.id_produto.toString() === productId.toString());

    if (!produto) {
      return;
    }

    const itensDoProduto = form.itens.filter(
      (item) => item.id_produto === produto.id_produto && item.statusItem !== "REMOVIDO"
    );

    if (itensDoProduto.length > 0) {
      // Alvo de "Atualizar quantidade": a última linha do produto na proposta.
      setDuplicateProductPrompt({
        productId: produto.id_produto.toString(),
        nomeProduto: produto.nomeReal,
        idProduto: produto.id_produto,
        existingItemId: itensDoProduto[itensDoProduto.length - 1].id,
        totalLinhas: itensDoProduto.length
      });
      return;
    }

    await addProductLine(productId);
  }

  /** Insere de fato uma nova linha do produto no orçamento. */
  async function addProductLine(productId: string) {
    const produto = produtos.find((item) => item.id_produto.toString() === productId.toString());

    if (!produto) {
      return;
    }

    const initialQty = produto.quantidade_minima_venda ?? 1000;

    let precoFixoBase: number | undefined = undefined;
    if (cliente?.usaPrecoFixo && cliente.precosFixos) {
      const precoFixoData = cliente.precosFixos.find(p => p.id_produto === produto.id_produto);
      if (precoFixoData) {
        precoFixoBase = precoFixoData.preco_fixo;
      }
    }

    try {
      const vinculos = await listProdutoVariacaoVinculos(produto.id_produto, { soAtivasNoProduto: true });
      const enrichedProduto = {
        ...produto,
        variacoes: vinculos
      };
      // "Trazer selecionado" do cadastro: as opcoes marcadas ja vem escolhidas no item novo.
      const item = createItemFromProduto(enrichedProduto, initialQty, bonusPercent, false, precoFixoBase, { trazerSelecionadas: true });
      updateField("itens", [...form.itens, item]);
      setOpenItemIds((current) => ({ ...current, [item.id]: true }));
      setItemNovoParaFocar(item.id);
      showToast({ type: "success", title: "Produto adicionado", description: `${produto.nomeReal} incluído no orçamento.` });
    } catch (err) {
      console.error("Erro ao carregar variações do produto:", err);
      const item = createItemFromProduto(produto, initialQty, bonusPercent, false, precoFixoBase);
      updateField("itens", [...form.itens, item]);
      setOpenItemIds((current) => ({ ...current, [item.id]: true }));
      setItemNovoParaFocar(item.id);
      showToast({ type: "success", title: "Produto adicionado", description: `${produto.nomeReal} incluído no orçamento.` });
    }
  }


  const handleRemoveProductClick = (itemId: string) => {
    const item = form.itens.find((i) => i.id === itemId);
    if (!item) return;

    // 🔒 Verificar cobrança ativa ANTES de permitir remoção visual
    const targetIdInt = form.id_int && form.id_int !== "NOVO" ? Number(form.id_int) : null;
    if (targetIdInt) {
      const cobrancasDaProposta = getCobrancasByProposta(targetIdInt);
      const cobrancaAtiva = cobrancasDaProposta.some(
        (c) => c.status !== "CANCELADO"
      );
      if (cobrancaAtiva) {
        // Sem permissão de editar proposta paga nem caminho do faturado a
        // vencer → bloqueio total (comportamento anterior).
        if (!canEditarPropostaPaga && !podeEditarPeloFaturado) {
          showToast({
            type: "error",
            title: "Remoção bloqueada",
            description: "Não é possível remover produtos pois existe uma cobrança ativa. Cancele ou exclua a cobrança pendente antes."
          });
          return; // Produto NÃO some da tela
        }
        // Com permissão: permitir inativação lógica reversível, EXCETO se o item já tem
        // vínculo de pedido/arte/produção — nesse caso a produção/NF precisa ser tratada antes.
        const temVinculoProducao = form.pedidosModelos.some(
          (m) =>
            (((m.id_produto_proposta_origem && item.id_produto_proposta_origem && m.id_produto_proposta_origem === item.id_produto_proposta_origem) ||
              (m.item_temp_id && m.item_temp_id === item.id))) &&
            (m.isPersisted || (!!m.status_producao && m.status_producao.trim() !== "") || (!!m.status_arte && m.status_arte.trim() !== ""))
        );
        if (temVinculoProducao) {
          showToast({
            type: "error",
            title: "Inativação bloqueada",
            description: "Este produto já possui pedido/arte/produção vinculada. Cancele ou conclua a produção (e a NF, se houver) antes de inativá-lo."
          });
          return; // Produto NÃO some da tela
        }
        // Autorizado e sem vínculo → segue para o confirm (inativação lógica reversível).
      }
    }

    if (process.env.NODE_ENV === "development") {
      console.log("[DEV] handleRemoveProductClick:", {
        itemId,
        nome: item.nome,
        id_produto_proposta_origem: item.id_produto_proposta_origem ?? null,
      });
    }

    setDeletingProductId(itemId);
    setDeleteProductConfirmOpen(true);
  };

  const confirmRemoveProduct = async () => {
    if (!deletingProductId) return;
    const item = form.itens.find((i) => i.id === deletingProductId);
    if (!item) {
      setDeleteProductConfirmOpen(false);
      setDeletingProductId(null);
      return;
    }

    const dbId = item.id_produto_proposta_origem ?? null;
    const isRealDbItem = dbId !== null && dbId > 0;

    if (process.env.NODE_ENV === "development") {
      console.log("[DEV] confirmRemoveProduct — DELETE IMEDIATO:", {
        item_id_local: deletingProductId,
        id_produto_proposta_origem: dbId,
        isRealDbItem,
      });
    }

    const isPaidProposal = canEditarPropostaPaga && hasActiveCobranca;

    if (isPaidProposal) {
      // Inativação lógica para proposta paga (não adiciona em deletedProdutoPropostaIds)
      setForm(prev => ({
        ...prev,
        itens: prev.itens.map(it => it.id === deletingProductId ? { ...it, statusItem: "CANCELADO" } : it),
      }));
      setDeleteProductConfirmOpen(false);
      setDeletingProductId(null);
      showToast({ type: "success", title: "Produto inativado", description: "O produto foi marcado como cancelado/inativo localmente. Salve para persistir." });
      return;
    }

    // Se item existe no banco: DELETE imediatamente (cascade remove pedidos_modelos)
    if (isRealDbItem) {
      setIsDeletingProduct(true);
      try {
        const client = getSupabaseClient();
        if (!client) throw new Error("Sistema indisponível no momento. Tente novamente.");

        const { data: deletedRows, error: deleteError } = await client
          .from("produtos_proposta")
          .delete()
          .eq("id", dbId)
          .select("id");

        if (process.env.NODE_ENV === "development") {
          console.log("[DEV] Retorno do DELETE imediato:", { deletedRows, deleteError });
        }

        if (deleteError) {
          showToast({
            type: "error",
            title: "Erro ao excluir produto",
            // O motivo real (ex.: modelo já marcado como impresso), não "tente novamente".
            description: motivoDaExclusaoRecusada(deleteError)
          });
          return; // Produto NÃO some da tela
        }

        if (!deletedRows || deletedRows.length === 0) {
          showToast({
            type: "error",
            title: "Erro ao excluir produto",
            description: "O produto não foi encontrado no banco ou a exclusão foi bloqueada. Recarregue a página."
          });
          return; // Produto NÃO some da tela
        }

        // DELETE confirmado — agora remove do estado local
        if (process.env.NODE_ENV === "development") {
          console.log("[DEV] DELETE confirmado. Removendo produto do estado local.");
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Erro desconhecido ao excluir produto.";
        showToast({ type: "error", title: "Erro ao excluir produto", description: msg });
        return;
      } finally {
        setIsDeletingProduct(false);
      }
    }

    // Remove produto e modelos vinculados do estado visual
    const newItens = form.itens.filter((current) => current.id !== deletingProductId);
    let newModelos = form.pedidosModelos;
    newModelos = form.pedidosModelos.filter(
      (m) =>
        !((m.id_produto_proposta_origem && item.id_produto_proposta_origem && m.id_produto_proposta_origem === item.id_produto_proposta_origem) ||
          (m.item_temp_id && m.item_temp_id === item.id))
    );

    setForm(prev => ({
      ...prev,
      itens: newItens,
      pedidosModelos: newModelos,
      // Garante que o ID não fique pendente na lista de exclusão (já foi deletado)
      deletedProdutoPropostaIds: prev.deletedProdutoPropostaIds.filter(id => id !== dbId),
    }));

    showToast({
      type: "success",
      title: "Produto excluído",
      description: isRealDbItem
        ? "Produto e seus modelos foram removidos permanentemente."
        : "Produto removido do orçamento."
    });

    setDeleteProductConfirmOpen(false);
    setDeletingProductId(null);
  };

  function updateItem(itemId: string, updater: (item: PropostaItem) => PropostaItem) {
    updateField(
      "itens",
      form.itens.map((item) => (item.id === itemId ? recalculateItem(updater(item), bonusPercent, cliente, canEditarValoresItem) : item))
    );
  }

  /**
   * Único ponto de escrita de form.pedidosModelos vindo da aba Pedido.
   *
   * Recebe um atualizador e o aplica sobre o estado corrente. A aba não entrega
   * mais o array pronto: montado a partir do array capturado no render, ele
   * desfazia alterações concorrentes (vários modelos abertos ao mesmo tempo,
   * respostas de gravação chegando depois).
   */
  const registrarLotesNaoGravados = useCallback((algum: boolean) => {
    lotesNaoGravadosRef.current = algum;
    setLotesNaoGravados(algum);
  }, []);
  const registrarAcoesDaAbaPedido = useCallback((acoes: AcoesDaAbaPedido | null) => {
    acoesDaAbaPedidoRef.current = acoes;
  }, []);

  const aplicarPatchModelos = useCallback(
    (atualizar: (prev: PedidoModeloState[]) => PedidoModeloState[]) => {
      setForm((prev) => ({ ...prev, pedidosModelos: atualizar(prev.pedidosModelos) }));
      setErrorFields((current) => current.filter((item) => item !== "pedidosModelos"));
    },
    []
  );

  /**
   * Propaga o texto consolidado de variações do item para os modelos ligados a
   * ele (aba Pedidos). O vínculo é o do próprio fluxo — id_produto_proposta_origem
   * para item já persistido, item_temp_id para item novo — nunca id_produto,
   * porque o mesmo produto pode ter várias linhas com variações diferentes.
   * A gravação em si acontece no saveProposta; aqui é só o estado da tela.
   */
  /**
   * Remove do item UMA escolha de variacao cujo grupo nao esta mais vinculado
   * ao produto (25/09/2026).
   *
   * So mexe no estado da tela: a remocao passa a valer quando o item (ou a
   * proposta) for salvo, pelo mesmo delete+insert de produtos_proposta_variacao
   * de sempre. Nada e descartado sozinho — ver `escolhasOrfas` no editor.
   */
  function removerVariacaoOrfa(itemId: string, escolhaId: string) {
    let itemAtualizado: PropostaItem | null = null;
    updateItem(itemId, (item) => {
      itemAtualizado = {
        ...item,
        variacoesEscolhidas: item.variacoesEscolhidas.filter((c) => c.id !== escolhaId)
      };
      return itemAtualizado;
    });
    if (itemAtualizado) {
      syncVariacoesTextoDosModelos(itemAtualizado);
    }
  }

  function syncVariacoesTextoDosModelos(item: PropostaItem) {
    const texto = formatVariacoesItem(item);
    setForm((prev) => ({
      ...prev,
      pedidosModelos: prev.pedidosModelos.map((m) => {
        const pertenceAoItem =
          (m.id_produto_proposta_origem && item.id_produto_proposta_origem
            && m.id_produto_proposta_origem === item.id_produto_proposta_origem) ||
          (m.item_temp_id && m.item_temp_id === item.id);
        return pertenceAoItem ? { ...m, variacoes_texto: texto } : m;
      })
    }));
  }

  /**
   * Escolha de uma opcao de variacao do item.
   *
   * O comportamento depende de `is_multiplo` do VINCULO (produto_variacoes):
   *
   *   is_multiplo = false  escolha unica — a opcao nova substitui a do grupo
   *                        (comportamento de sempre, inalterado)
   *   is_multiplo = true   alterna a opcao, preservando as demais DO MESMO
   *                        grupo. Marcar tres acessorios grava tres linhas em
   *                        produtos_proposta_variacao.
   *
   * Nos dois casos `tipoId` vazio ou desconhecido limpa o grupo inteiro — e o
   * que o "Selecione" do select de escolha unica envia.
   *
   * Valor e peso nao precisaram mudar: `calculateItemSubtotal` e
   * `calculateItemWeight` ja somavam TODAS as escolhas com reduce, e
   * `montarDadosItemProposta` faz o mesmo antes de gravar. O que faltava era
   * so poder ter mais de uma escolha por grupo.
   */
  function updateItemVariation(itemId: string, id_variacao: number, tipoId: string) {
    let itemAtualizado: PropostaItem | null = null;

    updateItem(itemId, (item) => {
      const vinculo = item.produto.variacoes.find((variacao) => variacao.id_variacao === id_variacao);
      // A opcao ja escolhida vale mesmo desligada neste produto depois: o item a mostra e ela sai so por desmarcar.
      const tipo =
        vinculo?.tipos.find((tipoVariacao) => tipoVariacao.id === tipoId) ??
        item.variacoesEscolhidas.find((c) => c.id_variacao === id_variacao && c.tipo.id === tipoId)?.tipo;

      const outrosGrupos = item.variacoesEscolhidas.filter((c) => c.id_variacao !== id_variacao);
      const desteGrupo = item.variacoesEscolhidas.filter((c) => c.id_variacao === id_variacao);

      let nextVariacoes = item.variacoesEscolhidas;

      if (!vinculo || !tipo) {
        // If deselected or not found, remove the choice
        nextVariacoes = outrosGrupos;
      } else {
        // O id inclui o tipo: em multipla escolha o grupo tem mais de uma
        // entrada, e sem isso as duas nasceriam com a mesma chave de render.
        const newChoice = {
          id: `pv_sel_${item.id_produto}_${id_variacao}_${tipoId}_${Date.now()}`,
          id_variacao,
          variacao: vinculo.variacao,
          tipo
        };

        if (vinculo.is_multiplo) {
          const jaMarcada = desteGrupo.some((c) => c.tipo.id === tipoId);
          const doGrupo = jaMarcada
            ? desteGrupo.filter((c) => c.tipo.id !== tipoId)
            : [...desteGrupo, newChoice];
          nextVariacoes = [...outrosGrupos, ...doGrupo];
        } else {
          nextVariacoes = [...outrosGrupos, newChoice];
        }
      }

      itemAtualizado = {
        ...item,
        variacoesEscolhidas: nextVariacoes
      };
      return itemAtualizado;
    });

    // Mantém o card da aba Pedidos coerente com a variação recém-escolhida.
    if (itemAtualizado) {
      syncVariacoesTextoDosModelos(itemAtualizado);
    }
  }

  /**
   * Fecha a edição do item E salva a proposta inteira.
   *
   * POR QUE A PROPOSTA INTEIRA, E NÃO SÓ A LINHA
   *   A aba Pedido trabalha pelo id da linha em `produtos_proposta`, que só
   *   existe depois que a proposta é salva. Gravando só a linha, um item ainda
   *   não persistido não ganhava id nenhum: o "Salvar item" fechava o card sem
   *   avisar nada, e na aba Pedido a Lista rápida não tinha onde pendurar os
   *   lotes. O vendedor ficava tentando montar a lista contra um item que, para
   *   o banco, não existia.
   *
   *   Salvar tudo resolve na origem e é o que o dono pediu: salvar item é
   *   salvar o pedido. O custo é o do "Salvar alterações" — validação global e
   *   recarregamento — e é um custo justo perto de fechar o card mentindo que
   *   gravou.
   */
  async function handleSaveItem(itemId: string) {
    const item = form.itens.find((it) => it.id === itemId);
    if (!item) return;

    // Um salvamento automático deste item já está em voo (o clique no botão
    // tirou o foco do campo e disparou o blur). Não grava de novo: só pede
    // para o card fechar quando aquele terminar bem.
    if (itemEmGravacaoRef.current === itemId) {
      fecharAoTerminarRef.current.add(itemId);
      return;
    }

    if (item.quantidade <= 0) {
      showToast({
        type: "error",
        title: "Quantidade inválida",
        description: "A quantidade do item deve ser maior que zero."
      });
      return;
    }

    if (
      item.produto.quantidade_minima_venda !== null &&
      item.produto.quantidade_minima_venda !== undefined &&
      item.quantidade < item.produto.quantidade_minima_venda
    ) {
      showToast({
        type: "error",
        title: "Quantidade mínima exigida",
        description: `Quantidade mínima para este produto: ${item.produto.quantidade_minima_venda} unidades.`
      });
      return;
    }

    if (item.produto.variacoes && item.produto.variacoes.length > 0) {
      const missingVariations = item.produto.variacoes.filter(
        (v) => v.is_obrigatorio && !item.variacoesEscolhidas.some((choice) => choice.id_variacao === v.id_variacao)
      );
      if (missingVariations.length > 0) {
        showToast({
          type: "error",
          title: "Variação obrigatória",
          description: `Selecione a opção obrigatória para: ${missingVariations.map((v) => v.variacao.nome).join(", ")}.`
        });
        setErrorFields((prev) => [...prev, `variacoes_${itemId}`]);
        return;
      }
    }

    setErrorFields((prev) => prev.filter((field) => field !== `variacoes_${itemId}`));

    const updatedItem = recalculateItem(item, bonusPercent, cliente, canEditarValoresItem);
    updateField(
      "itens",
      form.itens.map((it) => (it.id === itemId ? updatedItem : it))
    );

    // PROPOSTA PAGA (21/10/2026): o item fica so na tela, sem gravar e sem modal.
    // A diferenca e decidida uma vez, no "Salvar alterações" (lib/salvar-item-paga).
    // O formulario segue sujo: o aviso de saida sem salvar continua valendo.
    if (salvarItemSoNaTela({ modo: mode, propostaPaga: isPropostaPagaAtual })) {
      setOpenItemIds((prev) => ({ ...prev, [itemId]: false }));
      const aviso = avisoDaDiferencaNaTela(calcularDiferencaFinanceira(resumo.valorTotal, valorPagoConfirmadoAtual));
      showToast({ type: "info", title: aviso.titulo, description: aviso.descricao });
      return;
    }

    // `updateItem` já roda `recalculateItem` a cada digitação, então
    // `form.itens` está atualizado aqui e o `handleSave` pode ler o estado
    // normalmente — não há versão nova esperando para ser aplicada.
    itemEmGravacaoRef.current = itemId;
    setSavingItemId(itemId);
    try {
      // O item que acabou de entrar mudou o peso e agendou uma recotação de
      // frete. Salvar antes dela terminar reprovava na validação de frete e
      // devolvia "Frete não selecionado" — um erro de corrida, não do usuário.
      // A cotação já está agendada por conta própria; aqui só se espera.
      await aguardarCotacaoDeFrete();

      // Pelo ref, e não pelo `handleSave` do clique: a espera acima deixou
      // aquele closure para trás, com o formulário sem os fretes recém-cotados.
      const salvou = await handleSaveRef.current?.();

      // Card fecha só com o save confirmado. Fechando antes, uma reprovação na
      // validação deixava o card fechado e o item por gravar — de novo o
      // "fechou como se tivesse salvado" que este botão veio corrigir.
      if (salvou) {
        setOpenItemIds((prev) => ({ ...prev, [itemId]: false }));
      }
    } finally {
      itemEmGravacaoRef.current = null;
      fecharAoTerminarRef.current.delete(itemId);
      setSavingItemId(null);
    }
  }

  /**
   * Salvamento automático do item, quando Quantidade, Valor Unitário ou Fixo
   * perdem o foco com valor NOVO e VÁLIDO (quem decide isso é o editor).
   *
   * É o mesmo caminho do "Salvar item" e do "Salvar alterações": espera a
   * recotação de frete que a quantidade nova agendou e grava a proposta
   * inteira — é o `handleSave` que consolida `valor_total`, e por ele passam
   * todos os bloqueios de proposta paga e em produção. A diferença é que o
   * card continua aberto: o operador pode estar indo para o próximo campo.
   *
   * SÓ EM PROPOSTA JÁ GRAVADA E LIVRE. Não age:
   *   - em proposta nova: o blur criaria a proposta no meio do preenchimento;
   *   - com cobrança ativa ou no fluxo do faturado: ali salvar mexe em título
   *     e boleto e pede confirmação — continua pelo "Salvar item", que mostra
   *     os avisos de sempre;
   *   - com o formulário bloqueado (proposta paga, pendência de revisão).
   */
  async function handleAutoSalvarItem(itemId: string) {
    if (mode !== "edit") return;
    if (isFormBloqueadoPorCobranca || hasActiveCobranca || podeEditarPeloFaturado) return;
    if (itemEmGravacaoRef.current) return;
    if (!form.itens.some((it) => it.id === itemId)) return;

    itemEmGravacaoRef.current = itemId;
    setSavingItemId(itemId);
    try {
      await aguardarCotacaoDeFrete();
      // Sem recarregar a página: o operador pode estar indo para o próximo campo.
      const salvou = await handleSaveRef.current?.({ permanecerNaTela: true });
      // O "Salvar item" chegou no meio: ele queria fechar o card.
      if (salvou && fecharAoTerminarRef.current.has(itemId)) {
        setOpenItemIds((prev) => ({ ...prev, [itemId]: false }));
      }
    } finally {
      itemEmGravacaoRef.current = null;
      fecharAoTerminarRef.current.delete(itemId);
      setSavingItemId(null);
    }
  }

  function handleEditItem(itemId: string) {
    setOpenItemIds((prev) => ({ ...prev, [itemId]: true }));
  }

  /**
   * Duplica um item mantendo quantidade, preços, descontos, observações e
   * variações; a cópia entra logo abaixo do original.
   *
   * A cópia NÃO herda id_produto_proposta_origem/id_int (vínculo com a linha
   * já persistida no banco) nem os modelos do pedido do original — é uma
   * linha nova, que o usuário ajusta em seguida.
   */
  function handleDuplicateItem(itemId: string) {
    const index = form.itens.findIndex((it) => it.id === itemId);
    if (index === -1) return;

    const original = form.itens[index];
    const {
      id: _id,
      id_produto_proposta_origem: _origem,
      id_int: _idInt,
      ...rest
    } = original;

    const copia: PropostaItem = {
      ...rest,
      id: novoItemId(original.id_produto),
      statusItem: "PENDENTE",
      variacoesEscolhidas: original.variacoesEscolhidas.map((escolha) => ({ ...escolha }))
    };

    const proximosItens = [...form.itens];
    proximosItens.splice(index + 1, 0, copia);

    /**
     * PRODUTO COM MAPA DE TEATRO: o Duplicar leva os modelos (03/10/2026).
     *
     * Serve para montar outro combo de setores do mesmo mapa: a cópia nasce com
     * os mesmos setores, e o usuário tira os que não quer depois de salvar. Só
     * os modelos de mapa vão — modelo comum segue ficando de fora, como sempre.
     * A cópia leva os ids (mapa e setor) e de qual modelo ela veio; a revisão e
     * o retrato são copiados pelo salvar, direto do banco (`gravarLotesDoItem`),
     * sem passar pela tela. Arte, impressão e acabamento não vão: nasce pendente.
     */
    const modelosDeMapa = (form.pedidosModelos ?? []).filter(
      (m) =>
        Boolean(m.mapa_teatro_id && m.mapa_teatro_setor_id) &&
        ((original.id_produto_proposta_origem &&
          Number(m.id_produto_proposta_origem) === Number(original.id_produto_proposta_origem)) ||
          m.item_temp_id === original.id) &&
        Boolean(m.isPersisted ? m.id : m.mapa_teatro_copiar_de)
    );
    const copiasDeMapa: PedidoModeloState[] = modelosDeMapa.map((m, i) => ({
      tempId: `mapa_${Date.now()}_${i}`,
      item_temp_id: copia.id,
      isPersisted: false,
      id_produto_proposta_origem: null,
      nome_modelo: m.nome_modelo,
      padrao: m.padrao,
      quantidade: m.quantidade,
      tipo_numeracao: m.tipo_numeracao,
      numeracao_inicio: m.numeracao_inicio,
      numeracao_fim: m.numeracao_fim,
      verso_tipo: m.verso_tipo,
      bloco: m.bloco ?? null,
      gabarito_operacional: m.gabarito_operacional ?? null,
      variacoes_texto: m.variacoes_texto ?? null,
      Q_CAM: m.Q_CAM ?? null,
      L_CAM: m.L_CAM ?? null,
      C_INI: m.C_INI ?? null,
      status_arte: "PENDENTE",
      status_producao: "PENDENTE",
      ordem: m.ordem,
      mapa_teatro_id: m.mapa_teatro_id,
      mapa_teatro_setor_id: m.mapa_teatro_setor_id,
      mapa_teatro_nome: m.mapa_teatro_nome ?? null,
      mapa_teatro_copiar_de: m.isPersisted && m.id ? Number(m.id) : (m.mapa_teatro_copiar_de ?? null)
    }));

    setForm((current) => ({
      ...current,
      itens: proximosItens,
      pedidosModelos: [...(current.pedidosModelos ?? []), ...copiasDeMapa]
    }));
    setOpenItemIds((prev) => ({ ...prev, [copia.id]: true }));

    showToast({
      type: "success",
      title: "Produto duplicado",
      description:
        copiasDeMapa.length > 0
          ? `Nova linha de "${original.nome}" criada com ${copiasDeMapa.length} ${copiasDeMapa.length === 1 ? "modelo" : "modelos"} do mapa "${copiasDeMapa[0].mapa_teatro_nome || "de teatro"}". Salve e tire na aba Pedido os setores que não quer.`
          : `Nova linha de "${original.nome}" criada. Ajuste o que precisar.`
    });
  }

  /**
   * AS OUTRAS OPÇÕES CONTINUAM À VISTA (23/09/2026).
   *
   * `cotacao_frete` guarda só o frete escolhido, então a proposta reaberta
   * mostrava UM card: as parceiras de cálculo automático (Correios, Azul, VEPPO,
   * transportadoras) só voltavam no "Atualizar fretes". Esta função busca as
   * mesmas cotações daquele botão e SÓ ACRESCENTA as opções que faltam.
   *
   * NÃO REPREÇA O ESCOLHIDO — e é por isso que não chama `handleCotarFretes`.
   * Aquele merge, ao reencontrar o card escolhido, troca o valor dele pelo
   * recém-cotado: rodar isso sozinho na abertura mudaria o frete de toda
   * proposta aberta e salva sem ninguém pedir. Aqui o escolhido fica intacto
   * (mesmo id, mesmo valor), as chaves de "cotação desatualizada" não mudam e o
   * formulário não fica sujo (`isDirty` ignora `fretes`).
   */
  async function completarOpcoesDeFrete() {
    const endereco = combinedAddresses.find((e) => e.id === form.enderecoId);
    const cep = form.clienteNaoCadastrado ? form.cepLivre : endereco?.cep;
    const cidade = form.clienteNaoCadastrado ? form.cidadeLivre : endereco?.cidade;
    const uf = form.clienteNaoCadastrado ? form.ufLivre : endereco?.uf;
    if (!cep || resumo.pesoTotal <= 0 || volumes <= 0) return;

    const epocaNoInicio = cotacaoEpochRef.current;
    setIsQuotingSedex(true);
    setIsQuotingAzul(true);
    setIsQuotingVeppo(true);
    if (cidade && uf) setIsQuotingTransp(true);

    // Fontes que não cotaram (lib/cotacao-sem-valor, 11/11/2026).
    const sedexFonte: ResultadoDaFonte = { fonte: "SEDEX" };
    const azulFonte: ResultadoDaFonte = { fonte: "AZUL" };
    const transpFonte: ResultadoDaFonte = { fonte: "TRANSPORTADORAS" };
    const veppoFonte: ResultadoDaFonte = { fonte: "VEPPO" };
    const anotarErro = (fonte: ResultadoDaFonte) => (err: unknown) => {
      fonte.erro = err;
      return [] as PropostaFrete[];
    };

    const [sedex, azul, transp, veppo] = await Promise.all([
      solicitarCotacaoSedex({ peso: resumo.pesoTotal, cep }, { aoDescartarSemValor: (s) => { sedexFonte.descartados = s; } })
        .catch(anotarErro(sedexFonte))
        .finally(() => setIsQuotingSedex(false)),
      (uf?.toUpperCase() === "RS"
        ? Promise.resolve([] as PropostaFrete[])
        : solicitarCotacaoAzulCargo({
            peso: resumo.pesoTotal,
            cep,
            valorTotal: resumo.subtotalProdutos,
            destino: { cidade, uf },
            // Pedido já cotado recota com a margem da época (Configurações → Fretes).
            id_int: idIntParaCorteVeppo(form.id_int),
            verificarUnidade: true
          }, { aoDescartarSemValor: (s) => { azulFonte.descartados = s; } }).catch(anotarErro(azulFonte))
      ).finally(() => setIsQuotingAzul(false)),
      (cidade && uf
        ? solicitarCotacaoTransportadoras({ peso: resumo.pesoTotal, cidade, uf }).catch(anotarErro(transpFonte))
        : Promise.resolve([] as PropostaFrete[])
      ).finally(() => setIsQuotingTransp(false)),
      (cidade && uf
        ? solicitarCotacaoVeppo(
            { peso: resumo.pesoTotal, valor: resumo.subtotalProdutos, cidade, uf, id_int: idIntParaCorteVeppo(form.id_int) },
            { aoNaoCotar: () => { veppoFonte.naoCotou = true; } }
          ).catch(anotarErro(veppoFonte))
        : Promise.resolve([] as PropostaFrete[])
      ).finally(() => setIsQuotingVeppo(false))
    ]);

    // Mesma guarda da cotação automática: a vinculação de cliente mudou no meio.
    if (cotacaoEpochRef.current !== epocaNoInicio) return;
    setFretesNaoCotados(fontesQueNaoCotaram([sedexFonte, azulFonte, transpFonte, veppoFonte]));

    setForm((prev) => {
      const chavesPresentes = new Set(prev.fretes.map((f) => getStableFreightKey(f)));
      // Cards de cotacao: origem COTACAO e valor cotado (lib/origem-frete), como nas
      // outras duas portas. Sem isto o card acrescentado aqui nao travava (21/10/2026).
      const cotadas = marcarComoCotacao([...sedex, ...azul, ...transp, ...veppo], cep);
      const novas = cotadas
        .filter((f) => !ehFreteDeRetirada(f) && !chavesPresentes.has(getStableFreightKey(f)))
        .map((f) => ({ ...f, escolhido: false }));
      // Motoboy interno relido com valor digitado: a cotacao da abertura so traz o
      // cotado de referencia; o valor cobrado fica (lib/origem-frete, 27/10/2026).
      const fretesAtuais = prev.fretes.map((f) => {
        if (f.valorDigitado !== true) return f;
        const equivalente = cotadas.find((c) => getStableFreightKey(c) === getStableFreightKey(f));
        return equivalente ? atualizarCotadoDoDigitado(f, equivalente) : f;
      });
      const cotadoMudou = fretesAtuais.some((f, i) => f !== prev.fretes[i]);
      if (novas.length === 0 && !cotadoMudou) return prev;
      return { ...prev, fretes: [...fretesAtuais, ...novas] };
    });
  }

  /**
   * Dispara `completarOpcoesDeFrete` uma vez por proposta, ao chegar na aba
   * Fretes em CIF com no máximo o card gravado à vista. Proposta nova fica com a
   * cotação automática de sempre; avulsa e complemento não cotam pela tela.
   */
  const opcoesCompletadasRef = useRef<string | null>(null);
  const cardsDeFreteVisiveis = form.fretes.filter((f) => !ehFreteDeRetirada(f)).length;
  // Sem CEP ou peso ainda (endereço carregando), espera: marcar como feito antes
  // disso deixaria a proposta sem as opções até recarregar a página.
  const temBaseParaCotar =
    Boolean(form.clienteNaoCadastrado ? form.cepLivre : currentAddress?.cep) && resumo.pesoTotal > 0 && volumes > 0;
  useEffect(() => {
    if (activeFormTab !== "fretes" || form.modalidadeFrete !== "CIF") return;
    if (form.id_int === "NOVO" || form.isAvulso || ehComplemento) return;
    if (cardsDeFreteVisiveis > 1 || !temBaseParaCotar) return;
    const chave = String(form.id_int);
    if (opcoesCompletadasRef.current === chave) return;
    opcoesCompletadasRef.current = chave;
    void completarOpcoesDeFrete();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeFormTab, form.modalidadeFrete, form.id_int, form.isAvulso, ehComplemento, cardsDeFreteVisiveis, temBaseParaCotar]);

  async function handleCotarFretes() {
    if (ehComplemento) return;
    const cep = form.clienteNaoCadastrado ? form.cepLivre : combinedAddresses.find((e) => e.id === form.enderecoId)?.cep;
    const cidade = form.clienteNaoCadastrado ? form.cidadeLivre : combinedAddresses.find((e) => e.id === form.enderecoId)?.cidade;
    const uf = form.clienteNaoCadastrado ? form.ufLivre : combinedAddresses.find((e) => e.id === form.enderecoId)?.uf;

    if (!cep) {
      showToast({
        type: "error",
        title: "CEP não encontrado",
        description: form.clienteNaoCadastrado
          ? "Informe o CEP para entrega / cálculo de frete."
          : "Selecione um endereço de entrega válido com CEP para cotar."
      });
      return;
    }

    if (resumo.pesoTotal <= 0) {
      showToast({
        type: "error",
        title: "Peso inválido",
        description: "Adicione pelo menos um produto com peso maior que zero para cotar."
      });
      return;
    }

    if (volumes <= 0 || !Number.isInteger(volumes)) {
      showToast({
        type: "error",
        title: "Volumes inválido",
        description: "Informe uma quantidade de volumes válida (maior que zero)."
      });
      return;
    }

    const currentDestKey = getDestinationKey(
      form.clienteNaoCadastrado ?? false,
      form.cepLivre,
      form.cidadeLivre,
      form.ufLivre,
      form.nomeClienteLivre,
      form.enderecoId,
      currentAddress
    );
    const currentShipKey = getShipmentKey(resumo.pesoTotal, volumes, form.itens);

    const isDestChanged = currentDestKey !== lastDestinationKey;

    setIsQuotingSedex(true);
    setIsQuotingAzul(true);

    let sedexResults: PropostaFrete[] = [];
    let azulResults: PropostaFrete[] = [];
    let transpResults: PropostaFrete[] = [];
    let veppoResults: PropostaFrete[] = [];

    let sedexError = "";
    let azulError = "";
    let transpError = "";
    let veppoError = "";

    // Fontes que não cotaram (lib/cotacao-sem-valor, 11/11/2026).
    const sedexFonte: ResultadoDaFonte = { fonte: "SEDEX" };
    const azulFonte: ResultadoDaFonte = { fonte: "AZUL" };
    const transpFonte: ResultadoDaFonte = { fonte: "TRANSPORTADORAS" };
    const veppoFonte: ResultadoDaFonte = { fonte: "VEPPO" };

    let transportadorasPromise = Promise.resolve([] as PropostaFrete[]);
    if (!cidade || !uf) {
      transpError = "Cidade ou UF não preenchida no endereço de entrega.";
    } else {
      setIsQuotingTransp(true);
      transportadorasPromise = solicitarCotacaoTransportadoras({
        peso: resumo.pesoTotal,
        cidade,
        uf
      }).catch((err) => {
        console.error("Erro ao cotar Transportadoras manualmente:", err);
        transpError = err instanceof Error ? err.message : "Erro desconhecido";
        transpFonte.erro = err;
        return [];
      }).finally(() => {
        setIsQuotingTransp(false);
      });
    }

    await Promise.all([
      (async () => {
        try {
          sedexResults = await solicitarCotacaoSedex({
            peso: resumo.pesoTotal,
            cep
          }, { aoDescartarSemValor: (s) => { sedexFonte.descartados = s; } });
        } catch (err) {
          console.error("Erro ao cotar SEDEX manualmente:", err);
          sedexError = err instanceof Error ? err.message : "Erro desconhecido";
          sedexFonte.erro = err;
        } finally {
          setIsQuotingSedex(false);
        }
      })(),
      (async () => {
        if (uf?.toUpperCase() === "RS") {
          setIsQuotingAzul(false);
          return;
        }
        try {
          azulResults = await solicitarCotacaoAzulCargo({
            peso: resumo.pesoTotal,
            cep,
            valorTotal: resumo.subtotalProdutos,
            // Azul só onde há unidade de retirada (lib/unidades-azul).
            destino: { cidade, uf },
            // Pedido já cotado recota com a margem da época (Configurações → Fretes).
            id_int: idIntParaCorteVeppo(form.id_int),
            verificarUnidade: true
          }, { aoDescartarSemValor: (s) => { azulFonte.descartados = s; } });
        } catch (err) {
          console.error("Erro ao cotar Azul Cargo manualmente:", err);
          azulError = err instanceof Error ? err.message : "Erro desconhecido";
          azulFonte.erro = err;
        } finally {
          setIsQuotingAzul(false);
        }
      })(),
      (async () => {
        transpResults = await transportadorasPromise;
      })(),
      (async () => {
        setIsQuotingVeppo(true);
        try {
          veppoResults = await solicitarCotacaoVeppo({
            peso: resumo.pesoTotal,
            valor: resumo.subtotalProdutos,
            cidade: cidade!,
            uf: uf!,
            id_int: idIntParaCorteVeppo(form.id_int)
          }, { aoNaoCotar: () => { veppoFonte.naoCotou = true; } });
        } catch (err) {
          console.error("Erro ao cotar VEPPO manualmente:", err);
          veppoError = err instanceof Error ? err.message : "Erro desconhecido";
          veppoFonte.erro = err;
        } finally {
          setIsQuotingVeppo(false);
        }
      })()
    ]);

    const naoCotaram = fontesQueNaoCotaram([sedexFonte, azulFonte, transpFonte, veppoFonte]);
    setFretesNaoCotados(naoCotaram);

    // Find currently selected frete
    let currentChosen = form.fretes.find((f) => f.id === form.freteEscolhidoId || f.escolhido);
    let isManual = currentChosen && (currentChosen.id.startsWith("manual_") || currentChosen.observacao === "Cadastro manual");

    // Keep manual fretes
    const manualFretes = form.fretes
      .filter((f) => f.id.startsWith("manual_") || f.observacao === "Cadastro manual")
      .map((f) => ({ ...f, escolhido: false }));

    if (isDestChanged) {
      // Preservação de frete só vale para mudanças de peso/produto no mesmo destino. Mudança de endereço invalida a cotação anterior.
      currentChosen = undefined;
      isManual = false;
    }

    let nextEscolhidoId = "";
    let foundMatch = false;

    // Sem o card "Retirada Local" — mesma remocao da cotacao automatica acima.
    // Cards de cotacao: origem COTACAO e valor cotado (lib/origem-frete, 21/10/2026).
    const allResults = marcarComoCotacao([...sedexResults, ...azulResults, ...transpResults, ...veppoResults], cep);

    // "Atualizar fretes" e explicito: o card novo, com o valor cotado e sem a marca
    // do valor digitado do motoboy interno (lib/origem-frete, 27/10/2026).
    const updatedResults = semValorDigitado(allResults).map((newFrete) => {
      if (currentChosen && !isManual && areFreightsEqual(newFrete, currentChosen)) {
        nextEscolhidoId = newFrete.id;
        foundMatch = true;
        return { ...newFrete, escolhido: true };
      }
      return { ...newFrete, escolhido: false };
    });

    if (currentChosen && isManual) {
      nextEscolhidoId = currentChosen.id;
      foundMatch = true;
      manualFretes.forEach((f) => {
        if (f.id === currentChosen.id) {
          f.escolhido = true;
        }
      });
    }

    const preservedFretes: PropostaFrete[] = [];
    if (currentChosen && !foundMatch) {
      nextEscolhidoId = currentChosen.id;
      foundMatch = true;
      if (!isManual) {
        let obs = currentChosen.observacao;
        if (obs && obs.includes("(Preservado)")) {
          // Keep it
        } else {
          obs = obs ? `${obs} (Preservado)` : "Frete preservado";
        }

        const isRetirada = 
          normalizeName(currentChosen.transportadora).includes("retirada") || 
          normalizeName(currentChosen.transportadora).includes("retira") ||
          normalizeName(currentChosen.servico).includes("retirada") ||
          normalizeName(currentChosen.servico).includes("retira");

        // "Atualizar fretes" e explicito: o digitado volta ao cotado e a marca apaga.
        preservedFretes.push(preservadoSemCotacao({
          ...currentChosen,
          escolhido: true,
          observacao: obs,
          pesoUsado: isRetirada ? resumo.pesoTotal : currentChosen.pesoUsado,
          valor: isRetirada ? 0.00 : currentChosen.valor,
          // Preservado com o peso antigo = frete desatualizado (19/12/2026).
          desatualizado: !isRetirada && (currentChosen.desatualizado === true || pesoDivergeDaCotacao(resumo.pesoTotal, currentChosen.pesoUsado))
        }));
      } else {
        manualFretes.forEach((f) => {
          if (f.id === currentChosen.id) {
            f.escolhido = true;
          }
        });
      }
    }

    // Cotação nova (sem escolha anterior e mesmo destino): pré-seleciona o
    // SEDEX quando disponível; sem SEDEX, mantém a primeira opção.
    if (!currentChosen && !isDestChanged && updatedResults.length > 0) {
      const padrao = escolherFretePadrao(updatedResults);
      if (padrao) {
        padrao.escolhido = true;
        nextEscolhidoId = padrao.id;
      }
    }

    const merged = [...updatedResults, ...manualFretes, ...preservedFretes];

    // De-duplicate by stable key (transportadora + servico)
    const uniqueMerged: PropostaFrete[] = [];
    const seenKeys = new Set<string>();

    // Add chosen freight first to guarantee it is kept if duplicate
    const chosenFreight = merged.find(f => f.escolhido || f.id === nextEscolhidoId);
    if (chosenFreight) {
      uniqueMerged.push(chosenFreight);
      seenKeys.add(getStableFreightKey(chosenFreight));
    }

    merged.forEach((f) => {
      const key = getStableFreightKey(f);
      if (!seenKeys.has(key)) {
        uniqueMerged.push(f);
        seenKeys.add(key);
      }
    });

    // Cliente com "Pode editar valor do frete": "Atualizar fretes" atualiza so o
    // cotado; o digitado fica no card escolhido (lib/origem-frete, 27/10/2026).
    setForm((prev) => ({
      ...prev,
      fretes: reaplicarValorDigitadoDoCliente(
        uniqueMerged,
        nextEscolhidoId,
        valorDigitadoDoCliente(prev.fretes, prev.freteEscolhidoId, clientePodeEditarFrete)
      ),
      freteEscolhidoId: nextEscolhidoId
    }));

    setLastDestinationKey(currentDestKey);
    setLastShipmentKey(currentShipKey);

    // Toast warnings/success consolidation
    const errorsList = [];
    if (sedexError) errorsList.push(`SEDEX: ${sedexError}`);
    if (azulError) errorsList.push(`Azul Cargo: ${azulError}`);
    if (transpError) errorsList.push(`Transportadoras: ${transpError}`);

    if (errorsList.length === 3) {
      showToast({
        type: "error",
        title: "Falha na cotação de todos os fretes",
        description: errorsList.join(" | ")
      });
    } else if (errorsList.length > 0) {
      showToast({
        type: "warning",
        title: "Cotação parcial realizada",
        description: `Alguns serviços falharam: ${errorsList.join(" | ")}`
      });
    } else if (naoCotaram.length > 0) {
      showToast({
        type: "warning",
        title: "Cotação parcial realizada",
        description: `Não cotaram: ${naoCotaram.join(" | ")}`
      });
    } else {
      showToast({
        type: "success",
        title: "Cotação realizada",
        description: "Opções de frete atualizadas com sucesso."
      });
    }
  }

  /**
   * FRETE MANUAL EM CIF, PELO FORMULÁRIO (20/12/2026, decisão do Everton).
   *
   * Substitui o dropdown de transportadora e o de serviço (23/09 e 02/10/2026),
   * que criavam o frete manual sem rastreio. O botão "Frete manual" abre o
   * formulário (FreteManualModal); o card nasce aqui, MANUAL, com o peso
   * considerado como peso cotado, e substitui um frete manual anterior. O Salvar
   * grava o lançamento em `fretes_manuais` (lib/frete-manual). Cards automáticos
   * não mudam: para trocar de serviço, escolhe-se outro card.
   */
  function lancarFreteManual(dados: DadosFreteManual) {
    if (bloqueioTrocaFrete) {
      showToast({ type: "warning", title: "Troca de frete bloqueada", description: bloqueioTrocaFrete });
      return;
    }
    const freteManual = cardDoFreteManual(dados, Number(form.id_int) || 0, Date.now(), (form.clienteNaoCadastrado ? form.cepLivre : currentAddress?.cep) || null);
    setValorCobradoCifDraft(null);
    setFreteManualAberto(false);
    setForm((current) => ({
      ...current,
      fretes: [
        ...limparValorDigitadoForaDe(current.fretes, freteManual.id)
          .filter((f) => !ehFreteManual(f))
          .map((f) => ({ ...f, escolhido: false })),
        freteManual
      ],
      freteEscolhidoId: freteManual.id,
      idTransportadoraCliente: dados.idTransportadora
    }));
  }

  /**
   * VALOR COBRADO EM CIF — sobrepõe o valor do frete escolhido, inclusive de
   * card de parceira (decisão do dono, 23/09/2026). "Atualizar fretes" volta a
   * pôr o valor cotado no card da parceira; no frete manual o valor fica.
   *
   * Só na fase de orçamento. Depois dela o valor muda pelo valor negociado, e a
   * troca de frete não olha valor (`freteDeclaracaoAlterada`): editar aqui seria
   * descartado em silêncio no Salvar.
   */
  function aplicarValorCobradoCif(texto: string) {
    setValorCobradoCifDraft(null);
    if (valorTravadoNoCard) return;
    const valor = parseCurrencyBR(texto);
    if (valor === null || valor < 0) return;
    // Motoboy interno: digitado diferente do cotado acende a marca (lib/origem-frete).
    setForm((current) => ({
      ...current,
      fretes: current.fretes.map((f) =>
        f.id === current.freteEscolhidoId ? aplicarValorDigitado(f, valor, current.idTransportadoraCliente, clientePodeEditarFrete) : f
      )
    }));
  }

  /**
   * A opcao de retirada da lista de fretes. Mesma deteccao que o salvamento usa
   * para gravar `frete_escolhido = 'RETIRADA'` (orcamentos.service), para tela e
   * banco nunca discordarem sobre o que e retirada.
   */
  function ehFreteDeRetirada(frete: { id: string; transportadora: string } | undefined | null): boolean {
    if (!frete) return false;
    return frete.id === "frete_retirada" || frete.transportadora.toUpperCase().includes("RETIRA");
  }

  /**
   * Grava SÓ a transportadora, direto, para proposta já fora do orçamento.
   *
   * Não passa pelo `saveProposta`: grava na hora, sem o Salvar, e alcança o
   * pedido já despachado, que a troca pela aba Fretes recusa pela barreira da
   * Expedição. A rota faz um UPDATE mirado numa coluna de `propostas`, onde
   * nenhum trigger escreve `status_interno` (dos triggers de `cotacao_frete`,
   * só um mexe em status — ver o comentário da rota).
   *
   * A permissão vale no servidor — o `PermissionGuard` da tela só esconde o
   * controle de quem não pode.
   */
  async function gravarTransportadoraAdmin(idTransportadora: number | null) {
    if (!proposta?.id_int) return;
    setSalvandoTransportadoraAdmin(true);
    try {
      const { getSupabaseClient } = await import("@/lib/supabase/client");
      const supabase = getSupabaseClient();
      const { data: { session } } = supabase ? await supabase.auth.getSession() : { data: { session: null } };
      const token = session?.access_token ?? "";
      if (!token) throw new Error("Sessão expirada. Faça login novamente.");

      const resposta = await fetch("/api/propostas/transportadora", {
        method: "POST",
        headers: { "content-type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ idInt: proposta.id_int, idTransportadoraCliente: idTransportadora })
      });
      const corpo = (await resposta.json()) as {
        success?: boolean;
        message?: string;
        idTransportadoraCliente?: number | null;
        transportadora?: string | null;
        canonizada?: boolean;
      };

      if (!resposta.ok || !corpo.success) {
        showToast({ type: "error", title: corpo.message || "Não foi possível gravar a transportadora." });
        return;
      }

      // O estado da tela acompanha o que o BANCO gravou, não o que foi clicado:
      // a rota canoniza cadastros substituídos, e o select tem de mostrar o
      // resultado real para ninguém achar que ficou o outro.
      const gravado = corpo.idTransportadoraCliente ?? null;
      // O carimbo do card calculado acompanha a correcao do admin: sem isso o
      // Salvar seguinte recusaria a transportadora que a propria rota gravou.
      setForm((current) => ({
        ...current,
        idTransportadoraCliente: gravado,
        fretes: current.fretes.map((f) =>
          f.id === current.freteEscolhidoId && f.origem === "COTACAO" ? { ...f, idTransportadoraCotada: gravado } : f
        )
      }));

      showToast({
        type: "success",
        title: gravado ? `Transportadora gravada: ${corpo.transportadora || gravado}` : "Transportadora removida.",
        description: corpo.canonizada
          ? "O cadastro escolhido foi substituído pelo oficial desta transportadora."
          : "A Expedição lê o valor novo no próximo carregamento da tela."
      });
    } catch (erro) {
      showToast({
        type: "error",
        title: erro instanceof Error ? erro.message : "Falha ao gravar a transportadora."
      });
    } finally {
      setSalvandoTransportadoraAdmin(false);
    }
  }

  /**
   * Grava o VALOR NEGOCIADO do frete, direto, para proposta já fora do orçamento.
   *
   * Mesmo padrão de `gravarTransportadoraAdmin`: rota própria com o JWT, sem
   * `saveProposta` e sem `cotacao_frete`. A rota grava `valor_frete` e
   * `valor_total` juntos, recusa no servidor o que este bloco não resolve e
   * entrega a diferença ao caminho oficial da aba Pagamentos.
   */
  async function gravarValorFreteAdmin(textoDigitado: string) {
    if (!proposta?.id_int) return;
    const valor = parseCurrencyBR(textoDigitado);
    if (valor === null || valor < 0) {
      showToast({ type: "error", title: "Informe um valor de frete válido, em reais." });
      return;
    }
    if (Math.round(valor * 100) === Math.round((Number(proposta.resumo.frete) || 0) * 100)) {
      setValorFreteAdminDraft(null);
      return;
    }
    setSalvandoValorFreteAdmin(true);
    try {
      const { getSupabaseClient } = await import("@/lib/supabase/client");
      const supabase = getSupabaseClient();
      const { data: { session } } = supabase ? await supabase.auth.getSession() : { data: { session: null } };
      const token = session?.access_token ?? "";
      if (!token) throw new Error("Sessão expirada. Faça login novamente.");

      const resposta = await fetch("/api/propostas/valor-frete", {
        method: "POST",
        headers: { "content-type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ idInt: proposta.id_int, valorFrete: valor, chaveEvento: crypto.randomUUID() })
      });
      const corpo = (await resposta.json()) as {
        success?: boolean;
        message?: string;
        gravado?: boolean;
        semAlteracao?: boolean;
        valorFreteNovo?: number;
        valorTotalAnterior?: number;
        valorTotalNovo?: number;
        statusAnterior?: string;
        statusNovo?: string;
        saldo?: number;
        pendenciaAtiva?: { descricao: string } | null;
        faturadoAjustado?: { valorAnterior: number; valorNovo: number } | null;
      };

      if (!resposta.ok || !corpo.success) {
        showToast({
          type: "error",
          title: corpo.gravado ? "Frete gravado, mas com pendência" : "Frete não gravado",
          description: corpo.message || "Não foi possível gravar o valor do frete."
        });
        if (corpo.gravado && onReload) onReload(true);
        return;
      }

      const partes = [
        `Total: ${formatCurrency(corpo.valorTotalAnterior ?? 0)} → ${formatCurrency(corpo.valorTotalNovo ?? 0)}.`
      ];
      if ((corpo.saldo ?? 0) > 0) partes.push(`Saldo a cobrar de ${formatCurrency(corpo.saldo ?? 0)} na aba Pagamentos.`);
      if (corpo.pendenciaAtiva) partes.push(corpo.pendenciaAtiva.descricao);
      if (corpo.faturadoAjustado) {
        partes.push(
          `Cobrança faturada: ${formatCurrency(corpo.faturadoAjustado.valorAnterior)} → ${formatCurrency(corpo.faturadoAjustado.valorNovo)}, segue em Registro de recebíveis.`
        );
      }
      if (corpo.statusNovo && corpo.statusNovo !== corpo.statusAnterior) {
        partes.push(`Status: ${corpo.statusAnterior} → ${corpo.statusNovo}.`);
      }
      showToast({
        type: "success",
        title: corpo.semAlteracao ? "O frete já tinha esse valor." : `Frete gravado: ${formatCurrency(corpo.valorFreteNovo ?? valor)}`,
        description: corpo.semAlteracao ? undefined : partes.join(" ")
      });
      setValorFreteAdminDraft(null);
      // Frete e total mudaram no banco: recarregar mantém Resumo e Pagamentos
      // falando do mesmo número.
      if (!corpo.semAlteracao && onReload) onReload(true);
    } catch (erro) {
      showToast({
        type: "error",
        title: erro instanceof Error ? erro.message : "Falha ao gravar o valor do frete."
      });
    } finally {
      setSalvandoValorFreteAdmin(false);
    }
  }

  /**
   * Remove o card manual (28/10/2026, lib/origem-frete). Só a tela muda: o
   * `cotacao_frete` segue como está até o Salvar, que regrava a linha do frete
   * escolhido como em qualquer troca de card — e em CIF recusa sem card.
   */
  /** Abre o anexo da cotação de um frete manual já gravado (link curto, rota do servidor). */
  async function abrirAnexoFreteManual(idLancamento: number) {
    try {
      const res = await fetchComSessao(`/api/fretes-manuais/anexo?id=${idLancamento}`);
      const dados = (await res.json().catch(() => ({}))) as { success?: boolean; url?: string; message?: string };
      if (!res.ok || !dados.success || !dados.url) {
        showToast({ type: "error", title: "Anexo do frete manual", description: dados.message || "Não foi possível abrir o anexo." });
        return;
      }
      window.open(dados.url, "_blank", "noopener");
    } catch (erro) {
      showToast({ type: "error", title: "Anexo do frete manual", description: erro instanceof Error ? erro.message : "Não foi possível abrir o anexo." });
    }
  }

  function removerFreteManual(freteId: string) {
    const frete = form.fretes.find((f) => f.id === freteId);
    const pode = podeRemoverFreteManual(frete, {
      faseDeOrcamento,
      pago: isPropostaPagaAtual || proposta?.pagamentoConfirmado === true,
      bloqueioTrocaFrete,
      ehComplemento,
      isAvulso: form.isAvulso === true
    });
    if (!pode) return;
    setValorCobradoCifDraft(null);
    setForm((current) => {
      const r = removerFreteManualDaLista(current.fretes, freteId, current.freteEscolhidoId);
      return {
        ...current,
        fretes: r.fretes,
        freteEscolhidoId: r.freteEscolhidoId,
        // A transportadora era a do frete manual: sem ele, o dropdown volta a vazio.
        ...(r.removeuEscolhido && current.modalidadeFrete !== "FOB" ? { idTransportadoraCliente: null } : {})
      };
    });
  }

  async function selectFrete(freteId: string) {
    // Trocar o card é trocar o frete: com a barreira da Expedição ativa (NF,
    // despacho, permissão), a escolha não muda e o motivo aparece.
    if (bloqueioTrocaFrete && freteId !== form.freteEscolhidoId) {
      showToast({ type: "warning", title: "Troca de frete bloqueada", description: bloqueioTrocaFrete });
      return;
    }
    // Trocar de card limpa o valor digitado do motoboy interno (lib/origem-frete, 27/10/2026).
    // Cliente com "Pode editar valor do frete": o digitado acompanha o card novo.
    const updatedFretes = reaplicarValorDigitadoDoCliente(
      limparValorDigitadoForaDe(form.fretes, freteId).map((frete) => ({ ...frete, escolhido: frete.id === freteId })),
      freteId,
      valorDigitadoDoCliente(form.fretes, form.freteEscolhidoId, clientePodeEditarFrete)
    );
    // Sincronia (nao substituicao): escolher retirada embaixo marca RETIRA no
    // topo. Os dois campos continuam existindo — `frete_escolhido` guarda a
    // cotacao e `modalidade_frete` guarda quem paga. Ponto UNICO: os outros
    // pontos que mexem em `freteEscolhidoId` sao carga inicial, reset e
    // recalculo, nao escolha do usuario, e nao sincronizam nada.
    const escolhido = updatedFretes.find((f) => f.id === freteId);
    const viraRetira = ehFreteDeRetirada(escolhido) && form.modalidadeFrete !== "RETIRA";
    if (viraRetira) {
      showToast({
        type: "info",
        title: "Modalidade ajustada para RETIRA",
        description: "Você escolheu retirada no balcão, então a modalidade do topo acompanhou. Dá para trocar lá em cima."
      });
    }
    // QUEM É A TRANSPORTADORA, e não só qual é o rótulo do frete.
    //
    // Escolher o card já gravava `frete_escolhido` ("SEDEX", "VEPPO"...), mas
    // nunca o VÍNCULO com o cadastro. Resultado medido em 26/08/2026: nas 291
    // propostas CIF de agosto o `id_transportadora_cliente` era nulo em 100% dos
    // casos, inclusive nas marcadas CORREIOS — e a NF-e, que não tem outra
    // fonte, obrigava alguém a escolher a transportadora à mão na emissão.
    //
    // Por modalidade:
    //   FOB ....... nada muda. Lá o vínculo vem do drop, que é escolha explícita
    //               do vendedor e vale mais que a inferência pelo nome do card.
    //   RETIRA .... nulo. Não há transporte, logo não há transportador.
    //   CIF ....... resolve pela cotação escolhida.
    //   sem modalidade .. tratado como CIF: houve escolha de card, e o vínculo
    //               resolvido é melhor que nada. São 915 propostas de agosto
    //               nessa situação, e nenhuma delas tem drop para consultar.
    //
    // Card que não é de parceira devolve null e o rótulo segue em
    // `frete_escolhido`, exatamente como hoje.
    const modalidadeResultante = viraRetira ? "RETIRA" : form.modalidadeFrete;
    const vinculoParceira =
      modalidadeResultante === "FOB"
        ? undefined
        : modalidadeResultante === "RETIRA"
          ? null
          : resolverTransportadoraParceira(escolhido);

    setForm((current) => ({
      ...current,
      ...(viraRetira ? { modalidadeFrete: "RETIRA" as const, idTransportadoraCliente: null } : {}),
      ...(vinculoParceira !== undefined ? { idTransportadoraCliente: vinculoParceira } : {}),
      // Card calculado: a transportadora dele fica carimbada, para o Salvar
      // conferir a mesma regra da tela (lib/origem-frete, 21/10/2026).
      fretes:
        vinculoParceira !== undefined
          ? updatedFretes.map((f) => (f.id === freteId && f.origem === "COTACAO" ? { ...f, idTransportadoraCotada: vinculoParceira } : f))
          : updatedFretes,
      freteEscolhidoId: freteId
    }));
  }

  /**
   * O menu Acoes da proposta tem as acoes do menu da linha da lista de Pedidos.
   *
   * As que ja existiam aqui seguem neste arquivo. As que so existiam na lista
   * (Criar Complemento, DANFE, XML, Gerar cobranca, Confirmar Conferencia,
   * Cancelar, Liberar para Producao, Rastrear, Conhecimento, teste, nota
   * antecipada, sistema antigo, Marcar como entregue) vem de
   * `useAcoesDaListaNaProposta` (05/11/2026), espelho de `getActions` da lista,
   * com os mesmos modais e as mesmas condicoes.
   *
   * "Copiar proposta informal" reaproveita o `copyInformal` que esta tela ja
   * tinha, em vez de repetir a montagem do texto.
   */
  const recarregarDaAcaoDaLista = useCallback(() => {
    if (onReload) onReload(true);
  }, [onReload]);
  const acoesDaLista = useAcoesDaListaNaProposta({
    idInt: mode === "edit" && proposta ? proposta.id_int : null,
    versao: proposta,
    onConcluir: recarregarDaAcaoDaLista
  });
  const { openChat: abrirChatProposta } = useGlobalChat();
  const [acaoEmCurso, setAcaoEmCurso] = useState<string | null>(null);

  function handleDuplicarDaProposta() {
    if (!proposta || acaoEmCurso || duplicando) return;
    pedirDuplicacao(proposta.id_int);
  }

  /** "Gerar PDF da proposta" (orcamento) e "Gerar OC": mesma funcao, modelo de cada um. */
  async function handleGerarPdfDaProposta(documento: "orcamento" | "oc" = "orcamento") {
    if (!proposta || acaoEmCurso) return;
    if (!form.clienteId || form.clienteId === "0") {
      showToast({
        type: "warning",
        title: "Geracao de PDF bloqueada",
        description: "Para gerar PDF, primeiro cadastre ou vincule um cliente a proposta."
      });
      return;
    }
    // O gerador so aceita 1, 2 ou 3; a comparacao ignora acento ("GRÁFICA").
    const idEmpresa = idEmpresaDoPdf(form.empresa);
    if (idEmpresa === null) {
      showToast({
        type: "error",
        title: "Empresa invalida",
        description: "A empresa da proposta nao e suportada para PDF (use Ideal Grafica, Ideal Biro ou E3 Brindes)."
      });
      return;
    }
    setAcaoEmCurso(documento === "oc" ? "oc" : "pdf");
    showToast({ type: "info", title: documento === "oc" ? "Gerando OC" : "Gerando PDF", description: "Aguarde..." });
    try {
      const res = await gerarPDFProposta(proposta.id_int, idEmpresa, documento);
      if (res.success && res.url) {
        window.open(res.url, "_blank");
        showToast({ type: "success", title: "PDF gerado", description: "Aberto em uma nova aba." });
      } else {
        showToast({ type: "error", title: "Erro ao gerar PDF", description: res.errorMessage || "Falha na geracao." });
      }
    } finally {
      setAcaoEmCurso(null);
    }
  }

  /**
   * "Retirar da Produção" (13/10/2026): abre o modal; o clique no menu não retira. Quem
   * grava é a rota, que devolve o pedido ao atendente e recusa o que já é da produção.
   */
  const [retirarModalAberto, setRetirarModalAberto] = useState(false);

  /**
   * "Enviar para Fila de Faturamento" (13/10/2026): só ADM, só em REVISAO ATENDENTE
   * fora da fila e fora da produção. O clique abre o modal; quem grava é a rota.
   */
  const [enviarFilaModalAberto, setEnviarFilaModalAberto] = useState(false);
  const [enviandoAFila, setEnviandoAFila] = useState(false);

  // O mesmo corpo de `confirmarEnviarAFila` da lista de Pedidos: mesma rota, mesmos avisos.
  async function handleEnviarParaFilaNaProposta() {
    if (!proposta || enviandoAFila) return;
    const idInt = proposta.id_int;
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
      // Em qualquer desfecho a tela relê, como a lista: o pedido pode ter mudado por outro caminho.
      setEnviarFilaModalAberto(false);
      if (onReload) onReload(true);
    } finally {
      setEnviandoAFila(false);
    }
  }
  // Nota fiscal emitida trava a retirada: o item fica desligado, com o motivo. A trava de verdade é a da rota.
  const propostaPodeSerRetirada = Boolean(
    proposta && podeVerRetirarDaProducao({ statusInterno: proposta.status_interno, isPrdAprovado: proposta.is_prd_aprovado })
  );
  const notaQueImpedeRetirar = useNotasQueImpedemDevolucao(proposta ? [proposta.id_int] : [], propostaPodeSerRetirada);

  async function handleRetirarDaProducaoNaProposta() {
    if (!proposta || acaoEmCurso) return;
    setAcaoEmCurso("retirar");
    try {
      const res = await retirarPropostaDaProducao(proposta.id_int);
      if (!res.success) {
        showToast({ type: "error", title: "Não foi possível retirar", description: res.errorMessage || "Nao foi possivel retirar." });
      } else if (res.idempotente) {
        showToast({ type: "info", title: "Já estava com o atendente", description: "O pedido já está em REVISAO ATENDENTE. Nada foi gravado." });
      } else if (res.aviso) {
        showToast({ type: "warning", title: "Proposta retirada, com aviso", description: res.aviso });
      } else {
        showToast({ type: "success", title: "Proposta retirada", description: "Saiu da fila de Produção e voltou para o atendente (REVISAO ATENDENTE)." });
      }
      setRetirarModalAberto(false);
      if (res.success && onReload) onReload(true);
    } finally {
      setAcaoEmCurso(null);
    }
  }

  /** "Link pgto. externo": o helper único, o mesmo da lista de Pedidos. */
  async function handleCopiarLinkAreaCliente() {
    if (!proposta?.id_int) return;
    await copiarLinkPagamentoExterno(proposta.id_int, showToast);
  }

  function acoesDaProposta() {
    if (!proposta) return [];
    const idInt = proposta.id_int;
    const linhaDaLista = acoesDaLista.item;
    const podeRetirar =
      user?.isSuperAdmin || user?.isAdmin || hasPermissao(user, "propostas.release_producao");
    return [
      { label: "Ver proposta", onClick: () => router.push(`/orcamentos/${idInt}`) },
      {
        label: "Ver chat interno",
        onClick: () =>
          abrirChatProposta(idInt, {
            clienteNome: cliente?.nome ?? form.nomeClienteLivre ?? "Cliente",
            idCliente: cliente?.idCliente != null ? Number(cliente.idCliente) : undefined
          })
      },
      { label: "Editar proposta", onClick: () => router.push(`/orcamentos/${idInt}/editar`) },
      {
        label: duplicando ? "Duplicando..." : "Duplicar proposta",
        onClick: () => void handleDuplicarDaProposta()
      },
      ...acoesDaLista.aposDuplicar,
      { label: "Copiar proposta informal", onClick: () => void copyInformal() },
      { label: "Link pgto. externo", onClick: () => void handleCopiarLinkAreaCliente() },
      {
        label: acaoEmCurso === "pdf" ? "Gerando PDF..." : "Gerar PDF da proposta",
        onClick: () => void handleGerarPdfDaProposta()
      },
      {
        label: acaoEmCurso === "oc" ? "Gerando OC..." : "Gerar OC",
        onClick: () => void handleGerarPdfDaProposta("oc")
      },
      ...acoesDaLista.aposGerarOc,
      // So a Fila de Faturamento, sem Producao nem Expedicao (13/10/2026). So ADM; some depois de enviado.
      // A condicao da lista, sobre a mesma linha da lista (05/11/2026): inclui a marca de
      // nota no sistema antigo (`faturadoForaEm`), que antes ficava de fora aqui.
      ...(linhaDaLista &&
      podeVerEnviarParaFila(user, {
        statusInterno: linhaDaLista.statusInterno,
        liberaNf: linhaDaLista.libera_nf,
        isPrdAprovado: linhaDaLista.is_prd_aprovado,
        faturadoForaEm: linhaDaLista.faturadoForaEm
      })
        ? [{ label: "Enviar para Fila de Faturamento", onClick: () => setEnviarFilaModalAberto(true) }]
        : []),
      ...acoesDaLista.aposEnviarFila,
      // Ultimo item do menu. So onde a retirada vale (REVISAO PRODUCAO com a flag ligada).
      ...(podeRetirar && podeVerRetirarDaProducao({ statusInterno: proposta.status_interno, isPrdAprovado: proposta.is_prd_aprovado })
        ? [
            notaQueImpedeRetirar.has(idInt)
              ? { label: "Retirar da Produção (nota emitida)", destructive: true, disabled: true, title: notaQueImpedeRetirar.get(idInt) }
              : {
                  label: acaoEmCurso === "retirar" ? "Retirando..." : "Retirar da Produção",
                  destructive: true,
                  onClick: () => setRetirarModalAberto(true)
                }
          ]
        : [])
    ];
  }

  /**
   * Titulo do cabecalho: "N° PEDIDO {id_int} / {id_cliente} - {nome}".
   *
   * O nome sai do `cliente` que ja esta no estado da tela — nenhuma consulta
   * nova. Mesmo par id-nome que a lista usa na coluna "id - Cliente".
   *
   * DEGRADACAO, em tres degraus, para nunca exibir "undefined" nem barra solta:
   *   1. proposta nova ainda sem numero -> "Novo pedido" no lugar do "N° PEDIDO";
   *   2. orcamento rapido (cliente nao cadastrado) -> mostra o nome digitado,
   *      sem id, porque id nao existe;
   *   3. sem cliente nenhum (tela recem-aberta) -> so a parte do numero, sem a
   *      barra.
   *
   * Isto e rotulo: rota, arquivo, permissao e parametro de URL seguem iguais.
   */
  const tituloDoCabecalho = (() => {
    const parteNumero = mode === "new" ? "Novo pedido" : `N° ${proposta?.id_int ?? ""}`.trim();

    const idClienteExibido = cliente?.idCliente ?? null;
    const nomeCliente =
      (cliente?.nome ?? "").trim() ||
      (form.clienteNaoCadastrado ? (form.nomeClienteLivre ?? "").trim() : "");

    // Cliente sem id (orcamento rapido): so o nome, sem o " - id". Sem cliente
    // nenhum, string vazia — o componente entao devolve so o numero.
    const parteCliente = !nomeCliente
      ? ""
      : idClienteExibido
        ? `${nomeCliente} - ${idClienteExibido}`
        : nomeCliente;

    // A FORMA (numero em destaque, cliente ao lado, quebra em tela estreita)
    // mora em TituloNumeroCliente desde 25/08/2026, para o boletim de OS usar o
    // mesmo titulo. O HTML e as classes renderizados sao os mesmos de antes.
    return <TituloNumeroCliente numero={parteNumero} cliente={parteCliente} />;
  })();

  /**
   * Rotulo antigo de `frete_escolhido` que a leitura tolerante NAO reconheceu
   * como categoria — "Frete Incluso", "A definir", "Por conta de Dseg". Fica a
   * vista para o vendedor saber o que estava registrado, sem virar categoria.
   * Quando o rotulo JA classifica, nao ha o que explicar: a categoria aparece
   * marcada e este aviso some.
   */
  const rotuloTransporteAntigo = (() => {
    const rotulo = (proposta?.frete_escolhido ?? "").trim();
    if (!rotulo) return null;
    return classificarTransporte(rotulo) ? null : rotulo;
  })();

  async function copyInformal() {
    await navigator.clipboard?.writeText(informalText);
    showToast({ type: "success", title: "Resumo copiado", description: "Proposta informal copiada para WhatsApp." });
  }

  function validateBeforeSave(vendedorAtual = form.vendedor) {
    const isNonEmpty = (value: unknown): boolean => {
      return value !== null && value !== undefined && String(value).trim() !== "";
    };

    const itemWithMinQtyError = !form.isAvulso && form.itens.find((item) =>
      item.produto.quantidade_minima_venda !== null &&
      item.produto.quantidade_minima_venda !== undefined &&
      item.quantidade < item.produto.quantidade_minima_venda
    );

    if (itemWithMinQtyError) {
      showToast({
        type: "error",
        title: "Quantidade mínima não atendida",
        description: `O produto "${itemWithMinQtyError.produto.nomeReal}" exige a quantidade mínima de ${itemWithMinQtyError.produto.quantidade_minima_venda} unidades.`
      });
      setErrorFields([`quantidade_${itemWithMinQtyError.id}`]);
      return false;
    }

    const missingRequiredVariation = !form.isAvulso && form.itens.some((item) =>
      item.produto.variacoes.some(
        (variacao) => variacao.is_obrigatorio && !item.variacoesEscolhidas.some((choice) => choice.id_variacao === variacao.id_variacao)
      )
    );
    const hasInvalidQuantity = !form.isAvulso && form.itens.some((item) => item.quantidade <= 0);
    const hasInvalidSubtotal = !form.isAvulso && form.itens.some((item) => item.subtotal <= 0);
    const isSubtotalZero = resumo.subtotalProdutos <= 0;
    const isTotalZero = resumo.valorTotal <= 0;
    const isTextEmpty = !isNonEmpty(informalText);
    const isSellerEmpty = !isNonEmpty(vendedorAtual);
    const isCompanyEmpty = !isNonEmpty(form.empresa);

    // Desconto da gerência (15/11/2026): quem não pode mexer no desconto salva
    // tudo o que não afeta o valor; desconto, itens, quantidades, preços e frete
    // têm de estar iguais ao gravado (lib/desconto-da-gerencia).
    const conferenciaDoDesconto = conferirDescontoDaGerencia({
      podeEditarDesconto: canEditarDescontoGeral,
      base: valorNaAberturaRef.current?.assinatura ?? null,
      descontoNaBase: valorNaAberturaRef.current?.temDesconto ?? false,
      atual: assinaturaDeValor(form, resumo),
      descontoAtual: temDescontoGeral(form.descontoGeralValor)
    });
    const hasUnauthorizedGeneralDiscount = conferenciaDoDesconto === "sem_permissao";
    const sellerChangedWithoutPermission = Boolean(cliente && vendedorAtual !== getClienteVendedorPadrao(cliente) && !canAlterarVendedor);

    const fields = [
      !form.clienteNaoCadastrado && !isNonEmpty(form.clienteId) ? "clienteId" : null,
      form.clienteNaoCadastrado && !isNonEmpty(form.nomeClienteLivre) ? "nomeClienteLivre" : null,
      form.clienteNaoCadastrado && !isNonEmpty(form.cepLivre) ? "cepLivre" : null,
      !form.clienteNaoCadastrado && !isNonEmpty(form.enderecoId) ? "enderecoId" : null,
      // Contato da tabela contatos deixou de ser obrigatório (14/11/2026): os
      // contatos do pedido são as conversas do ChatGuru, exigidas no Enviar para
      // arte e na Liberação para produção.
      !form.isAvulso && form.itens.length === 0 ? "itens" : null,
      !form.isAvulso && hasInvalidQuantity ? "quantidade" : null,
      !form.isAvulso && hasInvalidSubtotal ? "subtotal_itens" : null,
      isSubtotalZero ? "subtotal" : null,
      isTotalZero ? "total" : null,
      isTextEmpty ? "texto" : null,
      isSellerEmpty ? "vendedor" : null,
      isCompanyEmpty ? "empresa" : null,
      !form.isAvulso && missingRequiredVariation ? "variacoes" : null
    ].filter(Boolean) as string[];

    if (fields.length) {
      setErrorFields(fields);
      let title = "Não foi possível salvar";
      let desc = "Revise cliente, contato, endereço, produtos, quantidades e variações obrigatórias.";
      
      if (!form.clienteNaoCadastrado && !isNonEmpty(form.clienteId)) {
        title = "Cliente obrigatório";
        desc = "Selecione um cliente para a proposta.";
      } else if (form.clienteNaoCadastrado && !isNonEmpty(form.nomeClienteLivre)) {
        title = "Nome do cliente obrigatório";
        desc = "Informe o nome do cliente ou empresa.";
      } else if (form.clienteNaoCadastrado && !isNonEmpty(form.cepLivre)) {
        title = "CEP obrigatório";
        desc = "Informe o CEP para entrega / cálculo de frete.";
      } else if (!form.clienteNaoCadastrado && !isNonEmpty(form.enderecoId)) {
        title = "Endereço obrigatório";
        desc = "Selecione um endereço de entrega antes de salvar o orçamento.";
      } else if (isSellerEmpty) {
        title = "Vendedor obrigatório";
        desc = "Selecione um vendedor antes de salvar o orçamento.";
      } else if (isCompanyEmpty) {
        title = "Empresa obrigatória";
        desc = "A empresa é obrigatória.";
      } else if (!form.isAvulso && form.itens.length === 0) {
        title = "Produtos obrigatórios";
        desc = "Adicione pelo menos um produto ao orçamento.";
      } else if (isSubtotalZero || isTotalZero) {
        title = "Valor inválido";
        desc = form.isAvulso
          ? "Informe o valor dos produtos antes de salvar a proposta avulsa."
          : "O valor total e o subtotal dos produtos devem ser maiores que R$ 0,00.";
      } else if (isTextEmpty) {
        title = "Resumo inválido";
        desc = "O resumo informal da proposta não pode ser vazio.";
      } else if (!form.isAvulso && missingRequiredVariation) {
        title = "Variação obrigatória";
        desc = "Selecione as variações obrigatórias antes de salvar.";
      } else if (!form.isAvulso && hasInvalidSubtotal) {
        title = "Subtotal inválido";
        desc = "O subtotal de cada produto deve ser maior que R$ 0,00.";
      }
      
      showToast({
        type: "error",
        title,
        description: desc
      });
      return false;
    }

    // FOB sem transportadora não fecha: é justamente o dado que a Expedição vai
    // usar no despacho. Só cobra quando a declaração vai ser gravada
    // (`recalculaFrete`) — proposta já liberada que não mexeu no frete não fica
    // refém de uma regra criada depois dela.
    // A regra de `faltaTransportadoraEmFob` segue intacta. O que se acrescenta e
    // a UNICA excecao: motoboy responde a mesma pergunta ("quem leva") sem ter
    // cadastro para vincular. Exigir o drop nesse caso seria pedir um dado que
    // nao existe.
    if (
      recalculaFrete &&
      !fobPorMotoboy &&
      faltaTransportadoraEmFob(form.modalidadeFrete, form.idTransportadoraCliente)
    ) {
      showToast({
        type: "error",
        title: "Transportadora obrigatória em FOB",
        description: "Escolha a transportadora que vai retirar, ou marque Motoboy, antes de salvar o orçamento."
      });
      setActiveFormTab("fretes");
      return false;
    }

    if (form.isAvulso) {
      const valProdStr = form.valorProdutosManual || "";
      const valProd = parseCurrencyBR(valProdStr);
      if (valProd === null || valProd <= 0 || !isNonEmpty(valProdStr)) {
        showToast({
          type: "error",
          title: "Valor dos produtos inválido",
          description: "Informe o valor dos produtos antes de salvar a proposta avulsa."
        });
        return false;
      }

      const valManual = parseCurrencyBR(form.valorFreteManual);
      if (valManual === null || valManual < 0 || !isNonEmpty(form.valorFreteManual)) {
        showToast({
          type: "error",
          title: "Frete obrigatório",
          description: "Selecione ou informe o frete antes de salvar o orçamento."
        });
        return false;
      }
      if (!isNonEmpty(form.observacoesFreteManual)) {
        showToast({
          type: "error",
          title: "Transportadora obrigatória",
          description: "Selecione ou informe o frete antes de salvar o orçamento."
        });
        return false;
      }
      return true;
    }

    // Quantidade do item × soma dos modelos NÃO é conferida aqui, de propósito:
    // recusar o salvamento impedia o vendedor de trocar a quantidade de um
    // produto que já tinha lote. Quem muda a quantidade quer que ela grave. A
    // conferência que importa é a da liberação para produção (Etapa 7,
    // lib/divergencia-lotes), que recusa o pedido com soma divergente.

    // Normal proposal freight validation.
    // Só onde a tela oferece cards — em RETIRA e FOB não há o que escolher, e
    // exigir aqui recusava o salvamento sem dar ao vendedor como resolver. O
    // service repete a mesma guarda: esta é a da tela, não a única.
    // Pedido complementar também fica de fora, como no service: o frete dele
    // não é escolhido em card, é o complementar.
    if (!ehComplemento && exigeCotacaoEscolhida(form.modalidadeFrete) && !isNonEmpty(form.freteEscolhidoId)) {
      showToast({
        type: "error",
        title: "Frete não selecionado",
        description: "Selecione ou informe o frete antes de salvar o orçamento."
      });
      return false;
    }

    if (hasUnauthorizedGeneralDiscount) {
      showToast({ type: "error", title: "Desconto geral não autorizado", description: "Apenas admin ou gerente pode aplicar desconto geral." });
      return false;
    }

    if (conferenciaDoDesconto === "valor_mudou") {
      showToast({ type: "error", title: "Desconto da gerência", description: MENSAGEM_DESCONTO_DA_GERENCIA });
      return false;
    }

    if (sellerChangedWithoutPermission) {
      showToast({ type: "error", title: "Vendedor não autorizado", description: "Usuário comum não pode alterar o vendedor herdado do cliente." });
      return false;
    }

    return true;
  }

  // ------------------------------------------------------------------
  // handleSave — fluxo completo
  // - Proposta normal: chama saveProposta() client-side
  // - Proposta paga (canEditarPropostaPaga + hasActiveCobranca):
  //   chama /api/orcamentos/editar-paga com JWT, que valida permissão
  //   server-side e cria pendência financeira se houver diferença
  // ------------------------------------------------------------------
  /**
   * `permanecerNaTela`: grava sem recarregar a página no fim. Só o salvamento
   * automático do item usa — ver `handleAutoSalvarItem`.
   */
  /**
   * NF-e de venda viva x Salvar (02/11/2026, lib/nota-x-pedido). Só aviso: se o
   * total, o desconto ou o frete mudam nesta gravação e o pedido tem NF-e de venda
   * viva (lida do banco pela rota do servidor), pergunta antes. "Salvar mesmo assim"
   * segue e, depois de gravado, o servidor registra na linha do tempo. Falha na
   * leitura não impede salvar: avisa e segue.
   */
  async function confirmarSeNotaDivergente(): Promise<boolean> {
    registrarNotaDivergenteRef.current = false;
    const idInt = Number(form.id_int);
    if (mode !== "edit" || !Number.isInteger(idInt) || idInt <= 0) return true;
    const carregado = proposta?.resumo;
    if (!carregado) return true;
    // Base: o último valor gravado nesta tela (o salvamento automático do item não
    // recarrega a página) ou, antes do primeiro salvar, o que veio do banco.
    const antes = valoresGravadosRef.current ?? { total: carregado.valorTotal, desconto: carregado.descontoGeral, frete: carregado.frete };
    const depois = { total: resumo.valorTotal, desconto: resumo.descontoGeral, frete: resumo.frete };
    valoresPendentesRef.current = depois;
    if (!valoresMudaram(antes, depois)) return true;

    const notas = await consultarNotasVivasDoPedido(idInt);
    if (notas === null) {
      showToast({ type: "warning", title: "Não foi possível conferir a NF-e do pedido", description: "O salvamento segue sem o aviso de nota emitida." });
      return true;
    }
    if (!deveAvisarNotaDivergente(notas, antes, depois)) return true;

    const salvar = await new Promise<boolean>((resolve) => {
      respostaAvisoNotaRef.current = resolve;
      setAvisoNotaDivergente({ notas, totalNovo: depois.total });
    });
    respostaAvisoNotaRef.current = null;
    setAvisoNotaDivergente(null);
    registrarNotaDivergenteRef.current = salvar;
    return salvar;
  }

  async function registrarNotaDivergenteSeConfirmado(idInt: number) {
    if (valoresPendentesRef.current) valoresGravadosRef.current = valoresPendentesRef.current;
    valoresPendentesRef.current = null;
    if (!registrarNotaDivergenteRef.current) return;
    registrarNotaDivergenteRef.current = false;
    const r = await registrarSalvoComNotaDivergente(idInt);
    if (!r.ok) {
      showToast({ type: "warning", title: "Pedido salvo, mas a linha do tempo não foi registrada", description: r.message });
    }
  }

  async function handleSave(opcoes?: { faturadoConfirmado?: boolean; permanecerNaTela?: boolean; lotesJaGravados?: boolean }) {
    // Pedido entregue não pode ser alterado (02/11/2026). A tela só evita a ida
    // ao banco: o Salvar e o editar-paga conferem o status lido do banco.
    // Pedido entregue ajustável (23/11/2026) passa: o motivo é pedido mais abaixo.
    if (pedidoEntregueTravado) {
      showToast({ type: "error", title: "Pedido entregue", description: entregueAjustavel?.mensagem ?? MENSAGEM_PEDIDO_ENTREGUE });
      return;
    }
    // Bloqueio absoluto (vale para admin/superadmin): avulsa ou sem produtos
    // ativos + paga = somente visualização/Histórico/Pagamentos. O backend
    // (editar-paga) aplica a mesma regra — este guard evita o round-trip.
    if (bloqueioAvulsaPaga) {
      showToast({
        type: "error",
        title: "Edição bloqueada",
        description: "Proposta avulsa já paga não pode ser alterada.",
      });
      return;
    }

    // PROPOSTA PAGA SEM MUDANCA (21/10/2026): nao chama a editar-paga, que devolveria a
    // mesma diferenca e reabriria a pergunta ja respondida (lib/salvar-item-paga).
    if (
      salvarSemMudancaEmPropostaPaga({
        modo: mode,
        propostaPaga: isPropostaPagaAtual,
        formularioSujo: isDirty,
        lotesPorGravar: Boolean(acoesDaAbaPedidoRef.current?.temLotesNaoGravados()),
        totalDaTela: resumo.valorTotal,
        totalCarregado: proposta?.resumo?.valorTotal
      })
    ) {
      // Contato do pedido pré-marcado e não gravado (16/11/2026): é alteração.
      // Grava só a escolha, pela rota das conversas; a editar-paga não é
      // chamada, então nenhum valor da proposta paga muda.
      if (contatosDoPedidoPorGravar && form.id_int !== "NOVO") {
        await gravarConversaDoSalvar(Number(form.id_int), true);
        return true;
      }
      showToast({ type: "info", title: "Nada para salvar", description: "Nenhuma alteração desde o último salvamento." });
      return true;
    }

    // — Modelos da lista rápida da aba Pedido (01/10/2026) —
    // O "Salvar alterações" leva também o que está pendente nas grades de todos
    // os produtos, pela regra de cada estado: sem cobrança, cada grade grava
    // pela rota dela (a do "Gravar lote"), na ordem dos produtos, e depois a
    // proposta; com cobrança, a grade já está espelhada no formulário e segue
    // com ele pelo editar-paga. Modelo que não pode ser gravado interrompe TUDO
    // antes de qualquer escrita: salvar recarrega a página, e recarregar
    // descartaria o que foi digitado.
    const abaPedido = opcoes?.lotesJaGravados ? null : acoesDaAbaPedidoRef.current;
    if (abaPedido) {
      const impedimentos = abaPedido.impedimentos();
      if (impedimentos.length > 0) {
        showToast({
          type: "error",
          title: "Modelos incompletos na aba Pedido",
          description: `${impedimentos.join("; ")}. Complete ou remova a linha para salvar. Nada foi gravado e o que você digitou continua na tela.`
        });
        return;
      }
    }

    // Em orçamento rápido o vendedor é sempre quem está com a tela aberta. O
    // fallback cobre proposta rápida antiga, criada antes desta regra e salva
    // sem vendedor: sem ele a tela mostraria um nome e o save recusaria.
    const vendedorParaSalvar = form.clienteNaoCadastrado
      ? (form.vendedor || vendedorDoUsuarioLogado)
      : (cliente && !canAlterarVendedor ? getClienteVendedorPadrao(cliente) : form.vendedor);

    if (!validateBeforeSave(vendedorParaSalvar)) {
      return;
    }

    if (abaPedido?.temLotesNaoGravados()) {
      setIsSaving(true);
      try {
        const lotes = await abaPedido.gravarLotesNaoGravados();
        if (!lotes.ok) {
          showToast({
            type: "error",
            title: "Modelos não gravados",
            description: `${lotes.motivo} A proposta não foi salva e o que você digitou continua na tela.`
          });
          return;
        }
        // Cada grade espelhou os lotes e a quantidade do item no formulário, e a
        // soma nova pode ter agendado recotação de frete. O `form` deste closure
        // ficou para trás: segue pelo handleSave do render mais novo, como o
        // "Salvar item" (ver `handleSaveRef`).
        await new Promise((resolve) => setTimeout(resolve, 60));
        await aguardarCotacaoDeFrete();
      } finally {
        setIsSaving(false);
      }
      return handleSaveRef.current?.({ ...opcoes, lotesJaGravados: true });
    }

    // O nome do contato sai de `proposalContacts`, que é a lista realmente
    // exibida na tela — inclui os contatos do cadastro E os adicionados na
    // própria proposta, que o serviço não tinha como enxergar.
    const contatoSelecionado = proposalContacts.find((c) => c.id === form.contatoId);
    const formToSave = {
      ...form,
      vendedor: vendedorParaSalvar,
      contatoNome: nomeDoContatoPrincipal || (contatoSelecionado?.nome?.trim() ?? ""),
      // Diz ao `saveProposta` se o frete desta gravação é o da tela ou o gravado.
      freteDeclaracaoAlterada
    };

    if (process.env.NODE_ENV === "development") {
      console.log("[DEV] handleSave — deletedProdutoPropostaIds enviados:", formToSave.deletedProdutoPropostaIds);
    }

    // — Pedido entregue ajustável: motivo obrigatório antes de gravar (23/11/2026) —
    // Depois das validações, para não pedir motivo de um salvar que não vai acontecer.
    if (pedidoEntregueLiberado && !motivoEntregueRef.current) {
      setPedirMotivoEntregue({ opcoes: opcoes ?? {} });
      return;
    }

    // — Edição de proposta faturada: confirmar antes de mexer no Contas a Receber —
    // Excluir título e cancelar boleto no banco não pode ser efeito colateral
    // silencioso de "Salvar alterações": o cancelamento bancário é definitivo.
    // O modal executa a exclusão e chama handleSave de volta já confirmado.
    if (podeEditarPeloFaturado && !opcoes?.faturadoConfirmado) {
      // O novo total precisa caber no faturado. Não cabendo, a alteração não
      // segue — a sobra seria dinheiro já recebido a devolver, que é outro
      // fluxo.
      if (!avaliacaoFaturado.elegivel) {
        showToast({
          type: "error",
          title: "Alteração não permitida",
          description: avaliacaoFaturado.mensagem
        });
        return;
      }

      const faturadoAtual = cobrancasVinculadas.find((c) => c.id === avaliacaoFaturado.faturadoId);
      const valorAtual = Math.round((Number(faturadoAtual?.valor) || 0) * 100) / 100;
      const mudouValor = Math.abs(valorAtual - avaliacaoFaturado.novoValorFaturado) >= 0.01;

      if (avaliacaoFaturado.titulosParaExcluir.length > 0 || mudouValor) {
        setLiberarFaturado({
          faturadoId: avaliacaoFaturado.faturadoId,
          titulos: avaliacaoFaturado.titulosParaExcluir,
          valorAtual,
          valorNovo: avaliacaoFaturado.novoValorFaturado,
          valorOutrasCobrancas: avaliacaoFaturado.valorOutrasCobrancas
        });
        return;
      }
    }

    // NF-e de venda viva e total, desconto ou frete mudando: pergunta antes de
    // gravar (só aviso). As notas vêm do banco, pela rota do servidor.
    if (!(await confirmarSeNotaDivergente())) {
      return;
    }

    // Contato NOVO criado na proposta entra no cadastro do cliente antes da
    // gravação, e a proposta grava o id real (lib/contato-novo-no-cadastro).
    // Fica depois das confirmações acima: desistir de um modal não cria nada.
    // Com o formulário travado por cobrança o salvar é parcial e não grava o
    // contato da proposta — então também não cria no cadastro.
    if (!form.clienteNaoCadastrado && !isFormBloqueadoPorCobranca && contatosNovosRef.current.size > 0) {
      setIsSaving(true);
      const gravados = await gravarContatosNovosDaTela();
      setIsSaving(false);
      if (!gravados.ok) {
        showToast({
          type: "error",
          title: "Contato não gravado no cadastro",
          description: `${gravados.motivo} A proposta não foi salva e o que você digitou continua na tela.`
        });
        return;
      }
      const real = gravados.trocas.get(formToSave.contatoId);
      if (real) {
        formToSave.contatoId = real.id;
        formToSave.contatoNome = real.nome.trim();
      }
    }

    setIsSaving(true);
    try {
      // — Capturar valor pago ANTES de salvar (para cálculo de diferença) —
      const valorPagoAntes = calcularValorPagoConfirmado(cobrancasVinculadas);
      const novoTotalCalculado = resumo.valorTotal;
      const idClienteNum = proposta?.cliente?.idCliente ?? (cliente?.idCliente ?? 0);

      // — Fluxo para proposta paga (usa API route server-side) —
      // O caminho do faturado usa a mesma rota: ela decide sozinha se ajusta a
      // cobrança ou se abre pendência de Conta Corrente.
      // Pedido entregue ajustável vai SEMPRE pela rota: é ela que confere a
      // exceção, a permissão e grava o motivo no chat.
      if (((canEditarPropostaPaga || podeEditarPeloFaturado) && hasActiveCobranca) || pedidoEntregueLiberado) {
        // Obter JWT da sessão atual
        const { getSupabaseClient } = await import("@/lib/supabase/client");
        const supabase = getSupabaseClient();
        const { data: { session } } = supabase ? await supabase.auth.getSession() : { data: { session: null } };
        const token = session?.access_token ?? "";

        if (!token) {
          showToast({ type: "error", title: "Sessão expirada", description: "Faça login novamente para editar propostas pagas." });
          setIsSaving(false);
          return;
        }

        const apiResponse = await fetch("/api/orcamentos/editar-paga", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`,
          },
          body: JSON.stringify({
            formState: formToSave,
            idInt: Number(formToSave.id_int) || 0,
            idCliente: idClienteNum,
            valorPagoConfirmado: valorPagoAntes,
            novoTotal: novoTotalCalculado,
            userEmail: user?.email,
            userName: user?.name,
            // Deixa o servidor recusar o save caso esta cobrança tenha sido
            // cancelada entre a exclusão do título e agora — ver FATURADO_SUMIU.
            faturadoEsperadoId: podeEditarPeloFaturado && avaliacaoFaturado.elegivel
              ? avaliacaoFaturado.faturadoId
              : undefined,
            motivoEntregue: pedidoEntregueLiberado ? motivoEntregueRef.current ?? undefined : undefined,
          }),
        });

        const apiResult = await apiResponse.json();
        // O motivo valeu para esta ida; um novo Salvar pede de novo.
        motivoEntregueRef.current = null;

        if (!apiResponse.ok || !apiResult.success) {
          // Bloqueios do faturado descrevem algo que o usuário precisa
          // resolver antes de continuar (título quitado, valor que não cabe,
          // cobrança não ajustada). Vão no alerta que exige leitura, não no
          // toast que some sozinho — ver AppToastProvider.
          const codigosFaturado = [
            "TITULO_QUITADO", "TITULO_AMBIGUO", "VALOR_NAO_CABE",
            "MAIS_DE_UM_FATURADO", "TITULOS_ATIVOS", "FALHA_AJUSTE_FATURADO",
            "FATURADO_SUMIU"
          ];
          const ehBloqueioFaturado = codigosFaturado.includes(String(apiResult.code || ""));
          showToast({
            type: apiResponse.status === 403 || ehBloqueioFaturado ? "error" : (apiResponse.status === 409 ? "warning" : "error"),
            title: apiResponse.status === 403
              ? "Sem permissão"
              : ehBloqueioFaturado
                ? "Alteração não permitida"
                : (apiResponse.status === 409 ? "Atenção" : "Falha ao salvar"),
            description: apiResult.error ?? "Erro ao salvar proposta paga.",
          });
          if (apiResponse.status === 409 && apiResult.pendenciaAtiva) {
            setPendenciaRevisaoAberta(apiResult.pendenciaAtiva);
          }
          setIsSaving(false);
          return;
        }

        await registrarNotaDivergenteSeConfirmado(Number(formToSave.id_int));
        if (apiResult.avisoChatEntregue) {
          showToast({ type: "warning", title: "Motivo não registrado no chat", description: String(apiResult.avisoChatEntregue) });
        }

        // — Pendência retornada? (diferença ≠ 0 → modal obrigatório) —
        const { diferenca, pendenciaAtiva } = apiResult;
        const idPendencia = pendenciaAtiva?.id;
        const finalIdInt = Number(formToSave.id_int);
        await gravarConversaDoSalvar(finalIdInt);

        // Lotes novos da lista rápida passam a valer como gravados, com o id
        // do banco. Sem isto, quando a tela continua aberta (aba Pagamentos) um
        // segundo save inseria os mesmos lotes de novo. As exclusões já
        // aplicadas saem da fila.
        const lotesGravados: Array<{ tempId: string; id: number; idProdutoPropostaOrigem: number }> =
          Array.isArray(apiResult.modelosSincronizados) ? apiResult.modelosSincronizados : [];
        const comIdsDoBanco = (lista: PedidoModeloState[]): PedidoModeloState[] =>
          lotesGravados.length === 0
            ? lista
            : lista.map((m) => {
                const gravado = m.tempId ? lotesGravados.find((s) => s.tempId === m.tempId) : undefined;
                return gravado
                  ? { ...m, id: gravado.id, isPersisted: true, id_produto_proposta_origem: gravado.idProdutoPropostaOrigem }
                  : m;
              });

        // Atualizar snapshot e URL (adiado se houver diferença)
        const updateSnapshotAndUrl = () => {
          // `freteDeclaracaoAlterada: undefined` some no JSON: o snapshot fica igual ao `form`.
          const { fretes: _f, ...savedSnap } = {
            ...formToSave,
            pedidosModelos: comIdsDoBanco(formToSave.pedidosModelos),
            deletedProdutoPropostaIds: [],
            deletedModeloIds: undefined,
            freteDeclaracaoAlterada: undefined
          };
          initialFormSnapshot.current = JSON.stringify(savedSnap);
          setForm(prev => ({
            ...prev,
            deletedProdutoPropostaIds: [],
            deletedModeloIds: undefined,
            pedidosModelos: comIdsDoBanco(prev.pedidosModelos)
          }));
        };

        if (Math.abs(diferenca ?? 0) >= 0.01) {
          if (!idPendencia || !finalIdInt || !idClienteNum) {
            showToast({
              type: "error",
              title: "Erro de sistema",
              description: "A pendência de revisão não foi criada corretamente. Por favor, verifique a aba de Pendências.",
            });
            // We do NOT open the modal with partial data. We just fetch the pendência
            // de Conta Corrente (public.conta_corrente_pendencias) to show the banner if it exists.
            try {
              const { listPendenciasByProposta } = await import("@/features/cobrancas/services/conta-corrente.service");
              const pendenciasCC = await listPendenciasByProposta(finalIdInt);
              const aberta = pendenciasCC.find(p => p.status === "ABERTA" || p.status === "PARCIALMENTE_RESOLVIDA");
              if (aberta) {
                const valorPendente = Math.round((aberta.valor_saldo + aberta.valor_reservado) * 100) / 100;
                setPendenciaRevisaoAberta({
                  id: aberta.id,
                  descricao: `Diferença pendente: R$ ${valorPendente.toFixed(2).replace(".", ",")} (${aberta.direcao === "FAVOR_CLIENTE" ? "a favor do cliente" : "a favor da empresa"}). Motivo: ${aberta.motivo}.`,
                });
              }
            } catch (e) {
               // silent
            }
            updateSnapshotAndUrl();
            setIsSaving(false);
            return;
          }
          // Diferença financeira — abrir modal obrigatório
          setDiferencaModal({
            isOpen: true,
            idInt: finalIdInt,
            idCliente: idClienteNum,
            idPendencia: idPendencia, // guaranteed now
            nomeCliente: cliente?.nome ?? formToSave.nomeClienteLivre ?? "Cliente",
            valorPagoConfirmado: apiResult.valorPagoConfirmado ?? valorPagoAntes,
            novoTotal: apiResult.novoTotal ?? novoTotalCalculado,
            diferenca: diferenca,
            onResolve: (tipoAcao?: string) => {
              updateSnapshotAndUrl();
              if (onReload) onReload(true);
              fetchSaldoCredito();
              setPendenciaRevisaoAberta(null);
              if (formToSave.briefingArtesDraft) {
                // Sem status: registro de arte existente mantem o seu; novo nasce AGUARDANDO (salvarBriefingArtes).
                salvarBriefingArtes(finalIdInt, { ...formToSave.briefingArtesDraft })
                  .catch(err => console.error("[handleSave] Falha ao salvar artes:", err));
              }
              
              if (tipoAcao === "DEBITO_PENDENTE_COBRANCA") {
                setActiveFormTab("pagamentos");
                setAutoAbrirCobranca(true);
                setPendingNavigation(null);
                showToast({ type: "success", title: "Diferença resolvida", description: "O débito foi registrado. Abrindo a criação da cobrança complementar." });
              } else if (pendingNavigation === "?tab=pagamentos") {
                if (diferenca < 0) {
                  setActiveFormTab("produtos");
                  setPendingNavigation(null);
                  showToast({ type: "success", title: "Diferença resolvida", description: "Crédito registrado com sucesso." });
                } else {
                  setActiveFormTab("pagamentos");
                  setPendingNavigation(null);
                }
              } else if (pendingNavigation && pendingNavigation.startsWith("/")) {
                router.push(pendingNavigation);
                setPendingNavigation(null);
              } else {
                concluirSalvamentoERecarregar({ type: "success", title: "Proposta atualizada com sucesso." });
              }
            },
          });
          return; // Não conclui até modal ser resolvido
        }

        // Sem diferença — concluir normalmente
        updateSnapshotAndUrl();
        if (onReload) onReload(true);

        if (formToSave.briefingArtesDraft) {
          try {
            // Sem status: registro de arte existente mantem o seu; novo nasce AGUARDANDO (salvarBriefingArtes).
            await salvarBriefingArtes(finalIdInt, { ...formToSave.briefingArtesDraft });
          } catch (arteErr) {
            console.error("[handleSave] Falha ao salvar artes:", arteErr);
          }
        }

        // Total subiu com cobrança E-Retrabalho, E-Permuta ou E-Amostra: a
        // cobrança autorizada fica como está e a diferença é saldo a cobrar.
        // Leva à aba Pagamentos já abrindo a segunda cobrança — o mesmo
        // caminho do débito pendente, com autorização como qualquer outra.
        const saldoACobrar = Number(apiResult.saldoACobrar) || 0;
        if (saldoACobrar >= 0.01) {
          setActiveFormTab("pagamentos");
          setAutoAbrirCobranca(true);
          setPendingNavigation(null);
          showToast({
            type: "success",
            title: "Proposta atualizada",
            description: `A cobrança autorizada não muda. Saldo a cobrar: ${formatCurrency(saldoACobrar)} — gere a segunda cobrança.`
          });
        } else if (pendingNavigation === "?tab=pagamentos") {
          setActiveFormTab("pagamentos");
          setPendingNavigation(null);
          showToast({ type: "success", title: "Proposta atualizada", description: "Redirecionado para Pagamentos." });
        } else if (pendingNavigation && pendingNavigation.startsWith("/")) {
          router.push(pendingNavigation);
          setPendingNavigation(null);
        } else {
          concluirSalvamentoERecarregar({ type: "success", title: "Proposta atualizada com sucesso." });
        }
        return true;
      }

      // — Fluxo normal (proposta não paga) — client-side
      const res = await saveProposta(formToSave);

      if (res.success) {
        await registrarNotaDivergenteSeConfirmado(Number(res.id_int || formToSave.id_int));
        // Itens recém-inseridos: recebem o id real de produtos_proposta. Sem
        // isto o save seguinte não reconhece o item, insere outra linha e o
        // diff do serviço apaga a original — que leva junto, por cascade, os
        // modelos e as variações. O id local (item.id) é preservado: é a chave
        // de render e o vínculo item_temp_id dos modelos.
        const itensSync = res.itensSincronizados || [];
        const aplicarSyncItens = (lista: PropostaItem[]): PropostaItem[] =>
          itensSync.length === 0
            ? lista
            : lista.map((it) => {
                if (it.id_produto_proposta_origem) return it;
                const sync = itensSync.find((s) => s.itemId === it.id);
                return sync ? { ...it, id_produto_proposta_origem: sync.id } : it;
              });

        // Modelos recém-inseridos: passam a valer como persistidos, com o id do
        // banco. Sem isto eles continuariam marcados como novos e um segundo
        // save inseriria as mesmas linhas de novo em pedidos_modelos.
        const sincronizados = res.modelosSincronizados || [];
        const aplicarSync = (lista: PedidoModeloState[]): PedidoModeloState[] =>
          sincronizados.length === 0
            ? lista
            : lista.map((m) => {
                const sync = m.tempId ? sincronizados.find((s) => s.tempId === m.tempId) : undefined;
                if (!sync) return m;
                // item_temp_id é mantido de propósito: enquanto o item novo não
                // recebe o próprio id_produto_proposta_origem no estado, é por
                // ele que a aba Pedido continua ligando o modelo ao item.
                return {
                  ...m,
                  id: sync.id,
                  isPersisted: true,
                  id_produto_proposta_origem: sync.idProdutoPropostaOrigem,
                };
              });

        // O snapshot precisa refletir o estado já sincronizado, senão a tela
        // ficaria marcada como "alterações não salvas" logo após salvar.
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { fretes: _f, freteDeclaracaoAlterada: _fd, ...savedSnap } = {
          ...formToSave,
          itens: aplicarSyncItens(formToSave.itens),
          pedidosModelos: aplicarSync(formToSave.pedidosModelos),
          deletedProdutoPropostaIds: [],
        };
        initialFormSnapshot.current = JSON.stringify(savedSnap);

        if (process.env.NODE_ENV === "development") {
          console.log("[DEV] handleSave — sucesso. deletedProdutoPropostaIds limpo.");
        }

        const finalIdInt = res.id_int || formToSave.id_int;
        await gravarConversaDoSalvar(Number(finalIdInt));
        if (formToSave.id_int === "NOVO") {
          window.history.replaceState(null, "", `/orcamentos/${finalIdInt}/editar`);
          setForm(prev => ({ ...prev, id_int: String(finalIdInt), deletedProdutoPropostaIds: [], itens: aplicarSyncItens(prev.itens), pedidosModelos: aplicarSync(prev.pedidosModelos) }));
        } else {
          setForm(prev => ({ ...prev, deletedProdutoPropostaIds: [], itens: aplicarSyncItens(prev.itens), pedidosModelos: aplicarSync(prev.pedidosModelos) }));
        }

        // Vinculação de cliente manual → cadastrado: histórico + limpeza do
        // backup ANTES do reload da proposta (a prop recarregada já traz o
        // novo id_cliente para Pagamentos/cobrança sem F5).
        if (vinculacaoBackupRef.current) {
          concluirVinculacaoAposSave(finalIdInt, formToSave);
          if (onReload) onReload(true);
        }

        // Vai no PRÓPRIO aviso pós-salvamento porque a página recarrega em
        // seguida — um segundo toast disparado agora morreria no reload. (O
        // aviso de "modalidade NÃO salva" saiu com a trava, em 23/09/2026: a
        // troca de frete ou grava ou é recusada inteira pelas barreiras.)
        const avisoSalvamento: AvisoPosSalvamento = {
          type: res.errorMessage ? "info" : "success",
          title: res.errorMessage ? "Salvamento Parcial" : (mode === "edit" ? "Orçamento atualizado com sucesso." : "Orçamento criado com sucesso."),
          description: res.errorMessage || undefined
        };

        if (formToSave.briefingArtesDraft) {
          try {
            // Sem status: registro de arte existente mantem o seu; novo nasce AGUARDANDO (salvarBriefingArtes).
            await salvarBriefingArtes(Number(finalIdInt), { ...formToSave.briefingArtesDraft });
          } catch (arteErr) {
            console.error("[handleSave] Falha ao salvar rascunho de artes:", arteErr);
            showToast({
              type: "warning",
              title: "Artes não salvas",
              description: "A proposta foi salva, mas ocorreu um erro ao salvar o rascunho da aba Artes."
            });
          }
        }

        // A aba Pagamentos de uma proposta recém-criada precisa da proposta
        // carregada, e em modo "new" ela ainda não existe no componente — daí
        // a navegação de verdade em vez de só trocar de aba. Nos demais casos
        // o usuário fica onde está, com a página atualizada.
        if (pendingNavigation === "?tab=pagamentos") {
          setPendingNavigation(null);
          if (formToSave.id_int === "NOVO") {
            try {
              sessionStorage.setItem(CHAVE_AVISO_POS_SALVAMENTO, JSON.stringify(avisoSalvamento));
            } catch {
              // Sem storage o aviso se perde; a navegação continua.
            }
            saindoIntencionalmenteRef.current = true;
            window.location.replace(`/orcamentos/${finalIdInt}/editar?tab=pagamentos`);
            return true;
          }
          setActiveFormTab("pagamentos");
          showToast(avisoSalvamento);
        } else if (pendingNavigation && pendingNavigation.startsWith("/")) {
          setPendingNavigation(null);
          showToast(avisoSalvamento);
          router.push(pendingNavigation);
        } else if (opcoes?.permanecerNaTela) {
          // Salvamento automático do item. O formulário JÁ está sincronizado
          // acima — id real dos itens novos, modelos e o snapshot de
          // "alterações não salvas" —, então recarregar a página não acrescenta
          // nada: só fecharia o card e tiraria o foco do campo seguinte a cada
          // vez que o operador sai de um campo.
          showToast(res.errorMessage ? avisoSalvamento : { type: "success", title: "Item salvo." });
        } else {
          concluirSalvamentoERecarregar(avisoSalvamento);
        }

        // Único sinal de sucesso que o chamador recebe. Existe para o "Salvar
        // item" saber se pode fechar o card; os botões da proposta continuam
        // chamando `void handleSave()` e ignoram o retorno, sem mudança de
        // comportamento. Caminhos que só abrem modal (diferença financeira)
        // seguem sem retorno: ali o save ainda não terminou.
        return true;
      } else {
        showToast({
          type: "error",
          title: "Falha ao salvar orçamento",
          description: res.errorMessage || "Erro interno ao persistir orçamento no banco."
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Ocorreu uma exceção ao tentar salvar.";
      showToast({
        type: "error",
        title: "Erro ao salvar",
        description: msg
      });
    } finally {
      setIsSaving(false);
    }
  }

  // ------------------------------------------------------------------
  // handleDiferencaConfirm — delega para /api/orcamentos/resolver-diferenca
  // - Valida permissão server-side por ação
  // - Idempotência de dois níveis (pendência + janela 5min)
  // - Mensagem na timeline via registrarMensagemSistemaProposta
  // ------------------------------------------------------------------
  async function handleDiferencaConfirm(acao: AcaoFinanceiraDiferenca) {
    if (!diferencaModal) return;

    const { idInt, idCliente, idPendencia, valorPagoConfirmado, novoTotal, diferenca, onResolve } = diferencaModal;
    const absDiff = Math.abs(diferenca);

    // Obter JWT
    const { getSupabaseClient } = await import("@/lib/supabase/client");
    const supabase = getSupabaseClient();
    const { data: { session } } = supabase ? await supabase.auth.getSession() : { data: { session: null } };
    const token = session?.access_token ?? "";

    if (!token) {
      throw new Error("Sessão expirada. Faça login novamente.");
    }

    // Montar payload (com campos de abatimento se necessário)
    const payload: Record<string, unknown> = {
      idPendencia,
      idInt,
      idCliente,
      acao: acao.tipo,
      valor: absDiff,
      observacao: acao.obs,
    };

    if (acao.tipo === "ABATER_DEBITO") {
      payload.idDebitoAlvo = acao.idDebitoAlvo;
      payload.valorAbatimento = acao.valorAbatimento;
    }

    const apiResponse = await fetch("/api/orcamentos/resolver-diferenca", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });

    const apiResult = await apiResponse.json();

    if (!apiResponse.ok || !apiResult.success) {
      throw new Error(apiResult.error ?? "Erro ao registrar resolução financeira.");
    }

    setDiferencaModal(null);
    onResolve(acao.tipo);
  }

  async function handleSaveForCobranca(): Promise<boolean> {
    // Avulsa/sem-produtos paga: o formulário é somente leitura — não há nada
    // legítimo a salvar. Prossegue direto para a cobrança (aba Pagamentos
    // permanece funcional), sem persistir nenhuma alteração.
    if (bloqueioAvulsaPaga) {
      return true;
    }

    if (form.id_int !== "NOVO" && form.id_int && Number(form.id_int) > 0 && !isDirty) {
      // Já está salvo e sem alterações locais. O contato do pedido pré-marcado e
      // não gravado vai pela rota das conversas (16/11/2026), sem regravar a proposta.
      if (contatosDoPedidoPorGravar) await gravarConversaDoSalvar(Number(form.id_int));
      return true;
    }

    // Em orçamento rápido o vendedor é sempre quem está com a tela aberta. O
    // fallback cobre proposta rápida antiga, criada antes desta regra e salva
    // sem vendedor: sem ele a tela mostraria um nome e o save recusaria.
    const vendedorParaSalvar = form.clienteNaoCadastrado
      ? (form.vendedor || vendedorDoUsuarioLogado)
      : (cliente && !canAlterarVendedor ? getClienteVendedorPadrao(cliente) : form.vendedor);

    if (!validateBeforeSave(vendedorParaSalvar)) {
      return false;
    }

    // O nome do contato sai de `proposalContacts`, que é a lista realmente
    // exibida na tela — inclui os contatos do cadastro E os adicionados na
    // própria proposta, que o serviço não tinha como enxergar.
    const contatoSelecionado = proposalContacts.find((c) => c.id === form.contatoId);
    const formToSave = {
      ...form,
      vendedor: vendedorParaSalvar,
      contatoNome: nomeDoContatoPrincipal || (contatoSelecionado?.nome?.trim() ?? ""),
      // Diz ao `saveProposta` se o frete desta gravação é o da tela ou o gravado.
      freteDeclaracaoAlterada
    };

    if (!(await confirmarSeNotaDivergente())) {
      return false;
    }

    try {
      const res = await saveProposta(formToSave);
      if (res.success) {
        await registrarNotaDivergenteSeConfirmado(Number(res.id_int || formToSave.id_int));
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { fretes: _f, freteDeclaracaoAlterada: _fd, ...savedSnap } = formToSave;
        initialFormSnapshot.current = JSON.stringify(savedSnap);

        const finalIdInt = res.id_int || formToSave.id_int;
        await gravarConversaDoSalvar(Number(finalIdInt));
        if (form.id_int === "NOVO") {
          showToast({ type: "success", title: "Orçamento salvo antes de gerar cobrança." });
          router.replace(`/orcamentos/${finalIdInt}/editar?tab=pagamentos`);
          return true;
        }
        showToast({ type: "success", title: "Orçamento atualizado antes de gerar cobrança." });
        // Vinculação de cliente manual → cadastrado: concluir (histórico +
        // limpeza do backup) ANTES do onReload.
        if (vinculacaoBackupRef.current) {
          concluirVinculacaoAposSave(finalIdInt, formToSave);
        }
        if (onReload) {
          // Silencioso: onReload() sem argumento liga o `loading` do
          // OrcamentoFormLoader, que troca o formulário inteiro pelo spinner.
          // Como quem chama isto é o próprio painel de cobrança
          // (onSavePropostaRequest), o painel e o modal aberto eram desmontados
          // no meio do fluxo — o modal "fechava sozinho" e a tela voltava ao
          // estado inicial. Todos os outros pontos de recarga já usam (true).
          await onReload(true);
        }
        return true;
      } else {
        showToast({
          type: "error",
          title: "Falha ao salvar orçamento",
          description: res.errorMessage || "Erro interno ao persistir orçamento no banco."
        });
        return false;
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Ocorreu uma exceção ao tentar salvar.";
      showToast({ type: "error", title: "Erro ao salvar", description: msg });
      return false;
    }
  }

  // Retirada fica fora: ela não aparece entre os cards, e o aviso falaria de
  // um frete que o usuário não vê.
  const hasPreservedFreight = form.fretes.some(
    (f) =>
      f.id === form.freteEscolhidoId &&
      !ehFreteDeRetirada(f) &&
      f.observacao &&
      (f.observacao.includes("(Preservado)") || f.observacao.includes("Frete preservado"))
  );
  const cobrancasVinculadas = proposta?.id_int ? getCobrancasByProposta(proposta.id_int) : [];
  const hasActiveCobranca = cobrancasVinculadas.some(c => c.status !== "CANCELADO");

  /**
   * O aviso da cópia aparece enquanto ela é orçamento sem cobrança. Depois
   * disso o que veio da original já foi conferido — ou já virou pedido.
   */
  const avisoDaCopia =
    proposta?.copia &&
    !avisoDaCopiaDispensado &&
    !hasActiveCobranca &&
    estaNaFaseDeOrcamento(form.status) &&
    copiaLevouCabecalho(proposta.data)
      ? montarAvisoDaCopia({
          idIntOrigem: proposta.copia.idIntOrigem,
          modalidade: form.modalidadeFrete ?? null,
          avulsa: form.isAvulso === true,
          modelosCopiados
        })
      : null;
  // Sinal oficial de "proposta paga" (mesmo critério usado em editar-paga no servidor):
  // cobrança cancelada/pendente não conta — só valor efetivamente pago/confirmado.
  const valorPagoConfirmadoAtual = calcularValorPagoConfirmado(cobrancasVinculadas);
  const isPropostaPagaAtual = valorPagoConfirmadoAtual > 0;

  // — Caminho do faturado a vencer —
  // Faturado a vencer é receita autorizada, não dinheiro recebido: o pedido
  // ainda pode mudar e o valor da cobrança acompanha. Mesmas regras que a rota
  // `editar-paga` reaplica antes de gravar.
  //
  // O destravamento do formulário usa a elegibilidade ESTRUTURAL, que não olha
  // o total digitado: se dependesse dele, baixar o valor abaixo do já pago
  // congelaria a edição no meio, sem como desfazer. O valor entra só na
  // avaliação usada ao salvar.
  const cobrancasParaFaturado = cobrancasVinculadas as unknown as CobrancaParaFaturado[];
  const elegibilidadeFaturado = avaliarElegibilidadeFaturado({
    cobrancas: cobrancasParaFaturado,
    titulos: titulosDaProposta ?? []
  });
  const avaliacaoFaturado = avaliarEdicaoFaturado({
    cobrancas: cobrancasParaFaturado,
    titulos: titulosDaProposta ?? [],
    novoTotal: resumo.valorTotal
  });
  const podeEditarPeloFaturado =
    mode === "edit" && titulosDaProposta !== null && elegibilidadeFaturado.elegivel && canEditarFaturado;

  // Proposta avulsa (ou sem nenhum produto ativo) JÁ PAGA não pode ser
  // alterada por NINGUÉM — inclusive admin/superadmin (caso #19486). A edição
  // autorizada de proposta paga existe para tratar alterações de produtos,
  // frete ou serviços; avulsa não tem produtos a alterar. Visualização,
  // Histórico e Pagamentos permanecem acessíveis. Backend espelha o bloqueio
  // em /api/orcamentos/editar-paga (não depende deste botão).
  //
  // O faturado a vencer é exceção desde 13/08/2026: a trava existe porque
  // mexer no valor de uma avulsa depois do dinheiro entrar quebra a âncora
  // financeira, e no faturado a vencer o dinheiro NÃO entrou — a âncora é a
  // própria cobrança, que passa a acompanhar o novo valor. Avulsa faturada é
  // caso comum: acrescentar item, mudar o frete ou renegociar depois de
  // pronto. Continua bloqueada a avulsa paga de verdade (PIX, cartão, boleto
  // quitado), e continua valendo o bloqueio por título quitado.
  const temProdutosAtivos = form.itens.some((i) => (i.statusItem || "PENDENTE") !== "CANCELADO");
  const qtdProdutosAtivos = form.itens.filter((i) => (i.statusItem || "PENDENTE") !== "CANCELADO").length;

  /**
   * Efeito de marcar/desmarcar "Proposta avulsa". Extraído do `onChange` do
   * checkbox porque agora existem DOIS caminhos até ele: direto, quando não há
   * produto, e depois da confirmação, quando há. O corpo é o mesmo de sempre.
   */
  function aplicarPropostaAvulsa(checked: boolean) {
    updateField("isAvulso", checked);
    if (checked) {
      const originalResumo = calculateResumo(form.itens, aplicarModalidadeNosFretes(form.fretes, form.modalidadeFrete), Number(form.descontoGeralValor) || 0, form.descontoGeralTipo);
      updateField("valorProdutosManual", formatCurrencyWithoutPrefix(originalResumo.valorTotal));
      updateField("valorFreteManual", "0,00");
      updateField("observacoesFreteManual", "Frete Incluso");
      updateField("freteEscolhidoId", "frete_manual_unico");
      updateField("fretes", [{
        id: "frete_manual_unico",
        id_int: Number(form.id_int) || 0,
        transportadora: "Frete Incluso",
        servico: "",
        valor: 0,
        prazo: "A combinar",
        observacao: "Cadastro manual representativo",
        escolhido: true,
        pesoUsado: 0
      }]);
    } else {
      updateField("valorProdutosManual", "");
      updateField("valorFreteManual", "");
      updateField("observacoesFreteManual", "");

      const fretesOriginais = proposta?.fretes ?? [];
      const isAvulsoOriginal = proposta?.is_avulso ?? false;

      if (fretesOriginais.length > 0 && !isAvulsoOriginal) {
        updateField("fretes", fretesOriginais);
        const freteAntigoEscolhido = proposta?.freteEscolhidoId ?? (fretesOriginais.find((f: any) => f.escolhido)?.id ?? "");
        updateField("freteEscolhidoId", freteAntigoEscolhido);
      } else {
        updateField("fretes", []);
        updateField("freteEscolhidoId", "");
      }
    }
  }
  const bloqueioAvulsaPaga =
    mode === "edit" &&
    isPropostaPagaAtual &&
    !podeEditarPeloFaturado &&
    (Boolean(form.isAvulso) || !temProdutosAtivos);

  // O estado do aviso amarelo, pela função única que a visualização também usa
  // (lib/estado-de-edicao). As entradas são as variáveis de sempre deste
  // formulário; a cadeia de decisão é a mesma, na mesma ordem.
  const estadoDeEdicao = estadoDeEdicaoDaProposta({
    hasActiveCobranca,
    bloqueioAvulsaPaga,
    podeEditarPeloFaturado,
    canEditarFaturado,
    canEditarPropostaPaga,
    faturadoElegivel: elegibilidadeFaturado.elegivel,
    motivoFaturado: elegibilidadeFaturado.elegivel ? null : elegibilidadeFaturado.motivo,
    isPropostaPaga: isPropostaPagaAtual
  });

  // Desbloqueado quando usuário tem permissão E há cobrança ativa E não há pendência aberta
  /** Pedido entregue não pode ser alterado (02/11/2026): trava a tela inteira, sem exceção de perfil. */
  const pedidoEntregueNaTela = mode === "edit" && statusEhEntregue(proposta?.status_interno);
  /**
   * Exceção de 23/11/2026 (lib/entregue-ajustavel): sem nota, sem título e sem
   * valor recebido, quem tem Editar Proposta Paga ou Editar Faturado edita. A
   * cobrança nova continua travada (`bloqueioNovaCobranca` usa `pedidoEntregueNaTela`).
   */
  const pedidoEntregueLiberado = pedidoEntregueNaTela && entregueAjustavel?.ajustavel === true && canEditarFaturado;
  const pedidoEntregueTravado = pedidoEntregueNaTela && !pedidoEntregueLiberado;
  const isFormBloqueadoPorCobranca =
    (hasActiveCobranca && !canEditarPropostaPaga && !podeEditarPeloFaturado) ||
    pendenciaRevisaoAberta !== null ||
    bloqueioAvulsaPaga ||
    pedidoEntregueTravado;

  /**
   * Status exibido, em UM lugar so (10/09/2026).
   *
   * O cabecalho passou a mostrar o status para que ele fique visivel em todas
   * as abas, nao so na Geral. Estes dois valores alimentam os DOIS pontos de
   * exibicao de proposito: se cada um montasse o seu, bastaria alguem mexer em
   * um ternario para a mesma proposta aparecer com status diferente conforme a
   * aba aberta.
   *
   * A fonte e `form.status`/`form.emArte`, que o efeito da engine de status
   * mantem atualizado (ver "Sincronizacao automatica do status via Engine
   * Oficial"). Por isso o cabecalho acompanha mudanca feita na propria tela sem
   * recarregar. Nao se usa `proposta.status` aqui: aquilo e o retrato do
   * carregamento e ficaria para tras.
   *
   * O sufixo " / EM ARTE" nao e status proprio — `composeStatusEmArte` o
   * acrescenta a partir do flag `propostas.em_arte`, e so para NOVO,
   * AGUARDANDO e LIBERADO.
   */
  const statusExibido = composeStatusEmArte(form.status, form.emArte);
  // O tom vem da mesma função que a visualização usa (lib/estado-de-edicao).
  const statusTone = tomDoStatusDoCabecalho(form.status);

  /**
   * Status da arte no cabecalho, ao lado do status da proposta.
   *
   * OUTRA DIMENSAO, nao o sufixo. O " / EM ARTE" do status diz apenas que ha
   * arte pendente; em que pe ela esta e este selo.
   *
   * `pedidos_artes.status` CRU, desde 13/09/2026 — o MESMO valor da coluna
   * "Status Arte" da lista de Orcamentos, lido pela mesma funcao do mesmo
   * servico. As duas telas leem a mesma coluna, e por isso nao tem como
   * discordar. Ate 13/09 o cabecalho derivava um estagio de
   * `form.pedidosModelos`; isso saiu junto com a derivacao da lista.
   *
   * UMA consulta, na abertura do pedido, independente da carga da proposta:
   * nao muda como o pedido e carregado. `null` = sem linha em `pedidos_artes`,
   * e NENHUM selo aparece.
   */

  /**
   * BOX 5 - Endereco de entrega (11/10/2026). Desenhado AQUI, uma vez so, e usado em
   * dois lugares: na aba Geral (onde sempre esteve) e na lateral de Fretes. E o
   * mesmo bloco, sobre o mesmo estado e os mesmos handlers do formulario — escolher,
   * editar e salvar um endereco numa aba vale na outra, e as duas nao divergem. Os
   * modais de endereco ficam na raiz da pagina, entao abrem de qualquer aba.
   *
   * O conteudo do bloco e o de antes, linha por linha (inclusive o "Salvar endereco").
   */
  const renderBoxEnderecoEntrega = () =>
    !form.clienteNaoCadastrado ? (
                    <FormSection title="5. Endereço de entrega" description="Endereço usado para frete, PDF e expedição futura.">
                    {combinedAddresses.length > 0 ? (
                      <SelectorPainel
                        items={combinedAddresses}
                        selectedId={form.enderecoId}
                        onSelect={handleSelectEndereco}
                        disabled={ehComplemento}
                        avisoDesabilitado={`Herdado do pedido #${form.idIntPedidoPrincipal}`}
                        rotuloOutros="Outras opções de entrega"
                        onEdit={(item, e) => {
                          e.stopPropagation();
                          setAddressModalMode("edit");
                          setEditingAddressId(item.id);
                          setAddressDraft({
                            tipo: (item.tipo as any) || "entrega",
                            cep: item.cep || "",
                            // Rua gravada como "[object Object]" abre em branco para ser digitada (11/11/2026).
                            endereco: textoDoEndereco(item.endereco),
                            numero: item.numero || "",
                            complemento: item.complemento || "",
                            bairro: item.bairro || "",
                            cidade: item.cidade || "",
                            uf: item.uf || "",
                            recebedor: item.recebedor || "",
                            cpfRecebedor: item.cpfRecebedor || "",
                            // Sem isto o rascunho abre sem IE e o UPDATE grava null por cima.
                            ieRecebedor: item.ieRecebedor || "",
                            obs: item.obs || ""
                          });
                          setIsAddressModalOpen(true);
                        }}
                        onCopy={async (item, e) => {
                          e.stopPropagation();
                          const texts = [];
                          if (item.recebedor) texts.push(`Responsável: ${item.recebedor}`);
                          else texts.push(`Responsável: não informado`);
                          
                          if (item.cpfRecebedor) {
                            const maskCpf = (v: string) => {
                              let c = v.replace(/\D/g, "");
                              if (c.length > 11) c = c.slice(0, 11);
                              return c.replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2");
                            };
                            texts.push(`CPF do responsável: ${maskCpf(item.cpfRecebedor)}`);
                          }
                          
                          if (textoDoEndereco(item.endereco) && item.numero) texts.push(`Endereço: ${textoDoEndereco(item.endereco)}, ${item.numero}`);
                          else if (textoDoEndereco(item.endereco)) texts.push(`Endereço: ${textoDoEndereco(item.endereco)}`);
                          
                          if (item.complemento) texts.push(`Complemento: ${item.complemento}`);
                          if (item.bairro) texts.push(`Bairro: ${item.bairro}`);
                          if (item.cidade && item.uf) texts.push(`Cidade/UF: ${item.cidade}/${item.uf}`);
                          
                          if (item.cep) {
                            const maskCep = (v: string) => {
                              const c = v.replace(/\D/g, "");
                              return c.replace(/^(\d{5})(\d)/, "$1-$2").slice(0, 9);
                            };
                            texts.push(`CEP: ${maskCep(item.cep)}`);
                          }
                          
                          if ((item as any).obs) texts.push(`Referência: ${(item as any).obs}`);
                          if (item.tipo) texts.push(`Tipo: ${item.tipo}`);
                          
                          const textToCopy = texts.join("\n");
                          
                          try {
                            if (navigator.clipboard && window.isSecureContext) {
                              await navigator.clipboard.writeText(textToCopy);
                            } else {
                              const textArea = document.createElement("textarea");
                              textArea.value = textToCopy;
                              textArea.style.position = "absolute";
                              textArea.style.left = "-999999px";
                              document.body.prepend(textArea);
                              textArea.select();
                              document.execCommand("copy");
                              textArea.remove();
                            }
                            showToast({ type: "success", title: "Copiado", description: "Endereço copiado para a área de transferência." });
                          } catch (err) {
                            showToast({ type: "error", title: "Erro", description: "Não foi possível copiar o endereço." });
                          }
                        }}
                        // UM cartao fechado para o selecionado e para cada outra opcao (12/10/2026):
                        // todos os campos do endereco, e o destaque e a unica diferenca. Troca, edicao,
                        // copia, badges e busca sao os de sempre; so o desenho mudou.
                        renderCartao={(endereco, opcoes) => (
                          <CartaoEndereco
                            endereco={endereco}
                            origem={endereco._isSocioAddr === true ? "Endereço do pagador selecionado" : "Endereço do comprador"}
                            destaque={opcoes.destaque}
                            badge={opcoes.badge}
                            onClick={opcoes.onClick}
                            onCopy={opcoes.onCopy}
                            onEdit={opcoes.onEdit}
                          />
                        )}
                        badgeForItem={(endereco) => {
                          const isCompradorAddress = (endereco as any)._isSocioAddr === true;
                          const isSelected = form.enderecoId === endereco.id;
                          const isSocio = form.compradorId && form.compradorId !== form.clienteId;
                          
                          let badgeText = null;
                          if (isCompradorAddress) {
                            const vinculo = cliente?.vinculosComerciais?.find((v) => v.id === form.compradorId);
                            const isPartner = vinculo?.tipoRelacao.toLowerCase().includes("sócio") || vinculo?.tipoRelacao.toLowerCase().includes("socio");
                            badgeText = isPartner ? "Endereço de sócio" : "Endereço de vínculo comercial";
                          }

                          let requerNota = false;
                          if (isSelected && isSocio) {
                            const principalAddr = compradorAddresses.find(a => (a.tipo || "").trim().toLowerCase() === "principal") || compradorAddresses[0];
                            if (principalAddr && endereco.id !== principalAddr.id) {
                              const cidadeSelecionada = (endereco.cidade || "").trim().toLowerCase();
                              const cidadePrincipal = (principalAddr.cidade || "").trim().toLowerCase();
                              if (cidadeSelecionada !== cidadePrincipal) {
                                requerNota = true;
                              }
                            }
                          }

                          return (
                            <div className="flex gap-1 items-center">
                              {badgeText && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-semibold text-blue-800 border border-blue-200">
                                  {badgeText}
                                </span>
                              )}
                              {requerNota && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-red-500 px-2 py-0.5 text-[10px] font-bold text-white shadow-sm">
                                  REQUER NOTA DE TRANSPORTE
                                </span>
                              )}
                            </div>
                          );
                        }}
                        searchPlaceholder="Pesquisar endereço por responsável, rua, bairro, cidade ou CEP..."
                        searchTextForItem={(endereco) => [
                          endereco.recebedor,
                          endereco.endereco,
                          endereco.numero,
                          endereco.complemento,
                          endereco.bairro,
                          endereco.cidade,
                          endereco.uf,
                          endereco.cep,
                          endereco.tipo,
                          endereco.cpfRecebedor,
                          endereco.cpfRecebedor ? formatDocument(endereco.cpfRecebedor) : "",
                          endereco.ieRecebedor,
                          endereco.obs
                        ].filter(Boolean).join(" ")}
                      />
                    ) : (
                      <p className="text-sm text-slate-500 bg-slate-50 rounded-2xl p-4">Nenhum endereço disponível para entrega.</p>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (mode === "edit" && form.enderecoId) {
                          // Proposta edit mode: open the linked address for UPDATE
                          const linkedAddr = combinedAddresses.find((a) => a.id === form.enderecoId);
                          if (linkedAddr) {
                            setAddressModalMode("edit");
                            setEditingAddressId(linkedAddr.id);
                            setAddressDraft({
                              tipo: (linkedAddr.tipo as AddressDraft["tipo"]) || "entrega",
                              cep: linkedAddr.cep || "",
                              endereco: linkedAddr.endereco || "",
                              numero: linkedAddr.numero || "",
                              complemento: linkedAddr.complemento || "",
                              bairro: linkedAddr.bairro || "",
                              cidade: linkedAddr.cidade || "",
                              uf: linkedAddr.uf || "",
                              recebedor: linkedAddr.recebedor || "",
                              cpfRecebedor: linkedAddr.cpfRecebedor || "",
                              // Idem: a IE precisa ir no rascunho para sobreviver ao UPDATE.
                              ieRecebedor: linkedAddr.ieRecebedor || "",
                              obs: linkedAddr.obs || "",
                            });
                            setIsAddressModalOpen(true);
                            return;
                          }
                        }
                        // Default: open empty create form
                        setAddressModalMode("create");
                        setEditingAddressId(null);
                        setAddressDraft({ tipo: "entrega", cep: "", endereco: "", numero: "", complemento: "", bairro: "", cidade: "", uf: "", recebedor: "", cpfRecebedor: "" });
                        setIsAddressModalOpen(true);
                      }}
                      className="mt-4 rounded-2xl border border-[#d7e5e8] bg-white px-4 py-3 text-sm font-semibold text-[#0b2f4a]"
                    >
                      {mode === "edit" && form.enderecoId ? "Salvar endereço" : "+ Adicionar novo endereço"}
                    </button>
                  </FormSection>
    ) : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={tituloDoCabecalho}
        context="Pedidos"
        action={
          <div className="flex flex-wrap items-center gap-2">
            {/* Status a esquerda das acoes, dentro do proprio slot `action`:
                assim ele acompanha o cabecalho em todas as abas sem que
                PageHeader — compartilhado com as outras telas — precise de
                prop nova. O "Voltar ao detalhe" e o menu de acoes seguem na
                ordem de antes, so deslocados para a direita. */}
            {proposta ? (
              <span className="mr-1 flex shrink-0 items-center gap-1.5">
                <StatusBadge status={statusExibido} tone={statusTone} />
                {/* Mesmo selo da coluna "Status Arte" da lista: o texto de
                    pedidos_artes.status e a mesma classe. Some por inteiro
                    quando o pedido nao tem linha la — nada de selo vazio. */}
                {statusArte ? (
                  <span
                    title="Status da arte"
                    className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${classeDoStatusArte(statusArte)}`}
                  >
                    {statusArte}
                  </span>
                ) : null}
                {/* Pedido complementar: o principal, no complemento, e os
                    complementos abertos, no principal. */}
                {proposta.idIntPedidoPrincipal ? (
                  <Link
                    href={`/orcamentos/${proposta.idIntPedidoPrincipal}`}
                    title="Pedido principal do mesmo evento"
                    className="inline-flex items-center rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-800 whitespace-nowrap transition hover:bg-sky-100"
                  >
                    Complemento do #{proposta.idIntPedidoPrincipal}
                  </Link>
                ) : null}
                {proposta.complementos.map((complemento) => (
                  <Link
                    key={complemento.idInt}
                    href={`/orcamentos/${complemento.idInt}`}
                    title="Pedido complementar do mesmo evento"
                    className="inline-flex items-center rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-800 whitespace-nowrap transition hover:bg-sky-100"
                  >
                    Complemento: #{complemento.idInt} · {complemento.statusInterno}
                  </Link>
                ))}
              </span>
            ) : null}
            {proposta?.id_int ? (
              <button
                type="button"
                title="Abrir no Ideal Imposition"
                aria-label="Abrir no Ideal Imposition"
                onClick={() => {
                  // Saida para app externo, na MESMA janela. A guarda de
                  // alteracoes nao salvas desta tela ja cobre saida de pagina
                  // pelo listener de `beforeunload`, que o navegador dispara
                  // aqui igual a um F5 ou fechamento de aba — por isso nao
                  // passa por `handleNavigateRef`, que so trata rota interna.
                  window.location.assign(`${IMPOSITION_BASE_URL}/pedido/${proposta.id_int}`);
                }}
                className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-3 py-2 transition hover:bg-slate-50"
              >
                <Image
                  src={IMPOSITION_ICON_SRC}
                  alt="Ideal Imposition"
                  width={79}
                  height={65}
                  className="h-6 w-auto"
                />
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => handleNavigateRef.current(mode === "edit" && proposta ? `/orcamentos/${proposta.id_int}` : "/orcamentos")}
              className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              {mode === "edit" ? "Voltar ao detalhe" : "Voltar para lista"}
            </button>
            {/* O "Salvar proposta" saiu daqui: o botao flutuante ja e o unico
                caminho de salvamento, e este espaco passou a ser das acoes que
                antes so existiam na lista. */}
            {proposta && <ActionsMenu items={acoesDaProposta()} />}
          </div>
        }
      />

      {/* Só considera cobrança CANCELADA como "sem cobrança" — nada aparece p/ proposta nova
          ou cuja única cobrança foi cancelada (ex.: teste/PIX cancelado). */}
      {estadoDeEdicao !== "SEM_COBRANCA_ATIVA" && (
        <div data-estado-de-edicao={estadoDeEdicao} className={`rounded-3xl border p-4 shadow-sm flex items-start gap-3 ${
          canEditarPropostaPaga
            ? "border-amber-300 bg-amber-50 dark:border-amber-600/50 dark:bg-amber-900/30"
            : "border-amber-200 bg-amber-50"
        }`}>
          <AlertTriangle className={`h-5 w-5 shrink-0 mt-0.5 ${
            canEditarPropostaPaga ? "text-amber-600 dark:text-amber-400" : "text-amber-600"
          }`} />
          <div>
            {estadoDeEdicao === "AVULSA_PAGA_BLOQUEADA" ? (
              <>
                <p className="text-sm font-bold text-amber-900 dark:text-amber-200">{TITULO_DO_ESTADO_DE_EDICAO.AVULSA_PAGA_BLOQUEADA}</p>
                <p className="text-sm text-amber-700 dark:text-amber-300/80 mt-1">
                  Esta proposta {form.isAvulso ? "é avulsa" : "não possui produtos cadastrados"} e já possui pagamento confirmado.
                  A edição está bloqueada para todos os perfis (inclusive administrador). Visualização, Histórico e Pagamentos permanecem disponíveis.
                </p>
              </>
            ) : estadoDeEdicao === "FATURADO_A_VENCER_LIBERADA" ? (
              <>
                <p className="text-sm font-bold text-amber-900 dark:text-amber-200">{TITULO_DO_ESTADO_DE_EDICAO.FATURADO_A_VENCER_LIBERADA}</p>
                <p className="text-sm text-amber-700 dark:text-amber-300/80 mt-1">
                  O valor ainda não foi recebido, então o pedido pode ser alterado e a cobrança acompanha o novo total.
                  {elegibilidadeFaturado.elegivel && elegibilidadeFaturado.titulosParaExcluir.length > 0
                    ? ` Ao salvar, ${elegibilidadeFaturado.titulosParaExcluir.length} título(s) sairão do Contas a Receber e a cobrança voltará para Registros de Recebíveis — você confirma antes.`
                    : " Ao salvar, a cobrança volta para Registros de Recebíveis para ser registrada com o valor novo."}
                </p>
              </>
            ) : estadoDeEdicao === "FATURADO_BLOQUEADA" && !elegibilidadeFaturado.elegivel ? (
              <>
                {/* Financeiro tem a permissão do faturado, mas esta proposta
                    específica ficou de fora. Dizer o motivo evita o "por que
                    não me deixa editar?" — que é o caso mais comum, já que na
                    maioria das faturadas o título já foi quitado. */}
                <p className="text-sm font-bold text-amber-900 dark:text-amber-200">{TITULO_DO_ESTADO_DE_EDICAO.FATURADO_BLOQUEADA}</p>
                <p className="text-sm text-amber-700 dark:text-amber-300/80 mt-1">{elegibilidadeFaturado.mensagem}</p>
              </>
            ) : estadoDeEdicao === "EDICAO_AUTORIZADA_PAGA" ? (
              <>
                <p className="text-sm font-bold text-amber-900 dark:text-amber-200">{TITULO_DO_ESTADO_DE_EDICAO.EDICAO_AUTORIZADA_PAGA}</p>
                {/*
                  O texto anterior prometia que QUALQUER diferença exigiria
                  escolher uma ação antes de concluir. Isso só vale para
                  CRÉDITO. Para DÉBITO a regra de 22/07/2026 manda salvar sem
                  modal — o saldo é da própria proposta e se resolve na aba
                  Pagamentos.

                  A promessa quebrada fez a proposta 21000 (total de R$ 260 para
                  R$ 325, com R$ 260 já pagos) parecer uma falha do sistema
                  quando ele tinha feito exatamente o previsto. Aqui só o texto
                  muda: nenhuma regra financeira foi tocada.
                */}
                <p className="text-sm text-amber-700 dark:text-amber-300/80 mt-1">
                  Você tem permissão para editar esta proposta mesmo com cobrança ativa.
                  Se o novo total ficar <strong>abaixo</strong> do que já foi pago, você escolherá o destino do
                  crédito antes de concluir. Se ficar <strong>acima</strong>, a alteração é salva direto e a
                  diferença vira saldo a cobrar desta proposta — resolva na aba Pagamentos, por cobrança
                  complementar ou abono.
                </p>
              </>
            ) : estadoDeEdicao === "COBRANCA_ATIVA_NAO_CONFIRMADA" ? (
              <>
                <p className="text-sm font-bold text-amber-900 dark:text-amber-200">{TITULO_DO_ESTADO_DE_EDICAO.COBRANCA_ATIVA_NAO_CONFIRMADA}</p>
                <p className="text-sm text-amber-700 dark:text-amber-300/80 mt-1">
                  Esta proposta possui uma cobrança em aberto que ainda não foi paga/confirmada. Revise antes de alterar valores para não gerar inconsistência com a cobrança emitida.
                </p>
              </>
            ) : (
              <>
                <p className="text-sm font-bold text-amber-800">{TITULO_DO_ESTADO_DE_EDICAO.COBRANCAS_GERADAS}</p>
                <p className="text-sm text-amber-700 mt-1">
                  Esta proposta possui cobranças geradas. Revise os pagamentos antes de reenviar ou alterar valores finais.
                </p>
              </>
            )}
          </div>
        </div>
      )}

      {/* Aviso da cópia ("Duplicar proposta"): o que veio da original e o que
          precisa ser conferido. Só enquanto a cópia é orçamento sem cobrança, e
          só para cópia feita depois que a função passou a levar o cabeçalho —
          ver lib/aviso-copia.ts. "Entendi" guarda a dispensa neste navegador. */}
      {avisoDaCopia && (
        <div
          id="aviso-da-copia"
          className="rounded-3xl border border-sky-200 bg-sky-50 p-4 shadow-sm flex items-start gap-3 dark:border-sky-300/40 dark:bg-sky-950/20"
        >
          <Copy className="h-5 w-5 shrink-0 mt-0.5 text-sky-600 dark:text-sky-400" />
          <div className="flex-1">
            <p className="text-sm font-bold text-sky-900 dark:text-sky-200">{avisoDaCopia.titulo}</p>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-sky-800 dark:text-sky-200/80">
              {avisoDaCopia.linhas.map((linha) => (
                <li key={linha}>{linha}</li>
              ))}
            </ul>
          </div>
          <button
            type="button"
            onClick={dispensarAvisoDaCopia}
            className="shrink-0 rounded-xl border border-sky-300 bg-white px-3 py-1.5 text-xs font-semibold text-sky-800 transition hover:bg-sky-100 dark:border-sky-700 dark:bg-slate-900 dark:text-sky-200"
          >
            Entendi
          </button>
        </div>
      )}

      {/* Banner de Saldo na Conta Corrente */}
      {saldoCredito > 0 && canUsarCredito && (
        <div className="rounded-3xl border border-emerald-200 dark:border-emerald-300/40 bg-emerald-50 dark:bg-emerald-950/20 p-4 shadow-sm flex items-start gap-3">
          <span className="text-emerald-500 dark:text-emerald-400 text-lg shrink-0">💰</span>
          <div>
            <p className="text-sm font-bold text-emerald-800 dark:text-emerald-300">Saldo na Conta Corrente</p>
            <p className="text-sm text-emerald-700/80 dark:text-emerald-200/70 mt-1">
              {cliente?.nome ?? "O cliente"} possui <strong className="text-emerald-800 dark:text-emerald-300">{formatCurrency(saldoCredito)}</strong> em crédito disponível.
              Você poderá aplicar como forma de pagamento ao gerar a cobrança.
            </p>
          </div>
        </div>
      )}

      {/* Lembrete de saldo devedor na Conta Corrente (informativo — não bloqueia salvar/cobrar) */}
      {saldoDevedor > 0 && (
        <div className="rounded-3xl border border-amber-200 dark:border-amber-300/40 bg-amber-50 dark:bg-amber-950/20 p-4 shadow-sm flex items-start gap-3">
          <span className="text-amber-500 dark:text-amber-400 text-lg shrink-0">💳</span>
          <div>
            <p className="text-sm font-bold text-amber-800 dark:text-amber-300">Cliente com débito em aberto</p>
            <p className="text-sm text-amber-700/80 dark:text-amber-200/70 mt-1">
              {cliente?.nome ?? "Este cliente"} possui <strong className="text-amber-800 dark:text-amber-300">{formatCurrency(saldoDevedor)}</strong> em débito na conta corrente.
              Não é obrigatório cobrar o valor integral nesta proposta, mas considere incluir uma cobrança complementar ou negociar parte deste débito ao gerar a cobrança.
            </p>
          </div>
        </div>
      )}

      {/* Banner de revisão financeira pendente (proposta paga com diferença não resolvida) */}
      {pendenciaRevisaoAberta && (
        <div className="rounded-3xl border border-red-200 bg-red-50 p-4 shadow-sm flex items-start gap-3">
          <span className="text-red-600 text-lg shrink-0">⚠️</span>
          <div className="flex-1">
            <p className="text-sm font-bold text-red-900">Revisão financeira pendente</p>
            <p className="text-xs text-red-700 mt-1">
              Esta proposta foi alterada após pagamento e possui uma diferença financeira não resolvida.
              Resolva antes de fazer novas alterações.
            </p>
            {pendenciaRevisaoAberta.descricao && (
              <p className="text-xs text-red-500 mt-1 line-clamp-2">{pendenciaRevisaoAberta.descricao}</p>
            )}
          </div>
            {proposta?.dbValorTotal == null ? (
              <button
                type="button"
                id="btn-consolidar-total-financeiro"
                onClick={() => setConsolidarConfirmOpen(true)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-600/80 hover:bg-amber-500 text-white transition-colors flex-shrink-0"
              >
                Consolidar Total Oficial
              </button>
            ) : (
              <button
                type="button"
                id="btn-resolver-pendencia-financeira"
                onClick={async () => {
                  if (!proposta?.id_int || !proposta.resumo) return;
                  
                  try {
                    // Tenta usar a pendência do state (ID retornado pela API), senão busca a pendência oficial ABERTA da proposta
                    const id_pendencia = pendenciaRevisaoAberta.id;
                    let aberta = null;
                    
                    const { listPropostasPendencias } = await import("@/features/orcamentos/services/propostas-pendencias.service");
                    const { data } = await listPropostasPendencias(proposta.id_int);
                    
                    if (id_pendencia) {
                      aberta = data.find(p => p.id === id_pendencia);
                    }
                    
                    if (!aberta) {
                      aberta = data.find(p => p.status === "ABERTA" && (p.origem === "REVISAO_PROPOSTA_PAGA" || (p.origem === "SISTEMA" && String(p.titulo).startsWith("Revisão financeira pendente"))));
                    }
                    
                    if (!aberta) {
                      showToast({ type: "error", title: "Erro", description: "Pendência não encontrada. Recarregue a página." });
                      setPendenciaRevisaoAberta(null);
                      return;
                    }

                    const valorPago = calcularValorPagoConfirmado(cobrancasVinculadas);
                    const novoTotal = proposta.resumo.valorTotal;
                    const diff = calcularDiferencaFinanceira(novoTotal, valorPago);
                    
                    setDiferencaModal({
                      isOpen: true,
                      idInt: proposta.id_int,
                      idCliente: proposta.cliente?.idCliente ?? 0,
                      idPendencia: aberta.id, // using the real ID from DB
                      nomeCliente: proposta.cliente?.nome ?? "Cliente",
                      valorPagoConfirmado: valorPago,
                      novoTotal,
                      diferenca: diff,
                      onResolve: (tipoAcao?: string) => {
                        setPendenciaRevisaoAberta(null);
                        if (tipoAcao === "DEBITO_PENDENTE_COBRANCA") {
                          setActiveFormTab("pagamentos");
                          setAutoAbrirCobranca(true);
                        }
                      },
                    });
                  } catch (err) {
                    console.error(err);
                    showToast({ type: "error", title: "Erro", description: "Falha ao consultar pendência no servidor." });
                  }
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-600/80 hover:bg-red-500 text-white transition-colors flex-shrink-0"
              >
                Resolver agora
              </button>
            )}
          </div>
      )}

      {freteDesatualizadoNaTela ? (
        <div
          role="alert"
          className="mb-4 flex flex-wrap items-start justify-between gap-3 rounded-2xl border-2 border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200"
        >
          <div className="min-w-0">
            <p className="font-bold">Frete desatualizado</p>
            <p className="mt-1">
              O frete escolhido ({freteDesatualizadoNaTela.card.servico || freteDesatualizadoNaTela.card.transportadora}, {formatCurrency(freteDesatualizadoNaTela.card.valor)}) foi cotado para{" "}
              {freteDesatualizadoNaTela.cepDiverge
                ? `o CEP ${formatarCep(freteDesatualizadoNaTela.card.cepCotado)} e a entrega é no CEP ${formatarCep(freteDesatualizadoNaTela.cepAtual)}. Clique em "Atualizar fretes".`
                : `${formatWeightFromGrams(freteDesatualizadoNaTela.pesoCotado)} e o pedido tem ${formatWeightFromGrams(freteDesatualizadoNaTela.pesoAtual)}.`}{" "}
              Escolha um frete novo na aba Fretes e salve. Até lá não sai cobrança, nem pelo link do cliente, e o pedido não pode ser liberado para produção.
            </p>
          </div>
          {activeFormTab !== "fretes" ? (
            <button
              type="button"
              onClick={() => setActiveFormTab("fretes")}
              className="flex-shrink-0 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-red-500"
            >
              Ir para Fretes
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Tarefas da equipe ligadas a este pedido (spec 2026-09-30-tarefas-equipe-design.md). */}
      {proposta?.id_int && form.id_int !== "NOVO" ? (
        <TarefasDoPedido idInt={proposta.id_int} idCliente={proposta.cliente?.idCliente ?? null} />
      ) : null}

      <div className="sticky top-4 z-[45] mb-6 flex w-full justify-start gap-3 overflow-x-auto rounded-3xl border border-slate-200 bg-white/95 px-4 py-3 shadow-lg backdrop-blur hide-scrollbar">
          {[
            { id: "geral", label: "Geral" },
            { id: "produtos", label: "Orçamento" },
            { id: "fretes", label: "Fretes" },
            { id: "pedido", label: "Pedido" },
            { id: "artes", label: "Artes" },
            // So o rotulo mudou (09/10/2026 e 11/11/2026, com a observacao para a
            // nota fiscal): o id e o ?tab=producao continuam os mesmos.
            { id: "producao", label: "Produção / Expedição / Notas" },
            { id: "pagamentos", label: "Pagamentos" },
            { id: "historico", label: "Histórico" }
          ].filter(tab => {
            // Avulsa nao tem pedido nem arte.
            if (form.isAvulso) return tab.id !== "pedido" && tab.id !== "artes";
            // Proposta 100% de prateleira nao passa por arte: a aba some para
            // nao sugerir uma etapa que nao existe. A dispensa de verdade esta
            // na engine de status e em check_and_promote_proposta (banco) —
            // esconder a aba e so apresentacao.
            if (tab.id === "artes" && propostaDispensaArte(form.itens)) return false;
            return true;
          }).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                // Lista rápida com lote não gravado: sair da aba descarta.
                if (activeFormTab === "pedido" && tab.id !== "pedido" && lotesNaoGravadosRef.current) {
                  if (!window.confirm(MENSAGEM_LOTES_NAO_GRAVADOS)) return;
                  lotesNaoGravadosRef.current = false;
                }
                if (tab.id === "artes") {
                  const errosPorModelo: Record<string, Set<string>> = {};
                  for (const m of form.pedidosModelos) {
                    // Ignora modelos órfãos (item apagado) e os de item removido (inativo)
                    const itemDoModelo = itensAtivos.find(
                      (item) =>
                        (m.id_produto_proposta_origem && item.id_produto_proposta_origem === m.id_produto_proposta_origem) ||
                        (m.item_temp_id && m.item_temp_id === item.id)
                    );
                    if (!itemDoModelo) continue;

                    // Campo que o produto não imprime não é cobrado — o card
                    // nem o mostra (mesma regra de lib/checklist-lote).
                    // A cor só é cobrada de produto que tem cor para escolher
                    // (formato com cores). Enquanto o cadastro de cores não
                    // chegou, vale a cobrança de sempre.
                    const faltam = pendenciasDoLoteParaArtes(
                      m,
                      checklistVisivel(checklistPorProduto.get(Number(itemDoModelo.id_produto))),
                      coresDeProducao
                        ? produtoTemCoresParaEscolher(
                            itemDoModelo.produto?.id_formato,
                            coresDeProducao.formatos,
                            coresDeProducao.cores
                          )
                        : true
                    );

                    if (faltam.length > 0) {
                      const nome = m.nome_modelo || "Sem nome";
                      if (!errosPorModelo[nome]) {
                        errosPorModelo[nome] = new Set();
                      }
                      faltam.forEach((f) => errosPorModelo[nome].add(f));
                    }
                  }

                  const errorList = Object.entries(errosPorModelo).map(([nome, faltamSet]) => ({
                    nome,
                    faltam: Array.from(faltamSet),
                  }));

                  if (errorList.length > 0) {
                    setShowArtesBlockModal(errorList);
                    return;
                  }
                }
                if (tab.id === "pagamentos") {
                  if (diferencaModal?.isOpen || pendenciaRevisaoAberta) {
                    showToast({ type: "warning", title: "Atenção", description: "Resolva a diferença financeira pendente antes de acessar Pagamentos." });
                    return;
                  }
                  if (isDirty) {
                    setPendingNavigation("?tab=pagamentos");
                    setUnsavedModalMode("pagamentos");
                    setIsUnsavedModalOpen(true);
                    return;
                  }
                }

                setActiveFormTab(tab.id as EditTabType);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className={`flex-none rounded-xl px-4 py-2 text-sm font-semibold transition whitespace-nowrap ${
                activeFormTab === tab.id
                  ? "bg-slate-100 text-slate-900"
                  : "text-slate-500 hover:bg-slate-50 hover:text-slate-700"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

      <section className={shouldShowRest ? "grid gap-6 xl:grid-cols-[1fr_380px]" : "max-w-3xl mx-auto"}>
        <div className="space-y-6">
          {activeFormTab === "pedido" && shouldShowRest && (
            <PedidoModelosTab
              idInt={Number(form.id_int)}
              idCliente={Number(form.clienteId) || undefined}
              // Item removido (inativo) não é produzido: fica fora da aba.
              itens={itensAtivos}
              modelos={form.pedidosModelos}
              autoSaveHabilitado={!hasActiveCobranca && !isFormBloqueadoPorCobranca}
              onModelosChange={aplicarPatchModelos}
              // Proposta com cobrança: lotes excluídos na lista rápida vão no Salvar
              // (editar-paga → saveProposta com force). Cobrada sem permissão de
              // editar: a lista abre só para ver.
              // SOMA, nunca substitui: cada grade manda só as exclusões dela, e
              // a de um produto apagava a fila do outro — o lote excluído voltava
              // depois de salvar.
              onModelosExcluidos={(ids) => {
                if (ids.length === 0) return;
                setForm((prev) => {
                  const atuais = prev.deletedModeloIds ?? [];
                  const novos = ids.filter((id) => !atuais.includes(id));
                  return novos.length > 0 ? { ...prev, deletedModeloIds: [...atuais, ...novos] } : prev;
                });
              }}
              lotesSomenteLeitura={isFormBloqueadoPorCobranca}
              onLotesNaoGravados={registrarLotesNaoGravados}
              onAcoes={registrarAcoesDaAbaPedido}
              onLotesGravados={(idProdutoPropostaOrigem, novaQtd, freteMensagem) => {
                // A lista rápida já gravou item e lotes no banco. Aqui só
                // espelhamos no formulário: o total da proposta é calculado na
                // tela, então ele se move na hora, e o cabeçalho da proposta
                // sincroniza no "Salvar alterações", como qualquer edição.
                // Sobre o estado corrente, não sobre o `form.itens` do render:
                // duas grades acertando a quantidade em seguida (o Salvar grava
                // um produto atrás do outro) desfaziam a da anterior.
                setForm((prev) => ({
                  ...prev,
                  itens: prev.itens.map((it) =>
                    Number(it.id_produto_proposta_origem) === Number(idProdutoPropostaOrigem)
                      ? recalculateItem({ ...it, quantidade: novaQtd }, bonusPercent, cliente, canEditarValoresItem)
                      : it
                  )
                }));
                setErrorFields((current) => current.filter((campo) => campo !== "itens"));
                if (freteMensagem) {
                  // Aviso, não bloqueio: o vendedor decide quando recotar. O
                  // impedimento de verdade é na geração da cobrança.
                  showToast({
                    type: "warning",
                    title: "O frete precisa ser atualizado",
                    description: freteMensagem
                  });
                }
              }}
            />
          )}
          {activeFormTab === "artes" && shouldShowRest && (
            <ArtesTab form={form} onBriefingChange={handleBriefingChange} comprador={conversaDaArte} />
          )}
          {/* Producao: a aba NAO some por prateleira nem por avulsa. Produto de
              estoque tambem e separado, conferido e embalado — a bancada
              continua precisando da instrucao, mesmo sem arte. */}
          {activeFormTab === "producao" && shouldShowRest && (
            <FormSection
              title="Orientação técnica de produção"
              description="O que a bancada precisa saber para fabricar este pedido."
            >
              <textarea
                value={form.obsTecnica}
                onChange={(event) => updateField("obsTecnica", event.target.value)}
                className={`${inputClass} min-h-56 resize-y`}
                placeholder="Ex: pulseira de pino sem o pino; entregar em bobina de 100; conferir a cor contra a amostra aprovada..."
              />
              <p className="mt-3 text-xs leading-5 text-slate-500">
                Um campo por pedido. O mesmo texto aparece no Bloco 2 do boletim, onde o
                gerente pode revisá-lo, e sai por inteiro nos dois PDFs da OS. Não se
                confunde com as <strong>Observações e Condições</strong> da aba Geral, que
                são comerciais e não chegam à produção.
              </p>
            </FormSection>
          )}
          {/* Instrucoes de entrega (`propostas.obs_entrega`, 09/10/2026): campo
              SEPARADO da orientacao tecnica, com a mesma gravacao. Quem le e a
              Expedicao (cards e Despachar), alem do boletim e da OS. */}
          {activeFormTab === "producao" && shouldShowRest && (
            <FormSection
              title="Instruções de entrega"
              description="O que a Expedição precisa saber para entregar este pedido."
            >
              <textarea
                value={form.obsEntrega}
                onChange={(event) => updateField("obsEntrega", event.target.value)}
                className={`${inputClass} min-h-32 resize-y`}
                placeholder="Ex: entregar na quinta pela manhã; ligar antes de sair; deixar na portaria com o porteiro..."
              />
              <p className="mt-3 text-xs leading-5 text-slate-500">
                Um campo por pedido, só para a entrega. Sai no boletim e nos dois PDFs da
                OS, no bloco <strong>Instruções de entrega</strong>, e aparece para o
                expedidor nos cards da Expedição e na janela Despachar. O que é de
                fabricação continua na <strong>Orientação técnica de produção</strong>, acima.
              </p>
            </FormSection>
          )}
          {/* Observacao para a nota fiscal (`propostas.obs_nota_fiscal`, 11/11/2026):
              o MESMO campo do bloco 4 da aba Geral, repetido aqui. */}
          {activeFormTab === "producao" && shouldShowRest && (
            <FormSection
              title="Notas fiscais"
              description="O que precisa sair impresso na NF-e e na NFS-e deste pedido."
            >
              <CampoObservacaoNotaFiscal
                valor={form.obsNotaFiscal}
                idInt={form.id_int}
                aoMudar={(valor) => updateField("obsNotaFiscal", valor)}
                inputClassName={inputClass}
                onde="producao"
              />
            </FormSection>
          )}
          {activeFormTab === "boletim" && shouldShowRest && (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center">
              <p className="text-sm font-semibold text-slate-600">Boletim</p>
              <p className="mt-1 text-sm text-slate-500">Aguarde orientações.</p>
            </div>
          )}
          {activeFormTab === "historico" && shouldShowRest && (
            form.id_int === "NOVO" ? (
              <div className="rounded-3xl border border-dashed border-amber-300 bg-amber-50 p-10 text-center">
                <p className="text-sm font-semibold text-amber-700">Salve a proposta para visualizar o histórico.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* A timeline vem primeiro: é o histórico que o usuário procura
                    todo dia. Antes ela só existia no drawer da lista, o que
                    obrigava a sair da proposta para ler o que aconteceu nela. */}
                <PropostaChatPanel
                  key={form.id_int}
                  idInt={Number(form.id_int)}
                  clienteNome={form.clienteNaoCadastrado ? (form.nomeClienteLivre || null) : (cliente?.nome ?? null)}
                  idCliente={form.clienteId ?? null}
                  tituloContexto="Timeline da proposta"
                  className="h-[560px] rounded-3xl border border-[#d7e5e8] dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden"
                />

                {loadingHistorico ? (
              <div className="flex flex-col items-center justify-center p-10 gap-3 rounded-3xl border bg-slate-50 border-slate-200">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-400 border-t-transparent" />
                <span className="text-sm font-semibold text-slate-400">Carregando movimentos financeiros...</span>
              </div>
            ) : historicoMovimentos.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50 px-6 py-5 text-center">
                <p className="text-xs font-semibold text-slate-500">Nenhum movimento financeiro registrado</p>
                <p className="mt-0.5 text-[11px] text-slate-400">Esta proposta não possui créditos gerados ou consumidos até o momento.</p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h3 className="text-sm font-bold text-slate-900 mb-4">Auditoria e Movimentos de Crédito</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b text-xs font-bold uppercase tracking-wider text-slate-500 border-slate-100 bg-slate-50/50">
                          <th className="px-4 py-3">Data</th>
                          <th className="px-4 py-3">Tipo do Fluxo</th>
                          <th className="px-4 py-3">Valor</th>
                          <th className="px-4 py-3">Origem</th>
                          <th className="px-4 py-3">Observação / Justificativa</th>
                          <th className="px-4 py-3">Status / Auditoria</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {historicoMovimentos.map((mov) => {
                          // tipo_evento (Fase 1 — Conta Corrente) é a fonte estruturada real.
                          // Registros legados (anteriores à Fase 1) não o possuem — nesse caso,
                          // cai no rótulo genérico por `tipo` (CREDITO/DEBITO), a única
                          // informação disponível para eles.
                          const evento = mov.tipo_evento ?? null;
                          const isCancelado = mov.cancelado === true;

                          let badgeColor = "bg-slate-100 text-slate-800";
                          let badgeText: string = mov.tipo === "CREDITO" ? "Crédito" : "Débito";
                          let descRelacao = "Movimento financeiro geral (registro anterior à Conta Corrente v1).";

                          if (evento === "ABERTURA") {
                            badgeColor = "bg-teal-50 text-teal-700 border border-teal-200";
                            badgeText = "Pendência Aberta";
                            descRelacao = "Diferença financeira gerada por esta proposta após pagamento.";
                          } else if (evento === "USO_PEDIDO") {
                            badgeColor = "bg-sky-50 text-sky-700 border border-sky-200";
                            badgeText = mov.tipo === "CREDITO" ? "Débito Recebido" : "Crédito Utilizado";
                            descRelacao = mov.tipo === "CREDITO"
                              ? "Débito de outra proposta recebido/confirmado nesta cobrança."
                              : "Crédito do cliente consumido (uso imediato ou reserva confirmada).";
                          } else if (evento === "DEVOLUCAO") {
                            badgeColor = "bg-amber-50 text-amber-700 border border-amber-200";
                            badgeText = "Devolução";
                            descRelacao = "Devolução ao cliente (ou abatimento equivalente) do valor pago a maior.";
                          } else if (evento === "BONIFICACAO") {
                            badgeColor = "bg-purple-50 text-purple-700 border border-purple-200";
                            badgeText = "Bonificação";
                            descRelacao = "Diferença financeira abonada comercialmente.";
                          } else if (evento === "BAIXA") {
                            badgeColor = "bg-purple-50 text-purple-700 border border-purple-200";
                            badgeText = "Baixa de Débito";
                            descRelacao = "Débito quitado por outra via, sem gerar nova cobrança.";
                          } else if (evento === "CANCELAMENTO") {
                            badgeColor = "bg-slate-100 text-slate-600 border border-slate-200";
                            badgeText = "Pendência Cancelada";
                            descRelacao = "Pendência anulada (diferença zerada ou inversão de direção).";
                          } else if (evento === "ESTORNO") {
                            badgeColor = "bg-red-50 text-red-700 border border-red-200";
                            badgeText = "Estorno";
                            descRelacao = "Lançamento compensatório revertendo um evento anterior.";
                          } else if (mov.tipo === "CREDITO") {
                            badgeColor = "bg-teal-50 text-teal-700 border border-teal-200";
                            badgeText = "Crédito Gerado";
                            descRelacao = "Diferença comercial a favor do cliente gerada por esta proposta.";
                          } else {
                            badgeColor = "bg-sky-50 text-sky-700 border border-sky-200";
                            badgeText = "Crédito Utilizado";
                          }

                          return (
                            <tr
                              key={mov.id}
                              className={`hover:bg-slate-50/50 transition duration-150 ${isCancelado ? "opacity-50 line-through text-slate-400 bg-red-50/10" : "text-slate-700"}`}
                            >
                              {/* Data */}
                              <td className="px-4 py-3 text-xs font-semibold whitespace-nowrap">
                                {new Date(mov.created_at).toLocaleString()}
                              </td>

                              {/* Tipo do Fluxo */}
                              <td className="px-4 py-3 whitespace-nowrap">
                                <span className={`inline-flex rounded-lg px-2 py-1 text-xs font-bold ${badgeColor}`}>
                                  {badgeText}
                                </span>
                                <p className="text-[10px] text-slate-400 mt-1 max-w-[200px] leading-tight">
                                  {descRelacao}
                                </p>
                              </td>

                              {/* Valor */}
                              <td className="px-4 py-3 font-bold whitespace-nowrap">
                                <span className={mov.tipo === "CREDITO" ? "text-teal-600" : "text-sky-600"}>
                                  {mov.tipo === "CREDITO" ? "+" : "-"} {formatCurrency(mov.valor)}
                                </span>
                              </td>

                              {/* Origem */}
                              <td className="px-4 py-3 text-xs font-semibold uppercase whitespace-nowrap">
                                <span className="bg-slate-100 px-1.5 py-0.5 rounded text-slate-500">
                                  {mov.origem}
                                </span>
                              </td>

                              {/* Observação */}
                              <td className="px-4 py-3 text-xs max-w-[300px] break-words">
                                {mov.observacao}
                              </td>

                              {/* Status / Auditoria */}
                              <td className="px-4 py-3 whitespace-nowrap">
                                {isCancelado ? (
                                  <div>
                                    <span className="inline-flex rounded-lg bg-red-50 text-red-700 border border-red-200 px-2 py-0.5 text-[10px] font-bold">
                                      CANCELADO
                                    </span>
                                    <p className="text-[9px] text-red-400 mt-1">
                                      Por: {mov.cancelado_por || "Sistema"}
                                    </p>
                                    {mov.cancelado_em && (
                                      <p className="text-[9px] text-red-400">
                                        Em: {new Date(mov.cancelado_em).toLocaleDateString()}
                                      </p>
                                    )}
                                  </div>
                                ) : (
                                  <span className="inline-flex rounded-lg bg-green-50 text-green-700 border border-green-200 px-2 py-0.5 text-[10px] font-bold">
                                    ATIVO
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
                )}
              </div>
            )
          )}

          {activeFormTab === "geral" && (
            <div className="space-y-6">
              <FormSection title="1. Cliente" description={form.clienteNaoCadastrado ? "Informe o nome livre do cliente e o CEP para entrega / cálculo de frete." : "Busque por ID, nome, apelido, documento, telefone, WhatsApp ou e-mail do cliente."}>
            {/* Toggle Cliente Cadastrado vs. Sem Cadastro */}
            {mode === "new" ? (
              <div className="mb-4 flex gap-6 border-b border-slate-100 pb-3">
                <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-800 text-sm">
                  <input
                    type="radio"
                    name="client_type"
                    checked={!form.clienteNaoCadastrado}
                    onChange={() => {
                      updateField("clienteNaoCadastrado", false);
                      updateField("clienteId", "");
                      setCliente(null);
                      setClientSearch("");
                    }}
                    className="accent-[#0f9f9a] h-4 w-4"
                  />
                  Cliente cadastrado
                </label>
                <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-800 text-sm">
                  <input
                    type="radio"
                    name="client_type"
                    checked={!!form.clienteNaoCadastrado}
                    onChange={() => {
                      // Já define o vendedor aqui: em orçamento rápido é sempre
                      // quem está abrindo. setForm direto em vez de updateField
                      // por dois motivos — o guard de updateField recusa
                      // "vendedor" para quem não tem permissão enquanto
                      // clienteNaoCadastrado ainda vale false, e assim os três
                      // campos mudam num render só.
                      setForm((current) => ({
                        ...current,
                        clienteNaoCadastrado: true,
                        clienteId: "",
                        vendedor: vendedorDoUsuarioLogado
                      }));
                      setErrorFields((current) =>
                        current.filter((item) => item !== "clienteId" && item !== "vendedor")
                      );
                      setCliente(null);
                      setClientSearch("");
                    }}
                    className="accent-[#0f9f9a] h-4 w-4"
                  />
                  Cliente não cadastrado / orçamento rápido
                </label>
              </div>
            ) : (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Tipo de orçamento: {isVinculandoCliente ? "Vinculando cliente cadastrado…" : form.clienteNaoCadastrado ? "Cliente não cadastrado / Orçamento rápido" : "Cliente cadastrado"}
                </span>
                {mode === "edit" && form.clienteNaoCadastrado && !isVinculandoCliente && !isFormBloqueadoPorCobranca && (
                  <button
                    type="button"
                    onClick={iniciarVinculacaoCliente}
                    title="Substitui o cliente manual pelo cadastro oficial. Preços e frete serão recalculados; a troca fica registrada no Histórico ao salvar."
                    className="rounded-xl border border-[#0f9f9a] bg-white px-3 py-1.5 text-xs font-semibold text-[#0b6e6a] transition hover:bg-teal-50"
                  >
                    Vincular cliente cadastrado
                  </button>
                )}
                {isVinculandoCliente && (
                  <button
                    type="button"
                    onClick={cancelarVinculacaoCliente}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
                  >
                    Cancelar vinculação
                  </button>
                )}
              </div>
            )}

            {form.clienteNaoCadastrado ? (
              <div className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <Field label="Nome livre do cliente / empresa">
                    <input
                      value={form.nomeClienteLivre || ""}
                      onChange={(e) => updateField("nomeClienteLivre", e.target.value)}
                      className={`${inputClass} ${errorFields.includes("nomeClienteLivre") ? "border-red-300" : ""}`}
                      placeholder="Digite o nome completo do cliente ou empresa..."
                    />
                  </Field>
                  <Field label="CEP de entrega">
                    <div className="relative">
                      <input
                        value={form.cepLivre || ""}
                        onChange={(e) => updateField("cepLivre", e.target.value)}
                        className={`${inputClass} ${errorFields.includes("cepLivre") ? "border-red-300" : ""}`}
                        placeholder="Ex: 01001-000"
                      />
                      {cepLivreLoading && (
                        <div className="absolute right-3 top-3.5 h-4 w-4 animate-spin rounded-full border-2 border-[#0f9f9a] border-t-transparent"></div>
                      )}
                    </div>
                  </Field>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <Field label="Cidade">
                    <input
                      value={form.cidadeLivre || ""}
                      onChange={(e) => updateField("cidadeLivre", e.target.value)}
                      className={inputClass}
                      placeholder="Cidade (preenchida automaticamente via CEP)"
                    />
                  </Field>
                  <Field label="Estado (UF)">
                    <input
                      value={form.ufLivre || ""}
                      onChange={(e) => updateField("ufLivre", e.target.value)}
                      className={inputClass}
                      placeholder="UF (preenchida automaticamente via CEP)"
                    />
                  </Field>
                </div>
              </div>
            ) : (
              <div className="relative">
                <label className={`flex items-center gap-3 rounded-2xl border bg-slate-50 px-4 py-3 ${errorFields.includes("clienteId") ? "border-red-300" : "border-slate-200"}`}>
                  <Search className="h-4 w-4 text-[#0f9f9a]" />
                  <input
                    ref={searchInputRef}
                    value={clientSearch}
                    onChange={(event) => { setClientSearch(event.target.value); setShowClientResults(true); }}
                    onFocus={() => setShowClientResults(true)}
                    className="w-full bg-transparent text-sm text-slate-900 outline-none"
                    placeholder="Buscar por ID, nome, apelido, documento, telefone, WhatsApp ou e-mail do cliente..."
                  />
                  {isSearchingClients && (
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-[#0f9f9a] border-t-transparent"></div>
                  )}
                  {cliente && (
                    <button
                      type="button"
                      onClick={() => handleClearCliente("")}
                      className="rounded-xl p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-600 transition"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </label>
                {showClientResults && (clientResults.length > 0 || isSearchingClients || searchError || (clientSearch.trim().length >= 2 && !/^\d+\s*-\s*/.test(clientSearch.trim()))) && (
                  <div className="absolute left-0 right-0 top-full z-40 mt-2 rounded-3xl border border-[#d7e5e8] bg-white p-2 shadow-xl max-h-72 overflow-y-auto">
                    {isSearchingClients && clientResults.length === 0 && (
                      <div className="px-4 py-3 text-sm text-slate-500 flex items-center gap-2">
                        <div className="h-4 w-4 animate-spin rounded-full border-2 border-[#0f9f9a] border-t-transparent"></div>
                        Buscando clientes...
                      </div>
                    )}
                    {searchError && (
                      <div className="px-4 py-3 text-sm text-red-600 font-medium">
                        {searchError}
                      </div>
                    )}
                    {!isSearchingClients && !searchError && clientResults.length === 0 && (
                      <div className="px-4 py-3 text-sm text-slate-500">
                        Nenhum cliente encontrado.
                      </div>
                    )}
                    {clientResults.map((result) => (
                      <button
                        key={result.id}
                        type="button"
                        onClick={() => void selectCliente(result)}
                        className="w-full rounded-2xl px-3 py-3 text-left hover:bg-slate-50 transition"
                      >
                        <p className="font-semibold text-slate-950">#{result.idCliente} - {result.nome}</p>
                        <p className="text-sm text-slate-500">
                          {result.documento ? `${result.documento} | ` : ""}
                          {result.fantasia ? `Apelido: ${result.fantasia} | ` : ""}
                          {result.cidadeUf} | Vendedor {getClienteVendedorPadrao(result)}
                        </p>
                        {/* Por que o cliente apareceu, quando não foi por ID, nome ou documento. */}
                        {acertosDaBuscaCliente[result.idCliente] ? (
                          <p className="text-xs font-semibold text-[#0f9f9a]">Encontrado por {acertosDaBuscaCliente[result.idCliente]}</p>
                        ) : null}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            {!form.clienteNaoCadastrado && cliente ? (
              <div className="mt-4 grid gap-3 md:grid-cols-3">
                <InfoBox label="Cliente" value={`${cliente.nome} (#${cliente.idCliente})`} />
                <InfoBox label="Limite Faturado / Risco" value={`${formatCurrency(cliente.creditoDisponivel)} - risco ${cliente.riscoCredito}`} />
                <InfoBox label="Tabela especial" value={bonusPercent > 0 ? `+${bonusPercent}% applied nos produtos` : "Sem acréscimo especial"} />
              </div>
            ) : null}
          </FormSection>
            </div>
          )}

          {shouldShowRest && (
            <>
              {activeFormTab === "geral" && (
                <div className="space-y-6">
                  {/* Pedido do site (02/12/2026): só aparece em proposta criada pelo cliente no site. */}
                  <PedidoDoSiteQuadro idInt={form.id_int === "NOVO" ? null : Number(form.id_int) || null} />
                  <FormSection title="2. Dados da proposta" description="Vendedor responsável e status é definido pelo sistema.">
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                  <Field label="id_int">
                    <input value={form.id_int === "NOVO" ? "" : form.id_int} placeholder="Gerado automaticamente" readOnly className={`${inputClass} cursor-not-allowed bg-slate-100 text-slate-500`} />
                  </Field>
                  <Field label="Empresa">
                    <select value={form.empresa} onChange={(event) => updateField("empresa", event.target.value)} className={inputClass}>
                      {mockCompanies.filter((company) => !company.isConsolidated).map((company) => <option key={company.id} value={company.name}>{company.shortName}</option>)}
                    </select>
                  </Field>
                  <Field label="Vendedor">
                    {form.clienteNaoCadastrado ? (
                      // Orçamento rápido não pergunta o vendedor: é quem abriu.
                      // Em edição mostra o vendedor gravado, para não reescrever
                      // a autoria de uma proposta feita por outra pessoa.
                      <input
                        value={form.vendedor || vendedorDoUsuarioLogado}
                        readOnly
                        className={`${inputClass} cursor-not-allowed bg-slate-100 text-slate-500`}
                      />
                    ) : canAlterarVendedor ? (
                      <select value={form.vendedor} onChange={(event) => updateField("vendedor", event.target.value)} className={inputClass}>
                        <option value="">Selecione o vendedor</option>
                        {vendedorOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                      </select>
                    ) : (
                      <input value={vendedorExibido} readOnly className={`${inputClass} cursor-not-allowed bg-slate-100 text-slate-500`} />
                    )}
                    <p className={`text-xs ${!form.clienteNaoCadastrado && canAlterarVendedor ? "text-amber-700" : "text-slate-500"}`}>
                      {form.clienteNaoCadastrado
                        ? "Orçamento rápido: você é o vendedor responsável."
                        : canAlterarVendedor
                          ? "Selecione o vendedor responsável."
                          : "Vendedor definido pelo cadastro do cliente (Somente leitura)."}
                    </p>
                    {!form.clienteNaoCadastrado && !loadingVendedores && dbVendedores.length === 0 && (
                      <p className="text-xs text-rose-600 mt-1 font-semibold">
                        ⚠️ Aviso: Nenhum vendedor disponível.
                      </p>
                    )}
                  </Field>
                  <Field label="Status">
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                      {/* Mesmo par de valores do cabecalho, para os dois nunca
                          divergirem. O bloco continua exatamente aqui. */}
                      <StatusBadge status={statusExibido} tone={statusTone} />
                    </div>
                  </Field>
                </div>
              </FormSection>

              {!form.clienteNaoCadastrado && (
                  <FormSection title="3. Contatos do pedido" description="Conversas do cliente no WhatsApp da Ideal (ChatGuru). A principal é o Comprador da aba Artes.">
                    {/* Contatos do pedido (14/11/2026, decisão da diretoria): uma ou mais conversas
                        do ChatGuru, uma principal. Substitui a lista da tabela contatos. */}
                    <div data-conversa-whatsapp className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 dark:border-emerald-900 dark:bg-emerald-950/20">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-bold text-slate-800 dark:text-slate-100">Conversas do WhatsApp</p>
                        <span className="rounded-full border border-emerald-300 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
                          WhatsApp · ChatGuru
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        Marque uma ou mais conversas do cliente. A principal recebe a arte e os avisos do pedido; a Expedição vê todas as marcadas.
                      </p>
                      <div className="mt-3">
                        <ContatosDoPedido
                          conversa={conversaDaArte}
                          idCliente={form.clienteId || null}
                          somenteLeitura={ehComplemento}
                          onAviso={(type, title, description) => showToast({ type, title, description })}
                        />
                      </div>
                    </div>
                    {/* Pedido antigo sem conversa escolhida: o contato da tabela contatos fica à vista, só leitura. */}
                    {conversaDaArte.contatos.length === 0 && selectedContact ? (
                      <p className="mt-3 text-xs text-slate-500 dark:text-slate-400" data-contato-antigo>
                        Contato anterior (cadastro): <span className="font-semibold">{selectedContact.nome}</span>
                        {selectedContact.whatsapp ? ` · ${selectedContact.whatsapp}` : ""}
                      </p>
                    ) : null}
                  </FormSection>
                )}

                  {!form.clienteNaoCadastrado && (
                    <FormSection title="4. Dados para nota fiscal" description="Selecione o sócio ou vínculo comercial responsável pelo faturamento.">
                    {!cliente ? (
                      <p className="text-sm text-slate-500 bg-slate-50 rounded-2xl p-4">Selecione um cliente para visualizar as opções.</p>
                    ) : (
                      <>
                        <SelectorPainel
                          items={[
                            {
                              id: cliente.id.toString(),
                              nome: cliente.nome,
                              tipoRelacao: "Cadastro principal",
                              documento: cliente.documento
                            },
                            ...(cliente.vinculosComerciais || [])
                          ]}
                          selectedId={form.compradorId || cliente.id.toString()}
                          onSelect={handleSelectComprador}
                          disabled={ehComplemento}
                          avisoDesabilitado={`Herdado do pedido #${form.idIntPedidoPrincipal}`}
                          rotuloOutros="Outras opções de pagador"
                          painel={(vinculo) => {
                            const ehPrincipal = vinculo.id === cliente.id.toString();
                            // Fantasia só quando difere do nome: em pessoa física o
                            // cadastro costuma repetir o nome nos dois campos.
                            const fantasiaDistinta =
                              !!cliente.fantasia && cliente.fantasia.trim().toLowerCase() !== cliente.nome.trim().toLowerCase();
                            return {
                              kicker: `Pagador selecionado · ${rotuloDaRelacao(vinculo.tipoRelacao)}`,
                              titulo: vinculo.nome,
                              subtitulo: ehPrincipal
                                ? fantasiaDistinta
                                  ? `Fantasia: ${cliente.fantasia}`
                                  : undefined
                                : `Diferente do cadastro original (${cliente.fantasia || cliente.nome})`,
                              campos: camposFiscaisDoPagador(vinculo)
                            };
                          }}
                          // Linhas dos demais vinculos: nome · documento · tipo. A
                          // cidade fiscal NAO entra — so viria com uma consulta por
                          // linha, e esta tela nao faz consulta nova (decisao do dono).
                          linha={(vinculo) => [
                            { principal: vinculo.nome },
                            {
                              principal: vinculo.documento ? formatDocument(vinculo.documento) : "—",
                              secundaria: rotuloDoDocumento(vinculo.documento)
                            },
                            { principal: rotuloDaRelacao(vinculo.tipoRelacao) }
                          ]}
                          acoesDoPainel={(vinculo) => {
                            const ehPrincipal = vinculo.id === cliente.id.toString();
                            const relacionado = ehPrincipal
                              ? null
                              : cliente.vinculosComerciais?.find((v) => v.id === vinculo.id) ?? null;
                            const idCadastro = ehPrincipal ? cliente.id : relacionado?.idClienteRelacionado ?? null;
                            return (
                              <>
                                <button
                                  type="button"
                                  onClick={async (event) => {
                                    event.stopPropagation();
                                    const linhas = [`Razão social: ${vinculo.nome}`].concat(
                                      camposFiscaisDoPagador(vinculo)
                                        .filter((campo) => typeof campo.valor === "string")
                                        .map((campo) => `${campo.rotulo}: ${campo.valor as string}`)
                                    );
                                    const ok = await copiarParaAreaDeTransferencia(linhas.join("\n"));
                                    showToast(
                                      ok
                                        ? { type: "success", title: "Copiado", description: "Dados para nota fiscal copiados para a área de transferência." }
                                        : { type: "error", title: "Erro", description: "Não foi possível copiar os dados." }
                                    );
                                  }}
                                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/35 bg-white/15 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/25"
                                >
                                  <Copy className="h-3.5 w-3.5" />
                                  Copiar dados
                                </button>
                                {idCadastro !== null && (
                                  <button
                                    type="button"
                                    onClick={(event) => {
                                      event.stopPropagation();
                                      window.open(`/cadastros/${idCadastro}/editar`, "_blank");
                                    }}
                                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/35 bg-white/15 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/25"
                                  >
                                    <ExternalLink className="h-3.5 w-3.5" />
                                    Abrir cadastro
                                  </button>
                                )}
                              </>
                            );
                          }}
                          extraClassNameForItem={(vinculo) => {
                            return (form.compradorId || cliente.id.toString()) === vinculo.id ? "!bg-[#4b78b7] !border-[#4b78b7] !text-white" : "";
                          }}
                          searchPlaceholder="Pesquisar por nome, relação comercial ou documento..."
                        />
                        {/*
                          "Adicionar novo sócio" resolve AQUI desde 19/09/2026:
                          buscar por CPF/CNPJ, vincular ou cadastrar, tudo pela
                          rota `/api/orcamentos/socio-pagador`. Antes abria o
                          cadastro do cliente em outra aba e exigia F5.

                          A TRAVA DA PROPOSTA VALE AQUI. O bloco 4 fica fora dos
                          `fieldset` que `isFormBloqueadoPorCobranca` desabilita —
                          uma brecha antiga —, então o painel a aplica por conta
                          própria, e a rota repete a checagem no servidor.
                        */}
                        <SocioPagadorInline
                          /*
                            ORÇAMENTO NOVO TAMBÉM USA O PAINEL (19/09/2026).
                            Definir o pagador é o primeiro passo, e o Salvar
                            exige produtos: exigir proposta aqui deixava o
                            fluxo inútil justo no começo. Sem `id_int`, a rota
                            cria cadastro/endereço/vínculo e NÃO grava
                            `id_faturado` — ele sai do primeiro Salvar, junto
                            do endereço, como já era o caminho do formulário.
                          */
                          idInt={form.id_int === "NOVO" ? 0 : Number(form.id_int) || 0}
                          idClientePrincipal={Number(cliente.idCliente)}
                          desabilitado={isFormBloqueadoPorCobranca || ehComplemento}
                          motivoDesabilitado={
                            ehComplemento
                              ? `Pagador herdado do pedido #${form.idIntPedidoPrincipal}`
                              : "Proposta bloqueada para edição"
                          }
                          inputClassName={inputClass}
                          onSocioPronto={aplicarSocioPagador}
                        />
                      </>
                    )}
                    {/* Observacao para a nota fiscal (11/11/2026): o MESMO campo da
                        aba Producao / Expedicao / Notas. Fica fora da trava do
                        bloco, como as observacoes: o salvamento parcial grava. */}
                    <div className="mt-5 border-t border-slate-100 pt-5 dark:border-slate-800">
                      <CampoObservacaoNotaFiscal
                        valor={form.obsNotaFiscal}
                        idInt={form.id_int}
                        aoMudar={(valor) => updateField("obsNotaFiscal", valor)}
                        inputClassName={inputClass}
                        onde="geral"
                      />
                    </div>
                  </FormSection>
                  )}

                  {renderBoxEnderecoEntrega()}
                </div>
              )}

              {activeFormTab === "produtos" && (
                <fieldset disabled={isFormBloqueadoPorCobranca} className="group space-y-6">
                  <FormSection
                    title="6. Produtos"
            description={form.isAvulso ? "Configure o valor total dos produtos no modo avulso." : "Escolha do catálogo e configure quantidades, descontos e variações."}
          >
            {/* Toggle Proposta Avulsa */}
            <div className="mb-6 flex items-center gap-3 rounded-2xl border border-slate-100 bg-slate-50/50 p-4 dark:bg-slate-800/40 dark:border-slate-700">
              <input
                type="checkbox"
                id="isAvulso"
                checked={form.isAvulso || false}
                onChange={(e) => {
                    const checked = e.target.checked;
                    // Marcar avulsa com produtos configurados apaga o trabalho
                    // todo. Pergunta antes; o checkbox só marca depois do
                    // "sim", porque é `form.isAvulso` que o controla.
                    // Desmarcar segue direto, como sempre.
                    if (checked && temProdutosAtivos) {
                      setConfirmAvulsaOpen(true);
                      return;
                    }
                    aplicarPropostaAvulsa(checked);
                  }}
                className="h-4 w-4 rounded border-slate-300 text-[#0f9f9a] focus:ring-[#0f9f9a]"
              />
              <label htmlFor="isAvulso" className="text-sm font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                Proposta avulsa (orçamento sem produtos cadastrados)
              </label>
            </div>

            {form.isAvulso ? (
              <div className="space-y-4 rounded-2xl bg-slate-50 p-4 border border-slate-200 dark:bg-slate-800/40 dark:border-slate-700">
                <Field label="Valor total dos produtos (R$) *">
                  <input
                    type="text"
                    value={form.valorProdutosManual || ""}
                    onChange={(e) => updateField("valorProdutosManual", e.target.value)}
                    onBlur={(e) => {
                      const val = parseCurrencyBR(e.target.value);
                      if (val !== null) {
                        updateField("valorProdutosManual", formatCurrencyWithoutPrefix(val));
                      }
                    }}
                    className={inputClass}
                  />
                </Field>
              </div>
            ) : (
              <>
                <ProductSearchSelector
                  produtos={produtos}
                  loadingProdutos={loadingProdutos}
                  onAddProduct={addProduct}
                  itensAtuais={form.itens}
                  idCliente={Number(form.clienteId) || null}
                />


                {/* Lista de itens da proposta */}
                <div className="space-y-4">
                  {form.itens.map((item) => {
                    const isCancelled = item.statusItem === "CANCELADO";

                    if (isCancelled) {
                      // Removido fica atrás do "Mostrar removidos (N)": na lista
                      // principal ele parecia mais um produto a produzir.
                      if (!mostrarRemovidos) return null;
                      return (
                        <div key={item.id} className="rounded-3xl border border-red-200/50 bg-red-50/20 p-5 shadow-sm opacity-60 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-baseline gap-x-2 text-lg text-slate-500 line-through">
                              <span>#{item.id_produto}</span>
                              <h4 className="font-extrabold">{item.nome}</h4>
                              <span>- Qtd:</span>
                              <span className="font-extrabold">{item.quantidade.toLocaleString("pt-BR")}</span>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-semibold text-red-500">
                              <span>Removido (Inativo)</span>
                            </div>
                          </div>
                          <div className="flex items-center justify-between gap-6 sm:justify-end">
                            <button
                              type="button"
                              onClick={() => {
                                setForm(prev => ({
                                  ...prev,
                                  itens: prev.itens.map(it => it.id === item.id ? { ...it, statusItem: "PENDENTE" } : it)
                                }));
                                showToast({ type: "success", title: "Produto restaurado", description: "O produto foi reativado." });
                              }}
                              className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-100 transition-all"
                            >
                              Restaurar
                            </button>
                          </div>
                        </div>
                      );
                    }

                    const isOpen = openItemIds[item.id] ?? false;
                    
                    // Autorizado a editar proposta paga também pode inativar (reversível)
                    // itens em propostas LIBERADO (ou o legado APROVADO) e AGUARDANDO.
                    const isRemoveAllowed =
                      !["APROVADO", "LIBERADO", "AGUARDANDO"].includes(form.status) || canEditarPropostaPaga;
                    const isPrecoFixoAplicado = !!(
                      cliente?.usaPrecoFixo &&
                      cliente.precosFixos?.some(p => p.id_produto === item.id_produto)
                    );

                    if (isOpen) {
                      return (
                        <ProductItemEditor
                          key={item.id}
                          item={item}
                          bonusPercent={bonusPercent}
                          hasVariationError={errorFields.includes(`variacoes_${item.id}`)}
                          onUpdate={(updater) => updateItem(item.id, updater)}
                          onVariationChange={(idVariacao, tipoId) => updateItemVariation(item.id, idVariacao, tipoId)}
                          onRemoveVariacaoOrfa={(escolhaId) => removerVariacaoOrfa(item.id, escolhaId)}
                          onRemove={() => handleRemoveProductClick(item.id)}
                          onSave={() => void handleSaveItem(item.id)}
                          onAutoSalvar={() => void handleAutoSalvarItem(item.id)}
                          isSaving={savingItemId === item.id}
                          isCotandoFrete={isCotandoFrete}
                          // Variação é característica do produto, não valor: segue a mesma
                          // condição de edição do formulário (proposta paga/pendência bloqueiam).
                          podeEditarVariacoes={!isFormBloqueadoPorCobranca}
                          canEditarValoresItem={canEditarValoresItem}
                          isRemoveAllowed={isRemoveAllowed}
                          isPrecoFixoAplicado={isPrecoFixoAplicado}
                          autoFocusQuantidade={itemNovoParaFocar === item.id}
                          onQuantidadeFocada={() => setItemNovoParaFocar(null)}
                        />
                      );
                    } else {
                      return (
                        <ProductItemSummary
                          key={item.id}
                          item={item}
                          isRemoveAllowed={isRemoveAllowed}
                          onEdit={() => handleEditItem(item.id)}
                          onDuplicate={
                            isFormBloqueadoPorCobranca ? undefined : () => handleDuplicateItem(item.id)
                          }
                          onRemove={() => handleRemoveProductClick(item.id)}
                        />
                      );
                    }
                  })}
                  {qtdItensRemovidos > 0 ? (
                    <button
                      type="button"
                      onClick={() => setMostrarRemovidos((atual) => !atual)}
                      className="text-xs font-semibold text-slate-500 underline-offset-2 hover:text-slate-700 hover:underline"
                    >
                      {mostrarRemovidos ? "Ocultar removidos" : `Mostrar removidos (${qtdItensRemovidos})`}
                    </button>
                  ) : null}
                  {!form.itens.length ? (
                    <div
                      className={`rounded-3xl border border-dashed p-5 text-sm ${
                        errorFields.includes("itens") ? "border-red-300 bg-red-50 text-red-700" : "border-slate-300 bg-slate-50 text-slate-500"
                      }`}
                    >
                      Nenhum produto adicionado.
                    </div>
                  ) : null}
                </div>
              </>
            )}
          </FormSection>
        </fieldset>
      )}

      {activeFormTab === "fretes" && (
        <>
        {/* REENVIO (18/11/2026): so leitura, fora do fieldset. A aba continua com o
            frete do primeiro envio; o quadro mostra o envio e a cobranca de cada reenvio. */}
        <ReenviosDoFreteCard reenvios={reenviosDoPedido} />
        <fieldset disabled={isFormBloqueadoPorCobranca} className="group space-y-6">
          <FormSection 
            title="7. Fretes e Entrega" 
            description={form.isAvulso ? "Configure o frete manual para a proposta avulsa." : "Integração em tempo real com cotações de SEDEX e cadastro de frete manual."}
          >
            {/* Modalidade — quem paga o transporte. Vale para proposta normal e
                avulsa: é decisão comercial, não detalhe da cotação. A escolha
                atravessa o fluxo e chega pré-preenchida no despacho. */}
            <div className="mb-6 rounded-2xl border border-slate-100 bg-slate-50 p-4 space-y-4 dark:border-slate-700 dark:bg-slate-800/40">
              <div>
                <span className="block text-xs font-bold uppercase tracking-wide text-slate-500 mb-2">
                  Modalidade do frete — quem paga
                </span>
                <div className="flex flex-col gap-2 sm:flex-row">
                  {MODALIDADES_ORCAMENTO.map((m) => (
                    <button
                      key={m}
                      type="button"
                      disabled={Boolean(bloqueioTrocaFrete) || ehComplemento}
                      onClick={() => {
                        // RETIRADA EXISTE SÓ POR ESTE BOTÃO (23/09/2026). Não é
                        // mais um card entre os fretes, então sair de RETIRA com a
                        // retirada escolhida embaixo desfaz essa escolha: em CIF o
                        // usuário escolhe um frete de verdade, em FOB vale a
                        // transportadora do drop. Antes a tela perguntava e, se o
                        // usuário seguisse, deixava o pedido CIF com o card
                        // "RETIRADA R$ 0,00 — Frete preservado" escolhido. Só a
                        // escolha na tela muda: `cotacao_frete` é regravada no
                        // Salvar, como em qualquer troca de frete.
                        const freteAtual = form.fretes.find((f) => f.id === form.freteEscolhidoId);
                        if (m !== "RETIRA" && ehFreteDeRetirada(freteAtual)) {
                          setForm((current) => ({
                            ...current,
                            fretes: current.fretes.map((f) => ({ ...f, escolhido: false })),
                            freteEscolhidoId: ""
                          }));
                        }
                        updateField("modalidadeFrete", m);
                        // Trocar de modalidade zera quem leva: em FOB vem do drop,
                        // em CIF do card escolhido ou do drop de CIF, em RETIRA não
                        // há transportadora.
                        // Volta a CIF com card calculado escolhido: a transportadora e a
                        // do card (lib/origem-frete, 21/10/2026), senao o Salvar recusaria.
                        if (m === "CIF" && freteTravadoPeloCard(freteAtual) && freteAtual?.idTransportadoraCotada !== undefined) {
                          updateField("idTransportadoraCliente", freteAtual.idTransportadoraCotada ?? null);
                        } else if (m !== "FOB") updateField("idTransportadoraCliente", null);
                        // Trocar de modalidade troca o RAMO da escolha, entao a
                        // categoria anterior nao vale mais: o motoboy marcado num
                        // FOB nao pode sobreviver a um CIF. Zerar aqui e seguro
                        // porque `categoriaDerivadaDaEscolha` recalcula no
                        // salvamento a partir do que o usuario escolher agora.
                        updateField("transporteCategoria", null);
                      }}
                      className={`flex-1 rounded-2xl border px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                        form.modalidadeFrete === m
                          ? "border-[#0b2f4a] bg-[#0b2f4a] text-white"
                          : "border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      }`}
                    >
                      {LABEL_MODALIDADE[m]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Os quatro botoes de "Transporte — como vai" sairam em
                  24/08/2026. Eles pediam pela SEGUNDA vez um fato que o usuario
                  ja declara no ramo aberto pela modalidade: o card em CIF, o
                  drop (ou o Motoboy) em FOB, e nada em RETIRA — o cliente busca.
                  A categoria agora sai dessa escolha, por
                  `categoriaDerivadaDaEscolha`, no salvamento.

                  Isto NAO e deduzir um eixo do outro: modalidade e transporte
                  seguem ortogonais (SEDEX existe em CIF e em FOB, MOTOBOY em CIF
                  e em RETIRA). O que mudou e que a pergunta e feita UMA vez. */}
              {/* Rotulo antigo de proposta que nunca teve categoria: continua a
                  vista, cru, sem virar categoria falsa. */}
              {!form.transporteCategoria && rotuloTransporteAntigo && (
                <p className="text-xs text-slate-500">
                  Transporte registrado como <span className="font-medium">{rotuloTransporteAntigo}</span> — a
                  categoria será gravada a partir da escolha abaixo ao salvar.
                </p>
              )}

              {form.modalidadeFrete === "FOB" && (
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wide text-slate-500 mb-1">
                    Transportadora definida *
                  </label>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
                    <SelectTransportadora
                      value={form.idTransportadoraCliente}
                      transportadoras={transportadoras}
                      disabled={Boolean(bloqueioTrocaFrete) || fobPorMotoboy || ehComplemento}
                      onChange={(id) => updateField("idTransportadoraCliente", id)}
                    />
                    {/* Motoboy nao tem cadastro em `clientes` (as 24 transportadoras
                        sao empresas de carga), entao ele nunca poderia sair do drop.
                        Fica ao lado como a outra resposta possivel para "quem leva",
                        dispensa a transportadora e zera o vinculo. */}
                    <button
                      type="button"
                      disabled={Boolean(bloqueioTrocaFrete) || ehComplemento}
                      aria-pressed={fobPorMotoboy}
                      onClick={() => alternarMotoboyFob(!fobPorMotoboy)}
                      className={`rounded-2xl border px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 sm:w-40 ${
                        fobPorMotoboy
                          ? "border-[#0b2f4a] bg-[#0b2f4a] text-white"
                          : "border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      }`}
                    >
                      Motoboy
                    </button>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-500">
                    {fobPorMotoboy
                      ? "Motoboy leva: não há transportadora a vincular. O total da proposta sai sem frete."
                      : "Em FOB o cliente contrata e paga o transporte: a cotação vale zero e o total da proposta sai sem frete. A transportadora é obrigatória e vai pré-preenchida para a Expedição."}
                  </p>
                </div>
              )}

              {/*
                CIF: QUEM LEVA E QUANTO SE COBRA (23/09/2026).
                O mesmo dropdown do FOB, mais o valor cobrado. Escolher um card
                abaixo preenche os dois; escolher aqui uma transportadora sem
                card cria o frete manual dela (o que o "+ Frete manual" fazia).
                O valor sobrepõe o do frete escolhido na fase de orçamento;
                depois dela é só leitura — o valor muda pelo valor negociado.
              */}
              {/*
                CIF (20/12/2026, decisão do Everton): card automático escolhido não
                mostra Transportadora, Serviço nem Valor cobrado — o card diz tudo,
                e para mudar escolhe-se outro card. "Valor cobrado" fica só onde o
                valor do card é livre (motoboy interno 997 e cliente com "Pode
                editar valor do frete") e no frete manual antigo, sem lançamento.
                O frete que não vem de card entra pelo botão "Frete manual".
              */}
              {form.modalidadeFrete === "CIF" && !ehComplemento && !form.isAvulso && (
                <div>
                  {mostrarValorCobradoCif && (
                    <div className="mb-3 sm:w-44">
                      <label className="block text-xs font-bold uppercase tracking-wide text-slate-500 mb-1">
                        Valor cobrado (R$)
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        aria-label="Valor cobrado do frete (R$)"
                        disabled={!faseDeOrcamento || !freteEscolhido || Boolean(bloqueioTrocaFrete) || valorTravadoNoCard}
                        data-frete-travado-no-card={valorTravadoNoCard ? "sim" : undefined}
                        value={valorCobradoCifDraft ?? formatCurrencyWithoutPrefix(resumo.frete)}
                        onChange={(e) => setValorCobradoCifDraft(e.target.value)}
                        onBlur={() => {
                          if (valorCobradoCifDraft !== null) aplicarValorCobradoCif(valorCobradoCifDraft);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            (e.target as HTMLInputElement).blur();
                          }
                          if (e.key === "Escape") setValorCobradoCifDraft(null);
                        }}
                        className={`${inputClass} text-right disabled:cursor-not-allowed disabled:opacity-60`}
                      />
                    </div>
                  )}
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <button
                      type="button"
                      data-abrir-frete-manual
                      disabled={Boolean(bloqueioTrocaFrete)}
                      onClick={() => setFreteManualAberto(true)}
                      className="inline-flex items-center justify-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm font-bold text-amber-900 transition hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
                    >
                      <Truck className="h-4 w-4" />
                      Frete manual
                    </button>
                    <p className="text-xs text-slate-500">
                      {freteEscolhido?.freteManual
                        ? "Frete manual escolhido. Para mudar transportadora, valor, prazo ou peso, clique em \"Frete manual\" e lance de novo."
                        : valorTravadoNoCard
                        ? "Frete calculado: transportadora, serviço e valor são os do card escolhido. Para mudar, escolha outro card, use \"Atualizar fretes\" ou lance um frete manual."
                        : freteTravadoNoCard && faseDeOrcamento && clientePodeEditarFrete
                        ? "Cliente com frete editável: o valor cobrado pode ser digitado em qualquer card, inclusive R$ 0,00, e o digitado é o frete do pedido. Ele fica mesmo com \"Atualizar fretes\", troca de card ou de endereço; só o valor de referência se atualiza."
                        : freteTravadoNoCard && faseDeOrcamento
                        ? "Motoboy interno: o valor cobrado pode ser editado aqui por qualquer usuário, e o digitado é o frete do pedido. \"Atualizar fretes\" volta a pôr o valor cotado."
                        : !faseDeOrcamento
                        ? "Depois da liberação o valor cobrado muda pelo valor negociado. Trocar o frete escolhido segue valendo aqui."
                        : !freteEscolhido
                        ? "Escolha um frete abaixo ou, se a transportadora não tem card, lance um frete manual com contato e número da cotação."
                        : ehFreteManual(freteEscolhido)
                        ? "Frete manual antigo (sem lançamento): o valor cobrado continua editável. Para registrar contato e número da cotação, lance um frete manual novo."
                        : "Frete sem card calculado: o valor cobrado continua editável. Clique em \"Atualizar fretes\" para cotar, ou lance um frete manual com contato e número da cotação."}
                    </p>
                  </div>
                </div>
              )}

              {/* A PERGUNTA, e so quando ela e necessaria.
                  Fica DENTRO da caixa da modalidade, logo abaixo de quem leva —
                  e a mesma declaracao comercial, feita no mesmo lugar. Nao e
                  campo novo solto na tela: aparece so quando `categoriaDoServico`
                  devolve null, some assim que a escolha passa a se explicar
                  sozinha, e nao trava salvamento nenhum. */}
              {precisaDeclararCategoria && (
                <div>
                  <span className="block text-xs font-bold uppercase tracking-wide text-slate-500 mb-2">
                    Como vai o transporte?
                  </span>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    {CATEGORIAS_DECLARAVEIS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        aria-pressed={form.categoriaFreteDeclarada === c}
                        onClick={() =>
                          updateField(
                            "categoriaFreteDeclarada",
                            form.categoriaFreteDeclarada === c ? null : c
                          )
                        }
                        className={`flex-1 rounded-2xl border px-4 py-2.5 text-sm font-semibold transition ${
                          form.categoriaFreteDeclarada === c
                            ? "border-[#0b2f4a] bg-[#0b2f4a] text-white"
                            : "border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        }`}
                      >
                        {LABEL_CATEGORIA_FRETE[c]}
                      </button>
                    ))}
                  </div>
                  <p className="mt-1.5 text-xs text-slate-500">
                    Só para a Expedição saber em qual coluna o pedido entra. Correios, Motoboy, Veppo, Azul e São
                    Miguel o sistema já reconhece sozinho — esta transportadora ele não tem como classificar.{" "}
                    {form.categoriaFreteDeclarada
                      ? "Clique de novo para desmarcar."
                      : "Deixar em branco também vale: o pedido entra em Extras."}
                  </p>
                </div>
              )}

              {declaracaoFreteNaoSalva && (
                <p className="rounded-2xl border border-amber-300 bg-amber-50 p-3 text-xs font-bold text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                  Modalidade ainda não gravada: salve o orçamento para ela valer na OS e na Expedição.
                </p>
              )}

              {!faseDeOrcamento && (
                <div
                  className={`space-y-3 rounded-2xl border p-3 ${
                    bloqueioTrocaFrete
                      ? "border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/40"
                      : "border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/40"
                  }`}
                >
                  {/*
                    Não é mais aviso de somente leitura (23/09/2026). Com a
                    barreira da Expedição ativa, diz o motivo e o que fazer; sem
                    ela, diz o que a troca faz com o dinheiro. No complemento os
                    campos são herdados do principal, e não há o que dizer.
                  */}
                  {ehComplemento ? null : (
                    <p
                      className={`text-xs font-medium ${
                        bloqueioTrocaFrete ? "text-amber-900 dark:text-amber-200" : "text-slate-600 dark:text-slate-300"
                      }`}
                    >
                      {bloqueioTrocaFrete ?? AVISO_TROCA_FRETE_APOS_LIBERACAO}
                    </p>
                  )}

                  {/*
                    A porta estreita do admin, no lugar onde ele JÁ chega.
                    Nasceu quando a modalidade e a transportadora eram somente
                    leitura depois de LIBERADO; a trava saiu em 23/09/2026, mas a
                    porta fica: grava na hora, sem o Salvar, e cobre o pedido já
                    despachado — que a troca pelos campos acima recusa pela
                    barreira da Expedição. Continua mexendo SÓ em quem transporta.
                  */}
                  <PermissionGuard permission="expedicao.admin" fallback={null}>
                    {/*
                      Só aparece com algo a corrigir (11/11/2026): a transportadora
                      gravada não é a do frete escolhido (`transportadoraPrecisaCorrecao`).
                      Com tudo certo, fica só o valor negociado, logo abaixo.
                    */}
                    {(transportadoraPrecisaCorrecao({
                      modalidade: form.modalidadeFrete,
                      card: freteEscolhido ?? null,
                      idVinculo: form.idTransportadoraCliente ?? null,
                      motoboyFob: fobPorMotoboy,
                      vinculoAbonado: vinculoAbonadoAtual
                    }) || salvandoTransportadoraAdmin) && (
                    <div className="space-y-2 border-t border-amber-200 pt-3 dark:border-amber-900">
                      <label className="block text-xs font-bold text-amber-900 dark:text-amber-200">
                        Corrigir a transportadora (admin)
                      </label>
                      <select
                          value={transportadoraDoFreteEscolhido ?? ""}
                          disabled={salvandoTransportadoraAdmin}
                          onChange={(e) => {
                            void gravarTransportadoraAdmin(
                              e.target.value ? Number(e.target.value) : null
                            );
                          }}
                          className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-medium outline-none focus:border-amber-500 dark:border-amber-800 dark:bg-slate-900"
                        >
                          <option value="">— Sem transportadora —</option>
                          {transportadoras.map((t) => (
                            <option key={t.id_cliente} value={t.id_cliente}>
                              {nomeTransportadoraCadastro(t)}
                            </option>
                          ))}
                        </select>
                      <p className="text-[11px] text-amber-800 dark:text-amber-300">
                        {salvandoTransportadoraAdmin
                          ? "Gravando…"
                          : "A transportadora gravada não é a do frete escolhido. Grava na hora, sozinha — não passa pelo Salvar do orçamento e não mexe na modalidade nem no valor do frete. A Expedição lê o valor novo no próximo carregamento da tela."}
                      </p>
                    </div>
                    )}
                    <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-700">
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">
                        Valor negociado do frete (admin)
                      </label>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        {/* Valor negociado — o que o cliente paga. Grava ao sair do
                            campo ou no Enter, pela rota própria; a validação vale
                            no servidor. */}
                        <input
                          type="text"
                          inputMode="decimal"
                          aria-label="Valor negociado do frete (R$)"
                          title="Valor negociado do frete, em reais"
                          placeholder="Frete R$"
                          disabled={salvandoValorFreteAdmin || !modalidadeCobraFrete(form.modalidadeFrete) || bloqueioValorNegociadoPorNota !== null}
                          value={valorFreteAdminDraft ?? formatCurrencyWithoutPrefix(Number(proposta?.resumo.frete) || 0)}
                          onChange={(e) => setValorFreteAdminDraft(e.target.value)}
                          onBlur={() => {
                            if (valorFreteAdminDraft !== null) void gravarValorFreteAdmin(valorFreteAdminDraft);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              (e.target as HTMLInputElement).blur();
                            }
                            if (e.key === "Escape") setValorFreteAdminDraft(null);
                          }}
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-right text-xs font-medium outline-none focus:border-slate-500 disabled:cursor-not-allowed disabled:opacity-60 sm:w-32 dark:border-slate-700 dark:bg-slate-900"
                        />
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300">
                        {salvandoValorFreteAdmin
                          ? "Gravando o frete…"
                          : !modalidadeCobraFrete(form.modalidadeFrete)
                            ? `Valor do frete: em ${form.modalidadeFrete} o cliente não paga frete à empresa, então não há valor a negociar.`
                            : bloqueioValorNegociadoPorNota
                              ? `Valor do frete: ${bloqueioValorNegociadoPorNota}`
                            : "Valor do frete: o que o cliente paga. Grava ao sair do campo, junto com o total da proposta. Se a proposta já tem pagamento, a diferença vai para a aba Pagamentos."}
                      </p>

                      {/*
                        A recotacao ("Recotar frete" / "Liberar recotacao") saiu
                        daqui em 14/09/2026: deixou de ser o caminho de correcao
                        de valor. Continua viva no modal de despacho da Expedicao,
                        que tem os botoes proprios e nao usa este bloco.
                      */}
                    </div>
                  </PermissionGuard>
                  {/* Trocar a transportadora ABONANDO a diferença (26/11/2026): a opção
                      que encarece, sem mudar o frete cobrado nem o total. Mesma rota do
                      Despachar; o servidor confere a permissão de novo. */}
                  <PermissionGuard permission={PERMISSAO_TROCAR_ABONANDO} fallback={null}>
                    {proposta?.id_int ? (
                      <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-700">
                        <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">
                          Trocar a transportadora abonando a diferença (admin)
                        </label>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300">
                          Para a opção que sai mais cara que o frete vendido: a transportadora muda, o cliente continua pagando o mesmo frete e o total não muda. A diferença fica registrada como abono, com o motivo.
                        </p>
                        <TrocarAbonandoPanel
                          idInt={Number(proposta.id_int)}
                          statusInterno={form.status}
                          modalidade={form.modalidadeFrete}
                          temNotaAutorizada={bloqueioValorNegociadoPorNota !== null}
                          onTrocado={() =>
                            concluirSalvamentoERecarregar({
                              type: "success",
                              title: "Transportadora trocada abonando a diferença",
                              description: "O frete do cliente e o total do pedido não mudaram."
                            })
                          }
                        />
                      </div>
                    ) : null}
                  </PermissionGuard>
                </div>
              )}
            </div>

            {/* PEDIDO COMPLEMENTAR: o frete daqui e a diferenca do peso somado,
                cotada e aplicada por rota propria. Os cards de cotacao comum nao
                aparecem — a escolha nao e entre eles. */}
            {ehComplemento && form.idIntPedidoPrincipal ? (
              <FreteComplementarCard
                idIntComplemento={Number(form.id_int)}
                idIntPrincipal={Number(form.idIntPedidoPrincipal)}
                modalidadeFrete={form.modalidadeFrete}
                temItensSalvos={(proposta?.itens ?? []).some((item) => item.statusItem !== "CANCELADO")}
                alteracoesNaoSalvas={isDirty}
                onAplicado={(resultado) =>
                  concluirSalvamentoERecarregar({
                    type: "success",
                    title: resultado.idempotente
                      ? "Frete complementar já estava aplicado"
                      : "Frete complementar aplicado",
                    description: `A cobrar neste pedido: ${formatCurrency(resultado.valorACobrar ?? 0)}.`
                  })
                }
              />
            ) : null}

            {form.isAvulso ? (
              <div className="space-y-4 rounded-2xl bg-slate-50 p-4 border border-slate-200 dark:bg-slate-800/40 dark:border-slate-700">
                <div className="grid gap-4 md:grid-cols-2">
                  <Field label="Serviço / Transportadora *">
                    <input
                      type="text"
                      value={form.observacoesFreteManual || ""}
                      onChange={(e) => {
                        const val = e.target.value;
                        updateField("observacoesFreteManual", val);
                        updateField("fretes", form.fretes.map(f => f.id === "frete_manual_unico" ? { ...f, transportadora: val } : f));
                      }}
                      placeholder="Ex: Transportadora Própria / PAC"
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Valor do frete (R$) *">
                    <input
                      type="text"
                      value={form.valorFreteManual || ""}
                      onChange={(e) => {
                        const valStr = e.target.value;
                        updateField("valorFreteManual", valStr);
                        const valNum = parseCurrencyBR(valStr) ?? 0;
                        updateField("fretes", form.fretes.map(f => f.id === "frete_manual_unico" ? { ...f, valor: valNum } : f));
                      }}
                      onBlur={(e) => {
                        const val = parseCurrencyBR(e.target.value);
                        if (val !== null) {
                          updateField("valorFreteManual", formatCurrencyWithoutPrefix(val));
                        }
                      }}
                      placeholder="Ex: 150,00"
                      className={inputClass}
                    />
                  </Field>
                </div>
              </div>
            ) : ehComplemento ? null : form.modalidadeFrete === "CIF" ? (
              /* Cotacao e cards SO em CIF — e nos que contratamos e pagamos, entao
                 o preco e a decisao. Em FOB o valor e zerado por `valorFreteEfetivo`
                 e quem leva sai do drop; em RETIRA o cliente busca e o valor e zerado
                 pela mesma regra. Cotar nos dois casos era o clique a mais que esta
                 mudanca veio tirar.
                 O estado NAO muda por esconder: `chosenFrete` continua vindo da
                 leitura da proposta (fallback `fretes[0]` em orcamentos.service),
                 entao o bloco de `cotacao_frete` no salvamento segue rodando
                 exatamente como antes — nenhum trigger novo e disparado. */
              <>
                {/* Complemento: sem o botao de atualizar, o aviso nao se aplica. */}
                {!ehComplemento &&
                  isFreightOutdated &&
                  hasValidCepForFreight &&
                  (form.isAvulso ? true : hasProductsAndWeight) &&
                  (form.clienteNaoCadastrado || Boolean(form.enderecoId)) && (
                  <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                    <p className="font-semibold">⚠️ Cotação desatualizada</p>
                    <p className="mt-1">O CEP, peso total ou volumes foram alterados. Clique em &apos;Atualizar frete&apos; para obter os valores corretos.</p>
                  </div>
                )}

                <div className="mb-6 rounded-2xl border border-slate-100 bg-slate-50 p-4 space-y-4">
                  <div className="flex flex-wrap items-center gap-4">
                    <div className="flex-1 flex gap-2">
                      {/* Complemento: sem cotacao pela tela nem frete manual. */}
                      {!ehComplemento ? (<>
                      <button
                        type="button"
                        onClick={handleCotarFretes}
                        disabled={
                          isQuotingSedex ||
                          isQuotingAzul ||
                          isQuotingTransp ||
                          isQuotingVeppo ||
                          (form.isAvulso
                            ? true
                            : (
                                !hasValidCepForFreight ||
                                !hasProductsAndWeight ||
                                (!form.clienteNaoCadastrado && !form.enderecoId)
                              )
                          )
                        }
                        className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-[#0b2f4a] px-5 text-sm font-semibold text-white shadow-md hover:bg-[#123f61] transition disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        {isQuotingSedex || isQuotingAzul || isQuotingTransp || isQuotingVeppo ? (
                          <>
                            <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"></div>
                            Atualizando...
                          </>
                        ) : (
                          "Atualizar fretes"
                        )}
                      </button>
                      {/* "+ Frete manual" saiu em 23/09/2026: o frete de uma
                          transportadora sem cotação se define pelo dropdown e pelo
                          "Valor cobrado", acima, na caixa da modalidade CIF. */}
                      </>) : null}
                    </div>
                  </div>
                  <p className="text-xs text-slate-500 font-medium">
                    * A cotação utiliza o CEP do endereço selecionado e o peso total da proposta em gramas ({formatWeightFromGrams(resumo.pesoTotal)}).
                  </p>
                </div>

                {/* Fonte que falhou ou respondeu sem valor nao vira card de R$ 0,00
                    (lib/cotacao-sem-valor, 11/11/2026, caso 25058). */}
                {!ehComplemento && !form.isAvulso && fretesNaoCotados.length > 0 && (
                  <div data-testid="aviso-frete-nao-cotou" className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                    <p className="font-semibold">Transportadora que não cotou</p>
                    <ul className="mt-1 list-disc pl-5">
                      {fretesNaoCotados.map((linha) => (
                        <li key={linha}>{linha}</li>
                      ))}
                    </ul>
                    <p className="mt-1">Sem valor, a opção não aparece como card. Clique em &apos;Atualizar fretes&apos; para cotar de novo.</p>
                  </div>
                )}

                {hasPreservedFreight && (
                  <div className="mb-4 p-4 bg-amber-50 border border-amber-200 rounded-3xl flex items-start gap-3 text-amber-800 animate-in fade-in slide-in-from-top-1 duration-200">
                    <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5 text-amber-600" />
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-amber-950">
                        Cotação Defasada
                      </h4>
                      <p className="text-xs mt-1 font-medium leading-normal text-amber-900">
                        Frete escolhido anteriormente não retornou na nova cotação. Revise antes de salvar.
                      </p>
                    </div>
                  </div>
                )}

                {freteDaVendaFixo ? (
                  <p data-testid="frete-da-venda-fixo" className="mb-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200">
                    {pedidoReenviado
                      ? "O frete da venda está na nota fiscal e não muda. O envio atual é o do reenvio."
                      : "O frete da venda está na nota fiscal e não muda."}
                  </p>
                ) : null}
                <div className="grid gap-3 md:grid-cols-2">
                  {/* Retirada não é card: existe só pelo botão "Retira no balcão".
                      O que vier dela (linha gravada, opção de cotação) fica fora
                      da lista — no estado, mas não à escolha. */}
                  {form.fretes.filter((frete) => !ehFreteDeRetirada(frete)).map((frete) => (
                    <div 
                      key={frete.id} 
                      // Origem do card (lib/origem-frete): COTACAO trava transportadora e valor.
                      data-frete-card={frete.servico || frete.transportadora}
                      data-frete-origem={frete.origem ?? "vazia"}
                      data-envio-atual={cardEhDoReenvio(frete, reenvioAtual) ? "sim" : undefined}
                      className={`rounded-3xl border p-4 flex flex-col justify-between transition-all duration-200 ${
                        cardEhDoReenvio(frete, reenvioAtual)
                          ? "border-violet-300 bg-violet-50/70 ring-2 ring-violet-200/60 shadow-sm"
                          : frete.id === form.freteEscolhidoId && pedidoReenviado
                          ? "border-slate-300 bg-slate-100"
                          : frete.id === form.freteEscolhidoId 
                          ? "border-teal-300 bg-teal-50/60 ring-2 ring-teal-200/50 shadow-sm" 
                          : "border-slate-200 bg-slate-50 hover:bg-white"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          {/* Rótulo e origem gravada (lib/rotulo-card-frete, 10/12/2026): a Azul
                              relida do banco deixou de aparecer como "MANUAL / TRANSP.". */}
                          <span data-frete-rotulo className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                            {tituloDoCardFrete(frete)}
                            {/* Manual já se diz no título; a marca aparece no card de cotação. */}
                            {origemExibida(frete) === "COTAÇÃO" ? (
                              <span data-frete-origem-exibida className="ml-1.5 font-semibold text-slate-400/90">
                                · COTAÇÃO
                              </span>
                            ) : null}
                          </span>
                          <h4 className="font-bold text-slate-900 text-base mt-0.5">{frete.transportadora}</h4>
                          <p className="text-sm text-slate-500 font-medium">Prazo: {frete.prazo}</p>
                        </div>
                        <div className="flex flex-col items-end gap-2">
                        {cardEhDoReenvio(frete, reenvioAtual) ? (
                          <span className="rounded-full bg-violet-600 px-3 py-1 text-xs font-bold text-white shadow-sm">
                            Envio atual
                          </span>
                        ) : null}
                        {frete.id === form.freteEscolhidoId && pedidoReenviado ? (
                          <span className="rounded-full bg-slate-500 px-3 py-1 text-xs font-bold text-white shadow-sm">
                            {pedidoDevolvido ? "Envio original (devolvido)" : "Envio original"}
                          </span>
                        ) : frete.id === form.freteEscolhidoId ? (
                          <span className="rounded-full bg-teal-600 px-3 py-1 text-xs font-bold text-white shadow-sm">
                            Escolhido
                          </span>
                        ) : freteDaVendaFixo ? null : (
                          <button
                            type="button"
                            onClick={() => selectFrete(frete.id)}
                            className="rounded-2xl border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-all shadow-sm"
                          >
                            Escolher
                          </button>
                        )}
                        {/* Só no card manual, na fase de orçamento sem pagamento (lib/origem-frete). */}
                        {podeRemoverFreteManual(frete, {
                          faseDeOrcamento,
                          pago: isPropostaPagaAtual || proposta?.pagamentoConfirmado === true,
                          bloqueioTrocaFrete,
                          ehComplemento,
                          isAvulso: form.isAvulso === true
                        }) && (
                          <button
                            type="button"
                            data-remover-frete-manual
                            onClick={() => removerFreteManual(frete.id)}
                            className="rounded-2xl border border-rose-200 bg-white px-3.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50 transition-all shadow-sm"
                          >
                            Remover
                          </button>
                        )}
                        </div>
                      </div>
                      {/* Frete manual (20/12/2026): etiqueta e o rastreio do lançamento. */}
                      {ehFreteManual(frete) ? (
                        <div data-frete-manual-detalhes className="mt-3 space-y-1 rounded-2xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
                          <span data-etiqueta-manual className="inline-block rounded-full bg-amber-600 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
                            Manual
                          </span>
                          {frete.freteManual ? (
                            <>
                              <p>
                                <span className="font-semibold">Contato:</span> {frete.freteManual.contato}
                              </p>
                              <p>
                                <span className="font-semibold">Cotação:</span> {textoNumeroCotacao(frete.freteManual)}
                              </p>
                              <p>
                                <span className="font-semibold">Peso considerado:</span> {formatWeightFromGrams(frete.freteManual.pesoConsiderado)}
                              </p>
                              <p>
                                <span className="font-semibold">Lançado por:</span>{" "}
                                {frete.freteManual.lancadoEm
                                  ? `${frete.freteManual.lancadoPorNome || "—"} em ${new Date(frete.freteManual.lancadoEm).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })}`
                                  : "gravado ao salvar a proposta"}
                              </p>
                              {frete.freteManual.observacao ? (
                                <p>
                                  <span className="font-semibold">Observação:</span> {frete.freteManual.observacao}
                                </p>
                              ) : null}
                              {frete.freteManual.anexoNome ? (
                                frete.freteManual.id ? (
                                  <button
                                    type="button"
                                    data-abrir-anexo-frete-manual
                                    onClick={() => void abrirAnexoFreteManual(frete.freteManual!.id!)}
                                    className="inline-flex items-center gap-1 font-bold text-amber-900 underline dark:text-amber-200"
                                  >
                                    <Paperclip className="h-3.5 w-3.5" />
                                    {frete.freteManual.anexoNome}
                                  </button>
                                ) : (
                                  <p className="inline-flex items-center gap-1">
                                    <Paperclip className="h-3.5 w-3.5" />
                                    {frete.freteManual.anexoNome} (vai com o Salvar)
                                  </p>
                                )
                              ) : null}
                            </>
                          ) : (
                            <p>Lançado antes do formulário de frete manual: sem contato nem número de cotação registrados.</p>
                          )}
                        </div>
                      ) : null}
                      <div className="mt-4 pt-3 border-t border-slate-200/60 flex items-center justify-between">
                        <div>
                          <p className="text-xs text-slate-400 font-semibold uppercase">Valor</p>
                          {/* Sob FOB o card escolhido não pode seguir anunciando o
                              valor cotado: era essa a contradição da tela — cartão
                              com R$ 28,84 e "Escolhido" enquanto o Resumo somava
                              zero. O valor cotado continua logo abaixo, como
                              referência, e os demais cards não mudam. */}
                          {form.modalidadeFrete === "FOB" && frete.id === form.freteEscolhidoId ? (
                            <>
                              <p className="text-base font-extrabold text-slate-950">
                                {formatCurrency(0)} — FOB, cliente paga
                              </p>
                              <p className="text-xs font-medium text-slate-500 mt-0.5">
                                Cotado: {formatCurrency(frete.valor)} (referência)
                              </p>
                            </>
                          ) : (
                            <p className="text-base font-extrabold text-slate-950">
                              {formatCurrency(frete.valor)}
                            </p>
                          )}
                          {/* Margem da Azul e da VEPPO (Configurações → Fretes, 20/12/2026): a do card
                              (a da configuração, ou a da época na recotação). Sem margem, sem linha. Só card
                              cotado agora traz o original; card relido do banco, não. */}
                          {(frete.transportadora === "Azul Cargo" || (frete.transportadora || "").toUpperCase() === "VEPPO") &&
                            frete.valorOriginal !== undefined &&
                            rotuloMargemDoCard(frete) !== null && (
                            <p className="text-xs font-medium text-slate-500 mt-0.5">
                              Original: {formatCurrency(frete.valorOriginal)} ({rotuloMargemDoCard(frete)})
                            </p>
                          )}
                        </div>
                        <div className="text-right">
                          <p className="text-xs text-slate-400 font-semibold uppercase">Peso / Volumes</p>
                          {frete.transportadora === "Azul Cargo" && frete.pesoKg !== undefined ? (
                            <>
                              <p className="text-xs font-semibold text-slate-700">
                                {frete.pesoKg.toFixed(2)} KG
                              </p>
                              {frete.volumes !== undefined && (
                                <p className="text-xs font-medium text-slate-500 mt-0.5">
                                  {frete.volumes} {frete.volumes === 1 ? "volume" : "volumes"}
                                </p>
                              )}
                            </>
                          ) : (
                            <p className="text-xs font-semibold text-slate-700">
                              {formatWeightFromGrams(frete.pesoUsado)}
                            </p>
                          )}
                        </div>
                      </div>
                      {frete.desatualizado === true ? (
                        <p className="mt-2 rounded-xl border border-red-200 bg-red-50 p-2 text-xs font-semibold text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200">
                          Desatualizado: cotado para {formatWeightFromGrams(frete.pesoUsado)}. Escolha um frete novo.
                        </p>
                      ) : null}
                      {frete.observacao ? (
                        <p className="mt-2 text-xs italic text-slate-500 bg-slate-100/50 p-2 rounded-xl border border-slate-200/40">
                          {frete.observacao}
                        </p>
                      ) : null}
                    </div>
                  ))}

                  {!form.fretes.length ? (
                    <p className="col-span-2 text-sm text-slate-500 bg-slate-50 rounded-2xl p-4 text-center">
                      Nenhum frete cotado para esta proposta.
                    </p>
                  ) : null}
                </div>
              </>
            ) : (
              <p className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-300">
                {form.modalidadeFrete === "FOB"
                  ? "Em FOB o cliente contrata e paga o transporte — não há cotação a escolher. Defina acima quem leva: a transportadora ou o motoboy."
                  : form.modalidadeFrete === "RETIRA"
                  ? "Na retirada em balcão o cliente busca a mercadoria — não há transporte a cotar nem transportadora a definir."
                  : "Escolha a modalidade do frete acima para continuar."}
              </p>
            )}
          </FormSection>
                </fieldset>
                {/* ACOMPANHAR PEDIDO: grava na hora, por rota propria, sem o Salvar e sem tocar em
                    propostas. Fica FORA do fieldset acima de proposito: o bloqueio por cobranca
                    desabilitaria o checkbox, e este vinculo nao tem efeito financeiro. */}
                {form.id_int !== "NOVO" && !form.isAvulso && Number(form.id_int) > 0 ? (
                  <AcompanharPedidoCard idInt={Number(form.id_int)} />
                ) : null}
        </>
              )}

              {activeFormTab === "pagamentos" && (
                <div className="space-y-6">
                  {form.id_int === "NOVO" || !proposta ? (
                    <div className="rounded-3xl border border-dashed border-amber-300 bg-amber-50 p-10 text-center">
                      <p className="text-sm font-semibold text-amber-700">Para gerar ou gerenciar cobranças, precisamos sincronizar os dados da proposta.</p>
                      <button
                        type="button"
                        onClick={handleSaveForCobranca}
                        className="mt-4 rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-amber-700"
                      >
                        Salvar proposta agora
                      </button>
                    </div>
                  ) : (
                    <PropostaCobrancaPanel
                      proposta={proposta}
                      bloqueioNovaCobranca={pedidoEntregueNaTela ? MENSAGEM_PEDIDO_ENTREGUE : null}
                      defaultModalOpen={autoAbrirCobranca}
                      onSavePropostaRequest={handleSaveForCobranca}
                      onRefreshProposta={() => {
                        if (onReload) onReload(true);
                        fetchSaldoCredito();
                      }}
                      onPagamentoIntegralConcluido={() => {
                        concluirSalvamentoERecarregar({ type: "success", title: "Pagamento integral concluído." });
                      }}
                    />
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {shouldShowRest && (
          // Quais boxes aparecem em cada aba vem de `lib/boxes-da-lateral.ts` (um mapa so).
          // Com o box 5 (Fretes) a lateral pode passar da altura da tela: ela rola por dentro
          // em vez de cortar o fim, que o `sticky` deixaria inalcancavel.
          <div className={`space-y-6 xl:sticky xl:top-6 xl:self-start ${boxEstaNaLateral(activeFormTab, 5) ? "xl:max-h-[calc(100vh-3rem)] xl:overflow-y-auto" : ""}`}>
            {boxEstaNaLateral(activeFormTab, 5) && renderBoxEnderecoEntrega()}
            {boxEstaNaLateral(activeFormTab, 8) && (
            <FormSection title="8. Resumo do orçamento" description="Resumo consolidado incluindo pesos e valores extras das variações.">
              <ResumoValores resumo={resumo} bonusPercent={bonusPercent} destino={destinoDoResumo} />
              <fieldset disabled={isFormBloqueadoPorCobranca} className="group mt-4">
                <div className="grid gap-3 grid-cols-[75px_1fr] items-start">
                  <Field label="Tipo">
                    <select
                      value={form.descontoGeralTipo}
                      onChange={(event) => updateField("descontoGeralTipo", event.target.value as TipoDescontoProposta)}
                      disabled={!canEditarDescontoGeral}
                      className={`${inputClass} ${!canEditarDescontoGeral ? "bg-slate-100 cursor-not-allowed text-slate-500 opacity-80" : ""}`}
                    >
                      <option value="PERCENTUAL">%</option>
                      <option value="VALOR">R$</option>
                    </select>
                  </Field>
                  <Field label="Desconto geral">
                    {/* Nota técnica: O desconto geral é temporário (cálculo em memória) e não é persistido no banco de dados. */}
                    <input
                      value={form.descontoGeralValor}
                      onChange={(event) => updateField("descontoGeralValor", event.target.value)}
                      disabled={!canEditarDescontoGeral}
                      className={`${inputClass} ${!canEditarDescontoGeral ? "bg-slate-100 cursor-not-allowed text-slate-500 opacity-80" : ""}`}
                      placeholder="0,00"
                    />
                  </Field>
                </div>
                {!canEditarDescontoGeral && (
                  <p className="mt-2 text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 flex items-center gap-1.5 shadow-sm">
                    🔒 Edição restrita a administradores e gerentes.
                  </p>
                )}
              </fieldset>
            </FormSection>
            )}

            {boxEstaNaLateral(activeFormTab, 9) && (
            <FormSection title="9. Envio do orçamento" description="Texto informal para envio via WhatsApp.">
              <textarea readOnly value={informalText} className="min-h-72 w-full resize-y rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm leading-6 text-slate-700 outline-none" />
              <button 
                type="button" 
                onClick={copyInformal} 
                disabled={!form.freteEscolhidoId}
                className={`mt-3 inline-flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold text-white transition ${!form.freteEscolhidoId ? "bg-slate-300 cursor-not-allowed" : "bg-[#0b2f4a] hover:bg-[#082236]"}`}
                title={!form.freteEscolhidoId ? "Escolha um frete primeiro" : ""}
              >
                <Copy className="h-4 w-4" />
                Copiar resumo para WhatsApp
              </button>
              <EnviarOrcamentoChatGuru
                idInt={Number(form.id_int) > 0 ? Number(form.id_int) : null}
                textoDoBox={informalText}
                alteracoesNaoSalvas={isDirty || lotesNaoGravados}
              />
            </FormSection>
            )}

            {boxEstaNaLateral(activeFormTab, 10) && (
            <FormSection title="10. Observações e Condições" description="Notas internas ou termos da proposta comercial.">
              {/* Expandido (min-h-72, a altura do box 9) nas abas em que e o unico da lateral. */}
              <textarea value={form.observacoes} onChange={(event) => updateField("observacoes", event.target.value)} className={`${inputClass} ${box10Expandido(activeFormTab) ? "min-h-72" : "min-h-36"} resize-y`} placeholder="Ex: Prazo de entrega estendido por conta de logística do frete..." />
            </FormSection>
            )}
          </div>
        )}
      </section>

      {shouldShowRest && (
        <div className="sticky bottom-4 z-20 rounded-3xl border border-[#d7e5e8] bg-white/95 p-4 shadow-xl shadow-slate-900/10 backdrop-blur">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-slate-700">Proposta #{form.id_int || "NOVA"} | Total {formatCurrency(resumo.valorTotal)}</p>
              {pedidoEntregueTravado && (
                <p className="mt-1 text-xs font-semibold text-amber-700 dark:text-amber-300">{entregueAjustavel?.mensagem ?? MENSAGEM_PEDIDO_ENTREGUE}</p>
              )}
              {pedidoEntregueLiberado && (
                <p className="mt-1 text-xs font-semibold text-amber-700 dark:text-amber-300">Pedido entregue sem nota, sem título e sem valor recebido: o valor pode ser ajustado, com motivo. O status e as datas de envio não mudam.</p>
              )}
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <button type="button" onClick={() => handleNavigateRef.current(mode === "edit" && proposta ? `/orcamentos/${proposta.id_int}` : "/orcamentos")} className="rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700">Cancelar</button>
              <button type="button" onClick={() => void handleSave()} disabled={isSaving || isQuotingSedex || isQuotingAzul || isQuotingTransp || isQuotingVeppo || pedidoEntregueTravado} title={pedidoEntregueTravado ? (entregueAjustavel?.mensagem ?? MENSAGEM_PEDIDO_ENTREGUE) : undefined} className="rounded-2xl bg-[#0b2f4a] px-5 py-3 text-sm font-semibold text-white disabled:opacity-60">{isSaving ? "Salvando..." : mode === "edit" ? "Salvar alterações" : "Salvar proposta"}</button>
            </div>
          </div>
        </div>
      )}

      {modalDuplicar}

      {acoesDaLista.modais}

      {enviarFilaModalAberto && proposta ? (
        <EnviarFilaFaturamentoModal
          isOpen
          propostaId={proposta.id_int}
          isSubmitting={enviandoAFila}
          onClose={() => setEnviarFilaModalAberto(false)}
          onConfirm={() => void handleEnviarParaFilaNaProposta()}
        />
      ) : null}

      {retirarModalAberto && proposta ? (
        <RetirarProducaoModal
          isOpen
          propostaId={proposta.id_int}
          isSubmitting={acaoEmCurso === "retirar"}
          onClose={() => setRetirarModalAberto(false)}
          onConfirm={() => void handleRetirarDaProducaoNaProposta()}
        />
      ) : null}

      {isContactModalOpen ? <ContactModal draft={contactDraft} onChange={setContactDraft} onClose={() => setIsContactModalOpen(false)} onSave={addContact} /> : null}
      {editingContactId ? (
        <ContactEditModal
          draft={editContactDraft}
          onChange={setEditContactDraft}
          onClose={() => setEditingContactId(null)}
          onSave={saveEditedContact}
        />
      ) : null}
      {/* `mode` faltava: o modal de EDICAO se anunciava como "Adicionar novo endereço". */}
      {isAddressModalOpen ? <AddressModal draft={addressDraft} onChange={setAddressDraft} onClose={() => setIsAddressModalOpen(false)} onSave={addAddress} isSaving={isSavingAddress} mode={addressModalMode} outrosPedidosEmAberto={usosDoEnderecoEditado && usosDoEnderecoEditado.idEndereco === editingAddressId ? usosDoEnderecoEditado.total : null} /> : null}
      {pendingEnderecoSelection ? (
        <Modal
          title="Atenção"
          onClose={cancelEnderecoSocio}
          onSave={confirmEnderecoSocio}
          saveLabel="Confirmar"
        >
          <div className="p-2">
            <p className="text-sm font-medium text-slate-800">
              Endereço de ENTREGA não corresponde ao endereço constante na Nota Fiscal
            </p>
          </div>
        </Modal>
      ) : null}
        {showArtesBlockModal && (
          <ArtesBlockModal
            erros={showArtesBlockModal}
            onClose={() => setShowArtesBlockModal(null)}
          />
        )}

        {avisoNotaDivergente && (
          <NotaDivergenteModal
            notas={avisoNotaDivergente.notas}
            totalNovo={avisoNotaDivergente.totalNovo}
            onSalvar={() => respostaAvisoNotaRef.current?.(true)}
            onVoltar={() => respostaAvisoNotaRef.current?.(false)}
          />
        )}

        {freteManualAberto && (
          <FreteManualModal
            transportadoras={transportadoras}
            pesoAtualGramas={resumo.pesoTotal}
            inicial={freteEscolhido?.freteManual ? { ...freteEscolhido.freteManual, id: undefined, lancadoEm: undefined, lancadoPorNome: undefined } : null}
            onConfirmar={lancarFreteManual}
            onVoltar={() => setFreteManualAberto(false)}
          />
        )}

        {pedirMotivoEntregue && (
          <MotivoPedidoEntregueModal
            onVoltar={() => {
              motivoEntregueRef.current = null;
              setPedirMotivoEntregue(null);
            }}
            onConfirmar={(motivo) => {
              const { opcoes } = pedirMotivoEntregue;
              motivoEntregueRef.current = motivo;
              setPedirMotivoEntregue(null);
              void handleSaveRef.current?.(opcoes);
            }}
          />
        )}

        {liberarFaturado && (
          <LiberarFaturadoModal
            isOpen
            onClose={() => setLiberarFaturado(null)}
            titulos={liberarFaturado.titulos}
            faturadoId={liberarFaturado.faturadoId}
            valorAtualFaturado={liberarFaturado.valorAtual}
            novoValorFaturado={liberarFaturado.valorNovo}
            valorOutrasCobrancas={liberarFaturado.valorOutrasCobrancas}
            onLiberado={async () => {
              // Os títulos já saíram: relê a lista para a avaliação não voltar
              // a exigir exclusão, e só então salva.
              const restantes = proposta?.id_int ? await listarTitulosDaProposta(proposta.id_int) : [];
              if (restantes === null) {
                // Sem conseguir reler, não dá para saber em que estado o
                // Contas a Receber ficou. Salvar às cegas aqui gravaria a
                // proposta com valor novo por um caminho que não ajusta a
                // cobrança. Os títulos já excluídos permanecem excluídos.
                showToast({
                  type: "error",
                  title: "Não foi possível confirmar o Contas a Receber",
                  description:
                    "Os títulos foram excluídos, mas a releitura falhou e a proposta NÃO foi salva. Recarregue a página e confira o Contas a Receber antes de tentar de novo."
                });
                return;
              }
              setTitulosDaProposta(restantes);
              await handleSave({ faturadoConfirmado: true });
            }}
          />
        )}

        {isUnsavedModalOpen && (
          <UnsavedChangesModal
          isSaving={isSaving}
          hideExitWithoutSaving={unsavedModalMode === "pagamentos"}
          title={unsavedModalMode === "pagamentos" ? "Salvar alterações" : "Existem alterações não salvas"}
          description={unsavedModalMode === "pagamentos" ? "Você deve salvar as alterações antes de acessar a aba Pagamentos." : "Você fez alterações nesta proposta. Deseja salvar antes de sair?"}
          saveLabel={unsavedModalMode === "pagamentos" ? "Salvar e continuar" : "Salvar e sair"}
          onContinueEditing={() => {
            setIsUnsavedModalOpen(false);
            setUnsavedModalMode("default");
            setPendingNavigation(null);
          }}
          onExitWithoutSaving={() => {
            const dest = pendingNavigation || "/orcamentos";
            // Reset snapshot so guard doesn't re-trigger
            // eslint-disable-next-line @typescript-eslint/no-unused-vars
            const { fretes: _f, ...curr } = form;
            initialFormSnapshot.current = JSON.stringify(curr);
            setIsUnsavedModalOpen(false);
            setUnsavedModalMode("default");
            setPendingNavigation(null);
            router.push(dest);
          }}
          onSaveAndExit={() => {
            const mode = unsavedModalMode;
            setIsUnsavedModalOpen(false);
            setUnsavedModalMode("default");
            // No gate da aba Pagamentos com proposta ainda nova, usar o fluxo
            // que redireciona para /editar?tab=pagamentos (handleSaveForCobranca).
            // handleSave genérico salva mas não leva à aba Pagamentos.
            if (mode === "pagamentos" && form.id_int === "NOVO") {
              void handleSaveForCobranca();
            } else {
              void handleSave();
            }
          }}
        />
      )}

      {confirmAvulsaOpen && (
        <Modal
          title="Marcar como proposta avulsa?"
          onClose={() => setConfirmAvulsaOpen(false)}
          onSave={() => {
            setConfirmAvulsaOpen(false);
            aplicarPropostaAvulsa(true);
          }}
          saveLabel="Sim, remover os produtos"
        >
          <div className="mt-2 flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-100">
              <AlertTriangle className="h-5 w-5 text-amber-600" />
            </div>
            <div className="pt-1 text-sm text-slate-600">
              <p>
                Esta proposta tem{" "}
                <strong>
                  {qtdProdutosAtivos === 1 ? "1 produto configurado" : `${qtdProdutosAtivos} produtos configurados`}
                </strong>
                . Na proposta avulsa o valor é digitado à mão, então os produtos e seus modelos serão removidos.
              </p>
              <p className="mt-2">Não dá para desfazer pelo botão de voltar.</p>
            </div>
          </div>
        </Modal>
      )}
      {carteiraWarning && (
        <Modal
          title="Atenção à Carteira"
          onClose={() => {
            setCarteiraWarning(null);
            handleClearCliente("#");
          }}
          onSave={() => setCarteiraWarning(null)}
          saveLabel="Ciente, continuar"
        >
          <div className="flex items-start gap-3 mt-2">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-100">
              <AlertTriangle className="h-5 w-5 text-amber-600" />
            </div>
            <p className="text-sm text-slate-600 pt-2">
              Este cliente pertence à carteira do vendedor <strong>{carteiraWarning}</strong>. Você pode continuar a proposta normalmente, mas fique ciente desta vinculação.
            </p>
          </div>
        </Modal>
      )}
      {duplicateProductPrompt && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md scale-100 rounded-3xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center gap-4 text-amber-600">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <h3 className="text-xl font-bold text-slate-900">Este produto já foi adicionado nesta proposta.</h3>
            </div>
            <p className="mb-6 text-sm text-slate-600">
              <strong>{duplicateProductPrompt.nomeProduto}</strong> (#{duplicateProductPrompt.idProduto}) já está no
              orçamento
              {duplicateProductPrompt.totalLinhas > 1 ? ` em ${duplicateProductPrompt.totalLinhas} linhas` : ""}. Você
              pode ajustar a quantidade do item existente ou incluir uma nova linha com outra configuração/variação.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => {
                  handleEditItem(duplicateProductPrompt.existingItemId);
                  setDuplicateProductPrompt(null);
                }}
                className="flex-1 rounded-2xl border border-slate-200 bg-white px-4 py-3 font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Atualizar quantidade
              </button>
              <button
                type="button"
                onClick={() => {
                  const alvo = duplicateProductPrompt.productId;
                  setDuplicateProductPrompt(null);
                  void addProductLine(alvo);
                }}
                className="btn-primary flex-1 rounded-2xl px-4 py-3 font-semibold"
              >
                Adicionar novo item
              </button>
            </div>
            <button
              type="button"
              onClick={() => setDuplicateProductPrompt(null)}
              className="mt-3 w-full rounded-2xl px-4 py-2 text-sm font-semibold text-slate-500 transition hover:text-slate-700"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
      {deleteProductConfirmOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md scale-100 rounded-3xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center gap-4 text-red-600">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-red-100">
                <AlertOctagon className="h-6 w-6" />
              </div>
              <h3 className="text-xl font-bold">{canEditarPropostaPaga && hasActiveCobranca ? "Inativar produto?" : "Excluir produto?"}</h3>
            </div>
            <p className="mb-6 text-sm text-slate-600">
              {(() => {
                const item = form.itens.find(i => i.id === deletingProductId);
                if (canEditarPropostaPaga && hasActiveCobranca) {
                  return "Este produto será inativado (marcado como Removido/Inativo) e o total da proposta será recalculado. A ação é reversível — você pode restaurá-lo antes de salvar. Se gerar diferença de valor, você a resolverá em seguida.";
                }
                if (!item) return "Tem certeza que deseja excluir este produto do orçamento?";
                const hasModels = form.pedidosModelos.some(
                  (m) =>
                    (m.id_produto_proposta_origem && item.id_produto_proposta_origem && m.id_produto_proposta_origem === item.id_produto_proposta_origem) ||
                    (m.item_temp_id && m.item_temp_id === item.id)
                );
                return hasModels
                  ? "Este produto possui modelos/lotes vinculados. Ao excluir o produto, os modelos deste produto também serão removidos. Deseja continuar?"
                  : "Tem certeza que deseja excluir este produto do orçamento?";
              })()}
            </p>
            <div className="flex gap-3">
              <button 
                type="button"
                onClick={() => { setDeleteProductConfirmOpen(false); setDeletingProductId(null); }}
                disabled={isDeletingProduct}
                className="flex-1 rounded-2xl border border-slate-200 bg-white px-4 py-3 font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                Cancelar
              </button>
              <button 
                type="button"
                onClick={() => void confirmRemoveProduct()}
                disabled={isDeletingProduct}
                className="flex-1 rounded-2xl bg-red-600 px-4 py-3 font-semibold text-white transition hover:bg-red-700 disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {isDeletingProduct ? (
                  <><span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />{canEditarPropostaPaga && hasActiveCobranca ? "Inativando..." : "Excluindo..."}</>
                ) : (canEditarPropostaPaga && hasActiveCobranca ? "Sim, inativar" : "Sim, excluir")}
              </button>
            </div>
          </div>
        </div>
      )}
      
      {/* MODAL DE SUCESSO DE SALVAMENTO */}
      {consolidarConfirmOpen && (
        <Modal
          title="Consolidar Total Oficial"
          onClose={() => !isConsolidating && setConsolidarConfirmOpen(false)}
          onSave={async () => {
            if (!proposta?.id_int) return;
            setIsConsolidating(true);
            try {
              const supabase = (await import("@/lib/supabase/client")).getSupabaseClient();
              const sessionRes = supabase ? await supabase.auth.getSession() : { data: { session: null } };
              const token = sessionRes.data.session?.access_token ?? "";

              const response = await fetch("/api/orcamentos/consolidar-total-paga", {
                method: "POST",
                headers: { 
                  "Content-Type": "application/json",
                  "Authorization": `Bearer ${token}`
                },
                body: JSON.stringify({ idInt: proposta.id_int })
              });
              
              const data = await response.json();
              if (!response.ok) {
                throw new Error(data.error || "Falha ao consolidar total financeiro.");
              }
              
              // Mesmo recarregamento intencional do pós-salvamento: o aviso
              // precisa sobreviver e o guarda do navegador não deve aparecer.
              concluirSalvamentoERecarregar({
                type: "success",
                title: "Total financeiro consolidado.",
                description: data.message || undefined
              });
            } catch (err: any) {
              console.error(err);
              showToast({ type: "error", title: "Erro", description: err.message || "Falha ao consolidar." });
            } finally {
              setIsConsolidating(false);
              setConsolidarConfirmOpen(false);
            }
          }}
          saveLabel={isConsolidating ? "Consolidando..." : "Confirmar Consolidação"}
        >
          <div className="flex items-start gap-3 mt-2">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-100">
              <AlertTriangle className="h-5 w-5 text-amber-600" />
            </div>
            <p className="text-sm text-slate-600 pt-2">
              Esta proposta possui itens inconsistentes no financeiro. Deseja consolidar o total usando os itens ativos atuais?
            </p>
          </div>
        </Modal>
      )}

      {/* O modal "Proposta Salva!" com três destinos (ficar / lista / detalhe)
          foi removido em 13/08/2026: salvar não é uma bifurcação, é o fim da
          tarefa. Agora o salvamento avisa e recarrega no mesmo lugar — ver
          concluirSalvamentoERecarregar. */}

      {/* Modal obrigatório de diferença financeira — não pode ser fechado sem escolher ação */}
      {diferencaModal && (
        <DiferencaFinanceiraModal
          isOpen={diferencaModal.isOpen}
          onConfirm={handleDiferencaConfirm}
          onClose={async () => {
            setDiferencaModal(null);
            // Re-fetch pendencias to ensure the UI shows the real pendency from DB
            try {
              const { listPropostasPendencias } = await import("@/features/orcamentos/services/propostas-pendencias.service");
              const { data } = await listPropostasPendencias(Number(form.id_int));
              const aberta = data.find(p => p.status === "ABERTA" && (p.origem === "REVISAO_PROPOSTA_PAGA" || (p.origem === "SISTEMA" && String(p.titulo).startsWith("Revisão financeira pendente"))));
              if (aberta) {
                setPendenciaRevisaoAberta({ id: aberta.id, descricao: aberta.descricao });
              } else {
                setPendenciaRevisaoAberta(null);
              }
            } catch (err) {
              console.error("Falha ao recarregar pendências:", err);
            }
          }}
          idInt={diferencaModal.idInt}
          idCliente={diferencaModal.idCliente}
          idPendencia={diferencaModal.idPendencia}
          nomeCliente={diferencaModal.nomeCliente}
          valorPagoConfirmado={diferencaModal.valorPagoConfirmado}
          novoTotal={diferencaModal.novoTotal}
          diferenca={diferencaModal.diferenca}
          canBonificar={canBonificar}
          canDevolver={canDevolver}
          canDebitoFuturo={canDebitoFuturo}
        />
      )}


    </div>
  );
}

function ProductItemSummary({
  item,
  isRemoveAllowed,
  onEdit,
  onDuplicate,
  onRemove
}: {
  item: PropostaItem;
  isRemoveAllowed?: boolean;
  onEdit: () => void;
  onDuplicate?: () => void;
  onRemove: () => void;
}) {
  const selectedVariationsText = item.variacoesEscolhidas.length > 0
    ? item.variacoesEscolhidas.map(v => `${v.variacao.nome}: ${v.tipo.variacao}`).join(", ")
    : "Padrão (Sem variação)";

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm hover:shadow-md hover:border-slate-300 transition-all duration-200">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-baseline gap-x-2 text-lg text-[#0b2f4a]">
            <span>#{item.id_produto}</span>
            <h4 className="font-extrabold">{item.nome}</h4>
            <span>- Qtd:</span>
            <span className="font-extrabold">{item.quantidade.toLocaleString("pt-BR")}</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 mt-1 text-sm font-medium text-slate-600">
            <span>Peso: <strong className="text-slate-900">{formatWeightFromGrams(item.pesoTotal)}</strong></span>
            <span>Variações: <strong className="text-slate-900">{selectedVariationsText}</strong></span>
          </div>
        </div>
        <div className="flex items-center justify-between gap-6 border-t border-slate-100 pt-3 sm:border-t-0 sm:pt-0 sm:justify-end">
          <div className="text-right">
            <p className="text-xs text-slate-400 font-semibold uppercase tracking-wide">Subtotal</p>
            <p className="text-lg font-extrabold text-[#0b2f4a]">{formatCurrency(item.subtotal)}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onEdit}
              className="rounded-2xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-[#0b2f4a] hover:bg-slate-50 hover:border-[#d7e5e8] transition-all"
            >
              Editar
            </button>
            {onDuplicate ? (
              <button
                type="button"
                onClick={onDuplicate}
                className="rounded-2xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-[#0b2f4a] hover:bg-slate-50 hover:border-[#d7e5e8] transition-all"
                title="Duplicar item (mesma configuração em uma nova linha)"
              >
                Duplicar
              </button>
            ) : null}
            <button
              type="button"
              onClick={onRemove}
              disabled={!isRemoveAllowed}
              className={`rounded-2xl border border-red-100 bg-white p-2 text-red-600 hover:bg-red-50 hover:border-red-200 transition-all ${!isRemoveAllowed ? 'opacity-50 cursor-not-allowed' : ''}`}
              title={!isRemoveAllowed ? "Item não pode ser removido neste status" : "Remover item"}
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ProductItemEditor({
  item,
  bonusPercent,
  hasVariationError,
  onUpdate,
  onVariationChange,
  onRemoveVariacaoOrfa,
  onRemove,
  onSave,
  onAutoSalvar,
  isSaving,
  isCotandoFrete,
  podeEditarVariacoes,
  canEditarValoresItem,
  isRemoveAllowed,
  isPrecoFixoAplicado,
  autoFocusQuantidade,
  onQuantidadeFocada
}: {
  item: PropostaItem;
  bonusPercent: number;
  hasVariationError: boolean;
  onUpdate: (updater: (item: PropostaItem) => PropostaItem) => void;
  onVariationChange: (idVariacao: number, tipoId: string) => void;
  /** Remove do estado uma escolha de grupo não vinculado — ver `escolhasOrfas`. */
  onRemoveVariacaoOrfa?: (escolhaId: string) => void;
  onRemove: () => void;
  onSave: () => void;
  /**
   * Pedido de salvamento automático: Quantidade, Valor Unitário ou Fixo
   * saíram do campo com valor novo e válido. Quem decide se de fato grava
   * (proposta existente, sem bloqueio) é a página.
   */
  onAutoSalvar?: () => void;
  /** Gravação da linha em andamento — trava o botão contra clique duplo. */
  isSaving?: boolean;
  /**
   * Cotação de frete em voo. Salvar aqui é salvar a proposta inteira, e a
   * validação exige frete escolhido — a mesma trava que os botões "Salvar
   * proposta" e "Salvar alterações" já têm.
   */
  isCotandoFrete?: boolean;
  podeEditarVariacoes?: boolean;
  canEditarValoresItem?: boolean;
  isRemoveAllowed?: boolean;
  isPrecoFixoAplicado?: boolean;
  /** Só na inclusão de um produto novo — ver `itemNovoParaFocar`. */
  autoFocusQuantidade?: boolean;
  onQuantidadeFocada?: () => void;
}) {
  const quantidadeRef = useRef<HTMLInputElement | null>(null);

  /**
   * O valor de cada campo quando ele ganhou o foco. Sair do campo só salva se
   * o valor MUDOU desde então — entrar e sair sem editar não grava nada, e
   * digitar não grava nada: é o blur que decide, uma vez.
   */
  const valorNoFocoRef = useRef<{ quantidade: number; valorUnitario: number; valorFixo: number }>({
    quantidade: item.quantidade,
    valorUnitario: item.valorUnitario,
    valorFixo: item.valorFixo
  });

  const marcarBase = () => {
    valorNoFocoRef.current = {
      quantidade: item.quantidade,
      valorUnitario: item.valorUnitario,
      valorFixo: item.valorFixo
    };
  };

  /**
   * Ao sair de um dos três campos: grava só se o valor mudou e é válido.
   * Válido é o que o "Salvar item" aceitaria para este campo — quantidade
   * acima de zero e não abaixo da mínima do produto; valores não negativos.
   * Inválido não grava e não avisa: o valor fica na tela, e o "Salvar item"
   * continua dizendo o que está errado.
   */
  const aoSairDoCampo = (campo: "quantidade" | "valorUnitario" | "valorFixo") => {
    if (!onAutoSalvar || isSaving) return;
    const atual = item[campo];
    const antes = valorNoFocoRef.current[campo];
    if (atual === antes) return;

    const minima = item.produto.quantidade_minima_venda;
    const valido =
      Number.isFinite(atual) &&
      (campo === "quantidade"
        ? atual > 0 && (minima === null || minima === undefined || atual >= minima)
        : atual >= 0);
    if (!valido) return;

    // A base passa a ser o valor gravado: sair de novo sem editar não repete.
    marcarBase();
    onAutoSalvar();
  };

  /**
   * Escolhas gravadas cujo grupo nao esta mais vinculado ao produto.
   *
   * Casa por `id_variacao`. Duas linhas antigas de produtos_proposta_variacao
   * tem `id_variacao` nulo; para elas o grupo e deduzido pela opcao (algum
   * grupo vinculado oferece esse tipo?), senao seriam tratadas como orfas sem
   * ser.
   */
  const escolhasOrfas = item.variacoesEscolhidas.filter((escolha) => {
    const vinculados = item.produto.variacoes ?? [];
    if (escolha.id_variacao) {
      return !vinculados.some((v) => v.id_variacao === escolha.id_variacao);
    }
    return !vinculados.some((v) => v.tipos.some((t) => t.id === escolha.tipo.id));
  });

  useEffect(() => {
    if (!autoFocusQuantidade) return;
    const campo = quantidadeRef.current;
    if (!campo) return;
    campo.focus();
    // Seleciona a quantidade sugerida (mínima do produto): digitar substitui em
    // vez de emendar no número que já estava lá.
    campo.select();
    onQuantidadeFocada?.();
  }, [autoFocusQuantidade, onQuantidadeFocada]);

  return (
    <div 
      className="rounded-3xl border border-slate-200 bg-slate-50 p-5 shadow-inner space-y-4"
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          const target = e.target as HTMLElement;
          if (target.tagName.toLowerCase() === 'select' || target.tagName.toLowerCase() === 'textarea') return;
          e.preventDefault();
          e.stopPropagation();
          // O Enter não passa pelo botão, então a trava do botão não vale para
          // ele: sem esta linha, o atalho continuaria salvando no meio da
          // cotação de frete — que é exatamente como o erro aparecia.
          if (isSaving || isCotandoFrete) return;
          // O Enter já grava: o blur que vier depois não pode gravar de novo.
          marcarBase();
          onSave();
        }
      }}
    >
      {/* Title bar / Header */}
      <div className="flex items-center justify-between border-b border-slate-200/60 pb-3">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-slate-400">#{item.id_produto}</span>
          <h4 className="text-base font-bold text-[#0b2f4a]">{item.nome}</h4>
        </div>
        <div className="text-right">
          <span className="text-xs text-slate-500">Peso parcial: <strong>{formatWeightFromGrams(item.pesoTotal)}</strong></span>
        </div>
      </div>

      {/*
        Numa linha só: os três valores, o subtotal, o "Salvar item" e a lixeira.
        Em tela estreita a linha quebra — primeiro os valores, depois as ações.
        Os três campos gravam sozinhos ao sair deles (ver `aoSairDoCampo`).
      */}
      <div className="grid grid-cols-2 items-end gap-3 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto_auto]">
        <Field label="Quantidade">
          <input
            ref={quantidadeRef}
            type="number"
            value={item.quantidade || ""}
            onFocus={marcarBase}
            onBlur={() => aoSairDoCampo("quantidade")}
            onChange={(event) => onUpdate((current) => ({ ...current, quantidade: Math.max(0, Number(event.target.value)) }))}
            className={inputClass}
            placeholder="Qtd"
          />
        </Field>
        <Field label="Valor Unitário (R$)">
          <input
            type="number"
            step="0.0001"
            value={item.valorUnitario || ""}
            onFocus={marcarBase}
            onBlur={() => aoSairDoCampo("valorUnitario")}
            onChange={(event) => onUpdate((current) => ({ ...current, valorUnitario: Math.max(0, Number(event.target.value)) }))}
            className={inputClass}
            placeholder="0,00"
            disabled={!canEditarValoresItem}
          />
        </Field>
        <Field label="Fixo (R$)">
          <input
            type="number"
            step="0.01"
            value={isPrecoFixoAplicado ? "0" : (item.valorFixo || "")}
            onFocus={marcarBase}
            onBlur={() => aoSairDoCampo("valorFixo")}
            onChange={(event) => onUpdate((current) => ({ ...current, valorFixo: Math.max(0, Number(event.target.value)) }))}
            className={inputClass}
            placeholder="0,00"
            disabled={isPrecoFixoAplicado || !canEditarValoresItem}
          />
        </Field>
        <InfoBox label="Subtotal final" value={formatCurrency(item.subtotal)} />
        <button
          type="button"
          onClick={() => {
            marcarBase();
            onSave();
          }}
          disabled={isSaving || isCotandoFrete}
          title={isCotandoFrete && !isSaving ? "Aguarde a cotação do frete terminar" : undefined}
          className="h-[46px] whitespace-nowrap rounded-2xl bg-teal-600 px-5 text-sm font-semibold text-white shadow-md shadow-teal-700/10 transition-all hover:bg-teal-700 disabled:opacity-60"
        >
          {isSaving ? "Salvando..." : "Salvar item"}
        </button>
        <button
          type="button"
          onClick={onRemove}
          disabled={!isRemoveAllowed}
          aria-label="Remover item"
          title={!isRemoveAllowed ? "Item não pode ser removido neste status" : "Remover item"}
          className={`flex h-[46px] w-[46px] items-center justify-center justify-self-start rounded-2xl border border-red-200 bg-white text-red-600 transition-all hover:border-red-300 hover:bg-red-50 ${!isRemoveAllowed ? "cursor-not-allowed opacity-50" : ""}`}
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>

      <div className="pt-1">
        <Field label="Descrição do produto">
          <textarea
            value={item.descricaoModelo || ""}
            onChange={(event) => onUpdate((current) => ({ ...current, descricaoModelo: event.target.value }))}
            className={`${inputClass} resize-y min-h-16`}
            placeholder="Informe detalhes, modelo, acabamento ou condições específicas deste item"
            rows={2}
          />
        </Field>
      </div>

      {bonusPercent > 0 ? (
        <div className="rounded-2xl bg-teal-50/60 border border-teal-100 p-3 text-xs font-semibold text-teal-800 flex items-center justify-between">
          <span>Tabela especial do cliente aplicada</span>
          <span className="bg-teal-600 text-white rounded-full px-2.5 py-0.5 text-xs">-{bonusPercent}%</span>
        </div>
      ) : null}

      {(item.produto.variacoes && item.produto.variacoes.length) || escolhasOrfas.length ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
          <h5 className="text-xs font-bold uppercase tracking-wider text-slate-400">Configuração de Variações</h5>
          {escolhasOrfas.length ? (
            // Escolha gravada de um grupo que saiu do produto (ex.: TAMANHO do
            // 3001, desvinculado quando o tamanho foi para o nome/preço base).
            // Os controles abaixo so desenham grupos VINCULADOS, entao sem este
            // bloco ela ficava invisivel e irremovivel — mas continuava somando
            // no subtotal. Aqui ela aparece, SEGUE SOMANDO, e so sai por acao
            // de alguem; a remocao vale ao salvar. Mesmo bloqueio das demais
            // variacoes (proposta paga/pendencia), e o fieldset do item tambem
            // desabilita o botao.
            <div className="space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-3">
              {escolhasOrfas.map((escolha) => (
                <div key={escolha.id} className="flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-amber-900">
                      {escolha.variacao?.nome ? `${escolha.variacao.nome}: ` : ""}
                      {escolha.tipo.variacao} (+{formatCurrency(escolha.tipo.v_extra)} / {formatWeightFromGrams(escolha.tipo.peso, { mode: "g" })})
                    </p>
                    <p className="text-xs font-medium text-amber-700">grupo não vinculado ao produto</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveVariacaoOrfa?.(escolha.id)}
                    disabled={!podeEditarVariacoes || !onRemoveVariacaoOrfa}
                    className="shrink-0 rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50"
                    title="Remove do item. Só vale ao salvar."
                  >
                    Remover
                  </button>
                </div>
              ))}
            </div>
          ) : null}
          <div className="grid gap-4 md:grid-cols-2">
            {item.produto.variacoes.map((variacao) => {
              const escolhasDoGrupo = item.variacoesEscolhidas.filter(
                (choice) => choice.id_variacao === variacao.id_variacao
              );
              const isMissing = hasVariationError && variacao.is_obrigatorio && escolhasDoGrupo.length === 0;
              const rotulo = `${variacao.variacao.nome}${variacao.is_obrigatorio ? " *" : ""}`;
              // Opcoes do produto + as ja escolhidas que sairam dele (desligadas neste produto
              // ou inativas): proposta gravada continua mostrando o que tinha.
              const tiposDoGrupo = [
                ...variacao.tipos,
                ...escolhasDoGrupo
                  .map((choice) => choice.tipo)
                  .filter((tipo) => !variacao.tipos.some((oferecida) => oferecida.id === tipo.id))
              ];

              // Multipla escolha (produto_variacoes.is_multiplo): caixas de
              // marcacao, porque o usuario pode levar mais de um acessorio no
              // mesmo pedido. Valor e peso somam todas as marcadas.
              if (variacao.is_multiplo) {
                return (
                  <Field key={variacao.id} label={`${rotulo} — pode escolher mais de uma`}>
                    <div
                      className={`flex flex-col gap-1.5 rounded-xl border px-3 py-2.5 ${
                        isMissing ? "border-red-300 bg-red-50" : "border-slate-200 bg-white"
                      }`}
                    >
                      {tiposDoGrupo.map((tipo) => {
                        const marcada = escolhasDoGrupo.some((choice) => choice.tipo.id === tipo.id);
                        return (
                          <label
                            key={tipo.id}
                            className={`flex items-center gap-2 text-sm ${
                              podeEditarVariacoes ? "cursor-pointer" : "cursor-not-allowed opacity-60"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={marcada}
                              disabled={!podeEditarVariacoes}
                              onChange={() => onVariationChange(variacao.id_variacao, tipo.id)}
                              className="h-4 w-4 shrink-0 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                            />
                            <span className="truncate">
                              {tipo.variacao} (+{formatCurrency(tipo.v_extra)} / {formatWeightFromGrams(tipo.peso, { mode: "g" })})
                            </span>
                          </label>
                        );
                      })}
                      {!tiposDoGrupo.length ? (
                        <span className="text-xs text-slate-400">Nenhuma opção ativa neste grupo.</span>
                      ) : null}
                    </div>
                  </Field>
                );
              }

              // Escolha unica: o select de sempre, sem mudanca de comportamento.
              const selected = escolhasDoGrupo[0];
              return (
                <Field key={variacao.id} label={rotulo}>
                  <select
                    value={selected?.tipo.id ?? ""}
                    onChange={(event) => onVariationChange(variacao.id_variacao, event.target.value)}
                    className={`${inputClass} ${isMissing ? "border-red-300 bg-red-50 focus:ring-red-100" : ""}`}
                    disabled={!podeEditarVariacoes}
                  >
                    <option value="">Selecione</option>
                    {tiposDoGrupo.map((tipo) => (
                      <option key={tipo.id} value={tipo.id}>
                        {tipo.variacao} (+{formatCurrency(tipo.v_extra)} / {formatWeightFromGrams(tipo.peso, { mode: "g" })})
                      </option>
                    ))}
                  </select>
                </Field>
              );
            })}
          </div>
        </div>
      ) : null}

    </div>
  );
}

/**
 * Acima deste número de opções a lista deixa de ser exibida inteira e vira um
 * combobox com busca. Até aqui (inclusive) nada muda: os cards continuam todos
 * à vista, como sempre foram.
 */
const MAX_OPCOES_VISIVEIS = 4;

/** Um campo rotulado do painel do item selecionado — o mesmo visual do `InfoBox`. */
type CampoPainel = {
  rotulo: string;
  valor: ReactNode;
  /** Colunas que o campo ocupa na grade de 4 (em telas largas). */
  span?: 1 | 2 | 3 | 4;
  /** Valor ausente ("—", "Sem cargo"...): renderiza apagado. */
  apagado?: boolean;
};

/** Uma coluna da linha compacta das demais opções. */
type ColunaLinha = { principal: ReactNode; secundaria?: ReactNode };

type PainelConteudo = {
  /** Texto pequeno em caixa alta acima do título da faixa. */
  kicker: string;
  titulo: ReactNode;
  subtitulo?: ReactNode;
  campos: CampoPainel[];
};

type SelectorPainelProps<T> = {
  items: T[];
  selectedId: string;
  onSelect: (id: string) => void;
  /** Painel do selecionado: faixa colorida + campos rotulados, sem truncar. Dispensável com `renderCartao`. */
  painel?: (item: T) => PainelConteudo;
  /** Linha compacta de cada opção NÃO selecionada: até 3 colunas. Dispensável com `renderCartao`. */
  linha?: (item: T) => ColunaLinha[];
  /**
   * CARTAO PROPRIO (12/10/2026, só o box 5 usa): desenha o selecionado E cada opção
   * com o MESMO cartão, no lugar do painel e da linha. Quem escolhe, edita, copia, a
   * busca, a lista, o contador, os avisos e o travamento seguem os de sempre — só o
   * desenho de cada item muda. Os boxes 3 e 4 não passam isto e ficam como estão.
   */
  renderCartao?: (
    item: T,
    opcoes: {
      destaque: boolean;
      badge: React.ReactNode;
      onClick?: () => void;
      onCopy?: (event: React.MouseEvent) => void;
      onEdit?: (event: React.MouseEvent) => void;
    }
  ) => React.ReactNode;
  /** Cabeçalho da lista das demais opções ("Outros contatos"...). */
  rotuloOutros: string;
  /** Botões extras na faixa do selecionado (ex.: Copiar dados, Abrir cadastro). */
  acoesDoPainel?: (item: T) => ReactNode;
  onEdit?: (item: T, event: React.MouseEvent) => void;
  onCopy?: (item: T, event: React.MouseEvent) => void;
  /**
   * Classes de cor por item — as MESMAS funções de antes, sem alteração. O
   * selecionado pinta a faixa do painel; os demais pintam a própria linha.
   */
  extraClassNameForItem?: (item: T) => string;
  badgeForItem?: (item: T) => React.ReactNode;
  /** Texto do campo de pesquisa, que aparece acima de MAX_OPCOES_VISIVEIS opções. */
  searchPlaceholder?: string;
  /** Texto extra considerado na busca, além do que o painel e a linha exibem. */
  searchTextForItem?: (item: T) => string;
  /**
   * Travado: mostra só o selecionado, sem a lista para trocar, e com o aviso
   * abaixo. Usado no PEDIDO COMPLEMENTAR, que herda contato, pagador e
   * endereço do principal.
   */
  disabled?: boolean;
  avisoDesabilitado?: string;
};

/**
 * A grade dos campos é dirigida pela LARGURA DO PAINEL (container query), não
 * pela do viewport: com a sidebar aberta a coluna do formulário tem ~780 px
 * mesmo em tela de 1500, e quatro colunas ali quebravam e-mail no meio da
 * palavra. Até 3 colunas — 1 em painel estreito, 2 a partir de 28 rem, 3 a
 * partir de 42 rem. `span` 3 ou 4 é linha inteira.
 */
const SPAN_CLASSE: Record<NonNullable<CampoPainel["span"]>, string> = {
  1: "",
  2: "@md:col-span-2",
  3: "@md:col-span-full",
  4: "@md:col-span-full"
};

/** Rótulo do documento pelo tamanho: 11 dígitos é CPF, o resto é CNPJ. */
function rotuloDoDocumento(documento: string | null | undefined): string {
  return (documento ?? "").replace(/\D/g, "").length === 11 ? "CPF" : "CNPJ";
}

/**
 * Só exibição: o código `vinculo_comercial` (gravado em
 * `clientes_socios.tipo_relacao`) vira texto. O resto passa como está. Quem
 * decide selo lê o `tipoRelacao` cru do cadastro, não este rótulo.
 */
function rotuloDaRelacao(tipoRelacao: string): string {
  return tipoRelacao === "vinculo_comercial" ? "Vínculo comercial" : tipoRelacao;
}

/**
 * Endereço PRINCIPAL de uma lista, em uma linha. Mesma busca de
 * `handleSelectEndereco`: `tipo_endereco === "Principal"` ou `tipo === "principal"`,
 * senão o primeiro da lista.
 */
function enderecoFiscalDe(enderecos: CadastroEndereco[]): string {
  const principal =
    enderecos.find((a) => ((a as { tipo_endereco?: string | null }).tipo_endereco ?? a.tipo ?? "").trim().toLowerCase() === "principal") ??
    enderecos[0];
  if (!principal) return "";
  const logradouro = [principal.endereco, principal.numero].filter(Boolean).join(", ");
  const cidadeUf = [principal.cidade, principal.uf].filter(Boolean).join("/");
  return [
    [logradouro, semTraco(principal.complemento)].filter(Boolean).join(" — "),
    principal.bairro,
    cidadeUf,
    principal.cep ? `CEP ${cepExibicao(principal.cep)}` : ""
  ]
    .filter(Boolean)
    .join(" · ");
}

/** Mesma estratégia do "Copiar endereço" do card 5: clipboard, senão textarea. */
async function copiarParaAreaDeTransferencia(texto: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(texto);
    } else {
      const textArea = document.createElement("textarea");
      textArea.value = texto;
      textArea.style.position = "absolute";
      textArea.style.left = "-999999px";
      document.body.prepend(textArea);
      textArea.select();
      document.execCommand("copy");
      textArea.remove();
    }
    return true;
  } catch {
    return false;
  }
}

function textoDe(valor: ReactNode): string {
  return typeof valor === "string" || typeof valor === "number" ? String(valor) : "";
}

const botaoIconeLinha =
  "p-1.5 rounded-full hover:bg-slate-200/50 text-slate-400 hover:text-slate-600 transition";
const botaoIconeFaixa =
  "inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white/90 transition hover:bg-white/25";

/**
 * SELETOR EM PAINEL — cards 3, 4 e 5 da aba Geral (05/09/2026).
 *
 * Substitui o `SelectorGrid` (grade de cards com três linhas truncadas, que
 * acima de 4 opções virava um combobox escondendo tudo menos o escolhido).
 *
 *   - o item SELECIONADO vira um painel completo, sempre à mostra: faixa com
 *     a cor de antes + campos rotulados no visual do `InfoBox`, sem truncar;
 *   - as demais opções viram linhas compactas, para trocar;
 *   - acima de MAX_OPCOES_VISIVEIS opções a lista ganha busca e rola dentro
 *     do card;
 *   - com uma opção só, fica o painel e nada mais.
 *
 * Só layout. Quem seleciona, grava, valida e avisa continua sendo quem chama:
 * `onSelect`, `onEdit`, `onCopy`, `badgeForItem` e `extraClassNameForItem`
 * são passados como sempre foram, sem alteração.
 */
function SelectorPainel<T extends { id: string }>({
  items,
  selectedId,
  onSelect,
  painel,
  linha,
  renderCartao,
  rotuloOutros,
  acoesDoPainel,
  onEdit,
  onCopy,
  extraClassNameForItem,
  badgeForItem,
  searchPlaceholder,
  searchTextForItem,
  disabled = false,
  avisoDesabilitado
}: SelectorPainelProps<T>) {
  const [busca, setBusca] = useState("");

  const selecionado = items.find((item) => item.id === selectedId) ?? null;
  const outros = items.filter((item) => item.id !== selectedId);
  const comBusca = items.length > MAX_OPCOES_VISIVEIS;

  const termo = busca.trim().toLowerCase();
  const filtrados = termo
    ? outros.filter((item) => {
        const conteudo = painel?.(item);
        const alvo = [
          textoDe(conteudo?.titulo),
          textoDe(conteudo?.subtitulo),
          ...(linha?.(item) ?? []).flatMap((coluna) => [textoDe(coluna.principal), textoDe(coluna.secundaria)]),
          searchTextForItem ? searchTextForItem(item) : ""
        ]
          .join(" ")
          .toLowerCase();
        return termo.split(/\s+/).every((parte) => alvo.includes(parte));
      })
    : outros;

  return (
    <div>
      {selecionado ? (
        renderCartao ? (
          renderCartao(selecionado, {
            destaque: true,
            badge: badgeForItem ? badgeForItem(selecionado) : null,
            onCopy: onCopy ? (event) => onCopy(selecionado, event) : undefined,
            onEdit: onEdit ? (event) => onEdit(selecionado, event) : undefined
          })
        ) : painel ? (
          <PainelSelecionado
            conteudo={painel(selecionado)}
            badge={badgeForItem ? badgeForItem(selecionado) : null}
            acoes={acoesDoPainel ? acoesDoPainel(selecionado) : null}
            extraClass={extraClassNameForItem ? extraClassNameForItem(selecionado) : ""}
            onCopy={onCopy ? (event) => onCopy(selecionado, event) : undefined}
            onEdit={onEdit ? (event) => onEdit(selecionado, event) : undefined}
          />
        ) : null
      ) : (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-4 py-3 text-sm text-slate-500">
          Nenhuma opção selecionada — escolha uma abaixo.
        </div>
      )}

      {disabled && avisoDesabilitado ? (
        <p className="mt-3 rounded-2xl bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-600">
          {avisoDesabilitado}
        </p>
      ) : null}

      {!disabled && outros.length > 0 && (
        <>
          <p className="mb-2 mt-5 text-xs font-bold uppercase tracking-wide text-slate-500">
            {rotuloOutros} <span className="text-slate-400">({outros.length})</span>
          </p>
          {comBusca && (
            <label className="mb-2 flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5">
              <Search className="h-4 w-4 shrink-0 text-[#0f9f9a]" />
              <input
                value={busca}
                onChange={(event) => setBusca(event.target.value)}
                className="w-full bg-transparent text-sm text-slate-900 outline-none"
                placeholder={searchPlaceholder || "Pesquisar..."}
                aria-label={searchPlaceholder || "Pesquisar"}
              />
              {busca && (
                <button
                  type="button"
                  onClick={() => setBusca("")}
                  className="rounded-xl p-1 text-slate-400 transition hover:bg-slate-200 hover:text-slate-600"
                  aria-label="Limpar pesquisa"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </label>
          )}
          <div role="listbox" className={`space-y-2 ${comBusca ? "max-h-72 overflow-y-auto pr-1" : ""}`}>
            {filtrados.length === 0 ? (
              <p className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-500">
                Nenhuma opção encontrada para “{busca.trim()}”.
              </p>
            ) : (
              filtrados.map((item) =>
                renderCartao ? (
                  <Fragment key={item.id}>
                    {renderCartao(item, {
                      destaque: false,
                      badge: badgeForItem ? badgeForItem(item) : null,
                      onClick: () => onSelect(item.id),
                      onCopy: onCopy ? (event) => onCopy(item, event) : undefined,
                      onEdit: onEdit ? (event) => onEdit(item, event) : undefined
                    })}
                  </Fragment>
                ) : (
                  <LinhaOpcao
                    key={item.id}
                    colunas={linha ? linha(item) : []}
                    badge={badgeForItem ? badgeForItem(item) : null}
                    extraClass={extraClassNameForItem ? extraClassNameForItem(item) : ""}
                    onClick={() => onSelect(item.id)}
                    onCopy={onCopy ? (event) => onCopy(item, event) : undefined}
                    onEdit={onEdit ? (event) => onEdit(item, event) : undefined}
                  />
                )
              )
            )}
          </div>
        </>
      )}
    </div>
  );
}

/** Painel do item selecionado: faixa com a cor de antes + campos rotulados. */
function PainelSelecionado({
  conteudo,
  badge,
  acoes,
  extraClass,
  onCopy,
  onEdit
}: {
  conteudo: PainelConteudo;
  badge?: React.ReactNode;
  acoes?: React.ReactNode;
  extraClass?: string;
  onCopy?: (event: React.MouseEvent) => void;
  onEdit?: (event: React.MouseEvent) => void;
}) {
  // A cor vem de `extraClassNameForItem`, a mesma string que pintava o card
  // selecionado. Sem ela, o tom padrão que o SelectorCard usava.
  const faixa = extraClass || "bg-[#24665d] text-[#86e2d5]";
  return (
    <div className="@container overflow-hidden rounded-3xl border border-slate-200 bg-white">
      <div className={`flex items-start gap-3 px-4 py-3 ${faixa}`}>
        <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/20">
          <Check className="h-3.5 w-3.5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold uppercase tracking-wider opacity-85">{conteudo.kicker}</p>
          <div className="flex flex-wrap items-center gap-2">
            <p className="break-words text-base font-bold leading-snug">{conteudo.titulo}</p>
            {badge}
          </div>
          {conteudo.subtitulo ? <p className="mt-0.5 text-xs opacity-85">{conteudo.subtitulo}</p> : null}
        </div>
        {(acoes || onCopy || onEdit) && (
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
            {acoes}
            {onCopy && (
              <button type="button" onClick={onCopy} className={botaoIconeFaixa} title="Copiar endereço" aria-label="Copiar endereço">
                <Copy className="h-3.5 w-3.5" />
              </button>
            )}
            {onEdit && (
              <button type="button" onClick={onEdit} className={botaoIconeFaixa} title="Editar" aria-label="Editar">
                <Edit2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </div>
      <div className="grid grid-cols-1 gap-3 p-4 @md:grid-cols-2 @2xl:grid-cols-3">
        {conteudo.campos.map((campo) => (
          <div key={campo.rotulo} className={`min-w-0 rounded-2xl bg-slate-50 px-4 py-3 ${SPAN_CLASSE[campo.span ?? 1]}`}>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{campo.rotulo}</p>
            <p className={`mt-1 break-words text-sm ${campo.apagado ? "font-medium text-slate-400" : "font-semibold text-slate-900"}`}>
              {campo.valor}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Linha compacta de uma opção não selecionada: rádio + até 3 colunas + ações. */
function LinhaOpcao({
  colunas,
  badge,
  extraClass,
  onClick,
  onCopy,
  onEdit
}: {
  colunas: ColunaLinha[];
  badge?: React.ReactNode;
  extraClass?: string;
  onClick: () => void;
  onCopy?: (event: React.MouseEvent) => void;
  onEdit?: (event: React.MouseEvent) => void;
}) {
  const [primeira, ...demais] = colunas;
  return (
    <div
      role="option"
      aria-selected={false}
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onClick();
        }
      }}
      className={`@container flex cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 text-left transition ${
        extraClass || "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
      }`}
    >
      <span className="h-4 w-4 shrink-0 rounded-full border-2 border-slate-300 bg-white" aria-hidden="true" />
      <div className="grid min-w-0 flex-1 grid-cols-1 items-center gap-x-3 gap-y-1 @lg:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate text-sm font-semibold">{primeira?.principal}</p>
            {badge}
          </div>
          {primeira?.secundaria ? <p className="truncate text-xs opacity-70">{primeira.secundaria}</p> : null}
        </div>
        {demais.map((coluna, indice) => (
          <div key={indice} className="min-w-0">
            <p className="truncate text-sm">{coluna.principal}</p>
            {coluna.secundaria ? <p className="truncate text-xs opacity-70">{coluna.secundaria}</p> : null}
          </div>
        ))}
      </div>
      {(onCopy || onEdit) && (
        <div className="flex shrink-0 items-center">
          {onCopy && (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onCopy(event);
              }}
              className={botaoIconeLinha}
              title="Copiar endereço"
              aria-label="Copiar endereço"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
          )}
          {onEdit && (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onEdit(event);
              }}
              className={`ml-1 ${botaoIconeLinha}`}
              title="Editar"
              aria-label="Editar"
            >
              <Edit2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function ResumoValores({
  resumo,
  bonusPercent,
  destino
}: {
  resumo: ReturnType<typeof calculateResumo>;
  bonusPercent: number;
  destino: DestinoDoResumo | null;
}) {
  const rows = [
    ["Subtotal bruto", formatCurrency(resumo.subtotalBrutoProdutos)],
    [`Tabela especial do cliente aplicada${bonusPercent > 0 ? ` (-${bonusPercent}%)` : ""}`, `-${formatCurrency(resumo.acrescimoBonus)}`],
    ["Subtotal produtos", formatCurrency(resumo.subtotalProdutos)],
    ["Desconto geral", `-${formatCurrency(resumo.descontoGeral)}`],
    ["Frete escolhido", formatCurrency(resumo.frete)],
    ["Peso total", formatWeightFromGrams(resumo.pesoTotal)]
  ];
  return (
    <div className="space-y-3">
      {/*
        Destino da entrega, no topo do resumo. Fica aqui, e não entre as linhas
        de valor, por dois motivos: ocupa a largura inteira sem espremer os
        números da coluna de 380px, e é o contexto da linha "Frete escolhido"
        logo abaixo — é por este endereço que o frete foi cotado. Só leitura: a
        escolha continua na aba Geral.
      */}
      <div className="rounded-2xl bg-slate-50 px-3 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Entrega em
          </span>
          {destino?.rotulo ? (
            <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-600">
              {destino.rotulo}
            </span>
          ) : null}
        </div>
        {destino ? (
          <p className="mt-1 text-sm font-semibold text-slate-900">
            {destino.cidadeUf || "Cidade não informada"}
            {destino.cep ? (
              <span className="font-normal text-slate-500"> · CEP {destino.cep}</span>
            ) : null}
          </p>
        ) : (
          <p className="mt-1 text-sm font-semibold text-amber-700">
            Nenhum endereço escolhido — sem ele não há para onde cotar o frete.
          </p>
        )}
      </div>
      {rows.map(([label, value]) => {
        const isDiscount = value.startsWith("-");
        const valueClass = isDiscount ? "text-teal-600 font-medium" : "text-slate-900";
        return (
          <div key={label} className="flex items-center justify-between gap-3 text-sm">
            <span className="text-slate-500">{label}</span>
            <strong className={`text-right ${valueClass}`}>{value}</strong>
          </div>
        );
      })}
      <div className="border-t border-slate-200 pt-3">
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm font-semibold text-slate-600">Total final</span>
          <strong className="text-xl text-[#0b2f4a] font-extrabold">{formatCurrency(resumo.valorTotal)}</strong>
        </div>
      </div>
    </div>
  );
}

export function FormSection({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return <section className="rounded-3xl border border-[#d7e5e8] bg-white p-5 shadow-sm"><div className="mb-5"><h2 className="text-lg font-semibold text-slate-950">{title}</h2><p className="mt-1 text-sm text-slate-500">{description}</p></div>{children}</section>;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block space-y-2"><span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</span>{children}</label>;
}

/**
 * O dropdown de transportadora da aba Fretes — o mesmo em FOB e em CIF
 * (23/09/2026). Saiu do bloco FOB sem mudar marcação nem rótulo; quem decide o
 * que a escolha faz é o `onChange` de cada modalidade.
 */
function SelectTransportadora({
  value,
  transportadoras,
  disabled,
  onChange
}: {
  value: number | null | undefined;
  transportadoras: { id_cliente: number; nome: string | null; fantasia: string | null }[];
  disabled: boolean;
  onChange: (idTransportadora: number | null) => void;
}) {
  return (
    <select
      value={value ?? ""}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
      className={`${inputClass} flex-1 disabled:cursor-not-allowed disabled:opacity-60`}
    >
      <option value="">— escolha a transportadora —</option>
      {transportadoras.map((t) => (
        <option key={t.id_cliente} value={t.id_cliente}>
          {/* 39975 e 663 aparecem como "Correios" (11/11/2026); o nome fiscal fica na NF-e. */}
          {nomeTransportadoraCadastro(t)}
        </option>
      ))}
    </select>
  );
}

function InfoBox({ label, value }: { label: string; value: string }) {
  return <div className="rounded-2xl bg-slate-50 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p><p className="mt-1 text-sm font-semibold text-slate-900">{value}</p></div>;
}

function ContactModal({ draft, onChange, onClose, onSave }: { draft: ContactDraft; onChange: (draft: ContactDraft) => void; onClose: () => void; onSave: () => void }) {
  // O botão nasce desabilitado: o nome do contato vai impresso na proposta que
  // o cliente recebe, então deixar passar em branco é defeito visível para
  // fora. Bloquear na tela evita depender só do aviso depois do clique.
  const nomeVazio = !draft.nome.trim();
  const whatsappVazio = !draft.whatsapp.trim();

  return (
    <Modal title="Adicionar novo contato" onClose={onClose} onSave={onSave} saveDisabled={nomeVazio || whatsappVazio}>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Nome *">
          <input value={draft.nome} onChange={(event) => onChange({ ...draft, nome: event.target.value })} className={inputClass} />
          {nomeVazio ? <p className="text-xs text-amber-700">Obrigatório — é o nome que aparece na proposta enviada ao cliente.</p> : null}
        </Field>
        {/* Lista fechada: Comprador, Financeiro ou vazio (lib/cargo-contato). */}
        <Field label="Cargo"><CampoCargoContato value={draft.cargo} onChange={(cargo) => onChange({ ...draft, cargo })} className={inputClass} /></Field>
        <Field label="WhatsApp *">
          <input value={draft.whatsapp} onChange={(event) => onChange({ ...draft, whatsapp: event.target.value })} className={inputClass} />
          {whatsappVazio ? <p className="text-xs text-amber-700">Obrigatório.</p> : null}
        </Field>
        <Field label="E-mail"><input value={draft.email} onChange={(event) => onChange({ ...draft, email: event.target.value })} className={inputClass} /></Field>
      </div>
    </Modal>
  );
}

function AddressModal({ draft, onChange, onClose, onSave, isSaving, mode = "create", outrosPedidosEmAberto = null }: { draft: AddressDraft; onChange: (draft: AddressDraft) => void; onClose: () => void; onSave: () => void; isSaving?: boolean; mode?: "create" | "edit"; outrosPedidosEmAberto?: number | null }) {
  const { showToast } = useAppToast();
  const [isCepLoading, setIsCepLoading] = useState(false);
  const cleanCep = (draft.cep || "").replace(/\D/g, "");
  /**
   * CEP COM QUE O MODAL ABRIU (19/09/2026).
   *
   * Abrir o lapis num endereco ja preenchido disparava o ViaCEP na hora e
   * reescrevia logradouro, bairro, cidade e UF com a grafia dele — o endereco
   * mudava sem ninguem pedir, so por ter sido aberto. A consulta agora espera o
   * usuario ALTERAR o CEP. Digitar de volta o mesmo CEP nao consulta: nada
   * mudou. O modal e montado do zero a cada abertura, entao este valor inicial
   * e sempre o do endereco que acabou de abrir.
   */
  const cepDeAbertura = useRef(cleanCep);
  /**
   * CEP que acabou de chegar pela consulta do CNPJ. A busca do ViaCEP abaixo
   * dispara em QUALQUER troca de CEP e reescreveria logradouro, bairro, cidade e
   * UF com a grafia dela, por cima do que a Receita acabou de devolver. Vale uma
   * vez so: a proxima troca de CEP, digitada, busca no ViaCEP como sempre.
   */
  const cepDaConsulta = useRef<string | null>(null);

  useEffect(() => {
    // Igual ao que abriu: o usuário não alterou nada, não há o que consultar.
    if (cleanCep === cepDeAbertura.current) return;
    if (cepDaConsulta.current !== null) {
      const veioDaConsulta = cepDaConsulta.current === cleanCep;
      cepDaConsulta.current = null;
      if (veioDaConsulta) return;
    }
    if (cleanCep.length === 8 && !isCepLoading) {
      setIsCepLoading(true);
      fetch(`https://viacep.com.br/ws/${cleanCep}/json/`)
        .then((res) => res.json())
        .then((data) => {
          if (!data.erro) {
            onChange({
              ...draft,
              endereco: data.logradouro || draft.endereco,
              bairro: data.bairro || draft.bairro,
              cidade: data.localidade || draft.cidade,
              uf: data.uf || draft.uf
            });
          } else {
            showToast({ type: "warning", title: "CEP não encontrado", description: "O CEP informado não retornou dados no ViaCEP." });
          }
        })
        .catch(() => {
          showToast({ type: "error", title: "Falha na busca", description: "Ocorreu um erro ao consultar o CEP." });
        })
        .finally(() => setIsCepLoading(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cleanCep]);


  const cepMask = (value: string) => {
    const v = value.replace(/\D/g, "");
    return v.replace(/^(\d{5})(\d)/, "$1-$2").slice(0, 9);
  };

  /**
   * O que a consulta do documento devolve, aplicado no rascunho.
   *
   * CNPJ SOBRESCREVE O ENDERECO — decisao do dono. Quem clica em Validar esta
   * pedindo os dados da Receita; manter o que estava digitado seria guardar o
   * palpite e jogar fora a fonte. O CPF continua mexendo so no nome.
   *
   * Uma unica escrita no rascunho: o modal e controlado pela pagina, e dois
   * `onChange` seguidos sobre o mesmo `draft` perderiam o primeiro.
   */
  function aplicarValidacao(resultado: ResultadoValidacaoRecebedor) {
    const base = { ...draft, recebedor: resultado.nome, ieRecebedor: resultado.insEstadual || draft.ieRecebedor };
    if (!resultado.endereco) {
      onChange(base);
      return;
    }

    const cepConsultado = (resultado.endereco.cep || "").replace(/\D/g, "");
    if (cepConsultado && cepConsultado !== cleanCep) cepDaConsulta.current = cepConsultado;

    onChange({
      ...base,
      cep: resultado.endereco.cep || base.cep,
      endereco: resultado.endereco.endereco || base.endereco,
      numero: resultado.endereco.numero || base.numero,
      complemento: resultado.endereco.complemento || base.complemento,
      bairro: resultado.endereco.bairro || base.bairro,
      cidade: resultado.endereco.cidade || base.cidade,
      uf: resultado.endereco.uf || base.uf
    });
  }


  return (
    <Modal title={mode === "create" ? "Adicionar novo endereço" : "Editar endereço"} onClose={onClose} onSave={onSave} saveLabel={isSaving ? "Salvando..." : (mode === "edit" ? "Salvar" : "Adicionar")}>
      {/*
        ENDERECO COMPARTILHADO. Informativo: nao trava o Salvar, so conta o que
        a tela sabe e quem atende nao tem como adivinhar. Fica em silencio
        enquanto conta (`null`) e quando nao ha outro uso.
      */}
      {/*
        PRINCIPAL ABERTO PARA EDICAO (09/10/2026): o Salvar nao altera o
        principal, cria um endereco de entrega. O aviso diz isso antes do clique.
      */}
      {mode === "edit" && draft.tipo === "principal" ? (
        <div className="mb-4 flex gap-3 rounded-2xl border border-sky-200 bg-sky-50 p-4">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-sky-600" />
          <p className="text-sm text-sky-900">
            <span className="font-semibold">Este é o endereço principal do cliente, o que sai na nota fiscal.</span>{" "}
            O que você alterar aqui será salvo como um novo endereço de entrega deste pedido. O principal não muda: ele só se altera no cadastro do cliente.
          </p>
        </div>
      ) : null}
      {mode === "edit" && draft.tipo !== "principal" && (outrosPedidosEmAberto ?? 0) > 0 ? (
        <div className="mb-4 flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <p className="text-sm text-amber-900">
            <span className="font-semibold">
              Este endereço é usado em {outrosPedidosEmAberto}{" "}
              {outrosPedidosEmAberto === 1 ? "outro pedido ou orçamento em aberto" : "outros pedidos ou orçamentos em aberto"}.
            </span>{" "}
            O que você alterar aqui vale só para este pedido e será salvo como outro endereço de entrega.
          </p>
        </div>
      ) : null}
      <div className="grid gap-3 md:grid-cols-2">
        {/* O documento vem primeiro: e por ele que o resto se preenche. */}
        <DocumentoRecebedorFields
          documento={draft.cpfRecebedor || ""}
          onDocumentoChange={(valor) => onChange({ ...draft, cpfRecebedor: valor })}
          ie={draft.ieRecebedor || ""}
          onIeChange={(valor) => onChange({ ...draft, ieRecebedor: valor })}
          onValidado={aplicarValidacao}
          inputClassName={inputClass}
        />
        <Field label="Nome / Razão Social do Recebedor">
          <input value={draft.recebedor || ""} onChange={(event) => onChange({ ...draft, recebedor: event.target.value })} className={inputClass} placeholder="Nome completo ou razão social" />
        </Field>
        <Field label={isCepLoading ? "CEP (Buscando...)" : "CEP"}>
          <input value={cepMask(draft.cep || "")} onChange={(event) => onChange({ ...draft, cep: event.target.value })} className={inputClass} placeholder="00000-000" disabled={isCepLoading} />
        </Field>
        <Field label="Tipo">
          {/*
            PRINCIPAL SO NASCE NA TELA DE CLIENTES (17/09/2026).
            Endereco novo ou nao principal: so Entrega, Cobranca e Fiscal — o
            modal nao cria principal. Principal aberto para edicao: o TIPO fica
            travado. Tirar a opcao sem travar mostraria "Entrega" com o rascunho
            ainda principal, e um toque no drop reclassificaria o unico principal
            do cliente, que e o da NF-e e da etiqueta. `draft.tipo` chega sempre
            em minusculo (mapper do cadastro e servico de orcamentos).
          */}
          <select
            value={draft.tipo}
            onChange={(event) => onChange({ ...draft, tipo: event.target.value as CadastroEndereco["tipo"] })}
            disabled={draft.tipo === "principal"}
            title={draft.tipo === "principal" ? "Endereço principal: o tipo só muda na tela de Clientes." : undefined}
            className={draft.tipo === "principal" ? `${inputClass} bg-slate-100 text-slate-500 cursor-not-allowed` : inputClass}
          >
            {draft.tipo === "principal" ? (
              <option value="principal">Principal</option>
            ) : (
              <>
                <option value="entrega">Entrega</option>
                <option value="cobranca">Cobrança</option>
                <option value="fiscal">Fiscal</option>
              </>
            )}
          </select>
        </Field>
        <Field label="Logradouro"><input value={draft.endereco} onChange={(event) => onChange({ ...draft, endereco: event.target.value })} className={inputClass} disabled={isCepLoading} /></Field>
        <Field label="Número"><input value={draft.numero} onChange={(event) => onChange({ ...draft, numero: event.target.value })} className={inputClass} /></Field>
        {/* Mesmo limite do cadastro de cliente: 60 e o do complemento no layout
            da NF-e, e acima disso a Focus recusa a nota. O valor ja gravado maior
            nao e cortado; o contador fica vermelho para avisar. */}
        <Field label="Complemento"><input value={draft.complemento ?? ""} onChange={(event) => onChange({ ...draft, complemento: event.target.value })} className={inputClass} maxLength={60} /><span className={`block text-right text-xs ${(draft.complemento ?? "").length > 60 ? "font-semibold text-rose-600" : "text-slate-500"}`}>{(draft.complemento ?? "").length}/60</span></Field>
        <Field label="Bairro"><input value={draft.bairro} onChange={(event) => onChange({ ...draft, bairro: event.target.value })} className={inputClass} disabled={isCepLoading} /></Field>
        <Field label="Cidade"><input value={draft.cidade} onChange={(event) => onChange({ ...draft, cidade: event.target.value })} className={inputClass} disabled={isCepLoading} /></Field>
        <Field label="UF"><input value={draft.uf} onChange={(event) => onChange({ ...draft, uf: event.target.value.toUpperCase() })} className={inputClass} maxLength={2} disabled={isCepLoading} /></Field>
      </div>
    </Modal>
  );
}

function Modal({ title, children, onClose, onSave, saveLabel = "Adicionar", saveDisabled = false }: { title: string; children: ReactNode; onClose: () => void; onSave: () => void; saveLabel?: string; saveDisabled?: boolean }) {
  return (
    <div className="fixed inset-0 z-[70] bg-slate-950/50 p-4" role="dialog" aria-modal="true">
      <div className="mx-auto mt-8 max-w-3xl rounded-3xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 p-5"><h2 className="text-lg font-semibold text-slate-950">{title}</h2><button type="button" onClick={onClose} className="rounded-2xl bg-slate-100 p-2 text-slate-700"><X className="h-5 w-5" /></button></div>
        <div className="p-5">{children}</div>
        <div className="flex flex-col gap-2 border-t border-slate-100 p-5 sm:flex-row sm:justify-end"><button type="button" onClick={onClose} className="rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700">Cancelar</button><button type="button" onClick={onSave} disabled={saveDisabled} className="rounded-2xl bg-[#0b2f4a] px-5 py-3 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:bg-slate-300">{saveLabel}</button></div>
      </div>
    </div>
  );
}

function ArtesBlockModal({
  erros,
  onClose
}: {
  erros: { nome: string; faltam: string[] }[];
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[70] bg-slate-950/50 p-4 flex items-center justify-center" role="dialog" aria-modal="true">
      <div className="w-full max-w-md rounded-3xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 p-5">
          <h2 className="text-lg font-semibold text-slate-950">Modelos incompletos</h2>
          <button type="button" onClick={onClose} className="rounded-2xl bg-slate-100 p-2 text-slate-700 hover:bg-slate-200">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-5">
          <p className="text-sm text-slate-700 mb-4">Antes de acessar Artes, complete os modelos do Pedido.</p>
          <ul className="space-y-2">
            {erros.map((err, i) => (
              <li key={i} className="text-sm">
                <span className="font-semibold text-slate-900">• {err.nome}:</span> <span className="text-slate-600">{err.faltam.join(", ")}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="flex justify-end border-t border-slate-100 p-5">
          <button type="button" onClick={onClose} className="rounded-2xl bg-[#0b2f4a] px-6 py-3 text-sm font-semibold text-white hover:bg-[#0b2f4a]/90">
            Entendi
          </button>
        </div>
      </div>
    </div>
  );
}

function UnsavedChangesModal({
  onSaveAndExit,
  onExitWithoutSaving,
  onContinueEditing,
  isSaving,
  hideExitWithoutSaving,
  title = "Existem alterações não salvas",
  description = "Você fez alterações nesta proposta. Deseja salvar antes de sair?",
  saveLabel = "Salvar e sair"
}: {
  onSaveAndExit: () => void;
  onExitWithoutSaving: () => void;
  onContinueEditing: () => void;
  isSaving: boolean;
  hideExitWithoutSaving?: boolean;
  title?: string;
  description?: string;
  saveLabel?: string;
}) {
  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="unsaved-modal-title"
    >
      <div className="w-full max-w-md rounded-3xl bg-white shadow-2xl">
        <div className="p-6">
          <h2 id="unsaved-modal-title" className="text-lg font-semibold text-slate-950">
            {title}
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            {description}
          </p>
        </div>
        <div className="flex flex-col gap-2 border-t border-slate-100 p-5 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onContinueEditing}
            className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Continuar editando
          </button>
          {!hideExitWithoutSaving && (
            <button
              type="button"
              onClick={onExitWithoutSaving}
              className="rounded-2xl border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50"
            >
              Sair sem salvar
            </button>
          )}
          <button
            type="button"
            onClick={onSaveAndExit}
            disabled={isSaving}
            className="rounded-2xl bg-[#0b2f4a] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#123f61] disabled:opacity-60"
          >
            {isSaving ? "Salvando..." : saveLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

function createInitialState(proposta?: Proposta): PropostaFormState {

  const cliente = proposta?.cliente;
  const endereco = proposta?.enderecoEntrega;
  const isAvulso = proposta?.is_avulso ?? false;
  const clienteNaoCadastrado = proposta?.clienteNaoCadastrado ?? (cliente ? (cliente.idCliente === null || cliente.idCliente === undefined || Number(cliente.idCliente) === 0) : false);

  let fretes = proposta?.fretes ?? (endereco ? createFretesMock(endereco, proposta?.id_int ?? 0, proposta?.resumo.pesoTotal ?? 0) : []);
  // Sem o card "Retirada Local" acrescentado aqui (14/09/2026): ele duplicava
  // o botao RETIRA da barra de modalidade. A linha de retirada que ja esta
  // gravada em `cotacao_frete` continua chegando por `proposta.fretes`, entao
  // proposta que escolheu retirada segue exibindo a propria escolha.
  let chosenFrete = fretes.find((f) => f.escolhido) || fretes[0];

  if (isAvulso) {
    const singleManual = chosenFrete ? {
      ...chosenFrete,
      id: "frete_manual_unico",
      escolhido: true
    } : {
      id: "frete_manual_unico",
      id_int: proposta?.id_int ?? 0,
      transportadora: "Frete Manual",
      servico: "",
      valor: proposta?.resumo.frete ?? 0,
      prazo: "A combinar",
      observacao: "Cadastro manual",
      escolhido: true,
      pesoUsado: 0
    };
    fretes = [singleManual];
    chosenFrete = singleManual;
  }

  return {
    id_int: proposta?.id_int ? proposta.id_int.toString() : "NOVO",
    empresa: proposta?.empresa ?? "Ideal Grafica",
    vendedor: proposta?.vendedor ?? (cliente ? getClienteVendedorPadrao(cliente) : ""),
    status: proposta?.status ?? "NOVO",
    clienteId: clienteNaoCadastrado ? "" : (cliente ? cliente.idCliente.toString() : ""),
    contatoId: clienteNaoCadastrado
      ? ""
      : proposta
        ? contatosDaEdicao(proposta.cliente.contatos ?? [], proposta.contato?.id ?? "", proposta.contatoGravado, proposta.id_int).contatoId
        : (primeiroContatoAtivo(cliente?.contatos ?? [])?.id ?? ""),
    enderecoId: clienteNaoCadastrado ? "" : (endereco?.id ?? (
      cliente?.enderecos?.find(e => e.tipo === "entrega")?.id || 
      cliente?.enderecos?.find(e => e.tipo === "principal")?.id || 
      cliente?.enderecos?.[0]?.id || ""
    )),
    compradorId: (() => {
      if (clienteNaoCadastrado) return "";
      // Default: the client itself is the faturado (use cliente.id UUID)
      const clienteSelfId = cliente?.id ? cliente.id.toString() : "";
      if (!proposta?.id_faturado) return clienteSelfId;
      // If id_faturado matches the client's own idCliente → client is faturado
      if (proposta.id_faturado === Number(cliente?.idCliente)) return clienteSelfId;
      // Otherwise find the vinculo where idClienteRelacionado === id_faturado
      const vinculo = cliente?.vinculosComerciais?.find(
        (v) => v.idClienteRelacionado === proposta.id_faturado
      );
      return vinculo?.id ?? clienteSelfId;
    })(),
    // Recalcular b\u00f4nus do cliente em cada item ao inicializar o formul\u00e1rio de edi\u00e7\u00e3o.
    // Garante que acrescimoBonus e subtotal est\u00e3o corretos
    // mesmo que o banco tenha gravado o valor_sub_total bruto (sem b\u00f4nus) em propostas antigas.
    // O recalculo \u00e9 idempotente: se o service j\u00e1 recalculou na carga, o resultado \u00e9 id\u00eantico.
    itens: (() => {
      const rawItens = proposta?.itens ?? [];
      if (!cliente || rawItens.length === 0) return rawItens;
      const bp = bonusDoFormulario(proposta, cliente);
      if (bp <= 0) return rawItens;
      return rawItens.map((item) => {
        const totals = calculateItemSubtotal(item, bp);
        return { ...item, ...totals };
      });
    })(),
    deletedProdutoPropostaIds: [],
    pedidosModelos: [],
    fretes,
    freteEscolhidoId: isAvulso ? "frete_manual_unico" : (proposta?.freteEscolhidoId ?? fretes.find((frete) => frete.escolhido)?.id ?? fretes[0]?.id ?? ""),
    // CIF é o caso padrão — cerca de 95% dos pedidos saem por conta da empresa.
    // Nascer nula fazia a modalidade depender de alguém lembrar de declarar, e
    // ninguém lembrava: 8.238 propostas sem modalidade e ZERO pedidos CIF no
    // banco desde que a coluna existe (18/08/2026). RETIRA e FOB continuam
    // disponíveis como escolha explícita na aba Fretes.
    //
    // Só vale para proposta NOVA. Proposta existente mantém o que está gravado,
    // inclusive nulo: reabrir um pedido antigo não pode declarar por ele uma
    // modalidade que o vendedor nunca escolheu. A distinção por `proposta` é
    // segura porque o `OrcamentoFormLoader` só monta este formulário depois de
    // a proposta carregar — em edição ela nunca chega indefinida aqui.
    //
    // Não muda cálculo nenhum: `valorFreteEfetivo` e `aplicarModalidadeNosFretes`
    // só agem em FOB e em RETIRA, e `nomeTransporteEfetivo` devolve o serviço
    // cotado para tudo que não é FOB. CIF e nulo produzem exatamente o mesmo
    // dinheiro e o mesmo rótulo — quem zera o frete é FOB e RETIRA, nunca CIF.
    modalidadeFrete: proposta ? (proposta.modalidadeFrete ?? null) : "CIF",
    // Sem default: proposta nova nasce SEM categoria, e proposta antiga sem
    // coluna gravada tambem. "Nao escolheu" nao vira "escolheu retirada".
    transporteCategoria: proposta?.transporteCategoria ?? null,
    // A declaracao do usuario volta do banco: sem isto, reabrir a proposta e
    // salvar de novo gravaria null por cima do que ele ja tinha declarado.
    categoriaFreteDeclarada: proposta?.categoriaFrete ?? null,
    idTransportadoraCliente: proposta?.idTransportadoraCliente ?? null,
    idIntPedidoPrincipal: proposta?.idIntPedidoPrincipal ?? null,
    descontoGeralTipo: proposta?.descontoGeralTipo ?? "VALOR",
    descontoGeralValor: proposta?.descontoGeralValor ? proposta.descontoGeralValor.toString() : "0",
    formaPagamento: proposta?.formaPagamento ?? "Pix a vista 3 dias",
    observacoes: proposta?.observacoes ?? "",
    obsTecnica: proposta?.obsTecnica ?? "",
    obsEntrega: proposta?.obsEntrega ?? "",
    obsNotaFiscal: proposta?.obsNotaFiscal ?? "",
    isAvulso,
    valorProdutosManual: isAvulso ? formatCurrencyWithoutPrefix(proposta?.resumo.subtotalProdutos ?? 0) : "",
    valorFreteManual: isAvulso ? formatCurrencyWithoutPrefix(proposta?.resumo.frete ?? 0) : "",
    observacoesFreteManual: isAvulso ? (chosenFrete?.transportadora ?? "Frete Manual") : "",
    clienteNaoCadastrado,
    nomeClienteLivre: clienteNaoCadastrado ? (cliente?.nome ?? "") : "",
    cepLivre: clienteNaoCadastrado ? (endereco?.cep ?? "") : "",
    cidadeLivre: clienteNaoCadastrado ? (endereco?.cidade ?? "") : "",
    ufLivre: clienteNaoCadastrado ? (endereco?.uf ?? "") : ""
  };
}
