"use client";

import { useEffect, useState, useCallback, useMemo, useRef, Fragment } from "react";
import { ehNotaDeVenda, ehTipoDevolucao, ehTipoRemessa } from "@/lib/fiscal/tipo-nota";
import { linhaUnicaDaRemessa } from "@/lib/fiscal/remessa-antecipada";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  AlertTriangle,
  Loader2,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  RefreshCw,
  Info,
  Save,
  Check,
  ExternalLink,
  FileCode,
  Building,
  User,
  Truck,
  CreditCard,
  Layers,
  MapPin,
  ClipboardList,
  ArrowLeft,
  FileText,
  Send
} from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase/client";
import { useAppToast } from "@/components/common/AppToast";
import { formatCurrency } from "@/lib/formatters/currency";
import { formatDateTime, formatDataCivil } from "@/lib/formatters/date";
import { StatusBadge } from "@/components/common/StatusBadge";
import {
  buscarEnderecoDestinatario,
  citarRemessaAntecipadaNaVenda,
  salvarRecebedorDoEndereco
} from "@/features/nfe/services/remessa.service";
import { lerAvisoDeRemessaDoPedido } from "@/features/fiscal/services/aviso-remessa.service";
import { FaixaDeRemessa } from "@/features/fiscal/components/AvisoDeRemessa";
import { SelosDeObservacao } from "@/features/fiscal/components/SelosDeObservacao";
import { useObservacoesDoPedido } from "@/features/fiscal/hooks/useObservacoesDoPedido";
import {
  LIMITE_INFORMACOES_COMPLEMENTARES_NFE,
  complementaresComObservacao,
  internaForaDaNota,
  observacaoJaNoTexto,
  tamanhoNoXmlDaNfe,
  textoDepoisDeReler
} from "@/features/fiscal/lib/observacao-nota-fiscal";
import type { AvisoDeRemessa } from "@/features/fiscal/lib/aviso-remessa";
import {
  getNfeById,
  getNfeItems,
  getNfePagamentos,
  getNfeValidationGeral,
  prepararEnvioNfe,
  montarPayloadNfe,
  updateNfeDraft,
  trocarEmpresaNfe,
  gerarPagamentosNfe,
  lerSugestaoEntradaBoletoDoPedido,
  ajustarEntradaDasParcelas,
  sincronizarFormaDaNota,
  getTransportadoras,
  insertNfeItem,
  deleteNfeItem,
  recalcularTotaisNfe,
  preencherTransportadoraPelaExpedicao,
  searchActiveProducts,
  updateNfeItem,
  recreateSinglePayment,
  notaEhRemessaAntesDaVenda,
  previewNfeRascunho,
  invalidateNfePayments,
  getAlertasNfe,
  getNfeDisplayStatus,
  resolverDestinoFiscal,
  ufDaEmpresaEmitente,
  cfopDeVenda,
  cfopDaNatureza,
  tributacaoDaNatureza,
  type TributacaoDoItem,
  destinoDaOperacao,
  type DestinoFiscal,
  getNotaEventos,
  getBoletosAtivosDaProposta,
  getNaturezasOperacaoNfe,
  rotuloDaNaturezaOperacao,
  type NaturezaOperacaoNfe,
  type BoletoAtivoDaProposta,
  type SupabaseNotaEventoRow,
  type SimpleProduct
} from "../services/nfe.service";
import type { SupabaseNfeRow, SupabaseNfeItemRow, SupabaseNfePagamentoRow, NfeReadModel } from "../types";
import { OPCOES_TIPO_CONTRIBUINTE } from "@/lib/fiscal/tipo-contribuinte";
import { ehCadastroSubstituido } from "@/features/orcamentos/lib/transportadoras-parceiras";
import { escolherEnderecoPrincipal } from "@/lib/fiscal/endereco-principal";
import {
  ambienteExibido,
  rotuloAmbiente,
  textoAmbiente,
  ambienteEhProducao,
  avisoDaPreviaTecnica
} from "@/features/nfe/lib/ambiente-exibido";
import { mapSupabaseNfeRowToReadModel } from "../mappers";
import {
  FORMA_BOLETO,
  FORMA_PIX,
  FORMAS_DA_ENTRADA,
  atualizarFraseDaEntrada,
  descreverParcelas,
  diferencasDoFaturadoComEntrada,
  entradaComecaLigada,
  formaDaEntradaParaOGerador,
  formaDoGeradorPelasParcelas,
  fraseDaEntrada,
  geradorComecaFechado,
  problemaDaEntrada,
  parcelasJaTemEntradaComFormaPropria,
  rotuloDaFormaFiscal,
  salvarMudouAsParcelas,
  salvarRecriaParcelaAVista,
  temFraseDaEntrada,
  vencimentoBarraConclusao,
  type SugestaoEntradaBoleto
} from "@/features/nfe/lib/pagamento-entrada-boleto";
import { EmissaoNfeModal } from "@/features/fiscal/components/EmissaoNfeModal";
import {
  listarModelosCobranca,
  parcelasDoModelo,
  buscarModeloCobrancaDaProposta,
  combinacaoDasParcelasGravadas,
  correspondeAoModelo,
  modeloCorrespondente
} from "@/features/cobrancas/services/modelos-cobranca";
import type { ModeloCobranca } from "@/features/cobrancas/types";
import {
  levantarPendencias,
  pendenciasQueImpedem,
  pendenciasDeLayout,
  campoDoItem,
  CAMPO_CONSUMIDOR_FINAL,
  CAMPO_TIPO_CONTRIBUINTE,
  CAMPO_MODALIDADE_FRETE,
  CAMPO_DEST_NOME,
  CAMPO_DEST_LOGRADOURO,
  CAMPO_DEST_NUMERO,
  CAMPO_DEST_COMPLEMENTO,
  CAMPO_DEST_BAIRRO,
  CAMPO_NATUREZA_OPERACAO,
  CAMPO_TRANSPORTADORA_NOME,
  type Pendencia,
  type BlocoNfe
} from "../pendencias";
import {
  estourosDeLayoutNfe,
  type EstouroDeLayout
} from "@/features/fiscal/lib/limites-layout-nfe";
import {
  ConferenciaLateral,
  BlocoConferencia,
  ancoraDoBloco,
  type EstadoBloco
} from "./ConferenciaNfe";
import { useAuth } from "@/features/auth/AuthProvider";
import { hasPermissao } from "@/features/auth/usuarios.service";

interface ClienteData {
  nome?: string | null;
  documento?: string | null;
  inscricao_estadual?: string | null;
  ins_estadual?: string | null;
  email?: string | null;
  cep?: string | null;
  cidade?: string | null;
  uf?: string | null;
  bairro?: string | null;
  logradouro?: string | null;
  numero?: string | null;
}

interface EmpresaData {
  cnpj?: string | null;
  inscricao_estadual?: string | null;
  uf?: string | null;
  /**
   * O ambiente VIGENTE de NF-e da emitente. Já vinha no `select("*")` que carrega
   * a empresa; só não estava declarado aqui. É o que a tela mostra enquanto a
   * nota não foi transmitida — ver `lib/ambiente-exibido`.
   */
  ambiente_nfe?: string | null;
}

interface EnderecoData {
  id?: string | number | null;
  cep?: string | null;
  endereco?: string | null;
  numero?: string | null;
  complemento?: string | null;
  bairro?: string | null;
  cidade?: string | null;
  uf?: string | null;
  tipo_endereco?: string | null;
  data_criacao?: string | null;
  obs?: string | null;
}

interface ValidationData {
  pode_emitir?: boolean;
  pendencias_texto?: string[] | null;
}

interface TransportadoraSimple {
  id_cliente: number;
  nome?: string | null;
  fantasia?: string | null;
  documento?: string | null;
  cidade_uf?: string | null;
}

interface NfeDetailPageProps {
  noteId: string;
}

/**
 * As antigas abas viraram os blocos da conferência única. O nome ficou: é o
 * mesmo rótulo que a lista de pendências usa como bloco de origem.
 */
type TabName = BlocoNfe;

/** Ordem em que a conferência acontece — vale para a lateral e para a pilha. */
const BLOCOS_DA_NOTA: BlocoNfe[] = [
  "Resumo",
  "Emitente",
  "Destinatário",
  "Itens",
  "Transporte/Frete",
  "Pagamentos",
  "Totais",
  "Informações adicionais",
  "Validação",
  "Documentos/Preview"
];

/**
 * Nunca nascem recolhidos, mesmo sem pendência: são os dois blocos que o
 * operador abre em toda nota para conferir linha a linha. Recolhê-los deixava
 * a página curta e a conferência mais lenta.
 */
const BLOCOS_SEMPRE_ABERTOS: BlocoNfe[] = ["Itens", "Pagamentos"];

/**
 * Os três campos do painel de tributação do item.
 *
 * Os `id` são os que `pendencias.ts` já apontava em ITEM_SEM_ICMS_CST,
 * ITEM_SEM_PIS_CST e ITEM_SEM_COFINS_CST — antes deste painel eles não existiam
 * no DOM, e clicar na pendência abria a aba sem levar a lugar nenhum.
 */
const CAMPOS_TRIBUTACAO = [
  { campo: "icms_situacao_tributaria", id: "icms-cst", rotulo: "CSOSN (ICMS)" },
  { campo: "pis_situacao_tributaria", id: "pis-cst", rotulo: "CST PIS" },
  { campo: "cofins_situacao_tributaria", id: "cofins-cst", rotulo: "CST COFINS" }
] as const satisfies readonly { campo: keyof TributacaoDoItem; id: string; rotulo: string }[];

/** Aba Pagamentos (24/11/2026): as datas do gerador são as da nota, não as dos boletos do banco. */
const LINHA_DATAS_NA_NOTA =
  "Estas datas saem na nota. Os boletos do Contas a Receber são gerados no Registro de recebíveis.";

export function NfeDetailPage({ noteId }: NfeDetailPageProps) {
  const router = useRouter();
  const { showToast } = useAppToast();

  // Active Tab
  const [activeTab, setActiveTab] = useState<TabName>("Resumo");
  /** Recolher/abrir escolhido na mão. Só o que o operador tocou aparece aqui. */
  const [blocosAbertos, setBlocosAbertos] = useState<Partial<Record<BlocoNfe, boolean>>>({});

  // DB Data
  const [note, setNote] = useState<SupabaseNfeRow | null>(null);
  // Emissão a partir daqui: o operador não volta mais à lista para emitir.
  const [notaParaEmitir, setNotaParaEmitir] = useState<NfeReadModel | null>(null);
  // Destino e UF do emitente resolvidos pela MESMA fonte do rascunho: o endereco
  // apontado no pedido. Antes esta tela decidia o CFOP pelo uf do cadastro do
  // cliente, que e outra coisa.
  const [destinoFiscal, setDestinoFiscal] = useState<DestinoFiscal | null>(null);
  /** Aviso de nota de remessa: a última leitura, com o pedido para o qual ela vale. */
  const [avisoDeRemessaLido, setAvisoDeRemessaLido] = useState<{ chave: string; aviso: AvisoDeRemessa | null }>({ chave: "", aviso: null });
  const [ufEmitente, setUfEmitente] = useState<string>("");
  const { user } = useAuth();
  const podeEmitirNfe = user?.isSuperAdmin || user?.isAdmin || hasPermissao(user, "fiscal.emit_nfe");
  const isReadOnly = note ? ["AUTORIZADA", "CANCELADA", "DENEGADA", "PROCESSANDO", "PROCESSANDO_AUTORIZACAO"].includes((note.status || "").toUpperCase()) : false;
  /** Nota de REMESSA: o destinatário é quem RECEBE, não o pagador. */
  const ehRemessa = String(note?.tipo_nota ?? "").trim().toUpperCase() === "REMESSA";
  /**
   * Remessa ANTES da venda (23/12/2026, caso 26732): uma linha so, 99 - Outros,
   * que acompanha o total da nota. Sem parcela para gerar nem forma para trocar.
   * A remessa de depois da venda nao entra aqui.
   */
  const [remessaAntesDaVenda, setRemessaAntesDaVenda] = useState(false);
  const [items, setItems] = useState<SupabaseNfeItemRow[]>([]);
  const [pagamentos, setPagamentos] = useState<SupabaseNfePagamentoRow[]>([]);
  const [events, setEvents] = useState<SupabaseNotaEventoRow[]>([]);
  const [cliente, setCliente] = useState<ClienteData | null>(null);
  /**
   * Quem recebe, na nota de REMESSA: o recebedor gravado no endereço apontado
   * por `id_endereco_destinatario`. É a mesma fonte que o payload usa, então a
   * tela mostra exatamente o que vai para a SEFAZ.
   */
  /**
   * O que está escrito nos dois campos do recebedor agora.
   *
   * Separado de `destinatarioRemessa` de propósito: aquele é o que está no
   * cadastro, este é o que o operador digitou. A diferença entre os dois é o
   * que habilita o botão de salvar — e é como a tela sabe que há alteração
   * pendente.
   */
  const [recebedorNome, setRecebedorNome] = useState("");
  const [recebedorCpf, setRecebedorCpf] = useState("");
  const [salvandoRecebedor, setSalvandoRecebedor] = useState(false);
  const [destinatarioRemessa, setDestinatarioRemessa] = useState<{
    id: string;
    recebedor: string | null;
    cpf_recebedor: string | null;
    endereco: string | null;
    numero: string | null;
    complemento: string | null;
    bairro: string | null;
    cidade: string | null;
    uf: string | null;
    cep: string | null;
  } | null>(null);
  const [empresa, setEmpresa] = useState<EmpresaData | null>(null);
  /**
   * O ambiente que a tela mostra, e sob qual tempo verbal — ver
   * `lib/ambiente-exibido`. Enquanto a nota não foi transmitida a resposta vem
   * da EMPRESA (para onde vai); depois, do carimbo da nota (onde saiu).
   * Nenhuma consulta nova: `empresa` já é carregada com `select("*")`.
   */
  const ambienteDaTela = ambienteExibido(note ?? {}, empresa?.ambiente_nfe);

  // States de Validação e Payload
  const [validationData, setValidationData] = useState<ValidationData | null>(null);
  const [focusPayload, setFocusPayload] = useState<Record<string, unknown> | null>(null);

  // Loaders
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [isPayloadLoading, setIsPayloadLoading] = useState(false);

  // Editable header fields state
  const [naturezaOperacao, setNaturezaOperacao] = useState("");
  // Rotulo com o CFOP na frente, como o catalogo guarda. O app grava os DOIS
  // campos: `fn_sync_natureza_operacao_nfe` so age quando natureza_operacao esta
  // vazia, e depender dela aqui deixaria o resultado da tela na mao de uma
  // trigger implicita. Ela segue valendo para quem nao passa pelo app.
  const [dropNaturezaOp, setDropNaturezaOp] = useState("");
  const [naturezasCatalogo, setNaturezasCatalogo] = useState<NaturezaOperacaoNfe[]>([]);

  // `INTERNA` ou `INTERESTADUAL` para ESTA nota. `null` enquanto as UFs não
  // carregaram, ou quando o pedido não resolve um destino.
  const destinoOperacaoNota = useMemo(
    () => destinoDaOperacao(destinoFiscal?.uf ?? "", ufEmitente),
    [destinoFiscal, ufEmitente]
  );

  // O SELECT SÓ OFERECE O QUE A UF PERMITE.
  //
  // Numa nota interna, escolher 6101 era escolha impossível: a derivação
  // corrigia para 5101 e a tela passava a mostrar "6101" no select com
  // "CFOP dos itens: 5101" logo abaixo — duas informações brigando no mesmo
  // canto. A opção some em vez de ser corrigida pelas costas.
  //
  // SEM UF NÃO SE FILTRA. Enquanto `destinoFiscal` e `ufEmitente` não chegam —
  // são assíncronos — não há como saber se a operação cruza fronteira, e
  // esconder metade da lista por isso seria esconder por ignorância. O mesmo
  // vale se o filtro não sobrar nada: melhor a lista inteira que um select
  // vazio.
  const naturezasDisponiveis = useMemo(() => {
    if (!destinoOperacaoNota) return naturezasCatalogo;
    const compativeis = naturezasCatalogo.filter(
      (n) => n.destinoOperacao === destinoOperacaoNota
    );
    return compativeis.length > 0 ? compativeis : naturezasCatalogo;
  }, [naturezasCatalogo, destinoOperacaoNota]);

  // A natureza JÁ GRAVADA continua na lista mesmo quando não casa com a UF de
  // hoje — nota antiga, ou endereço que mudou de estado depois. Sumir com ela
  // trocaria a escolha do usuário sem ele pedir.
  const naturezaGravadaForaDaLista =
    dropNaturezaOp !== "" && !naturezasDisponiveis.some((n) => n.descricao === dropNaturezaOp);

  /**
   * A gravada que a UF de hoje nao ofereceria aparece com o mesmo rotulo das
   * outras: se a linha existe no catalogo e tem texto curto, mostra o curto.
   * Se nem existe mais no catalogo, mostra o texto gravado, que e tudo o que
   * se sabe dela.
   */
  const rotuloDaNaturezaGravada = useMemo(() => {
    const noCatalogo = naturezasCatalogo.find((n) => n.descricao === dropNaturezaOp);
    return noCatalogo ? rotuloDaNaturezaOperacao(noCatalogo) : dropNaturezaOp;
  }, [dropNaturezaOp, naturezasCatalogo]);

  // O CFOP DOS ITENS DERIVA DA NATUREZA DA NOTA — não é mais digitado, e não é
  // mais calculado só por UF. A UF continua decidindo entre o par interno e o
  // interestadual; quem escolhe o par é a natureza.
  //
  // `null` quando a natureza não casa com o catálogo (as notas antigas) ou
  // quando falta UF: aí não há o que derivar e os itens ficam com o que têm.
  const cfopDerivado = useMemo(
    () =>
      cfopDaNatureza(
        dropNaturezaOp,
        destinoFiscal?.uf ?? "",
        ufEmitente,
        naturezasCatalogo
      ),
    [dropNaturezaOp, destinoFiscal, ufEmitente, naturezasCatalogo]
  );

  // A TRIBUTAÇÃO DOS ITENS TAMBÉM VEM DA NATUREZA — mesma linha do catálogo que
  // deu o CFOP. Não depende de UF: imposto não muda por cruzar fronteira.
  //
  // `null` = natureza fora do catálogo, nada a derivar. Campos `null` DENTRO do
  // retorno = o catálogo achou a linha e ela diz que não decide (5202/6202).
  const tributacaoDerivada = useMemo(
    () => tributacaoDaNatureza(dropNaturezaOp, naturezasCatalogo),
    [dropNaturezaOp, naturezasCatalogo]
  );

  // A natureza escolhida é uma em que o catálogo NÃO decide a tributação. Aí os
  // campos nascem vazios de propósito, não há divergência a marcar (não há
  // padrão do qual divergir) e a emissão fica barrada até alguém informar.
  const naturezaSemTributacaoPadrao = Boolean(
    tributacaoDerivada &&
      tributacaoDerivada.icms_situacao_tributaria === null &&
      tributacaoDerivada.pis_situacao_tributaria === null &&
      tributacaoDerivada.cofins_situacao_tributaria === null
  );

  /** Qual item está com o painel de tributação aberto. Fechado por padrão. */
  const [itemTribAberto, setItemTribAberto] = useState<string | null>(null);

  /**
   * O valor difere do padrão da natureza?
   *
   * SEM PADRÃO, NÃO HÁ DIVERGÊNCIA. Vale para 5202/6202, onde o catálogo diz
   * que não decide, e para natureza fora do catálogo. Marcar ali seria marcar
   * sempre — o que esvazia a marcação em vez de informar.
   */
  const divergeDoPadrao = useCallback(
    (campo: keyof TributacaoDoItem, valor: string | null | undefined): boolean => {
      const padrao = tributacaoDerivada?.[campo] ?? null;
      if (padrao === null) return false;
      return String(valor ?? "").trim() !== padrao;
    },
    [tributacaoDerivada]
  );
  const [finalidadeEmissao, setFinalidadeEmissao] = useState(1);
  const [consumidorFinal, setConsumidorFinal] = useState(1);
  const [presencaComprador, setPresencaComprador] = useState(2);
  const [tipoContribuinte, setTipoContribuinte] = useState(9);
  const [modalidadeFrete, setModalidadeFrete] = useState(9);
  const [transportadora, setTransportadora] = useState("");
  const [valorFrete, setValorFrete] = useState(0);
  const [quantidadeVolumes, setQuantidadeVolumes] = useState(1);
  const [especieVolumes, setEspecieVolumes] = useState("");
  const [pesoLiquido, setPesoLiquido] = useState(0);
  const [pesoBruto, setPesoBruto] = useState(0);
  const [infoComplementares, setInfoComplementares] = useState("");
  const [obsInternas, setObsInternas] = useState("");

  /**
   * O destinatário SÓ DESTA NOTA (18/09/2026).
   *
   * Vazio é o normal: o payload usa o cadastro. Preenchido, a nota leva esta
   * versão e o cadastro do cliente fica intacto — é o que permite caber nos 60
   * caracteres do layout sem renomear o cliente na proposta e na etiqueta.
   *
   * Guardado aparado: só espaços vira null no `headerUpdates`, para "vazio" e
   * "espaço" serem a mesma coisa aqui e no banco, onde a RPC usa
   * `nullif(btrim(...), '')`.
   */
  const [destNome, setDestNome] = useState("");
  const [destLogradouro, setDestLogradouro] = useState("");
  const [destNumero, setDestNumero] = useState("");
  const [destComplemento, setDestComplemento] = useState("");
  const [destBairro, setDestBairro] = useState("");

  // Editable items state
  const [editedItems, setEditedItems] = useState<Partial<SupabaseNfeItemRow>[]>([]);

  /** Algum dos três campos do item saiu do padrão — alimenta o ponto no botão. */
  const itemTemDivergencia = useCallback(
    (item: SupabaseNfeItemRow): boolean => {
      const editado = editedItems.find((it) => it.id === item.id);
      return CAMPOS_TRIBUTACAO.some(({ campo }) =>
        divergeDoPadrao(campo, editado?.[campo] ?? item[campo])
      );
    },
    [editedItems, divergeDoPadrao]
  );
  // Editable payments state
  const [editedPagamentos, setEditedPagamentos] = useState<Partial<SupabaseNfePagamentoRow>[]>([]);

  // Delivery address states
  const [deliveryCep, setDeliveryCep] = useState("");
  const [deliveryLogradouro, setDeliveryLogradouro] = useState("");
  const [deliveryNumero, setDeliveryNumero] = useState("");
  const [deliveryComplemento, setDeliveryComplemento] = useState("");
  const [deliveryBairro, setDeliveryBairro] = useState("");
  const [deliveryCidade, setDeliveryCidade] = useState("");
  const [deliveryUf, setDeliveryUf] = useState("");

  /**
   * Os campos que passam do tamanho da NF-e, medidos QUANDO A NOTA ABRE.
   *
   * A conferencia de tamanho ja existia, mas so no clique de emitir: o
   * operador percorria a nota inteira, mandava emitir e so ali descobria que
   * a razao social do cliente tem 66 caracteres. Medir na abertura poe o
   * aviso junto das outras pendencias, com o caminho de onde se conserta.
   *
   * O tamanho so existe no PAYLOAD — montado no banco, com as mesmas regras
   * que a Focus vai ver. Por isso e uma ida ao banco, e nao uma conta feita
   * com o que a tela tem em maos.
   */
  const [estourosDeTamanho, setEstourosDeTamanho] = useState<{
    ref: string;
    lista: EstouroDeLayout[];
  } | null>(null);

  // Transportadoras state
  const [transportadoras, setTransportadoras] = useState<TransportadoraSimple[]>([]);
  const [idTransportadoraCliente, setIdTransportadoraCliente] = useState<number | null>(null);

  /**
   * A lista chega do banco sem ordem nenhuma — `getTransportadoras` nao pede
   * `order`, entao o PostgREST devolve na ordem que quiser. Num select de
   * dezenas de linhas isso vira caca ao nome. A ordem e pelo NOME EXIBIDO, o
   * mesmo `nome || fantasia` da opcao, com `localeCompare` pt-BR para acento e
   * caixa nao mandarem transportadora nenhuma para o fim da lista.
   *
   * A ordenacao vive aqui, e nao em `getTransportadoras`, porque a funcao
   * atende mais quatro telas (despacho, correcao de frete, modal da Expedicao
   * e o orcamento) que nao foram pedidas nesta rodada.
   */
  // Cadastro substituido (Correios de Brasilia 663, franquia Beluno) nao entra
  // na lista da nota: na NF-e os Correios sao sempre o 39975 (09/11/2026). So
  // aqui — a mesma lista atende a Expedicao, que segue reconhecendo o 663.
  const transportadorasEmOrdem = useMemo(
    () =>
      transportadoras.filter((t) => !ehCadastroSubstituido(t.id_cliente)).sort((a, b) =>
        (a.nome || a.fantasia || "").localeCompare(b.nome || b.fantasia || "", "pt-BR", {
          sensitivity: "base",
        })
      ),
    [transportadoras]
  );

  // Installment generation states
  const [pgtoValorEntrada, setPgtoValorEntrada] = useState(0);
  // Entrada + boleto (24/11/2026, caso 25427): a entrada tem forma e data
  // próprias; o gerador do banco grava tudo com uma forma, e a tela ajusta a
  // parcela ENTRADA logo depois de gerar.
  const [pgtoFormaEntrada, setPgtoFormaEntrada] = useState(FORMA_PIX);
  const [pgtoDataEntrada, setPgtoDataEntrada] = useState("");
  const [sugestaoEntradaBoleto, setSugestaoEntradaBoleto] = useState<SugestaoEntradaBoleto | null>(null);
  // Preenche o gerador pelas cobranças só na primeira carga: recargas (depois
  // de salvar, gerar etc.) não podem apagar o que quem emite ajustou.
  const isFirstLoadEntrada = useRef(true);
  // Gerador simplificado (24/11/2026): "Entrada" liga/desliga; o "Restante" é
  // sempre boleto. Com parcelas na nota, o gerador fica fechado até "Refazer
  // parcelas" — a tabela é o que vai na nota.
  const [pgtoComEntrada, setPgtoComEntrada] = useState(false);
  const [geradorAberto, setGeradorAberto] = useState(false);
  const [pgtoQtdParcelas, setPgtoQtdParcelas] = useState(1);
  const [pgtoDiasPraInicio, setPgtoDiasPraInicio] = useState(30);
  const [pgtoIntervalo, setPgtoIntervalo] = useState(30);
  const [pgtoFormaPagamento, setPgtoFormaPagamento] = useState("15");
  const [isGeneratingPgto, setIsGeneratingPgto] = useState(false);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);

  // Formato do modal Preparar Cobrança, espelhado aqui: parcela única com
  // vencimento escolhido e arredondamento de valores. Quem calcula continua
  // sendo a RPC — estes campos só viajam como parâmetro.
  const [pgtoParcelaUnica, setPgtoParcelaUnica] = useState(false);
  const [pgtoVencimentoUnico, setPgtoVencimentoUnico] = useState("");
  const [pgtoArredondar, setPgtoArredondar] = useState(false);

  /**
   * Títulos já lançados em contas a receber para esta proposta.
   *
   * Servem de SUGESTÃO de vencimento: quando a proposta já tem título, o cliente
   * já recebeu aquelas datas, e redigitá-las na mão é como as duas coisas
   * divergem. Nada aqui trava a gravação — quem confere no fim é o financeiro.
   */
  const [boletosAtivos, setBoletosAtivos] = useState<BoletoAtivoDaProposta[]>([]);
  const [sugestaoAplicada, setSugestaoAplicada] = useState(false);

  /**
   * Condição de pagamento do gerador de parcelas — a mesma lista e a mesma
   * tradução do modal Preparar Cobrança, de `cobrancas/services/modelos-cobranca`.
   * Escolher uma condição PREENCHE quantidade, dias e intervalo, que seguem
   * editáveis: a condição é atalho, não trava.
   */
  const [modelosCobranca, setModelosCobranca] = useState<ModeloCobranca[]>([]);
  const [pgtoModeloId, setPgtoModeloId] = useState("");

  // New item states
  const [newItemDesc, setNewItemDesc] = useState("");
  const [newItemNcm, setNewItemNcm] = useState("49119900");
  const [newItemUn, setNewItemUn] = useState("UN");
  const [newItemQty, setNewItemQty] = useState(1);
  const [newItemPrice, setNewItemPrice] = useState(0);
  const [newItemPeso, setNewItemPeso] = useState(0);
  const [newItemObs, setNewItemObs] = useState("");
  const [isAddingItem, setIsAddingItem] = useState(false);

  // Additional states for enderecos & products search
  const [useDeliveryAddress, setUseDeliveryAddress] = useState(false);
  const [allEnderecos, setAllEnderecos] = useState<EnderecoData[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [customAddressActive, setCustomAddressActive] = useState(false);
  const [isAddNewItemOpen, setIsAddNewItemOpen] = useState(false);

  const [principalEndereco, setPrincipalEndereco] = useState<EnderecoData | null>(null);
  const [dbProducts, setDbProducts] = useState<SimpleProduct[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<number | null>(null);
  const [newItemCodigo, setNewItemCodigo] = useState("MANUAL");
  const [productSearchText, setProductSearchText] = useState("");

  // Collapsable technical block state
  const [isPayloadOpen, setIsPayloadOpen] = useState(false);

  // States for payment invalidation and confirm modal
  const [paymentsInvalidated, setPaymentsInvalidated] = useState(false);
  const isFirstLoad = useRef(true);
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void | Promise<void>;
    onCancel?: () => void;
    confirmText?: string;
    cancelText?: string;
    showCancel?: boolean;
  }>({
    isOpen: false,
    title: "",
    message: "",
    onConfirm: () => {}
  });

  /** O Salvar recria a linha única com o total novo? Na remessa antes da venda, sempre. */
  const recriaParcelaUnica = remessaAntesDaVenda || salvarRecriaParcelaAVista(pagamentos.length, pgtoFormaPagamento);

  const confirmActionWithPaymentCheck = (
    hasSignificantChanges: boolean
  ): Promise<boolean> => {
    return new Promise((resolve) => {
      // À vista com uma parcela só: ela é recriada com o total novo, sem
      // confirmação. Com duas ou mais parcelas (boleto, ou entrada + boleto),
      // mudar o total invalida as parcelas com aviso, como sempre foi no boleto.
      if (recriaParcelaUnica) {
        resolve(true);
        return;
      }

      if (hasSignificantChanges && pagamentos.length > 0) {
        setConfirmModal({
          isOpen: true,
          title: "Invalidação de Pagamentos",
          message: "Alterar os itens da nota fiscal invalida os pagamentos atuais. Os pagamentos fiscais serão recriados para manter consistência com o total da nota.",
          confirmText: "Continuar e Invalidar",
          cancelText: "Cancelar",
          showCancel: true,
          onConfirm: async () => {
            if (note) {
              await invalidateNfePayments(note.id);
            }
            setPaymentsInvalidated(true);
            setPagamentos([]);
            setEditedPagamentos([]);
            resolve(true);
          },
          onCancel: () => {
            resolve(false);
          }
        });
      } else {
        resolve(true);
      }
    });
  };

  const hasUnsavedChanges = (item: SupabaseNfeItemRow) => {
    const edited = editedItems.find(it => it.id === item.id);
    if (!edited) return false;
    
    return (
      (edited.descricao !== undefined && edited.descricao !== item.descricao) ||
      (edited.unidade_comercial !== undefined && edited.unidade_comercial !== item.unidade_comercial) ||
      (edited.quantidade !== undefined && Number(edited.quantidade) !== item.quantidade) ||
      (edited.valor_unitario !== undefined && Number(edited.valor_unitario) !== item.valor_unitario) ||
      (edited.valor_bruto !== undefined && Number(edited.valor_bruto) !== item.valor_bruto) ||
      (edited.ncm !== undefined && edited.ncm !== item.ncm) ||
      (edited.cfop !== undefined && edited.cfop !== item.cfop) ||
      (edited.peso_total_gramas !== undefined && Number(edited.peso_total_gramas) !== item.peso_total_gramas) ||
      (edited.observacao !== undefined && edited.observacao !== item.observacao)
    );
  };

  // O que veio do banco na ultima leitura dos dois textos (22/12/2026): serve
  // para uma releitura no meio da edicao nao apagar o que ainda nao foi salvo.
  const textosLidos = useRef<{ info: string; internas: string } | null>(null);

  // Load Note and related data
  //
  // `manterTextos`: as releituras depois de uma acao (gerar parcelas, salvar
  // item, trocar a empresa) guardam o texto digitado e nao salvo. A primeira
  // carga e o "Reconferir" (que avisa que descarta) leem tudo do banco.
  const loadData = useCallback(async (forceInitPaymentsInvalidated = false, manterTextos = forceInitPaymentsInvalidated) => {
    setIsLoading(true);
    try {
      const dbNote = await getNfeById(noteId);
      if (!dbNote) {
        showToast({ type: "error", title: "Nota Fiscal não encontrada." });
        router.push("/notas-fiscais");
        return;
      }
      setRemessaAntesDaVenda(ehTipoRemessa(dbNote.tipo_nota) && (await notaEhRemessaAntesDaVenda(dbNote.ref)));
      setNote(dbNote);
      setNaturezaOperacao(dbNote.natureza_operacao || "");
      setDropNaturezaOp(dbNote.drop_natureza_op || "");
      setFinalidadeEmissao(dbNote.finalidade_emissao);
      setConsumidorFinal(dbNote.consumidor_final);
      setPresencaComprador(dbNote.presenca_comprador);
      setTipoContribuinte(dbNote.tipo_contribuinte);
      setModalidadeFrete(dbNote.modalidade_frete);
      setTransportadora(dbNote.transportadora || "");
      setValorFrete(dbNote.valor_frete || 0);
      setQuantidadeVolumes(dbNote.quantidade_volumes || 1);
      setEspecieVolumes(dbNote.especie_volumes || "");
      setPesoLiquido(dbNote.peso_liquido || 0);
      setPesoBruto(dbNote.peso_bruto || 0);
      const lidosAntes = manterTextos ? textosLidos.current : null;
      const infoNoBanco = dbNote.informacoes_complementares || "";
      const internasNoBanco = dbNote.observacoes_internas || "";
      setInfoComplementares((atual) => textoDepoisDeReler(atual, lidosAntes?.info ?? null, infoNoBanco));
      setObsInternas((atual) => textoDepoisDeReler(atual, lidosAntes?.internas ?? null, internasNoBanco));
      textosLidos.current = { info: infoNoBanco, internas: internasNoBanco };
      setDestNome(dbNote.dest_nome || "");
      setDestLogradouro(dbNote.dest_logradouro || "");
      setDestNumero(dbNote.dest_numero || "");
      setDestComplemento(dbNote.dest_complemento || "");
      setDestBairro(dbNote.dest_bairro || "");
      setIdTransportadoraCliente(dbNote.id_transportadora_cliente);
      // 1. Load client details, principal address and products first
      const client = getSupabaseClient();
      let fetchedEnderecos: EnderecoData[] = [];
      if (client) {
        const { data: cliData } = await client
          .from("clientes")
          .select("*")
          .eq("id_cliente", dbNote.id_cliente)
          .maybeSingle();
        if (cliData) {
          setCliente(cliData);
        }

        // UMA consulta para os enderecos do cliente, e o principal sai dela.
        //
        // Antes eram duas, e a do endereco principal filtrava
        // `.eq("tipo_endereco", "Principal")` — grafia que NAO EXISTE no banco:
        // sao 66.224 linhas `PRINCIPAL` e 3 `principal`, zero `Principal`. O
        // filtro nunca casava, `principalEndereco` era sempre null e a aba
        // Destinatario dizia "Nenhum endereco principal cadastrado" para todo
        // mundo. O endereco so aparecia no DANFE Preview, porque a RPC do
        // payload compara `lower(trim(...))` e acha.
        //
        // A escolha usa `escolherEnderecoPrincipal`, o MESMO criterio do
        // servico e da RPC (caixa alta vence, depois o mais recente, depois o
        // id) — a tela nao pode mostrar um endereco e a nota sair com outro.
        const { data: allAddrData } = await client
          .from("enderecos")
          .select("id, cep, endereco, numero, complemento, bairro, cidade, uf, tipo_endereco, data_criacao, obs")
          .eq("id_cliente", dbNote.id_cliente);
        if (allAddrData) {
          fetchedEnderecos = allAddrData;
          setAllEnderecos(allAddrData);
        } else {
          setAllEnderecos([]);
        }
        setPrincipalEndereco(escolherEnderecoPrincipal(fetchedEnderecos));

        const { data: empData } = await client
          .from("empresas")
          .select("*")
          .eq("id", dbNote.id_empresa)
          .maybeSingle();
        if (empData) {
          setEmpresa(empData);
        }

        const productsData = await searchActiveProducts();
        setDbProducts(productsData);
      }

      // 2. Endereco de entrega gravado na nota. A IE nao entra mais aqui:
      //    ela vem do cadastro do cliente e so de la pode ser corrigida.
      let parsedAddr: Record<string, string> | null = null;
      if (dbNote.endereco_entrega_observacao) {
        try {
          parsedAddr = JSON.parse(dbNote.endereco_entrega_observacao) as Record<string, string>;
        } catch {
          // ignore
        }
      }
      setDeliveryCep(parsedAddr?.cep || "");
      setDeliveryLogradouro(parsedAddr?.logradouro || parsedAddr?.endereco || "");
      setDeliveryNumero(parsedAddr?.numero || "");
      setDeliveryComplemento(parsedAddr?.complemento || "");
      setDeliveryBairro(parsedAddr?.bairro || "");
      setDeliveryCidade(parsedAddr?.cidade || "");
      setDeliveryUf(parsedAddr?.uf || "");

      // Match custom delivery address against fetched addresses
      let foundMatchId: string | null = null;
      if (parsedAddr && fetchedEnderecos.length > 0) {
        const match = fetchedEnderecos.find(a => 
          (a.cep || "").replace(/\D/g, "") === (parsedAddr?.cep || "").replace(/\D/g, "") &&
          (a.endereco || "").toLowerCase().trim() === (parsedAddr?.logradouro || parsedAddr?.endereco || "").toLowerCase().trim() &&
          (a.numero || "").toLowerCase().trim() === (parsedAddr?.numero || "").toLowerCase().trim() &&
          (a.complemento || "").toLowerCase().trim() === (parsedAddr?.complemento || "").toLowerCase().trim() &&
          (a.bairro || "").toLowerCase().trim() === (parsedAddr?.bairro || "").toLowerCase().trim() &&
          (a.cidade || "").toLowerCase().trim() === (parsedAddr?.cidade || "").toLowerCase().trim() &&
          (a.uf || "").toUpperCase().trim() === (parsedAddr?.uf || "").toUpperCase().trim()
        );
        if (match) {
          foundMatchId = match.id ? String(match.id) : null;
        }
      }

      if (dbNote.end_entrega) {
        setUseDeliveryAddress(true);
        if (foundMatchId) {
          setSelectedAddressId(foundMatchId);
          setCustomAddressActive(false);
        } else {
          setSelectedAddressId("manual");
          setCustomAddressActive(true);
        }
      } else {
        setUseDeliveryAddress(false);
        setSelectedAddressId(null);
        setCustomAddressActive(false);
      }
      
      // 3. Load Items
      const dbItems = await getNfeItems(noteId);
      setItems(dbItems);
      setEditedItems(dbItems.map(it => ({
        id: it.id,
        descricao: it.descricao,
        ncm: it.ncm,
        cfop: it.cfop,
        // Sem estes três aqui, editar a tributação não teria onde morar — e o
        // salvamento em lote não teria o que mandar.
        icms_situacao_tributaria: it.icms_situacao_tributaria,
        pis_situacao_tributaria: it.pis_situacao_tributaria,
        cofins_situacao_tributaria: it.cofins_situacao_tributaria,
        unidade_comercial: it.unidade_comercial,
        quantidade: it.quantidade,
        valor_unitario: it.valor_unitario,
        valor_bruto: it.valor_bruto,
        peso_unitario_gramas: it.peso_unitario_gramas,
        peso_total_gramas: it.peso_total_gramas,
        observacao: it.observacao
      })));

      // 4. Load Payments
      const dbPayments = await getNfePagamentos(noteId);
      setPagamentos(dbPayments);
      setEditedPagamentos(dbPayments.map(pg => ({ id: pg.id, forma_pagamento: pg.forma_pagamento, valor: pg.valor, data_vencimento: pg.data_vencimento })));
      if (isFirstLoad.current || forceInitPaymentsInvalidated) {
        setPaymentsInvalidated(dbPayments.length === 0 && dbNote.pgto_is_configurado && (dbNote.valor_total_nf > 0));
        isFirstLoad.current = false;
      }
      
      // O select do gerador NUNCA herda a forma da entrada (24/11/2026, NF
      // 41686): vem da primeira parcela que não é ENTRADA; sem ela, da nota.
      // Herdar o PIX da entrada fazia o Salvar recriar tudo como 1x à vista.
      const formaDoGerador = formaDoGeradorPelasParcelas(dbPayments, dbNote.forma_pgto);
      if (formaDoGerador) setPgtoFormaPagamento(formaDoGerador);

      // Initialize installment generation state from database payments
      if (dbPayments.length > 0) {
        const entrance = dbPayments.find(p => p.tipo_registro === "ENTRADA");
        const parcelas = dbPayments.filter(p => p.tipo_registro === "PARCELA");
        if (entrance) {
          setPgtoValorEntrada(Number(entrance.valor) || 0);
          // Nunca boleto: a entrada é à vista (o Faturado com entrada, lido no
          // 4d, tem a palavra final).
          setPgtoFormaEntrada(formaDaEntradaParaOGerador(null, entrance.forma_pagamento));
          setPgtoDataEntrada(entrance.data_vencimento ? String(entrance.data_vencimento).split("T")[0] : "");
          setPgtoQtdParcelas(parcelas.length || 1);
          if (parcelas.length > 0) {
            setPgtoDiasPraInicio(parcelas[0].dias_pra_inicio || 0);
            setPgtoIntervalo(parcelas[0].intervalo_dias || 30);
          }
        } else {
          setPgtoValorEntrada(0);
          setPgtoQtdParcelas(dbPayments.length);
          setPgtoDiasPraInicio(dbPayments[0].dias_pra_inicio || 0);
          setPgtoIntervalo(dbPayments[0].intervalo_dias || 30);
        }
      }

      // 4b. Títulos já lançados desta proposta — sugestão de vencimento. Uma
      // consulta por `id_int`, nunca por linha. Falha aqui não derruba a tela:
      // sem sugestão, a aba continua funcionando como antes.
      try {
        const titulos = await getBoletosAtivosDaProposta(Number(dbNote.id_int));
        setBoletosAtivos(titulos);
      } catch (err) {
        console.warn("[NfeDetail] Falha ao carregar títulos da proposta para sugestão:", err);
        setBoletosAtivos([]);
      }
      setSugestaoAplicada(false);

      // 4c. Qual condição o select mostra ao abrir. A condição escolhida NÃO é
      // gravada em coluna nenhuma — é deduzida das parcelas que ela gerou.
      //
      // A ORDEM, e o motivo de cada degrau:
      //   1. parcelas JÁ CONFIGURADAS que formam uma condição do catálogo:
      //      marca essa. É o que foi gerado de fato. Até 14/09/2026 a carga
      //      pulava direto para a condição da cobrança e apagava a escolha do
      //      operador — na NFE-22066-001 geraram "Prazo 14 dias" e a aba voltou
      //      em "Prazo 7/14/21 dias", oferecendo desfazer o que acabara de ser
      //      gerado. Os campos já espelham as parcelas; nada a preencher.
      //   2. parcelas configuradas que NÃO formam condição (parcela única, ou
      //      editadas fora do gerador): "Selecionar condição". Forçar a da
      //      cobrança aqui seria exatamente o defeito do degrau 1.
      //   3. parcelas AINDA NÃO configuradas (a que nasce com o rascunho): a
      //      condição da cobrança, se houver, preenchendo os campos — como antes.
      //   4. nada disso: "Selecionar condição".
      try {
        const [modelos, modeloDaCobranca] = await Promise.all([
          listarModelosCobranca(),
          buscarModeloCobrancaDaProposta(Number(dbNote.id_int))
        ]);
        setModelosCobranca(modelos);

        if (dbNote.pgto_is_configurado) {
          const combinacaoGravada = combinacaoDasParcelasGravadas(dbPayments);
          const modeloDasParcelas = combinacaoGravada ? modeloCorrespondente(combinacaoGravada, modelos) : null;
          setPgtoModeloId(modeloDasParcelas ? String(modeloDasParcelas.id) : "");
        } else {
          const modeloPreSelecionado = modeloDaCobranca
            ? modelos.find((m) => String(m.id) === modeloDaCobranca) ?? null
            : null;
          setPgtoModeloId(modeloPreSelecionado ? String(modeloPreSelecionado.id) : "");
          if (modeloPreSelecionado) {
            const parcelas = parcelasDoModelo(modeloPreSelecionado);
            setPgtoQtdParcelas(parcelas.qtdParcelas);
            setPgtoDiasPraInicio(parcelas.diasPraInicio);
            setPgtoIntervalo(parcelas.intervalo);
          }
        }
      } catch (err) {
        console.warn("[NfeDetail] Falha ao carregar condições de pagamento:", err);
        setModelosCobranca([]);
        setPgtoModeloId("");
      }

      // 4d. Entrada + boleto (24/11/2026, caso 25427): pedido com "Faturado com
      // entrada" traz o gerador preenchido pelas cobranças (entrada: forma, valor
      // e data; restante: boleto, parcelas e vencimento). Depois do 4c de
      // propósito: a condição da cobrança não pode sobrescrever isto. Só
      // preenche os campos, e só na primeira carga — as parcelas mudam quando
      // quem emite clica em Gerar, e pode ajustar antes. Não preenche se as
      // parcelas já têm a entrada com forma própria (já foi gerado). Falha aqui
      // não derruba a tela.
      //
      // Desde o gerador simplificado (24/11/2026) o Faturado com entrada é lido
      // sempre: mesmo com as parcelas já geradas, a "Forma da entrada" vem da
      // cobrança de entrada (PIX no 25427), nunca de boleto. Os demais campos
      // continuam só na primeira carga e só antes de gerar.
      let sugestao: SugestaoEntradaBoleto | null = null;
      try {
        const jaGerado = parcelasJaTemEntradaComFormaPropria(dbPayments);
        sugestao = await lerSugestaoEntradaBoletoDoPedido(Number(dbNote.id_int));
        setSugestaoEntradaBoleto(sugestao);
        if (sugestao) {
          const entradaGravada = dbPayments.find((p) => p.tipo_registro === "ENTRADA");
          setPgtoFormaEntrada(formaDaEntradaParaOGerador(sugestao.formaEntrada, entradaGravada?.forma_pagamento));
        }
        if (sugestao && !jaGerado && isFirstLoadEntrada.current) {
          setPgtoFormaPagamento(FORMA_BOLETO);
          setPgtoParcelaUnica(false);
          setPgtoModeloId("");
          setPgtoValorEntrada(sugestao.valorEntrada);
          setPgtoDataEntrada(sugestao.dataEntrada);
          setPgtoQtdParcelas(sugestao.qtdParcelas);
          setPgtoDiasPraInicio(sugestao.diasPraInicio);
          setPgtoIntervalo(sugestao.intervalo);
        }
      } catch (err) {
        console.warn("[NfeDetail] Falha ao ler o faturado com entrada do pedido:", err);
        setSugestaoEntradaBoleto(null);
      }
      // Gerador: fechado com parcelas na nota, aberto sem elas. Recargas no
      // meio do "Refazer parcelas" (trocar a forma, salvar item) não o fecham;
      // quem fecha é o Gerar que deu certo. A Entrada começa ligada pelo
      // faturado ou pela parcela ENTRADA gravada, só na primeira carga.
      const qtdParcelasAtivas = dbPayments.filter((p) => p.ativo !== false).length;
      if (isFirstLoadEntrada.current || qtdParcelasAtivas === 0) {
        setGeradorAberto(!geradorComecaFechado(qtdParcelasAtivas));
      }
      if (isFirstLoadEntrada.current) {
        setPgtoComEntrada(entradaComecaLigada(Boolean(sugestao), dbPayments));
      }
      isFirstLoadEntrada.current = false;

      // 5. Load transportadoras list
      const transportadorasData = await getTransportadoras();
      setTransportadoras(transportadorasData);

      // 5b. Catalogo de naturezas de operacao (NF-e, ativas). Falha aqui nao
      // derruba a tela: sem catalogo o select fica vazio e a nota mantem a
      // natureza que ja tem.
      try {
        setNaturezasCatalogo(await getNaturezasOperacaoNfe());
      } catch (err) {
        console.warn("[NfeDetail] Falha ao carregar naturezas de operacao:", err);
        setNaturezasCatalogo([]);
      }

      // Initial validation from view
      const validation = await getNfeValidationGeral(dbNote.ref);
      setValidationData(validation as ValidationData | null);

      // Load events
      const dbEvents = await getNotaEventos("NFE", dbNote.ref);
      setEvents(dbEvents || []);
    } catch (err) {
      console.error("[NfeDetail] Error loading note data:", err);
      showToast({ type: "error", title: "Erro ao carregar dados do rascunho." });
    } finally {
      setIsLoading(false);
    }
  }, [noteId, router, showToast]);

  // AVISO DE NOTA DE REMESSA (08/10/2026), em efeito próprio e só de leitura.
  // Vale para a nota de VENDA de um pedido que ainda pode ser editada: a própria
  // remessa, a nota avulsa (sem pedido) e a nota já transmitida não o mostram.
  const idIntParaAvisoDeRemessa = Number(note?.id_int);
  const chaveDoAvisoDeRemessa =
    Number.isFinite(idIntParaAvisoDeRemessa) &&
    idIntParaAvisoDeRemessa > 0 &&
    ehNotaDeVenda(note?.tipo_nota) &&
    !isReadOnly
      ? String(idIntParaAvisoDeRemessa)
      : "";
  useEffect(() => {
    if (!chaveDoAvisoDeRemessa) return;
    let vivo = true;
    void lerAvisoDeRemessaDoPedido(Number(chaveDoAvisoDeRemessa))
      .then((aviso) => {
        if (vivo) setAvisoDeRemessaLido({ chave: chaveDoAvisoDeRemessa, aviso });
      })
      .catch(() => {
        // Leitura que falhou não vira estado: a faixa simplesmente não aparece.
      });
    return () => {
      vivo = false;
    };
  }, [chaveDoAvisoDeRemessa]);
  /** Nulo enquanto lê, sem aviso, se a leitura falhou ou se a nota não é de venda editável. */
  const avisoDeRemessa =
    chaveDoAvisoDeRemessa && avisoDeRemessaLido.chave === chaveDoAvisoDeRemessa ? avisoDeRemessaLido.aviso : null;

  // OBSERVACOES DO PEDIDO (11/11/2026): "Obs. para a NF" (`obs_nota_fiscal`, vai
  // nas Informacoes Complementares) e "Obs. interna" (bloco 10, nao vai). So
  // leitura. O rascunho novo ja nasce com a observacao; o que ja existia ganha o
  // botao "Incluir" no bloco Informacoes adicionais.
  const observacoesDaNota = useObservacoesDoPedido(
    Number.isFinite(idIntParaAvisoDeRemessa) && idIntParaAvisoDeRemessa > 0 ? [idIntParaAvisoDeRemessa] : []
  );
  const observacoesDoPedido = observacoesDaNota.get(idIntParaAvisoDeRemessa) ?? null;

  // FRASE DA ENTRADA (22/12/2026, caso 26836): so na nota de venda de pedido com
  // Faturado com entrada. Sai das parcelas como estao na tela.
  const parcelasNaTelaAgora = pagamentos.map((pg) => {
    const editada = editedPagamentos.find((e) => e.id === pg.id);
    return {
      ...pg,
      forma_pagamento: editada?.forma_pagamento ?? pg.forma_pagamento,
      valor: editada?.valor ?? pg.valor,
      data_vencimento: editada?.data_vencimento ?? pg.data_vencimento
    };
  });
  const fraseDaEntradaAgora = ehNotaDeVenda(note?.tipo_nota) ? fraseDaEntrada(parcelasNaTelaAgora, sugestaoEntradaBoleto) : null;
  /** Texto de gente nas Observacoes Internas, que nao sai na nota. */
  const internaQueNaoSai = internaForaDaNota(obsInternas, infoComplementares);

  // Destino fiscal em efeito proprio: fica fora do loadData memoizado e depende
  // so do pedido e da empresa da nota.
  useEffect(() => {
    const idInt = note?.id_int;
    const idEmpresa = note?.id_empresa;
    if (!idInt || !idEmpresa) return;

    let vivo = true;
    void (async () => {
      const [destino, ufEmp] = await Promise.all([
        resolverDestinoFiscal(idInt),
        ufDaEmpresaEmitente(idEmpresa)
      ]);
      if (!vivo) return;
      setDestinoFiscal(destino);
      setUfEmitente(ufEmp);
    })();

    return () => {
      vivo = false;
    };
  }, [note]);

  useEffect(() => {
    let isMounted = true;
    const fetchDraft = async () => {
      if (isMounted) {
        await loadData();
      }
    };
    void fetchDraft();
    return () => {
      isMounted = false;
    };
  }, [loadData]);

  /*
    Mede os campos com limite de layout assim que a nota abre, e de novo a cada
    gravacao — `updated_at` muda a cada Salvar, entao a lista acompanha quem
    acabou de encurtar o nome sem precisar recarregar a pagina.

    Nota ja emitida nao entra: o documento existe, o tamanho dele nao e mais
    decisao de ninguem, e a pendencia so faria barulho.

    Falha aqui NAO derruba a tela nem trava o Emitir: a mesma conferencia roda
    no modal, um instante antes de transmitir, e agora tambem no servidor. Este
    aqui e o aviso adiantado, nao a trava.
  */
  useEffect(() => {
    let vivo = true;
    const ref = note?.ref;
    if (!ref || isReadOnly) return;

    void (async () => {
      try {
        const payload = (await montarPayloadNfe(ref)) as Record<string, unknown> | null;
        if (!vivo) return;
        setEstourosDeTamanho({ ref, lista: estourosDeLayoutNfe(payload) });
      } catch (err) {
        console.warn("[NfeDetail] Nao foi possivel medir os campos da nota:", err);
        if (vivo) setEstourosDeTamanho({ ref, lista: [] });
      }
    })();

    return () => {
      vivo = false;
    };
  }, [note?.ref, note?.updated_at, isReadOnly]);

  // Recalculate totals client-side for immediate feedback
  const computedValorProdutos = editedItems.reduce((acc, curr) => {
    const qty = curr.quantidade || 0;
    const price = curr.valor_unitario || 0;
    return acc + (qty * price);
  }, 0);

  const computedValorTotalNf = computedValorProdutos + (valorFrete || 0) - (note?.valor_desconto || 0);
  const sumOfPayments = editedPagamentos.reduce((acc, curr) => acc + (Number(curr.valor) || 0), 0);
  const isPaymentMismatch = Math.abs(computedValorTotalNf - sumOfPayments) > 0.01;

  // --- Sugestão a partir dos títulos já lançados -------------------------
  const totalTitulosAtivos =
    Math.round(boletosAtivos.reduce((acc, item) => acc + (Number(item.valor) || 0), 0) * 100) / 100;
  const temTitulosAtivos = boletosAtivos.length > 0;
  /** Diferença entre o que a nota vai declarar e o que já foi cobrado. Aviso, não trava. */
  const divergenciaTitulos =
    temTitulosAtivos && Math.abs(sumOfPayments - totalTitulosAtivos) > 0.01
      ? Math.round((sumOfPayments - totalTitulosAtivos) * 100) / 100
      : null;

  /** YYYY-MM-DD → DD/MM/AAAA, sem passar por Date (que desloca por fuso). */
  const vencimentoBr = (iso: string) => {
    const [ano, mes, dia] = String(iso ?? "").split("-");
    return ano && mes && dia ? `${dia}/${mes}/${ano}` : String(iso ?? "");
  };

  /** Parcela fiscal ↔ título, por número de parcela. */
  const tituloDaParcela = (numeroParcela: number | null | undefined) =>
    boletosAtivos.find((item) => item.parcela === Number(numeroParcela)) ?? null;

  /**
   * Copia data e valor dos títulos para as parcelas fiscais de mesmo número.
   * Só preenche a tela: nada é gravado até o operador salvar, e cada campo
   * continua editável depois.
   */
  function aplicarSugestaoDosTitulos() {
    setEditedPagamentos((prev) =>
      prev.map((editado) => {
        const original = pagamentos.find((pg) => pg.id === editado.id);
        const titulo = tituloDaParcela(original?.numero_parcela);
        if (!titulo) return editado;
        return { ...editado, data_vencimento: titulo.vencimento, valor: titulo.valor };
      })
    );
    setSugestaoAplicada(true);
  }

  /** Volta as parcelas ao que está gravado no banco. */
  function descartarSugestaoDosTitulos() {
    setEditedPagamentos(
      pagamentos.map((pg) => ({
        id: pg.id,
        forma_pagamento: pg.forma_pagamento,
        valor: pg.valor,
        data_vencimento: pg.data_vencimento
      }))
    );
    setSugestaoAplicada(false);
  }

  /** Quantas parcelas fiscais têm título correspondente para sugerir. */
  const parcelasComTitulo = pagamentos.filter((pg) => tituloDaParcela(pg.numero_parcela)).length;

  /**
   * Aplica uma condição de pagamento ao gerador. Mesma tradução do modal
   * Preparar Cobrança (`parcelasDoModelo`): preenche quantidade, dias e
   * intervalo, que continuam editáveis. Voltar para "Selecionar condição" não
   * apaga nada — só desmarca.
   */
  function handleSelecionarCondicao(id: string) {
    setPgtoModeloId(id);
    const modelo = modelosCobranca.find((m) => String(m.id) === id);
    if (!modelo) return;
    const parcelas = parcelasDoModelo(modelo);
    setPgtoQtdParcelas(parcelas.qtdParcelas);
    setPgtoDiasPraInicio(parcelas.diasPraInicio);
    setPgtoIntervalo(parcelas.intervalo);
  }

  /**
   * O gerador de parcelas, no desenho do modal Preparar Cobrança: Condição de
   * pagamento no topo e UM bloco só com tudo que define vencimento.
   *
   * Antes eram três lugares na mesma tela — a caixa de parcela única, o
   * arredondamento solto e a grade de quantidade/dias/intervalo —, e não ficava
   * claro qual mandava. Agora é um bloco, e a regra é a do modal: marcar parcela
   * única desliga a condição, a entrada e a grade, porque a RPC não aceita
   * parcela única com entrada (`PARCELA_UNICA_COM_ENTRADA`).
   *
   * Forma de Pagamento NÃO mora aqui: ela é exigência fiscal, decide se há
   * gerador (só boleto parcela) e fica acima deste bloco nos dois ramos da aba.
   *
   * Valor de entrada: desde 24/11/2026 a entrada tem forma e data próprias
   * ("Entrada + boleto"). A RPC ainda grava tudo com a forma do boleto; a tela
   * ajusta a parcela ENTRADA logo depois (`ajustarEntradaDasParcelas`).
   *
   * Os dois ramos da aba (sem parcelas / com parcelas) chamam esta função, para
   * não divergirem.
   */
  function renderBlocoGeracao() {
    // O aviso existe para UM caso: há condição marcada e os campos, editados à
    // mão, não formam condição NENHUMA do catálogo. Aí "Aplicar" tem sentido —
    // devolve os campos a uma condição válida.
    //
    // Nunca aparece quando os campos já são uma condição válida. Antes o
    // gatilho era "campos diferentes da condição marcada", e na abertura isso
    // disparava contra parcelas corretas — o botão oferecia desfazer "Prazo 14
    // dias" recém-gerado para voltar à condição da cobrança.
    //
    // Mesmo predicado da dedução na abertura (`correspondeAoModelo`), para o
    // aviso e o select nunca julgarem a mesma combinação de jeitos diferentes.
    const condicaoMarcada = modelosCobranca.find((m) => String(m.id) === pgtoModeloId) ?? null;
    const combinacaoDosCampos = {
      qtdParcelas: Number(pgtoQtdParcelas),
      diasPraInicio: Number(pgtoDiasPraInicio),
      intervalo: Number(pgtoIntervalo)
    };
    const condicaoDivergeDosCampos =
      Boolean(condicaoMarcada) &&
      !pgtoParcelaUnica &&
      !correspondeAoModelo(combinacaoDosCampos, condicaoMarcada!) &&
      !modeloCorrespondente(combinacaoDosCampos, modelosCobranca);

    // Uma pergunta de forma por coisa: a Entrada (liga/desliga) tem a sua; o
    // Restante é sempre boleto. Sem entrada, volta o select solto da forma.
    const restanteEmBoleto = pgtoComEntrada || pgtoFormaPagamento === FORMA_BOLETO;
    return (
      <div data-gerador-parcelas className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
        {/* Com parcelas, a linha já está no título da tabela, logo acima. */}
        {pagamentos.length === 0 && (
          <p data-linha-datas-na-nota className="text-xs font-medium text-slate-600">{LINHA_DATAS_NA_NOTA}</p>
        )}
        {sugestaoEntradaBoleto ? (
          <div data-sugestao-entrada-boleto className="rounded-xl border border-teal-200 bg-teal-50 p-3 text-xs text-teal-950">
            <p className="font-bold">Faturado com entrada do pedido</p>
            <p className="mt-1">
              Entrada {rotuloDaFormaFiscal(sugestaoEntradaBoleto.formaEntrada) ?? sugestaoEntradaBoleto.formaEntrada}{" "}
              {formatCurrency(sugestaoEntradaBoleto.valorEntrada)}
              {sugestaoEntradaBoleto.idPagamentoEntrada ? ` (${sugestaoEntradaBoleto.idPagamentoEntrada})` : ""},{" "}
              {sugestaoEntradaBoleto.entradaPaga ? "paga em" : "vence em"} {formatDataCivil(sugestaoEntradaBoleto.dataEntrada)} + restante em boleto{" "}
              {formatCurrency(sugestaoEntradaBoleto.valorRestante)}
              {sugestaoEntradaBoleto.idPagamentoRestante ? ` (${sugestaoEntradaBoleto.idPagamentoRestante})` : ""}, vencendo{" "}
              {formatDataCivil(sugestaoEntradaBoleto.vencimentoRestante)}
              {sugestaoEntradaBoleto.qtdParcelas > 1 ? ` em ${sugestaoEntradaBoleto.qtdParcelas} parcelas` : ""}.
            </p>
            <p className="mt-1 text-teal-800">Confira, ajuste se precisar e clique em Gerar. As parcelas da nota só mudam ao gerar.</p>
          </div>
        ) : null}

        {/* Entrada: liga/desliga, com forma (à vista, nunca boleto), valor e data */}
        <div data-entrada-mais-boleto className="space-y-3 rounded-xl border border-teal-100 bg-teal-50/40 p-3">
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="pgto-com-entrada"
              checked={pgtoComEntrada}
              onChange={(e) => {
                setPgtoComEntrada(e.target.checked);
                if (e.target.checked) setPgtoParcelaUnica(false);
              }}
              className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
            />
            <label htmlFor="pgto-com-entrada" className="text-sm font-bold text-slate-800 cursor-pointer select-none">
              Entrada
              <span className="block text-[10px] font-normal text-slate-500">
                Paga à vista (PIX, dinheiro, cartão). Vai na nota sem duplicata. Entrada em boleto não existe: o boleto é o Restante.
              </span>
            </label>
          </div>
          {pgtoComEntrada && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Forma da entrada</label>
                <select
                  value={pgtoFormaEntrada}
                  onChange={(e) => setPgtoFormaEntrada(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white outline-none focus:border-[#0b2f4a] font-medium"
                >
                  {FORMAS_DA_ENTRADA.map((codigo) => (
                    <option key={codigo} value={codigo}>
                      {codigo} - {rotuloDaFormaFiscal(codigo)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Valor da entrada</label>
                <input
                  type="number"
                  step="0.01"
                  value={pgtoValorEntrada}
                  onChange={(e) => setPgtoValorEntrada(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white outline-none focus:border-[#0b2f4a]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Data da entrada</label>
                <input
                  type="date"
                  value={pgtoDataEntrada}
                  onChange={(e) => setPgtoDataEntrada(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white outline-none focus:border-[#0b2f4a] font-mono"
                />
              </div>
            </div>
          )}
        </div>

        {/* Sem entrada: o select solto da forma. Com entrada, o restante é boleto. */}
        {!pgtoComEntrada && (
          <div className="max-w-xs">
            <label className="block text-xs font-semibold text-slate-500 mb-1">Forma de Pagamento</label>
            <select
              value={pgtoFormaPagamento}
              disabled={isReadOnly}
              onChange={(e) => handleFormaPagamentoChange(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white outline-none focus:border-[#0b2f4a] font-medium"
            >
              <option value="01">01 - Dinheiro</option>
              <option value="02">02 - Cheque</option>
              <option value="03">03 - Cartão de Crédito</option>
              <option value="04">04 - Cartão de Débito</option>
              <option value="15">15 - Boleto Bancário</option>
              <option value="17">17 - PIX</option>
              <option value="90">90 - Sem Pagamento</option>
              <option value="99">99 - Outros</option>
            </select>
          </div>
        )}

        {!restanteEmBoleto ? (
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs text-slate-500">
            Formas que não são boleto saem à vista, numa parcela só, ao escolher no select. Para entrada + boleto, ligue a Entrada.
          </div>
        ) : (
        <div data-restante-boleto className="space-y-4 rounded-xl border border-slate-200 p-3">
        <div className="text-sm font-bold text-slate-800">
          {pgtoComEntrada ? "Restante" : "Boleto"}
          <span className="block text-[10px] font-normal text-slate-500">
            Sempre em boleto, a prazo: cada boleto vira uma duplicata da nota.
          </span>
        </div>
        {/* Condição de pagamento — topo do bloco, como no modal */}
        <div className="max-w-md">
          <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase tracking-wider">Condição de pagamento</label>
          <select
            value={pgtoModeloId}
            onChange={(e) => handleSelecionarCondicao(e.target.value)}
            disabled={pgtoParcelaUnica}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white outline-none focus:border-[#0b2f4a] disabled:bg-slate-100 disabled:text-slate-400 font-medium"
          >
            <option value="">Selecionar condição...</option>
            {modelosCobranca.map((modelo) => (
              <option key={String(modelo.id)} value={String(modelo.id)}>
                {modelo.resultado}
              </option>
            ))}
          </select>
          {condicaoDivergeDosCampos ? (
            <p className="text-[10px] font-medium text-amber-700 mt-1">
              Os campos abaixo não correspondem a nenhuma condição do catálogo.{" "}
              {/* Botão, e não "escolha de novo": reselecionar a mesma opção de um
                  <select> não dispara onChange, e o operador ficaria preso. */}
              <button
                type="button"
                onClick={() => handleSelecionarCondicao(pgtoModeloId)}
                className="font-semibold underline underline-offset-2 hover:text-amber-900"
              >
                Aplicar esta condição
              </button>
            </p>
          ) : (
            <p className="text-[10px] text-slate-400 mt-1">
              Preenche parcelas, dias e intervalo abaixo (editáveis).
            </p>
          )}
        </div>

        {/* Parcela única com vencimento específico (sem entrada: a RPC não aceita as duas) */}
        {!pgtoComEntrada && (
        <div className="flex flex-col gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="pgto-parcela-unica"
              checked={pgtoParcelaUnica}
              onChange={(e) => setPgtoParcelaUnica(e.target.checked)}
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <label htmlFor="pgto-parcela-unica" className="text-xs font-semibold text-slate-700 cursor-pointer select-none">
              Parcela única com vencimento específico
              <span className="block text-[10px] font-normal text-slate-400">
                Gera 1 parcela com o valor total da nota no vencimento escolhido.
              </span>
            </label>
          </div>
          {pgtoParcelaUnica && (
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Vencimento da parcela única</label>
              <input
                type="date"
                value={pgtoVencimentoUnico}
                onChange={(e) => setPgtoVencimentoUnico(e.target.value)}
                className="w-full md:w-48 rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white outline-none focus:border-[#0b2f4a] font-mono"
              />
            </div>
          )}
        </div>
        )}

        {/* Boletos: quantidade, dias e intervalo */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Quantidade de boletos</label>
            <input
              type="number"
              min={1}
              value={pgtoQtdParcelas}
              onChange={(e) => setPgtoQtdParcelas(Number(e.target.value))}
              disabled={pgtoParcelaUnica}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white outline-none focus:border-[#0b2f4a] disabled:bg-slate-100 disabled:text-slate-400"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Dias até o 1º boleto</label>
            <input
              type="number"
              min={0}
              value={pgtoDiasPraInicio}
              onChange={(e) => setPgtoDiasPraInicio(Number(e.target.value))}
              disabled={pgtoParcelaUnica}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white outline-none focus:border-[#0b2f4a] disabled:bg-slate-100 disabled:text-slate-400"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Intervalo (dias)</label>
            <input
              type="number"
              min={1}
              value={pgtoIntervalo}
              onChange={(e) => setPgtoIntervalo(Number(e.target.value))}
              disabled={pgtoParcelaUnica}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white outline-none focus:border-[#0b2f4a] disabled:bg-slate-100 disabled:text-slate-400"
            />
          </div>
        </div>

        {/* Arredondamento */}
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id="pgto-arredondar"
            checked={pgtoArredondar}
            disabled={pgtoParcelaUnica}
            onChange={(e) => setPgtoArredondar(e.target.checked)}
            className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 disabled:opacity-40"
          />
          <label htmlFor="pgto-arredondar" className="text-xs font-semibold text-slate-700 cursor-pointer select-none">
            Arredondar valores das parcelas
            <span className="block text-[10px] font-normal text-slate-400">
              Diferença ajustada na última parcela; o total da nota é preservado.
            </span>
          </label>
        </div>

        </div>
        )}

        {restanteEmBoleto && (
          <div className="flex flex-col gap-3 border-t border-slate-100 pt-3 md:flex-row md:items-center md:justify-between">
            <p className="text-[10px] text-slate-400">
              A contagem de dias parte de hoje.{pagamentos.length > 0 ? " Gerar substitui as parcelas da tabela." : ""}
            </p>
            <button
              type="button"
              onClick={handleGerarPagamentos}
              disabled={isGeneratingPgto}
              className="rounded-xl bg-[#0b2f4a] hover:bg-[#061d2e] px-6 py-2.5 text-sm font-semibold text-white transition disabled:opacity-50"
            >
              {isGeneratingPgto ? "Gerando..." : "Gerar Parcelas Fiscais"}
            </button>
          </div>
        )}
      </div>
    );
  }

  /**
   * Painel de sugestão a partir dos títulos já lançados, mais o aviso de
   * divergência de totais. Renderizado nos dois ramos da aba.
   */
  function renderSugestaoTitulos() {
    if (!temTitulosAtivos) return null;

    return (
      <div className="space-y-3">
        <div className="rounded-2xl border border-sky-200 bg-sky-50 p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
            <div className="flex items-start gap-3 min-w-0">
              <FileText className="h-5 w-5 shrink-0 text-sky-600 mt-0.5" />
              <div className="min-w-0">
                <p className="text-sm font-bold text-sky-900">
                  Esta proposta já tem {boletosAtivos.length} {boletosAtivos.length === 1 ? "título lançado" : "títulos lançados"} no contas a receber
                </p>
                <p className="text-xs text-sky-800 mt-1 leading-relaxed">
                  Total de {formatCurrency(totalTitulosAtivos)}
                  {boletosAtivos.length > 0 && (
                    <>
                      {" — "}
                      {boletosAtivos
                        .map((titulo) => `parcela ${titulo.parcela}: ${formatCurrency(titulo.valor)} em ${vencimentoBr(titulo.vencimento)}`)
                        .join(" · ")}
                    </>
                  )}
                  . O cliente já recebeu essas datas.
                </p>
                {sugestaoAplicada && (
                  <p className="text-xs font-semibold text-sky-900 mt-2">
                    Aplicado: as parcelas abaixo estão com os valores e vencimentos dos títulos. Ainda dá para editar antes de salvar.
                  </p>
                )}
              </div>
            </div>
            {!isReadOnly && (
              <div className="flex shrink-0 gap-2">
                {sugestaoAplicada ? (
                  <button
                    type="button"
                    onClick={descartarSugestaoDosTitulos}
                    className="rounded-xl border border-sky-300 bg-white px-4 py-2 text-xs font-semibold text-sky-800 hover:bg-sky-100 transition"
                  >
                    Descartar sugestão
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={aplicarSugestaoDosTitulos}
                    disabled={parcelasComTitulo === 0}
                    title={
                      parcelasComTitulo === 0
                        ? "Nenhuma parcela fiscal tem título correspondente. Gere as parcelas primeiro."
                        : undefined
                    }
                    className="rounded-xl bg-sky-700 hover:bg-sky-800 px-4 py-2 text-xs font-semibold text-white transition disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Usar datas e valores dos títulos
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {divergenciaTitulos !== null && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
              <div className="min-w-0">
                <p className="text-sm font-bold text-amber-900">
                  As parcelas da nota não batem com os títulos já lançados
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs mt-2">
                  <div>
                    <span className="block text-amber-600 uppercase tracking-wider text-[10px] font-bold">Parcelas desta NF-e</span>
                    <strong className="block font-mono text-amber-900 text-sm">{formatCurrency(sumOfPayments)}</strong>
                  </div>
                  <div>
                    <span className="block text-amber-600 uppercase tracking-wider text-[10px] font-bold">Títulos já lançados</span>
                    <strong className="block font-mono text-amber-900 text-sm">{formatCurrency(totalTitulosAtivos)}</strong>
                  </div>
                  <div>
                    <span className="block text-amber-600 uppercase tracking-wider text-[10px] font-bold">Diferença</span>
                    <strong className="block font-mono text-amber-900 text-sm">{formatCurrency(Math.abs(divergenciaTitulos))}</strong>
                  </div>
                </div>
                <p className="text-xs text-amber-800 mt-2 leading-relaxed">
                  É só um aviso — dá para salvar assim mesmo. Confira se a diferença é esperada
                  antes de transmitir a nota.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  /*
    Conferência antecipada: a MESMA lista que `fn_alertas_nfe` e as views de
    validação aplicam ao preparar o envio, calculada aqui para o operador ver
    antes de clicar. O servidor continua bloqueando do mesmo jeito — isto não
    substitui trava nenhuma.

    Os totais de cabeçalho (valor_produtos, valor_total_nf) entram como estão
    GRAVADOS, e não recalculados na tela: é o que o banco vai conferir. Enquanto
    houver edição não salva, a divergência aparece — e o texto da pendência pede
    para salvar.
  */
  const pendenciasDaNota: Pendencia[] = note
    ? levantarPendencias({
        nota: {
          ref: note.ref,
          id_int: note.id_int,
          id_cliente: note.id_cliente,
          status: note.status,
          natureza_operacao: naturezaOperacao,
          tipo_documento: note.tipo_documento,
          finalidade_emissao: finalidadeEmissao,
          consumidor_final: consumidorFinal,
          presenca_comprador: presencaComprador,
          tipo_contribuinte: tipoContribuinte,
          modalidade_frete: modalidadeFrete,
          valor_produtos: note.valor_produtos,
          valor_frete: valorFrete,
          valor_total_nf: note.valor_total_nf,
          peso_liquido: pesoLiquido,
          informacoes_complementares: infoComplementares,
          created_at: note.created_at,
          naturezaSemTributacaoPadrao
        },
        /*
          A conferência precisa do item INTEIRO. `editedItems` só carrega o que
          a aba Itens deixa editar — sem unidade tributável, origem do ICMS e os
          CSTs de ICMS/PIS/COFINS. Alimentar o módulo só com ele fazia cada item
          nascer com cinco pendências falsas e travava o Emitir em toda nota.
          Por isso a linha do banco entra por baixo e a edição por cima.
        */
        itens: items.map((original) => ({
          ...original,
          ...(editedItems.find((editado) => editado.id === original.id) ?? {})
        })),
        pagamentos: pagamentos.map((original) => ({
          ...original,
          ...(editedPagamentos.find((editado) => editado.id === original.id) ?? {})
        })),
        remessaAntesDaVenda: remessaAntesDaVenda && !isReadOnly,
        cliente: cliente ? { ...cliente, id_cliente: note.id_cliente } : null,
        enderecoPrincipal: principalEndereco
      })
    : [];

  /*
    As de tamanho entram DEPOIS das outras impeditivas e ANTES dos avisos:
    a lista continua sendo impeditivas primeiro, na ordem em que o operador
    conserta. Todas elas impedem — sao exatamente as que barram na emissao.
  */
  /*
    So vale a medida DESTA nota: o carimbo da `ref` evita a lista do rascunho
    anterior aparecer por um instante quando se troca de nota. Nota ja emitida
    nao mostra nada — o documento existe, e o tamanho nao e mais decisao.
  */
  const pendenciasDeTamanho: Pendencia[] =
    note && !isReadOnly && estourosDeTamanho?.ref === note.ref
      ? pendenciasDeLayout(estourosDeTamanho.lista, note.id_cliente ?? null)
      : [];
  const pendencias: Pendencia[] = [
    ...pendenciasDaNota.filter((pendencia) => pendencia.severidade === "impede"),
    ...pendenciasDeTamanho,
    ...pendenciasDaNota.filter((pendencia) => pendencia.severidade !== "impede")
  ];
  const pendenciasImpeditivas = pendenciasQueImpedem(pendencias);
  const emissaoBloqueada = pendenciasImpeditivas.length > 0;

  /* ---------------- Estado dos blocos da conferência ---------------- */

  function estadoDoBloco(bloco: BlocoNfe): EstadoBloco {
    const doBloco = pendencias.filter((pendencia) => pendencia.bloco === bloco);
    if (doBloco.some((pendencia) => pendencia.severidade === "impede")) return "impede";
    if (doBloco.length > 0) return "aviso";
    return "ok";
  }

  /** Informação curta na lateral: o que o operador confere de relance. */
  function detalheDoBloco(bloco: BlocoNfe): string | undefined {
    const impeditivas = pendencias.filter(
      (pendencia) => pendencia.bloco === bloco && pendencia.severidade === "impede"
    ).length;
    if (impeditivas > 0) return impeditivas === 1 ? "1 pendência" : `${impeditivas} pendências`;

    switch (bloco) {
      case "Emitente":
        return note ? getEmpresaName(note.id_empresa) : undefined;
      case "Itens":
        return `${items.length} ${items.length === 1 ? "item" : "itens"}`;
      case "Transporte/Frete":
        return formatCurrency(valorFrete || 0);
      case "Pagamentos":
        return pagamentos.length > 0 ? `${pagamentos.length}x` : "sem parcelas";
      case "Totais":
        return formatCurrency(computedValorTotalNf);
      default:
        return undefined;
    }
  }

  /** Resumo do cabeçalho, visível enquanto o bloco está recolhido. */
  function resumoDoBloco(bloco: BlocoNfe): string | undefined {
    switch (bloco) {
      case "Resumo":
        return note ? `${getEmpresaName(note.id_empresa)} • modelo ${note.modelo}` : undefined;
      case "Emitente":
        return note ? getEmpresaName(note.id_empresa) : undefined;
      case "Destinatário":
        return cliente?.nome || undefined;
      case "Itens":
        return `${items.length} ${items.length === 1 ? "item" : "itens"} • ${formatCurrency(computedValorProdutos)}`;
      case "Transporte/Frete":
        return `frete ${formatCurrency(valorFrete || 0)}`;
      case "Pagamentos":
        return `${pagamentos.length} ${pagamentos.length === 1 ? "parcela" : "parcelas"} • ${formatCurrency(sumOfPayments)}`;
      case "Totais":
        return formatCurrency(computedValorTotalNf);
      case "Informações adicionais":
        return infoComplementares ? "preenchido" : "nada informado";
      case "Validação":
        return emissaoBloqueada ? "com pendências" : "sem erros bloqueantes";
      default:
        return undefined;
    }
  }

  /**
   * Recolhido por padrão só o que está OK e não é de uso diário. Bloco com
   * pendência (mesmo que só aviso) nasce aberto, e a escolha manual do operador
   * vence as duas regras enquanto ele estiver na tela.
   */
  function blocoAberto(bloco: BlocoNfe): boolean {
    const escolhaDoOperador = blocosAbertos[bloco];
    if (escolhaDoOperador !== undefined) return escolhaDoOperador;
    if (BLOCOS_SEMPRE_ABERTOS.includes(bloco)) return true;
    if (bloco === activeTab) return true;
    return estadoDoBloco(bloco) !== "ok";
  }

  function alternarBloco(bloco: BlocoNfe) {
    const abertoAgora = blocoAberto(bloco);
    setBlocosAbertos((anterior) => ({ ...anterior, [bloco]: !abertoAgora }));
    if (!abertoAgora) setActiveTab(bloco);
  }

  /** Clique na lateral: abre o bloco e rola até ele. */
  function irParaBloco(bloco: BlocoNfe) {
    setActiveTab(bloco);
    setBlocosAbertos((anterior) => ({ ...anterior, [bloco]: true }));
    window.setTimeout(() => {
      document.getElementById(ancoraDoBloco(bloco))?.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
    }, 60);
  }

  const filteredProducts = dbProducts.filter((p) => {
    if (!productSearchText.trim()) return true;
    const query = productSearchText.toLowerCase();
    const idStr = String(p.id_produto).toLowerCase();
    const nameStr = (p.nomeReal || "").toLowerCase();
    const ncmStr = (p.ncm || "").toLowerCase();
    const unStr = (p.unidade_comercial || p.und_medida || "").toLowerCase();
    return (
      idStr.includes(query) ||
      nameStr.includes(query) ||
      ncmStr.includes(query) ||
      unStr.includes(query)
    );
  });

  // Save changes
  async function handleSave(): Promise<boolean> {
    if (!note) return false;
    if (isReadOnly) {
      showToast({ type: "warning", title: "Não é possível salvar alterações em notas somente leitura." });
      return false;
    }

    // Vencimento vazio é recusado AQUI, e não pelo banco.
    //
    // O input de vencimento é um `type="date"`: limpá-lo grava string vazia no
    // estado, que segue para `updateNfeDraft` e chega ao Postgres. Lá a coluna
    // `notas_fiscais_pagamentos.data_vencimento` é `date NOT NULL`, então a
    // escrita é recusada e o `throw` sobe cru — o usuário via a mensagem técnica
    // do banco ("invalid input syntax for type date") em vez de saber que faltou
    // preencher uma data.
    //
    // A checagem mora em `handleSave` porque ele é o único ponto por onde as
    // parcelas editadas passam: o botão Salvar chama daqui, e Concluir chama
    // `handleSave` antes de validar. Uma trava só cobre os dois caminhos.
    //
    // A regra do banco continua valendo e NÃO foi afrouxada: isto apenas troca
    // quem dá a notícia, e em que língua.
    const semVencimento = editedPagamentos.filter(
      (pg) => !String(pg.data_vencimento ?? "").trim()
    ).length;

    if (semVencimento > 0) {
      showToast({
        type: "error",
        title:
          semVencimento === 1
            ? "Informe o vencimento do pagamento antes de salvar."
            : `Informe o vencimento das ${semVencimento} parcelas sem data antes de salvar.`
      });
      return false;
    }

    let hasSignificantChanges = false;
    for (const orig of items) {
      const edited = editedItems.find(it => it.id === orig.id);
      if (edited) {
        const qty = edited.quantidade !== undefined ? Number(edited.quantidade) : orig.quantidade;
        const price = edited.valor_unitario !== undefined ? Number(edited.valor_unitario) : orig.valor_unitario;
        const valBruto = edited.valor_bruto !== undefined ? Number(edited.valor_bruto) : (qty * price);
        if (qty !== orig.quantidade || price !== orig.valor_unitario || valBruto !== orig.valor_bruto) {
          hasSignificantChanges = true;
          break;
        }
      }
    }

    if (note && Number(valorFrete) !== (note.valor_frete || 0)) {
      hasSignificantChanges = true;
    }

    const confirmed = await confirmActionWithPaymentCheck(hasSignificantChanges);
    if (!confirmed) return false;

    setIsSaving(true);
    try {
      const addressObj = {
        cep: deliveryCep,
        logradouro: deliveryLogradouro,
        numero: deliveryNumero,
        complemento: deliveryComplemento,
        bairro: deliveryBairro,
        cidade: deliveryCidade,
        uf: deliveryUf,
      };

      const hasDeliveryAddress = useDeliveryAddress && Boolean(deliveryCep && deliveryLogradouro);

      const complementaresParaSalvar = atualizarFraseDaEntrada(infoComplementares, fraseDaEntradaAgora);
      if (complementaresParaSalvar !== infoComplementares) setInfoComplementares(complementaresParaSalvar);

      const headerUpdates: Partial<SupabaseNfeRow> = {
        ref: note.ref, // necessary to trigger recalculate
        natureza_operacao: naturezaOperacao,
        drop_natureza_op: dropNaturezaOp,
        finalidade_emissao: finalidadeEmissao,
        consumidor_final: consumidorFinal,
        presenca_comprador: presencaComprador,
        tipo_contribuinte: tipoContribuinte,
        modalidade_frete: modalidadeFrete,
        transportadora,
        id_transportadora_cliente: idTransportadoraCliente,
        valor_frete: Number(valorFrete),
        quantidade_volumes: Number(quantidadeVolumes),
        especie_volumes: especieVolumes,
        peso_liquido: Number(pesoLiquido),
        peso_bruto: Number(pesoBruto),
        // A frase da entrada, se esta no texto, acompanha as parcelas que estao
        // sendo salvas: ela nunca pode dizer uma data e a duplicata, outra.
        informacoes_complementares: complementaresParaSalvar,
        observacoes_internas: obsInternas,
        // Aparado, e vazio vira null: assim "sem versão própria" é uma coisa só,
        // aqui e no banco.
        dest_nome: destNome.trim() || null,
        dest_logradouro: destLogradouro.trim() || null,
        dest_numero: destNumero.trim() || null,
        dest_complemento: destComplemento.trim() || null,
        dest_bairro: destBairro.trim() || null,
        end_entrega: hasDeliveryAddress,
        endereco_entrega_observacao: hasDeliveryAddress ? JSON.stringify(addressObj) : null
      };

      const itemsPayload = editedItems.map(it => {
        const orig = items.find(origIt => origIt.id === it.id);
        const qty = it.quantidade !== undefined ? Number(it.quantidade) : (orig?.quantidade || 0);
        const price = it.valor_unitario !== undefined ? Number(it.valor_unitario) : (orig?.valor_unitario || 0);
        const pesoUnit = it.peso_unitario_gramas !== undefined ? Number(it.peso_unitario_gramas) : (orig?.peso_unitario_gramas || 0);
        // `cfop` sai do payload do item: quem grava e o passo 2b de
        // `updateNfeDraft`, uma vez so para a nota inteira.
        const { cfop: _cfopIgnorado, ...semCfop } = it;
        void _cfopIgnorado;
        return {
          ...semCfop,
          valor_bruto: qty * price,
          quantidade_tributavel: qty,
          valor_unitario_tributavel: price,
          peso_unitario_gramas: pesoUnit,
          peso_total_gramas: qty * pesoUnit
        };
      });

      const res = await updateNfeDraft(
        note.id,
        headerUpdates,
        itemsPayload,
        // Remessa antes da venda: quem grava a linha 99 e o recreateSinglePayment, abaixo.
        remessaAntesDaVenda ? [] : editedPagamentos,
        cfopDerivado
      );
      if (res.success) {
        showToast({ type: "success", title: "Rascunho salvo com sucesso!" });

        // À vista com UMA parcela (ou nenhuma): lê o total atualizado e recria a
        // parcela. Com duas ou mais, o que está na tela já foi gravado acima e o
        // conjunto nunca é trocado aqui (24/11/2026, NF 41686).
        if (recriaParcelaUnica) {
          const dbNote = await getNfeById(note.id);
          if (dbNote) {
            await recreateSinglePayment(note.id, note.ref, note.id_int, dbNote.valor_total_nf, pgtoFormaPagamento);
          }
        }
        await sincronizarFormaDaNota(note.id);

        // Reload updated values and run validation check
        await loadData(true);
        return true;
      } else {
        showToast({ type: "error", title: res.error || "Erro ao salvar alterações." });
        return false;
      }
    } catch (err) {
      console.error("[NfeDetail] Save error:", err);
      showToast({ type: "error", title: "Erro ao salvar alterações." });
      return false;
    } finally {
      setIsSaving(false);
    }
  }

  /** Há alteração pendente nos campos do recebedor? */
  const recebedorMudou =
    destinatarioRemessa !== null &&
    (recebedorNome.trim() !== String(destinatarioRemessa.recebedor ?? "").trim() ||
      recebedorCpf.trim() !== String(destinatarioRemessa.cpf_recebedor ?? "").trim());

  /**
   * Grava nome e CPF do recebedor no CADASTRO do endereço.
   *
   * A nota não guarda cópia desses dois: o payload da remessa lê o endereço na
   * hora de montar. Por isso salvar aqui já vale para esta nota, sem precisar
   * mexer em nada dentro dela — e vale para a próxima remessa deste endereço.
   *
   * Quem recusa nome vazio e CPF inválido é o serviço, com a MESMA validação do
   * cadastro. A tela só mostra o motivo que vier de lá.
   */
  async function salvarRecebedor() {
    if (!destinatarioRemessa || salvandoRecebedor) return;
    setSalvandoRecebedor(true);
    try {
      const res = await salvarRecebedorDoEndereco({
        idEndereco: destinatarioRemessa.id,
        recebedor: recebedorNome,
        cpfRecebedor: recebedorCpf
      });
      if (!res.ok) {
        showToast({ type: "error", title: "Não foi possível salvar o recebedor", description: res.motivo });
        return;
      }
      setDestinatarioRemessa((atual) =>
        atual ? { ...atual, recebedor: res.recebedor, cpf_recebedor: res.cpfRecebedor } : atual
      );
      setRecebedorNome(res.recebedor);
      setRecebedorCpf(res.cpfRecebedor);
      showToast({
        type: "success",
        title: "Recebedor salvo no cadastro do endereço",
        description: "Vale para esta remessa e para as próximas deste endereço."
      });
    } finally {
      setSalvandoRecebedor(false);
    }
  }

  // A nota de remessa mostra quem recebe. Uma consulta, só quando há endereço.
  useEffect(() => {
    let ativo = true;
    const idEndereco = note?.id_endereco_destinatario ?? null;
    void (async () => {
      // Sem endereço apontado, limpa — mas pelo callback, nunca no corpo do
      // efeito: setState síncrono aqui dispara renderização em cascata.
      const encontrado = idEndereco ? await buscarEnderecoDestinatario(idEndereco) : null;
      if (ativo) {
        setDestinatarioRemessa(encontrado);
        setRecebedorNome(encontrado?.recebedor ?? "");
        setRecebedorCpf(encontrado?.cpf_recebedor ?? "");
      }
    })();
    return () => {
      ativo = false;
    };
  }, [note?.id_endereco_destinatario]);

  async function handleTrocarEmpresa(idEmpresa: number) {
    if (!note) return;
    if (isReadOnly) {
      showToast({ type: "warning", title: "Não é possível alterar a empresa em notas somente leitura." });
      return;
    }
    setIsSaving(true);
    try {
      showToast({ type: "info", title: "Alterando empresa emitente..." });
      const user = note.criado_por_nome || "Operador Fiscal";
      const res = await trocarEmpresaNfe(note.ref, idEmpresa, user);
      if (res && res.ok) {
        showToast({ type: "success", title: "Empresa emitente alterada com sucesso!" });
        await loadData(false, true);
      } else {
        showToast({ type: "error", title: res?.mensagem || "Falha ao trocar empresa emitente." });
      }
    } catch (err) {
      console.error("[NfeDetail] Trocar empresa error:", err);
      const msg = err instanceof Error ? err.message : "Não foi possível trocar a empresa da nota.";
      showToast({ type: "error", title: msg });
    } finally {
      setIsSaving(false);
    }
  }

  async function handleAddItem() {
    if (!note) return;
    if (isReadOnly) {
      showToast({ type: "warning", title: "Não é possível adicionar itens em notas somente leitura." });
      return;
    }
    if (!newItemDesc.trim()) {
      showToast({ type: "warning", title: "Descrição do item é obrigatória." });
      return;
    }

    const proceed = async () => {
      setIsAddingItem(true);
      try {
        // CFOP DA NOTA, nao do item. Nao ha mais campo para digitar: o item
        // novo entra com o mesmo CFOP dos demais, por construcao.
        //
        // Ordem: a natureza manda; sem natureza reconhecida, acompanha os itens
        // que ja estao na nota -- que sao uniformes -- para nao ser o unico
        // fora do lugar; so entao cai no calculo por UF.
        const cfopDefault =
          cfopDerivado ||
          items[0]?.cfop ||
          (destinoFiscal && ufEmitente ? cfopDeVenda(destinoFiscal.uf, ufEmitente) : "");
        const nextItemNum = items.length + 1;
        const qty = Number(newItemQty) || 1;
        const price = Number(newItemPrice) || 0;
        const peso = Number(newItemPeso) || 0;
        const valorBruto = qty * price;

        const itemPayload = {
          id_nota_fiscal: note.id,
          ref: note.ref,
          id_int: note.id_int,
          id_produtos_proposta: null,
          // NULO quando nao ha produto escolhido. Antes ia `0`, que nao existe
          // em `produtos` -- a busca da trigger nao achava nada e ela saia pelo
          // "produto nao encontrado" em vez da porta da frente. Mesmo desfecho,
          // mas por acidente.
          id_produto: selectedProductId || null,
          numero_item: nextItemNum,
          codigo_produto: newItemCodigo || "MANUAL",
          descricao: newItemDesc,
          ncm: newItemNcm,
          cfop: cfopDefault,
          unidade_comercial: newItemUn,
          unidade_tributavel: newItemUn,
          quantidade: qty,
          valor_unitario: price,
          valor_bruto: valorBruto,
          quantidade_tributavel: qty,
          valor_unitario_tributavel: price,
          // Tributacao da natureza da nota, nao mais literal. Sem natureza
          // reconhecida, acompanha os itens que ja estao la -- mesma ordem de
          // precedencia do CFOP, e pelo mesmo motivo: o item novo nao pode ser
          // o unico fora do lugar. `icms_origem` segue fixo no codigo.
          icms_origem: 0,
          icms_situacao_tributaria:
            tributacaoDerivada?.icms_situacao_tributaria ??
            items[0]?.icms_situacao_tributaria ??
            null,
          pis_situacao_tributaria:
            tributacaoDerivada?.pis_situacao_tributaria ??
            items[0]?.pis_situacao_tributaria ??
            null,
          cofins_situacao_tributaria:
            tributacaoDerivada?.cofins_situacao_tributaria ??
            items[0]?.cofins_situacao_tributaria ??
            null,
          ativo: true,
          peso_unitario_gramas: peso,
          peso_total_gramas: qty * peso,
          observacao: newItemObs,
          // ORIGEM EXPLICITA QUANDO NAO HA PRODUTO -- e o insert dependia disso
          // sem ninguem saber.
          //
          // `origem_item` e NOT NULL com default 'PROPOSTA', e NULL EXPLICITO
          // nao aciona default: viola o NOT NULL. Quem salvava era a trigger
          // `fn_autopreencher_fiscal_nfe_item`, que grava 'AVULSO' no fim --
          // mas ela SAI CEDO quando nao acha o produto. Resultado: item manual
          // COM produto entrava; item manual SEM produto quebrava o insert, com
          // um toast generico de falha. E justamente o caso da nota avulsa.
          //
          // Com produto, segue vindo da trigger, como sempre veio.
          origem_item: selectedProductId ? null : "AVULSO"
        };

        const res = await insertNfeItem(itemPayload);
        if (res) {
          showToast({ type: "success", title: "Item fiscal adicionado com sucesso!" });
          await recalcularTotaisNfe(note.ref);

          // À vista com uma parcela só: recria. Com duas ou mais, não troca o conjunto.
          if (recriaParcelaUnica) {
            const dbNote = await getNfeById(note.id);
            if (dbNote) {
              await recreateSinglePayment(note.id, note.ref, note.id_int, dbNote.valor_total_nf, pgtoFormaPagamento);
            }
          }

          // Reset inputs
          setNewItemDesc("");
          setNewItemPrice(0);
          setNewItemQty(1);
          setNewItemPeso(0);
          setNewItemObs("");
          setSelectedProductId(null);
          setNewItemCodigo("MANUAL");
          await loadData(true);
        } else {
          showToast({ type: "error", title: "Falha ao inserir item fiscal." });
        }
      } catch (err) {
        console.error("[NfeDetail] Add item error:", err);
        showToast({ type: "error", title: "Erro ao adicionar item fiscal." });
      } finally {
        setIsAddingItem(false);
      }
    };

    const confirmed = await confirmActionWithPaymentCheck(true);
    if (confirmed) {
      await proceed();
    }
  }

  async function handleDeleteItem(itemId: string) {
    if (!note) return;
    if (isReadOnly) {
      showToast({ type: "warning", title: "Não é possível excluir itens em notas somente leitura." });
      return;
    }

    const proceedDelete = async () => {
      try {
        showToast({ type: "info", title: "Removendo item fiscal..." });
        const ok = await deleteNfeItem(itemId);
        if (ok) {
          showToast({ type: "success", title: "Item fiscal removido com sucesso!" });
          await recalcularTotaisNfe(note.ref);

          // À vista com uma parcela só: recria. Com duas ou mais, não troca o conjunto.
          if (recriaParcelaUnica) {
            const dbNote = await getNfeById(note.id);
            if (dbNote) {
              await recreateSinglePayment(note.id, note.ref, note.id_int, dbNote.valor_total_nf, pgtoFormaPagamento);
            }
          }

          await loadData(true);
        } else {
          showToast({ type: "error", title: "Falha ao remover item fiscal do banco." });
        }
      } catch (err) {
        console.error("[NfeDetail] Delete item error:", err);
        showToast({ type: "error", title: "Erro ao remover item fiscal." });
      }
    };

    if (pagamentos.length > 0 && !recriaParcelaUnica) {
      setConfirmModal({
        isOpen: true,
        title: "Remover Item e Invalidar Pagamentos",
        message: "Tem certeza que deseja remover este item fiscal? Alterar os itens da nota fiscal invalida os pagamentos atuais. Os pagamentos fiscais serão recriados para manter consistência com o total da nota.",
        onConfirm: async () => {
          await invalidateNfePayments(note.id);
          setPaymentsInvalidated(true);
          setPagamentos([]);
          setEditedPagamentos([]);
          await proceedDelete();
        }
      });
    } else {
      setConfirmModal({
        isOpen: true,
        title: "Confirmar Remoção",
        message: "Tem certeza que deseja remover este item fiscal do rascunho?",
        onConfirm: async () => {
          await proceedDelete();
        }
      });
    }
  }

  async function handleSaveItem(itemId: string) {
    if (!note) return;
    if (isReadOnly) {
      showToast({ type: "warning", title: "Não é possível alterar itens em notas somente leitura." });
      return;
    }
    const edited = editedItems.find(it => it.id === itemId);
    if (!edited) return;

    const orig = items.find(origIt => origIt.id === itemId);
    if (!orig) return;

    const qty = edited.quantidade !== undefined ? Number(edited.quantidade) : orig.quantidade;
    const price = edited.valor_unitario !== undefined ? Number(edited.valor_unitario) : orig.valor_unitario;
    const valBruto = edited.valor_bruto !== undefined ? Number(edited.valor_bruto) : (qty * price);

    const hasSignificantChanges = qty !== orig.quantidade || price !== orig.valor_unitario || valBruto !== orig.valor_bruto;

    const proceedSave = async () => {
      setIsSaving(true);
      try {
        showToast({ type: "info", title: "Salvando item..." });
        const pesoTotal = edited.peso_total_gramas !== undefined ? Number(edited.peso_total_gramas) : (qty * (orig.peso_unitario_gramas || 0));
        const pesoUnit = qty > 0 ? (pesoTotal / qty) : 0;

        const itemUpdates = {
          descricao: edited.descricao || "",
          unidade_comercial: edited.unidade_comercial || "UN",
          unidade_tributavel: edited.unidade_comercial || "UN",
          quantidade: qty,
          valor_unitario: price,
          valor_bruto: valBruto,
          quantidade_tributavel: qty,
          valor_unitario_tributavel: price,
          ncm: edited.ncm || "49119900",
          // CFOP nao entra aqui: e da nota, escrito de uma vez em
          // `updateNfeDraft`. Salvar um item nao pode mover o CFOP dele
          // sozinho -- era por aqui que dois itens da mesma nota divergiam.
          //
          // A TRIBUTACAO ENTRA, e a assimetria e proposital: o CFOP e unico por
          // nota, a tributacao e por item e editavel. Sao regras diferentes
          // para campos diferentes.
          //
          // `?? ""` e nao `|| padrao`: vazio aqui e um estado legitimo -- e o
          // que a devolucao de saida guarda ate o usuario decidir -- e a
          // pendencia e quem barra a emissao.
          icms_situacao_tributaria: edited.icms_situacao_tributaria ?? orig.icms_situacao_tributaria ?? "",
          pis_situacao_tributaria: edited.pis_situacao_tributaria ?? orig.pis_situacao_tributaria ?? "",
          cofins_situacao_tributaria:
            edited.cofins_situacao_tributaria ?? orig.cofins_situacao_tributaria ?? "",
          peso_unitario_gramas: pesoUnit,
          peso_total_gramas: pesoTotal
        };

        const res = await updateNfeItem(itemId, note.ref, itemUpdates);
        if (res.success) {
          showToast({ type: "success", title: "Item salvo com sucesso!" });

          // À vista com uma parcela só: recria. Com duas ou mais, não troca o conjunto.
          if (recriaParcelaUnica) {
            const dbNote = await getNfeById(note.id);
            if (dbNote) {
              await recreateSinglePayment(note.id, note.ref, note.id_int, dbNote.valor_total_nf, pgtoFormaPagamento);
            }
          }

          await loadData(true);
        } else {
          showToast({ type: "error", title: res.error || "Falha ao salvar item fiscal." });
        }
      } catch (err) {
        console.error("[NfeDetail] Save item error:", err);
        showToast({ type: "error", title: "Erro ao salvar item fiscal." });
      } finally {
        setIsSaving(false);
      }
    };

    const confirmed = await confirmActionWithPaymentCheck(hasSignificantChanges);
    if (confirmed) {
      await proceedSave();
    }
  }

  async function handleFormaPagamentoChange(newForma: string) {
    if (!note) return;
    if (isReadOnly) {
      showToast({ type: "warning", title: "Não é possível alterar a forma de pagamento em notas somente leitura." });
      return;
    }
    
    const changePaymentMethod = async () => {
      setIsGeneratingPgto(true);
      try {
        showToast({ type: "info", title: "Atualizando forma de pagamento..." });
        const res = await recreateSinglePayment(
          note.id,
          note.ref,
          note.id_int,
          computedValorTotalNf,
          newForma
        );
        if (res.success) {
          await updateNfeDraft(note.id, { ref: note.ref, forma_pgto: newForma, pgto_is_configurado: true }, [], []);
          showToast({ type: "success", title: "Forma de pagamento atualizada com sucesso!" });
          setPaymentsInvalidated(false);
          await loadData(true);
        } else {
          showToast({ type: "error", title: res.error || "Erro ao recriar parcelas." });
        }
      } catch (err) {
        console.error("[NfeDetail] recreateSinglePayment error:", err);
        showToast({ type: "error", title: "Erro ao atualizar pagamentos." });
      } finally {
        setIsGeneratingPgto(false);
      }
    };

    if (newForma !== "15") {
      if (pagamentos.length > 0) {
        const temVariosVencimentos = pagamentos.length > 1 || pagamentos[0]?.forma_pagamento !== newForma;
        if (temVariosVencimentos) {
          setConfirmModal({
            isOpen: true,
            title: "Alterar Forma de Pagamento",
            message: "As parcelas antigas geradas para esta Nota Fiscal serão substituídas por um pagamento único à vista. Deseja continuar?",
            onConfirm: async () => {
              await changePaymentMethod();
            }
          });
          return;
        } else {
          try {
            await updateNfeDraft(note.id, { ref: note.ref, forma_pgto: newForma, pgto_is_configurado: true }, [], []);
            await loadData(true);
          } catch (err) {
            console.error(err);
          }
        }
      } else {
        // Nova NF ou sem pagamentos: gera o pagamento único à vista automaticamente sem confirmação
        await changePaymentMethod();
      }
    } else {
      try {
        await updateNfeDraft(note.id, { ref: note.ref, forma_pgto: newForma }, [], []);
        await loadData(true);
      } catch (err) {
        console.error(err);
      }
    }
    
    setPgtoFormaPagamento(newForma);
  }

  async function handleGerarPagamentos() {
    if (!note) return;
    // Devolução não tem parcela: sai com uma linha só, forma 90 e valor 0,00, e o
    // banco recusa outra coisa (alerta DEVOLUCAO_PAGAMENTO_INVALIDO).
    if (ehTipoDevolucao(note.tipo_nota)) {
      showToast({ type: "warning", title: "Nota de devolução não tem parcelas: ela sai sem pagamento (forma 90, R$ 0,00)." });
      return;
    }
    if (remessaAntesDaVenda) {
      showToast({ type: "warning", title: "Remessa antes da venda não tem parcelas: ela sai com uma linha só, 99 - Outros, no total da nota." });
      return;
    }
    if (isReadOnly) {
      showToast({ type: "warning", title: "Não é possível gerar pagamentos em notas somente leitura." });
      return;
    }
    if (computedValorTotalNf <= 0) {
      showToast({ type: "warning", title: "Valor total da NF-e está zerado. Adicione itens primeiro." });
      return;
    }
    // Gerador simplificado (24/11/2026): com a Entrada ligada, o restante é
    // sempre boleto e a entrada tem forma à vista; desligada, não há entrada.
    const comEntrada = pgtoComEntrada;
    const formaDoGerador = comEntrada ? FORMA_BOLETO : pgtoFormaPagamento;
    const valorEntradaDoGerador = comEntrada ? Number(pgtoValorEntrada) : 0;
    const usarParcelaUnica = pgtoParcelaUnica && !comEntrada;
    if (comEntrada) {
      const problema = problemaDaEntrada({ forma: pgtoFormaEntrada, valor: valorEntradaDoGerador, totalDaNota: computedValorTotalNf });
      if (problema) {
        showToast({ type: "warning", title: problema });
        return;
      }
    }
    if (usarParcelaUnica && !pgtoVencimentoUnico) {
      showToast({ type: "warning", title: "Selecione a data de vencimento da parcela única." });
      return;
    }
    setIsGeneratingPgto(true);
    try {
      showToast({ type: "info", title: "Gerando parcelas fiscais..." });
      // Gerar substitui as parcelas: qualquer sugestão aplicada e ainda não
      // gravada deixa de valer a partir daqui.
      setSugestaoAplicada(false);
      const res = await gerarPagamentosNfe(
        note.ref,
        valorEntradaDoGerador,
        Number(pgtoQtdParcelas),
        Number(pgtoDiasPraInicio),
        Number(pgtoIntervalo),
        formaDoGerador,
        {
          vencimentoUnico: usarParcelaUnica ? pgtoVencimentoUnico : null,
          arredondar: pgtoArredondar
        }
      );
      if (res && res.ok) {
        setGeradorAberto(false);
        // Entrada + boleto: o gerador grava a entrada com a forma do boleto; aqui
        // ela recebe a forma e a data escolhidas (PIX por padrão).
        if (valorEntradaDoGerador > 0) {
          const ajuste = await ajustarEntradaDasParcelas(note.ref, pgtoFormaEntrada, pgtoDataEntrada || null);
          if (!ajuste.ok) {
            showToast({
              type: "error",
              title: `Parcelas geradas, mas a entrada não recebeu a forma ${rotuloDaFormaFiscal(pgtoFormaEntrada) ?? pgtoFormaEntrada}: ${ajuste.mensagem ?? "erro desconhecido"}. Troque a forma da parcela 1 na tabela e salve.`
            });
          }
        }
        showToast({ type: "success", title: "Parcelas fiscais geradas com sucesso!" });
        setPaymentsInvalidated(false);
        try {
          await updateNfeDraft(note.id, { ref: note.ref, pgto_is_configurado: true }, [], []);
          // O cabeçalho acompanha as parcelas: entrada PIX + boleto grava boleto.
          await sincronizarFormaDaNota(note.id);
          // A frase da entrada que ja esta no texto passa a dizer as parcelas
          // novas. Fica na tela ate salvar; quem a apagou nao a ganha de volta.
          if (ehNotaDeVenda(note.tipo_nota)) {
            const fraseNova = fraseDaEntrada(await getNfePagamentos(note.id), sugestaoEntradaBoleto);
            setInfoComplementares((atual) => atualizarFraseDaEntrada(atual, fraseNova));
          }
        } catch (err) {
          console.warn("Failed to update pgto_is_configurado:", err);
        }
        await loadData(true);
        
        try {
          const dbPayments = await getNfePagamentos(noteId);
          const sum = dbPayments.reduce((acc, curr) => acc + (Number(curr.valor) || 0), 0);
          if (Math.abs(sum - computedValorTotalNf) > 0.01) {
            showToast({
              type: "warning",
              title: `Aviso: A soma das parcelas (R$ ${sum.toFixed(2)}) difere do total da nota (R$ ${computedValorTotalNf.toFixed(2)}).`
            });
          }
        } catch (err) {
          console.error("Error verifying payment totals:", err);
        }
      } else {
        showToast({ type: "error", title: res.mensagem || "Erro ao gerar parcelas fiscais." });
      }
    } catch (err) {
      console.error("[NfeDetail] Gerar pagamentos error:", err);
      const msg = err instanceof Error ? err.message : "Erro ao gerar parcelas fiscais.";
      showToast({ type: "error", title: msg });
    } finally {
      setIsGeneratingPgto(false);
    }
  }

  // Execute DB validation RPC without saving automatically
  // Save, run final checks, confirm and mark as ready to send
  /**
   * Grava o payload de envio e deixa a nota em PRONTA_PARA_ENVIO.
   *
   * É reversível — "Editar última hora" traz a nota de volta a rascunho —, então
   * não pede confirmação por si. Devolve a nota relida do banco em caso de
   * sucesso, ou null quando algo falhou (aí a mensagem real já foi ao operador).
   */
  async function prepararParaEnvio(): Promise<SupabaseNfeRow | null> {
    if (!note) return null;
    setIsSaving(true);
    try {
      // A nota pode ter nascido ANTES do despacho e ficado sem transportadora,
      // porque o rascunho copia da expedição no nascimento e nada a reabastece
      // depois. Este é o último momento em que dá para corrigir, e só preenche
      // o que está vazio — escolha de alguém nunca é sobrescrita.
      const transporte = await preencherTransportadoraPelaExpedicao({
        id: note.id,
        idInt: Number(note.id_int),
        transportadoraAtual: note.transportadora,
        idTransportadoraAtual: note.id_transportadora_cliente
      });
      if (transporte.preencheu) {
        showToast({
          type: "info",
          title: `Transportadora preenchida pela expedição: ${transporte.transportadora ?? "cadastro vinculado"}.`
        });
      }

      // Remessa ANTES da venda (14/12/2026): a venda cita a remessa autorizada
      // (número e chave) nas informações adicionais. Aqui, e não na emissão,
      // porque editar o texto de nota pronta a devolve a rascunho. Sem remessa
      // antecipada autorizada, nada muda.
      const citacao = await citarRemessaAntecipadaNaVenda({
        id: note.id,
        idInt: Number(note.id_int),
        tipoNota: note.tipo_nota
      });
      if (citacao.citou) {
        showToast({
          type: "info",
          title: `A nota cita a remessa NF ${citacao.numero} nas informações adicionais.`
        });
      }

      const resEmit = await prepararEnvioNfe(note.ref);
      if (!resEmit || !resEmit.ok) {
        showToast({ type: "error", title: resEmit?.mensagem || "Falha ao preparar envio da nota." });
        return null;
      }

      const resUpdate = await updateNfeDraft(note.id, { status: "PRONTA_PARA_ENVIO" }, [], []);
      if (!resUpdate.success) {
        showToast({ type: "error", title: resUpdate.error || "Falha ao salvar status final da nota." });
        return null;
      }

      await loadData(true);
      return await getNfeById(note.id);
    } catch (err) {
      console.error("[NfeDetail] Falha ao preparar envio:", err);
      showToast({ type: "error", title: "Erro ao concluir rascunho." });
      return null;
    } finally {
      setIsSaving(false);
    }
  }

  /**
   * @param emitirDepois quando true, encadeia preparo e emissão: o modal de
   *   conclusão (que confirmava um ato reversível) some e a única confirmação
   *   passa a ser a da emissão, dentro do EmissaoNfeModal. A revisão do
   *   rascunho e a validação continuam obrigatórias nos dois caminhos.
   */
  async function handleConcludeDraft(emitirDepois = false, internaConferida = false) {
    if (!note) return;
    if (isReadOnly) {
      showToast({ type: "warning", title: "Não é possível concluir notas somente leitura." });
      return;
    }

    // Texto escrito nas Observacoes Internas nao sai na nota (22/12/2026, NF
    // 49288). Pergunta antes; sem texto ali, nada muda.
    if (internaQueNaoSai && !internaConferida) {
      setConfirmModal({
        isOpen: true,
        title: "Este texto não vai sair na nota",
        message: `Está em Observações Internas, que o cliente não vê:\n"${internaQueNaoSai}"\nPara sair na nota, ele precisa estar nas Informações Complementares.`,
        confirmText: "Continuar sem ele na nota",
        cancelText: "Voltar e corrigir",
        showCancel: true,
        onConfirm: () => handleConcludeDraft(emitirDepois, true),
        onCancel: () => {
          irParaBloco("Informações adicionais");
        }
      });
      return;
    }

    const emissionDateOnly = note.created_at ? note.created_at.split("T")[0] : new Date().toISOString().split("T")[0];
    // Só boleto: é ele que vira duplicata. A entrada em PIX pode ter sido paga
    // antes da nota (24/11/2026, entrada + boleto).
    const hasInvalidVencimento = editedPagamentos.some(pg => vencimentoBarraConclusao(pg, emissionDateOnly));

    if (hasInvalidVencimento) {
      showToast({
        type: "error",
        title: "Existe parcela com vencimento anterior à data de emissão. Corrija os pagamentos antes de enviar."
      });
      return;
    }
    
    // As parcelas como estão NA TELA (com a forma editada na tabela), para
    // conferir depois do Salvar que ele não trocou o conjunto (NF 41686).
    const parcelasNaTela = pagamentos.map((pg) => ({
      ...pg,
      forma_pagamento: editedPagamentos.find((e) => e.id === pg.id)?.forma_pagamento ?? pg.forma_pagamento
    }));

    // 1. Salvar alterações da NF antes de validar
    showToast({ type: "info", title: "Salvando alterações antes de concluir..." });
    const saved = await handleSave();
    if (!saved) {
      showToast({ type: "warning", title: "Não foi possível concluir. Corrija os erros ao salvar." });
      return;
    }

    // 2. Conferência das parcelas, antes de preparar o envio (24/11/2026).
    //   a) o Salvar mudou o número de parcelas ou as formas: para, com aviso;
    //   b) o pedido tem "Faturado com entrada" ativo e as parcelas não batem
    //      (entrada na forma da cobrança + boleto(s) com o restante): mostra a
    //      diferença e pede confirmação explícita.
    const parcelasNoBanco = await getNfePagamentos(note.id);
    if (!remessaAntesDaVenda && salvarMudouAsParcelas(parcelasNaTela, parcelasNoBanco)) {
      setConfirmModal({
        isOpen: true,
        title: "As parcelas mudaram ao salvar",
        message:
          "A nota NÃO foi concluída. Ao salvar, as parcelas fiscais mudaram:\n" +
          `Antes: ${descreverParcelas(parcelasNaTela)}\n` +
          `Agora: ${descreverParcelas(parcelasNoBanco)}\n` +
          "Confira a aba Pagamentos (gere as parcelas de novo, se for o caso) e conclua outra vez.",
        confirmText: "Ver Pagamentos",
        showCancel: false,
        onConfirm: () => {
          irParaBloco("Pagamentos");
        }
      });
      return;
    }

    const faturadoComEntrada = remessaAntesDaVenda
      ? null
      : await lerSugestaoEntradaBoletoDoPedido(Number(note.id_int)).catch(() => null);
    const diferencas = faturadoComEntrada
      ? diferencasDoFaturadoComEntrada(parcelasNoBanco, faturadoComEntrada)
      : [];
    if (diferencas.length > 0) {
      setConfirmModal({
        isOpen: true,
        title: "Parcelas diferentes do Faturado com entrada",
        message:
          "O pedido tem Faturado com entrada, e as parcelas da nota não batem com ele:\n" +
          diferencas.map((d) => `• ${d}`).join("\n") +
          `\nParcelas da nota: ${descreverParcelas(parcelasNoBanco)}\n` +
          "Concluir assim mesmo?",
        confirmText: "Concluir assim mesmo",
        cancelText: "Voltar e corrigir",
        showCancel: true,
        onConfirm: async () => {
          await validarEPrepararConclusao(emitirDepois);
        },
        onCancel: () => {
          irParaBloco("Pagamentos");
        }
      });
      return;
    }

    await validarEPrepararConclusao(emitirDepois);
  }

  /** Validação final e preparo (ou confirmação de conclusão), depois das conferências. */
  async function validarEPrepararConclusao(emitirDepois: boolean) {
    if (!note) return;
    setIsValidating(true);
    try {
      showToast({ type: "info", title: "Executando validação final de consistência..." });
      
      // Validação de leitura sem alterar status no banco
      const resVal = await getAlertasNfe(note.ref);
      
      const alerts = resVal?.alertas || [];
      const messages = Array.isArray(alerts)
        ? alerts.map((a: { mensagem?: string; message?: string } | string) => typeof a === "string" ? a : (a.mensagem || a.message || JSON.stringify(a)))
        : [];
      
      const hasBlockingErrors = resVal?.tem_erros === true || resVal?.pode_emitir_tecnico === false;
      
      setValidationData(prev => ({
        ...prev,
        pode_emitir: !hasBlockingErrors,
        pendencias_texto: messages
      }));

      if (hasBlockingErrors) {
        setConfirmModal({
          isOpen: true,
          title: "Inconsistências Fiscais Identificadas",
          message: "O rascunho possui pendências que impedem sua conclusão. Por favor, revise as regras fiscais na aba 'Validação'.",
          confirmText: "Visualizar Pendências",
          showCancel: false,
          onConfirm: () => {
            irParaBloco("Validação");
          }
        });
      } else if (emitirDepois) {
        // Sem modal de conclusão aqui: quem confirma é a emissão, logo abaixo.
        const preparada = await prepararParaEnvio();
        if (preparada) setNotaParaEmitir(mapSupabaseNfeRowToReadModel(preparada));
      } else {
        setConfirmModal({
          isOpen: true,
          title: "Concluir Rascunho Fiscal",
          message: `Deseja marcar esta nota fiscal como 'Pronta para Envio'? Isso concluirá a etapa de rascunho e a disponibilizará para faturamento e emissão definitiva.`,
          confirmText: "Confirmar Conclusão",
          cancelText: "Cancelar",
          showCancel: true,
          onConfirm: async () => {
            const preparada = await prepararParaEnvio();
            if (!preparada) return;
            showToast({ type: "success", title: "Rascunho concluído. NF-e pronta para envio." });
            setTimeout(() => {
              router.push("/notas-fiscais");
            }, 1500);
          }
        });
      }
    } catch (err) {
      console.error("[NfeDetail] Conclude failed:", err);
      showToast({ type: "error", title: "Erro na validação final." });
    } finally {
      setIsValidating(false);
    }
  }

  // Load technical payload from RPC
  async function handleLoadPayload() {
    if (!note) return;
    setIsPayloadLoading(true);
    try {
      const payload = await montarPayloadNfe(note.ref);
      setFocusPayload(payload);
      setIsPayloadOpen(true);
    } catch (err) {
      console.error("[NfeDetail] Payload generation failed:", err);
      const msg = err instanceof Error ? err.message : "Não foi possível gerar o arquivo técnico da nota.";
      showToast({ type: "error", title: msg });
    } finally {
      setIsPayloadLoading(false);
    }
  }

  // DANFE Preview (Edge Function)
  async function handleDanfePreview() {
    if (!note) return;

    setIsPreviewLoading(true);
    try {
      showToast({ type: "info", title: "Invocando Edge Function de visualização comercial..." });
      const res = await previewNfeRascunho(note.ref);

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
      console.error("[NfeDetail] Edge Function preview failed:", err);
      const errMsg = err instanceof Error ? err.message : String(err);
      showToast({ 
        type: "error", 
        title: "Não foi possível gerar o preview da DANFE.",
        description: errMsg
      });
    } finally {
      setIsPreviewLoading(false);
    }
  }

  /**
   * Recarrega cliente, endereço e nota do banco.
   *
   * POR QUE EXISTE
   *   IE e endereço do destinatário NÃO são copiados para `notas_fiscais` — o
   *   payload lê do cadastro na hora. A tela, não: `loadData` busca uma vez, na
   *   montagem, e não há listener de foco. Quem corrigia no cadastro e voltava
   *   ficava com a pendência velha na frente e o Emitir travado por ela.
   *
   *   `loadData` reescreve os campos editáveis com o que está no banco, então
   *   edição não salva se perde. Quando houver alguma, pergunta antes.
   */
  function handleReconferir() {
    if (!existeEdicaoNaoSalva()) {
      void loadData();
      return;
    }
    setConfirmModal({
      isOpen: true,
      title: "Reconferir descarta o que não foi salvo",
      message:
        "Esta tela tem alterações que ainda não foram salvas. Reconferir recarrega os dados do banco e do cadastro do cliente, e essas alterações se perdem.",
      confirmText: "Reconferir mesmo assim",
      cancelText: "Voltar e salvar antes",
      showCancel: true,
      onConfirm: () => {
        void loadData();
      }
    });
  }

  /** Compara o que está na tela com o que veio do banco na última carga. */
  function existeEdicaoNaoSalva(): boolean {
    if (!note) return false;

    const cabecalhoMudou =
      naturezaOperacao !== (note.natureza_operacao || "") ||
      dropNaturezaOp !== (note.drop_natureza_op || "") ||
      finalidadeEmissao !== note.finalidade_emissao ||
      consumidorFinal !== note.consumidor_final ||
      presencaComprador !== note.presenca_comprador ||
      tipoContribuinte !== note.tipo_contribuinte ||
      modalidadeFrete !== note.modalidade_frete ||
      transportadora !== (note.transportadora || "") ||
      Number(valorFrete) !== (note.valor_frete || 0) ||
      Number(quantidadeVolumes) !== (note.quantidade_volumes || 1) ||
      especieVolumes !== (note.especie_volumes || "") ||
      Number(pesoLiquido) !== (note.peso_liquido || 0) ||
      Number(pesoBruto) !== (note.peso_bruto || 0) ||
      infoComplementares !== (note.informacoes_complementares || "") ||
      obsInternas !== (note.observacoes_internas || "");
    if (cabecalhoMudou) return true;

    const itemMudou = editedItems.some((editado) => {
      const original = items.find((it) => it.id === editado.id);
      if (!original) return true;
      return (
        editado.descricao !== original.descricao ||
        editado.ncm !== original.ncm ||
        editado.cfop !== original.cfop ||
        editado.unidade_comercial !== original.unidade_comercial ||
        Number(editado.quantidade) !== original.quantidade ||
        Number(editado.valor_unitario) !== original.valor_unitario ||
        Number(editado.valor_bruto) !== original.valor_bruto ||
        (editado.observacao || "") !== (original.observacao || "")
      );
    });
    if (itemMudou) return true;

    return editedPagamentos.some((editado) => {
      const original = pagamentos.find((pg) => pg.id === editado.id);
      if (!original) return true;
      return (
        editado.forma_pagamento !== original.forma_pagamento ||
        Number(editado.valor) !== original.valor ||
        editado.data_vencimento !== original.data_vencimento
      );
    });
  }

  /**
   * Leva o operador ao lugar onde a pendência se conserta.
   *
   * Endereço e IE do destinatário não se corrigem nesta tela — abrem o cadastro
   * do cliente em outra aba. Natureza, finalidade, presença do comprador e
   * status não têm campo em lugar nenhum da tela: entram na lista sem link.
   */
  function irParaPendencia(pendencia: Pendencia) {
    if (pendencia.destino.tipo === "cadastro-cliente") {
      const idCliente = pendencia.destino.idCliente;
      if (idCliente) window.open(`/cadastros/${idCliente}/editar`, "_blank", "noopener");
      return;
    }
    if (pendencia.destino.tipo !== "aba") return;

    // Abre o bloco e leva até ele; o campo, quando existe, recebe o foco.
    irParaBloco(pendencia.destino.bloco);

    // Os três campos de tributação vivem num painel FECHADO por padrão — sem
    // isto, o elemento não existe no DOM e o foco abaixo não acha nada. Era o
    // que acontecia com ITEM_SEM_ICMS_CST e as duas irmãs antes deste painel:
    // a aba abria e a navegação morria ali.
    const campoAlvo = pendencia.destino.campo ?? "";
    if (
      pendencia.destino.idItem &&
      CAMPOS_TRIBUTACAO.some(({ id }) => campoAlvo.endsWith(id))
    ) {
      setItemTribAberto(pendencia.destino.idItem);
    }

    const campo = pendencia.destino.campo;
    if (!campo) return;
    // O conteúdo do bloco só existe no DOM depois do render seguinte.
    window.setTimeout(() => {
      const alvo = document.getElementById(campo);
      if (!alvo) return;
      alvo.scrollIntoView({ behavior: "smooth", block: "center" });
      if (
        alvo instanceof HTMLInputElement ||
        alvo instanceof HTMLSelectElement ||
        alvo instanceof HTMLTextAreaElement
      ) {
        alvo.focus();
      }
    }, 80);
  }

  // Helpers
  function getEmpresaName(id: number) {
    if (id === 1) return "INGRESSO IDEAL";
    if (id === 2) return "BIRÔ IDEAL";
    if (id === 3) return "E3 BRINDES";
    return `EMPRESA #${id}`;
  }

  if (isLoading) {
    return (
      <div className="flex h-96 w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#0b2f4a]" />
        <span className="ml-3 text-slate-600 font-semibold">Carregando rascunho fiscal...</span>
      </div>
    );
  }

  if (!note) return null;

  return (
    <main className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      {/* Header da Nota */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border border-[#d7e5e8] bg-white p-6 rounded-3xl shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-900">{note.ref}</h1>
            <StatusBadge status={getNfeDisplayStatus(note)} />
            {String(note.tipo_nota ?? "").trim().toUpperCase() === "REMESSA" ? (
              <span
                title="Segunda nota do pedido: sai no nome de quem recebe, sem cobrança."
                className="inline-flex items-center rounded-full bg-violet-50 px-3 py-1 text-xs font-bold text-violet-800 ring-1 ring-inset ring-violet-600/20 whitespace-nowrap"
              >
                NOTA DE REMESSA
              </span>
            ) : null}
            {ehTipoDevolucao(note.tipo_nota) ? (
              <span
                title="NF-e de entrada (CFOP 1201/2201) que referencia a nota de venda. Sem frete e sem pagamento."
                className="inline-flex items-center rounded-full bg-rose-50 px-3 py-1 text-xs font-bold text-rose-800 ring-1 ring-inset ring-rose-600/20 whitespace-nowrap"
              >
                NOTA DE DEVOLUÇÃO
              </span>
            ) : null}
          </div>
          <p className="text-sm text-slate-500">
            Origem: Proposta/Pedido <strong>#{note.id_int}</strong> • Vendedor: {note.criado_por_nome || "-"}
            {" • "}
            <button
              type="button"
              onClick={handleDanfePreview}
              disabled={isPreviewLoading}
              className="inline-flex items-center gap-1 text-slate-500 underline underline-offset-2 hover:text-slate-800 transition disabled:opacity-50"
            >
              {isPreviewLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : <ExternalLink className="h-3 w-3" />}
              DANFE Preview
            </button>
          </p>
          <div className="mt-2">
            <SelosDeObservacao observacoes={observacoesDoPedido} />
          </div>
        </div>

        {/*
          Três botões. "Rodar Validação" saiu da aba: a mesma checagem já roda no
          Faturar e de novo no Emitir. O preview desceu para o cabeçalho, porque
          é conferência visual e não etapa do caminho.
        */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => router.push("/notas-fiscais")}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar
          </button>
          {!isReadOnly && (
            <>
              {podeEmitirNfe && (
                <button
                  type="button"
                  onClick={() => void handleConcludeDraft(true)}
                  disabled={isValidating || isSaving || emissaoBloqueada}
                  title={
                    emissaoBloqueada
                      ? `${pendenciasImpeditivas.length} ${pendenciasImpeditivas.length === 1 ? "pendência impede" : "pendências impedem"} a emissão`
                      : undefined
                  }
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 text-xs font-semibold transition disabled:opacity-50 shadow-sm"
                >
                  {isValidating || isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  Emitir NF-e
                </button>
              )}
              {podeEmitirNfe && emissaoBloqueada && (
                <p className="w-full text-right text-xs font-semibold text-amber-700">
                  {pendenciasImpeditivas.length === 1
                    ? "1 pendência impede a emissão — veja a lista abaixo."
                    : `${pendenciasImpeditivas.length} pendências impedem a emissão — veja a lista abaixo.`}
                </p>
              )}
              <button
                type="button"
                onClick={() => void handleConcludeDraft(false)}
                disabled={isValidating || isSaving}
                title="Prepara a nota e deixa pronta para envio, sem emitir agora"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition disabled:opacity-50"
              >
                {isValidating ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                Só concluir rascunho
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={isSaving}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0b2f4a] hover:bg-[#061d2e] px-4 py-2.5 text-xs font-semibold text-white transition disabled:opacity-50"
              >
                {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Salvar e sair
              </button>
            </>
          )}
        </div>
      </section>

      {isReadOnly && (
        <div className="flex items-center gap-2 p-4 bg-slate-50 border border-slate-200 text-slate-700 rounded-2xl text-sm font-semibold shadow-sm">
          <Info className="h-5 w-5 text-slate-500 shrink-0" />
          <span>Esta Nota Fiscal está no status <strong>{note.status}</strong> e não pode ser editada diretamente.</span>
        </div>
      )}

      {/*
        Painel de pendências — a mesma conferência que roda ao preparar o envio,
        mostrada antes do clique. Cada linha leva ao lugar do conserto; as que
        não têm campo na tela (finalidade, presença, status) aparecem sem link,
        porque a lista precisa ser a verdade completa do que trava. A natureza
        saiu dessa lista em 28/08/2026: agora tem select no bloco Resumo.
      */}
      {!isReadOnly && pendencias.length > 0 && (
        <section className="overflow-hidden rounded-3xl border border-[#d7e5e8] bg-white shadow-sm">
          <div
            className={`flex items-center gap-2.5 border-b px-6 py-4 ${
              emissaoBloqueada ? "border-amber-200 bg-amber-50" : "border-slate-200 bg-slate-50"
            }`}
          >
            {emissaoBloqueada ? (
              <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" />
            ) : (
              <Info className="h-5 w-5 shrink-0 text-slate-500" />
            )}
            <h2 className={`flex-1 text-base font-bold ${emissaoBloqueada ? "text-amber-900" : "text-slate-800"}`}>
              {emissaoBloqueada
                ? pendenciasImpeditivas.length === 1
                  ? "Falta resolver 1 coisa antes de emitir"
                  : `Falta resolver ${pendenciasImpeditivas.length} coisas antes de emitir`
                : "Nada impede a emissão. Confira os avisos abaixo."}
            </h2>
            <span className="text-xs text-slate-500">Conferido de novo ao emitir</span>
            <button
              type="button"
              onClick={handleReconferir}
              disabled={isLoading}
              title="Recarrega os dados do cadastro do cliente e reconfere a nota"
              className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#0b2f4a] hover:bg-slate-50 transition disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
              Reconferir
            </button>
          </div>

          <ul className="divide-y divide-slate-100">
            {pendencias.map((pendencia, indice) => {
              const temLink = pendencia.destino.tipo !== "sem-destino";
              const impeditiva = pendencia.severidade === "impede";
              return (
                <li key={`${pendencia.codigo}-${indice}`} className="flex items-center gap-4 px-6 py-3.5">
                  {impeditiva ? (
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                  ) : (
                    <Info className="h-4 w-4 shrink-0 text-slate-400" />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm ${impeditiva ? "font-semibold text-slate-900" : "text-slate-600"}`}>
                      {pendencia.texto}
                    </p>
                    <p className="text-xs text-slate-500">
                      {pendencia.bloco}
                      {impeditiva ? " • impede a emissão" : " • apenas aviso"}
                    </p>
                  </div>
                  {temLink && (
                    <button
                      type="button"
                      onClick={() => irParaPendencia(pendencia)}
                      className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#0b2f4a] hover:bg-slate-50 transition"
                    >
                      {pendencia.destino.tipo === "cadastro-cliente" ? "Abrir cadastro" : `Abrir em ${pendencia.bloco}`}
                      {pendencia.destino.tipo === "cadastro-cliente" ? (
                        <ExternalLink className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5" />
                      )}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/*
        Conferência única: a lateral diz o estado de cada bloco e mantém o total
        à vista; os blocos ficam empilhados, recolhidos quando não pedem nada.
        As dez abas viraram estes dez blocos — os mesmos nomes, o mesmo conteúdo.
      */}
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
        <ConferenciaLateral
          blocos={BLOCOS_DA_NOTA.map((bloco) => ({
            id: bloco,
            estado: estadoDoBloco(bloco),
            detalhe: detalheDoBloco(bloco)
          }))}
          emFoco={activeTab}
          totais={{
            produtos: computedValorProdutos,
            frete: valorFrete || 0,
            desconto: note.valor_desconto || 0,
            total: computedValorTotalNf
          }}
          formatarValor={formatCurrency}
          onSelecionar={irParaBloco}
        />

        <div className="flex min-w-0 flex-1 flex-col gap-4">
        {/* Aba 1: Resumo */}
        <BlocoConferencia id="Resumo" estado={estadoDoBloco("Resumo")} resumo={resumoDoBloco("Resumo")} aberto={blocoAberto("Resumo")} onAlternar={() => alternarBloco("Resumo")}>
        {blocoAberto("Resumo") && (
          <div className="space-y-6">
            {/* NOTA DE REMESSA (08/10/2026): o pedido é entregue em endereço diferente
                do que vai nesta nota. Só aviso — não impede salvar nem emitir. */}
            <FaixaDeRemessa aviso={avisoDeRemessa} />
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <ClipboardList className="h-5 w-5 text-[#0b2f4a]" /> Resumo do Rascunho
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="border border-slate-100 p-5 rounded-2xl bg-slate-50/50 space-y-3">
                <h3 className="font-bold text-slate-800 text-sm">Informações Gerais</h3>
                <p className="text-sm text-slate-600">Empresa: <strong>{getEmpresaName(note.id_empresa)}</strong></p>
                {/* O rótulo muda junto com o valor, de propósito: "PRODUÇÃO"
                    sozinho não diz se já aconteceu. Produção ganha destaque —
                    é o único caso em que clicar em emitir tem custo real. */}
                <p className="text-sm text-slate-600">
                  {rotuloAmbiente(ambienteDaTela)}:{" "}
                  <span
                    className={`font-mono text-xs uppercase px-1.5 py-0.5 rounded ${
                      ambienteEhProducao(ambienteDaTela)
                        ? "bg-red-50 text-red-800 font-bold"
                        : "bg-blue-50 text-blue-800"
                    }`}
                  >
                    {textoAmbiente(ambienteDaTela)}
                  </span>
                </p>
                <p className="text-sm text-slate-600">Modelo Nfe: <strong>{note.modelo}</strong></p>

                {/* Natureza da operacao. Ate 28/08/2026 nao havia campo: a
                    trigger de defaults gravava um de dois textos de venda e
                    ninguem escolhia. Remessa, amostra, devolucao e venda de
                    imobilizado saiam declaradas como venda de producao propria. */}
                <div className="pt-2 border-t border-slate-200 space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    Natureza da operação
                  </label>
                  {isReadOnly ? (
                    <p className="text-sm font-medium text-slate-800">{naturezaOperacao || "—"}</p>
                  ) : (
                    <>
                      <select
                        id={CAMPO_NATUREZA_OPERACAO}
                        value={dropNaturezaOp}
                        onChange={(e) => {
                          const escolhida = naturezasCatalogo.find((n) => n.descricao === e.target.value);
                          setDropNaturezaOp(e.target.value);
                          // Os dois campos saem do catalogo, nunca de literal.
                          setNaturezaOperacao(escolhida ? escolhida.natureza : "");

                          // O CFOP e a TRIBUTACAO de TODOS os itens acompanham,
                          // na hora. Um valor so, aplicado a lista inteira: nao
                          // ha como sair daqui com itens discordando entre si.
                          //
                          // A tributacao precisa acompanhar, e nao so o CFOP:
                          // trocar venda por devolucao e deixar 102 nos itens
                          // manteria o campo preenchido, e o bloqueio de emissao
                          // -- que so olha campo vazio -- nunca dispararia.
                          const novoCfop = cfopDaNatureza(
                            e.target.value,
                            destinoFiscal?.uf ?? "",
                            ufEmitente,
                            naturezasCatalogo
                          );
                          const novaTributacao = tributacaoDaNatureza(
                            e.target.value,
                            naturezasCatalogo
                          );
                          if (novoCfop || novaTributacao) {
                            setEditedItems((prev) =>
                              prev.map((it) => ({
                                ...it,
                                ...(novoCfop ? { cfop: novoCfop } : {}),
                                ...(novaTributacao
                                  ? {
                                      // `null` do catalogo vira "" na tela: e o
                                      // campo em branco que o operador precisa
                                      // preencher, e o que a pendencia enxerga.
                                      icms_situacao_tributaria:
                                        novaTributacao.icms_situacao_tributaria ?? "",
                                      pis_situacao_tributaria:
                                        novaTributacao.pis_situacao_tributaria ?? "",
                                      cofins_situacao_tributaria:
                                        novaTributacao.cofins_situacao_tributaria ?? ""
                                    }
                                  : {})
                              }))
                            );
                          }
                        }}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white outline-none focus:border-[#0b2f4a]"
                      >
                        {dropNaturezaOp === "" && <option value="">Selecionar natureza...</option>}
                        {/* A gravada fica, marcada como atual, ainda que a UF
                            de hoje nao a ofereceria. */}
                        {naturezaGravadaForaDaLista && (
                          <option value={dropNaturezaOp}>{rotuloDaNaturezaGravada} — atual</option>
                        )}
                        {/*
                          O VALUE e a `descricao`, sempre: e a chave que casa a nota com
                          o catalogo e de onde saem o CFOP e a tributacao. So o rotulo
                          muda — quando ha texto curto, o operador ve o que vai mesmo
                          para a Sefaz, e nao a frase longa que nao caberia nos 60.
                        */}
                        {naturezasDisponiveis.map((n) => (
                          <option key={n.id} value={n.descricao}>
                            {rotuloDaNaturezaOperacao(n)}
                          </option>
                        ))}
                      </select>
                      <p className="text-[10px] text-slate-400 leading-relaxed">
                        Vai no campo <span className="font-mono">natOp</span> da NF-e como
                        <strong className="text-slate-500"> {naturezaOperacao || "—"}</strong>.
                      </p>
                      {/* O CFOP deixou de ser digitado: deriva daqui, e a UF
                          decide entre o par interno e o interestadual. */}
                      <p className="text-[10px] text-slate-500 leading-relaxed">
                        CFOP dos itens:{" "}
                        {cfopDerivado ? (
                          <>
                            <strong className="font-mono text-slate-700">{cfopDerivado}</strong>{" "}
                            <span className="text-slate-400">
                              ({destinoFiscal?.uf || "?"} → {ufEmitente || "?"},{" "}
                              {destinoOperacaoNota === "INTERNA" ? "interna" : "interestadual"})
                            </span>
                          </>
                        ) : (
                          <span className="text-slate-400">
                            sem natureza reconhecida no catálogo — os itens mantêm o CFOP atual
                          </span>
                        )}
                      </p>
                      {naturezaGravadaForaDaLista && destinoOperacaoNota && (
                        <p className="text-[10px] text-slate-500 leading-relaxed">
                          A natureza gravada não é das oferecidas para operação{" "}
                          {destinoOperacaoNota === "INTERNA" ? "interna" : "interestadual"} — ela
                          continua aí até você trocar.
                        </p>
                      )}
                    </>
                  )}
                </div>
              </div>

              <div className="border border-slate-100 p-5 rounded-2xl bg-slate-50/50 space-y-3">
                <h3 className="font-bold text-slate-800 text-sm">Valores Financeiros</h3>
                <p className="text-sm text-slate-600 flex justify-between">Produtos: <span>{formatCurrency(computedValorProdutos)}</span></p>
                <p className="text-sm text-slate-600 flex justify-between">Frete: <span>{formatCurrency(valorFrete)}</span></p>
                <p className="text-sm text-slate-600 flex justify-between">Desconto: <span>-{formatCurrency(note.valor_desconto)}</span></p>
                <p className="text-sm font-bold text-slate-900 flex justify-between border-t pt-2 border-slate-200">
                  Total NF: <span>{formatCurrency(computedValorTotalNf)}</span>
                </p>
              </div>

              <div className="border border-slate-100 p-5 rounded-2xl bg-slate-50/50 space-y-3">
                <h3 className="font-bold text-slate-800 text-sm">Destinatário Comercial</h3>
                <p className="text-sm font-bold text-slate-900">{cliente?.nome || "Carregando..."}</p>
                <p className="text-xs text-slate-500">Documento: {cliente?.documento || "-"}</p>
                <p className="text-xs text-slate-500">Inscrição Estadual: {cliente?.inscricao_estadual || "ISENTO"}</p>
              </div>
            </div>

            {/* Checklist de consistência rápida */}
            <div className="border border-slate-100 p-5 rounded-2xl bg-slate-50/50 space-y-3">
              <h3 className="font-bold text-slate-800 text-sm">Status e Validações</h3>
              {validationData?.pode_emitir ? (
                <div className="flex items-center gap-2.5 text-emerald-800 bg-emerald-50 border border-emerald-200 p-3 rounded-xl text-sm font-medium">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                  Rascunho validado sem erros bloqueantes. Pronto para testes de payload.
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center gap-2.5 text-amber-800 bg-amber-50 border border-amber-200 p-3 rounded-xl text-sm font-medium">
                    <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0" />
                    Existem pendências fiscais que impedem a emissão. Consulte a aba &quot;Validação&quot;.
                  </div>
                  {validationData?.pendencias_texto && validationData.pendencias_texto.length > 0 && (
                    <ul className="text-xs text-slate-600 list-disc pl-5 space-y-1">
                      {validationData.pendencias_texto.map((err: string, i: number) => (
                        <li key={i}>{err}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* Eventos Fiscais */}
            <div className="border border-slate-100 p-5 rounded-2xl bg-slate-50/50 space-y-4">
              <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                <Layers className="h-4 w-4 text-[#0b2f4a]" /> Eventos fiscais
              </h3>
              
              {events.length === 0 ? (
                <p className="text-xs text-slate-500 italic">Nenhum evento fiscal registrado para esta nota.</p>
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-[#d7e5e8] bg-white">
                  <table className="w-full text-left text-sm text-slate-700">
                    <thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider border-b border-[#d7e5e8]">
                      <tr>
                        <th className="px-4 py-3">Tipo do Evento</th>
                        <th className="px-4 py-3 w-24">Sequência</th>
                        <th className="px-4 py-3">Status Evento</th>
                        <th className="px-4 py-3">Status SEFAZ</th>
                        <th className="px-4 py-3 w-72">Mensagem SEFAZ</th>
                        <th className="px-4 py-3 w-40">Data</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {events.map((evt) => (
                        <tr key={evt.id} className="hover:bg-[var(--row-hover)] text-xs">
                          <td className="px-4 py-3 font-semibold text-slate-700">{evt.tipo_evento}</td>
                          <td className="px-4 py-3 font-mono">{evt.sequencia_evento ?? "-"}</td>
                          <td className="px-4 py-3">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">
                              {evt.status_evento || "-"}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-mono">{evt.status_sefaz || "-"}</td>
                          <td className="px-4 py-3 text-slate-600 truncate max-w-[280px]" title={evt.mensagem_sefaz || undefined}>
                            {evt.mensagem_sefaz || "-"}
                          </td>
                          <td className="px-4 py-3 text-slate-500">
                            {evt.created_at ? formatDateTime(evt.created_at) : "-"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
        </BlocoConferencia>

        {/* Aba 2: Emitente */}
        <BlocoConferencia id="Emitente" estado={estadoDoBloco("Emitente")} resumo={resumoDoBloco("Emitente")} aberto={blocoAberto("Emitente")} onAlternar={() => alternarBloco("Emitente")}>
        {blocoAberto("Emitente") && (
          <div className="space-y-6">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Building className="h-5 w-5 text-[#0b2f4a]" /> Dados do Emitente
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Empresa Emitente</label>
                <select
                  value={note.id_empresa}
                  onChange={(e) => handleTrocarEmpresa(Number(e.target.value))}
                  disabled={isSaving}
                  className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm bg-white outline-none focus:border-[#0b2f4a] font-medium"
                >
                  <option value={1}>INGRESSO IDEAL (id: 1)</option>
                  <option value={2}>BIRÔ IDEAL (id: 2)</option>
                  <option value={3}>E3 BRINDES (id: 3)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">CNPJ</label>
                <input
                  type="text"
                  disabled
                  value={empresa?.cnpj || "CNPJ Emitente"}
                  className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm bg-slate-50 outline-none text-slate-600 font-medium"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Inscrição Estadual (IE)</label>
                <input
                  type="text"
                  disabled
                  value={empresa?.inscricao_estadual || "IE Emitente"}
                  className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm bg-slate-50 outline-none text-slate-600 font-medium"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">UF Emitente</label>
                <input
                  type="text"
                  disabled
                  value={empresa?.uf || "RS"}
                  className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm bg-slate-50 outline-none text-slate-600 font-medium"
                />
              </div>
            </div>
            <p className="text-xs text-slate-500 italic">
              * Nota: Os dados cadastrais da empresa emitente são de preenchimento global. Use o seletor acima para trocar qual empresa emite a nota fiscal.
            </p>
          </div>
        )}
        </BlocoConferencia>

        {/* Aba 3: Destinatário */}
        <BlocoConferencia id="Destinatário" estado={estadoDoBloco("Destinatário")} resumo={resumoDoBloco("Destinatário")} aberto={blocoAberto("Destinatário")} onAlternar={() => alternarBloco("Destinatário")}>
        {blocoAberto("Destinatário") && (() => {
          return (
            <div className="space-y-6">
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <User className="h-5 w-5 text-[#0b2f4a]" /> Dados do Destinatário
              </h2>

              {/* NOTA DE REMESSA (08/10/2026): o pedido é entregue em endereço diferente
                  do que vai nesta nota. Só aviso — não impede salvar nem emitir. */}
              <FaixaDeRemessa aviso={avisoDeRemessa} />

              {/* REMESSA: quem recebe vem do endereço de entrega, não do cadastro
                  do cliente. Os campos abaixo continuam mostrando o cliente do
                  pedido, que é quem paga — por isso este bloco vem antes e diz,
                  em texto, quem vai sair na nota. */}
              {String(note.tipo_nota ?? "").trim().toUpperCase() === "REMESSA" ? (
                <div className="rounded-2xl border border-violet-200 bg-violet-50/60 p-4 space-y-3">
                  <h3 className="text-sm font-bold text-violet-900">
                    Destinatário desta remessa (vai para a SEFAZ)
                  </h3>
                  {destinatarioRemessa ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                      <div>
                        <label className="block text-xs font-semibold text-violet-700 uppercase mb-1">
                          Corrigir o recebedor deste endereço (muda o cadastro)
                        </label>
                        <input
                          type="text"
                          value={recebedorNome}
                          disabled={isReadOnly || salvandoRecebedor}
                          onChange={(e) => setRecebedorNome(e.target.value)}
                          placeholder="Nome de quem recebe"
                          className="w-full rounded-xl border border-violet-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 outline-none focus:border-violet-400 disabled:bg-slate-50 disabled:text-slate-600"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-violet-700 uppercase mb-1">CPF</label>
                        <input
                          type="text"
                          value={recebedorCpf}
                          disabled={isReadOnly || salvandoRecebedor}
                          onChange={(e) => setRecebedorCpf(e.target.value)}
                          placeholder="Somente números"
                          inputMode="numeric"
                          className="w-full rounded-xl border border-violet-200 bg-white px-3 py-2 text-sm font-mono text-slate-800 outline-none focus:border-violet-400 disabled:bg-slate-50 disabled:text-slate-600"
                        />
                      </div>
                      {!isReadOnly && recebedorMudou && (
                        <div className="md:col-span-2 flex flex-wrap items-center gap-3">
                          <button
                            type="button"
                            onClick={() => void salvarRecebedor()}
                            disabled={salvandoRecebedor}
                            className="rounded-xl bg-violet-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-violet-800 disabled:opacity-50"
                          >
                            {salvandoRecebedor ? "Salvando..." : "Salvar no cadastro do endereço"}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRecebedorNome(destinatarioRemessa.recebedor ?? "");
                              setRecebedorCpf(destinatarioRemessa.cpf_recebedor ?? "");
                            }}
                            disabled={salvandoRecebedor}
                            className="text-sm font-medium text-violet-800 underline underline-offset-2 disabled:opacity-50"
                          >
                            Desfazer
                          </button>
                        </div>
                      )}
                      <div className="md:col-span-2">
                        <span className="block text-xs font-semibold text-violet-700 uppercase">Endereço de entrega</span>
                        <span className="text-slate-800">
                          {[
                            destinatarioRemessa.endereco,
                            destinatarioRemessa.numero,
                            destinatarioRemessa.complemento,
                            destinatarioRemessa.bairro,
                            destinatarioRemessa.cidade && destinatarioRemessa.uf
                              ? `${destinatarioRemessa.cidade}/${destinatarioRemessa.uf}`
                              : destinatarioRemessa.cidade,
                            destinatarioRemessa.cep ? `CEP ${destinatarioRemessa.cep}` : null
                          ]
                            .filter(Boolean)
                            .join(", ") || "—"}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-violet-900">
                      O endereço do destinatário não foi encontrado. Sem ele, a emissão será recusada.
                    </p>
                  )}
                  <p className="text-[11px] text-violet-800">
                    <strong>Nome e CPF são do cadastro deste endereço de entrega.</strong> Salvar aqui corrige o
                    cadastro do cliente: vale para esta nota e para as próximas remessas deste mesmo endereço.
                    O endereço em si só muda no cadastro.
                  </p>
                  <p className="text-[11px] text-violet-800">
                    Os campos abaixo mostram o cliente do pedido, que é quem paga. Na remessa, a nota sai no
                    nome acima.
                  </p>
                </div>
              ) : null}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <CampoDoDestinatarioDaNota
                  id={CAMPO_DEST_NOME}
                  rotulo={
                    ehRemessa
                      ? "Nome só nesta nota (para caber nos 60 caracteres)"
                      : "Nome / Razão Social (só nesta nota)"
                  }
                  valor={destNome}
                  aoMudar={setDestNome}
                  doCadastro={(ehRemessa ? destinatarioRemessa?.recebedor : cliente?.nome) || ""}
                  desabilitado={isReadOnly}
                />
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">CPF / CNPJ</label>
                  <input
                    type="text"
                    disabled
                    value={cliente?.documento || ""}
                    className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm bg-slate-50 outline-none text-slate-600 font-medium"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Inscrição Estadual (IE) Cadastro</label>
                  <input
                    type="text"
                    disabled
                    value={cliente?.ins_estadual || cliente?.inscricao_estadual || "ISENTO"}
                    className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm bg-slate-50 outline-none text-slate-600 font-medium"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">E-mail</label>
                  <input
                    type="text"
                    disabled
                    value={cliente?.email || ""}
                    className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm bg-slate-50 outline-none text-slate-600 font-medium"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Consumidor Final</label>
                  <select
                    id={CAMPO_CONSUMIDOR_FINAL}
                    value={consumidorFinal}
                    onChange={(e) => setConsumidorFinal(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm bg-white outline-none focus:border-[#0b2f4a] font-medium"
                  >
                    <option value={0}>0 - Não</option>
                    <option value={1}>1 - Sim</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Tipo de Contribuinte</label>
                  <select
                    id={CAMPO_TIPO_CONTRIBUINTE}
                    value={tipoContribuinte}
                    onChange={(e) => setTipoContribuinte(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm bg-white outline-none focus:border-[#0b2f4a] font-medium"
                  >
                    {OPCOES_TIPO_CONTRIBUINTE.map((opcao) => (
                      <option key={opcao.valor} value={opcao.valor}>{opcao.rotulo}</option>
                    ))}
                  </select>
                </div>

                {/*
                  O override de IE saiu daqui. Ele não corrigia a IE do
                  destinatário: o payload monta essa IE a partir do cadastro do
                  cliente, e o que era digitado aqui virava texto nas Informações
                  Complementares. Parecia resolver e não resolvia.
                  IE vazia agora é pendência bloqueante na conferência do
                  Faturar, corrigida no cadastro do cliente pelo Comercial.
                */}
                <div className="md:col-span-2">
                  <span className="block text-xs font-semibold text-slate-500">
                    Inscrição Estadual do destinatário
                  </span>
                  <p className="mt-1 text-sm font-mono text-slate-700">
                    {cliente?.ins_estadual || cliente?.inscricao_estadual || "ISENTO"}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    Vem do cadastro do cliente. Para alterar, corrija no cadastro — o Comercial é quem edita.
                  </p>
                </div>
              </div>

              {/* ENDEREÇO SÓ DESTA NOTA — o que sai na NF-e quando preenchido.
                  O bloco de baixo continua mostrando o cadastro, inalterado. */}
              <div className="border-t border-slate-100 pt-6 space-y-4">
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-[#0b2f4a]" /> Endereço só nesta nota
                </h3>
                <p className="text-xs text-slate-500">
                  Preencha só o que precisar encurtar para caber nos 60 caracteres da NF-e.{" "}
                  <strong>Vale apenas para esta nota: o cadastro do cliente não muda.</strong> Campo vazio
                  significa que a nota usa o cadastro, como sempre.
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <CampoDoDestinatarioDaNota
                    id={CAMPO_DEST_LOGRADOURO}
                    rotulo="Logradouro"
                    valor={destLogradouro}
                    aoMudar={setDestLogradouro}
                    doCadastro={(ehRemessa ? destinatarioRemessa?.endereco : principalEndereco?.endereco) || ""}
                    desabilitado={isReadOnly}
                  />
                  <CampoDoDestinatarioDaNota
                    id={CAMPO_DEST_NUMERO}
                    rotulo="Número"
                    valor={destNumero}
                    aoMudar={setDestNumero}
                    doCadastro={(ehRemessa ? destinatarioRemessa?.numero : principalEndereco?.numero) || ""}
                    desabilitado={isReadOnly}
                  />
                  <CampoDoDestinatarioDaNota
                    id={CAMPO_DEST_COMPLEMENTO}
                    rotulo="Complemento"
                    valor={destComplemento}
                    aoMudar={setDestComplemento}
                    doCadastro={(ehRemessa ? destinatarioRemessa?.complemento : principalEndereco?.complemento) || ""}
                    desabilitado={isReadOnly}
                  />
                  <CampoDoDestinatarioDaNota
                    id={CAMPO_DEST_BAIRRO}
                    rotulo="Bairro"
                    valor={destBairro}
                    aoMudar={setDestBairro}
                    doCadastro={(ehRemessa ? destinatarioRemessa?.bairro : principalEndereco?.bairro) || ""}
                    desabilitado={isReadOnly}
                  />
                </div>
                <p className="text-xs text-slate-400 italic">
                  Município, UF e CEP não entram aqui: a UF decide o CFOP da nota e o município tem de casar
                  com o nome oficial. Esses três se corrigem no cadastro.
                </p>
              </div>

              {/* Endereço Principal / Faturamento */}
              <div className="border-t border-slate-100 pt-6 space-y-4">
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-[#0b2f4a]" /> Endereço Principal / Faturamento (Apenas Leitura)
                </h3>
                {principalEndereco ? (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-100 text-sm">
                    <div>
                      <span className="block text-xs font-semibold text-slate-400 uppercase">CEP</span>
                      <span className="font-mono text-slate-700">{principalEndereco.cep || "-"}</span>
                    </div>
                    <div>
                      <span className="block text-xs font-semibold text-slate-400 uppercase">Cidade / UF</span>
                      <span className="text-slate-700">{principalEndereco.cidade || "-"} / {principalEndereco.uf || "-"}</span>
                    </div>
                    <div>
                      <span className="block text-xs font-semibold text-slate-400 uppercase">Bairro</span>
                      <span className="text-slate-700">{principalEndereco.bairro || "-"}</span>
                    </div>
                    <div className="md:col-span-2">
                      <span className="block text-xs font-semibold text-slate-400 uppercase">Logradouro / Endereço</span>
                      <span className="text-slate-700">{principalEndereco.endereco || "-"}</span>
                    </div>
                    <div>
                      <span className="block text-xs font-semibold text-slate-400 uppercase">Número / Complemento</span>
                      <span className="text-slate-700 font-medium">
                        {principalEndereco.numero || "S/N"} {principalEndereco.complemento ? `(${principalEndereco.complemento})` : ""}
                      </span>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 italic bg-slate-50 p-3 rounded-xl border border-dashed">
                    Nenhum endereço principal cadastrado para este cliente.
                  </p>
                )}
                <p className="text-xs text-slate-400 italic">
                  * Nota: O endereço de faturamento acima vem da tabela `enderecos` (tipo Principal) e não pode ser editado nesta tela.
                </p>
              </div>

              {/* Endereço de Entrega */}
              <div className="border-t border-slate-100 pt-6 space-y-4">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-3">
                    <input
                      id="useDeliveryAddress"
                      type="checkbox"
                      checked={useDeliveryAddress}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setUseDeliveryAddress(checked);
                        if (checked) {
                          if (allEnderecos.length > 0) {
                            const entregaAddr = allEnderecos.find(a => (a.tipo_endereco || "").toLowerCase() === "entrega");
                            const defaultAddr = entregaAddr || allEnderecos[0];
                            setSelectedAddressId(defaultAddr.id ? String(defaultAddr.id) : "manual");
                            if (defaultAddr.id) {
                              setCustomAddressActive(false);
                              setDeliveryCep(defaultAddr.cep || "");
                              setDeliveryLogradouro(defaultAddr.endereco || "");
                              setDeliveryNumero(defaultAddr.numero || "");
                              setDeliveryComplemento(defaultAddr.complemento || "");
                              setDeliveryBairro(defaultAddr.bairro || "");
                              setDeliveryCidade(defaultAddr.cidade || "");
                              setDeliveryUf(defaultAddr.uf || "");
                            } else {
                              setCustomAddressActive(true);
                            }
                          } else {
                            setSelectedAddressId("manual");
                            setCustomAddressActive(true);
                          }
                        } else {
                          setSelectedAddressId(null);
                          setCustomAddressActive(false);
                          setDeliveryCep("");
                          setDeliveryLogradouro("");
                          setDeliveryNumero("");
                          setDeliveryComplemento("");
                          setDeliveryBairro("");
                          setDeliveryCidade("");
                          setDeliveryUf("");
                        }
                      }}
                      className="h-4.5 w-4.5 rounded border-slate-350 text-[#0b2f4a] focus:ring-[#0b2f4a]"
                    />
                    <label htmlFor="useDeliveryAddress" className="text-sm font-bold text-slate-800 cursor-pointer">
                      Usar endereço de entrega diferente
                    </label>
                  </div>
                  <p className="text-xs text-slate-500 font-medium ml-7">
                    Use apenas quando a entrega ocorrer em endereço diferente do cadastro principal.
                  </p>
                </div>

                {useDeliveryAddress && (
                  <div className="p-5 border border-slate-200 bg-slate-50/50 rounded-2xl space-y-4 animate-in fade-in slide-in-from-top-2 duration-250 ml-7">
                    <p className="text-xs text-slate-550 font-semibold">
                      Selecione um endereço cadastrado do cliente ou informe um novo:
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                      {allEnderecos.map((addr) => {
                        const addrIdStr = addr.id ? String(addr.id) : "";
                        const isSelected = selectedAddressId === addrIdStr;
                        return (
                          <div
                            key={addrIdStr || Math.random()}
                            onClick={() => {
                              setSelectedAddressId(addrIdStr || null);
                              setCustomAddressActive(false);
                              setDeliveryCep(addr.cep || "");
                              setDeliveryLogradouro(addr.endereco || "");
                              setDeliveryNumero(addr.numero || "");
                              setDeliveryComplemento(addr.complemento || "");
                              setDeliveryBairro(addr.bairro || "");
                              setDeliveryCidade(addr.cidade || "");
                              setDeliveryUf(addr.uf || "");
                            }}
                            className={`cursor-pointer border p-4 rounded-xl transition flex flex-col justify-between hover:border-[#0b2f4a] hover:bg-white ${
                              isSelected
                                ? "border-[#0b2f4a] bg-white ring-2 ring-[#0b2f4a]/10"
                                : "border-slate-200 bg-white"
                            }`}
                          >
                            <div className="space-y-1">
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold text-[#0b2f4a] uppercase px-1.5 py-0.5 bg-slate-100 rounded">
                                  {addr.tipo_endereco || "Endereço"}
                                </span>
                                {isSelected && (
                                  <Check className="h-4 w-4 text-[#0b2f4a]" />
                                )}
                              </div>
                              <p className="text-xs font-semibold text-slate-700 mt-2">
                                {addr.endereco}, {addr.numero}
                              </p>
                              {addr.complemento && (
                                <p className="text-[11px] text-slate-500">
                                  {addr.complemento}
                                </p>
                              )}
                              <p className="text-[11px] text-slate-550">
                                {addr.bairro} - {addr.cidade}/{addr.uf}
                              </p>
                              <p className="text-[10px] font-mono text-slate-400 mt-1">
                                CEP: {addr.cep}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                      
                      {/* Opção Informar Novo Endereço */}
                      <div
                        onClick={() => {
                          setSelectedAddressId("manual");
                          setCustomAddressActive(true);
                          if (selectedAddressId !== "manual") {
                            setDeliveryCep("");
                            setDeliveryLogradouro("");
                            setDeliveryNumero("");
                            setDeliveryComplemento("");
                            setDeliveryBairro("");
                            setDeliveryCidade("");
                            setDeliveryUf("");
                          }
                        }}
                        className={`cursor-pointer border border-dashed p-4 rounded-xl transition flex flex-col justify-center items-center text-center hover:border-[#0b2f4a] hover:bg-white min-h-[120px] ${
                          selectedAddressId === "manual"
                            ? "border-[#0b2f4a] bg-white ring-2 ring-[#0b2f4a]/10 text-[#0b2f4a]"
                            : "border-slate-300 bg-white text-slate-500"
                        }`}
                      >
                        <MapPin className="h-5 w-5 mb-1 text-current" />
                        <span className="text-xs font-bold">Informar novo endereço</span>
                      </div>
                    </div>

                    {customAddressActive && (
                      <div className="border-t border-slate-200/60 pt-4 space-y-4 animate-in fade-in duration-200">
                        <p className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                          <Info className="h-3.5 w-3.5 text-slate-500" />
                          Novo Endereço de Entrega (Preenchimento Manual)
                        </p>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <div>
                            <label className="block text-xs font-semibold text-slate-500 mb-1">CEP</label>
                            <input
                              type="text"
                              value={deliveryCep}
                              onChange={(e) => setDeliveryCep(e.target.value)}
                              placeholder="00000-000"
                              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white outline-none focus:border-[#0b2f4a]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-slate-500 mb-1">Cidade</label>
                            <input
                              type="text"
                              value={deliveryCidade}
                              onChange={(e) => setDeliveryCidade(e.target.value)}
                              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white outline-none focus:border-[#0b2f4a]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-slate-500 mb-1">UF</label>
                            <input
                              type="text"
                              maxLength={2}
                              value={deliveryUf}
                              onChange={(e) => setDeliveryUf(e.target.value.toUpperCase())}
                              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white outline-none focus:border-[#0b2f4a]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-slate-500 mb-1">Bairro</label>
                            <input
                              type="text"
                              value={deliveryBairro}
                              onChange={(e) => setDeliveryBairro(e.target.value)}
                              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white outline-none focus:border-[#0b2f4a]"
                            />
                          </div>
                          <div className="md:col-span-2">
                            <label className="block text-xs font-semibold text-slate-500 mb-1">Logradouro</label>
                            <input
                              type="text"
                              value={deliveryLogradouro}
                              onChange={(e) => setDeliveryLogradouro(e.target.value)}
                              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white outline-none focus:border-[#0b2f4a]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-slate-500 mb-1">Número</label>
                            <input
                              type="text"
                              value={deliveryNumero}
                              onChange={(e) => setDeliveryNumero(e.target.value)}
                              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white outline-none focus:border-[#0b2f4a]"
                            />
                          </div>
                          <div className="md:col-span-2">
                            <label className="block text-xs font-semibold text-slate-500 mb-1">Complemento</label>
                            <input
                              type="text"
                              value={deliveryComplemento}
                              onChange={(e) => setDeliveryComplemento(e.target.value)}
                              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white outline-none focus:border-[#0b2f4a]"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })()}
        </BlocoConferencia>

        {/* Aba 4: Itens */}
        <BlocoConferencia id="Itens" estado={estadoDoBloco("Itens")} resumo={resumoDoBloco("Itens")} aberto={blocoAberto("Itens")} onAlternar={() => alternarBloco("Itens")}>
        {blocoAberto("Itens") && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Layers className="h-5 w-5 text-[#0b2f4a]" /> Itens Fiscais da Nota
              </h2>
              {!isReadOnly && (
                <button
                  type="button"
                  onClick={() => setIsAddNewItemOpen(!isAddNewItemOpen)}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0b2f4a] hover:bg-[#061d2e] px-4 py-2.5 text-xs font-semibold text-white transition shadow-sm"
                >
                  {isAddNewItemOpen ? "Fechar Formulário" : "Adicionar Item Fiscal"}
                </button>
              )}
            </div>

            <div className="overflow-x-auto rounded-2xl border border-[#d7e5e8] bg-white">
              <table className="w-full text-left text-sm text-slate-700 min-w-[1100px] table-fixed">
                <thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider border-b border-[#d7e5e8]">
                  <tr>
                    <th className="px-3 py-3 w-12 whitespace-nowrap align-middle text-center">#</th>
                    <th className="px-3 py-3 w-72 whitespace-nowrap align-middle">Descrição</th>
                    <th className="px-3 py-3 w-16 whitespace-nowrap align-middle text-center">UN</th>
                    <th className="px-3 py-3 w-28 whitespace-nowrap align-middle text-right">Qtd</th>
                    <th className="px-3 py-3 w-32 whitespace-nowrap align-middle text-right">V. Unitário</th>
                    <th className="px-3 py-3 w-32 whitespace-nowrap align-middle text-right">V. Total</th>
                    <th className="px-3 py-3 w-28 whitespace-nowrap align-middle text-center">NCM</th>
                    <th className="px-3 py-3 w-24 whitespace-nowrap align-middle text-center">CFOP</th>
                    <th className="px-3 py-3 w-32 whitespace-nowrap align-middle text-right">Peso total (g)</th>
                    <th className="px-3 py-3 w-52 whitespace-nowrap align-middle text-center">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((item) => {
                    const edited = editedItems.find(it => it.id === item.id);
                    const qty = edited?.quantidade !== undefined ? Number(edited.quantidade) : item.quantidade;
                    const price = edited?.valor_unitario !== undefined ? Number(edited.valor_unitario) : item.valor_unitario;
                    const valTotal = edited?.valor_bruto !== undefined ? Number(edited.valor_bruto) : (qty * price);
                    const pesoTotal = edited?.peso_total_gramas !== undefined ? Number(edited.peso_total_gramas) : (qty * (item.peso_unitario_gramas || 0));
                    const isDirty = hasUnsavedChanges(item);

                    const tribAberta = itemTribAberto === item.id;
                    const tribDiverge = itemTemDivergencia(item);

                    return (
                      <Fragment key={item.id}>
                      <tr className={isDirty ? "bg-amber-55/40 hover:bg-amber-55/60 transition duration-150" : "hover:bg-[var(--row-hover)] transition duration-150"}>
                        <td className="px-3 py-2.5 font-mono text-xs text-slate-500 align-middle text-center">{item.numero_item}</td>
                        <td className="px-3 py-2.5 align-middle">
                          <input
                            type="text"
                            value={edited?.descricao || ""}
                            disabled={isReadOnly}
                            onChange={(e) => {
                              setEditedItems(prev =>
                                prev.map(it => (it.id === item.id ? { ...it, descricao: e.target.value } : it))
                              );
                            }}
                            className="w-full border border-slate-100 hover:border-slate-300 focus:border-[#0b2f4a] bg-slate-50/20 focus:bg-white rounded px-2 py-1.5 text-xs outline-none transition font-medium"
                          />
                        </td>
                        <td className="px-3 py-2.5 align-middle">
                          <input
                            type="text"
                            value={edited?.unidade_comercial || ""}
                            disabled={isReadOnly}
                            onChange={(e) => {
                              setEditedItems(prev =>
                                prev.map(it => (it.id === item.id ? { ...it, unidade_comercial: e.target.value } : it))
                              );
                            }}
                            className="w-full border border-slate-100 hover:border-slate-300 focus:border-[#0b2f4a] bg-slate-50/20 focus:bg-white rounded px-2 py-1.5 text-xs outline-none transition font-medium text-center"
                          />
                        </td>
                        <td className="px-3 py-2.5 align-middle">
                          <input
                            type="number"
                            id={campoDoItem(item.id, "quantidade")}
                            value={edited?.quantidade !== undefined ? edited.quantidade : ""}
                            disabled={isReadOnly}
                            onChange={(e) => {
                              const value = Number(e.target.value);
                              setEditedItems(prev =>
                                prev.map(it => {
                                  if (it.id === item.id) {
                                    const pr = it.valor_unitario || 0;
                                    const pu = item.peso_unitario_gramas || 0;
                                    return {
                                      ...it,
                                      quantidade: value,
                                      valor_bruto: Number((value * pr).toFixed(2)),
                                      peso_total_gramas: Number((value * pu).toFixed(2))
                                    };
                                  }
                                  return it;
                                })
                              );
                            }}
                            className="w-full border border-slate-100 hover:border-slate-300 focus:border-[#0b2f4a] bg-slate-50/20 focus:bg-white rounded px-2 py-1.5 text-xs outline-none transition text-right font-mono font-medium"
                          />
                        </td>
                        <td className="px-3 py-2.5 align-middle">
                          <input
                            type="number"
                            step="0.0001"
                            id={campoDoItem(item.id, "valor-unitario")}
                            value={edited?.valor_unitario !== undefined ? edited.valor_unitario : ""}
                            disabled={isReadOnly}
                            onChange={(e) => {
                              const value = Number(e.target.value);
                              setEditedItems(prev =>
                                prev.map(it => {
                                  if (it.id === item.id) {
                                    const q = it.quantidade || 0;
                                    return {
                                      ...it,
                                      valor_unitario: value,
                                      valor_bruto: Number((q * value).toFixed(2))
                                    };
                                  }
                                  return it;
                                })
                              );
                            }}
                            className="w-full border border-slate-100 hover:border-slate-300 focus:border-[#0b2f4a] bg-slate-50/20 focus:bg-white rounded px-2 py-1.5 text-xs outline-none transition text-right font-mono font-medium"
                          />
                        </td>
                        <td className="px-3 py-2.5 align-middle">
                          <input
                            type="number"
                            step="0.01"
                            id={campoDoItem(item.id, "valor-bruto")}
                            value={edited?.valor_bruto !== undefined ? edited.valor_bruto : valTotal}
                            disabled={isReadOnly}
                            onChange={(e) => {
                              const value = Number(e.target.value);
                              setEditedItems(prev =>
                                prev.map(it => {
                                  if (it.id === item.id) {
                                    const q = it.quantidade || 0;
                                    return {
                                      ...it,
                                      valor_bruto: value,
                                      valor_unitario: q > 0 ? Number((value / q).toFixed(10)) : 0
                                    };
                                  }
                                  return it;
                                })
                              );
                            }}
                            className="w-full border border-slate-100 hover:border-slate-300 focus:border-[#0b2f4a] bg-slate-50/20 focus:bg-white rounded px-2 py-1.5 text-xs outline-none transition text-right font-mono font-semibold"
                          />
                        </td>
                        <td className="px-3 py-2.5 align-middle">
                          <input
                            type="text"
                            maxLength={8}
                            id={campoDoItem(item.id, "ncm")}
                            value={edited?.ncm || ""}
                            disabled={isReadOnly}
                            onChange={(e) => {
                              const value = e.target.value.replace(/\D/g, "");
                              setEditedItems(prev =>
                                prev.map(it => (it.id === item.id ? { ...it, ncm: value } : it))
                              );
                            }}
                            className="w-full border border-slate-100 hover:border-slate-300 focus:border-[#0b2f4a] bg-slate-50/20 focus:bg-white rounded px-2 py-1.5 text-xs font-mono text-center outline-none transition font-medium"
                          />
                        </td>
                        {/* CFOP NAO E DIGITAVEL. E da nota, deriva da natureza
                            da operacao e e o mesmo em todos os itens. O `id`
                            fica: `pendencias.ts` aponta para ele em
                            ITEM_SEM_CFOP e o foco precisa achar o alvo. */}
                        <td className="px-3 py-2.5 align-middle">
                          <div
                            id={campoDoItem(item.id, "cfop")}
                            title="Definido pela natureza da operação, no Resumo. Igual em todos os itens da nota."
                            className="w-full rounded px-2 py-1.5 text-xs font-mono text-center font-medium text-slate-600 bg-slate-100/60 border border-transparent"
                          >
                            {edited?.cfop || "—"}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 align-middle">
                          <input
                            type="number"
                            value={edited?.peso_total_gramas !== undefined ? edited.peso_total_gramas : pesoTotal}
                            disabled={isReadOnly}
                            onChange={(e) => {
                              const value = Number(e.target.value);
                              setEditedItems(prev =>
                                prev.map(it => {
                                  if (it.id === item.id) {
                                    const q = it.quantidade || 0;
                                    return {
                                      ...it,
                                      peso_total_gramas: value,
                                      peso_unitario_gramas: q > 0 ? Number((value / q).toFixed(2)) : 0
                                    };
                                  }
                                  return it;
                                })
                              );
                            }}
                            className="w-full border border-slate-100 hover:border-slate-300 focus:border-[#0b2f4a] bg-slate-50/20 focus:bg-white rounded px-2 py-1.5 text-xs outline-none transition text-right font-mono font-medium"
                          />
                        </td>
                        <td className="px-3 py-2.5 text-center align-middle whitespace-nowrap">
                          <div className="flex items-center justify-center gap-1.5">
                            {/* Tributacao fica FORA da tabela: ela ja rola na
                                horizontal, e o caso comum -- venda no padrao --
                                nao precisa ver nada. Painel fechado, e o ponto
                                ambar so aparece quando algo saiu do padrao. */}
                            <button
                              type="button"
                              onClick={() => setItemTribAberto(tribAberta ? null : item.id)}
                              title="Situação tributária do item"
                              className={`relative inline-flex items-center rounded-lg border text-[11px] font-bold px-2.5 py-1.5 transition ${
                                tribAberta
                                  ? "border-[#0b2f4a] bg-[#0b2f4a] text-white"
                                  : "border-slate-200 hover:bg-slate-50 text-slate-600"
                              }`}
                            >
                              CST
                              {tribDiverge && (
                                <span
                                  aria-label="tributação alterada"
                                  className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-amber-500 ring-2 ring-white"
                                />
                              )}
                            </button>
                            {!isReadOnly && (
                              <>
                              <button
                                type="button"
                                onClick={() => handleSaveItem(item.id)}
                                disabled={isSaving || !isDirty}
                                className={`inline-flex items-center gap-1 rounded-lg text-[11px] font-bold px-2.5 py-1.5 transition shadow-sm ${
                                  isDirty
                                    ? "bg-amber-500 hover:bg-amber-600 text-white"
                                    : "bg-slate-100 text-slate-400 cursor-not-allowed"
                                }`}
                              >
                                {isDirty ? "Salvar *" : "Salvo"}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteItem(item.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-red-200 hover:bg-red-50 text-red-600 text-[11px] font-bold px-2.5 py-1.5 transition"
                              >
                                Excluir
                              </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>

                      {tribAberta && (
                        <tr className="bg-slate-50/70">
                          <td colSpan={10} className="px-4 py-4 border-b border-slate-100">
                            <div className="flex flex-wrap items-start gap-6">
                              <div className="min-w-[10rem]">
                                <p className="text-xs font-bold text-slate-700">Situação tributária</p>
                                <p className="text-[10px] text-slate-400 leading-relaxed mt-0.5">
                                  Item {item.numero_item}. Vem da natureza da operação; pode ser
                                  ajustada aqui.
                                </p>
                              </div>

                              {CAMPOS_TRIBUTACAO.map(({ campo, id, rotulo }) => {
                                const editado = editedItems.find((it) => it.id === item.id);
                                const valor = String(editado?.[campo] ?? item[campo] ?? "");
                                const alterado = divergeDoPadrao(campo, valor);
                                const padrao = tributacaoDerivada?.[campo] ?? null;

                                return (
                                  <div key={id} className="space-y-1">
                                    <label
                                      htmlFor={campoDoItem(item.id, id)}
                                      className="block text-[10px] font-semibold text-slate-500 uppercase tracking-wider"
                                    >
                                      {rotulo}
                                      {alterado && (
                                        <span className="ml-1.5 normal-case tracking-normal text-amber-700 font-bold">
                                          alterado
                                        </span>
                                      )}
                                    </label>
                                    {isReadOnly ? (
                                      <p className="w-24 px-2 py-1.5 text-xs font-mono text-slate-700">
                                        {valor || "—"}
                                      </p>
                                    ) : (
                                      <input
                                        type="text"
                                        maxLength={4}
                                        id={campoDoItem(item.id, id)}
                                        value={valor}
                                        onChange={(e) => {
                                          const novo = e.target.value.replace(/\D/g, "");
                                          setEditedItems((prev) =>
                                            prev.map((it) =>
                                              it.id === item.id ? { ...it, [campo]: novo } : it
                                            )
                                          );
                                        }}
                                        className={`w-24 rounded-lg px-2 py-1.5 text-xs font-mono text-center outline-none transition border ${
                                          alterado
                                            ? "border-amber-400 bg-amber-50 focus:border-amber-500"
                                            : "border-slate-200 bg-white focus:border-[#0b2f4a]"
                                        }`}
                                      />
                                    )}
                                    <p className="text-[10px] text-slate-400 h-3">
                                      {padrao !== null ? "padrão " + padrao : ""}
                                    </p>
                                  </div>
                                );
                              })}

                              {naturezaSemTributacaoPadrao && (
                                <p className="text-[10px] text-amber-700 bg-amber-50 border border-amber-100 rounded-lg px-2 py-1.5 leading-relaxed max-w-xs">
                                  Devolução espelha a nota de origem: o catálogo não define a
                                  tributação, e a emissão fica bloqueada até você informar.
                                </p>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Form de Novo Item (Recolhido por padrão) */}
            {isAddNewItemOpen && (
              <div className="border-t border-slate-100 pt-6 space-y-4 animate-in fade-in slide-in-from-top-2 duration-205">
                <h3 className="text-sm font-bold text-slate-800">Adicionar Novo Item Fiscal</h3>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 bg-slate-50/50 p-5 rounded-2xl border border-[#d7e5e8]">
                  
                  {/* Produto cadastrado dropdown */}
                  <div className="md:col-span-2 space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-500">Selecionar Produto Cadastrado (Preenche Campos)</label>
                    <input
                      type="text"
                      placeholder="🔍 Pesquisar por código, SKU, nome..."
                      value={productSearchText}
                      onChange={(e) => setProductSearchText(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white outline-none focus:border-[#0b2f4a] mb-2"
                    />
                    <select
                      value={selectedProductId || ""}
                      onChange={(e) => {
                        const id = e.target.value ? Number(e.target.value) : null;
                        setSelectedProductId(id);
                        if (id) {
                          const prod = dbProducts.find(p => p.id_produto === id);
                          if (prod) {
                            setNewItemDesc(prod.nomeReal || "");
                            setNewItemNcm(prod.ncm || "49119900");
                            setNewItemUn(prod.unidade_comercial || prod.und_medida || "UN");
                            setNewItemPrice(prod.valorUnt || 0);
                            setNewItemPeso(prod.peso || 0);
                            setNewItemCodigo(String(prod.id_produto));
                          }
                        } else {
                          // Reset
                          setNewItemDesc("");
                          setNewItemNcm("49119900");
                          setNewItemUn("UN");
                          setNewItemPrice(0);
                          setNewItemPeso(0);
                          setNewItemCodigo("MANUAL");
                        }
                      }}
                      className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm bg-white outline-none focus:border-[#0b2f4a] font-medium"
                    >
                      <option value="">-- Preenchimento Manual / Sem Vínculo --</option>
                      {filteredProducts.map(p => (
                        <option key={p.id_produto} value={p.id_produto}>
                          [{p.id_produto}] {p.nomeReal} {p.valorUnt ? `(R$ ${p.valorUnt})` : ""}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Código do produto */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-500">Código do Produto (SKU)</label>
                    <input
                      type="text"
                      value={newItemCodigo}
                      onChange={(e) => setNewItemCodigo(e.target.value)}
                      placeholder="Ex: 1045, MANUAL, SKU-90"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white outline-none focus:border-[#0b2f4a] font-mono"
                    />
                  </div>

                  {/* Unidade comercial */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-500">Unidade Comercial</label>
                    <input
                      type="text"
                      value={newItemUn}
                      onChange={(e) => setNewItemUn(e.target.value)}
                      placeholder="Ex: UN, KG, PCT"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white outline-none focus:border-[#0b2f4a]"
                    />
                  </div>

                  {/* Descrição manual */}
                  <div className="md:col-span-2 space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-500">Descrição do Item</label>
                    <input
                      type="text"
                      value={newItemDesc}
                      onChange={(e) => setNewItemDesc(e.target.value)}
                      placeholder="Descrição do item na nota fiscal"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white outline-none focus:border-[#0b2f4a]"
                    />
                  </div>

                  {/* Quantidade */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-500">Quantidade</label>
                    <input
                      type="number"
                      value={newItemQty}
                      onChange={(e) => setNewItemQty(Number(e.target.value))}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white outline-none focus:border-[#0b2f4a]"
                    />
                  </div>

                  {/* Valor unitário */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-500">Valor Unitário (R$)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={newItemPrice}
                      onChange={(e) => setNewItemPrice(Number(e.target.value))}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white outline-none focus:border-[#0b2f4a] font-mono"
                    />
                  </div>

                  {/* NCM */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-500">NCM (8 dígitos)</label>
                    <input
                      type="text"
                      maxLength={8}
                      value={newItemNcm}
                      onChange={(e) => setNewItemNcm(e.target.value.replace(/\D/g, ""))}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white outline-none focus:border-[#0b2f4a] font-mono"
                    />
                  </div>

                  {/* CFOP — nao se digita mais. Nascia com "5101" fixo, e o
                      campo preenchido vencia o calculo por UF: item manual em
                      nota interestadual entrava 5101 ao lado de itens 6101. */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-500">CFOP</label>
                    <div className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-slate-50 font-mono text-slate-600">
                      {cfopDerivado || items[0]?.cfop || "—"}
                    </div>
                    <p className="text-[10px] text-slate-400">Vem da natureza da operação.</p>
                  </div>

                  {/* Peso Unitário */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-500">Peso Unitário (Gramas)</label>
                    <input
                      type="number"
                      value={newItemPeso}
                      onChange={(e) => setNewItemPeso(Number(e.target.value))}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white outline-none focus:border-[#0b2f4a] font-mono"
                    />
                  </div>

                  {/* Observação */}
                  <div className="md:col-span-2 space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-500">Observação do Item</label>
                    <input
                      type="text"
                      value={newItemObs}
                      onChange={(e) => setNewItemObs(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white outline-none focus:border-[#0b2f4a]"
                    />
                  </div>

                  {/* Ação */}
                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={handleAddItem}
                      disabled={isAddingItem}
                      className="w-full rounded-xl bg-[#0b2f4a] hover:bg-[#061d2e] py-2.5 text-sm font-semibold text-white transition disabled:opacity-50 h-[46px]"
                    >
                      {isAddingItem ? "Adicionando..." : "Adicionar Item"}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
        </BlocoConferencia>

        {/* Aba 5: Transporte/Frete */}
        <BlocoConferencia id="Transporte/Frete" estado={estadoDoBloco("Transporte/Frete")} resumo={resumoDoBloco("Transporte/Frete")} aberto={blocoAberto("Transporte/Frete")} onAlternar={() => alternarBloco("Transporte/Frete")}>
        {blocoAberto("Transporte/Frete") && (
          <div className="space-y-6">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Truck className="h-5 w-5 text-[#0b2f4a]" /> Parâmetros de Transporte
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Modalidade do Frete</label>
                <select
                  id={CAMPO_MODALIDADE_FRETE}
                  value={modalidadeFrete}
                  disabled={isReadOnly}
                  onChange={(e) => setModalidadeFrete(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm bg-white outline-none focus:border-[#0b2f4a] font-medium"
                >
                  {/*
                    Descrição OFICIAL de cada código — campo X02 (`modFrete`) do
                    layout da NF-e 4.00. Até 18/09/2026 os rótulos de 2, 3 e 4
                    estavam trocados entre si: a tela chamava o 2 de "próprio por
                    conta do remetente" (que é o 3) e o 4 de "por conta de
                    terceiros" (que é o 2). O código gravado sempre foi o do
                    `value`, então nota nenhuma saiu errada por causa disso — mas
                    quem escolhia pela descrição gravava outro código.

                    O 9 ganhou o nome oficial porque ele decide mais do que
                    parece: em "sem ocorrência de transporte" a Sefaz PROÍBE o
                    grupo do transportador (rejeição 845), e o payload passou a
                    omiti-lo nessa modalidade.
                  */}
                  <option value={0}>0 - Contratação do frete por conta do Remetente (CIF)</option>
                  <option value={1}>1 - Contratação do frete por conta do Destinatário (FOB)</option>
                  <option value={2}>2 - Contratação do frete por conta de Terceiros</option>
                  <option value={3}>3 - Transporte próprio por conta do Remetente</option>
                  <option value={4}>4 - Transporte próprio por conta do Destinatário</option>
                  <option value={9}>9 - Sem ocorrência de transporte (sem frete)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Selecionar Transportadora Cadastrada</label>
                <select
                  value={idTransportadoraCliente || ""}
                  disabled={isReadOnly}
                  onChange={(e) => {
                    const val = e.target.value ? Number(e.target.value) : null;
                    setIdTransportadoraCliente(val);
                    if (val) {
                      const selected = transportadoras.find(t => t.id_cliente === val);
                      if (selected) {
                        setTransportadora(selected.nome || selected.fantasia || "");
                      }
                    } else {
                      setTransportadora("");
                    }
                  }}
                  className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm bg-white outline-none focus:border-[#0b2f4a] font-medium"
                >
                  <option value="">-- Preenchimento Manual / Sem Transportadora --</option>
                  {transportadorasEmOrdem.map((t) => (
                    <option key={t.id_cliente} value={t.id_cliente}>
                      {t.nome || t.fantasia} {t.documento ? `(${t.documento})` : ""} {t.cidade_uf ? `- ${t.cidade_uf}` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Nome da Transportadora (Manual/Confirmado)</label>
                <input
                  id={CAMPO_TRANSPORTADORA_NOME}
                  type="text"
                  value={transportadora}
                  disabled={isReadOnly}
                  onChange={(e) => setTransportadora(e.target.value)}
                  placeholder="Nome da Transportadora"
                  className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm bg-white outline-none focus:border-[#0b2f4a]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Valor do Frete (R$)</label>
                <input
                  type="number"
                  step="0.01"
                  value={valorFrete}
                  disabled={isReadOnly}
                  onChange={(e) => setValorFrete(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm bg-white outline-none focus:border-[#0b2f4a] font-mono"
                />
              </div>

              <div className="md:col-span-3 border-t border-slate-100 pt-6">
                <h3 className="text-sm font-bold text-slate-800 mb-4">Dados de Volumes e Carga</h3>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1">Qtd de Volumes</label>
                    <input
                      type="number"
                      value={quantidadeVolumes}
                      disabled={isReadOnly}
                      onChange={(e) => setQuantidadeVolumes(Number(e.target.value))}
                      className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm bg-white outline-none focus:border-[#0b2f4a]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1">Espécie</label>
                    <input
                      type="text"
                      value={especieVolumes}
                      disabled={isReadOnly}
                      onChange={(e) => setEspecieVolumes(e.target.value)}
                      placeholder="Ex: CAIXA / PACOTE"
                      className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm bg-white outline-none focus:border-[#0b2f4a]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1">Peso Líquido (kg)</label>
                    <input
                      type="number"
                      step="0.001"
                      value={pesoLiquido}
                      disabled={isReadOnly}
                      onChange={(e) => setPesoLiquido(Number(e.target.value))}
                      className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm bg-white outline-none focus:border-[#0b2f4a] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1">Peso Bruto (kg)</label>
                    <input
                      type="number"
                      step="0.001"
                      value={pesoBruto}
                      disabled={isReadOnly}
                      onChange={(e) => setPesoBruto(Number(e.target.value))}
                      className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm bg-white outline-none focus:border-[#0b2f4a] font-mono"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
        </BlocoConferencia>

        {/* Aba 6: Pagamentos */}
        <BlocoConferencia id="Pagamentos" estado={estadoDoBloco("Pagamentos")} resumo={resumoDoBloco("Pagamentos")} aberto={blocoAberto("Pagamentos")} onAlternar={() => alternarBloco("Pagamentos")}>
        {blocoAberto("Pagamentos") && (
          <div className="space-y-6">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-[#0b2f4a]" /> Pagamentos Fiscais (Fatura)
            </h2>

            {/* Banner de pagamentos invalidados */}
            {paymentsInvalidated && !remessaAntesDaVenda && (
              <div className="flex flex-col gap-2 p-4 bg-rose-50 border border-rose-200 text-rose-900 rounded-2xl text-sm font-semibold shadow-sm animate-in fade-in slide-in-from-top-2 duration-200">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0" />
                  <span>Os pagamentos precisam ser regenerados!</span>
                </div>
                <p className="text-xs text-slate-600 font-medium">
                  Houve alterações financeiras nos itens ou na nota que invalidaram as parcelas atuais.
                  Por favor, utilize o gerador abaixo para recriar as parcelas e conciliar o financeiro fiscal.
                </p>
              </div>
            )}

            {/* Banner de divergência financeira */}
            {isPaymentMismatch && pagamentos.length > 0 && (
              <div className="flex flex-col gap-2 p-4 bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl text-sm font-semibold shadow-sm">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0" />
                  <span>Atenção: Os vencimentos estão divergentes do valor total da NF-e!</span>
                </div>
                <p className="text-xs text-slate-600 font-medium">
                  O valor total da nota fiscal é <strong>{formatCurrency(computedValorTotalNf)}</strong>, mas a soma das parcelas atuais é <strong>{formatCurrency(sumOfPayments)}</strong> (diferença de {formatCurrency(Math.abs(computedValorTotalNf - sumOfPayments))}).
                  {remessaAntesDaVenda ? (
                    <span> Salve o rascunho: a linha 99 - Outros acompanha o total da nota.</span>
                  ) : pgtoFormaPagamento === "15" ? (
                    <span> Recomendamos regerar as parcelas abaixo para conciliar o financeiro fiscal.</span>
                  ) : (
                    <span> Por favor, salve o rascunho ou ajuste os valores das parcelas para conciliar o financeiro fiscal.</span>
                  )}
                </p>
              </div>
            )}

            {remessaAntesDaVenda && !isReadOnly ? (
              <div data-remessa-antes-da-venda className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-6">
                <p className="flex justify-between text-sm font-bold text-slate-800">
                  <span>99 - Outros</span>
                  <span>{formatCurrency(computedValorTotalNf)}</span>
                </p>
                <p className="text-xs leading-relaxed text-slate-600">
                  A remessa antes da venda sai com uma linha só, que acompanha o total da nota. Não cobra nada e não tem parcelas: o pagamento vai na nota de venda, que ainda precisa ser emitida.
                </p>
                {!linhaUnicaDaRemessa(pagamentos) && (
                  <p className="text-xs font-semibold text-amber-800">
                    O que está gravado neste rascunho é diferente. Salve o rascunho para corrigir.
                  </p>
                )}
              </div>
            ) : pagamentos.length === 0 ? (
              <div className="space-y-4">
                {renderSugestaoTitulos()}
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 space-y-4">
                <div className="text-sm font-medium text-slate-600">
                  A nota ainda não tem parcelas. Diga como o cliente paga: com entrada (à vista) e restante em boleto, ou numa forma só.
                </div>
                {isReadOnly ? (
                  <p className="text-xs text-slate-500">Nota somente leitura: sem parcelas para mostrar.</p>
                ) : (
                  <div className="space-y-4 animate-in fade-in slide-in-from-top-1 duration-200">
                    <h3 className="text-sm font-bold text-slate-800">Gerar parcelas</h3>
                    {renderBlocoGeracao()}
                  </div>
                )}
              </div>
              </div>
            ) : (
              <>
                {renderSugestaoTitulos()}

                <div data-parcelas-da-nota className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-800">Parcelas que vão na nota (saem na DANFE)</h3>
                    <p className="text-[11px] text-slate-500">{LINHA_DATAS_NA_NOTA}</p>
                  </div>
                  {!isReadOnly && !(geradorAberto || paymentsInvalidated) && (
                    <button
                      type="button"
                      data-refazer-parcelas
                      onClick={() => setGeradorAberto(true)}
                      className="self-start rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 md:self-auto"
                    >
                      Refazer parcelas
                    </button>
                  )}
                </div>

                <div className="overflow-x-auto rounded-2xl border border-[#d7e5e8] bg-white">
                  <table className="w-full text-left text-sm text-slate-700">
                    <thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider border-b border-[#d7e5e8]">
                      <tr>
                        <th className="px-4 py-3">Parcela</th>
                        <th className="px-4 py-3">Forma de Pagamento</th>
                        <th className="px-4 py-3 w-44">Vencimento</th>
                        <th className="px-4 py-3 w-40 text-right">Valor Parcela (R$)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {pagamentos.map((pag) => {
                        const edited = editedPagamentos.find(pg => pg.id === pag.id);
                        // 24/11/2026: cada parcela tem a sua forma (entrada em PIX,
                        // restante em boleto). Com uma parcela só, trocar a forma
                        // continua refazendo como pagamento à vista (abaixo).
                        const canEditForma = pagamentos.length > 1 || pag.numero_parcela === 1;
                        return (
                          <tr key={pag.id} className="hover:bg-[var(--row-hover)]">
                            <td className="px-4 py-3.5 font-mono text-xs">Parcela {pag.numero_parcela} / {pag.total_parcelas}</td>
                            <td className="px-4 py-3.5">
                              <select
                                value={edited?.forma_pagamento || "15"}
                                disabled={!canEditForma || isReadOnly}
                                onChange={async (e) => {
                                  const value = e.target.value;
                                  // Com várias parcelas, trocar a forma só muda esta linha.
                                  const variasParcelas = pagamentos.length > 1;

                                  if (!variasParcelas && value !== "15" && pagamentos.length > 0) {
                                    const temVariosVencimentos = pagamentos.length > 1 || pagamentos[0]?.forma_pagamento !== value;
                                    if (temVariosVencimentos) {
                                      setConfirmModal({
                                        isOpen: true,
                                        title: "Alterar Forma de Pagamento",
                                        message: "As parcelas antigas geradas para esta Nota Fiscal serão substituídas por um pagamento único à vista. Deseja continuar?",
                                        onConfirm: async () => {
                                          await recreateSinglePayment(note.id, note.ref, note.id_int, computedValorTotalNf, value);
                                          await updateNfeDraft(note.id, { ref: note.ref, forma_pgto: value, pgto_is_configurado: true }, [], []);
                                          await loadData(true);
                                        }
                                      });
                                      return;
                                    }
                                  }

                                  setEditedPagamentos(prev =>
                                    prev.map(pg =>
                                      pg.id === pag.id
                                        ? { ...pg, forma_pagamento: value, descricao_forma_pagamento: rotuloDaFormaFiscal(value) }
                                        : pg
                                    )
                                  );
                                  if (pagamentos.length === 1) {
                                    setPgtoFormaPagamento(value);
                                    await updateNfeDraft(note.id, { ref: note.ref, forma_pgto: value, pgto_is_configurado: true }, [], []);
                                  }
                                }}
                                className={`w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs bg-white outline-none focus:border-[#0b2f4a] font-medium ${(!canEditForma || isReadOnly) ? "bg-slate-50 text-slate-400 cursor-not-allowed border-slate-100" : ""}`}
                              >
                                <option value="01">01 - Dinheiro</option>
                                <option value="02">02 - Cheque</option>
                                <option value="03">03 - Cartão de Crédito</option>
                                <option value="04">04 - Cartão de Débito</option>
                                <option value="15">15 - Boleto Bancário</option>
                                <option value="17">17 - PIX</option>
                                <option value="90">90 - Sem Pagamento</option>
                                <option value="99">99 - Outros</option>
                              </select>
                            </td>
                            <td className="px-4 py-3.5">
                              <input
                                type="date"
                                value={edited?.data_vencimento ? edited.data_vencimento.split("T")[0] : ""}
                                disabled={isReadOnly}
                                onChange={(e) => {
                                  const value = e.target.value;
                                  setEditedPagamentos(prev =>
                                    prev.map(pg => (pg.id === pag.id ? { ...pg, data_vencimento: value } : pg))
                                  );
                                }}
                                className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs outline-none focus:border-[#0b2f4a] font-mono text-center"
                              />
                            </td>
                            <td className="px-4 py-3.5">
                              <input
                                type="number"
                                step="0.01"
                                value={edited?.valor || 0}
                                disabled={isReadOnly}
                                onChange={(e) => {
                                  const value = Number(e.target.value);
                                  setEditedPagamentos(prev =>
                                    prev.map(pg => (pg.id === pag.id ? { ...pg, valor: value } : pg))
                                  );
                                }}
                                className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs outline-none focus:border-[#0b2f4a] font-mono text-right font-semibold"
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Refazer parcelas: o gerador só abre a pedido (24/11/2026) */}
                {!isReadOnly && (geradorAberto || paymentsInvalidated) && (
                  <div data-refazer-aberto className="border-t border-slate-100 pt-6 space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="text-sm font-bold text-slate-800">Refazer parcelas</h3>
                      <button
                        type="button"
                        onClick={() => setGeradorAberto(false)}
                        className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                      >
                        Fechar sem refazer
                      </button>
                    </div>
                    {renderBlocoGeracao()}
                  </div>
                )}
              </>
            )}
          </div>
        )}
        </BlocoConferencia>

        {/* Aba 7: Totais */}
        <BlocoConferencia id="Totais" estado={estadoDoBloco("Totais")} resumo={resumoDoBloco("Totais")} aberto={blocoAberto("Totais")} onAlternar={() => alternarBloco("Totais")}>
        {blocoAberto("Totais") && (
          <div className="space-y-6">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Layers className="h-5 w-5 text-[#0b2f4a]" /> Totais Fiscais Recalculados
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="border border-slate-100 p-6 rounded-2xl bg-slate-50/50 space-y-4">
                <h3 className="font-bold text-slate-800 text-sm border-b pb-2 border-slate-200">Detalhamento dos Valores</h3>
                <div className="space-y-3 text-sm text-slate-600">
                  <p className="flex justify-between">Valor Produtos: <strong>{formatCurrency(computedValorProdutos)}</strong></p>
                  <p className="flex justify-between">Valor Frete: <strong>{formatCurrency(valorFrete)}</strong></p>
                  <p className="flex justify-between border-b pb-2 border-slate-200">Valor Desconto: <strong>-{formatCurrency(note.valor_desconto)}</strong></p>
                  <p className="flex justify-between font-bold text-slate-900 text-base">Valor Líquido NF: <span>{formatCurrency(computedValorTotalNf)}</span></p>
                </div>
              </div>

              <div className="border border-slate-100 p-6 rounded-2xl bg-slate-50/50 space-y-4">
                <h3 className="font-bold text-slate-800 text-sm border-b pb-2 border-slate-200">Conciliação do Pagamento</h3>
                <div className="space-y-3 text-sm text-slate-600">
                  <p className="flex justify-between">Total da Fatura (Nota): <strong>{formatCurrency(computedValorTotalNf)}</strong></p>
                  <p className="flex justify-between border-b pb-2 border-slate-200">Soma das Parcelas: <strong>{formatCurrency(sumOfPayments)}</strong></p>
                  
                  {isPaymentMismatch ? (
                    <div className="flex flex-col gap-2 p-3 bg-red-50 border border-red-200 text-red-900 rounded-xl text-xs font-semibold">
                      <div className="flex items-center gap-1.5">
                        <AlertTriangle className="h-4 w-4 text-red-600 shrink-0" />
                        Divergência Encontrada:
                      </div>
                      A soma das parcelas de fatura difere do total líquido da nota por {formatCurrency(Math.abs(computedValorTotalNf - sumOfPayments))}. Ajuste as parcelas de pagamento!
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 p-3 bg-emerald-50 border border-emerald-200 text-emerald-950 rounded-xl text-xs font-semibold">
                      <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                      Pagamento conciliado com sucesso! Os valores batem.
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
        </BlocoConferencia>

        {/* Aba 8: Informações adicionais */}
        <BlocoConferencia id="Informações adicionais" estado={estadoDoBloco("Informações adicionais")} resumo={resumoDoBloco("Informações adicionais")} aberto={blocoAberto("Informações adicionais")} onAlternar={() => alternarBloco("Informações adicionais")}>
        {blocoAberto("Informações adicionais") && (
          <div className="space-y-6">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <ClipboardList className="h-5 w-5 text-[#0b2f4a]" /> Informações Adicionais / Fisco
            </h2>
            <div className="grid grid-cols-1 gap-6">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Informações Complementares (Impresso na DANFE)</label>
                <textarea
                  rows={4}
                  value={infoComplementares}
                  disabled={isReadOnly}
                  onChange={(e) => setInfoComplementares(e.target.value)}
                  placeholder="Textos obrigatórios exigidos pela SEFAZ ou mensagens comerciais do pedido."
                  className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm bg-white outline-none focus:border-[#0b2f4a] font-medium"
                />
                {(() => {
                  // O que vai no XML (infCpl): este texto e, com endereco de
                  // entrega, " | " e o endereco, como `fn_montar_payload_nfe`.
                  const enderecoNoXml =
                    useDeliveryAddress && deliveryCep && deliveryLogradouro
                      ? [deliveryLogradouro, deliveryNumero, deliveryComplemento, deliveryBairro, deliveryCidade, deliveryUf, deliveryCep ? `CEP: ${deliveryCep}` : ""]
                          .map((parte) => String(parte ?? "").trim())
                          .filter(Boolean)
                          .join(", ")
                      : "";
                  const tamanho = tamanhoNoXmlDaNfe(infoComplementares, enderecoNoXml);
                  const passou = tamanho > LIMITE_INFORMACOES_COMPLEMENTARES_NFE;
                  return (
                    <p
                      data-tamanho-infcpl
                      role={passou ? "alert" : undefined}
                      className={`mt-1 text-xs ${passou ? "font-bold text-red-600" : "text-slate-500"}`}
                    >
                      {tamanho.toLocaleString("pt-BR")} de {LIMITE_INFORMACOES_COMPLEMENTARES_NFE.toLocaleString("pt-BR")} caracteres no XML
                      {enderecoNoXml ? " (com o endereço de entrega)" : ""}
                      {passou ? ". Passou do limite da NF-e: encurte o texto, senão a SEFAZ recusa a nota." : ""}
                    </p>
                  );
                })()}
                {observacoesDoPedido?.paraNota && !observacaoJaNoTexto(infoComplementares, observacoesDoPedido.paraNota) ? (
                  <div data-obs-nota-fora-do-texto className="mt-3 rounded-xl border border-violet-200 bg-violet-50 p-3 text-xs text-violet-950">
                    <p className="font-bold">A observação para a nota fiscal do pedido não está neste texto.</p>
                    <p className="mt-1 whitespace-pre-wrap break-words">{observacoesDoPedido.paraNota}</p>
                    {!isReadOnly ? (
                      <button
                        type="button"
                        data-incluir-obs-nota
                        onClick={() => setInfoComplementares((atual) => complementaresComObservacao(atual, observacoesDoPedido.paraNota))}
                        className="mt-2 inline-flex items-center rounded-lg bg-violet-600 px-3 py-1.5 font-semibold text-white hover:bg-violet-700"
                      >
                        Incluir nas Informações Complementares
                      </button>
                    ) : null}
                  </div>
                ) : null}
                {fraseDaEntradaAgora && !isReadOnly && !observacaoJaNoTexto(infoComplementares, fraseDaEntradaAgora) ? (
                  <div data-frase-entrada-fora-do-texto className="mt-3 rounded-xl border border-sky-200 bg-sky-50 p-3 text-xs text-sky-950">
                    <p className="font-bold">
                      {temFraseDaEntrada(infoComplementares)
                        ? "A frase da entrada neste texto está diferente das parcelas ou do pagamento de agora."
                        : "A frase da entrada não está neste texto."}
                    </p>
                    <p className="mt-1 break-words">{fraseDaEntradaAgora}</p>
                    <button
                      type="button"
                      data-incluir-frase-entrada
                      onClick={() =>
                        setInfoComplementares((atual) =>
                          temFraseDaEntrada(atual)
                            ? atualizarFraseDaEntrada(atual, fraseDaEntradaAgora)
                            : complementaresComObservacao(atual, fraseDaEntradaAgora)
                        )
                      }
                      className="mt-2 inline-flex items-center rounded-lg bg-sky-700 px-3 py-1.5 font-semibold text-white hover:bg-sky-800"
                    >
                      {temFraseDaEntrada(infoComplementares) ? "Atualizar a frase da entrada" : "Incluir a frase da entrada"}
                    </button>
                  </div>
                ) : null}
                {observacoesDoPedido?.interna ? (
                  <p className="mt-2 text-xs text-slate-500">
                    As <strong>Observações e Condições</strong> do pedido (bloco 10) são internas e não vão para a nota. Veja no selo <strong>Obs. interna</strong>, no topo.
                  </p>
                ) : null}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Observações Internas (NÃO saem na nota)</label>
                <textarea
                  rows={3}
                  value={obsInternas}
                  disabled={isReadOnly}
                  onChange={(e) => setObsInternas(e.target.value)}
                  placeholder="Só para a equipe. O que o cliente precisa ler vai no campo de cima."
                  className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm bg-white outline-none focus:border-[#0b2f4a] font-medium"
                />
                {internaQueNaoSai && !isReadOnly ? (
                  <div data-interna-fora-da-nota className="mt-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                    <p className="font-bold">Este texto não sai na nota: o cliente não vai ver.</p>
                    <button
                      type="button"
                      data-levar-interna-para-nota
                      onClick={() => setInfoComplementares((atual) => complementaresComObservacao(atual, internaQueNaoSai))}
                      className="mt-2 inline-flex items-center rounded-lg bg-amber-700 px-3 py-1.5 font-semibold text-white hover:bg-amber-800"
                    >
                      Copiar para as Informações Complementares
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        )}
        </BlocoConferencia>

        {/* Aba 9: Validação */}
        <BlocoConferencia id="Validação" estado={estadoDoBloco("Validação")} resumo={resumoDoBloco("Validação")} aberto={blocoAberto("Validação")} onAlternar={() => alternarBloco("Validação")}>
        {blocoAberto("Validação") && (
          <div className="space-y-6">
            {/*
              "Rodar Validação" saiu: a mesma checagem já roda no Faturar, antes
              de a nota abrir, e de novo ao emitir. Um botão a menos para o
              operador decidir se aperta.
            */}
            <div className="flex justify-between items-center">
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <ClipboardList className="h-5 w-5 text-[#0b2f4a]" /> Checklist e Consistência Fiscal
              </h2>
              <span className="text-xs text-slate-400">
                Verificado ao faturar e ao emitir
              </span>
            </div>

            {/* Checklist de Validação */}
            <div className="border border-slate-200 rounded-3xl p-5 space-y-4">
              <ul className="space-y-3">
                <li className="flex items-center gap-3 text-sm">
                  <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />
                  <span className="text-slate-700">Dados da empresa emitente presentes</span>
                </li>
                <li className="flex items-center gap-3 text-sm">
                  <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />
                  <span className="text-slate-700">Documentação do cliente CPF/CNPJ cadastrado</span>
                </li>
                <li className="flex items-center gap-3 text-sm">
                  {editedItems.every(i => i.ncm && i.ncm.length === 8) ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />
                  ) : (
                    <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0" />
                  )}
                  <span className={editedItems.every(i => i.ncm && i.ncm.length === 8) ? "text-slate-700" : "text-amber-800 font-semibold"}>
                    Todos os itens contêm NCM com 8 dígitos numéricos
                  </span>
                </li>
                <li className="flex items-center gap-3 text-sm">
                  {editedItems.every(i => i.cfop && i.cfop.length === 4) ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />
                  ) : (
                    <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0" />
                  )}
                  <span className={editedItems.every(i => i.cfop && i.cfop.length === 4) ? "text-slate-700" : "text-amber-800 font-semibold"}>
                    Todos os itens contêm CFOP preenchido com 4 dígitos
                  </span>
                </li>
                <li className="flex items-center gap-3 text-sm">
                  {!isPaymentMismatch ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />
                  ) : (
                    <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0" />
                  )}
                  <span className={!isPaymentMismatch ? "text-slate-700" : "text-amber-800 font-semibold"}>
                    Total do pagamento coincide com o total da nota fiscal
                  </span>
                </li>
              </ul>

              {validationData?.pode_emitir ? (
                <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-950 rounded-2xl text-xs font-semibold">
                  Aprovado! O rascunho está estruturado de forma consistente e apto para faturamento no banco.
                </div>
              ) : (
                <div className="p-4 bg-amber-50 border border-amber-200 text-amber-950 rounded-2xl text-xs font-semibold space-y-2">
                  <div className="flex items-center gap-1">
                    <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                    Erros/Bloqueios Fiscais Detectados:
                  </div>
                  {validationData?.pendencias_texto && validationData.pendencias_texto.length > 0 ? (
                    <ul className="list-disc pl-5 font-medium space-y-1">
                      {validationData.pendencias_texto.map((err: string, idx: number) => (
                        <li key={idx}>{err}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="font-medium">Nenhum erro bloqueante, execute o botão acima para conferir pendências reais.</p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
        </BlocoConferencia>

        {/* Aba 10: Documentos/Preview */}
        <BlocoConferencia id="Documentos/Preview" estado={estadoDoBloco("Documentos/Preview")} resumo={resumoDoBloco("Documentos/Preview")} aberto={blocoAberto("Documentos/Preview")} onAlternar={() => alternarBloco("Documentos/Preview")}>
        {blocoAberto("Documentos/Preview") && (
          <div className="space-y-6">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <FileCode className="h-5 w-5 text-[#0b2f4a]" /> Preview Técnico e Retorno
            </h2>

            {/* O texto antigo era fixo e mentia em dois casos: prometia "ambiente
                de testes" em rascunho de empresa em produção, e afirmava que não
                houve transmissão numa nota já autorizada — este bloco aparece
                para qualquer nota, não só para rascunho. */}
            <div
              className={`p-4 border rounded-3xl flex gap-3 text-sm font-medium ${
                ambienteEhProducao(ambienteDaTela) && ambienteDaTela.tipo === "SAIRA_EM"
                  ? "bg-red-50 border-red-200 text-red-900"
                  : "bg-amber-50 border-amber-200 text-amber-900"
              }`}
            >
              <Info
                className={`h-5 w-5 shrink-0 ${
                  ambienteEhProducao(ambienteDaTela) && ambienteDaTela.tipo === "SAIRA_EM"
                    ? "text-red-600"
                    : "text-amber-600"
                }`}
              />
              <div>
                <h4 className="font-bold flex items-center gap-2">
                  {avisoDaPreviaTecnica(ambienteDaTela).titulo}
                  <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 bg-amber-200 text-amber-900 rounded">
                    {textoAmbiente(ambienteDaTela)}
                  </span>
                </h4>
                <p className="text-xs text-slate-600 mt-1">
                  {avisoDaPreviaTecnica(ambienteDaTela).texto}
                </p>
              </div>
            </div>

            <div className="border border-slate-200 rounded-3xl overflow-hidden bg-slate-900 text-slate-300">
              <button
                type="button"
                onClick={() => {
                  if (!isPayloadOpen) {
                    handleLoadPayload();
                  } else {
                    setIsPayloadOpen(false);
                  }
                }}
                disabled={isPayloadLoading}
                className="flex w-full items-center justify-between px-6 py-4 text-xs font-semibold uppercase tracking-wider text-slate-400 hover:bg-slate-800 transition outline-none disabled:opacity-50"
              >
                <span className="flex items-center gap-2">
                  {isPayloadLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileCode className="h-4 w-4" />}
                  Visualizar arquivo técnico da nota (JSON)
                </span>
                {isPayloadOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>
              {isPayloadOpen && (
                <div className="border-t border-slate-800 p-5 bg-slate-950 text-xs font-mono text-emerald-400 overflow-x-auto max-h-[400px]">
                  {focusPayload ? (
                    <pre className="leading-relaxed">{JSON.stringify(focusPayload, null, 2)}</pre>
                  ) : (
                    <span className="text-slate-500 italic">Carregando payload estruturado do banco...</span>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
        </BlocoConferencia>
        </div>
      </div>

      {notaParaEmitir && (
        <EmissaoNfeModal
          key={notaParaEmitir.id}
          nota={notaParaEmitir}
          passoInicial="IDLE"
          onFechar={(desfecho) => {
            setNotaParaEmitir(null);
            // Nota autorizada é trabalho concluído: esta tela não serve mais
            // para nada e o próximo passo do operador está na Fila. Recarregar
            // a nota antes de sair seria buscar dados para uma tela que já
            // está saindo, então o retorno acontece direto.
            if (desfecho === "AUTHORIZED") {
              router.push("/notas-fiscais");
              return;
            }
            // Rejeitada, ainda processando, erro ou cancelado antes de emitir:
            // o operador continua aqui, que é onde ele corrige. Agora sim, com
            // a tela livre: reflete o novo estado da nota.
            void loadData(true);
          }}
          recarregar={async () => {
            // NAO chama loadData aqui: ele liga o spinner de tela cheia, que
            // fica antes do modal no render. Com o modal aberto, isso o
            // desmontava e o remontava no passo inicial - a confirmacao. Era por
            // isso que a tela "nao saia do modal" mesmo com desfecho resolvido.
            const row = await getNfeById(notaParaEmitir.id);
            return row ? mapSupabaseNfeRowToReadModel(row) : null;
          }}
        />
      )}

      {confirmModal.isOpen && (
        <div className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-100 max-w-md w-full overflow-hidden flex flex-col transform transition-all scale-100 animate-in fade-in zoom-in-95 duration-200">
            <div className="px-6 pt-6 pb-4 flex items-center gap-3">
              <div className="p-3 bg-amber-50 text-amber-600 rounded-2xl shrink-0">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900 leading-tight">
                {confirmModal.title}
              </h3>
            </div>
            <div className="px-6 pb-6 text-sm text-slate-600 leading-relaxed whitespace-pre-line" data-confirm-mensagem>
              {confirmModal.message}
            </div>
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end items-center gap-3">
              {confirmModal.showCancel !== false && (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmModal(prev => ({ ...prev, isOpen: false }));
                    if (confirmModal.onCancel) confirmModal.onCancel();
                  }}
                  className="px-4 py-2.5 text-xs font-bold text-slate-500 hover:text-slate-800 transition rounded-xl"
                >
                  {confirmModal.cancelText || "Cancelar"}
                </button>
              )}
              <button
                type="button"
                onClick={async () => {
                  setConfirmModal(prev => ({ ...prev, isOpen: false }));
                  await confirmModal.onConfirm();
                }}
                className={`px-5 py-2.5 text-xs font-bold text-white rounded-xl shadow-sm transition flex items-center justify-center ${
                  confirmModal.title.toLowerCase().includes("remover") ||
                  confirmModal.title.toLowerCase().includes("invalidação") ||
                  confirmModal.title.toLowerCase().includes("excluir")
                    ? "bg-rose-600 hover:bg-rose-700"
                    : "bg-[#0b2f4a] hover:bg-[#061d2e]"
                }`}
              >
                {confirmModal.confirmText || "Confirmar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

/**
 * Um campo do destinatário que vale SÓ PARA ESTA NOTA.
 *
 * Vazio é o estado normal: o payload usa o cadastro, e o valor dele aparece como
 * marca-d'água. Preenchido, a nota leva o que está aqui e o cadastro não muda —
 * é o que permite encurtar um nome de 72 caracteres sem renomear o cliente na
 * proposta, na etiqueta e na cobrança.
 *
 * `maxLength` 60 é o limite do layout da NF-e: o campo existe justamente para
 * caber nele, então não deixa passar. O contador segue o padrão do 90bf3c7.
 *
 * FORA do componente da página de propósito: declarado lá dentro, ele seria
 * recriado a cada tecla e o input perderia o foco no meio da digitação.
 */
function CampoDoDestinatarioDaNota({
  id,
  rotulo,
  valor,
  aoMudar,
  doCadastro,
  desabilitado
}: {
  /** Ancora da pendencia de tamanho: e por aqui que o painel traz o foco. */
  id: string;
  rotulo: string;
  valor: string;
  aoMudar: (novo: string) => void;
  doCadastro: string;
  desabilitado: boolean;
}) {
  const daNota = valor.trim() !== "";
  const tamanho = Array.from(valor).length;

  return (
    <div>
      <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2">
        <label className="block text-xs font-semibold text-slate-500">{rotulo}</label>
        {daNota ? (
          <span className="rounded-lg bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800">
            versão desta nota
          </span>
        ) : null}
      </div>
      <input
        id={id}
        type="text"
        value={valor}
        maxLength={60}
        disabled={desabilitado}
        onChange={(e) => aoMudar(e.target.value)}
        placeholder={doCadastro || "—"}
        className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-[#0b2f4a] disabled:bg-slate-50 disabled:text-slate-600"
      />
      <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-[11px] text-slate-400">
          {daNota ? `No cadastro: ${doCadastro || "—"}` : "Vazio: a nota usa o cadastro."}
        </span>
        <span className={`text-[11px] ${tamanho > 60 ? "font-semibold text-rose-600" : "text-slate-500"}`}>
          {tamanho}/60
        </span>
      </div>
      {daNota && !desabilitado ? (
        <button
          type="button"
          onClick={() => aoMudar("")}
          className="mt-1 text-[11px] font-medium text-[#0b2f4a] underline underline-offset-2"
        >
          Voltar ao cadastro
        </button>
      ) : null}
    </div>
  );
}
