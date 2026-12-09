"use client";

import { eCreditoBloqueado } from "./lib/e-credito-botao";
import { mensagemPermissaoCombinado, permissoesDoPagamentoCombinado } from "./lib/permissoes-pagamento-combinado";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CreditCard, Gift, Landmark, QrCode, ReceiptText, Repeat, RotateCcw, X, Copy, SlidersHorizontal, Check, Wallet } from "lucide-react";
import { useAppToast } from "@/components/common/AppToast";
import { useAuth } from "@/features/auth/AuthProvider";
import { hasPermissao } from "@/features/auth/usuarios.service";
import { getSaldoCredito, getSaldoContaCorrente } from "@/features/cobrancas/services/movimento-credito.service";
import { listPendenciasUtilizaveis, type ContaCorrentePendencia } from "@/features/cobrancas/services/conta-corrente.service";
import { StatusBadge } from "@/components/common/StatusBadge";
import { useCobrancas } from "@/features/cobrancas/CobrancasProvider";
import { Field, PanelCard, inputClass, InfoBox } from "@/features/cobrancas/form-ui";
import { FaturadoComEntradaCampos, lerValorDigitado } from "@/features/cobrancas/FaturadoComEntradaCampos";
import { dividirFaturadoComEntrada, type FormaDaEntrada } from "@/features/cobrancas/lib/faturado-com-entrada";
import { centavosDoValor } from "@/features/orcamentos/lib/total-no-centavo";
import type { Cobranca, CobrancaTipo, CriarCobrancaFormValues, CreditAnalysisResult, ModeloCobranca } from "@/features/cobrancas/types";
import type { Proposta } from "@/features/orcamentos/types";
import { CobrancaDetail } from "@/features/cobrancas/CobrancaDetail";
import { CancelCobrancaModal } from "./CancelCobrancaModal";
import { RegistrarDevolucaoModal } from "./RegistrarDevolucaoModal";
import { cobrancaAceitaDevolucao, podeRegistrarDevolucao } from "./lib/devolucao-pagamento";
import { CorrigirTelefonePagadorModal } from "./CorrigirTelefonePagadorModal";
import { getSupabaseClient } from "@/lib/supabase/client";
import { fetchComSessao, obterAccessToken, SessaoExpiradaError } from "@/lib/supabase/sessao";
import { resolverTelefonePagador } from "@/lib/telefone/telefone-br";
import { rotuloDaCobrancaForaDaProposta, semCobrancaDeReenvio } from "@/features/cobrancas/lib/cobranca-reenvio";
import { DiferencaFreteReenvioBox } from "@/features/cobrancas/DiferencaFreteReenvioBox";
import { DiferencaFreteTrocaBox } from "@/features/cobrancas/DiferencaFreteTrocaBox";
import { lerContatoDaCobranca, MENSAGEM_PAGADOR_SEM_EMAIL } from "@/features/cobrancas/lib/contato-da-cobranca";
import { baixarBoletoComNome, salvarArquivoNoNavegador } from "@/features/cobrancas/services/baixar-boleto";
import {
  ROTULO_SISTEMA_ANTIGO,
  checkboxInicialSistemaAntigo,
  gravarMarcaSistemaAntigo,
  lerMarcaSistemaAntigo,
  osIdealDaCobranca,
  validarOsIdeal
} from "@/features/cobrancas/lib/sistema-antigo";
import {
  getLiberacaoPedidoLabel,
  getLiberacaoPedidoStatus,
  getLiberacaoPedidoTone,
  getSituacaoFinanceiraPropostaLabel,
  isCreditoPendente,
  isPropostaLiberadaParaPedido,
  EMPRESAS_RECEBEDORAS_FIXAS,
  cobrancaTemLinkExterno,
  resolverEmpresaRecebedora,
  roundMoney
} from "@/features/cobrancas/cobrancas-utils";
import { formatCurrency } from "@/lib/formatters/currency";
import {
  recusaDoTipoNoPedido,
  tipoApareceNoPedido,
  type ContextoRetrabalhoDoPedido
} from "@/features/cobrancas/lib/tipo-x-retrabalho";
import { lerContextoRetrabalhoDoPedido } from "@/features/cobrancas/services/tipo-x-retrabalho.service";
import { MENSAGEM_PEDIDO_ENTREGUE, statusEhEntregue } from "@/features/orcamentos/services/pedido-entregue";
import {
  criarCobrancaInitialValues,
  getCobrancaTipoLabel,
  getMensagemTipoIndisponivel,
  isTipoDisponivelParaEmpresa
} from "@/lib/mocks/pagamentos.mock";
import { SELO_PIX_EM_PREPARACAO, pixEmPreparacao } from "@/features/cobrancas/lib/pix-em-preparacao";
import { EMPRESA_CARTAO_ASAAS as EMPRESA_CARTAO_ASAAS_LIB, empresaTemCartaoC6 } from "@/features/cobrancas/lib/cartao-biro";

type PropostaCobrancaPanelProps = {
  proposta: Proposta;
  isModalOpen?: boolean;
  onOpenModal?: () => void;
  onCloseModal?: () => void;
  defaultModalOpen?: boolean;
  onlyModal?: boolean;
  onSavePropostaRequest?: () => Promise<boolean>;
  onRefreshProposta?: () => void;
  onPagamentoIntegralConcluido?: () => void;
  /** Motivo que impede cobrança nova (ex.: pedido entregue). Com ele, "Gerar cobrança" fica desabilitado. */
  bloqueioNovaCobranca?: string | null;
};

function getInitialEmpresaFromProposta(proposta: Proposta): { id_empresa: number; empresa: string } {
  // A regra e a PRECEDÊNCIA vivem em cobrancas-utils, no módulo que já é dono do
  // vocabulário de empresa: proposta > padrão do cliente > default. Aqui fica só
  // a adaptação para o formato do formulário.
  //
  // A ordem estava invertida: o padrão do cliente resolvia e RETORNAVA antes de
  // `proposta.empresa` ser consultada, então uma proposta da Birô abria o modal
  // na Gráfica sempre que o cliente tivesse empresa padrão gravada — que é a
  // esmagadora maioria dos cadastros.
  const escolhida = resolverEmpresaRecebedora(proposta.empresa, proposta.cliente?.empresaPadrao);
  return { id_empresa: escolhida.id, empresa: escolhida.nome };
}

/**
 * Rótulo da modalidade. Cartão padrão e Cartão Asas compartilham o mesmo
 * tipo_cobranca (CARD_PARCELADO), então o fluxo é o que os distingue na tela.
 * O rótulo entra na descrição gravada e é o marcador usado para reaproveitar a
 * cobrança em nova tentativa.
 */
function getRotuloModalidade(tipo: CobrancaTipo, fluxoCartao?: "PADRAO" | "ASAS"): string {
  if (tipo === "CARD_PARCELADO" && fluxoCartao === "ASAS") {
    return "Cartão Asas";
  }
  return getCobrancaTipoLabel(tipo);
}

/**
 * Empresa recebedora habilitada para o Cartão Asaas: IDEAL GRÁFICA EXPRESSA
 * EIRELI. Comparação sempre por ID — nunca por nome da empresa.
 * Cartão C6: Ideal e E3; a Birô só com a chave CARTAO_BIRO (lib/cartao-biro).
 */
const EMPRESA_CARTAO_ASAAS = EMPRESA_CARTAO_ASAAS_LIB;

/**
 * Rótulo exibido na tela. Difere de `getRotuloModalidade` de propósito: aquele
 * é o marcador gravado na descrição (`MARCADOR_CARTAO_ASAS`) e casa cobranças
 * já existentes — mudar o texto dele quebraria esse pareamento.
 */
function getRotuloModalidadeExibicao(tipo: CobrancaTipo, fluxoCartao?: "PADRAO" | "ASAS"): string {
  if (tipo === "CARD_PARCELADO" && fluxoCartao === "ASAS") {
    return "Cartão Asaas";
  }
  return getRotuloModalidade(tipo, fluxoCartao);
}

/**
 * Modalidades que mandam o telefone do pagador para o provedor: cartão (C6 e
 * Asaas, ambos `CARD_PARCELADO`) e boleto. PIX e faturado não entram.
 *
 * No checkout do C6 os dados do pagador ficam BLOQUEADOS na tela — telefone
 * errado deixa o cliente sem conseguir pagar, e o vendedor só descobre quando
 * ele reclama. Por isso o gate é aqui, antes de a cobrança existir.
 */
function exigeTelefoneValido(tipo: CobrancaTipo): boolean {
  return tipo === "CARD_PARCELADO" || tipo === "BOLETO";
}

/**
 * Cartão exige CELULAR, não só telefone válido: o campo do checkout do provedor
 * é "Celular" e recusa fixo na tela, mesmo o fixo passando no regex da API.
 * Boleto segue aceitando fixo — lá o telefone não passa por tela de validação.
 */
function exigeCelular(tipo: CobrancaTipo): boolean {
  return tipo === "CARD_PARCELADO";
}

/**
 * Modalidades que a criação REAL (`source === "supabase"`) já sabe gravar.
 *
 * Era uma cadeia de `!==` no meio de `executarSubmit`. Virou conjunto porque a
 * lista cresceu: os três subtipos de faturamento entraram em 09/09/2026 e o
 * caminho deles é exatamente o do E-FATURADO — nasce `A_VENCER`, com
 * `forma_fatu`/`forma_pgto`/`id_modelo_cobranca`/`p_*`, sem link externo, e cai
 * na janela de pendentes da Conferência.
 *
 * A liberação dos três é SEMPRE manual (financeiro ou ADM): a aprovação
 * automática continua excluindo-os de propósito, em
 * `api/cobrancas/aprovar-faturado-automatico`.
 *
 * `CREDIT_CARD` fica de fora — é o cartão antigo, sem botão na tela desde a
 * chegada do `CARD_PARCELADO`, e nada deve criá-lo.
 */
const TIPOS_HABILITADOS_CRIACAO_REAL = new Set<CobrancaTipo>([
  "PIX",
  "BOLETO",
  "CARD_PARCELADO",
  "E-FATURADO",
  "E-RETRABALHO",
  "E-PERMUTA",
  "E-AMOSTRA",
  "E-CREDITO"
]);

/** Empresas recebedoras conhecidas, para as quais vale a regra por ID. */
const EMPRESAS_COM_REGRA_POR_ID = new Set([1, 2, 3]);

/**
 * Formas de pagamento habilitadas por empresa recebedora.
 *
 * Depende SOMENTE do id da empresa — nunca do estado de carregamento da lista
 * de cobranças. Antes esta decisão era feita por `source === "supabase"`, que é
 * estado de carga, não regra de negócio: enquanto as ~6 páginas de
 * `pagamentos_v2` não terminavam de carregar, `source` valia "mock" e a
 * disponibilidade caía na tabela de mock — indexada por nomes fictícios
 * ("Ideal Grafica") que nunca casam com o texto real gravado em
 * `propostas.empresa` ("IDEAL GRÁFICA EXPRESSA EIRELI"), bloqueando TODAS as
 * formas de pagamento.
 *
 * O fallback por nome fica só para empresa fora da lista conhecida.
 */
function isFormaPagamentoDisponivel(
  opcaoId: CobrancaTipo | "CARD_ASAS" | "FATURADO_ENTRADA",
  idEmpresa: number,
  empresaNomeFallback: string
): boolean {
  // Faturado com entrada é o faturado de sempre mais uma entrada PIX/boleto,
  // que é conferida na hora de gerar.
  if (opcaoId === "FATURADO_ENTRADA") return isFormaPagamentoDisponivel("E-FATURADO", idEmpresa, empresaNomeFallback);
  if (!EMPRESAS_COM_REGRA_POR_ID.has(idEmpresa)) {
    return isTipoDisponivelParaEmpresa(
      empresaNomeFallback,
      opcaoId === "CARD_ASAS" ? "CARD_PARCELADO" : opcaoId
    );
  }

  if (opcaoId === "PIX") return idEmpresa === 1 || idEmpresa === 2 || idEmpresa === 3;
  if (opcaoId === "BOLETO") return idEmpresa === 1 || idEmpresa === 2 || idEmpresa === 3;
  if (opcaoId === "CARD_ASAS") return idEmpresa === EMPRESA_CARTAO_ASAAS;
  if (opcaoId === "CARD_PARCELADO") return empresaTemCartaoC6(idEmpresa);
  return true;
}

export function PropostaCobrancaPanel({
  proposta,
  isModalOpen,
  onOpenModal,
  onCloseModal,
  defaultModalOpen = false,
  onlyModal = false,
  onSavePropostaRequest,
  onRefreshProposta,
  onPagamentoIntegralConcluido,
  bloqueioNovaCobranca: bloqueioNovaCobrancaProp = null
}: PropostaCobrancaPanelProps) {
  // Pedido entregue não recebe cobrança nova (02/11/2026). O painel lê o status da
  // própria proposta, para valer em toda tela que o usa; o banco é conferido de novo
  // na criação (CobrancasProvider) e nas rotas.
  const bloqueioNovaCobranca =
    bloqueioNovaCobrancaProp ?? (statusEhEntregue(proposta.status_interno) ? MENSAGEM_PEDIDO_ENTREGUE : null);
  const { showToast } = useAppToast();
  const {
    createCobranca,
    createFaturadoComEntrada,
    emitirCobrancaCriadaPeloBanco,
    getCobrancasByProposta,
    source,
    cobrancas,
    refreshCobrancas,
    statusCarga,
    mensagemCarga
  } = useCobrancas();
  const { user } = useAuth();
  
  const router = useRouter();
  const [saldoCredito, setSaldoCredito] = useState<number>(0);
  const [isLoadingSaldo, setIsLoadingSaldo] = useState(false);
  const [refreshingSaldo, setRefreshingSaldo] = useState(false);

  // Permissão
  const canUsarCredito = Boolean(
    user?.isSuperAdmin ||
    user?.isAdmin ||
    (user?.id_perfil != null && user.permissoes?.includes("*")) ||
    (user?.id_perfil != null && user.permissoes?.includes("credito.usar"))
  );

  // saldoDevedor: valor em aberto do cliente na conta corrente (independente de saldoCredito,
  // que é sempre >=0). Usado para o lembrete de abatimento de débito ao gerar cobrança.
  // É apenas informativo — nunca bloqueia a criação de cobrança/pedido.
  const [saldoDevedor, setSaldoDevedor] = useState<number>(0);
  // pendenciaDebitoAlvo: pendência de débito (FAVOR_EMPRESA) mais antiga em aberto
  // (FIFO) — v1 reserva contra UMA única pendência por cobrança (sem abranger
  // múltiplas pendências numa mesma reserva). O teto de "incluir débito" é o
  // saldo desta pendência específica, não o saldoDevedor total (que pode somar
  // várias pendências).
  const [pendenciaDebitoAlvo, setPendenciaDebitoAlvo] = useState<ContaCorrentePendencia | null>(null);

  const idClienteAtual = proposta.cliente?.idCliente;

  const fetchSaldo = useCallback(async () => {
    if (!idClienteAtual) return;
    setIsLoadingSaldo(true);
    try {
      const [s, saldoReal, pendenciasDebito] = await Promise.all([
        getSaldoCredito(idClienteAtual),
        getSaldoContaCorrente(idClienteAtual),
        listPendenciasUtilizaveis(idClienteAtual, "FAVOR_EMPRESA"),
      ]);
      setSaldoCredito(s);
      setSaldoDevedor(saldoReal < 0 ? Math.round(Math.abs(saldoReal) * 100) / 100 : 0);
      setPendenciaDebitoAlvo(pendenciasDebito[0] ?? null);
    } catch (err) {
      console.error("[PropostaCobrancaPanel] Erro ao carregar saldo de crédito:", err);
    } finally {
      setIsLoadingSaldo(false);
    }
  }, [idClienteAtual]);

  useEffect(() => {
    fetchSaldo();
  }, [fetchSaldo]);

  const [internalModalOpen, setInternalModalOpen] = useState(defaultModalOpen);
  const [selectedCobrancaId, setSelectedCobrancaId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  /** Texto do bloqueio de frete desatualizado; null = sem bloqueio. */
  const [freteDesatualizado, setFreteDesatualizado] = useState<string | null>(null);
  // Chave de idempotência por tentativa de aplicação de crédito (E-CREDITO /
  // pagamento combinado). Persiste entre retries do MESMO clique (mesma
  // operação lógica) e só é renovada após um desfecho terminal (sucesso,
  // combinado parcial ou reabertura do modal) — nunca por janela de tempo.
  const chaveIdempotenciaECreditoRef = useRef<string | null>(null);
  /**
   * Trava de envio em curso. É um ref, e não o `isSaving`, porque estado só vale
   * depois que o React renderiza de novo: entre o clique e esse render o botão
   * segue vivo e `isSaving` segue `false`. O ref muda no mesmo instante da
   * chamada, antes de qualquer `await`.
   *
   * Em 14/08/2026 essa diferença custou quatro cobranças duplicadas de verdade
   * no banco (propostas 20710, 20711, 20712 e 20714): a checagem de frete
   * introduziu uma ida à rede ANTES do ponto onde `isSaving` era ligado, e o
   * segundo clique passou pelas duas guardas dentro dessa janela de ~1 segundo.
   */
  const enviandoCobrancaRef = useRef(false);
  /** Chave de idempotência da tentativa de cobrança em curso (PIX, Boleto, Cartão,
   *  Faturado). Mesma vida do envio: nasce no clique e morre no desfecho. */
  const chaveIdempotenciaCobrancaRef = useRef<string | null>(null);
  const [isUserEditingValor, setIsUserEditingValor] = useState(false);
  const [tipoSecundario, setTipoSecundario] = useState<CobrancaTipo>("PIX");
  // Permissões que faltam para o combinado com o restante escolhido (mesma
  // regra da rota: PIX não pede permissão de boleto; caso 25197, 12/11/2026).
  const faltandoNoCombinado = useMemo(
    () =>
      user?.isSuperAdmin
        ? []
        : permissoesDoPagamentoCombinado(tipoSecundario).filter((p) =>
            p === "credito.usar" ? !canUsarCredito : !hasPermissao(user, p)
          ),
    [user, tipoSecundario, canUsarCredito]
  );
  const [condicaoSecundaria, setCondicaoSecundaria] = useState<string>("");
  const cobrancasDaProposta = getCobrancasByProposta(proposta.id_int);

  // PIX da Birô em preparação (04/11/2026): o QR chega pelo aviso A_RECEBER do
  // Inter. Enquanto houver um assim na tela, relê as cobranças a cada 15 s para
  // o código aparecer sozinho. Para assim que não houver mais nenhum.
  const temPixEmPreparacao = cobrancasDaProposta.some((c) => pixEmPreparacao(c));
  useEffect(() => {
    if (!temPixEmPreparacao) return;
    const id = window.setInterval(() => void refreshCobrancas(), 15_000);
    return () => window.clearInterval(id);
  }, [temPixEmPreparacao, refreshCobrancas]);
  const cobrancasAtivas = cobrancasDaProposta.filter((item) => item.status !== "CANCELADO");
  const totalPropostaRounded = roundMoney(proposta.resumo.valorTotal);
  // Saldo e pago da PROPOSTA: a cobrança da diferença de frete do reenvio e a
  // da troca de transportadora ficam fora (continuam na lista de cobranças).
  // Sem reenvio nem troca: igual às ativas.
  const cobrancasDoSaldo = semCobrancaDeReenvio(cobrancasAtivas);
  const totalCobradoReal = cobrancasDoSaldo.reduce((total, item) => total + getValorCobranca(item), 0);
  const totalCobradoRealRounded = roundMoney(totalCobradoReal);
  // Arredondado: 2.151,37 - 1.360,38 em ponto flutuante da 790,9899999999998 (20361).
  const saldoRestante = roundMoney(Math.max(totalPropostaRounded - totalCobradoRealRounded, 0));
  const hasCobrancaExcedente = totalCobradoRealRounded > totalPropostaRounded;
  const totalGerado = Math.min(totalCobradoRealRounded, totalPropostaRounded);
  const isControlled = typeof isModalOpen === "boolean";
  const modalOpen = (isControlled ? Boolean(isModalOpen) : internalModalOpen) && (saldoRestante > 0);
  const situacaoFinanceira = getSituacaoFinanceiraPropostaLabel(cobrancasDaProposta);
  const liberacaoStatus = getLiberacaoPedidoStatus(cobrancasDaProposta);
  const propostaLiberada = isPropostaLiberadaParaPedido(cobrancasDaProposta);

  // Abonar diferença (exclusivo de administrador): disponível enquanto a
  // proposta paga tiver saldo devedor não coberto por cobrança ativa. O valor
  // é recalculado no servidor — o botão só decide visibilidade.
  const isAdminUser = Boolean(user?.isSuperAdmin || user?.isAdmin);
  const valorPagoConfirmadoPanel = roundMoney(
    cobrancasDoSaldo
      .filter((c) => c.status === "PAID" || (c.status === "A_VENCER" && c.confirmado))
      .reduce((sum, c) => sum + (Number(c.valor) || 0), 0)
  );
  const podeAbonarDiferenca = isAdminUser && saldoRestante > 0 && valorPagoConfirmadoPanel > 0;
  const [isAbonando, setIsAbonando] = useState(false);

  async function handleAbonarDiferenca() {
    if (isAbonando) return;
    const confirmado = window.confirm(
      `Abonar a diferença de ${formatCurrency(saldoRestante)} da proposta #${proposta.id_int}?\n\n` +
      `Será registrado um desconto nesse valor exato, o total da proposta será recalculado e a ação ficará registrada no Histórico.`
    );
    if (!confirmado) return;

    setIsAbonando(true);
    try {
      const client = getSupabaseClient();
      const session = (await client?.auth.getSession())?.data.session;
      const token = session?.access_token;
      if (!token) throw new Error("Sessão expirada. Autentique-se novamente.");

      const res = await fetch("/api/orcamentos/abonar-diferenca", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
        body: JSON.stringify({ idInt: proposta.id_int }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || `Falha ao abonar diferença (HTTP ${res.status}).`);
      }

      showToast({
        type: "success",
        title: "Diferença abonada",
        description: `${formatCurrency(json.valorAbonado)} abonados como desconto. Novo total: ${formatCurrency(json.novoTotal)}.`,
      });
      if (onRefreshProposta) onRefreshProposta();
      await fetchSaldo();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      showToast({ type: "error", title: "Falha ao abonar diferença", description: msg });
    } finally {
      setIsAbonando(false);
    }
  }

  /** Retorna data futura no formato YYYY-MM-DD (padrão: 30 dias à frente). */
  function getDefaultVencimento(daysAhead = 3): string {
    const d = new Date();
    d.setDate(d.getDate() + daysAhead);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  /**
   * Nova tentativa automática de gerar o PIX de uma cobrança pendente já
   * criada (ex.: pagamento combinado em que o E-Crédito foi aplicado mas a
   * emissão do PIX falhou). Chama /api/cobrancas/gerar-pix — idempotente:
   * se o PIX já tiver sido gerado por outra tentativa, retorna os dados
   * existentes sem rechamar o Banco Inter. Nunca cria pagamento novo nem
   * mexe em crédito — só (re)tenta a integração para a MESMA cobrança.
   *
   * Nome e CPF/CNPJ do devedor NÃO são enviados: a rota lê os dois da linha de
   * `pagamentos_v2`. Este era o pior caso do bug do pagador — mandava
   * `pagador.nome` junto com `proposta.cliente.documento`, ou seja, o nome de
   * uma pessoa com o documento de outra.
   */
  async function tentarGerarPixNovamente(
    cobrancaId: string,
    idPagamentoCobranca: string | null | undefined,
    idEmpresaCobranca: number,
    valorNominal: number,
    token: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const seuNumero = idEmpresaCobranca === 2 ? (idPagamentoCobranca || String(proposta.id_int)) : String(proposta.id_int);
      // Telefone da conversa principal do Guru, com o 9 (lib/contato-da-cobranca, 14/11/2026).
      const clienteBanco = getSupabaseClient();
      if (!clienteBanco) return { success: false, error: "Sistema indisponível no momento. Tente novamente." };
      const contatoCobranca = await lerContatoDaCobranca(
        clienteBanco,
        Number(proposta.id_int),
        proposta.contato?.whatsapp || proposta.cliente?.whatsapp || ""
      );
      const res = await fetch("/api/cobrancas/gerar-pix", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
        body: JSON.stringify({
          cobrancaId,
          idEmpresa: idEmpresaCobranca,
          seuNumero,
          valorNominal,
          dataVencimento: getDefaultVencimento(0),
          telefone: contatoCobranca.telefone,
          endereco: `${proposta.enderecoEntrega?.endereco || ""}, ${proposta.enderecoEntrega?.numero || ""} ${proposta.enderecoEntrega?.complemento || ""}`.trim(),
          cidade: proposta.enderecoEntrega?.cidade || "",
          uf: proposta.enderecoEntrega?.uf || "",
          cep: proposta.enderecoEntrega?.cep || ""
        })
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        return { success: false, error: json?.message || `Falha ao gerar PIX (HTTP ${res.status}).` };
      }
      return { success: true };
    } catch (err: unknown) {
      return { success: false, error: err instanceof Error ? err.message : String(err) };
    }
  }

  /** QR do PIX da diferenca de frete do reenvio (fase 2B): o mesmo "gerar de novo" das outras cobrancas. */
  const gerarPixDaDiferencaDoReenvio = useCallback(
    async (cobrancaId: string, idPagamento: string | null, idEmpresa: number, valor: number) => {
      const token = await obterAccessToken();
      if (!token) return { success: false, error: "Sessão expirada. Faça login novamente." };
      return tentarGerarPixNovamente(cobrancaId, idPagamento, idEmpresa, valor, token);
    },
    // tentarGerarPixNovamente le a proposta do render atual.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [proposta]
  );

  // E-RETRABALHO x pedido de retrabalho (20/10/2026): o que a lista de formas
  // oferece. Quem recusa de fato e o gatilho do banco (lib/tipo-x-retrabalho).
  const [contextoRetrabalho, setContextoRetrabalho] = useState<{ idInt: number; contexto: ContextoRetrabalhoDoPedido | null } | null>(null);
  const contextoRetrabalhoDoPedido =
    contextoRetrabalho && contextoRetrabalho.idInt === proposta.id_int ? contextoRetrabalho.contexto : null;
  // Pedido de retrabalho: o formulario nasce (e renasce) em E-Retrabalho, a unica forma que ele aceita.
  const pedidoEhRetrabalho = contextoRetrabalhoDoPedido?.motivoCopia === "RETRABALHO";

  function buildInitialFormState(): CriarCobrancaFormValues {
    // Só reaproveita OS numérica: `Cobranca.os_ideal` cai para `id_pagamento`
    // ("20130-A") quando a coluna está nula, e esse texto contornava a máscara
    // do input e quebrava o insert (`os_ideal` é integer no banco).
    const cobrancaComOs = cobrancasDaProposta.find((item) => /^\d+$/.test((item.os_ideal || "").trim()));
    const defaultOsIdeal = cobrancaComOs ? cobrancaComOs.os_ideal.trim() : "";
    const initialEmp = getInitialEmpresaFromProposta(proposta);

    return {
      ...criarCobrancaInitialValues,
      propostaIdInt: proposta.id_int,
      valor: roundMoney(saldoRestante),
      descricao: saldoRestante < totalPropostaRounded
        ? `Cobrança complementar da proposta #${proposta.id_int}`
        : `Cobrança da proposta #${proposta.id_int}`,
      observacao: proposta.observacoes,
      vencimento: getDefaultVencimento(30),
      osIdeal: defaultOsIdeal,
      modeloFatu: "BOLETO",
      id_empresa: initialEmp.id_empresa,
      empresa: initialEmp.empresa,
      ...(pedidoEhRetrabalho ? { tipoCobranca: "E-RETRABALHO" as CobrancaTipo } : {})
    };
  }

  const [form, setForm] = useState<CriarCobrancaFormValues>(buildInitialFormState);
  // "Pedido do sistema antigo" (16/10/2026): desmarcado por padrão; só a OS
  // Ideal depende dele. Abre marcado quando a proposta já está gravada como do
  // sistema antigo. A regra mora em lib/sistema-antigo.
  const [sistemaAntigo, setSistemaAntigo] = useState(false);

  useEffect(() => {
    let ativo = true;
    setSistemaAntigo(false);
    const client = getSupabaseClient();
    if (!client || !proposta.id_int) return;
    void lerMarcaSistemaAntigo(client, proposta.id_int).then((gravada) => {
      if (ativo) setSistemaAntigo(checkboxInicialSistemaAntigo(gravada));
    });
    return () => {
      ativo = false;
    };
  }, [proposta.id_int]);

  useEffect(() => {
    let ativo = true;
    const client = getSupabaseClient();
    if (!client || !proposta.id_int) return;
    const idInt = proposta.id_int;
    void lerContextoRetrabalhoDoPedido(client, idInt).then((contexto) => {
      if (!ativo) return;
      setContextoRetrabalho({ idInt, contexto });
      if (contexto?.motivoCopia === "RETRABALHO") {
        setForm((atual) =>
          atual.tipoCobranca === "E-RETRABALHO"
            ? atual
            : { ...atual, tipoCobranca: "E-RETRABALHO", cartaoFluxo: undefined, parcelaSelecionada: undefined }
        );
      }
    });
    return () => {
      ativo = false;
    };
  }, [proposta.id_int]);

  // Grava a marca na proposta depois que a cobrança foi criada, só quando o
  // valor muda e nunca em avulsa sem valor_total (ver lib/sistema-antigo).
  // Falhar aqui não desfaz a cobrança: só avisa.
  async function registrarMarcaSistemaAntigo() {
    const client = getSupabaseClient();
    if (!client || source !== "supabase") return;
    try {
      const resultado = await gravarMarcaSistemaAntigo(client, proposta.id_int, sistemaAntigo);
      if (resultado.erro) {
        showToast({
          type: "warning",
          title: "Cobrança criada, mas a marca do sistema antigo não foi gravada",
          description: resultado.erro
        });
      }
    } catch (erro) {
      console.warn("[PropostaCobrancaPanel] Nao foi possivel gravar a marca do sistema antigo:", erro);
    }
  }

  useEffect(() => {
    setIsUserEditingValor(false);
    setForm(buildInitialFormState());
    setTipoSecundario("PIX");
    setCondicaoSecundaria("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [proposta.id_int]);

  useEffect(() => {
    if (!isUserEditingValor) {
      setForm((current) => ({ ...current, valor: roundMoney(saldoRestante) }));
    }
  }, [saldoRestante, isUserEditingValor]);

  // Família faturado: os quatro seguem juntos DEPOIS da criação — fila de
  // pendentes, liberação manual, PAID na confirmação. Isto não muda.
  const isFaturado = ["E-FATURADO", "E-RETRABALHO", "E-PERMUTA", "E-AMOSTRA"].includes(form.tipoCobranca);

  /**
   * Cortesia: amostra e retrabalho. Não há prazo a cumprir onde não há
   * dinheiro a receber, então não pedem condição de pagamento e gravam nulo em
   * `forma_fatu`, `forma_pgto`, `id_modelo_cobranca` e nos `p_*`.
   */
  const isCortesia = form.tipoCobranca === "E-AMOSTRA" || form.tipoCobranca === "E-RETRABALHO";

  /**
   * Faturado e E-Permuta exigem condição: os dois têm contrapartida real — o
   * cliente vai pagar, ou já pagou em mercadoria — e o prazo é parte do
   * combinado.
   */
  const exigeCondicaoPagamento = isFaturado && !isCortesia;
  const idEmpresaReal = form.id_empresa ?? (source === "supabase" ? getEmpresaIdByNome(proposta.empresa) : 1);
  const empresa = EMPRESAS_RECEBEDORAS_FIXAS.find((e) => e.id === idEmpresaReal) || EMPRESAS_RECEBEDORAS_FIXAS[0];
  const [realCreditAnalysis, setRealCreditAnalysis] = useState<CreditAnalysisResult | null>(null);
  const [isLoadingCredit, setIsLoadingCredit] = useState(false);
  /**
   * A consulta de crédito falhou (09/12/2026, caso Zaffari 17610). Sem isto, a
   * tela caía na conta de mock (utilizado = limite − clientes.credito, que é 0)
   * e mostrava o limite inteiro como utilizado.
   */
  const [creditoFalhou, setCreditoFalhou] = useState(false);
  const [nowTime, setNowTime] = useState<number>(0);
  const [showPendingAlert, setShowPendingAlert] = useState(false);
  // Lembrete de débito ao gerar cobrança — não bloqueia, apenas pergunta antes de prosseguir.
  const [showDebitoModal, setShowDebitoModal] = useState(false);
  const [debitoResolvido, setDebitoResolvido] = useState(false);
  const [debitoIncluido, setDebitoIncluido] = useState<number>(0);
  const [debitoInputValor, setDebitoInputValor] = useState<string>("");
  const [modelosCobranca, setModelosCobranca] = useState<ModeloCobranca[]>([]);
  const [modeloSelecionadoId, setModeloSelecionadoId] = useState<string>("");
  // Faturado com entrada (06/11/2026): o tipo do formulário fica E-FATURADO; a
  // entrada (forma e valor) mora aqui, fora do formulário, como o fluxo do cartão.
  const [comEntrada, setComEntrada] = useState(false);
  const [formaEntrada, setFormaEntrada] = useState<FormaDaEntrada>("PIX");
  const [valorEntrada, setValorEntrada] = useState("");
  /** Pagador efetivo: resolvido via proposta.id_faturado; fallback = cliente principal */
  const [pagador, setPagador] = useState<{
    idCliente: number;
    nome: string;
    documento: string;
    padraoPagamento?: string;
    idModeloCobranca?: string;
  } | null>(null);

  /**
   * Telefones do PAGADOR, lidos do cadastro. É o mesmo cadastro que o n8n
   * consulta na hora de abrir o checkout (`pagamentos_v2.id_cliente` → clientes),
   * então a checagem aqui e a de lá enxergam exatamente o mesmo dado.
   */
  const [fonesPagador, setFonesPagador] = useState<{
    /** Dono dos telefones. Trocando o pagador, o lote anterior deixa de valer. */
    idCliente: number;
    whatsapp1: string | null;
    whatsapp2: string | null;
    telefoneFixo: string | null;
  } | null>(null);
  const [telefoneModalOpen, setTelefoneModalOpen] = useState(false);
  const [modalidadeBloqueada, setModalidadeBloqueada] = useState("");
  /** Cartão só aceita celular; boleto aceita fixo. Define o rigor do modal. */
  const [somenteCelularNoModal, setSomenteCelularNoModal] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setNowTime(Date.now());
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!modalOpen) return;
    const fetchModelos = async () => {
      const client = getSupabaseClient();
      if (!client) return;
      const { data, error } = await client
        .from("modelos_cobranca")
        .select("*")
        .order("modelo", { ascending: true })
        .order("inicio", { ascending: true })
        .order("qtd_parcela", { ascending: true })
        .order("intervalo", { ascending: true });
      if (!error && data) {
        setModelosCobranca(data as ModeloCobranca[]);
      }
    };
    void fetchModelos();
  }, [modalOpen]);

  // Carrega dados do pagador efetivo (id_faturado) ao abrir o modal
  useEffect(() => {
    if (!modalOpen) return;

    const idFaturado = proposta.id_faturado;
    const idClientePrincipal = Number(proposta.cliente.idCliente);

    // Sem id_faturado ou igual ao cliente principal → usa cliente da proposta (fallback seguro)
    if (!idFaturado || idFaturado === idClientePrincipal) {
      setPagador({
        idCliente: idClientePrincipal,
        nome: proposta.cliente.nome,
        documento: proposta.cliente.documento,
        padraoPagamento: proposta.cliente.padraoPagamento,
        idModeloCobranca: proposta.cliente.modeloCobrancaId ?? undefined
      });
      return;
    }

    // id_faturado preenchido e diferente do cliente principal → busca no banco
    const supabase = getSupabaseClient();
    if (!supabase) {
      setPagador({ idCliente: idClientePrincipal, nome: proposta.cliente.nome, documento: proposta.cliente.documento });
      return;
    }

    void (async () => {
      const { data, error } = await supabase
        .from("clientes")
        .select("id_cliente, nome, documento, padrao_pagamento, id_modelo_cobranca")
        .eq("id_cliente", idFaturado)
        .maybeSingle();

      if (!error && data) {
        setPagador({
          idCliente: Number(data.id_cliente),
          nome: String(data.nome || proposta.cliente.nome),
          documento: String(data.documento || proposta.cliente.documento),
          padraoPagamento: data.padrao_pagamento ? String(data.padrao_pagamento) : undefined,
          idModeloCobranca: data.id_modelo_cobranca ? String(data.id_modelo_cobranca) : undefined
        });
      } else {
        // Fallback seguro para propostas antigas ou erro de leitura
        setPagador({ idCliente: idClientePrincipal, nome: proposta.cliente.nome, documento: proposta.cliente.documento });
      }
    })();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modalOpen, proposta.id_faturado, proposta.cliente.idCliente]);

  // Telefones do pagador. Busca sempre no banco (e não em proposta.cliente):
  // a proposta carrega um telefone só, e a regra do provedor percorre
  // whatsapp_1 → whatsapp_2 → telefone_fixo. Ler campo diferente do que o n8n lê
  // faria a tela aprovar o que o checkout depois recusa.
  useEffect(() => {
    const idCliente = pagador?.idCliente;
    if (!modalOpen || !idCliente) return;

    const supabase = getSupabaseClient();
    if (!supabase) return;

    let cancelado = false;
    void (async () => {
      const { data, error } = await supabase
        .from("clientes")
        .select("whatsapp_1, whatsapp_2, telefone_fixo")
        .eq("id_cliente", idCliente)
        .maybeSingle();

      if (cancelado) return;

      if (error || !data) {
        // Sem leitura confiável não se afirma que o telefone está errado: o
        // gate só bloqueia com dado em mãos (ver bloqueiaPorTelefone).
        console.error("[PropostaCobrancaPanel] Falha ao ler telefones do pagador:", error?.message);
        return;
      }

      setFonesPagador({
        idCliente,
        whatsapp1: data.whatsapp_1 ?? null,
        whatsapp2: data.whatsapp_2 ?? null,
        telefoneFixo: data.telefone_fixo ?? null
      });
    })();

    return () => {
      cancelado = true;
    };
  }, [modalOpen, pagador?.idCliente]);

  // Pré-seleciona tipoCobranca baseado no padrao_pagamento do pagador
  useEffect(() => {
    if (!pagador?.padraoPagamento) return;
    const pp = pagador.padraoPagamento.toUpperCase().trim();
    let tipo: CobrancaTipo | null = null;
    if (pp === "PIX") tipo = "PIX";
    else if (pp === "BOLETO") tipo = "BOLETO";
    else if (pp === "CARTAO" || pp === "CARTÃO") tipo = "CARD_PARCELADO";
    else if (pp === "FATURADO") tipo = "E-FATURADO";
    if (tipo) setForm((current) => ({ ...current, tipoCobranca: tipo as CobrancaTipo }));
   
  }, [pagador?.padraoPagamento]);

  // Pré-seleciona Modelo de Cobrança baseado em clientes.id_modelo_cobranca do pagador
  // (resultado vem de modelos_cobranca.resultado; o id é a chave de match)
  useEffect(() => {
    if (!pagador?.idModeloCobranca || modelosCobranca.length === 0) return;
    const exists = modelosCobranca.some(m => String(m.id) === String(pagador.idModeloCobranca));
    if (exists) setModeloSelecionadoId(pagador.idModeloCobranca);
  }, [pagador?.idModeloCobranca, modelosCobranca]);

  // Reset credit analysis state during render when criteria changes
  // A consulta de crédito NÃO depende de `source` (estado de carga da lista de
  // cobranças): enquanto a lista carregava, `source` valia "mock" e o quadro
  // mostrava números de mock (09/12/2026). Basta haver banco configurado.
  const creditoDoBanco = Boolean(getSupabaseClient());
  if ((!isFaturado || !creditoDoBanco || !proposta.cliente.idCliente) && realCreditAnalysis !== null) {
    setRealCreditAnalysis(null);
  }

  useEffect(() => {
    if (!isFaturado || !getSupabaseClient() || !proposta.cliente.idCliente) {
      return;
    }

    let active = true;
    async function fetchCredit() {
      setIsLoadingCredit(true);
      setCreditoFalhou(false);
      try {
        const client = getSupabaseClient();
        if (!client) return;

        const { data, error } = await client.rpc("fn_analise_credito_cliente", {
          p_id_cliente: proposta.cliente.idCliente
        });

        if (active && !error && data && data.length > 0) {
          setRealCreditAnalysis(data[0] as CreditAnalysisResult);
          setCreditoFalhou(false);
        } else if (active) {
          if (error) console.error("Erro ao buscar análise de crédito real:", error.message);
          setCreditoFalhou(true);
        }
      } catch (err) {
        console.error("Erro ao buscar análise de crédito real:", err);
        if (active) setCreditoFalhou(true);
      } finally {
        if (active) {
          setIsLoadingCredit(false);
        }
      }
    }

    void fetchCredit();
    return () => {
      active = false;
    };
  }, [isFaturado, proposta.cliente.idCliente]);

  // Mesma correção do bloco de opções: a disponibilidade segue o id da empresa,
  // nunca o estado de carregamento (`source`). Ver isFormaPagamentoDisponivel.
  const tipoDisponivel = EMPRESAS_COM_REGRA_POR_ID.has(idEmpresaReal)
    ? (form.tipoCobranca === "E-CREDITO"
        ? true
        : form.tipoCobranca === "PIX"
        ? (idEmpresaReal === 1 || idEmpresaReal === 2 || idEmpresaReal === 3)
        : form.tipoCobranca === "BOLETO"
          ? (idEmpresaReal === 1 || idEmpresaReal === 2 || idEmpresaReal === 3)
          : form.tipoCobranca === "CARD_PARCELADO"
            ? empresaTemCartaoC6(idEmpresaReal)
            : isFaturado
              ? true
              : false)
    : isTipoDisponivelParaEmpresa(proposta.empresa, form.tipoCobranca);

  const indisponibilidadeMensagem = EMPRESAS_COM_REGRA_POR_ID.has(idEmpresaReal)
    ? (form.tipoCobranca === "PIX"
        ? (idEmpresaReal === 1 || idEmpresaReal === 2 || idEmpresaReal === 3 ? "" : "PIX real disponível apenas para as empresas Ideal Gráfica, Ideal Birô e E3 Brindes.")
        : form.tipoCobranca === "BOLETO"
          ? (idEmpresaReal === 1 || idEmpresaReal === 2 || idEmpresaReal === 3 ? "" : "Boleto real não disponível para esta empresa.")
          : form.tipoCobranca === "CARD_PARCELADO"
            ? (empresaTemCartaoC6(idEmpresaReal) ? "" : "Cartão de crédito real disponível apenas para as empresas Ideal Gráfica e E3 Brindes.")
            : isFaturado
              ? ""
              : "Esta forma de pagamento está em preparação para o ambiente real.")
    : getMensagemTipoIndisponivel(proposta.empresa, form.tipoCobranca);

  const cobrancasAtivasTudo = useMemo(() => {
    return (cobrancas || []).filter((item) => item.status !== "CANCELADO");
  }, [cobrancas]);

  const analiseCredito = useMemo(() => {
    if (realCreditAnalysis) {
      const limite = realCreditAnalysis.limite_credito;
      const disponivel = realCreditAnalysis.limite_disponivel;
      const utilizado = realCreditAnalysis.utilizado;
      const qtdAtrasados = realCreditAnalysis.qtd_pagamentos_atrasados;
      
      const aprovado = disponivel >= form.valor && qtdAtrasados === 0;

      return {
        limite,
        utilizado,
        disponivel,
        valorSolicitado: form.valor,
        risco: realCreditAnalysis.risco_credito,
        qtdAtrasados,
        statusAnalise: aprovado ? "APROVADO" as const : "AGUARDANDO_FINANCEIRO" as const,
        mensagem: aprovado 
          ? "Crédito disponível e sem cobranças vencidas." 
          : (qtdAtrasados > 0 
              ? "Cliente com cobrança vencida em aberto. Solicitação enviada para avaliação do financeiro."
              : "Limite de crédito insuficiente. Solicitação enviada para avaliação do financeiro.")
      };
    }

    const mockOverdue = cobrancasAtivasTudo.some((cob) => {
      if (cob.id_cliente !== proposta.cliente.idCliente || cob.status === "PAID" || cob.status === "CANCELADO" || !cob.vencimento) {
        return false;
      }
      const vencDate = new Date(cob.vencimento + "T23:59:59");
      return vencDate.getTime() < nowTime;
    });

    const disponivel = proposta.cliente.creditoDisponivel;
    const limite = proposta.cliente.limiteCredito;
    const utilizado = Math.max(0, limite - disponivel);
    const aprovado = disponivel >= form.valor && !mockOverdue;

    return {
      limite,
      utilizado,
      disponivel,
      valorSolicitado: form.valor,
      risco: proposta.cliente.riscoCredito,
      qtdAtrasados: mockOverdue ? 1 : 0,
      statusAnalise: aprovado ? "APROVADO" as const : "AGUARDANDO_FINANCEIRO" as const,
      mensagem: aprovado 
        ? "Crédito disponível. Faturamento liberado." 
        : "Crédito insuficiente ou com cobrança vencida."
    };
  }, [form.valor, proposta, source, realCreditAnalysis, cobrancasAtivasTudo]);

  const openModal = useCallback(() => {
    if (bloqueioNovaCobranca) {
      showToast({ type: "error", title: "Ação bloqueada", description: bloqueioNovaCobranca });
      return;
    }
    if (proposta.clienteNaoCadastrado || proposta.cliente.idCliente === null || proposta.cliente.idCliente === undefined || Number(proposta.cliente.idCliente) === 0) {
      showToast({
        type: "error",
        title: "Ação bloqueada",
        description: "Cadastre ou vincule um cliente antes de gerar cobrança."
      });
      return;
    }

    if (saldoRestante <= 0) {
      showToast({
        type: "warning",
        title: "Ação bloqueada",
        description: "Esta proposta já foi totalmente cobrada (saldo restante é R$ 0,00)."
      });
      return;
    }

    // Mantém o estado atual para preservar o rascunho.

    if (!isControlled) {
      setInternalModalOpen(true);
    }

    onOpenModal?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isControlled, onOpenModal, saldoRestante, bloqueioNovaCobranca]);

  const closeModal = useCallback(() => {
    if (!isControlled) {
      setInternalModalOpen(false);
    }
    // Reseta a decisão de abatimento de débito para a próxima vez que o modal abrir.
    setDebitoResolvido(false);
    setDebitoIncluido(0);
    setDebitoInputValor("");
    // Faturado com entrada recomeça desligado na próxima abertura.
    setComEntrada(false);
    setValorEntrada("");

    onCloseModal?.();
  }, [isControlled, onCloseModal, setDebitoResolvido, setDebitoIncluido, setDebitoInputValor]);

  useEffect(() => {
    if (!modalOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        closeModal();
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [closeModal, modalOpen]);

  function patchForm(patch: Partial<CriarCobrancaFormValues>) {
    setForm((current) => ({ ...current, ...patch }));
  }

  /**
   * Troca da empresa recebedora. Se o Cartão Asaas estava selecionado e a nova
   * empresa não é a habilitada, a seleção é limpa (volta ao estado sem forma
   * escolhida) em vez de herdar silenciosamente outra modalidade de cartão.
   */
  function handleEmpresaChange(selectedId: number) {
    const matched = EMPRESAS_RECEBEDORAS_FIXAS.find((e) => e.id === selectedId);
    if (!matched) return;

    const perdeuCartaoAsaas =
      form.tipoCobranca === "CARD_PARCELADO" &&
      form.cartaoFluxo === "ASAS" &&
      matched.id !== EMPRESA_CARTAO_ASAAS;

    patchForm({
      id_empresa: matched.id,
      empresa: matched.nome,
      // "" = nenhuma forma selecionada; handleSubmit já barra esse estado.
      ...(perdeuCartaoAsaas
        ? { tipoCobranca: "" as CobrancaTipo, cartaoFluxo: undefined, parcelaSelecionada: undefined }
        : {})
    });

    if (perdeuCartaoAsaas) {
      showToast({
        type: "warning",
        title: "Cartão Asaas indisponível para esta empresa",
        description: "A seleção foi limpa. Escolha outra forma de pagamento."
      });
    }
  }

  /**
   * Telefone do pagador pela MESMA cadeia e regra do n8n. Enquanto a leitura do
   * cadastro não terminou (`fonesPagador === null`), não se afirma nada: sem
   * dado em mãos o gate não bloqueia, e o n8n segue como rede de segurança.
   */
  const fonesDoPagadorAtual =
    fonesPagador && fonesPagador.idCliente === pagador?.idCliente ? fonesPagador : null;

  /**
   * Abre o modal de correção e devolve `true` quando a modalidade escolhida não
   * pode seguir. Usado nos dois pontos: na escolha da forma (avisa cedo) e no
   * submit (o estado pode ter mudado depois da escolha).
   */
  function bloqueiaPorTelefone(tipo: CobrancaTipo, fluxoCartao?: "PADRAO" | "ASAS"): boolean {
    if (!exigeTelefoneValido(tipo)) return false;
    if (!fonesDoPagadorAtual) return false;

    const somenteCelular = exigeCelular(tipo);
    if (resolverTelefonePagador(fonesDoPagadorAtual, { somenteCelular }).valido) return false;

    setSomenteCelularNoModal(somenteCelular);
    setModalidadeBloqueada(getRotuloModalidadeExibicao(tipo, fluxoCartao));
    setTelefoneModalOpen(true);
    return true;
  }

  function handleTipoChange(tipo: CobrancaTipo, fluxoCartao?: "PADRAO" | "ASAS") {
    // Avisa no momento da escolha, com o vendedor ainda no contexto e sem nada
    // criado. A seleção é mantida: corrigido o telefone, ele segue de onde parou.
    bloqueiaPorTelefone(tipo, fluxoCartao);
    setComEntrada(false);

    patchForm({
      tipoCobranca: tipo,
      // Só cartão carrega fluxo. Outra modalidade limpa o campo para que uma
      // seleção anterior de Asas não vaze para PIX/boleto/faturado.
      cartaoFluxo: tipo === "CARD_PARCELADO" ? (fluxoCartao ?? "PADRAO") : undefined,
      parcelaSelecionada: undefined,
      vencimento: tipo === "BOLETO" || tipo === "E-FATURADO" ? form.vencimento || getDefaultVencimento(30) : form.vencimento
    });
  }

  /**
   * Gate acionado pelo clique nos botões "Gerar cobrança". Antes de qualquer
   * requisição real, se o cliente tem débito em aberto e a decisão ainda não foi
   * tomada nesta tentativa, pausa e pergunta se quer incluir parte/total do débito
   * na cobrança. Não bloqueia — é só uma pergunta opcional, respondida uma vez por
   * tentativa de envio (resetada quando o modal de cobrança fecha).
   */
  function handleSubmitClick() {
    if (enviandoCobrancaRef.current || isSaving) return;
    if (bloqueioNovaCobranca) {
      showToast({ type: "error", title: "Ação bloqueada", description: bloqueioNovaCobranca });
      return;
    }
    // A reserva de débito (v1) atua sobre UMA única pendência (a mais antiga em
    // aberto) — o teto oferecido é o saldo dessa pendência, não o saldoDevedor
    // total (que pode somar várias pendências).
    // Faturado com entrada não inclui débito antigo: a soma das duas é o total da proposta.
    if (pendenciaDebitoAlvo && pendenciaDebitoAlvo.valor_saldo > 0 && form.tipoCobranca !== "E-CREDITO" && !comEntrada && !debitoResolvido) {
      setDebitoInputValor(pendenciaDebitoAlvo.valor_saldo.toFixed(2).replace(".", ","));
      setShowDebitoModal(true);
      return;
    }
    void handleSubmit();
  }

  /**
   * Porta única de entrada do envio. Fecha a trava ANTES de delegar, e só a
   * abre no fim — inclusive quando `executarSubmit` sai por uma das muitas
   * validações que apenas abrem um modal e retornam.
   *
   * A trava tem que morar aqui, e não lá dentro: `executarSubmit` faz consultas
   * de rede antes de chegar ao ponto onde a cobrança é criada, e cada uma delas
   * é uma janela em que um segundo clique entraria.
   */
  async function handleSubmit(bypassPendingCheck?: boolean | React.MouseEvent, debitoIncluidoOverride?: number) {
    if (enviandoCobrancaRef.current) return;
    enviandoCobrancaRef.current = true;
    setIsSaving(true);
    try {
      await executarSubmit(bypassPendingCheck, debitoIncluidoOverride);
    } finally {
      enviandoCobrancaRef.current = false;
      setIsSaving(false);
    }
  }

  /**
   * Faturado com entrada (06/11/2026): valida a divisão na tela (o servidor
   * valida de novo), cria A + B num único passo e mostra o desfecho. A entrada
   * que não sai no banco fica pendente de emissão, como o PIX/boleto normal, e
   * o PIX ganha uma nova tentativa automática, como no combinado.
   */
  async function submeterFaturadoComEntrada() {
    if (cobrancasAtivas.length > 0) {
      showToast({ type: "error", title: "Faturado com entrada só vale para proposta sem cobrança ativa." });
      return;
    }
    const totalPropostaTela = roundMoney(proposta.resumo.valorTotal);
    const entradaDigitada = lerValorDigitado(valorEntrada);
    const divisao = dividirFaturadoComEntrada(centavosDoValor(totalPropostaTela), centavosDoValor(entradaDigitada));
    if (!divisao.ok) {
      showToast({ type: "error", title: divisao.message });
      return;
    }
    if (!isFormaPagamentoDisponivel(formaEntrada, idEmpresaReal, proposta.empresa)) {
      showToast({ type: "error", title: "Forma da entrada indisponível para esta empresa." });
      return;
    }
    if (bloqueiaPorTelefone(formaEntrada, undefined)) return;

    const empresaRecebedora = resolverEmpresaRecebedora(proposta.empresa);
    try {
      const resultado = await createFaturadoComEntrada(
        {
          formaEntrada,
          valorEntrada: divisao.entradaCentavos / 100,
          idModeloCobranca: modeloSelecionadoId,
          idEmpresa: form.id_empresa ?? empresaRecebedora.id,
          empresa: form.empresa ?? empresaRecebedora.nome,
          osIdeal: osIdealDaCobranca(sistemaAntigo, form.osIdeal) || null,
          sistemaAntigo,
          observacao: form.observacao || null
        },
        proposta
      );
      await registrarMarcaSistemaAntigo();

      let erroEntrada = resultado.erroNaEmissaoDaEntrada;
      if (erroEntrada && resultado.entrada.tipo === "PIX") {
        const token = await obterAccessToken();
        if (token) {
          const retry = await tentarGerarPixNovamente(
            resultado.entrada.id,
            resultado.entrada.id_pagamento,
            form.id_empresa ?? empresaRecebedora.id,
            resultado.entrada.valor,
            token
          );
          if (retry.success) erroEntrada = null;
        }
      }

      const resumo = `Entrada ${formatCurrency(resultado.entrada.valor)} (${resultado.entrada.tipo === "PIX" ? "PIX" : "boleto"}) + Faturado ${formatCurrency(resultado.faturado.valor)}.`;
      if (erroEntrada) {
        showToast({
          type: "warning",
          title: "Cobranças criadas, mas a entrada não foi emitida no banco",
          description: `${resumo} ${erroEntrada} A entrada ficou pendente: não gere outra cobrança; tente de novo pela linha dela.`
        });
      } else {
        showToast({
          type: "success",
          title: "Faturado com entrada gerado",
          description: resultado.liberadoAutomaticamente
            ? `${resumo} O Faturado foi liberado automaticamente e segue para a Conferência.`
            : `${resumo} O Faturado foi enviado para análise financeira.`
        });
      }

      await refreshCobrancas();
      if (onRefreshProposta) onRefreshProposta();
      setComEntrada(false);
      setValorEntrada("");
      setForm(buildInitialFormState());
      closeModal();
    } catch (erro: unknown) {
      showToast({
        type: "error",
        title: "Erro ao gerar Faturado com entrada",
        description: erro instanceof Error ? erro.message : "Verifique sua conexão ou tente novamente."
      });
    }
  }

  async function executarSubmit(bypassPendingCheck?: boolean | React.MouseEvent, debitoIncluidoOverride?: number) {
    const shouldBypass = bypassPendingCheck === true;

    // As opções de pagamento já não esperam o carregamento da lista de cobranças
    // (ver isFormaPagamentoDisponivel), mas `createCobranca` ainda decide
    // real x mock por `source`. Com o Supabase configurado e `source` ainda em
    // "mock", a lista não terminou de carregar: submeter agora gravaria uma
    // cobrança mockada. Bloqueia e pede para repetir em seguida.
    if (getSupabaseClient() && source !== "supabase") {
      showToast({
        type: "warning",
        title: "Carregando cobranças da proposta",
        description: "Aguarde alguns instantes e clique em gerar novamente."
      });
      return;
    }

    const erroOsIdeal = validarOsIdeal(sistemaAntigo, form.osIdeal);
    if (erroOsIdeal) {
      showToast({ type: "error", title: erroOsIdeal });
      return;
    }

    if (!form.tipoCobranca) {
      showToast({ type: "error", title: "Selecione uma forma de pagamento." });
      return;
    }

    // Frete cotado para outro peso: a cobrança não sai até ele ser refeito.
    // Fica aqui, antes de qualquer desvio por forma de pagamento, porque o
    // E-Crédito sai por outra rota mais abaixo e não passaria por uma trava
    // colocada perto do createCobranca.
    //
    // A checagem lê do BANCO de propósito: `proposta` vem da montagem da
    // página e, na aba Pagamentos do mesmo editor em que a quantidade acabou
    // de mudar, carregaria o peso antigo — daria "em dia" justamente no caso
    // que a trava existe para pegar.
    try {
      const resposta = await fetchComSessao(`/api/propostas/frete-status?idInt=${proposta.id_int}`);
      const dados = await resposta.json().catch(() => null);
      if (resposta.ok && dados?.success && dados.situacao?.bloqueia) {
        setFreteDesatualizado(dados.mensagem || "O frete precisa ser atualizado antes de gerar a cobrança.");
        return;
      }
    } catch (erro) {
      if (erro instanceof SessaoExpiradaError) {
        showToast({ type: "error", title: "Sessão expirada", description: erro.message });
        return;
      }
      // Falha na checagem não impede cobrar: frete desatualizado é o caso
      // raro, ficar sem faturar por causa de uma consulta que não respondeu
      // seria o dano certo.
      console.warn("[PropostaCobrancaPanel] Nao foi possivel checar o frete:", erro);
    }

    // Trava do Cartão Asaas por empresa recebedora. Repetida aqui de propósito:
    // o botão desabilitado é só apresentação e pode ser contornado (estado
    // antigo, empresa trocada em outra aba). Nenhuma requisição sai daqui.
    if (
      form.tipoCobranca === "CARD_PARCELADO" &&
      form.cartaoFluxo === "ASAS" &&
      idEmpresaReal !== EMPRESA_CARTAO_ASAAS
    ) {
      showToast({
        type: "error",
        title: "Cartão Asaas indisponível para esta empresa",
        description: "Essa modalidade é exclusiva da IDEAL GRÁFICA EXPRESSA EIRELI. Selecione outra forma de pagamento."
      });
      return;
    }

    // Telefone do pagador. Repetido aqui de propósito, como a trava do Asaas: o
    // aviso na escolha da forma é só apresentação e o cadastro pode ter mudado
    // no meio do caminho. Nenhuma cobrança é criada com telefone que o provedor
    // vai recusar — o modal de correção abre no lugar.
    if (bloqueiaPorTelefone(form.tipoCobranca, form.cartaoFluxo)) {
      return;
    }

    const roundedValor = roundMoney(form.valor);
    const roundedSaldoRestante = roundMoney(saldoRestante);

    if (roundedSaldoRestante <= 0) {
      showToast({ type: "warning", title: "Esta proposta não possui saldo restante para nova cobrança." });
      return;
    }

    if (roundedValor <= 0) {
      showToast({ type: "error", title: "Informe um valor de cobrança maior que zero." });
      return;
    }

    if (roundedValor > roundedSaldoRestante) {
      showToast({
        type: "error",
        title: `O valor da cobrança (${formatCurrency(roundedValor)}) não pode ser maior que o saldo restante (${formatCurrency(roundedSaldoRestante)}).`
      });
      return;
    }

    if (source === "supabase" && !TIPOS_HABILITADOS_CRIACAO_REAL.has(form.tipoCobranca)) {
      showToast({ type: "warning", title: "Forma de pagamento em preparação. Selecione PIX, Boleto, Cartão, Faturado ou E-Crédito para testes reais." });
      return;
    }

    // E-RETRABALHO so em retrabalho; retrabalho so com E-RETRABALHO (20/10/2026).
    const recusaRetrabalho = contextoRetrabalhoDoPedido
      ? recusaDoTipoNoPedido(form.tipoCobranca, contextoRetrabalhoDoPedido)
      : null;
    if (recusaRetrabalho) {
      showToast({ type: "warning", title: recusaRetrabalho });
      return;
    }

    if (form.tipoCobranca === "E-CREDITO") {
      // Combinado: confere a permissão da forma do restante antes de chamar a
      // rota, que confere de novo no servidor.
      if (roundedValor < roundedSaldoRestante && faltandoNoCombinado.length > 0) {
        showToast({ type: "warning", title: mensagemPermissaoCombinado(faltandoNoCombinado) });
        return;
      }
      // `isSaving` é ligado e desligado pelo handleSubmit, dono da trava.
      setRefreshingSaldo(true);
      // Chave de idempotência: gerada uma vez por operação lógica e reutilizada
      // em retries de uma mesma tentativa ambígua (ex.: falha de rede antes de
      // qualquer resposta do servidor). Assim que uma resposta definitiva do
      // servidor é recebida (sucesso OU falha), a chave é finalizada e uma
      // nova tentativa (novo clique) usa uma chave nova — nunca reaproveita
      // uma chave já resolvida, o que travaria retries legítimos após falha.
      if (!chaveIdempotenciaECreditoRef.current) {
        chaveIdempotenciaECreditoRef.current = crypto.randomUUID();
      }
      const chaveIdempotencia = chaveIdempotenciaECreditoRef.current;
      let respostaDefinitivaRecebida = false;
      try {
        // Token renovado quando perto de expirar, em vez do que estiver
        // guardado no navegador. Ver src/lib/supabase/sessao.ts: sem
        // middleware.ts no projeto, nada renova a sessão do lado do servidor.
        const token = await obterAccessToken();
        if (!token) throw new SessaoExpiradaError();

        const isCombined = roundedValor < roundedSaldoRestante;

        let endpoint = "/api/cobrancas/usar-credito";
        let payload: any = {
            idInt: proposta.id_int,
            idCliente: proposta.cliente?.idCliente,
            valor: roundedValor,
            observacao: form.observacao || `Uso de crédito aplicado na proposta #${proposta.id_int}`,
            clienteNome: pagador?.nome || proposta.cliente?.nome || "Cliente",
            empresa: proposta.empresa || "Ideal Grafica",
            idEmpresa: form.id_empresa || 1,
            vencimento: getDefaultVencimento(0),
            chaveIdempotencia,
            // Caixa "Pedido do sistema antigo": o servidor grava a marca na mesma requisição (04/12/2026).
            sistemaAntigo
        };

        if (isCombined) {
            endpoint = "/api/cobrancas/pagamento-combinado";
            const valorSecundario = Math.round((roundedSaldoRestante - roundedValor) * 100) / 100;
            // `condicaoSecundaria` passou a guardar o ID do modelo; o texto sai do
            // proprio modelo, para `forma_fatu` continuar gravando o `resultado`.
            const condicaoTextoSecundaria =
              modelosCobranca.find((m) => String(m.id) === condicaoSecundaria)?.resultado ?? "";
            payload = {
                idInt: proposta.id_int,
                idCliente: proposta.cliente?.idCliente,
                valorCredito: roundedValor,
                valorSecundario: valorSecundario,
                tipoSecundario: tipoSecundario,
                observacao: form.observacao || `Pagamento combinado aplicado na proposta #${proposta.id_int}`,
                clienteNome: pagador?.nome || proposta.cliente?.nome || "Cliente",
                empresa: proposta.empresa || "Ideal Grafica",
                idEmpresa: form.id_empresa || 1,
                vencimento: getDefaultVencimento(0),
                forma_pgto: tipoSecundario === "E-FATURADO" ? null : condicaoTextoSecundaria,
                forma_fatu: tipoSecundario === "E-FATURADO" ? condicaoTextoSecundaria : null,
                // O id da condicao viaja separado do texto. `forma_fatu` continua
                // recebendo o `resultado`, exatamente como antes -- e o texto que o
                // financeiro le. O id e o que permite casar a cobranca com o modelo
                // depois, sem depender de comparacao de string.
                idModeloCobranca: tipoSecundario === "E-FATURADO" ? condicaoSecundaria || null : null,
                chaveIdempotencia,
                sistemaAntigo
            };
        }

        // fetchComSessao renova e repete UMA vez se vier 401. Seguro: nestas
        // rotas o JWT é validado antes de qualquer leitura ou escrita, então
        // 401 significa que o servidor não fez nada — e o payload ainda leva
        // a chave de idempotência como segunda barreira.
        const res = await fetchComSessao(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        // Resposta HTTP recebida = tentativa finalizada do lado do servidor
        // (sucesso ou falha definitiva) — a partir daqui a chave já usada não
        // deve ser reaproveitada por um novo clique.
        respostaDefinitivaRecebida = true;

        const json = await res.json();
        // Se a requisição não foi bem-sucedida, mas É um resultado parcial, NÃO lançamos erro para cair no catch genérico.
        // O backend retornará status: 200 e success: false com isCombinadoParcial = true.
        if (!res.ok) {
          throw new Error(json.error || "Erro na comunicação com a API.");
        }

        if (!json.success && !json.isCombinadoParcial) {
          throw new Error(json.error || "Erro desconhecido ao aplicar crédito.");
        }

        if (json.isCombinadoParcial) {
            // Crédito já foi aplicado e a cobrança secundária já existe (pendente).
            // Se for PIX, tenta gerar automaticamente mais uma vez antes de avisar
            // o usuário — sem criar pagamento novo nem consumir crédito de novo,
            // só reprocessando a integração para a MESMA cobrança já criada.
            const isPixPendente = (json.tipoCobrancaPendente === "PIX" || json.tipoCobrancaPendente === "E-PIX") && Boolean(json.cobrancaPendenteId);
            let retry: { success: boolean; error?: string } | null = null;
            if (isPixPendente) {
              retry = await tentarGerarPixNovamente(
                json.cobrancaPendenteId,
                json.cobrancaPendenteIdPagamento,
                form.id_empresa || 1,
                payload.valorSecundario,
                token
              );
            }

            if (retry?.success) {
              showToast({
                type: "success",
                title: "Pagamento Combinado Gerado",
                description: "Crédito aplicado e PIX gerado com sucesso na nova tentativa automática."
              });
            } else {
              showToast({
                  type: "warning",
                  title: "Cobrança Parcial",
                  description: retry
                    ? `${json.error} Nova tentativa automática também falhou (${retry.error}) — a cobrança segue pendente para nova tentativa.`
                    : json.error // Mensagem descrevendo que o E-Credito foi, mas a segunda falhou
              });
            }
            // Importante: NÃO disparamos onPagamentoIntegralConcluido
        } else {
            showToast({
                type: "success",
                title: isCombined ? "Pagamento Combinado Gerado" : "Crédito Aplicado com Sucesso!",
                description: isCombined
                  ? json.pixData?.emPreparacao
                    ? "Crédito aplicado. O PIX está em preparação no banco: o código aparece aqui quando o banco concluir."
                    : "Cobranças criadas com sucesso."
                  : `O valor de ${formatCurrency(roundedValor)} foi debitado do saldo e registrado.`
            });
            if (json.quitada && onPagamentoIntegralConcluido) {
                onPagamentoIntegralConcluido();
            }
        }

        await registrarMarcaSistemaAntigo();

        // Recarrega as cobranças ANTES de fechar o modal — vale tanto para o
        // sucesso total quanto para o parcial (o E-Crédito já foi gravado mesmo
        // quando a segunda parte falha). Sem isso, `cobrancasStats` continuava
        // sem as cobranças recém-criadas: a lista não aparecia, o saldo seguia
        // cheio e o botão "Gerar cobrança" permanecia como se nada tivesse
        // acontecido até um F5.
        const recarga = await refreshCobrancas();
        if (recarga?.errorMessage) {
          // Estado anterior foi preservado (o provider não substitui por mock).
          // A cobrança FOI gravada — o que falhou foi só a releitura.
          showToast({
            type: "warning",
            title: "Cobrança criada, mas a lista não recarregou",
            description: "Atualize a página para ver as cobranças mais recentes."
          });
        }
        if (onRefreshProposta) onRefreshProposta();
        await fetchSaldo();

        // Garante a LISTA visível (e não um detalhe aberto) com os dados novos.
        setSelectedCobrancaId(null);
        setForm(buildInitialFormState());
        closeModal();
      } catch (err: unknown) {
        // Sessão morta é caso à parte: não é falha da operação nem do crédito,
        // e a saída não é "tentar de novo" — é entrar de novo. Dizer só
        // "Sessão inválida" deixava o usuário preso sem saber o que fazer.
        if (err instanceof SessaoExpiradaError) {
          showToast({
            type: "error",
            title: "Sua sessão expirou",
            description:
              "Nada foi cobrado e o crédito do cliente segue intacto. Saia e entre novamente no sistema para aplicar o crédito."
          });
          return;
        }
        const errorMessage = err instanceof Error ? err.message : String(err);
        showToast({ type: "error", title: "Falha ao aplicar crédito", description: errorMessage });
        await fetchSaldo();
      } finally {
        if (respostaDefinitivaRecebida) {
          chaveIdempotenciaECreditoRef.current = null;
        }
        setRefreshingSaldo(false);
      }
      return;
    }

    if (source === "supabase" && idEmpresaReal !== 1 && idEmpresaReal !== 2 && idEmpresaReal !== 3) {
      showToast({ type: "error", title: "Criação de cobrança real disponível apenas para as empresas Ideal Gráfica, Ideal Birô e E3 Brindes nesta etapa." });
      return;
    }

    if (source === "supabase" && form.tipoCobranca === "CARD_PARCELADO" && idEmpresaReal === 2 && !empresaTemCartaoC6(2)) {
      showToast({ type: "error", title: "Geração de cartão de crédito real não disponível para a empresa Ideal Birô." });
      return;
    }

    // E-mail do cadastro do pagador, na ordem da NF-e (lib/contato-da-cobranca, 14/11/2026).
    if (source === "supabase" && form.tipoCobranca === "BOLETO") {
      const clienteBanco = getSupabaseClient();
      let emailPagador = "";
      try {
        emailPagador = clienteBanco ? (await lerContatoDaCobranca(clienteBanco, Number(proposta.id_int), "")).email : "";
      } catch (erro) {
        showToast({ type: "error", title: erro instanceof Error ? erro.message : "Não foi possível ler o e-mail do pagador." });
        return;
      }
      if (!emailPagador) {
        showToast({ type: "error", title: MENSAGEM_PAGADOR_SEM_EMAIL });
        return;
      }
    }

    if (source === "supabase") {
      if (!proposta.cliente || !proposta.cliente.nome?.trim()) {
        showToast({ type: "error", title: "Nome do cliente é obrigatório para gerar cobrança real." });
        return;
      }
      if (!proposta.cliente.documento?.trim()) {
        showToast({ type: "error", title: "Documento (CPF/CNPJ) do cliente é obrigatório para gerar cobrança real." });
        return;
      }
      if (!proposta.enderecoEntrega || !proposta.enderecoEntrega.endereco?.trim()) {
        showToast({ type: "error", title: "Logradouro do endereço de entrega é obrigatório para gerar cobrança real." });
        return;
      }
      if (!proposta.enderecoEntrega.cidade?.trim()) {
        showToast({ type: "error", title: "Cidade do endereço de entrega é obrigatória para gerar cobrança real." });
        return;
      }
      if (!proposta.enderecoEntrega.uf?.trim()) {
        showToast({ type: "error", title: "UF do endereço de entrega é obrigatória para gerar cobrança real." });
        return;
      }
      if (!proposta.enderecoEntrega.cep?.trim()) {
        showToast({ type: "error", title: "CEP do endereço de entrega é obrigatório para gerar cobrança real." });
        return;
      }
    }

    if (!tipoDisponivel) {
      showToast({ type: "warning", title: indisponibilidadeMensagem || "Tipo indisponível para a empresa da proposta." });
      return;
    }

    // Cortesia não passa por aqui: não há prazo a combinar onde não há
    // dinheiro a receber.
    if (exigeCondicaoPagamento && !modeloSelecionadoId) {
      showToast({ type: "error", title: "Selecione uma condição de pagamento." });
      return;
    }

    if (!shouldBypass && isFaturado && analiseCredito.qtdAtrasados > 0) {
      setShowPendingAlert(true);
      return;
    }

    // Faturado com entrada: as duas cobranças nascem juntas, pela rota própria.
    if (comEntrada && form.tipoCobranca === "E-FATURADO") {
      await submeterFaturadoComEntrada();
      return;
    }

    let payloadVencimento = getDefaultVencimento(3);
    let extraPayload: Partial<CriarCobrancaFormValues> = {};

    if (isCortesia) {
      // Sem condição: nada de `forma_fatu`, `forma_pgto`, `id_modelo_cobranca`
      // nem parcelamento. Explícito em vez de omitido, para o insert gravar
      // NULO de propósito e não por descuido.
      extraPayload = {
        forma_fatu: null,
        id_modelo_cobranca: null,
        p_qtd_parcelas: null,
        p_dias_pra_inicio: null,
        p_intervalo: null,
        p_valor_entrada: null
      };
    } else if (exigeCondicaoPagamento) {
      const selectedModel = modelosCobranca.find(m => String(m.id) === String(modeloSelecionadoId));

      if (!selectedModel || !selectedModel.resultado || selectedModel.qtd_parcela == null || selectedModel.inicio == null || selectedModel.intervalo == null) {
        showToast({ type: "error", title: "Selecione uma condição de pagamento válida." });
        return;
      }

      const today = new Date();
      today.setDate(today.getDate() + selectedModel.inicio);
      
      const yyyy = today.getFullYear();
      const mm = String(today.getMonth() + 1).padStart(2, '0');
      const dd = String(today.getDate()).padStart(2, '0');
      payloadVencimento = `${yyyy}-${mm}-${dd}`;

      extraPayload = {
        forma_fatu: selectedModel.resultado,
        id_modelo_cobranca: selectedModel.id,
        p_qtd_parcelas: selectedModel.qtd_parcela,
        p_dias_pra_inicio: selectedModel.inicio,
        p_intervalo: selectedModel.intervalo,
        p_valor_entrada: selectedModel.entrada_porcento > 0 ? (roundedValor * (selectedModel.entrada_porcento / 100)) : 0
      };
    }

    // Abatimento de débito opcional: soma ao valor real cobrado (PIX/Boleto/Cartão sai
    // pelo valor combinado) e deixa um marcador parseável em obs_v2 (campo interno, não
    // exposto ao cliente) para o crédito na conta corrente ser registrado somente quando
    // este pagamento for de fato confirmado — nunca no momento da criação da cobrança.
    const debitoIncluidoArredondado = Math.round((debitoIncluidoOverride ?? debitoIncluido) * 100) / 100;
    const valorComDebito = roundMoney(roundedValor + debitoIncluidoArredondado);
    const observacaoComMarcador = debitoIncluidoArredondado > 0
      ? [
          form.observacao?.trim() || null,
          `[ABATIMENTO_DEBITO:${debitoIncluidoArredondado.toFixed(2)}] Cobrança inclui R$ ${debitoIncluidoArredondado.toFixed(2).replace(".", ",")} para abatimento do débito em aberto do cliente na conta corrente. Será registrado como crédito assim que este pagamento for confirmado.`,
        ].filter(Boolean).join(" | ")
      : form.observacao;

    const payload: CriarCobrancaFormValues = {
      ...form,
      ...extraPayload,
      // Desmarcado, a cobrança sai sem OS mesmo com o campo pré-preenchido.
      osIdeal: osIdealDaCobranca(sistemaAntigo, form.osIdeal),
      vencimento: payloadVencimento,
      valor: valorComDebito,
      observacao: observacaoComMarcador,
      descricao: `Cobrança ${getRotuloModalidade(form.tipoCobranca, form.cartaoFluxo)} da proposta #${proposta.id_int}`,
      parcelaSelecionada: undefined,
      // Pagador efetivo: id_faturado validado; fallback automático via ?? no createCobranca
      pagadorIdCliente: pagador?.idCliente,
      pagadorNome: pagador?.nome,
      pagadorDocumento: pagador?.documento,
      // Identidade desta tentativa. Sobrevive a retries do mesmo envio; só é
      // renovada no desfecho (ver o finally abaixo), para que um erro de
      // validação não trave a tentativa seguinte, que é legítima.
      chaveIdempotencia: (chaveIdempotenciaCobrancaRef.current ??= crypto.randomUUID())
    };

    try {
      if (source !== "supabase") {
        await new Promise((resolve) => window.setTimeout(resolve, 850));
      }
      
      console.log("[DEBUG CRIAR COBRANÇA] isFaturado: ", isFaturado);
      console.log("[DEBUG CRIAR COBRANÇA] modeloSelecionadoId: ", modeloSelecionadoId);
      console.log("[DEBUG CRIAR COBRANÇA] payload completo: ", payload);

      const created = await createCobranca(payload, proposta);
      await registrarMarcaSistemaAntigo();

      const isFaturadoPayload = ["E-FATURADO", "E-RETRABALHO", "E-PERMUTA", "E-AMOSTRA"].includes(payload.tipoCobranca);
      if (isFaturadoPayload && !created?.paid_at) {
        // `confirmado_por` no domínio já é o fallback de `aprovado_por` (ver
        // mappers.ts). Preenchido = liberado, seja pelo financeiro ou pela
        // regra automática de limite operacional.
        const liberado = Boolean(created?.confirmado_por);
        showToast(
          liberado
            ? {
                type: "success",
                title: "Faturamento liberado",
                description: "Crédito disponível e sem faturamentos vencidos. Enviado para a Conferência."
              }
            : {
                type: "warning",
                title: "Faturamento em análise",
                description: "Solicitação enviada para avaliação do financeiro."
              }
        );
      } else if (payload.tipoCobranca === "BOLETO") {
        showToast({
          type: "success",
          title: "Boleto gerado com sucesso."
        });
      } else {
        showToast({
          type: "success",
          title: source === "supabase" ? "Cobrança real criada com sucesso!" : "Cobrança criada com sucesso."
        });
      }

      if (debitoIncluidoArredondado > 0 && pendenciaDebitoAlvo && created?.id) {
        // Reserva a pendência de débito contra esta cobrança (RESERVA_DEBITO).
        // Emissão não é pagamento: o crédito na conta corrente só é registrado
        // quando a cobrança for de fato confirmada (ver /api/cobrancas/confirmar).
        try {
          const client = getSupabaseClient();
          const session = (await client?.auth.getSession())?.data.session;
          const token = session?.access_token;
          if (!token) throw new Error("Sessão expirada.");

          const resReserva = await fetch("/api/conta-corrente/usar", {
            method: "POST",
            headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
            body: JSON.stringify({
              idPendencia: pendenciaDebitoAlvo.id,
              valor: debitoIncluidoArredondado,
              modo: "RESERVA_DEBITO",
              idPagamento: created.id,
              chaveReserva: crypto.randomUUID(),
            }),
          });
          const jsonReserva = await resReserva.json();
          if (!resReserva.ok || !jsonReserva.success) {
            throw new Error(jsonReserva.error || "Falha ao reservar débito.");
          }
          showToast({
            type: "info",
            title: "Débito reservado nesta cobrança",
            description: `R$ ${debitoIncluidoArredondado.toFixed(2).replace(".", ",")} do débito do cliente foram reservados nesta cobrança. Será confirmado na conta corrente somente quando o pagamento for recebido.`
          });
        } catch (reservaErr: unknown) {
          const msg = reservaErr instanceof Error ? reservaErr.message : String(reservaErr);
          console.error("[PropostaCobrancaPanel] Falha ao reservar débito na cobrança:", msg);
          showToast({
            type: "warning",
            title: "Cobrança criada, mas a reserva de débito falhou",
            description: `${msg} A cobrança foi gerada normalmente; o débito continua disponível na Conta Corrente.`
          });
        }
        await fetchSaldo();
      }

      setForm(buildInitialFormState());
      closeModal();
    } catch (error: unknown) {
      console.error("[PropostaCobrancaPanel] Erro ao criar cobrança:", error);
      const errorMessage = error instanceof Error ? error.message : "Verifique sua conexão ou tente novamente.";
      showToast({
        type: "error",
        title: "Erro ao criar cobrança",
        description: errorMessage
      });
    } finally {
      // Desfecho definitivo (criou ou falhou de verdade): a próxima tentativa é
      // outra operação e merece chave nova. Reaproveitar a chave aqui travaria
      // um retry legítimo depois de um erro de validação.
      chaveIdempotenciaCobrancaRef.current = null;
    }
  }

  // "CARD_ASAS" existe apenas na interface: ao submeter vira
  // tipoCobranca CARD_PARCELADO + cartaoFluxo ASAS. O valor sintético nunca
  // chega ao banco nem ao tipo CobrancaTipo.
  const opcoesPagamento: Array<{
    id: CobrancaTipo | "CARD_ASAS" | "FATURADO_ENTRADA";
    label: string;
    icon: typeof QrCode;
    blockedText?: string;
    /** Legenda curta sob o rótulo, para diferenciar as duas vias de cartão. */
    hint?: string;
  }> = [
    { id: "PIX", label: "PIX", icon: QrCode },
    { id: "BOLETO", label: "Boleto", icon: ReceiptText },
    { id: "CARD_PARCELADO", label: "Cartão de crédito", icon: CreditCard },
    { id: "CARD_ASAS", label: "Cartão Asaas", icon: CreditCard, hint: "Segunda opção de cartão" },
    { id: "E-FATURADO", label: "Faturado", icon: Landmark },
    // Só para proposta sem cobrança ativa: entrada + restante = total.
    ...(cobrancasAtivas.length === 0
      ? [{ id: "FATURADO_ENTRADA" as const, label: "Faturado com entrada", icon: Landmark, hint: "Entrada por PIX ou boleto + restante faturado" }]
      : []),
    // Deixaram de ser "subtipo do faturamento" num select escondido: são
    // formas de pagamento como as outras, e o vendedor escolhe direto. O
    // comportamento depois da criação continua o da família faturado.
    { id: "E-PERMUTA", label: "E-Permuta", icon: Repeat, hint: "Troca por mercadoria ou serviço" },
    { id: "E-AMOSTRA", label: "E-Amostra", icon: Gift, hint: "Cortesia, sem condição" },
    { id: "E-RETRABALHO", label: "E-Retrabalho", icon: RotateCcw, hint: "Cortesia, sem condição" }
  ];
  if (saldoCredito > 0 && canUsarCredito && saldoRestante > 0) {
    opcoesPagamento.push({ id: "E-CREDITO", label: "E-Crédito", icon: Wallet as any });
  }
  // Pedido de retrabalho: so E-Retrabalho. Os demais: sem E-Retrabalho, salvo o
  // pedido antigo que ja teve uma (lib/tipo-x-retrabalho, 20/10/2026).
  const opcoesDoPedido = opcoesPagamento.filter((opcao) =>
    tipoApareceNoPedido(
      opcao.id === "CARD_ASAS" ? "CARD_PARCELADO" : opcao.id === "FATURADO_ENTRADA" ? "E-FATURADO" : opcao.id,
      contextoRetrabalhoDoPedido
    )
  );

  const hasCobrancas = cobrancasAtivas.length > 0;

  /**
   * `getCobrancasByProposta` filtra `cobrancasStats`, que nasce com o mock e só
   * vira dado real quando o provider conclui a leitura. Enquanto isso, a lista
   * desta proposta vem vazia — e vazio NÃO é o mesmo que "não existe cobrança".
   *
   * Tratar os dois como iguais fazia a aba Pagamentos anunciar "Nenhuma cobrança
   * criada" e oferecer "Gerar cobrança" para propostas que já tinham cobrança
   * emitida, convidando à duplicidade — e a lista "aparecia sozinha" quando a
   * carga terminava, dando a impressão de bug intermitente.
   *
   * `source !== "supabase"` sozinho NÃO bastava, e foi o furo que produziu o
   * caso da proposta 21223 (26/08/2026): uma carga que conclui SEM NENHUMA
   * cobrança também executa `setSource("supabase")`, desarmando a guarda. A
   * leitura tinha "funcionado", o conjunto estava vazio, e a tela afirmava que
   * a proposta não tinha cobrança — havendo um PIX de R$ 11,00 pago.
   *
   * Por isso a condição passa a ser o STATUS DA CARGA: só `OK` (leitura
   * concluída COM cobranças) autoriza afirmar ausência.
   */
  const cobrancasIndefinidas =
    Boolean(getSupabaseClient()) && (source !== "supabase" || statusCarga !== "OK");

  /** Ainda carregando × carregou e não dá para confiar no resultado. */
  const cargaFalhou = cobrancasIndefinidas && statusCarga !== "CARREGANDO";

  // Declarado antes dos returns porque o painel tem três saídas — modo só
  // modal (lista de Orçamentos), detalhe de cobrança e painel completo — e o
  // bloqueio de frete precisa aparecer em todas. Renderizado só na primeira e
  // na última, ele ficava MUDO na lista: o clique em Gerar cobrança não fazia
  // nada e nada explicava por quê.
  const modalFreteDesatualizado = freteDesatualizado ? (
    <div className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/60 p-4" role="alertdialog" aria-modal="true">
      <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="rounded-2xl bg-amber-100 p-3 text-amber-600">
            <AlertTriangle className="h-8 w-8" />
          </div>
          <h2 className="text-lg font-bold text-slate-950">O frete precisa ser atualizado</h2>
          <p className="text-sm leading-relaxed text-slate-600">{freteDesatualizado}</p>
        </div>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row-reverse">
          <button
            type="button"
            onClick={() => {
              setFreteDesatualizado(null);
              // A aba vive na URL, então este empurrão funciona igual dentro
              // do editor da proposta e nas outras telas que montam o painel.
              router.push(`/orcamentos/${proposta.id_int}/editar?tab=fretes`);
            }}
            className="w-full rounded-2xl bg-[#0b2f4a] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#123f61] sm:w-auto"
          >
            Recalcular frete
          </button>
          <button
            type="button"
            onClick={() => setFreteDesatualizado(null)}
            className="w-full rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 sm:w-auto"
          >
            Voltar
          </button>
        </div>
      </div>
    </div>
  ) : null;

  if (onlyModal) {
    return (
      <>
        {modalFreteDesatualizado}
        {modalOpen ? (
          <div className="fixed inset-0 z-[70] bg-slate-950/60 p-2 sm:p-6" role="dialog" aria-modal="true" onClick={(event) => {
        if (event.target === event.currentTarget) {
          closeModal();
        }
      }}>
        <div className="mx-auto flex h-[calc(100vh-1rem)] w-full max-w-6xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl sm:h-auto sm:max-h-[94vh] sm:rounded-[28px]">
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 p-4 sm:p-5 md:p-6">
            <div>
              <h2 className="text-xl font-semibold text-slate-950">Criar cobrança</h2>
              <p className="mt-1 text-sm text-slate-600">
                {proposta.cliente.nome} • {empresa?.nome ?? proposta.empresa} • Total {formatCurrency(totalPropostaRounded)} • Já cobrado {formatCurrency(totalGerado)} • Saldo {formatCurrency(saldoRestante)}
              </p>
              <p className="mt-1 text-xs text-slate-500">Proposta #{proposta.id_int} • Situação {situacaoFinanceira}</p>
              {hasCobrancaExcedente ? (
                <p className="mt-1 text-xs font-semibold text-orange-700">
                  {source === "supabase"
                    ? "Atenção: o total das cobranças excede o valor total da proposta."
                    : "Cobranças excedem o valor da proposta."}
                </p>
              ) : null}
            </div>
            <button type="button" onClick={closeModal} className="rounded-2xl bg-slate-100 p-2 text-slate-700">
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-5 md:p-6">
            <PanelCard
              title="Dados da cobrança"
              description={source === "supabase"
                ? "Preencha os dados essenciais para gerar a cobrança real."
                : "Preencha os dados essenciais para gerar a cobrança."}
            >
              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Empresa recebedora">
                  <select
                    value={form.id_empresa ?? 1}
                    onChange={(event) => handleEmpresaChange(Number(event.target.value))}
                    className={inputClass}
                  >
                    {EMPRESAS_RECEBEDORAS_FIXAS.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.nome}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Forma de pagamento selecionada">
                  <input readOnly value={getRotuloModalidadeExibicao(form.tipoCobranca, form.cartaoFluxo)} className={`${inputClass} cursor-not-allowed bg-slate-100 text-slate-500`} />
                </Field>
                {/* Checkbox, OS Ideal e Valor na mesma linha e sempre nesta ordem. O
                    espaço da OS Ideal existe mesmo desmarcado (invisível e desabilitado),
                    para o Valor não mudar de lugar ao marcar. Em tela estreita, quebra. */}
                <div className="flex flex-wrap items-start gap-4 md:col-span-2">
                  <div className="shrink-0 space-y-2">
                    <span aria-hidden="true" className="invisible block text-xs font-semibold uppercase tracking-wide">
                      Origem
                    </span>
                    <label className="flex h-[46px] items-center gap-2 text-sm font-semibold text-slate-700">
                      <input
                        type="checkbox"
                        checked={sistemaAntigo}
                        onChange={(event) => setSistemaAntigo(event.target.checked)}
                        className="h-4 w-4 rounded border-slate-300"
                      />
                      {ROTULO_SISTEMA_ANTIGO}
                    </label>
                  </div>
                  <div className={`w-32 shrink-0 ${sistemaAntigo ? "" : "invisible"}`} aria-hidden={!sistemaAntigo}>
                    <Field label="OS Ideal *">
                      <input
                        value={form.osIdeal}
                        disabled={!sistemaAntigo}
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={6}
                        onChange={(event) => {
                          const onlyNumbers = event.target.value.replace(/\D/g, "").slice(0, 6);
                          patchForm({ osIdeal: onlyNumbers });
                        }}
                        className={inputClass}
                        placeholder="Ex.: 270122"
                      />
                    </Field>
                  </div>
                  <div className="min-w-[12rem] flex-1">
                    <Field label="Valor da cobrança *">
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={form.valor}
                        onChange={(event) => {
                          setIsUserEditingValor(true);
                          patchForm({ valor: Number(event.target.value) || 0 });
                        }}
                        className={inputClass}
                      />
                      {saldoRestante < totalPropostaRounded && (
                        <p className="mt-1.5 text-xs text-amber-700 font-semibold bg-amber-50/70 border border-amber-100 rounded-xl p-2.5">
                          ⚠️ Cobrança complementar. Saldo restante: {formatCurrency(saldoRestante)}.
                        </p>
                      )}
                    </Field>
                  </div>
                </div>
                

                <div className="md:col-span-2">
                  <Field label="Observações (opcional)">
                    <textarea
                      value={form.observacao}
                      onChange={(event) => patchForm({ observacao: event.target.value })}
                      className={`${inputClass} min-h-24 resize-y`}
                      placeholder="Observação opcional"
                    />
                  </Field>
                </div>
              </div>
            </PanelCard>

            <PanelCard
              title="Forma de pagamento"
              description="Escolha uma opção operacional."
            >
              <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-5">
                {opcoesDoPedido.map((opcao) => {
                  const Icon = opcao.icon;
                  const selected = opcao.id === "E-FATURADO"
                    ? ["E-FATURADO", "E-RETRABALHO", "E-PERMUTA", "E-AMOSTRA"].includes(form.tipoCobranca) && !comEntrada
                    : opcao.id === "FATURADO_ENTRADA"
                    ? form.tipoCobranca === "E-FATURADO" && comEntrada
                    : opcao.id === "CARD_ASAS"
                      ? (form.tipoCobranca === "CARD_PARCELADO" && form.cartaoFluxo === "ASAS")
                      : opcao.id === "CARD_PARCELADO"
                        ? (form.tipoCobranca === "CARD_PARCELADO" && form.cartaoFluxo !== "ASAS")
                        : form.tipoCobranca === opcao.id;
                  const available = isFormaPagamentoDisponivel(opcao.id, idEmpresaReal, proposta.empresa);
                  const isActuallyDisabled = !available;
                  const disabledText = available
                    ? ""
                    : "Indisponível para esta empresa.";

                  return (
                    <button
                      key={opcao.id}
                      type="button"
                      disabled={isActuallyDisabled}
                      onClick={() => {
                        if (opcao.id === "CARD_ASAS") {
                          handleTipoChange("CARD_PARCELADO", "ASAS");
                        } else if (opcao.id === "FATURADO_ENTRADA") {
                          handleTipoChange("E-FATURADO");
                          setComEntrada(true);
                        } else {
                          handleTipoChange(opcao.id);
                        }
                        if (!isUserEditingValor) {
                          patchForm({ valor: saldoRestante });
                        }
                      }}
                      className={`rounded-2xl border px-3 py-2 text-left transition ${
                        selected
                          ? "border-[#0f9f9a] bg-[#dff8f6]"
                          : "border-slate-200 bg-white hover:bg-slate-50"
                      } disabled:cursor-not-allowed disabled:opacity-60`}
                      title={disabledText}
                    >
                      <div className="flex items-center gap-2">
                        <Icon className="h-4 w-4 shrink-0 text-slate-700" />
                        <span className="text-sm font-semibold leading-tight text-slate-900">{opcao.label}</span>
                      </div>
                      {opcao.hint && available ? (
                        <p className="mt-1 text-[11px] leading-tight text-slate-500">{opcao.hint}</p>
                      ) : null}
                      {!available ? (
                        <p className="mt-1 text-[11px] text-slate-500">Indisponível</p>
                      ) : null}
                    </button>
                  );
                })}
              </div>
              {!tipoDisponivel ? (
                <p className="mt-3 text-xs text-orange-700">{indisponibilidadeMensagem || "Indisponível para esta empresa."}</p>
              ) : null}
            </PanelCard>

            

            {isFaturado ? (
              <PanelCard
                title="Campos mínimos do faturado"
                description={exigeCondicaoPagamento ? "Condição de pagamento e aviso resumido de crédito." : "Aviso resumido de crédito."}
              >
                {/* Cortesia nao tem condicao comercial a combinar. O aviso de
                    credito abaixo continua valendo para a familia inteira. */}
                {exigeCondicaoPagamento ? (
                <div className="max-w-md">
                    {/* A condicao de pagamento mora AQUI desde 14/09/2026, e so aparece para
                        cobranca faturada (fora cortesia). Continua obrigatoria: a validacao
                        "Selecione uma condição de pagamento." em executarSubmit nao mudou,
                        e grava forma_fatu, id_modelo_cobranca e os p_* como antes. */}
                    <Field label="Condição de pagamento *">
                      <select
                        value={modeloSelecionadoId}
                        onChange={(event) => setModeloSelecionadoId(event.target.value)}
                        className={inputClass}
                      >
                        <option value="">Selecione...</option>
                        {modelosCobranca.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.resultado}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>
                ) : null}

                {comEntrada ? (
                  <FaturadoComEntradaCampos
                    totalProposta={roundMoney(proposta.resumo.valorTotal)}
                    formaEntrada={formaEntrada}
                    onFormaEntrada={setFormaEntrada}
                    valorEntrada={valorEntrada}
                    onValorEntrada={setValorEntrada}
                    pixDisponivel={isFormaPagamentoDisponivel("PIX", idEmpresaReal, proposta.empresa)}
                    boletoDisponivel={isFormaPagamentoDisponivel("BOLETO", idEmpresaReal, proposta.empresa)}
                  />
                ) : null}

                {isLoadingCredit || (creditoDoBanco && !realCreditAnalysis) ? (
                  creditoFalhou && !isLoadingCredit ? (
                    <div className="mt-4 p-4 text-center rounded-2xl bg-amber-50 border border-amber-200 text-sm text-amber-800 font-semibold">
                      Não foi possível consultar o crédito do cliente. Feche e abra a janela de novo; se continuar, o faturamento segue para a análise do financeiro.
                    </div>
                  ) : (
                  <div className="mt-4 p-4 text-center rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center gap-2">
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-slate-400 border-t-transparent" />
                    <span className="text-sm text-slate-600 font-semibold">Consultando análise de crédito real...</span>
                  </div>
                  )
                ) : (
                  <div className="mt-4 space-y-4">
                    <div className="grid gap-3 grid-cols-2 xl:grid-cols-4">
                      <InfoBox label="Limite de crédito" value={formatCurrency(analiseCredito.limite)} />
                      <InfoBox label="Utilizado" value={formatCurrency(analiseCredito.utilizado)} />
                      <InfoBox label="Disponível" value={formatCurrency(analiseCredito.disponivel - form.valor)} />

                      <InfoBox label="Valor solicitado" value={formatCurrency(analiseCredito.valorSolicitado)} />
                      <InfoBox 
                        label="Faturamentos vencidos" 
                        value={analiseCredito.qtdAtrasados > 0 ? `${analiseCredito.qtdAtrasados} pendente(s)` : "Nenhum atraso"} 
                        detail={analiseCredito.qtdAtrasados > 0 ? "Requer avaliação do financeiro" : "Histórico regular"}
                        tone={analiseCredito.qtdAtrasados > 0 ? "danger" : undefined}
                      />
                      <InfoBox label="Risco de crédito" value={analiseCredito.risco} />
                    </div>

                    {analiseCredito.statusAnalise === "APROVADO" ? (
                      <div className="rounded-2xl border p-4 border-teal-200 bg-teal-50 text-teal-800">
                        <p className="font-semibold">Limite operacional disponível.</p>
                        <p className="mt-1 text-sm leading-6">
                          Cliente possui limite livre e sem atrasos. A cobrança entrará como pendência financeira aguardando autorização operacional do financeiro.
                        </p>
                      </div>
                    ) : null}
                  </div>
                )}
              </PanelCard>
            ) : null}

            <p className="text-sm text-slate-600">
              Esta proposta já possui <strong className="text-slate-900">{cobrancasDaProposta.length}</strong> cobrança(s) gerada(s).
            </p>
          </div>

          <div className="border-t border-slate-100 bg-white p-4 sm:p-5 md:p-6">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <p className="text-sm font-semibold text-slate-700">
                Proposta #{proposta.id_int} • {getRotuloModalidadeExibicao(form.tipoCobranca, form.cartaoFluxo)} • {formatCurrency(form.parcelaSelecionada?.valorFinal ?? form.valor)}
              </p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSubmitClick}
                  disabled={
                      isSaving ||
                      !tipoDisponivel ||
                      // Em centavos (lib/e-credito-botao): ponto flutuante apagava o botao (20361).
                      (form.tipoCobranca === "E-CREDITO" &&
                        eCreditoBloqueado({ valor: form.valor, saldoCredito, saldoRestante, tipoSecundario, condicaoSecundaria }))
                    }
                  className="rounded-2xl bg-[#0b2f4a] px-5 py-3 text-sm font-semibold text-white shadow-sm disabled:opacity-60"
                >
                  {isSaving ? "Gerando cobrança..." : "Gerar cobrança"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    ) : null}

      {showPendingAlert ? (
        <div className="fixed inset-0 z-[80] bg-slate-950/60 p-4 flex items-center justify-center" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-6">
            <div className="space-y-2">
              <h3 className="text-lg font-semibold text-slate-950">Aviso de Pendência</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Este cliente possui faturamento vencido em aberto. A solicitação ficará bloqueada sob avaliação do financeiro.
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setShowPendingAlert(false)}
                className="rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={async () => {
                  setShowPendingAlert(false);
                  await handleSubmit(true);
                }}
                className="rounded-2xl bg-[#0b2f4a] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#123f61]"
              >
                Enviar para avaliação
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {showDebitoModal ? (
        <div className="fixed inset-0 z-[85] bg-slate-950/60 p-4 flex items-center justify-center" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-5">
            <div className="space-y-2">
              <h3 className="text-lg font-semibold text-slate-950">Cliente com débito em aberto</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                {proposta.cliente?.nome ?? "Este cliente"} possui <strong>{formatCurrency(saldoDevedor)}</strong> em débito na conta corrente.
                Quer incluir nesta cobrança parte ou o total do débito deste cliente?
              </p>
              <p className="text-xs text-slate-500">Não é obrigatório — a cobrança pode ser gerada normalmente pelo valor da proposta.</p>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500">Valor do débito a incluir (R$)</label>
              <input
                type="text"
                inputMode="decimal"
                value={debitoInputValor}
                onChange={(e) => setDebitoInputValor(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm"
                placeholder="0,00"
              />
              <p className="text-[11px] text-slate-400">Máximo: {formatCurrency(pendenciaDebitoAlvo?.valor_saldo ?? 0)}</p>
              {pendenciaDebitoAlvo && saldoDevedor > pendenciaDebitoAlvo.valor_saldo + 0.01 ? (
                <p className="text-[11px] text-amber-600">
                  Este cliente possui outras pendências de débito além desta ({formatCurrency(saldoDevedor)} no total).
                  Esta cobrança pode incluir no máximo a pendência mais antiga; use a tela de Conta Corrente para as demais.
                </p>
              ) : null}
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setShowDebitoModal(false)}
                className="rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  setDebitoIncluido(0);
                  setDebitoResolvido(true);
                  setShowDebitoModal(false);
                  void handleSubmit(undefined, 0);
                }}
                className="rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Não incluir
              </button>
              <button
                type="button"
                onClick={() => {
                  const parsed = parseFloat(debitoInputValor.replace(",", "."));
                  const limiteReservavel = pendenciaDebitoAlvo?.valor_saldo ?? 0;
                  if (isNaN(parsed) || parsed <= 0 || parsed > limiteReservavel + 0.01) {
                    showToast({ type: "error", title: `Informe um valor entre R$ 0,01 e ${formatCurrency(limiteReservavel)}.` });
                    return;
                  }
                  const arredondado = Math.round(parsed * 100) / 100;
                  setDebitoIncluido(arredondado);
                  setDebitoResolvido(true);
                  setShowDebitoModal(false);
                  void handleSubmit(undefined, arredondado);
                }}
                className="rounded-2xl bg-[#0b2f4a] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#123f61]"
              >
                Incluir no valor
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
  }

  if (selectedCobrancaId) {
    return (
      <>
        {modalFreteDesatualizado}
        <CobrancaDetail
          cobrancaId={selectedCobrancaId}
          onClose={() => setSelectedCobrancaId(null)}
          onRefreshProposta={onRefreshProposta}
        />
      </>
    );
  }

  return (
    <div className="space-y-6">
      {/* Reenvio fase 2B (18/11/2026): diferenca de frete fora do total, PIX proprio ou abono. */}
      <DiferencaFreteReenvioBox
        idInt={Number(proposta.id_int)}
        gerarPix={gerarPixDaDiferencaDoReenvio}
        onMudou={async () => {
          await refreshCobrancas();
        }}
      />
      {/* Troca de transportadora cobrando (26/11/2026): diferença à parte, fora do total. */}
      <DiferencaFreteTrocaBox
        idInt={Number(proposta.id_int)}
        emitir={(cobrancaId) => emitirCobrancaCriadaPeloBanco(cobrancaId, proposta)}
        onMudou={async () => {
          await refreshCobrancas();
        }}
      />
      <PanelCard
        title="Cobranças já geradas"
        description="A cobrança continua nascendo dentro da proposta. O modal de criação foi simplificado para um fluxo rápido e operacional."
      >
        {cargaFalhou ? (
          // A leitura terminou e NÃO dá para confiar no resultado (falhou, ou
          // voltou sem nenhuma cobrança). Aqui a tela nao pode dizer "nenhuma
          // cobranca criada" nem oferecer "Gerar cobranca": criar as cegas
          // duplicaria uma cobranca existente que so nao foi carregada.
          <div className="rounded-3xl border border-amber-200 bg-amber-50 p-8 text-center flex flex-col items-center justify-center gap-3">
            <AlertTriangle className="h-6 w-6 text-amber-600" />
            <div>
              <p className="text-sm font-semibold text-amber-900">
                Não foi possível carregar as cobranças desta proposta.
              </p>
              <p className="mt-1 text-xs leading-relaxed text-amber-800">
                A lista não foi carregada, então não dá para afirmar que esta proposta está sem cobrança.
                Recarregue antes de gerar qualquer cobrança — criar agora pode duplicar uma existente.
              </p>
              {mensagemCarga ? (
                <p className="mt-1 text-[11px] text-amber-700">{mensagemCarga}</p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => void refreshCobrancas()}
              className="rounded-2xl border border-amber-300 bg-white px-4 py-2 text-xs font-semibold text-amber-900 transition hover:bg-amber-100"
            >
              Recarregar cobranças
            </button>
          </div>
        ) : cobrancasIndefinidas ? (
          // Ainda carregando: mesma regra — não afirma ausência nem oferece
          // "Gerar cobrança".
          <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center flex flex-col items-center justify-center gap-3">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-[#0b2f4a]" />
            <p className="text-sm font-medium text-slate-600">Carregando as cobranças desta proposta...</p>
            <button
              type="button"
              onClick={() => void refreshCobrancas()}
              className="text-xs font-semibold text-slate-500 underline underline-offset-4 hover:text-slate-700"
            >
              Demorando? Tentar novamente
            </button>
          </div>
        ) : !hasCobrancas ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center flex flex-col items-center justify-center gap-4">
            <p className="text-sm font-medium text-slate-600">
              Nenhuma cobrança criada para esta proposta ainda.
            </p>
            {saldoRestante > 0 && (
              <button
                type="button"
                onClick={async () => {
                  if (onSavePropostaRequest) {
                    setIsSaving(true);
                    const saved = await onSavePropostaRequest();
                    setIsSaving(false);
                    if (!saved) return;
                  }
                  openModal();
                }}
                disabled={isSaving || Boolean(bloqueioNovaCobranca)}
                title={bloqueioNovaCobranca ?? undefined}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#0b2f4a] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#123f61] disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isSaving ? (
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/20 border-t-white" />
                ) : null}
                {isSaving ? "Salvando..." : "Gerar cobrança"}
              </button>
            )}
            {bloqueioNovaCobranca && saldoRestante > 0 && (
              <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">{bloqueioNovaCobranca}</p>
            )}
          </div>
        ) : (
          <>
            <div className="rounded-3xl border border-[#d7e5e8] bg-slate-50 p-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="space-y-2">
                  <p className="text-sm font-semibold text-slate-800">
                    Proposta #{proposta.id_int} • {proposta.cliente.nome} • {empresa?.nome ?? proposta.empresa}
                  </p>
                  <p className="text-sm text-slate-600">
                    Total {formatCurrency(totalPropostaRounded)} • Já cobrado {formatCurrency(totalGerado)} • Saldo {formatCurrency(saldoRestante)}
                  </p>
                  {hasCobrancaExcedente ? (
                    <p className="text-xs font-semibold text-orange-700">
                      {source === "supabase"
                        ? "Atenção: o total das cobranças excede o valor total da proposta."
                        : "Cobranças excedem o valor da proposta."}
                    </p>
                  ) : null}
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={getLiberacaoPedidoLabel(liberacaoStatus)} tone={getLiberacaoPedidoTone(liberacaoStatus)} />
                    {propostaLiberada ? <StatusBadge status="LIBERADA_PARA_PEDIDO" tone="success" /> : null}
                  </div>
                </div>


              </div>

              <div className="border-t border-slate-100 bg-white p-4 sm:p-5 md:p-6">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <p className="text-sm font-semibold text-slate-700">
                    Proposta #{proposta.id_int} • Saldo restante a cobrar: <strong className="text-slate-900">{formatCurrency(saldoRestante)}</strong>
                  </p>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    {podeAbonarDiferenca && (
                      <button
                        type="button"
                        onClick={handleAbonarDiferenca}
                        disabled={isAbonando || isSaving}
                        title="Registra um desconto no valor exato do saldo pendente e recalcula a quitação (ação de administrador, registrada no Histórico)."
                        className="inline-flex items-center justify-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-5 py-3 text-sm font-semibold text-amber-800 shadow-sm transition hover:bg-amber-100 disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        {isAbonando ? (
                          <div className="h-4 w-4 animate-spin rounded-full border-2 border-amber-300 border-t-amber-700" />
                        ) : null}
                        {isAbonando ? "Abonando..." : `Abonar diferença (${formatCurrency(saldoRestante)})`}
                      </button>
                    )}
                    {saldoRestante > 0 && (
                      <button
                        type="button"
                        onClick={async () => {
                          if (onSavePropostaRequest) {
                            setIsSaving(true);
                            const saved = await onSavePropostaRequest();
                            setIsSaving(false);
                            if (!saved) return;
                          }
                          openModal();
                        }}
                        disabled={isSaving || refreshingSaldo || Boolean(bloqueioNovaCobranca)}
                        title={bloqueioNovaCobranca ?? undefined}
                        className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#0b2f4a] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#123f61] disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        {isSaving ? (
                          <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/20 border-t-white" />
                        ) : null}
                        {isSaving ? "Salvando..." : "Gerar cobrança"}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-5">
              <CobrancasDaPropostaList 
                cobrancas={cobrancasAtivas} 
                onSelectCobranca={setSelectedCobrancaId}
                onRefreshProposta={onRefreshProposta}
              />
            </div>
          </>
        )}
      </PanelCard>

      {modalOpen ? (
        <div className="fixed inset-0 z-[70] bg-slate-950/60 p-2 sm:p-6" role="dialog" aria-modal="true" onClick={(event) => {
          if (event.target === event.currentTarget) {
            closeModal();
          }
        }}>
          <div className="mx-auto flex h-[calc(100vh-1rem)] w-full max-w-6xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl sm:h-auto sm:max-h-[94vh] sm:rounded-[28px]">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 p-4 sm:p-5 md:p-6">
              <div>
                <h2 className="text-xl font-semibold text-slate-950">Criar cobrança - {pagador?.nome ?? proposta.cliente.nome}</h2>
                <p className="mt-1 text-sm text-slate-600 flex flex-wrap gap-x-2 gap-y-1">
                  <span><strong>Empresa:</strong> {empresa?.nome ?? proposta.empresa}</span>
                  <span>• <strong>Total:</strong> {formatCurrency(totalPropostaRounded)}</span>
                  <span>• <strong>Já cobrado:</strong> {formatCurrency(totalGerado)}</span>
                  <span>• <strong>Saldo:</strong> {formatCurrency(saldoRestante)}</span>
                  <span>• <strong>Proposta:</strong> #{proposta.id_int}</span>
                  <span>• <strong>Situação:</strong> {situacaoFinanceira}</span>
                </p>
                {hasCobrancaExcedente ? (
                  <p className="mt-1 text-xs font-semibold text-orange-700">
                    {source === "supabase"
                      ? "Atenção: o total das cobranças excede o valor total da proposta."
                      : "Cobranças excedem o valor da proposta."}
                  </p>
                ) : null}
              </div>
              <button type="button" onClick={closeModal} className="rounded-2xl bg-slate-100 p-2 text-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-5 md:p-6">
              <PanelCard
                title="Dados da cobrança"
                description={source === "supabase"
                  ? "Preencha os dados essenciais para gerar a cobrança real."
                  : "Preencha os dados essenciais para gerar a cobrança."}
              >
                <div className="grid gap-4 md:grid-cols-2">
                  <Field label="Empresa recebedora">
                  <select
                    value={form.id_empresa ?? 1}
                    onChange={(event) => handleEmpresaChange(Number(event.target.value))}
                    className={inputClass}
                  >
                    {EMPRESAS_RECEBEDORAS_FIXAS.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.nome}
                      </option>
                    ))}
                  </select>
                  </Field>
                  <Field label="Forma de pagamento selecionada">
                    <input readOnly value={getRotuloModalidadeExibicao(form.tipoCobranca, form.cartaoFluxo)} className={`${inputClass} cursor-not-allowed bg-slate-100 text-slate-500`} />
                  </Field>
                  {/* Checkbox, OS Ideal e Valor na mesma linha e sempre nesta ordem. O
                      espaço da OS Ideal existe mesmo desmarcado (invisível e desabilitado),
                      para o Valor não mudar de lugar ao marcar. Em tela estreita, quebra. */}
                  <div className="flex flex-wrap items-start gap-4 md:col-span-2">
                    <div className="shrink-0 space-y-2">
                      <span aria-hidden="true" className="invisible block text-xs font-semibold uppercase tracking-wide">
                        Origem
                      </span>
                      <label className="flex h-[46px] items-center gap-2 text-sm font-semibold text-slate-700">
                        <input
                          type="checkbox"
                          checked={sistemaAntigo}
                          onChange={(event) => setSistemaAntigo(event.target.checked)}
                          className="h-4 w-4 rounded border-slate-300"
                        />
                        {ROTULO_SISTEMA_ANTIGO}
                      </label>
                    </div>
                    <div className={`w-32 shrink-0 ${sistemaAntigo ? "" : "invisible"}`} aria-hidden={!sistemaAntigo}>
                      <Field label="OS Ideal *">
                        <input
                          value={form.osIdeal}
                          disabled={!sistemaAntigo}
                          inputMode="numeric"
                          pattern="[0-9]*"
                          maxLength={6}
                          onChange={(event) => {
                            const onlyNumbers = event.target.value.replace(/\D/g, "").slice(0, 6);
                            patchForm({ osIdeal: onlyNumbers });
                          }}
                          className={inputClass}
                          placeholder="Ex.: 270122"
                        />
                      </Field>
                    </div>
                    <div className="min-w-[12rem] flex-1">
                      <Field label="Valor da cobrança *">
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={form.valor}
                          onChange={(event) => {
                            setIsUserEditingValor(true);
                            patchForm({ valor: Number(event.target.value) || 0 });
                          }}
                          className={inputClass}
                        />
                        {saldoRestante < totalPropostaRounded && (
                          <p className="mt-1.5 text-xs text-amber-700 font-semibold bg-amber-50/70 border border-amber-100 rounded-xl p-2.5">
                            ⚠️ Cobrança complementar. Saldo restante: {formatCurrency(saldoRestante)}.
                          </p>
                        )}
                      </Field>
                    </div>
                  </div>

                  <div className="md:col-span-2">
                    <Field label="Observações (opcional)">
                      <textarea
                        value={form.observacao}
                        onChange={(event) => patchForm({ observacao: event.target.value })}
                        className={`${inputClass} min-h-24 resize-y`}
                        placeholder="Observação opcional"
                      />
                    </Field>
                  </div>
                </div>
              </PanelCard>

              <PanelCard
                title="Forma de pagamento"
                description="Escolha uma opção operacional."
              >
                <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-5">
                  {opcoesDoPedido.map((opcao) => {
                    const Icon = opcao.icon;
                    const selected = opcao.id === "E-FATURADO"
                      ? ["E-FATURADO", "E-RETRABALHO", "E-PERMUTA", "E-AMOSTRA"].includes(form.tipoCobranca) && !comEntrada
                      : opcao.id === "FATURADO_ENTRADA"
                      ? form.tipoCobranca === "E-FATURADO" && comEntrada
                      : opcao.id === "CARD_ASAS"
                        ? (form.tipoCobranca === "CARD_PARCELADO" && form.cartaoFluxo === "ASAS")
                        : opcao.id === "CARD_PARCELADO"
                          ? (form.tipoCobranca === "CARD_PARCELADO" && form.cartaoFluxo !== "ASAS")
                          : form.tipoCobranca === opcao.id;
                    const available = isFormaPagamentoDisponivel(opcao.id, idEmpresaReal, proposta.empresa);
                    const isActuallyDisabled = !available;
                    const disabledText = available
                      ? ""
                      : "Indisponível para esta empresa.";

                    return (
                      <button
                        key={opcao.id}
                        type="button"
                        disabled={isActuallyDisabled}
                        onClick={() => {
                          if (opcao.id === "CARD_ASAS") {
                            handleTipoChange("CARD_PARCELADO", "ASAS");
                          } else if (opcao.id === "FATURADO_ENTRADA") {
                            handleTipoChange("E-FATURADO");
                            setComEntrada(true);
                          } else {
                            handleTipoChange(opcao.id);
                          }
                        }}
                        className={`rounded-2xl border px-3 py-2 text-left transition ${
                          selected
                            ? "border-[#0f9f9a] bg-[#dff8f6]"
                            : "border-slate-200 bg-white hover:bg-slate-50"
                        } disabled:cursor-not-allowed disabled:opacity-60`}
                        title={disabledText}
                      >
                        <div className="flex items-center gap-2">
                          <Icon className="h-4 w-4 shrink-0 text-slate-700" />
                          <span className="text-sm font-semibold leading-tight text-slate-900">{opcao.label}</span>
                        </div>
                        {opcao.hint && available ? (
                          <p className="mt-1 text-[11px] leading-tight text-slate-500">{opcao.hint}</p>
                        ) : null}
                        {!available ? (
                          <p className="mt-1 text-[11px] text-slate-500">Indisponível</p>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
                {!tipoDisponivel ? (
                  <p className="mt-3 text-xs text-orange-700">{indisponibilidadeMensagem || "Indisponível para esta empresa."}</p>
                ) : null}
              </PanelCard>

              {/* Painel de parcelas removido por solicitação */}

              {form.tipoCobranca === "E-CREDITO" ? (
              <PanelCard
                title="Campos do E-Crédito"
                description="Utilize o saldo na conta corrente do cliente para abater o valor da proposta."
              >
                <div className="space-y-4">
                  <div className="grid gap-3 grid-cols-2 md:grid-cols-4">
                    <InfoBox label="Saldo de Crédito" value={formatCurrency(saldoCredito)} />
                    <InfoBox label="Saldo Restante OS" value={formatCurrency(saldoRestante)} />
                  </div>
                  {form.valor > 0 && form.valor < saldoRestante && (
                    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-800 md:col-span-4 mt-2">
                      <p className="font-semibold text-sm mb-2">Cobrança Parcial (Pagamento Combinado)</p>
                      <p className="text-xs leading-5 mb-4">
                        Restará <strong>{formatCurrency(saldoRestante - form.valor)}</strong> a ser cobrado.
                        Selecione a forma de pagamento secundária que será gerada automaticamente.
                      </p>
                      
                      <div className="grid gap-3 grid-cols-1 md:grid-cols-2">
                        <div className="flex flex-col gap-1.5">
                          <label className="text-[13px] font-semibold text-amber-900">Forma de Pagamento Secundária *</label>
                          <select
                            value={tipoSecundario}
                            onChange={(e) => setTipoSecundario(e.target.value as any)}
                            className="w-full rounded-xl border border-amber-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
                          >
                            <option value="PIX">PIX</option>
                            <option value="BOLETO">Boleto</option>
                            <option value="CARD_PARCELADO">Cartão de Crédito</option>
                            <option value="E-FATURADO">E-Faturado</option>
                          </select>
                          {faltandoNoCombinado.length > 0 && (
                            <p className="text-xs font-semibold text-red-700">
                              Seu perfil não pode gerar o restante nesta forma (falta {faltandoNoCombinado.join(" e ")}). Escolha PIX ou peça ao financeiro.
                            </p>
                          )}
                        </div>
                        
                        {tipoSecundario === "E-FATURADO" && (
                          <div className="flex flex-col gap-1.5">
                            <label className="text-[13px] font-semibold text-amber-900">Condição Secundária *</label>
                            <select
                              value={condicaoSecundaria}
                              onChange={(e) => setCondicaoSecundaria(e.target.value)}
                              className="w-full rounded-xl border border-amber-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
                            >
                              <option value="">Selecione...</option>
                              {modelosCobranca.map((m) => (
                                <option key={m.id} value={m.id}>
                                  {m.resultado}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                  {form.valor > 0 && form.valor >= saldoRestante && saldoRestante > 0 && (
                    <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-800 md:col-span-4 mt-2">
                      <p className="mb-1 text-sm font-semibold">Pagamento integral com E-Crédito</p>
                      <p className="text-xs leading-5">
                        O crédito de <strong>{formatCurrency(saldoRestante)}</strong> cobre todo o saldo desta cobrança.
                        Nenhum pagamento secundário é necessário.
                      </p>
                    </div>
                  )}
                </div>
              </PanelCard>
            ) : null}

            {isFaturado ? (
                <PanelCard
                  title="Campos mínimos do faturado"
                  description={exigeCondicaoPagamento ? "Condição de pagamento e aviso resumido de crédito." : "Aviso resumido de crédito."}
                >
                  {/* Cortesia nao tem condicao comercial a combinar. O aviso de
                      credito abaixo continua valendo para a familia inteira. */}
                  {exigeCondicaoPagamento ? (
                  <div className="max-w-md">
                      {/* A condicao de pagamento mora AQUI desde 14/09/2026, e so aparece para
                          cobranca faturada (fora cortesia). Continua obrigatoria: a validacao
                          "Selecione uma condição de pagamento." em executarSubmit nao mudou,
                          e grava forma_fatu, id_modelo_cobranca e os p_* como antes. */}
                      <Field label="Condição de pagamento *">
                        <select
                          value={modeloSelecionadoId}
                          onChange={(event) => setModeloSelecionadoId(event.target.value)}
                          className={inputClass}
                        >
                          <option value="">Selecione...</option>
                          {modelosCobranca.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.resultado}
                            </option>
                          ))}
                        </select>
                      </Field>
                    </div>
                  ) : null}

                  {comEntrada ? (
                    <FaturadoComEntradaCampos
                      totalProposta={roundMoney(proposta.resumo.valorTotal)}
                      formaEntrada={formaEntrada}
                      onFormaEntrada={setFormaEntrada}
                      valorEntrada={valorEntrada}
                      onValorEntrada={setValorEntrada}
                      pixDisponivel={isFormaPagamentoDisponivel("PIX", idEmpresaReal, proposta.empresa)}
                      boletoDisponivel={isFormaPagamentoDisponivel("BOLETO", idEmpresaReal, proposta.empresa)}
                    />
                  ) : null}

                  {isLoadingCredit || (creditoDoBanco && !realCreditAnalysis) ? (
                  creditoFalhou && !isLoadingCredit ? (
                    <div className="mt-4 p-4 text-center rounded-2xl bg-amber-50 border border-amber-200 text-sm text-amber-800 font-semibold">
                      Não foi possível consultar o crédito do cliente. Feche e abra a janela de novo; se continuar, o faturamento segue para a análise do financeiro.
                    </div>
                  ) : (
                    <div className="mt-4 p-4 text-center rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center gap-2">
                      <div className="h-4 w-4 animate-spin rounded-full border-2 border-slate-400 border-t-transparent" />
                      <span className="text-sm text-slate-600 font-semibold">Consultando análise de crédito real...</span>
                    </div>
                    )
                  ) : (
                    <div className="mt-4 space-y-4">
                      <div className="grid gap-3 grid-cols-2 xl:grid-cols-4">
                        <InfoBox label="Limite de crédito" value={formatCurrency(analiseCredito.limite)} />
                        <InfoBox label="Utilizado" value={formatCurrency(analiseCredito.utilizado)} />
                        <InfoBox label="Disponível" value={formatCurrency(analiseCredito.disponivel - form.valor)} />
                        <InfoBox label="Valor solicitado" value={formatCurrency(analiseCredito.valorSolicitado)} />
                        <InfoBox 
                          label="Faturamentos vencidos" 
                          value={analiseCredito.qtdAtrasados > 0 ? `${analiseCredito.qtdAtrasados} pendente(s)` : "Nenhum atraso"} 
                          detail={analiseCredito.qtdAtrasados > 0 ? "Requer avaliação do financeiro" : "Histórico regular"}
                          tone={analiseCredito.qtdAtrasados > 0 ? "danger" : undefined}
                        />
                        <InfoBox label="Risco de crédito" value={analiseCredito.risco} />
                      </div>

                      {analiseCredito.statusAnalise === "APROVADO" ? (
                        <div className="rounded-2xl border p-4 border-teal-200 bg-teal-50 text-teal-800">
                          <p className="font-semibold">Limite operacional disponível.</p>
                          <p className="mt-1 text-sm leading-6">
                            Cliente possui limite livre e sem atrasos. A cobrança entrará como pendência financeira aguardando autorização operacional do financeiro.
                          </p>
                        </div>
                      ) : null}
                    </div>
                  )}
                </PanelCard>
              ) : null}

              <p className="text-sm text-slate-600">
                Esta proposta já possui <strong className="text-slate-900">{cobrancasDaProposta.length}</strong> cobrança(s) gerada(s).
              </p>
            </div>

            <div className="border-t border-slate-100 bg-white p-4 sm:p-5 md:p-6">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <p className="text-sm font-semibold text-slate-700">
                  Proposta #{proposta.id_int} • {getRotuloModalidadeExibicao(form.tipoCobranca, form.cartaoFluxo)} • {formatCurrency(form.parcelaSelecionada?.valorFinal ?? form.valor)}
                </p>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleSubmitClick}
                    disabled={
                      isSaving ||
                      !tipoDisponivel ||
                      // Em centavos (lib/e-credito-botao): ponto flutuante apagava o botao (20361).
                      (form.tipoCobranca === "E-CREDITO" &&
                        eCreditoBloqueado({ valor: form.valor, saldoCredito, saldoRestante, tipoSecundario, condicaoSecundaria }))
                    }
                    className="rounded-2xl bg-[#0b2f4a] px-5 py-3 text-sm font-semibold text-white shadow-sm disabled:opacity-60"
                  >
                    {isSaving ? "Gerando cobrança..." : "Gerar cobrança"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {showPendingAlert ? (
        <div className="fixed inset-0 z-[80] bg-slate-950/60 p-4 flex items-center justify-center animate-fade-in" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-6">
            <div className="space-y-2">
              <h3 className="text-lg font-semibold text-slate-950">Aviso de Pendência</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Este cliente possui faturamento vencido em aberto. A solicitação ficará bloqueada sob avaliação do financeiro.
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setShowPendingAlert(false)}
                className="rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={async () => {
                  setShowPendingAlert(false);
                  await handleSubmit(true);
                }}
                className="rounded-2xl bg-[#0b2f4a] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#123f61]"
              >
                Enviar para avaliação
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {showDebitoModal ? (
        <div className="fixed inset-0 z-[85] bg-slate-950/60 p-4 flex items-center justify-center animate-fade-in" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-5">
            <div className="space-y-2">
              <h3 className="text-lg font-semibold text-slate-950">Cliente com débito em aberto</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                {proposta.cliente?.nome ?? "Este cliente"} possui <strong>{formatCurrency(saldoDevedor)}</strong> em débito na conta corrente.
                Quer incluir nesta cobrança parte ou o total do débito deste cliente?
              </p>
              <p className="text-xs text-slate-500">Não é obrigatório — a cobrança pode ser gerada normalmente pelo valor da proposta.</p>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500">Valor do débito a incluir (R$)</label>
              <input
                type="text"
                inputMode="decimal"
                value={debitoInputValor}
                onChange={(e) => setDebitoInputValor(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm"
                placeholder="0,00"
              />
              <p className="text-[11px] text-slate-400">Máximo: {formatCurrency(pendenciaDebitoAlvo?.valor_saldo ?? 0)}</p>
              {pendenciaDebitoAlvo && saldoDevedor > pendenciaDebitoAlvo.valor_saldo + 0.01 ? (
                <p className="text-[11px] text-amber-600">
                  Este cliente possui outras pendências de débito além desta ({formatCurrency(saldoDevedor)} no total).
                  Esta cobrança pode incluir no máximo a pendência mais antiga; use a tela de Conta Corrente para as demais.
                </p>
              ) : null}
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setShowDebitoModal(false)}
                className="rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  setDebitoIncluido(0);
                  setDebitoResolvido(true);
                  setShowDebitoModal(false);
                  void handleSubmit(undefined, 0);
                }}
                className="rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Não incluir
              </button>
              <button
                type="button"
                onClick={() => {
                  const parsed = parseFloat(debitoInputValor.replace(",", "."));
                  const limiteReservavel = pendenciaDebitoAlvo?.valor_saldo ?? 0;
                  if (isNaN(parsed) || parsed <= 0 || parsed > limiteReservavel + 0.01) {
                    showToast({ type: "error", title: `Informe um valor entre R$ 0,01 e ${formatCurrency(limiteReservavel)}.` });
                    return;
                  }
                  const arredondado = Math.round(parsed * 100) / 100;
                  setDebitoIncluido(arredondado);
                  setDebitoResolvido(true);
                  setShowDebitoModal(false);
                  void handleSubmit(undefined, arredondado);
                }}
                className="rounded-2xl bg-[#0b2f4a] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#123f61]"
              >
                Incluir no valor
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {telefoneModalOpen ? (
      <CorrigirTelefonePagadorModal
        isOpen={true}
        onClose={() => setTelefoneModalOpen(false)}
        pagador={pagador ? { idCliente: pagador.idCliente, nome: pagador.nome } : null}
        fontes={fonesDoPagadorAtual ?? { whatsapp1: null, whatsapp2: null, telefoneFixo: null }}
        modalidade={modalidadeBloqueada}
        somenteCelular={somenteCelularNoModal}
        onSalvo={(whatsapp1Normalizado) => {
          // Reflete a gravação no estado local para o gate liberar na hora, sem
          // depender de reabrir o modal ou reler o cadastro.
          setFonesPagador((atual) =>
            atual ? { ...atual, whatsapp1: whatsapp1Normalizado } : atual
          );
          showToast({
            type: "success",
            title: "Telefone atualizado no cadastro",
            description: "Pode gerar a cobrança."
          });
        }}
      />
      ) : null}

      {modalFreteDesatualizado}
    </div>
  );
}

function CobrancasDaPropostaList({ cobrancas, onSelectCobranca, onRefreshProposta }: { cobrancas: Cobranca[], onSelectCobranca: (id: string) => void, onRefreshProposta?: () => void }) {
  const { showToast } = useAppToast();
  const { user } = useAuth();
  const [cobrancaParaExcluir, setCobrancaParaExcluir] = useState<Cobranca | null>(null);
  const [cobrancaParaDevolver, setCobrancaParaDevolver] = useState<Cobranca | null>(null);

  // Boleto baixando agora (id da cobrança), para travar o botão no clique.
  const [baixandoBoletoId, setBaixandoBoletoId] = useState<string | null>(null);

  // "Baixar boleto" (21/10/2026): entrega o PDF como "<pedido> - <cliente>.pdf"
  // em vez de "boleto-publico". O PDF vem do Storage, o mesmo arquivo do link
  // público (ver lib/nome-arquivo-boleto). Se não der, abre o link de sempre.
  async function baixarBoleto(cobranca: Cobranca, boletoUrl: string) {
    const client = getSupabaseClient();
    const base = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
    setBaixandoBoletoId(cobranca.id);
    try {
      const resultado = client && base
        ? await baixarBoletoComNome(client, {
            id_int: cobranca.id_int,
            id_pagamento: cobranca.id_pagamento,
            cliente: cobranca.cliente,
            url_pdf: boletoUrl
          }, base)
        : null;
      if (resultado?.ok) {
        salvarArquivoNoNavegador(resultado.arquivo, resultado.nome);
        return;
      }
      const aberta = window.open(boletoUrl, "_blank", "noopener,noreferrer");
      if (!aberta) {
        showToast({ type: "warning", title: "Não foi possível baixar o boleto", description: "Libere as janelas deste site e tente de novo." });
      }
    } finally {
      setBaixandoBoletoId(null);
    }
  }

  // Cancelar cobrança exige permissão. `cobrancas.cancel` = poder financeiro pleno;
  // `propostas.cancelar_cobranca_nao_paga` = só cobrança não paga da própria proposta.
  // A rota /api/cobrancas/cancelar-externo revalida permissão, escopo e estado.
  const podeCancelarCobranca = Boolean(
    user?.isSuperAdmin ||
    user?.isAdmin ||
    hasPermissao(user, "cobrancas.cancel") ||
    hasPermissao(user, "propostas.cancelar_cobranca_nao_paga")
  );

  const handleAbrirCheckout = async (url: string) => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      showToast({
        type: "success",
        title: "Link do checkout copiado."
      });
    } catch (err) {
      console.error("[PropostaCobrancaPanel] Erro ao copiar link do checkout:", err);
    }
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleCopyUrl = async (url: string | undefined) => {
    if (!url) {
      showToast({ type: "error", title: "URL indisponível." });
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      showToast({ type: "success", title: "URL copiada com sucesso." });
    } catch {
      showToast({ type: "error", title: "Erro ao copiar URL." });
    }
  };



  if (!cobrancas.length) {
    return (
      <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-5 text-sm text-slate-500 text-center">
        Nenhuma cobrança criada para esta proposta ainda.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {cobrancas.map((cobranca) => {
        const valorCobranca = getValorCobranca(cobranca);
        const tipoNormalized = cobranca.tipo_cobranca?.trim().toUpperCase().replace(/_/g, "-");
        // Predicado único (cobrancas-utils): cobre E-CREDITO e a família faturado
        // inteira. Antes aqui só havia `isFaturado`, testando E-FATURADO e
        // FATURADO — E-CREDITO caía no ramo genérico e oferecia "Abrir checkout"
        // para um abatimento de saldo em conta corrente.
        const temLinkExterno = cobrancaTemLinkExterno(cobranca);
        const isBoleto = tipoNormalized === "BOLETO";
        const isPix = tipoNormalized === "PIX";
        const isCard = tipoNormalized === "CARD-PARCELADO" || tipoNormalized === "CARD_PARCELADO";
        const boletoUrl = cobranca.url_pdf || cobranca.pix_copia_cola || "";

        return (
          <div
            key={cobranca.id}
            className="rounded-2xl border border-slate-200 bg-white hover:border-slate-300 transition duration-150 shadow-sm"
          >
            {/* Desktop Layout */}
            <div className="hidden lg:grid lg:grid-cols-[1fr_1.3fr_1.3fr_1fr_1.2fr_2.2fr] lg:gap-4 lg:items-center p-4">
              {/* Col 1: Identificador */}
              <div className="truncate">
                <p className="text-sm font-bold text-slate-900">{cobranca.id_pagamento}</p>
              </div>

              {/* Col 2: Cliente */}
              <div className="truncate" title={cobranca.cliente}>
                <p className="text-xs text-slate-600 truncate">{cobranca.cliente}</p>
              </div>

              {/* Col 3: Tipo + OS Ideal */}
              <div>
                <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-800">
                  {getCobrancaTipoLabel(cobranca.tipo_cobranca)}
                </span>
                {rotuloDaCobrancaForaDaProposta(cobranca) ? (
                  <span
                    className="ml-1 inline-flex items-center rounded-md bg-sky-100 px-2 py-0.5 text-[10px] font-semibold text-sky-800"
                    title="Fora do total e do pago da proposta, e fora da venda."
                  >
                    {rotuloDaCobrancaForaDaProposta(cobranca)}
                  </span>
                ) : null}
                <p className="mt-1 text-[11px] text-slate-500">
                  OS: <span className="font-semibold text-slate-700">{cobranca.os_ideal || "-"}</span>
                </p>
              </div>

              {/* Col 4: Valor */}
              <div>
                <p className="text-sm font-bold text-slate-900">
                  {formatCurrency(valorCobranca)}
                </p>
                {cobranca.tipo_cobranca === "CARD_PARCELADO" && cobranca.cartao_parcelas ? (
                  <p className="text-[10px] text-slate-500">{cobranca.cartao_parcelas}x</p>
                ) : null}
              </div>

              {/* Col 5: Confirmação */}
              <div>
                {cobranca.status === "CANCELADO" ? (
                  <StatusBadge status="CANCELADO" />
                ) : cobranca.confirmado ? (
                  <StatusBadge status="CONFIRMADO" />
                ) : isCreditoPendente(cobranca) ? (
                  <StatusBadge status="AGUARDANDO_CREDITO" />
                ) : cobranca.status === "A_VENCER" ? (
                  <StatusBadge status="A_VENCER" />
                ) : cobranca.status === "PAID" ? (
                  // Pago e aguardando conferência. A lista caía no genérico
                  // "Não confirmado" enquanto o detalhe da mesma cobrança já
                  // dizia "Pago / A liberar" — o vendedor lia como não pago.
                  <StatusBadge status="PAGO_A_LIBERAR" />
                ) : (
                  <StatusBadge status="NAO_CONFIRMADO" />
                )}
              </div>

              {/* Col 6: Ações */}
              <div className="flex flex-wrap sm:flex-nowrap items-center justify-end gap-2 w-full sm:w-auto">
                {isBoleto ? (
                  <>
                    {boletoUrl ? (
                      <button
                        type="button"
                        onClick={() => void baixarBoleto(cobranca, boletoUrl)}
                        disabled={baixandoBoletoId === cobranca.id}
                        title="Baixa o PDF com o número do pedido e o nome do cliente"
                        className="h-10 min-w-[120px] px-4 inline-flex items-center justify-center rounded-xl text-sm font-semibold whitespace-nowrap bg-teal-600 text-white hover:bg-teal-700 shadow-sm transition disabled:opacity-60 disabled:cursor-wait"
                      >
                        {baixandoBoletoId === cobranca.id ? "Baixando..." : "Baixar boleto"}
                      </button>
                    ) : (
                      <button
                        disabled
                        className="h-10 min-w-[120px] px-4 inline-flex items-center justify-center rounded-xl text-sm font-semibold whitespace-nowrap bg-slate-200 text-slate-400 cursor-not-allowed transition"
                        title="Boleto ainda não disponível"
                      >
                        Indisponível
                      </button>
                    )}
                  </>
                ) : isPix ? (
                  <>
                    {pixEmPreparacao(cobranca) && (
                      <span data-pix-em-preparacao title="O banco aceitou a cobrança e ainda não emitiu o QR. Ele aparece aqui sozinho quando o banco concluir." className="inline-flex items-center justify-center rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 whitespace-nowrap">
                        {SELO_PIX_EM_PREPARACAO}
                      </span>
                    )}
                    {cobranca.pix_copia_cola && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(cobranca.pix_copia_cola || "");
                            showToast({ type: "success", title: "PIX Copia e Cola copiado!" });
                          } catch {
                            showToast({ type: "error", title: "Erro ao copiar PIX." });
                          }
                        }}
                        className="h-10 min-w-[120px] px-4 inline-flex items-center justify-center rounded-xl text-sm font-semibold whitespace-nowrap border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition"
                        title="Copiar código PIX"
                      >
                        Pix Copia e cola
                      </button>
                    )}
                  </>
                ) : isCard ? (
                  <>
                    {cobranca.cartao_checkout_url ? (
                      <a
                        href={cobranca.cartao_checkout_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-10 min-w-[120px] px-4 inline-flex items-center justify-center rounded-xl text-sm font-semibold whitespace-nowrap bg-teal-600 text-white hover:bg-teal-700 shadow-sm transition"
                      >
                        Abrir checkout
                      </a>
                    ) : cobranca.url_cobranca ? (
                      <button
                        type="button"
                        onClick={() => handleAbrirCheckout(cobranca.url_cobranca || "")}
                        className="h-10 min-w-[120px] px-4 inline-flex items-center justify-center rounded-xl text-sm font-semibold whitespace-nowrap border border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100 transition"
                      >
                        Abrir checkout
                      </button>
                    ) : (
                      <button
                        disabled
                        className="h-10 min-w-[120px] px-4 inline-flex items-center justify-center rounded-xl text-sm font-semibold whitespace-nowrap bg-slate-200 text-slate-400 cursor-not-allowed transition"
                        title="Página do cartão ainda não disponível"
                      >
                        Indisponível
                      </button>
                    )}
                  </>
                ) : (
                  cobranca.url_cobranca && temLinkExterno && (
                    <button
                      type="button"
                      onClick={() => handleAbrirCheckout(cobranca.url_cobranca || "")}
                      className="h-10 min-w-[120px] px-4 inline-flex items-center justify-center rounded-xl text-sm font-semibold whitespace-nowrap border border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100 transition"
                    >
                      Abrir checkout
                    </button>
                  )
                )}

                {/* Fora da cadeia de ramos acima, este botão era renderizado
                    SEMPRE — só desabilitado quando não havia nenhum código. Com
                    a url_cobranca que o próprio fluxo do crédito grava, ele
                    ficava ativo no E-Crédito. */}
                {temLinkExterno && (
                  <button
                    type="button"
                    onClick={() => handleCopyUrl(cobranca.url_cobranca || cobranca.cartao_checkout_url || cobranca.pix_copia_cola || cobranca.linha_digitavel)}
                    disabled={!(cobranca.url_cobranca || cobranca.cartao_checkout_url || cobranca.pix_copia_cola || cobranca.linha_digitavel)}
                    className="h-10 min-w-[120px] px-4 inline-flex items-center justify-center rounded-xl text-sm font-semibold whitespace-nowrap border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Copy className="mr-2 h-4 w-4" />
                    Copiar
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onSelectCobranca(cobranca.id)}
                  className="h-10 min-w-[120px] px-4 inline-flex items-center justify-center rounded-xl text-sm font-semibold whitespace-nowrap bg-[#0b2f4a] text-white hover:bg-[#123f61] transition"
                >
                  Ver cobrança
                </button>

                <button
                  type="button"
                  disabled={!podeCancelarCobranca}
                  onClick={() => setCobrancaParaExcluir(cobranca)}
                  title={
                    !podeCancelarCobranca ? "Sem permissão para cancelar cobrança" : "Cancelar cobrança"
                  }
                  className="h-10 min-w-[120px] px-4 inline-flex items-center justify-center rounded-xl text-sm font-semibold whitespace-nowrap bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 disabled:opacity-40 disabled:cursor-not-allowed transition"
                >
                  Excluir
                </button>

                {podeRegistrarDevolucao(user) && cobrancaAceitaDevolucao(cobranca) ? (
                  <button
                    type="button"
                    onClick={() => setCobrancaParaDevolver(cobranca)}
                    title="Registrar devolução feita no app do banco e cancelar o pedido"
                    className="h-10 min-w-[120px] px-4 inline-flex items-center justify-center rounded-xl text-sm font-semibold whitespace-nowrap bg-rose-600 text-white hover:bg-rose-700 transition"
                  >
                    Registrar devolução
                  </button>
                ) : null}

              </div>
            </div>

            {/* Mobile Layout */}
            <div className="lg:hidden p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-bold text-slate-900">{cobranca.id_pagamento}</p>
                  <p className="text-xs text-slate-500 truncate max-w-[200px]" title={cobranca.cliente}>
                    {cobranca.cliente}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-slate-900">
                    {formatCurrency(valorCobranca)}
                  </p>
                  <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-800">
                    {getCobrancaTipoLabel(cobranca.tipo_cobranca)}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-x-4 gap-y-2 py-2 border-t border-b border-slate-100 text-xs">
                <div>
                  <span className="text-slate-500">OS Ideal: </span>
                  <span className="font-semibold text-slate-800">{cobranca.os_ideal || "-"}</span>
                </div>
                <div>
                  <span className="text-slate-500">Confirmado: </span>
                  <span className="font-semibold text-slate-800">{cobranca.confirmado ? "Sim" : "Não"}</span>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                <div>
                  {cobranca.status === "CANCELADO" ? (
                    <StatusBadge status="CANCELADO" />
                  ) : cobranca.confirmado ? (
                    <StatusBadge status="CONFIRMADO" />
                  ) : isCreditoPendente(cobranca) ? (
                    <StatusBadge status="AGUARDANDO_CREDITO" />
                  ) : cobranca.status === "A_VENCER" ? (
                    <StatusBadge status="A_VENCER" />
                  ) : cobranca.status === "PAID" ? (
                    // Mesma regra do bloco acima e do detalhe da cobrança.
                    <StatusBadge status="PAGO_A_LIBERAR" />
                  ) : (
                    <StatusBadge status="NAO_CONFIRMADO" />
                  )}
                </div>

                <div className="flex items-center gap-1.5 flex-wrap justify-end">
                  <button
                    type="button"
                    disabled={!podeCancelarCobranca}
                    onClick={() => setCobrancaParaExcluir(cobranca)}
                    title={
                      !podeCancelarCobranca ? "Sem permissão para cancelar cobrança" : "Cancelar cobrança"
                    }
                    className="inline-flex items-center justify-center rounded-xl bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-100 disabled:opacity-40 disabled:cursor-not-allowed border border-red-200"
                  >
                    Excluir
                  </button>
                  {podeRegistrarDevolucao(user) && cobrancaAceitaDevolucao(cobranca) ? (
                    <button
                      type="button"
                      onClick={() => setCobrancaParaDevolver(cobranca)}
                      title="Registrar devolução feita no app do banco e cancelar o pedido"
                      className="inline-flex items-center justify-center rounded-xl bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-700"
                    >
                      Registrar devolução
                    </button>
                  ) : null}
                  {isBoleto ? (
                    <>
                      {boletoUrl ? (
                        <button
                          type="button"
                          onClick={() => void baixarBoleto(cobranca, boletoUrl)}
                          disabled={baixandoBoletoId === cobranca.id}
                          title="Baixa o PDF com o número do pedido e o nome do cliente"
                          className="inline-flex items-center justify-center rounded-xl bg-teal-600 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-700 shadow-sm disabled:opacity-60 disabled:cursor-wait"
                        >
                          {baixandoBoletoId === cobranca.id ? "Baixando..." : "Baixar boleto"}
                        </button>
                      ) : (
                        <button
                          disabled
                          className="inline-flex items-center justify-center rounded-xl bg-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-400 cursor-not-allowed"
                        >
                          Indisponível
                        </button>
                      )}
                    </>
                  ) : isPix ? (
                    <>
                      {cobranca.url_cobranca && (
                        <button
                          type="button"
                          onClick={() => handleAbrirCheckout(cobranca.url_cobranca || "")}
                          className="inline-flex items-center justify-center rounded-xl border border-teal-200 bg-teal-50 px-2.5 py-1.5 text-xs font-semibold text-teal-800 transition hover:bg-teal-100"
                        >
                          Abrir checkout
                        </button>
                      )}
                      {pixEmPreparacao(cobranca) && (
                        <span data-pix-em-preparacao title="O banco aceitou a cobrança e ainda não emitiu o QR. Ele aparece aqui sozinho quando o banco concluir." className="inline-flex items-center justify-center rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 whitespace-nowrap">
                          {SELO_PIX_EM_PREPARACAO}
                        </span>
                      )}
                      {cobranca.pix_copia_cola && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(cobranca.pix_copia_cola || "");
                              showToast({ type: "success", title: "PIX Copia e Cola copiado!" });
                            } catch {
                              showToast({ type: "error", title: "Erro ao copiar PIX." });
                            }
                          }}
                          className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                          title="Copiar código PIX"
                        >
                          Pix Copia e cola
                        </button>
                      )}
                    </>
                  ) : isCard ? (
                    <>
                      {cobranca.cartao_checkout_url ? (
                        <a
                          href={cobranca.cartao_checkout_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center rounded-xl bg-teal-600 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-700 shadow-sm"
                        >
                          Abrir checkout cartão
                        </a>
                      ) : cobranca.url_cobranca ? (
                        <button
                          type="button"
                          onClick={() => handleAbrirCheckout(cobranca.url_cobranca || "")}
                          className="inline-flex items-center justify-center rounded-xl border border-teal-200 bg-teal-50 px-2.5 py-1.5 text-xs font-semibold text-teal-800 transition hover:bg-teal-100"
                        >
                          Escolher parcelas
                        </button>
                      ) : (
                        <button
                          disabled
                          className="inline-flex items-center justify-center rounded-xl bg-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-400 cursor-not-allowed"
                        >
                          Indisponível
                        </button>
                      )}
                    </>
                  ) : (
                    cobranca.url_cobranca && temLinkExterno && (
                      <button
                        type="button"
                        onClick={() => handleAbrirCheckout(cobranca.url_cobranca || "")}
                        className="inline-flex items-center justify-center rounded-xl border border-teal-200 bg-teal-50 px-2.5 py-1.5 text-xs font-semibold text-teal-800 transition hover:bg-teal-100"
                      >
                        Abrir checkout
                      </button>
                    )
                  )}
                  {/* Mesma regra do layout acima: sem link externo, sem botão. */}
                  {temLinkExterno && (
                    <button
                      type="button"
                      onClick={() => handleCopyUrl(cobranca.url_cobranca || cobranca.cartao_checkout_url || cobranca.pix_copia_cola || cobranca.linha_digitavel)}
                      disabled={!(cobranca.url_cobranca || cobranca.cartao_checkout_url || cobranca.pix_copia_cola || cobranca.linha_digitavel)}
                      className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
                      title="Copiar link"
                    >
                      <Copy className="mr-1.5 h-3.5 w-3.5" />
                      Copiar
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onSelectCobranca(cobranca.id)}
                    className="inline-flex items-center justify-center rounded-xl bg-[#0b2f4a] px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#123f61]"
                  >
                    Ver
                  </button>


                </div>
              </div>
            </div>
          </div>
        );
      })}

      {cobrancaParaDevolver && cobrancaParaDevolver.id_int ? (
        <RegistrarDevolucaoModal
          aberto
          idInt={Number(cobrancaParaDevolver.id_int)}
          idCobranca={cobrancaParaDevolver.id}
          onFechar={() => setCobrancaParaDevolver(null)}
          onConcluido={() => onRefreshProposta?.()}
        />
      ) : null}
      {cobrancaParaExcluir ? (
        <CancelCobrancaModal
          isOpen={true}
          onClose={() => setCobrancaParaExcluir(null)}
          cobrancaId={cobrancaParaExcluir.id}
          // Painel de Pagamentos das Propostas não é a Conferência: fluxo antigo,
          // sem cancelamento de cobrança paga por aqui.
          isCobrancaPaga={false}
          mesFechadoLabel={null}
          tipoCobranca={cobrancaParaExcluir.tipo_cobranca}
          cobranca={cobrancaParaExcluir}
          onSuccess={() => {
            setCobrancaParaExcluir(null);
            onRefreshProposta?.();
          }}
        />
      ) : null}
    </div>
  );
}

function getValorCobranca(cobranca: Cobranca) {
  const tipoNormalized = cobranca.tipo_cobranca?.trim().toUpperCase().replace(/_/g, "-");
  if (tipoNormalized === "CARD-PARCELADO" && typeof cobranca.cartao_valor_final === "number" && cobranca.cartao_valor_final > 0) {
    return cobranca.cartao_valor_final;
  }
  return cobranca.valor;
}



function getEmpresaIdByNome(nome: string | undefined): number {
  if (!nome) return 1;
  const normalized = nome.trim().toUpperCase();
  if (normalized.includes("IDEAL GRÁFICA") || normalized.includes("IDEAL GRAFICA") || normalized.includes("INGRESSO IDEAL")) {
    return 1;
  }
  if (normalized.includes("IDEAL BIRÔ") || normalized.includes("IDEAL BIRO") || normalized.includes("BIRO")) {
    return 2;
  }
  if (normalized.includes("E3 BRINDES") || normalized.includes("E3")) {
    return 3;
  }
  return 1; // Default
}
