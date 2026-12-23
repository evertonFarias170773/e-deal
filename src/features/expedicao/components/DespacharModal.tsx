"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { MENSAGEM_RETIRADA_PRECISA_LIBERAR, podeOferecerRetiradaAdm, retiradaAdmLiberada, tipoEntregaDoDespacho } from "../lib/retirada-adm";
import { acaoDoAdmNaTrava } from "../lib/trava-despacho-cep";
import { AlertTriangle, ExternalLink, X } from "lucide-react";
import { useAppToast } from "@/components/common/AppToast";
import { getTransportadoras } from "@/features/nfe/services/nfe.service";
import { formatCurrency } from "@/lib/formatters/currency";
import {
  AVISO_PREPOSTAGEM_VIVA_COM_TRANSPORTADORA,
  correiosResiduoDeCotacaoFob,
  labelTipoFrete,
  modalidadeInicialDoDespacho,
  normalizarTipoFrete,
  origemDaModalidadeInicial,
  rascunhoDoDespachoVale
} from "../lib/tipo-frete";
import { despachar, salvarDadosExpedicao, transportadoraDerivada } from "../services/expedicao-acoes.service";
import type { AtorExpedicao, DespachoInput, ResultadoAcao } from "../services/expedicao-acoes.service";
// `listarEnderecosCliente` NÃO é mais importada: o endereço vem resolvido em
// `pedido.enderecoEntrega`. A função segue intacta em `enderecos.service.ts`,
// caso a escolha manual precise voltar.
import type { EnderecoCliente } from "../services/enderecos.service";
import { correiosStatus, gerarPrepostagem } from "../services/correios.client";
import { etiquetaDoPedido } from "../lib/etiqueta-do-pedido";
import { conhecimentoNoSalvar, despachoEhAzul, salvouAwbNova, secaoAzulDoDespacho, textoConhecimentoAzul } from "../lib/azul-awb";
import { abrirMinutaAzul } from "../services/azul.client";
import { AzulSecaoDespacho } from "./AzulSecaoDespacho";
import { avisoCceDoAbono, podeAbonar, type FormaCobrancaTroca } from "../lib/abono-frete";
import { ConfirmarAbonoModal, type ModoDaTroca } from "./ConfirmarAbonoModal";
import { carregarPreviaEtiqueta } from "../services/etiqueta.client";
import type { EtiquetaViewModel } from "../services/etiqueta-viewmodel.service";
import { ConferenciaDespacho } from "./ConferenciaDespacho";
import { ConfirmarAcaoModal } from "./ConfirmarAcaoModal";
import { camposMinimosDespacho, frasearFaltantes } from "../lib/campos-minimos-despacho";
import { nomeTransportadoraCadastro } from "@/features/orcamentos/lib/modalidade-frete";
import { divergenciaFreteDoDespacho, formatarCep } from "../lib/divergencia-frete-despacho";
import { campoCodigoVisivel, ehConhecimento, rotuloDoCampoCodigo } from "../lib/conhecimento";
import {
  avaliarSelecaoDeTelefone,
  chaveInicialDoTelefone,
  gravarTelefoneDoDestinatario,
  opcoesDeTelefone,
  type ChaveTelefone
} from "../lib/telefone-edicao";
import { CampoTelefoneDestinatario } from "./CampoTelefoneDestinatario";
import { updateCadastroCamposOperacionaisReadOnly } from "@/features/cadastros/services/cadastros.service";
import { formatPhoneBR } from "@/lib/formatters/phone";
import {
  recotarFrete,
  aplicarRecotacao,
  aplicarRecotacaoAbonando,
  buscarLiberacaoAtiva,
  avaliarSaldoDoDespacho,
  avaliarTravaFreteDespacho,
  liberarDespacho,
  temLiberacaoDespachoAtiva,
  revogarDespacho
} from "../services/recotacao.client";
import type {
  RecotacaoResult,
  OpcaoRecotacao,
  AplicacaoAbono,
  TravaFreteDespacho
} from "../services/recotacao.client";
import { LABEL_MODALIDADE, MODALIDADES_OFERECIDAS, TRANSPORTES_POR_MODALIDADE } from "../types";
import type { ModalidadeFrete, PedidoExpedicao, TipoFreteNormalizado } from "../types";
import { abrirDocumentos, ROTULO_DOCUMENTOS } from "@/features/integracoes/lisiton/url-documentos";
import { AvisoInstrucaoEntrega } from "./AvisoInstrucaoEntrega";
import { mensagemDoSaldo, type SaldoDoDespacho } from "../lib/saldo-despacho";
import { avisosDoReenvio, envioDoReenvioAberto, tipoDoCiclo, tituloDoFreteDoReenvio, type VereditoRedespacho } from "../lib/reenvio";
import { avaliarRedespacho } from "../services/reenvio.client";
import { conferirFreteSubsidiado, mensagemFreteSubsidiado } from "../lib/frete-subsidiado";
import { barreiraNfAutorizada } from "../services/corrigir-frete-simulacao";
import { getSupabaseClient } from "@/lib/supabase/client";
import { ContatosDoPedidoNoDespacho } from "./ContatosDoPedidoNoDespacho";
import { CaixaAvisoNoDespacho, ResultadoAvisoNoDespacho, useAvisoNoDespacho, type ResultadoAvisoDespacho } from "./AvisoNoDespacho";
import type { AvisoPronto, RecusaPorNumero } from "../services/aviso-pronto.client";
import { MAX_VOLUMES_DESPACHO, MENSAGEM_VOLUMES_INVALIDOS, volumesDentroDoTeto } from "../lib/volumes-despacho";

const TIPOS_VOLUME = ["Pacote", "Caixa", "Envelope", "Outro"];

const inputClass =
  "w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 outline-none focus:border-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100";
const labelClass = "block text-xs font-bold uppercase tracking-wide text-slate-500 mb-1";

type Transportadora = { id_cliente: number; nome: string | null; fantasia: string | null };

/**
 * "1.234,5" -> 1234.5 (vírgula decimal, pontos de milhar removidos); "12.4" ->
 * 12.4 (só ponto = decimal, não mexe). Compartilhada por handleConfirmar e
 * handleGerarPrepostagem para os dois lerem o peso do mesmo jeito.
 */
function parsePesoKg(valor: string): number | null {
  const trim = valor.trim();
  if (trim === "") return null;
  const normalizado = trim.includes(",") ? trim.replace(/\./g, "").replace(",", ".") : trim;
  return Number(normalizado);
}

function parseQtdVolumes(valor: string): number | null {
  const trim = valor.trim();
  return trim === "" ? null : Math.trunc(Number(trim));
}

/**
 * Default do endereço de entrega quando não há um já salvo (spec §4.6): (1) o
 * que casa com o CEP da cotação escolhida; (2) senão o marcado como endereço
 * de entrega (tipo_endereco contendo "ENTREG"); (3) senão, o mais recente da
 * lista (que já cobre o caso de sobrar um único cadastro).
 */
/**
 * Transporte com que o formulário abre. `SEM_CUSTO`, `INDEFINIDO` e
 * `RETIRA_BALCAO` não são opções do passo 2 (os dois primeiros são leitura de
 * cotação legada; o último vem da modalidade), então o form abre em
 * TRANSPORTADORA e o expedidor confirma o que de fato vai acontecer.
 */
function transporteInicial(
  pedido: PedidoExpedicao,
  tipo: TipoFreteNormalizado,
  modalidade: ModalidadeFrete | null
): TipoFreteNormalizado {
  /**
   * DEGRAU 1 — o resíduo SEDEX não semeia o formulário (02/09/2026).
   *
   * Terceiro ponto contaminado pela mesma cotação zerada: o Kanban agrupava o
   * pedido em Correios (`e1855ed`), o alerta acusava troca de transporte
   * (`dee4819`), e aqui o formulário ABRIA em `CORREIOS`. Mesmo predicado dos
   * outros dois, importado de `lib/tipo-frete` — a regra não está duplicada, e
   * ela já se desliga sozinha em despacho confirmado e em CIF.
   */
  // CIF com transportadora declarada (07/10/2026): mesmo cuidado do resíduo de
  // FOB, pelo predicado único de `lib/tipo-frete`. Vence também o rascunho de
  // `expedicoes.tipo_frete`, que não tem mais gesto na tela para ser trocado.
  const base =
    correiosResiduoDeCotacaoFob(pedido) || (modalidade === "CIF" && pedido.cifPorTransportadora)
      ? "TRANSPORTADORA"
      : tipo;

  /**
   * DEGRAU 2 — O SELECT NUNCA MENTE, em nenhum caso.
   *
   * O `<select value={tipoFrete}>` do "Como vai" só lista
   * `TRANSPORTES_POR_MODALIDADE[modalidade]`. Um `select` cujo `value` não está
   * entre as `option` exibe a PRIMEIRA delas — a tela dizia "Transportadora"
   * enquanto o estado era `CORREIOS`, e o botão de etiqueta, que lê o estado,
   * oferecia prepostagem dos Correios num envio de transportadora.
   *
   * Esta guarda é estrutural, não é sobre os cinco pedidos: garante que o
   * estado inicial SEMPRE seja uma das opções que o select mostra. Quando não
   * for, vence o que está na tela — é o que o expedidor vê e o que ele
   * submeteria sem tocar em nada.
   *
   * Em CIF nada muda: `CORREIOS` está na lista de lá.
   */
  if (modalidade === "FOB" || modalidade === "CIF") {
    const opcoes = TRANSPORTES_POR_MODALIDADE[modalidade];
    return opcoes.includes(base) ? base : opcoes[0];
  }

  // RETIRA e modalidade nula não renderizam o select — vale a normalização de
  // sempre: `SEM_CUSTO` e `INDEFINIDO` são leitura de cotação legada, não
  // transporte, e o expedidor confirma o que de fato vai acontecer.
  return base === "CORREIOS" || base === "MOTOBOY" || base === "TRANSPORTADORA" ? base : "TRANSPORTADORA";
}

/**
 * Default do endereco de entrega. SO OLHA ENDERECOS DO CLIENTE DA PROPOSTA.
 *
 * Desde 24/08/2026 a lista pode trazer tambem enderecos do pagador, mas eles
 * NAO entram nesta escolha: aparecem para selecao manual e nada mais. O
 * automatismo que acertaria a proposta 21055 mudaria o default de todos os
 * outros pedidos — e o expedidor e quem sabe para onde a caixa vai.
 *
 * A ordem nao mudou: CEP igual ao da cotacao > primeiro com tipo contendo
 * "ENTREG" > primeiro da lista (o mais recente).
 */
// SEM CHAMADOR desde 02/09/2026, e mantida de propósito: o endereço agora vem
// definido da proposta, e esta era a regra de default da escolha manual. Fica
// aqui pronta para voltar se a escolha for reaberta.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function escolherEnderecoDefault(lista: EnderecoCliente[], freteCep: string | null): EnderecoCliente | null {
  if (lista.length === 0) return null;
  const cepAlvo = freteCep ? freteCep.replace(/\D/g, "") : "";
  const porCep = cepAlvo ? lista.find((e) => (e.cep ?? "").replace(/\D/g, "") === cepAlvo) : undefined;
  if (porCep) return porCep;
  const porTipoEntrega = lista.find((e) => (e.tipo ?? "").toUpperCase().includes("ENTREG"));
  if (porTipoEntrega) return porTipoEntrega;
  return lista[0];
}

export function DespacharModal({
  pedido,
  modoEdicao,
  ator,
  onClose,
  onDone,
  podeLiberarDespacho = false,
  podeTrocarAbonando = false,
  podeEditarTelefone = false,
  ehAdmNoCadastro = false,
  instrucaoEntrega,
  urlDocumentos,
  podeAvisarCliente = false,
  onAviso,
  onAwbSalva
}: {
  pedido: PedidoExpedicao;
  /**
   * Instrucoes de entrega do pedido (`propostas.obs_entrega`), lidas pelo
   * painel. So leitura aqui: quem escreve e a proposta ou o boletim. Ausente
   * ou vazia, a janela e a de sempre.
   */
  instrucaoEntrega?: string;
  /** Link dos documentos do pedido da Integração Lisiton (30/11/2026). Ausente: sem botão. */
  urlDocumentos?: string;
  modoEdicao: boolean;
  ator: AtorExpedicao;
  onClose: () => void;
  onDone: () => void;
  /**
   * `expedicao.admin` (ou admin): mostra "Liberar despacho" quando a trava de
   * frete recusa. So apresentacao — quem confere a permissao e a funcao do banco.
   */
  podeLiberarDespacho?: boolean;
  /**
   * `frete.trocar_abonando` (26/11/2026): oferece "Trocar abonando" na opção da
   * recotação que encarece. Só apresentação — a rota e o banco conferem.
   */
  podeTrocarAbonando?: boolean;
  /**
   * `cadastros.edit` (ou admin): libera editar o telefone do destinatario, que ao confirmar e gravado
   * no CADASTRO dele. Sem a permissao o campo so mostra o numero. So apresentacao: o despacho nao
   * depende disto.
   */
  podeEditarTelefone?: boolean;
  /** ADM pelo cadastro (is_admin/is_super_adm): ve "Cliente vai retirar no balcao" em pedido CIF (lib/retirada-adm). */
  ehAdmNoCadastro?: boolean;
  /**
   * Caixa "Avisar o cliente pelo WhatsApp" (10/11/2026): só no despacho, para quem
   * opera a Expedição. O aviso sai depois de o despacho ser gravado (AvisoNoDespacho).
   */
  podeAvisarCliente?: boolean;
  /** Atualiza o aviso do pedido no painel depois do envio. */
  onAviso?: (idInt: number, aviso: AvisoPronto | null | undefined, modoTeste?: boolean, recusa?: RecusaPorNumero | null) => void;
  /**
   * Lembrete da AWB (22/12/2026): a janela fechou depois de salvar uma AWB nova sem
   * passar pelo Confirmar despacho (que já tem a caixa do aviso). O painel confere se o
   * pedido é Azul e ainda sem aviso e oferece "Avisar cliente". Nada é enviado aqui.
   */
  onAwbSalva?: () => void;
}) {
  const { showToast } = useAppToast();
  const exp = pedido.expedicao;

  /**
   * REENVIO ABERTO (19/11/2026, caso #24552): o formulario nasce do CICLO.
   * `expedicoes` guarda o envio que voltou e a proposta guarda o frete da venda;
   * sem isto o Despachar abria em SEDEX, com o rastreio antigo e o modelo de
   * aviso dos Correios, num pedido reenviado pela Transportadora Sao Miguel.
   */
  const envioReenvio = pedido.reenvio?.aberto
    ? envioDoReenvioAberto(pedido.reenvio.aberto, {
        modalidade: exp?.modalidadeFrete ?? pedido.modalidadeOrcamento,
        transportadoraNome: exp?.transportadoraNome,
        idTransportadoraCliente: exp?.idTransportadoraCliente,
        categoriaFrete: exp?.categoriaFrete
      })
    : null;

  /**
   * O ENVIO DO RASCUNHO SÓ SEMEIA O MODAL NA MESMA MODALIDADE DO ORÇAMENTO
   * (25/11/2026, pedido 25793). Rascunho gravado em RETIRA e proposta trocada
   * para CIF depois: o `RETIRA_BALCAO` do rascunho abria o modal em "Retira no
   * balcão" e a etiqueta saía de retirada. Regra em `lib/tipo-frete`
   * (`rascunhoDoDespachoVale`). Os campos de envio leem `expEnvio`; o resto da
   * linha (peso, volumes, prepostagem, NF) continua lendo `exp`.
   */
  const expEnvio = rascunhoDoDespachoVale(exp?.modalidadeFrete, pedido.modalidadeOrcamento, pedido.despachoConfirmado)
    ? exp
    : null;

  const tipoInicial: TipoFreteNormalizado = envioReenvio?.tipoFrete ?? expEnvio?.tipoFrete ?? pedido.tipoFrete;

  /**
   * Modalidade (quem paga) é a escolha do PASSO 1 e comanda o resto do modal.
   *
   * A precedência vive em `lib/tipo-frete.ts` (`modalidadeInicialDoDespacho`),
   * com o raciocínio inteiro documentado lá: despacho > cotação de balcão >
   * orçamento > nada, com FOB imune ao degrau da cotação. Aqui fica só a
   * chamada — a regra é testada fora da tela.
   *
   * Discordar da sugestão continua livre e não altera a proposta; a divergência
   * aparece no aviso abaixo e informa, não trava.
   */
  // Calculada FORA do `useState` porque `transporteInicial` também precisa dela:
  // o transporte de abertura tem de ser uma das opções que ESTA modalidade
  // oferece, senão o select abre exibindo uma coisa e o estado guarda outra.
  const modalidadeInicial = modalidadeInicialDoDespacho(
    expEnvio?.modalidadeFrete,
    pedido.modalidadeOrcamento,
    tipoInicial,
    pedido.despachoConfirmado
  );
  /**
   * A MODALIDADE VIRA LEITURA QUANDO ALGUÉM JÁ DECIDIU (03/09/2026).
   *
   * Quem paga o frete é decisão do ORÇAMENTO, não da bancada: o expedidor
   * declara o que saiu pela porta, não quem banca a conta. Com a modalidade
   * resolvida, a tela a exibe e diz onde se troca.
   *
   * OS BOTÕES CONTINUAM quando ela é nula — e aí não é luxo, é a única saída:
   * `handleConfirmar` barra com "Escolha a modalidade do frete", e sem os botões
   * o pedido ficaria impossível de despachar. Medido em 03/09/2026: 4 pedidos
   * abertos no painel (20413, 20517, 20678, 20890) e 8.233 propostas no
   * histórico não têm modalidade em lugar nenhum, e nenhum dos 4 cai no degrau
   * da cotação de balcão. Na época a proposta também não os resolvia — a
   * modalidade congelava a partir de LIBERADO. Desde 23/09/2026 ela se troca na
   * aba Fretes em qualquer status até o despacho, mas os botões daqui continuam:
   * são o caminho de quem já está na bancada.
   *
   * LÊ `modalidadeInicial`, NÃO `modalidade`: precisa ser constante durante a
   * vida do modal. Com o estado vivo, os botões sumiriam no primeiro clique e
   * prenderiam quem errasse a escolha.
   */
  const modalidadeTravada = modalidadeInicial !== null;
  const origemModalidade = origemDaModalidadeInicial(
    expEnvio?.modalidadeFrete,
    pedido.modalidadeOrcamento,
    tipoInicial,
    pedido.despachoConfirmado
  );
  const [modalidade, setModalidade] = useState<ModalidadeFrete | null>(modalidadeInicial);
  const [tipoFrete, setTipoFrete] = useState<TipoFreteNormalizado>(
    transporteInicial(pedido, tipoInicial, modalidadeInicial)
  );
  const [transportadoraNome, setTransportadoraNome] = useState(
    envioReenvio
      ? (envioReenvio.transportadoraNome ?? "")
      : (expEnvio?.transportadoraNome ?? (pedido.tipoFrete === "INDEFINIDO" ? "" : pedido.transportadoraNome))
  );
  /** Mesma precedência da modalidade: despacho > orçamento > nada. */
  const [idTransportadoraCliente, setIdTransportadoraCliente] = useState<number | null>(
    envioReenvio ? envioReenvio.idTransportadoraCliente : (expEnvio?.idTransportadoraCliente ?? pedido.idTransportadoraOrcamento ?? null)
  );
  /**
   * NASCE VAZIO quando ninguem aferiu ainda (21/08/2026).
   *
   * O campo se chama "Peso aferido" e vinha pre-preenchido com `pedido.pesoKg`
   * — que, pela precedencia de `lib/peso.ts`, e o cotado ou o teorico dos itens
   * quando nao ha aferido. Ou seja: o modal ja entregava a resposta pronta, e
   * confirmar sem tocar no campo gravava o ESTIMADO como se fosse balanca. A
   * divergencia de peso entao comparava o cotado contra ele mesmo e nunca
   * acusava nada.
   *
   * DESDE 22/08/2026 ele volta a nascer preenchido — mas com a SOMA do
   * `peso_real_kg` de cada setor, que a Revisao do boletim mediu na balanca.
   * Isso nao reintroduz o problema acima: o que chega aqui e pesagem, nao
   * estimativa. O previsto (cotado/teorico) continua a vista logo abaixo do
   * campo, porque o expedidor precisa dos dois para julgar.
   *
   * `exp?.pesoKg` continua preenchendo: esse SIM e peso aferido de verdade,
   * gravado num despacho anterior ou no rascunho de "Salvar sem despachar" —
   * apaga-lo obrigaria a expedidora a pesar de novo o que ela ja pesou.
   *
   * O estimado nao some da tela: segue no `placeholder` como "previsto X".
   */
  const [pesoKg, setPesoKg] = useState(
    exp?.pesoKg?.toString() ?? pedido.pesoRealSetoresKg?.toString() ?? ""
  );
  const [qtdVolumes, setQtdVolumes] = useState(exp?.qtdVolumes?.toString() ?? pedido.volumes?.toString() ?? "1");
  const [tipoVolume, setTipoVolume] = useState(exp?.tipoVolume ?? "Pacote");
  // Campo vazio com AWB do Vibe EMITIDA abre com a AWB (caso 26790, 21/12/2026): a lista
  // podia estar desatualizada e o Confirmar despacho gravava o vazio por cima da AWB.
  const [codigoRastreamento, setCodigoRastreamento] = useState(
    () => conhecimentoNoSalvar(pedido.codigoRastreamento, { azulAwb: exp?.azulAwb, azulStatus: exp?.azulStatus }) ?? ""
  );
  /**
   * O TEXTO QUE VAI COLADO NO VOLUME (02/09/2026). Coluna propria
   * (`expedicoes.obs_etiqueta`), separada da observacao logistica acima: aquela
   * e recado interno da bancada e nao sai em documento nenhum.
   */
  const [obsEtiqueta, setObsEtiqueta] = useState(exp?.obsEtiqueta ?? "");
  /**
   * NUMERO DA NF — `notas_fiscais.numero_nf` SEMPRE VENCE.
   *
   * `pedido.nfNumero` ja vem resolvido pelo pipeline com
   * `escolherNotaAutorizadaDoPedido`, o MESMO criterio que a etiqueta imprime:
   * so AUTORIZADA, so com numero, mais recente por `data_autorizacao`. Havendo
   * nota, o campo e somente leitura e este estado nem e enviado. So sem nota o
   * expedidor digita, e ai grava em `expedicoes.nf_numero_manual`.
   */
  const [nfNumeroManual, setNfNumeroManual] = useState(exp?.nfNumeroManual ?? "");
  const temNotaAutorizada = pedido.nfStatus === "AUTORIZADA" && Boolean(pedido.nfNumero);
  /**
   * ENDEREÇO DE ENTREGA: EXIBIÇÃO, NÃO ESCOLHA (02/09/2026).
   *
   * Deixou de ser estado. Vem resolvido de `pedido.enderecoEntrega`, que já
   * aplica a precedência (despacho confirmado > endereço da proposta) no
   * pipeline da lista. O `select` saiu: ele listava também os endereços do
   * pagador e os de outras cidades, e trocar endereço é operação da PROPOSTA.
   *
   * O que ele grava não mudou — `expedicoes.id_endereco_entrega` continua
   * recebendo este id, e etiqueta, declaração e prepostagem seguem lendo de lá.
   */
  const idEnderecoEntrega = pedido.enderecoEntrega?.id ?? null;
  /** REENVIO (fase 1, 22/10/2026, lib/reenvio.ts): o ciclo aberto, quando o pedido voltou devolvido. */
  const reenvioAberto = pedido.reenvio?.aberto ?? null;
  const avisosReenvio = reenvioAberto
    ? avisosDoReenvio({
        tipoFreteAtual: exp?.tipoFrete,
        correiosCodigoObjeto: exp?.correiosCodigoObjeto,
        prepostagemCanceladaEm: exp?.prepostagemCanceladaEm,
        azulAwb: exp?.azulAwb
      })
    : [];
  const [transportadoras, setTransportadoras] = useState<Transportadora[]>([]);
  const [confirmaSemNf, setConfirmaSemNf] = useState(false);
  const [abrindoMinuta, setAbrindoMinuta] = useState(false);
  /**
   * PEDIDO COMPLEMENTAR: override "Desvincular e despachar separado". Só
   * aparece quando há complemento aberto que ainda não chegou à Expedição, ou
   * que está nela sem pagamento integral.
   */
  const [desvincularSeparado, setDesvincularSeparado] = useState(false);
  const [motivoDesvinculo, setMotivoDesvinculo] = useState("");
  /**
   * Complementos em EXPEDICAO que o serviço recusou com `COMPLEMENTO_NAO_PAGO`
   * (guarda (e), E9). O painel não traz o pagamento: quem confere é
   * `despachar`, no clique, e a tela passa a mostrar o bloqueio a partir daí.
   */
  const [complementosNaoPagos, setComplementosNaoPagos] = useState<
    Array<{ idInt: number; valorPago?: number; valorTotal?: number }>
  >([]);
  const [confirmaTrocaCorreios, setConfirmaTrocaCorreios] = useState(false);
  const [salvando, setSalvando] = useState(false);
  // Aviso pelo WhatsApp depois do despacho (10/11/2026).
  const [avisando, setAvisando] = useState(false);
  const [resultadoAviso, setResultadoAviso] = useState<ResultadoAvisoDespacho | null>(null);
  const [correiosOk, setCorreiosOk] = useState(false);
  const [gerandoPrepostagem, setGerandoPrepostagem] = useState(false);
  /**
   * Prepostagem criada NESTA sessao do modal. `pedido.expedicao` e a foto que a
   * lista carregou e nao se atualiza aqui — sem isto, gerar a prepostagem e
   * tentar imprimir em seguida ainda diria "gere a prepostagem".
   */
  const [prepostagemGeradaAgora, setPrepostagemGeradaAgora] = useState(false);
  /** AWB Azul emitida NESTA sessao do modal (a foto da lista nao se atualiza aqui). */
  const [awbAzulDaSessao, setAwbAzulDaSessao] = useState<string | null>(null);
  /** Uma AWB nova foi gravada nesta sessao pelo Conhecimento (rascunho, edicao ou antes de emitir). */
  const [awbNovaSalva, setAwbNovaSalva] = useState(false);
  /** Fecha a janela e, se uma AWB nova foi salva, pede ao painel o lembrete do aviso. */
  function fecharComLembrete(fechar: () => void, salvouAgora = false) {
    fechar();
    if (podeAvisarCliente && (salvouAgora || awbNovaSalva || awbAzulDaSessao)) onAwbSalva?.();
  }
  /**
   * O codigo que a prepostagem tem AGORA, quando mudou nesta sessao (gerada aqui, ou informado pelo
   * servidor ao recusar). `exp` e a foto da abertura do modal: sem isto o segundo clique em SEDEX/PAC achava
   * que nao havia prepostagem e gerava outra sem confirmar (21/10/2026, 28 pedidos com dois codigos).
   */
  const [codigoDaSessao, setCodigoDaSessao] = useState<string | null>(null);
  /** O `_anterior` que a proxima substituicao tira do registro, quando mudou nesta sessao; undefined = o da abertura. */
  const [anteriorNaSessao, setAnteriorNaSessao] = useState<string | null | undefined>(undefined);
  /** Trava SINCRONA da geracao: o estado so muda no proximo render, e dois cliques cabem antes dele. */
  const geracaoEmCurso = useRef(false);
  const [emitindoEtiqueta, setEmitindoEtiqueta] = useState(false);
  /** Servico aguardando confirmacao de regeracao; null = nenhum dialogo aberto. */
  const [confirmarRegeracao, setConfirmarRegeracao] = useState<"SEDEX" | "PAC" | null>(null);
  /**
   * Transporte que a recotacao escolheu mas a modalidade atual nao oferece
   * (na pratica: Correios recotado num pedido FOB). A tela diz o que houve em
   * vez de trocar a modalidade sozinha — mudar quem paga o frete nao e efeito
   * colateral de aplicar uma cotacao.
   */
  const [transporteRecotadoForaDaModalidade, setTransporteRecotadoForaDaModalidade] = useState<string | null>(null);

  /**
   * Recotação (Parte C, Etapa 1) — SÓ CONSULTA. Nada é gravado por este bloco:
   * nem o valor do frete, nem a proposta, nem a Conta Corrente. Serve para o
   * expedidor ver o número real antes de trocar transportadora ou endereço.
   */
  const [recotando, setRecotando] = useState(false);
  const [recotacao, setRecotacao] = useState<RecotacaoResult | null>(null);
  const [erroRecotacao, setErroRecotacao] = useState<string | null>(null);

  /**
   * Aplicacao (Parte C, Etapa 2) — ESTA grava: `propostas.valor_frete`, o
   * `valor_total` movido pelo delta do frete, e uma linha no ledger
   * `expedicao_recotacoes`. Continua sem tocar `cotacao_frete` e sem lancar
   * nada na Conta Corrente.
   *
   * `chavesPorOpcao` e a idempotencia: uma uuid POR OPCAO, gerada quando o
   * resultado da cotacao chega — nunca no clique. Clicar duas vezes manda a
   * mesma chave, e quem recusa a segunda e o unique do banco, nao o estado
   * desta tela (que ja falhou nesse papel quatro vezes neste projeto).
   */
  const [aplicandoId, setAplicandoId] = useState<string | null>(null);
  /** Cliente com frete subsidiado: a opcao espera a confirmacao (lib/frete-subsidiado). */
  const [confirmarSubsidio, setConfirmarSubsidio] = useState<{ opcao: OpcaoRecotacao; valorAtual: number } | null>(null);
  const [aplicacao, setAplicacao] = useState<AplicacaoAbono | null>(null);
  const [erroAplicacao, setErroAplicacao] = useState<string | null>(null);
  const [chavesPorOpcao, setChavesPorOpcao] = useState<Record<string, string>>({});

  /**
   * O botão só aparece no despacho de um pedido CIF. `modalidade` já nasce da
   * precedência despacho > cotação de balcão > orçamento (ver
   * `modalidadeInicialDoDespacho`), então um modal recém-aberto obedece
   * exatamente a regra do banco — e marcar CIF agora também libera, o que é o
   * momento em que o expedidor mais precisa do número. A rota revalida o gate
   * contra o banco de qualquer forma.
   */
  // Reenvio aberto (19/11/2026): o frete ja foi decidido no ciclo; recotar e
  // aplicar na proposta mexeriam no frete da venda, que o reenvio nao muda.
  const podeRecotar = pedido.statusInterno === "EXPEDICAO" && modalidade === "CIF" && !pedido.reenvio?.aberto;

  /**
   * Desde 20/08/2026 o expedidor NAO recota por conta propria: um admin libera
   * caso a caso pelo menu Acoes da Expedicao. A liberacao vem carregada com a
   * lista (`PedidoExpedicao.liberacaoRecotacao`), nao por fetch daqui — assim o
   * menu e este modal leem a mesma fonte e nunca se contradizem.
   *
   * O bloco continua VISIVEL sem liberacao, com o botao desabilitado e o motivo
   * escrito: o expedidor precisa saber que a funcao existe e de quem depende,
   * nao concluir que ela sumiu.
   */
  /**
   * ESTADO DO PEDIDO, NAO DO FORMULARIO.
   *
   * O valor inicial vem do prop — carregado com a lista, mesma fonte do menu
   * Acoes. Mas o prop e um SNAPSHOT tirado quando o modal abriu: se o admin
   * liberar (ou revogar) enquanto ele esta aberto, o modal nunca ficaria
   * sabendo. Por isso o valor vive em estado e e RELIDO do banco na abertura.
   *
   * Nao ha fonte concorrente aqui: e a mesma tabela que alimenta a lista. O que
   * se resolve e a defasagem do snapshot, nao a origem do dado.
   *
   * `limparRecotacao()` NAO toca nisto de proposito: liberacao e autorizacao do
   * admin, e editar peso, endereco ou transportadora nao pode revoga-la.
   */
  const [liberacao, setLiberacao] = useState(pedido.liberacaoRecotacao);
  const recotacaoLiberada = Boolean(liberacao);

  useEffect(() => {
    let vivo = true;
    void buscarLiberacaoAtiva(pedido.idInt).then((atual) => {
      if (vivo) setLiberacao(atual);
    });
    return () => {
      vivo = false;
    };
  }, [pedido.idInt]);

  /**
   * `limparRecotacao` SAIU em 04/09/2026 junto com os campos de transportadora,
   * seu unico chamador: era o select que invalidava a cotacao antiga ao trocar
   * quem leva. Endereco e transportadora deixaram de ser editaveis aqui, entao
   * nao ha mais gesto na tela que torne um resultado de recotacao obsoleto.
   */
  async function handleRecotar() {
    if (recotando) return;
    setRecotando(true);
    setErroRecotacao(null);
    setAplicacao(null);
    setErroAplicacao(null);
    const res = await recotarFrete(pedido.idInt, idEnderecoEntrega);
    setRecotando(false);
    if (res.success) {
      setRecotacao(res);
      // A recotacao foi REGISTRADA no banco: e dela que a trava mede a diferenca.
      setVersaoTrava((v) => v + 1);
      // Uma chave por opcao, AGORA — nao no clique.
      const chaves: Record<string, string> = {};
      for (const o of res.opcoes ?? []) chaves[o.id] = crypto.randomUUID();
      setChavesPorOpcao(chaves);
    } else {
      setRecotacao(null);
      setChavesPorOpcao({});
      setErroRecotacao(res.errorMessage || "Não foi possível recotar agora.");
    }
  }

  /**
   * Com NF-e autorizada NADA entra (02/11/2026): nem o que barateia, porque a nota
   * ficaria com o frete antigo. Mesma barreira do Corrigir frete; a rota confere
   * de novo lendo a nota no banco. Encarecer segue recusado.
   *
   * E APLICAR depende da liberacao do admin (24/09/2026): recotar e livre, mas
   * gravar o frete novo na proposta segue caso a caso. A rota `aplicar` confere
   * e `exp_aplicar_recotacao` consome a liberacao.
   */
  function podeAplicar(o: OpcaoRecotacao): boolean {
    if (!recotacaoLiberada) return false;
    if (o.diferenca > 0) return false;
    if (pedido.nfStatus === "AUTORIZADA") return false;
    return true;
  }

  function motivoBloqueio(o: OpcaoRecotacao): string {
    if (!recotacaoLiberada) return "Aplicar na proposta depende de liberação de um administrador.";
    if (pedido.nfStatus === "AUTORIZADA") return "Com NF-e autorizada o frete não muda: cancele a nota antes de corrigir o frete.";
    return "Encarece: depende da alçada, ainda não liberado.";
  }

  async function handleAplicar(o: OpcaoRecotacao) {
    if (aplicandoId) return;
    const chave = chavesPorOpcao[o.id];
    if (!chave) {
      setErroAplicacao("Recote antes de aplicar.");
      return;
    }
    setAplicandoId(o.id);
    setErroAplicacao(null);
    // NF-e viva recusa ANTES de qualquer confirmação, lida do banco agora. A rota
    // confere de novo no servidor; isto só evita pedir confirmação à toa.
    const supabaseNota = getSupabaseClient();
    const nfViva = supabaseNota ? await barreiraNfAutorizada(supabaseNota, pedido.idInt) : null;
    if (nfViva) {
      setAplicandoId(null);
      setErroAplicacao(nfViva.mensagem);
      return;
    }
    // Cliente com "Pode editar valor do frete": confirma antes de regravar.
    // Lido do banco agora; cancelar nao grava nada (lib/frete-subsidiado).
    const conferencia = await conferirFreteSubsidiado(getSupabaseClient(), pedido.idInt);
    if (!conferencia.ok) {
      setAplicandoId(null);
      setErroAplicacao(conferencia.mensagem);
      return;
    }
    if (conferencia.subsidiado) {
      setAplicandoId(null);
      setConfirmarSubsidio({ opcao: o, valorAtual: conferencia.valorAtual });
      return;
    }
    await gravarAplicacao(o, chave);
  }

  /** O fluxo de sempre do "Aplicar": a rota `aplicar` e a RPC, sem mudanca. */
  async function gravarAplicacao(o: OpcaoRecotacao, chave: string) {
    setAplicandoId(o.id);
    setErroAplicacao(null);
    const res = await aplicarRecotacao({
      idInt: pedido.idInt,
      chave,
      opcaoId: o.id,
      valorVisto: o.valor,
      idEnderecoEntrega
    });
    setAplicandoId(null);
    if (res.success) {
      setAplicacao(res);
      setVersaoTrava((v) => v + 1);
      // A aplicacao consome a liberacao no banco, na mesma transacao. Refletir
      // aqui evita o selo continuar dizendo "liberado" depois de gasto.
      if (!res.idempotente) setLiberacao(null);

      // O TRANSPORTE RECOTADO passa a ser o do formulario.
      //
      // Ate aqui, aplicar "Expresso Sao Miguel - Rodoviario" gravava o novo
      // frete na proposta e deixava "Como vai" e a transportadora exatamente
      // como estavam: o despacho saia com um transporte e a proposta cobrava
      // outro. Quem aplicou tinha de repetir a escolha na mao, e nada avisava.
      if (o.transportadora) setTransportadoraNome(o.transportadora);
      setIdTransportadoraCliente(null);
      const recotado = normalizarTipoFrete(o.servico || o.transportadora);
      // So seleciona o que a modalidade oferece. CORREIOS em FOB continua fora
      // (a prepostagem sai do cartao da empresa) — nesse caso a tela avisa em
      // vez de escolher por conta propria.
      // Sem modalidade escolhida ainda, a referencia e CIF: e a mais ampla, e a
      // validacao de campos minimos continua exigindo a escolha antes de despachar.
      const oferecidos = TRANSPORTES_POR_MODALIDADE[modalidade === "FOB" ? "FOB" : "CIF"];
      if (oferecidos.includes(recotado)) {
        setTipoFrete(recotado);
        setTransporteRecotadoForaDaModalidade(null);
      } else {
        setTransporteRecotadoForaDaModalidade(labelTipoFrete(recotado));
      }
    }
    else setErroAplicacao(res.errorMessage || "Não foi possível aplicar agora.");
  }

  /**
   * TROCAR ABONANDO (26/11/2026, lib/abono-frete): a opção que ENCARECE, para quem
   * tem `frete.trocar_abonando`. Não depende da liberação nem barra por NF-e (o
   * valor da nota não muda; a resposta traz as notas para o aviso da CC-e).
   */
  const [abonoEscolhido, setAbonoEscolhido] = useState<OpcaoRecotacao | null>(null);
  // TROCAR COBRANDO (26/11/2026): a mesma troca, com a diferença cobrada à parte.
  const [modoTroca, setModoTroca] = useState<ModoDaTroca>("ABONO");
  const [avisoCce, setAvisoCce] = useState<string | null>(null);

  function escolherTroca(o: OpcaoRecotacao, modo: ModoDaTroca) {
    setModoTroca(modo);
    setAbonoEscolhido(o);
  }

  async function gravarAbono(o: OpcaoRecotacao, motivo: string, tipoCobranca: FormaCobrancaTroca) {
    const chave = chavesPorOpcao[o.id];
    if (!chave) {
      setErroAplicacao("Recote antes de trocar.");
      return;
    }
    setAplicandoId(o.id);
    setErroAplicacao(null);
    const res = await aplicarRecotacaoAbonando({
      idInt: pedido.idInt,
      chave,
      opcaoId: o.id,
      valorVisto: o.valor,
      motivo,
      idEnderecoEntrega,
      modo: modoTroca,
      tipoCobranca
    });
    setAplicandoId(null);
    if (!res.success) {
      setErroAplicacao(res.errorMessage || `Não foi possível trocar ${modoTroca === "COBRANDO" ? "cobrando" : "abonando"}.`);
      return;
    }
    setAbonoEscolhido(null);
    setAplicacao(res);
    setAvisoCce(avisoCceDoAbono(res.notasAutorizadas, res.transportadora ?? o.transportadora));
    setVersaoTrava((v) => v + 1);
    // O transporte do abono passa a ser o do formulário, com o cadastro que o
    // banco gravou na proposta (o despacho grava o mesmo vínculo).
    if (res.transportadora) setTransportadoraNome(res.transportadora);
    setIdTransportadoraCliente(res.idTransportadoraCliente ?? null);
    const recotado = normalizarTipoFrete(o.servico || o.transportadora);
    const oferecidos = TRANSPORTES_POR_MODALIDADE[modalidade === "FOB" ? "FOB" : "CIF"];
    if (oferecidos.includes(recotado)) {
      setTipoFrete(recotado);
      setTransporteRecotadoForaDaModalidade(null);
    } else {
      setTransporteRecotadoForaDaModalidade(labelTipoFrete(recotado));
    }
  }

  /**
   * O service continua decidindo o status destino por `tipoEntrega`
   * (RETIRADA → "A RETIRAR", TRANSPORTE → "EM TRANSITO"). Ele agora é derivado
   * da modalidade, em vez de ser um toggle próprio.
   */
  // "Cliente vai retirar no balcao" (ADM, pedido CIF; lib/retirada-adm, 21/10/2026).
  const ofereceRetiradaAdm = podeOferecerRetiradaAdm({ ehAdmNoCadastro, modalidadeInicial, modoEdicao });
  const [retiradaAdm, setRetiradaAdm] = useState(false);
  const tipoEntrega: "TRANSPORTE" | "RETIRADA" = tipoEntregaDoDespacho(modalidade, ofereceRetiradaAdm && retiradaAdm);
  const retiradaAdmMarcada = ofereceRetiradaAdm && retiradaAdm && tipoEntrega === "RETIRADA";
  /**
   * AZUL (09/12/2026): CIF, por transportadora, cadastro 808 (`despachoEhAzul`). Le os
   * valores CORRENTES do formulario, como a prepostagem dos Correios.
   */
  const despachoAzul = despachoEhAzul({
    modalidade,
    tipoFrete,
    idTransportadoraCliente,
    retiradaNoBalcao: tipoEntrega === "RETIRADA"
  });
  const awbAzulVigente = awbAzulDaSessao ?? (exp?.azulStatus === "EMITIDA" ? exp?.azulAwb ?? null : null);
  /** Empresa do pedido com a Azul liberada (EMPRESAS_AZUL_LIBERADAS). Fora da lista: so o aviso, etiqueta 10x15. */
  const secaoAzul = secaoAzulDoDespacho({ despachoAzul, empresaTexto: pedido.empresa });

  /**
   * O que ainda falta para despachar. O botao passa a olhar isto, e nao so o
   * `salvando` — ate 20/08/2026 dava para confirmar sem definir nada, porque a
   * unica guarda de campo obrigatorio era a modalidade, e ela parou de barrar
   * quando CIF virou o padrao das propostas novas.
   *
   * Em modo edicao a lista e sempre vazia de proposito: o pedido ja saiu, e
   * exigir campo agora impediria corrigir o que existe.
   */
  const nomeExibicao = useMemo(
    () => (t: Transportadora) => nomeTransportadoraCadastro(t) ?? `#${t.id_cliente}`,
    []
  );

  /**
   * O nome de transportadora que VAI PARA O BANCO — fonte única das três
   * gravações (despachar, salvar sem despachar, prepostagem), do resumo de
   * divergência e da checagem de campos mínimos.
   *
   * COM VÍNCULO, MANDA O CADASTRO. Era isto que faltava: o formulário tinha dois
   * campos escrevendo no mesmo estado — o select da transportadora e um input
   * rotulado "Serviço" —, e quem digitasse o serviço depois de escolher a
   * transportadora apagava o nome dela. Foi o que aconteceu no pedido 21245:
   * ficou `id_transportadora_cliente = 808` (SVT TRANSPORTES) com
   * `transportadora_nome = 'ECOMM'`, e a etiqueta imprimiu ECOMM. O input de
   * serviço saiu do formulário; enquanto não houver coluna própria para ele,
   * serviço não se grava em lugar nenhum.
   *
   * SEM VÍNCULO, VALE O TEXTO LIVRE. A transportadora sem cadastro continua
   * sendo nomeada à mão — são 3 dos 8 despachos de TRANSPORTADORA da base, e
   * `camposMinimosDespacho` exige nome OU vínculo para despachar. Sem o campo
   * livre, escolher "sem vínculo" viraria um beco sem saída.
   *
   * FALLBACK ENQUANTO A LISTA NÃO CHEGOU: sem o cadastro em mãos, cai no texto
   * atual, que é o pré-preenchimento vindo do orçamento
   * (`expedicao.service.ts`, já corrigido por `nomeTransporteEfetivo`). Nunca
   * grava vazio por causa de uma consulta ainda em voo.
   */
  const nomeTransportadoraParaGravar = useMemo(() => {
    if (idTransportadoraCliente !== null) {
      const t = transportadoras.find((x) => x.id_cliente === idTransportadoraCliente);
      if (t) return nomeExibicao(t);
    }
    return transportadoraNome.trim();
  }, [idTransportadoraCliente, transportadoras, transportadoraNome, nomeExibicao]);

  /**
   * `faltantes` BLOQUEIA O QUE CONTRATA OU IMPRIME, nao o que corrige.
   *
   * Etiqueta e prepostagem exigem os campos minimos sempre que o pedido ainda
   * nao saiu — imprimir rotulo ou contratar transporte de um envio que ninguem
   * terminou de declarar e o erro que esta regra existe para impedir.
   *
   * SALVAR em modo edicao NAO passa por aqui: e uma gravacao PARCIAL, que nao
   * transiciona status nem confirma despacho, e travar o `Salvar dados` deixaria
   * um pedido ainda na fabrica sem como corrigir a observacao da etiqueta ou o
   * rastreio. Hoje isso alcanca o 21409, que nao tem peso, volumes nem
   * transportadora e continua editavel.
   */
  const faltantes = useMemo(
    () =>
      camposMinimosDespacho(
        {
          tipoEntrega,
          modalidadeFrete: modalidade,
          // O MESMO nome que o service vai gravar. Em MOTOBOY o campo esta
          // oculto e o valor e derivado la; sem espelhar aqui, a tela pediria
          // uma transportadora que ninguem tem como informar.
          transportadoraNome: transportadoraDerivada(tipoFrete, nomeTransportadoraParaGravar),
          idTransportadoraCliente,
          pesoKg: parsePesoKg(pesoKg),
          qtdVolumes: parseQtdVolumes(qtdVolumes),
          idEnderecoEntrega,
          tipoFrete
        },
        // O QUE DISPENSA A VALIDACAO E O PEDIDO JA TER SAIDO (02/09/2026).
        //
        // Era `modoEdicao`, e funcionava enquanto "Editar dados de expedicao" so
        // existia depois do despacho: porta e estado eram a mesma coisa. Desde
        // `e6abe36` a acao alcanca pedido AINDA NA BANCADA, e o gate por porta
        // passou a dispensar a exigencia de quem nunca a cumpriu — dava para
        // imprimir uma 10x15 sem peso, volumes, transportadora nem endereco.
        //
        // A justificativa de 20/08 continua valendo, com a redacao corrigida: o
        // pedido JA SAIU, e obrigar o campo agora impediria corrigir o que
        // existe. O que mudou e que agora e o estado que responde, nao a porta.
        // Reenvio aberto: o despacho ainda vai acontecer, entao vale o DESPACHO.
        pedido.despachoConfirmado && !reenvioAberto ? "EDICAO" : "DESPACHO"
      ),
    [
      reenvioAberto,
      tipoEntrega,
      modalidade,
      nomeTransportadoraParaGravar,
      idTransportadoraCliente,
      pesoKg,
      qtdVolumes,
      idEnderecoEntrega,
      tipoFrete,
      pedido.despachoConfirmado
    ]
  );

  /**
   * O SALVAR so e barrado no DESPACHO. Em edicao a gravacao e parcial, nao
   * transiciona status nem confirma despacho — ver o comentario de `faltantes`.
   */
  const faltamParaSalvar = !modoEdicao && faltantes.length > 0;

  /**
   * O envio que esta na tela ainda corresponde ao frete que a proposta cobra?
   * Recalculado a cada mudanca de peso ou de endereco. INFORMA, nao bloqueia —
   * mesma regra da falta de NF-e.
   */
  // O CEP vem junto do endereço resolvido — não há mais lista local onde buscar.
  const cepDoEnderecoEscolhido = pedido.enderecoEntrega?.cep ?? pedido.freteCep ?? null;

  /**
   * A "cotacao vigente" e a ULTIMA recotacao aplicada, quando houver — nao a
   * `cotacao_frete`, que e imutavel para a Expedicao e nao muda quando uma
   * recotacao e aplicada. `aplicacao` cobre o caso da MESMA sessao: aplicar
   * limpa o bloqueio na hora, sem reabrir o modal; `pedido.recotacaoVigente`
   * cobre a reabertura, vindo carregado com a lista.
   */
  const cotacaoVigente = useMemo(() => {
    const daSessao =
      aplicacao?.success && aplicacao.pesoGramas !== undefined
        ? { pesoGramas: aplicacao.pesoGramas ?? null, cep: aplicacao.cep ?? null }
        : null;
    const referencia = daSessao ?? pedido.recotacaoVigente;
    return {
      pesoGramas: referencia ? referencia.pesoGramas : pedido.pesoCotadoGramas,
      cep: referencia ? referencia.cep : pedido.freteCep,
      valor: aplicacao?.success ? aplicacao.freteNovo ?? pedido.freteValor : pedido.freteValor,
      servico: pedido.freteServico,
      existe: pedido.freteValor !== null
    };
  }, [aplicacao, pedido.recotacaoVigente, pedido.pesoCotadoGramas, pedido.freteCep, pedido.freteValor, pedido.freteServico]);

  const divergencia = useMemo(() => {
    const pesoNum = parsePesoKg(pesoKg);
    return divergenciaFreteDoDespacho({
      cotacao: cotacaoVigente,
      pesoAferidoGramas: pesoNum !== null ? Math.round(pesoNum * 1000) : null,
      cepDestino: cepDoEnderecoEscolhido,
      modalidadeEfetiva: modalidade,
      tipoFreteEscolhido: tipoFrete,
      tipoFreteJaDespachado: pedido.despachoConfirmado ? exp?.tipoFrete ?? null : null
    });
  }, [pesoKg, cepDoEnderecoEscolhido, cotacaoVigente, modalidade, tipoFrete, exp?.tipoFrete, pedido.despachoConfirmado]);

  /**
   * TRAVA DE FRETE DO DESPACHO (24/09/2026). O veredito vem do BANCO
   * (`exp_trava_frete_despacho`), a mesma funcao que a trigger de `expedicoes`
   * usa para recusar o despacho — a tela so pergunta, para travar o botao e
   * dizer o motivo antes do clique. Com CEP ou transporte diferentes do cotado,
   * vale a ultima recotacao para o CEP de agora: ate R$ 4,00 acima do frete da
   * proposta so avisa; acima, ou sem recotacao, trava ate um ADM liberar.
   *
   * So antes do despacho: em edicao, ou com o despacho ja confirmado, a trava ja
   * foi cumprida (e a trigger so age no momento do despacho).
   */
  // Reenvio aberto (19/11/2026): SEM trava de frete. O banco nao a aplica no
  // redespacho (o gatilho so age no primeiro despacho) e o frete do reenvio foi
  // decidido e cobrado no ciclo; comparar com o frete da venda so confundia
  // ("Recotacao dentro do limite... -R$ 11,43" no #24552). Quem decide o
  // redespacho e `exp_reenvio_redespacho`, abaixo.
  const avaliaTrava = !modoEdicao && !pedido.despachoConfirmado;
  const [trava, setTrava] = useState<TravaFreteDespacho | null>(null);
  /** Incrementado depois de recotar, aplicar ou liberar: forca reler o veredito. */
  const [versaoTrava, setVersaoTrava] = useState(0);
  /** Liberacao de despacho ativa (retirada do ADM; lib/retirada-adm). */
  const [liberacaoAtiva, setLiberacaoAtiva] = useState(false);
  useEffect(() => {
    if (!avaliaTrava) return;
    let vivo = true;
    void avaliarTravaFreteDespacho({
      idInt: pedido.idInt,
      cepDestino: cepDoEnderecoEscolhido,
      // Retirada: a trava ve o transporte que vai ser gravado (RETIRA_BALCAO).
      tipoFrete: tipoEntrega === "RETIRADA" ? "RETIRA_BALCAO" : tipoFrete,
      modalidade
    }).then((v) => {
      if (vivo) setTrava(v);
    });
    if (retiradaAdmMarcada) {
      void temLiberacaoDespachoAtiva(pedido.idInt).then((ativa) => {
        if (vivo) setLiberacaoAtiva(ativa);
      });
    }
    return () => {
      vivo = false;
    };
  }, [avaliaTrava, pedido.idInt, cepDoEnderecoEscolhido, tipoFrete, tipoEntrega, modalidade, versaoTrava, retiradaAdmMarcada]);
  /** Retirada do ADM sem liberacao: bloqueia como a trava, com a mensagem propria. */
  const bloqueioRetiradaAdm =
    avaliaTrava &&
    retiradaAdmMarcada &&
    !retiradaAdmLiberada({ situacaoDaTrava: trava?.situacao, temLiberacaoAtiva: liberacaoAtiva });
  /**
   * TRAVA DE SALDO DO DESPACHO (21/10/2026). O veredito vem do banco
   * (`exp_saldo_despacho`), a mesma funcao da trigger que recusa o despacho com
   * saldo a receber. So antes do primeiro despacho, como a trigger.
   */
  const [saldoDespacho, setSaldoDespacho] = useState<SaldoDoDespacho | null>(null);
  useEffect(() => {
    if (!avaliaTrava) return;
    let vivo = true;
    void avaliarSaldoDoDespacho(pedido.idInt).then((v) => {
      if (vivo) setSaldoDespacho(v);
    });
    return () => {
      vivo = false;
    };
    // versaoTrava: a troca cobrando cria a cobrança da diferença e o saldo passa a segurar.
  }, [avaliaTrava, pedido.idInt, versaoTrava]);
  const saldoBloqueia = avaliaTrava && saldoDespacho?.bloqueia === true;

  /**
   * REDESPACHO DO REENVIO (fase 2B, 18/11/2026). O veredito vem do banco
   * (`exp_reenvio_redespacho`), a mesma funcao do gatilho que recusa o
   * redespacho: envio do ciclo quando ele cotou o frete, saldo com a diferenca
   * de frete do reenvio, e nota nova quando o tipo de envio mudou. Ciclo que
   * cotou o frete dispensa a trava de frete (a diferenca ja foi decidida nele).
   */
  const [redespacho, setRedespacho] = useState<VereditoRedespacho | null>(null);
  useEffect(() => {
    if (!reenvioAberto || modoEdicao) return;
    let vivo = true;
    void avaliarRedespacho({
      idInt: pedido.idInt,
      cep: cepDoEnderecoEscolhido,
      tipoFrete: tipoEntrega === "RETIRADA" ? "RETIRA_BALCAO" : tipoFrete
    }).then((v) => {
      if (vivo) setRedespacho(v);
    });
    return () => {
      vivo = false;
    };
  }, [reenvioAberto, modoEdicao, pedido.idInt, cepDoEnderecoEscolhido, tipoFrete, tipoEntrega, versaoTrava]);
  const freteDecididoNoReenvio = Boolean(reenvioAberto) && redespacho?.aberto === true && redespacho.freteDecidido;
  /** O saldo ja aparece pela trava de saldo; aqui so o que e proprio do redespacho. */
  const redespachoBloqueia =
    Boolean(reenvioAberto) && !modoEdicao && redespacho?.aberto === true && redespacho.bloqueia && redespacho.situacao !== "SALDO";

  /** Trava de FRETE (com a liberacao de ADM): vale tambem para a prepostagem. */
  const travaFreteBloqueia = avaliaTrava && !freteDecididoNoReenvio && (trava?.bloqueia === true || bloqueioRetiradaAdm);
  /** O que oferecer ao ADM: com CEP diferente do cotado, só depois de recotar (lib/trava-despacho-cep). */
  const acaoAdm = acaoDoAdmNaTrava(trava);
  const mensagemTravaFrete = bloqueioRetiradaAdm
    ? MENSAGEM_RETIRADA_PRECISA_LIBERAR
    : trava?.mensagem || "diferença de frete acima do limite.";
  /** Qualquer trava do despacho: frete ou saldo. O saldo nao tem liberacao de ADM nem trava a prepostagem. */
  const travaBloqueia = travaFreteBloqueia || saldoBloqueia || redespachoBloqueia;
  const mensagemTrava = saldoBloqueia
    ? mensagemDoSaldo(saldoDespacho)
    : redespachoBloqueia
      ? redespacho?.mensagem || "Redespacho do reenvio bloqueado."
      : mensagemTravaFrete;

  const [motivoLiberacaoDespacho, setMotivoLiberacaoDespacho] = useState("");
  const [liberandoDespacho, setLiberandoDespacho] = useState(false);

  async function handleLiberarDespacho() {
    const motivo = motivoLiberacaoDespacho.trim();
    if (!motivo) {
      showToast({ type: "warning", title: "Informe o motivo", description: "A liberação do despacho registra por que foi liberado." });
      return;
    }
    setLiberandoDespacho(true);
    const res = await liberarDespacho(pedido.idInt, motivo, ator.nome);
    setLiberandoDespacho(false);
    if (!res.success) {
      showToast({ type: "error", title: "Despacho não liberado", description: res.errorMessage });
      return;
    }
    setMotivoLiberacaoDespacho("");
    setVersaoTrava((v) => v + 1);
    showToast({ type: "success", title: "Despacho liberado", description: "Vale para um despacho deste pedido." });
  }

  async function handleRevogarDespacho() {
    setLiberandoDespacho(true);
    const res = await revogarDespacho(pedido.idInt, ator.nome);
    setLiberandoDespacho(false);
    if (!res.success) {
      showToast({ type: "error", title: "Liberação não cancelada", description: res.errorMessage });
      return;
    }
    setVersaoTrava((v) => v + 1);
  }


  /**
   * Pedido cujo envio JÁ existe nos Correios. Marcar FOB nele significaria
   * rebaixar o transporte para TRANSPORTADORA e perder a informação de que a
   * encomenda foi postada pelos Correios — por isso a troca nunca acontece
   * sozinha: exige a confirmação explícita do bloco de aviso abaixo. A
   * prepostagem, o código de objeto e o rastreio NÃO são apagados em nenhum
   * caso; só o rótulo do transporte muda.
   */
  const prepostagemCorreios = codigoDaSessao ?? exp?.correiosCodigoObjeto ?? exp?.correiosIdPrepostagem ?? null;
  /**
   * NINGUÉM DISSE CORREIOS — só o texto da cotação (02/09/2026).
   *
   * O aviso acusava "definido para ir pelos Correios" em pedido FOB com
   * transportadora definida, onde o único sinal de Correios é um `SEDEX` de
   * cotação zerada que ninguém contratou. Mesma causa já corrigida no
   * agrupamento do Kanban (`e1855ed`), e o predicado é literalmente o mesmo,
   * importado de `lib/tipo-frete` — a regra não está duplicada.
   *
   * DUAS GUARDAS a mais, porque aqui o aviso protege coisa que o Kanban não
   * protegia, e silenciá-lo por engano é pior do que mostrá-lo à toa:
   *   - `prepostagemCorreios`: existindo prepostagem ou código de objeto, o
   *     envio EXISTE nos Correios e o aviso continua — é o caso do pedido
   *     legado, e rebaixar o transporte sem confirmação perderia o rastro;
   *   - `exp?.tipoFrete`: se o expedidor já declarou o transporte em rascunho,
   *     vale a declaração dele, não a classificação do texto.
   */
  const residuoSedexFob = correiosResiduoDeCotacaoFob(pedido);
  const correiosSoNoTextoDaCotacao =
    residuoSedexFob && prepostagemCorreios === null && (expEnvio?.tipoFrete ?? null) === null;
  const gravadoComoCorreios = tipoInicial === "CORREIOS" && !correiosSoNoTextoDaCotacao;
  /**
   * Geracao anterior, a que sera SOBRESCRITA na proxima. So existe uma vaga: e o
   * ultimo momento em que este codigo aparece para o operador, e por isso a
   * confirmacao o mostra em texto selecionavel.
   */
  const prepostagemAnterior = exp?.correiosCodigoObjetoAnterior ?? exp?.correiosIdPrepostagemAnterior ?? null;
  const anteriorDoDialogo = anteriorNaSessao !== undefined ? anteriorNaSessao : prepostagemAnterior;
  const trocaCorreiosPendente = gravadoComoCorreios && modalidade === "FOB" && !confirmaTrocaCorreios;

  const precisaAvisoNf = !modoEdicao && pedido.nfStatus !== "AUTORIZADA";

  // PEDIDO COMPLEMENTAR. O despacho recusa no serviço de qualquer jeito; aqui a
  // tela mostra o motivo antes do clique e só libera com o override + motivo.
  const complementosForaDaExpedicao = pedido.complementos.filter((c) => !c.prontoParaSair);
  const complementosBloqueantes = [
    ...complementosForaDaExpedicao.map((c) => c.idInt),
    ...complementosNaoPagos.map((c) => c.idInt).filter((id) => !complementosForaDaExpedicao.some((c) => c.idInt === id))
  ];
  const bloqueioPorComplemento =
    !modoEdicao &&
    complementosBloqueantes.length > 0 &&
    !(desvincularSeparado && motivoDesvinculo.trim() !== "");
  // Caminho de repetição: ESTE pedido é o complemento recusado por falta de
  // pagamento. A saída é a mesma do principal, o override com motivo.
  const esteComplementoNaoPago = complementosNaoPagos.find((c) => c.idInt === pedido.idInt) ?? null;
  // Override "Desvincular e despachar separado": um controle só, mostrado na
  // faixa do principal ou na do complemento, conforme quem foi recusado.
  const controleDesvincularSeparado = (
    <div className="mt-2 space-y-2">
      <label className="flex items-center gap-2 font-semibold">
        <input
          type="checkbox"
          checked={desvincularSeparado}
          onChange={(e) => setDesvincularSeparado(e.target.checked)}
          className="h-4 w-4"
        />
        Desvincular e despachar separado
      </label>
      {desvincularSeparado ? (
        <>
          <p>
            O complemento deixa de sair junto e passa a precisar de frete próprio. O frete complementar
            aplicado nele deixa de valer.
          </p>
          <label className="block font-semibold" htmlFor="motivo_desvinculo_complemento">
            Motivo <span className="text-red-600">*</span>
          </label>
          <textarea
            id="motivo_desvinculo_complemento"
            rows={2}
            value={motivoDesvinculo}
            onChange={(e) => setMotivoDesvinculo(e.target.value)}
            placeholder="Por que o pedido sai sem o complemento?"
            className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none dark:border-amber-800 dark:bg-slate-900 dark:text-slate-100"
          />
        </>
      ) : null}
    </div>
  );

  /**
   * PASSO 2 em diante so existe nas modalidades de ENVIO (FOB e CIF). Retira
   * nao tem transporte a definir, e o FOB pendente de confirmacao fica fechado
   * ate o expedidor resolver a troca dos Correios. A mesma condicao governa o
   * drop "Em nome de quem sai a etiqueta", que desde 04/09/2026 fica acima da
   * previa, fora do bloco — por isso ela e nomeada aqui, uma vez.
   */
  // Retirada do ADM (lib/retirada-adm): como em RETIRA, nao ha transporte a definir.
  const mostraEnvio = (modalidade === "FOB" || modalidade === "CIF") && !trocaCorreiosPendente && !retiradaAdmMarcada;

  /**
   * Divergência entre o que o vendedor declarou no orçamento e o que o expedidor
   * está escolhendo agora. Aparece na tela, nomeando o que veio do orçamento —
   * mas NÃO bloqueia e NÃO reescreve `propostas`: quem despacha sabe o que
   * saiu pela porta, e a proposta continua sendo o registro comercial.
   */
  const nomeTransportadoraOrcamento = useMemo(() => {
    if (pedido.idTransportadoraOrcamento === null) return null;
    const t = transportadoras.find((x) => x.id_cliente === pedido.idTransportadoraOrcamento);
    return t ? (nomeTransportadoraCadastro(t) ?? `#${t.id_cliente}`) : `#${pedido.idTransportadoraOrcamento}`;
  }, [pedido.idTransportadoraOrcamento, transportadoras]);

  const modalidadeDivergente =
    pedido.modalidadeOrcamento !== null && modalidade !== null && modalidade !== pedido.modalidadeOrcamento;
  const transportadoraDivergente =
    pedido.idTransportadoraOrcamento !== null &&
    idTransportadoraCliente !== null &&
    idTransportadoraCliente !== pedido.idTransportadoraOrcamento;

  useEffect(() => {
    let ativo = true;
    // A busca de endereços saiu daqui (02/09/2026): o endereço vem resolvido em
    // `pedido.enderecoEntrega` e não há mais o que escolher. Uma consulta a
    // menos por abertura do modal.
    void getTransportadoras().then((lista) => {
      if (!ativo) return;
      const transps = lista as Transportadora[];
      setTransportadoras(transps);
      // Transportadora veio pré-selecionada do orçamento e o despacho ainda não
      // tem nome próprio gravado: resolve o nome pelo cadastro, senão o campo
      // ficaria mostrando o texto da cotação, que pode dizer outra coisa.
      if (!expEnvio?.transportadoraNome && idTransportadoraCliente !== null) {
        const t = transps.find((x) => x.id_cliente === idTransportadoraCliente);
        if (t) setTransportadoraNome(nomeTransportadoraCadastro(t) ?? `#${t.id_cliente}`);
      }
    });
    void correiosStatus().then((s) => {
      if (ativo) setCorreiosOk(s.configurado);
    });
    return () => {
      ativo = false;
    };
    // Roda só quando o cliente muda: idEnderecoEntrega e pedido.freteCep são
    // lidos apenas para decidir o default (linha acima) — incluí-los nas deps
    // reexecutaria o efeito a cada seleção de endereço, refazendo as buscas à toa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pedido.idCliente]);

  /**
   * PREVIA DA ETIQUETA 10x15 (04/09/2026).
   *
   * A BASE vem do servidor: `carregarPreviaEtiqueta` chama a rota que executa
   * o MESMO `montarEtiquetaViewModel` do PDF — destinatario, endereco,
   * remetente, transportadora e telefone resolvidos pela mesma funcao. Nada
   * disso e recalculado aqui.
   *
   * Carrega UMA VEZ por pedido: quem recebe virou regra fixa (o pagador quando
   * existir) e nao ha mais escolha na tela para recarregar.
   *
   * O que o expedidor DIGITA e sobreposto na hora, em `vmPrevia`, sem ida ao
   * banco: NF manual, volumes e observacao. Sao exatamente os campos que
   * `salvarFormularioSemDespachar` grava antes de o PDF ser gerado — assim o
   * papel sai igual a tela.
   */
  const [previaBase, setPreviaBase] = useState<EtiquetaViewModel | null>(null);
  const [erroPrevia, setErroPrevia] = useState<string | null>(null);
  // "Carregando" e DERIVADO, nao gravado: enquanto nao ha base nem erro, esta
  // montando — e sem `setState` sincrono dentro do effect.
  const carregandoPrevia = previaBase === null && erroPrevia === null;

  useEffect(() => {
    let vivo = true;
    void carregarPreviaEtiqueta(pedido.idInt).then((res) => {
      if (!vivo) return;
      if (res.success && res.vm) {
        setPreviaBase(res.vm);
        setErroPrevia(null);
      } else {
        setErroPrevia(res.errorMessage || "Não foi possível carregar os dados do despacho.");
      }
    });
    return () => {
      vivo = false;
    };
  }, [pedido.idInt]);

  // TELEFONE DO DESTINATARIO (21/10/2026): o digitado (ou o do cadastro, enquanto nao mexeram) e a avaliacao.
  // Seletor (22/10/2026): os telefones preenchidos do MESMO cadastro; comeca no que a regra unica usa hoje.
  const [telefoneDigitado, setTelefoneDigitado] = useState<string | null>(null);
  const [telefoneEscolhido, setTelefoneEscolhido] = useState<ChaveTelefone | null>(null);
  const telefoneDoCadastro = previaBase?.destinatario.telefone ?? "";
  const opcoesTelefone = useMemo(() => opcoesDeTelefone(previaBase?.destinatario.telefones), [previaBase]);
  const chaveInicialTelefone = useMemo(() => chaveInicialDoTelefone(opcoesTelefone, telefoneDoCadastro), [opcoesTelefone, telefoneDoCadastro]);
  const chaveTelefoneAtual = telefoneEscolhido ?? chaveInicialTelefone;
  const telefoneDaOpcao = opcoesTelefone.find((o) => o.chave === chaveTelefoneAtual)?.exibido ?? telefoneDoCadastro;
  const telefoneExibido = telefoneDigitado ?? telefoneDaOpcao;
  // O que decide gravar e o `whatsapp_1` ATUAL do cadastro: se o numero final for igual a ele, nada e gravado.
  const whatsapp1DoCadastro = previaBase?.destinatario.telefones.whatsapp1 ?? "";
  // So conta como alteracao o que o expedidor FEZ (escolheu outro telefone ou digitou).
  const telefoneTocado = telefoneDigitado !== null || (telefoneEscolhido !== null && telefoneEscolhido !== chaveInicialTelefone);
  const avaliacaoTelefone = useMemo(
    () => avaliarSelecaoDeTelefone({ whatsapp1: whatsapp1DoCadastro, exibido: telefoneExibido, tocado: telefoneTocado, podeEditar: podeEditarTelefone && previaBase !== null }),
    [whatsapp1DoCadastro, telefoneExibido, telefoneTocado, podeEditarTelefone, previaBase]
  );

  /**
   * Grava o telefone novo no cadastro do destinatario ANTES de despachar, de gerar a etiqueta ou a
   * prepostagem (as duas releem o cadastro). `false` = a gravacao falhou: o toast ja foi mostrado e o
   * chamador NAO segue. Sem alteracao, nada e gravado.
   */
  async function garantirTelefoneNoCadastro(): Promise<boolean> {
    if (avaliacaoTelefone.bloqueia) {
      showToast({ type: "warning", title: "Telefone inválido", description: avaliacaoTelefone.erro ?? "Corrija o telefone do destinatário." });
      return false;
    }
    const r = await gravarTelefoneDoDestinatario(avaliacaoTelefone, previaBase?.destinatario.idCliente ?? null, (id, payload) =>
      updateCadastroCamposOperacionaisReadOnly(id, payload)
    );
    if (!r.ok) {
      showToast({ type: "error", title: "Não foi possível gravar o telefone", description: `${r.erro} O despacho não foi feito.` });
      return false;
    }
    if (r.gravou && r.numero) {
      const formatado = formatPhoneBR(r.numero);
      setPreviaBase((atual) =>
        atual
          ? { ...atual, destinatario: { ...atual.destinatario, telefone: formatado, telefones: { ...atual.destinatario.telefones, whatsapp1: r.numero ?? "" } } }
          : atual
      );
      setTelefoneDigitado(null);
      setTelefoneEscolhido(null);
      showToast({ type: "success", title: "Telefone gravado no cadastro", description: `${previaBase?.destinatario.nome ?? "Destinatário"}: ${formatado}` });
    }
    return true;
  }

  const vmPrevia = useMemo<EtiquetaViewModel | null>(() => {
    if (!previaBase) return null;
    const vol = parseQtdVolumes(qtdVolumes);
    return {
      ...previaBase,
      // Mesmo teto da rota do PDF (1 a MAX_VOLUMES_DESPACHO); fora dele vale o que esta gravado.
      volumes: volumesDentroDoTeto(vol) ? vol : previaBase.volumes,
      // Com nota autorizada o numero vem do servidor (`notas_fiscais` vence);
      // sem nota, o que esta sendo digitado — que e o que sera gravado.
      nfNumero: temNotaAutorizada ? previaBase.nfNumero : nfNumeroManual.trim(),
      obsEtiqueta: obsEtiqueta.trim()
    };
  }, [previaBase, qtdVolumes, nfNumeroManual, obsEtiqueta, temNotaAutorizada]);

  /**
   * A forma de envio como o despacho vai gravar (os mesmos campos de
   * `handleConfirmar`), para a caixa do aviso mostrar o modelo antes de confirmar.
   */
  const despachoParaAviso = useMemo(
    () => ({
      tipo_frete: tipoEntrega === "RETIRADA" ? "RETIRA_BALCAO" : tipoFrete,
      modalidade_frete: modalidade,
      transportadora_nome: tipoEntrega === "RETIRADA" ? "Retira balcão" : nomeTransportadoraParaGravar || null,
      id_transportadora_cliente: tipoEntrega === "RETIRADA" ? null : idTransportadoraCliente,
      rastreio: codigoRastreamento.trim() || null,
      id_endereco_entrega: idEnderecoEntrega
    }),
    [tipoEntrega, tipoFrete, modalidade, nomeTransportadoraParaGravar, idTransportadoraCliente, codigoRastreamento, idEnderecoEntrega]
  );
  const avisoCliente = useAvisoNoDespacho({
    idInt: pedido.idInt,
    idCliente: pedido.idCliente,
    despacho: despachoParaAviso,
    ativo: !modoEdicao && podeAvisarCliente,
    onAviso
  });

  async function handleConfirmar() {
    if (salvando) return;
    // Caixa do aviso marcada: a escolha da conversa vem antes do despacho.
    const pendenciaAviso = modoEdicao ? null : avisoCliente.pendenciaAntesDeConfirmar();
    if (pendenciaAviso) {
      showToast({ type: "warning", title: "Aviso pelo WhatsApp", description: pendenciaAviso });
      return;
    }
    if (modalidade === null) {
      showToast({
        type: "warning",
        title: "Escolha a modalidade do frete",
        description: "Diga quem paga o transporte: Retira, FOB ou CIF."
      });
      return;
    }
    if (trocaCorreiosPendente) {
      showToast({
        type: "warning",
        title: "Confirme a troca do transporte",
        description: "Este envio está gravado como Correios. Marque a confirmação para trocá-lo por transportadora."
      });
      return;
    }
    if (precisaAvisoNf && !confirmaSemNf) {
      showToast({ type: "warning", title: "Confirme o despacho sem NF", description: "Marque a caixa de confirmação para despachar sem nota autorizada." });
      return;
    }
    if (bloqueioPorComplemento) {
      showToast({
        type: "warning",
        title: complementosForaDaExpedicao.length > 0 ? "Complemento ainda não chegou" : "Complemento sem pagamento integral",
        description: desvincularSeparado
          ? "Informe o motivo para desvincular o complemento e despachar separado."
          : complementosForaDaExpedicao.length > 0
            ? `Espere ${complementosForaDaExpedicao.map((c) => `#${c.idInt}`).join(", ")} chegar à Expedição ou marque "Desvincular e despachar separado".`
            : `Espere o pagamento de ${complementosNaoPagos.map((c) => `#${c.idInt}`).join(", ")} ou marque "Desvincular e despachar separado".`
      });
      return;
    }
    if (faltamParaSalvar) {
      showToast({
        type: "warning",
        title: "Faltam dados para despachar",
        description: `Informe ${frasearFaltantes(faltantes)}.`
      });
      return;
    }
    if (travaBloqueia) {
      showToast({ type: "warning", title: "Despacho bloqueado", description: mensagemTrava });
      return;
    }
    const pesoNum = parsePesoKg(pesoKg);
    if (pesoNum !== null && (!Number.isFinite(pesoNum) || pesoNum <= 0)) {
      showToast({ type: "error", title: "Peso inválido", description: "Informe o peso em kg (ex.: 12,4) ou deixe vazio." });
      return;
    }
    const volNum = parseQtdVolumes(qtdVolumes);
    if (volNum !== null && (!Number.isFinite(volNum) || volNum <= 0 || volNum > MAX_VOLUMES_DESPACHO)) {
      showToast({ type: "error", title: "Volumes inválidos", description: MENSAGEM_VOLUMES_INVALIDOS });
      return;
    }

    const input: DespachoInput = {
      tipoEntrega,
      retiradaNoBalcaoAdm: retiradaAdmMarcada,
      modalidadeFrete: modalidade,
      tipoFrete: tipoEntrega === "RETIRADA" ? "RETIRA_BALCAO" : tipoFrete,
      transportadoraNome: tipoEntrega === "RETIRADA" ? "Retira balcão" : nomeTransportadoraParaGravar,
      idTransportadoraCliente: tipoEntrega === "RETIRADA" ? null : idTransportadoraCliente,
      pesoKg: pesoNum,
      qtdVolumes: volNum,
      tipoVolume,
      idEnderecoEntrega,
      codigoRastreamento: codigoRastreamento.trim(),
      obsEtiqueta: obsEtiqueta.trim(),
      // Sem nota autorizada o expedidor digita; havendo, `notas_fiscais`
      // vence e o manual nem e enviado — nao ha como sobrescrever o
      // numero de uma nota emitida.
      nfNumeroManual: temNotaAutorizada ? "" : nfNumeroManual.trim(),
      ...(!modoEdicao && desvincularSeparado && complementosBloqueantes.length > 0
        ? { desvincularComplementos: { motivo: motivoDesvinculo.trim() } }
        : {})
    };

    if (!(await garantirTelefoneNoCadastro())) return;

    setSalvando(true);
    const res = modoEdicao
      ? await salvarDadosExpedicao(pedido.idInt, input, ator)
      : await despachar(pedido.idInt, input, ator);
    setSalvando(false);

    if (res.success) {
      /**
       * A MENSAGEM DIZ O DESFECHO REAL (02/09/2026, Etapa 7).
       *
       * `res.aguardandoColeta` vem de `despachar` e só é verdadeiro quando NÃO
       * houve transição: TRANSPORTADORA e MOTOBOY seguem em `EXPEDICAO`
       * esperando o carro. Anunciar "Pedido despachado" ali mandaria o
       * expedidor parar de olhar para um volume que ainda está na casa.
       */
      showToast({
        type: "success",
        title: modoEdicao
          ? "Dados de expedição salvos"
          : tipoEntrega === "RETIRADA"
            ? "Pedido aguardando retirada"
            : res.aguardandoColeta
              ? "Despacho registrado — aguardando coleta"
              : "Pedido despachado",
        description:
          (res.aguardandoColeta
            ? `#${pedido.idInt} · ${pedido.cliente} — confirme a coleta quando a transportadora levar o volume.`
            : `#${pedido.idInt} · ${pedido.cliente}`) +
          (res.complementosDespachados && res.complementosDespachados.length > 0
            ? ` Complemento ${res.complementosDespachados.map((id) => `#${id}`).join(", ")} saiu junto.`
            : "")
      });
      // PEDIDO COMPLEMENTAR (E9): o principal foi gravado, mas um complemento
      // não acompanhou. Ele segue em EXPEDICAO e o despacho nele repete o passo.
      if (res.complementosComFalha && res.complementosComFalha.length > 0) {
        showToast({
          type: "warning",
          title: "Complemento não saiu junto",
          description: res.complementosComFalha.map((c) => `#${c.idInt}: ${c.error}`).join(" ")
        });
      }
      // AVISO NO MESMO CLIQUE (10/11/2026): só depois do despacho gravado. Falhou,
      // o despacho fica e a janela mostra o motivo (o Fechar recarrega o painel).
      if (!modoEdicao && avisoCliente.marcado) {
        setAvisando(true);
        const r = await avisoCliente.enviarDepoisDoDespacho();
        setAvisando(false);
        if (r && !r.ok) {
          setResultadoAviso(r);
          return;
        }
        if (r) showToast({ type: "success", title: r.titulo, description: r.texto });
      }
      if (modoEdicao) fecharComLembrete(onDone, salvouAwbNova(pedido.codigoRastreamento, codigoRastreamento));
      else onDone();
    } else {
      if (res.code === "COMPLEMENTO_NAO_PAGO" && res.complementos) {
        setComplementosNaoPagos(
          res.complementos.map((c) => ({ idInt: c.idInt, valorPago: c.valorPago, valorTotal: c.valorTotal }))
        );
      }
      showToast({ type: "error", title: "Não foi possível salvar", description: res.error });
    }
  }

  /**
   * "Salvar sem despachar" — rascunho.
   *
   * O expedidor precisa alterar peso, endereco ou transporte, fechar o modal
   * para pedir liberacao ao admin, e reencontrar o que preencheu. Ate 20/08/2026
   * nao havia como: sem despachar, nada era gravado, e reabrir devolvia os dados
   * originais.
   *
   * Grava em `expedicoes` pelo caminho que ja existia (`salvarDadosExpedicao`,
   * usado no modo edicao), SEM tocar `data_despacho` — e por isso o pedido
   * continua nao despachado, a `etapa` nao muda, e a etiqueta e a visao por
   * transportadora seguem ignorando estes dados.
   *
   * Rascunho NAO exige campo: e justamente o estado incompleto que ele serve
   * para preservar. Por isso `camposMinimosDespacho(..., "EDICAO")`.
   */
  /**
   * A GRAVACAO DO RASCUNHO, sem o desfecho (04/09/2026): valida peso e volumes,
   * grava por `salvarDadosExpedicao` e devolve o resultado. `null` = a validacao
   * barrou e o toast ja foi mostrado. Dois chamadores: "Salvar sem despachar"
   * e a emissao da etiqueta, que grava antes de gerar (`handleEmitirEtiqueta`).
   */
  async function salvarFormularioSemDespachar(): Promise<ResultadoAcao | null> {
    // Retirada do ADM: so no despacho, com a liberacao (lib/retirada-adm). Vale para as duas portas.
    if (retiradaAdmMarcada) {
      showToast({ type: "warning", title: "Retirada no balcão", description: "A retirada só é gravada no despacho, com a liberação de um ADM." });
      return null;
    }
    const pesoNum = parsePesoKg(pesoKg);
    if (pesoNum !== null && (!Number.isFinite(pesoNum) || pesoNum <= 0)) {
      showToast({ type: "error", title: "Peso inválido", description: "Informe o peso em kg (ex.: 12,4) ou deixe vazio." });
      return null;
    }
    const volNum = parseQtdVolumes(qtdVolumes);
    if (volNum !== null && (!Number.isFinite(volNum) || volNum <= 0 || volNum > MAX_VOLUMES_DESPACHO)) {
      showToast({ type: "error", title: "Volumes inválidos", description: MENSAGEM_VOLUMES_INVALIDOS });
      return null;
    }
    if (!(await garantirTelefoneNoCadastro())) return null;

    setSalvando(true);
    const res = await salvarDadosExpedicao(pedido.idInt, {
      modalidadeFrete: modalidade,
      tipoFrete: tipoEntrega === "RETIRADA" ? "RETIRA_BALCAO" : tipoFrete,
      transportadoraNome: tipoEntrega === "RETIRADA" ? "Retira balcão" : nomeTransportadoraParaGravar,
      idTransportadoraCliente: tipoEntrega === "RETIRADA" ? null : idTransportadoraCliente,
      pesoKg: pesoNum,
      qtdVolumes: volNum,
      tipoVolume,
      idEnderecoEntrega,
      codigoRastreamento: codigoRastreamento.trim(),
      obsEtiqueta: obsEtiqueta.trim(),
      // Sem nota autorizada o expedidor digita; havendo, `notas_fiscais`
      // vence e o manual nem e enviado — nao ha como sobrescrever o
      // numero de uma nota emitida.
      nfNumeroManual: temNotaAutorizada ? "" : nfNumeroManual.trim()
    }, ator);
    setSalvando(false);
    if (res.success && salvouAwbNova(pedido.codigoRastreamento, codigoRastreamento)) setAwbNovaSalva(true);
    return res;
  }

  async function handleSalvarRascunho() {
    if (salvando) return;
    const res = await salvarFormularioSemDespachar();
    if (!res) return;

    if (res.success) {
      showToast({
        type: "success",
        title: "Dados salvos",
        description: `#${pedido.idInt} guardado sem despachar. O pedido segue na Expedição.`
      });
      fecharComLembrete(onDone, salvouAwbNova(pedido.codigoRastreamento, codigoRastreamento));
    } else {
      showToast({ type: "error", title: "Não foi possível salvar", description: res.error });
    }
  }

  /**
   * Porta dos botoes SEDEX/PAC. Gerar de novo NAO cancela nos Correios e
   * sobrescreve o registro da geracao anterior — entao, quando ja ha prepostagem,
   * o operador ve os codigos e confirma antes. Sem prepostagem nao ha o que
   * perder, e gera direto: a confirmacao nao aparece.
   */
  function pedirPrepostagem(servico: "SEDEX" | "PAC") {
    if (geracaoEmCurso.current || gerandoPrepostagem || salvando) return;
    if (prepostagemCorreios) {
      setConfirmarRegeracao(servico);
      return;
    }
    void handleGerarPrepostagem(servico, null);
  }

  /**
   * A rota de prepostagem lê endereço/peso PERSISTIDOS em expedicoes — num
   * despacho novo a linha nem existe ainda, e mesmo editando, o que está só na
   * tela (não salvo) seria ignorado. Por isso salva o form ANTES de gerar, com
   * a mesma normalização de peso/volumes do handleConfirmar, e só chama os
   * Correios se o salvamento confirmar sucesso — o servidor sempre lê
   * exatamente o que está na tela.
   */
  async function handleGerarPrepostagem(servico: "SEDEX" | "PAC", codigoVisto: string | null) {
    // Trava ANTES de qualquer await (21/10/2026): o botao ja aparece "Gerando..." e um segundo clique,
    // ou um segundo caminho, nao entra enquanto este nao terminar.
    if (geracaoEmCurso.current || gerandoPrepostagem || salvando) return;
    // Reenvio aberto de outro tipo: nada sai para os Correios (a rota tambem recusa).
    if (reenvioAberto && tipoDoCiclo(reenvioAberto.tipoFreteNovo) !== "CORREIOS") {
      showToast({
        type: "warning",
        title: "Prepostagem bloqueada",
        description: `O reenvio ${reenvioAberto.ciclo} sai por ${reenvioAberto.tipoFreteNovo ?? "outro tipo de envio"}, não pelos Correios.`
      });
      return;
    }
    geracaoEmCurso.current = true;
    setGerandoPrepostagem(true);
    try {
      await gerarPrepostagemSemTrava(servico, codigoVisto);
    } finally {
      geracaoEmCurso.current = false;
      setGerandoPrepostagem(false);
    }
  }

  async function gerarPrepostagemSemTrava(servico: "SEDEX" | "PAC", codigoVisto: string | null) {
    // Emitir prepostagem E contratar transporte: passa pela MESMA porta do
    // "Confirmar despacho", nao por uma mais larga. Antes só a divergência
    // barrava aqui, e um pedido sem transportadora, sem endereço ou sem peso
    // aferido — que o botão de despachar recusava — saía preposto assim mesmo,
    // porque a rota lê do banco o que este handler acabou de gravar.
    //
    // A regra não é reescrita nem afrouxada: são as mesmas duas funções puras
    // que o rodapé consome, `camposMinimosDespacho` e `divergenciaFreteDoDespacho`.
    if (faltantes.length > 0) {
      showToast({
        type: "warning",
        title: "Prepostagem bloqueada",
        description: `Falta informar ${frasearFaltantes(faltantes)}.`
      });
      return;
    }
    if (travaFreteBloqueia) {
      showToast({ type: "warning", title: "Prepostagem bloqueada", description: mensagemTravaFrete });
      return;
    }
    const pesoNum = parsePesoKg(pesoKg);
    if (pesoNum !== null && (!Number.isFinite(pesoNum) || pesoNum <= 0)) {
      showToast({ type: "error", title: "Peso inválido", description: "Informe o peso em kg (ex.: 12,4) ou deixe vazio." });
      return;
    }
    const volNum = parseQtdVolumes(qtdVolumes);
    if (volNum !== null && (!Number.isFinite(volNum) || volNum <= 0 || volNum > MAX_VOLUMES_DESPACHO)) {
      showToast({ type: "error", title: "Volumes inválidos", description: MENSAGEM_VOLUMES_INVALIDOS });
      return;
    }

    // A rota de prepostagem le o telefone do CADASTRO: o numero corrigido tem de estar gravado antes.
    if (!(await garantirTelefoneNoCadastro())) return;

    setGerandoPrepostagem(true);
    const salvo = await salvarDadosExpedicao(pedido.idInt, {
      modalidadeFrete: modalidade,
      tipoFrete,
      transportadoraNome: nomeTransportadoraParaGravar,
      idTransportadoraCliente,
      pesoKg: pesoNum,
      qtdVolumes: volNum,
      tipoVolume,
      idEnderecoEntrega,
      codigoRastreamento: codigoRastreamento.trim(),
      obsEtiqueta: obsEtiqueta.trim(),
      // Sem nota autorizada o expedidor digita; havendo, `notas_fiscais`
      // vence e o manual nem e enviado — nao ha como sobrescrever o
      // numero de uma nota emitida.
      nfNumeroManual: temNotaAutorizada ? "" : nfNumeroManual.trim()
    }, ator);
    if (!salvo.success) {
      setGerandoPrepostagem(false);
      showToast({ type: "error", title: "Não foi possível salvar antes de gerar", description: salvo.error });
      return;
    }

    const res = await gerarPrepostagem(pedido.idInt, servico, codigoVisto);
    setGerandoPrepostagem(false);
    if (res.success && res.codigoObjeto) {
      // O que estava viva vira o `_anterior`; o que era o anterior sai do registro (a rota faz o mesmo).
      if (prepostagemCorreios) setAnteriorNaSessao(prepostagemCorreios);
      setCodigoDaSessao(res.codigoObjeto);
      setCodigoRastreamento(res.codigoObjeto);
      setPrepostagemGeradaAgora(true);
      showToast({ type: "success", title: "Prepostagem criada", description: `Rastreio ${res.codigoObjeto} preenchido.` });
    } else if (res.recusa) {
      // O servidor sabe de uma prepostagem que esta tela nao conhecia (outra aba, outra pessoa): nada foi
      // gerado. Mostra a confirmacao com o codigo que esta gravado agora.
      setCodigoDaSessao(res.recusa.codigoAtual);
      setConfirmarRegeracao(servico);
      showToast({ type: "warning", title: "Este pedido já tem prepostagem", description: `${res.recusa.codigoAtual}. Confira e confirme para gerar outra.` });
    } else {
      showToast({ type: "error", title: "Correios recusaram a prepostagem", description: res.errorMessage });
    }
  }

  /**
   * A etiqueta deste envio, resolvida pelos valores CORRENTES do formulario.
   *
   * Nao le `pedido.*`: o expedidor pode ter acabado de trocar a modalidade, o
   * transporte ou os volumes, e o rotulo tem de sair com o que ele declarou
   * agora. `tipoEntrega === "RETIRADA"` entra como `RETIRA` porque e assim que o
   * submit grava — o mesmo `tipoFrete: "RETIRA_BALCAO"` de `handleConfirmar`.
   */
  const acaoEtiqueta = etiquetaDoPedido({
    idInt: pedido.idInt,
    modalidadeFrete: tipoEntrega === "RETIRADA" ? "RETIRA" : modalidade,
    tipoFrete: tipoEntrega === "RETIRADA" ? "RETIRA_BALCAO" : tipoFrete,
    volumes: parseQtdVolumes(qtdVolumes),
    correiosIdPrepostagem: prepostagemGeradaAgora
      ? "GERADA_NESTA_SESSAO"
      : exp?.correiosIdPrepostagem ?? null,
    prepostagemCanceladaEm: prepostagemGeradaAgora ? null : exp?.prepostagemCanceladaEm ?? null,
    // So no despacho Azul e sem reenvio aberto: a AWB antiga nao etiqueta o reenvio.
    azulAwb: secaoAzul.secao === "emitir" && !envioReenvio ? awbAzulVigente : null
  });

  /**
   * GRAVA ANTES DE GERAR (04/09/2026) — o mesmo desenho da prepostagem.
   *
   * A rota do PDF le o que esta PERSISTIDO em `expedicoes`: NF manual,
   * observacao, volumes, destinatario. Ate aqui, editar um desses campos e
   * clicar em imprimir abria um PDF com os valores ANTIGOS — e agora que o
   * modal mostra a previa com o que esta na tela, papel e tela divergiriam
   * exatamente no momento em que o expedidor esta conferindo. Por isso salva
   * o formulario primeiro (`salvarFormularioSemDespachar`, o mesmo caminho do
   * "Salvar sem despachar", que NAO toca `data_despacho`) e so abre o PDF se
   * a gravacao confirmar.
   *
   * O `window.open` da etiqueta acontece depois de um `await`; os navegadores
   * ainda o aceitam dentro da janela de ativacao do clique, e se algum bloquear,
   * `abrirEtiqueta` ja cai no download por fetch — comportamento que existia.
   */
  /**
   * O objeto dos Correios que JA EXISTE para este envio — o que a conferencia
   * da prepostagem avisa que congelou (04/09/2026). Gerado nesta sessao vence
   * a foto da lista; prepostagem marcada como cancelada nao conta.
   */
  const objetoCorreiosVigente = prepostagemGeradaAgora
    ? codigoRastreamento.trim() || "gerada nesta sessão"
    : exp?.prepostagemCanceladaEm
      ? null
      : prepostagemCorreios;

  // MINUTA AZUL (21/12/2026): ao lado da Etiqueta Azul. So le a AWB ja emitida (dados da
  // Azul + NF-e); nao grava o formulario.
  async function handleMinutaAzul() {
    if (abrindoMinuta) return;
    setAbrindoMinuta(true);
    const res = await abrirMinutaAzul(pedido.idInt);
    setAbrindoMinuta(false);
    if (!res.success) showToast({ type: "error", title: "Erro na minuta", description: res.errorMessage });
  }

  async function handleEmitirEtiqueta() {
    if (emitindoEtiqueta || salvando || acaoEtiqueta.bloqueada || faltantes.length > 0) return;
    setEmitindoEtiqueta(true);
    const salvo = await salvarFormularioSemDespachar();
    if (!salvo) {
      setEmitindoEtiqueta(false);
      return;
    }
    if (!salvo.success) {
      setEmitindoEtiqueta(false);
      showToast({ type: "error", title: "Não foi possível salvar antes de gerar", description: salvo.error });
      return;
    }
    const res = await acaoEtiqueta.abrir();
    setEmitindoEtiqueta(false);
    if (!res.success) {
      showToast({ type: "error", title: "Erro na etiqueta", description: res.errorMessage });
    } else if (res.aviso) {
      showToast({ type: "warning", title: "Etiqueta", description: res.aviso });
    }
  }

  /**
   * AWB AZUL (09/12/2026): mesma porta da prepostagem — o que falta e a trava de
   * frete barram, e o formulario e gravado antes, porque o servidor le o pedido
   * persistido. `false` = nao gravou (o toast ja saiu).
   */
  async function salvarAntesDaAzul(): Promise<boolean> {
    if (faltantes.length > 0) {
      showToast({ type: "warning", title: "AWB Azul bloqueada", description: `Falta informar ${frasearFaltantes(faltantes)}.` });
      return false;
    }
    if (travaFreteBloqueia) {
      showToast({ type: "warning", title: "AWB Azul bloqueada", description: mensagemTravaFrete });
      return false;
    }
    const salvo = await salvarFormularioSemDespachar();
    if (!salvo) return false;
    if (!salvo.success) {
      showToast({ type: "error", title: "Não foi possível salvar antes da AWB", description: salvo.error });
      return false;
    }
    return true;
  }

  const motivoBloqueioAzul =
    faltantes.length > 0
      ? `Falta informar ${frasearFaltantes(faltantes)}. Emitir a AWB é contratar transporte — o mesmo que o "Confirmar despacho" exige vale aqui.`
      : travaFreteBloqueia
        ? `Bloqueado: ${mensagemTravaFrete} A AWB segue a mesma regra do despacho.`
        : pedido.nfStatus !== "AUTORIZADA"
          ? "A AWB exige NF-e autorizada: a Azul recebe a chave de acesso, a data e o valor da nota."
          : null;

  return (
    <>
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/50 p-4" role="dialog" aria-modal="true">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white shadow-2xl dark:bg-slate-900">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 p-5 dark:border-slate-800">
          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5">
            {/* O NUMERO E O QUE IDENTIFICA (04/09/2026): a bancada procura o
                pedido pelo numero, nao pelo verbo. Titulo em corpo normal, numero
                em corpo maior e mais pesado. */}
            <h2 className="flex flex-wrap items-baseline gap-x-2 text-slate-950 dark:text-slate-100">
              <span className="text-lg font-semibold">
                {modoEdicao ? "Editar dados de expedição" : "Despachar pedido"}
              </span>
              <span className="text-2xl font-extrabold tracking-tight">#{pedido.idInt}</span>
            </h2>
            {/* CHIP DA MODALIDADE (04/09/2026) — somente leitura. Quem paga o
                frete se decide na proposta, nao aqui (ver `modalidadeTravada`);
                o chip diz o valor, e a origem fica no `title`. Quando NAO ha
                modalidade decidida o chip nao existe e os botoes de escolha
                continuam no corpo, como unica saida dos pedidos legados. */}
            {modalidadeInicial !== null && (
              <span
                title={`${
                  origemModalidade === "DESPACHO"
                    ? "Declarada neste despacho"
                    : origemModalidade === "COTACAO_BALCAO"
                      ? "Deduzida da cotação de balcão"
                      : "Veio do orçamento"
                }${
                  origemModalidade === "ORCAMENTO" && nomeTransportadoraOrcamento ? ` · ${nomeTransportadoraOrcamento}` : ""
                }. Quem paga o frete se decide na proposta — aqui é só leitura.`}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                <span className="font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Modalidade do frete:
                </span>
                <span className="font-bold text-slate-900 dark:text-slate-100">{LABEL_MODALIDADE[modalidadeInicial]}</span>
              </span>
            )}
          </div>
          <button type="button" onClick={resultadoAviso ? onDone : () => fecharComLembrete(onClose)} disabled={salvando || avisando} className="rounded-2xl bg-slate-100 p-2 text-slate-700 transition hover:bg-slate-200 disabled:opacity-50 dark:bg-slate-800 dark:text-slate-300">
            <X className="h-5 w-5" />
          </button>
        </div>
        {/* Instrucoes de entrega: o texto inteiro, antes de qualquer campo. */}
        <AvisoInstrucaoEntrega texto={instrucaoEntrega} formato="texto" className="mx-5 mt-4" />
        {/* Contatos do pedido escolhidos na aba Geral (ChatGuru), 14/11/2026. */}
        <ContatosDoPedidoNoDespacho idInt={pedido.idInt} className="mx-5 mt-4" />
        {/* Nota e etiqueta/minuta da Lisiton (30/11/2026): só em pedido dela com link. */}
        {urlDocumentos ? (
          <button
            type="button"
            onClick={() => abrirDocumentos(urlDocumentos)}
            title="Nota fiscal e etiqueta/minuta emitidas pela Lisiton (abre em nova aba)"
            className="mx-5 mt-4 inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <ExternalLink className="h-4 w-4" /> {ROTULO_DOCUMENTOS}
          </button>
        ) : null}
        {/* REENVIO ABERTO (22/10/2026): o pedido voltou devolvido e sai de novo. */}
        {reenvioAberto ? (
          <div className="mx-5 mt-4 space-y-2 rounded-2xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm text-violet-900 dark:border-violet-900 dark:bg-violet-950/40 dark:text-violet-200">
            <p className="font-semibold">
              Reenvio {reenvioAberto.ciclo}: {reenvioAberto.motivo}
            </p>
            <p>O endereço e o tipo de envio vêm do reenvio. Informe o rastreio ou conhecimento NOVO; o do primeiro envio está guardado no registro do reenvio.</p>
            {/* Modo de cobranca (18/11/2026): o que se cobra e o valor do modo, nao a diferenca. */}
            {reenvioAberto.valorCobrar > 0 ? (
              <p>
                {tituloDoFreteDoReenvio(reenvioAberto.modoCobranca)}: {formatCurrency(reenvioAberto.valorCobrar)}. O despacho só sai com ele pago (PIX na aba Pagamentos) ou abonado por um administrador.
              </p>
            ) : reenvioAberto.modoCobranca === "SEM_COBRANCA" ? (
              <p>Reenvio sem cobrança de frete (decisão de administrador).</p>
            ) : null}
            {reenvioAberto.exigeNota ? (
              <p className={redespacho?.notaNova ? "" : "font-semibold"}>
                {redespacho?.notaNova
                  ? `Nota nova emitida depois do reenvio: ${redespacho.notaNova.tipo}${redespacho.notaNova.numero ? ` nº ${redespacho.notaNova.numero}` : ""}.`
                  : "O tipo de envio mudou: o despacho só sai depois de uma nota de produção emitida após o reenvio (NF-e de venda, de remessa ou NFS-e)."}
              </p>
            ) : null}
            {avisosReenvio.map((a) => (
              <p key={a} className="flex gap-2 text-amber-900 dark:text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> <span>{a}</span>
              </p>
            ))}
          </div>
        ) : null}

        <div className="space-y-4 p-6">
          {/* A LINHA DE CABECALHO (cliente · cidade · frete cotado) SAIU em
              04/09/2026: a previa da etiqueta logo abaixo mostra destinatario,
              cidade e forma de envio resolvidos pela mesma regra do papel. */}

          {/* PASSO 1 — Modalidade: quem paga o transporte. Comanda o resto do
              modal, mas NÃO é mais escolha da bancada: com modalidade resolvida
              ela vira o CHIP do cabeçalho e se troca na proposta. Os botões
              sobrevivem só no caso nulo — o raciocínio inteiro está em
              `modalidadeTravada`. */}
          {modalidadeInicial === null && (
            <div>
              <span className={labelClass}>Modalidade do frete</span>
              <>
                <div className="flex flex-col gap-2 sm:flex-row">
                  {MODALIDADES_OFERECIDAS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setModalidade(m);
                        // Sair do FOB desfaz exatamente o que a confirmação fez:
                        // devolve o transporte gravado e volta a exigir confirmação.
                        if (m !== "FOB" && confirmaTrocaCorreios) {
                          setConfirmaTrocaCorreios(false);
                          setTipoFrete("CORREIOS");
                        }
                      }}
                      className={`flex-1 rounded-2xl border px-4 py-2.5 text-sm font-semibold transition ${
                        modalidade === m
                          ? "border-[#0b2f4a] bg-[#0b2f4a] text-white"
                          : "border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      }`}
                    >
                      {LABEL_MODALIDADE[m]}
                    </button>
                  ))}
                </div>
              </>
            </div>
          )}

          {/* RETIRADA DECIDIDA PELO ADM (21/10/2026): pedido CIF que o cliente vai
              buscar. So o despacho muda; a proposta (frete, total, modalidade, nota)
              fica como esta. Exige "Liberar despacho (ADM)". Ver lib/retirada-adm. */}
          {ofereceRetiradaAdm && (
            <label
              data-retirada-adm
              className="flex items-start gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-800 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-200"
            >
              <input
                type="checkbox"
                checked={retiradaAdm}
                onChange={(e) => setRetiradaAdm(e.target.checked)}
                className="mt-0.5 h-4 w-4"
              />
              <span>
                <span className="font-semibold">Cliente vai retirar no balcão</span>
                <span className="block text-xs text-slate-500 dark:text-slate-400">
                  O pedido sai como retirada (aguardando retirada). O frete, o total, a modalidade CIF da proposta e a nota não mudam. Precisa da liberação de um ADM.
                </span>
              </span>
            </label>
          )}

          {/* Guarda do envio já existente nos Correios: nada é trocado sem o
              expedidor dizer que quer. */}
          {trocaCorreiosPendente && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              <p className="flex items-center gap-2 font-bold">
                <AlertTriangle className="h-4 w-4" />
                {prepostagemCorreios
                  ? `Este envio já tem prepostagem dos Correios (${prepostagemCorreios}).`
                  : "Este pedido está definido para ir pelos Correios."}
              </p>
              <p className="mt-1.5">
                Em FOB não existe envio pelos Correios — a postagem sai pelo cartão da empresa. Confirmar troca o
                transporte para transportadora.
                {prepostagemCorreios
                  ? " A prepostagem, o código de rastreio e a etiqueta oficial continuam gravados."
                  : ""}{" "}
                {/* A saída "escolha CIF" só existe enquanto a modalidade for
                    escolhível AQUI. Travada, mandar escolher CIF orientaria um
                    clique que não existe mais. Desde 23/09/2026 a proposta troca
                    a modalidade em qualquer status — mas com as barreiras da
                    correção de frete, e a do despacho confirmado recusa o pedido
                    que já saiu. Por isso confirmar aqui continua sendo um caminho. */}
                {modalidadeTravada
                  ? "Se o envio realmente vai pelos Correios, quem está errada é a modalidade — e ela se corrige na aba Fretes da proposta, antes do despacho. Confirmar aqui também é um caminho, e a diferença fica registrada nas duas pontas."
                  : "Se o envio realmente vai pelos Correios, escolha CIF."}
              </p>
              <label className="mt-2 flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={confirmaTrocaCorreios}
                  onChange={(e) => {
                    setConfirmaTrocaCorreios(e.target.checked);
                    if (e.target.checked) setTipoFrete("TRANSPORTADORA");
                  }}
                  className="h-4 w-4"
                />
                Confirmo: este pedido deixa de ir pelos Correios.
              </label>
            </div>
          )}

          {/* BOX DE CONFERÊNCIA (04/09/2026) — vale para os TRÊS fluxos.
              Substituiu a prévia que imitava a etiqueta. Os dados continuam
              vindo do mesmo view model do PDF, e os campos editáveis abaixo
              refletem aqui na hora. */}
          {vmPrevia ? (
            <ConferenciaDespacho
              // Retirada do ADM: a previa mostra o que o despacho vai gravar (lib/retirada-adm).
              vm={{ ...vmPrevia, ...(retiradaAdmMarcada ? { transportadora: "Retira balcão", envioPorTransportadoraDeclarada: false } : {}), destinatario: { ...vmPrevia.destinatario, telefone: avaliacaoTelefone.alterado && avaliacaoTelefone.valido ? formatPhoneBR(avaliacaoTelefone.normalizado) : vmPrevia.destinatario.telefone } }}
              objetoCorreios={reenvioAberto && tipoFrete !== "CORREIOS" ? null : objetoCorreiosVigente}
              campoTelefone={
                <CampoTelefoneDestinatario
                  valor={telefoneExibido}
                  onChange={setTelefoneDigitado}
                  podeEditar={podeEditarTelefone}
                  opcoes={opcoesTelefone}
                  escolhida={chaveTelefoneAtual}
                  onEscolher={(chave) => {
                    setTelefoneEscolhido(chave);
                    setTelefoneDigitado(null);
                  }}
                  avaliacao={avaliacaoTelefone}
                  nomeDestinatario={vmPrevia.destinatario.nome}
                  prepostagemJaGerada={Boolean(objetoCorreiosVigente)}
                />
              }
            />
          ) : carregandoPrevia ? (
            <p className="rounded-2xl border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500 dark:border-slate-700">
              Carregando os dados do despacho...
            </p>
          ) : (
            <p className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              Não foi possível carregar os dados de conferência ({erroPrevia}). O despacho, a prepostagem e a geração
              do PDF continuam funcionando.
            </p>
          )}

          {/* PASSO 2 em diante — modalidades de envio (FOB e CIF). Retira não
              tem transporte a definir, e o FOB pendente de confirmação fica
              fechado até o expedidor resolver a troca acima. */}
          {mostraEnvio && (
            <>
              {/* O SELECT "COMO VAI" SAIU (04/09/2026, decisao da direcao).
                  `expedicoes.tipo_frete` passa a valer o que `transporteInicial`
                  resolve — residuo FOB vira transportadora, senao o gravado,
                  senao a normalizacao da cotacao, com a guarda que garante uma
                  opcao valida para a modalidade. Medido antes de remover: nos 7
                  pedidos aguardando despacho o automatico acerta os 7.

                  E POR ISSO OS CAMPOS DE TRANSPORTADORA APARECEM SEMPRE, em
                  qualquer transporte. Antes eles so existiam em TRANSPORTADORA,
                  e sem o select um pedido resolvido como CORREIOS ou MOTOBOY sem
                  nome gravado ficaria travado: `camposMinimosDespacho` exige
                  transportadora em todo despacho de transporte e nao haveria
                  onde informa-la. Aconteceu de fato — 21330 (CIF indefinido) e
                  21244 (cotacao motoboy) foram despachados por transportadora. */}
              {transporteRecotadoForaDaModalidade && (
                <p className="rounded-xl border border-amber-200 bg-amber-50 p-2 text-xs font-medium text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                  A recotação aplicada é por {transporteRecotadoForaDaModalidade}, que esta modalidade não oferece.
                </p>
              )}

              {/* OS CAMPOS DE TRANSPORTADORA SAIRAM (04/09/2026, decisao da
                  direcao): vale a transportadora que a PROPOSTA define, e o
                  expedidor nao a troca mais. Ela aparece como LEITURA na linha
                  FORMA DE ENVIO do box de conferencia, acima.

                  O QUE GRAVA NAO MUDOU: `idTransportadoraCliente` e
                  `transportadoraNome` continuam nascendo do vinculo do orcamento
                  (`propostas.id_transportadora_cliente`) e do nome derivado, e e
                  isso que vai para `expedicoes`. `camposMinimosDespacho` segue
                  intacta — nao foi afrouxada.

                  MEDIDO ANTES DE REMOVER: dos 8 pedidos aguardando despacho,
                  nenhum fica sem transportadora — 3 sao RETIRA (nao exige), 3 tem
                  vinculo do orcamento e 2 sao CIF com o nome vindo do servico
                  cotado. Em 60 despachos confirmados, UM trocou a transportadora
                  a mao: o 21174, orcamento EXPRESSO SAO MIGUEL, despachado por TW
                  TRANSPORTES. Esse caso deixa de ter registro na Expedicao — ver
                  o relato ao dono em 04/09/2026. */}
              {/* O BOX DO ENDEREÇO SAIU (04/09/2026): ficou redundante com o de
                  conferência acima, que já mostra endereço, bairro, CEP e
                  cidade/UF pela MESMA fonte. O valor gravado em
                  `id_endereco_entrega` não dependia deste box — vem de
                  `pedido.enderecoEntrega.id`, resolvido no pipeline — e não
                  mudou.

                  O ALERTA DE AUSÊNCIA FICA: sem endereço, `camposMinimosDespacho`
                  bloqueia o despacho, e sem esta linha o expedidor veria o botão
                  travado sem saber por quê. É alerta operacional, não explicação. */}
              {!pedido.enderecoEntrega && (
                <p
                  className="rounded-xl border px-3 py-2 text-sm font-medium"
                  style={{
                    background: "color-mix(in srgb, var(--action-danger) 8%, transparent)",
                    borderColor: "var(--action-danger)",
                    color: "var(--action-danger)"
                  }}
                >
                  Esta proposta não tem endereço de entrega definido. Defina o endereço na proposta para poder
                  despachar.
                </p>
              )}


              {/* Recotação. Fica embaixo do endereço porque é dele que o resultado
                  depende. Recotar é livre e só REGISTRA o resultado (a trava do
                  despacho mede a diferença por ele); aplicar na proposta depende
                  da liberação de um administrador. */}
              {podeRecotar && (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-800">
                        Recotar frete
                      </p>
                      <p className="text-xs text-slate-500">
                        Cota de novo com o endereço e o peso deste pedido. Frete atual da proposta:{" "}
                        <strong>{formatCurrency(pedido.freteValor ?? 0)}</strong>.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleRecotar}
                      disabled={recotando}
                      className="rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2 text-sm font-semibold text-teal-800 transition hover:bg-teal-100 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {recotando ? "Cotando..." : "Recotar frete"}
                    </button>
                  </div>

                  {recotacaoLiberada ? (
                    <p className="mt-2 rounded-xl border border-emerald-200 bg-emerald-50 p-2 text-xs text-emerald-900">
                      🔓 Liberado{liberacao?.liberadoPorNome ? ` por ${liberacao.liberadoPorNome}` : ""} em{" "}
                      {new Date(liberacao!.liberadoEm).toLocaleString("pt-BR", {
                        day: "2-digit",
                        month: "2-digit",
                        hour: "2-digit",
                        minute: "2-digit"
                      })}
                      {" — aplicar na proposta liberado para UMA aplicação."}
                    </p>
                  ) : (
                    <p className="mt-2 rounded-xl border border-slate-200 bg-white p-2 text-xs text-slate-600">
                      Recotar é livre. <strong>Aplicar</strong> o frete novo na proposta depende de liberação de um
                      administrador, no menu <strong>Ações</strong> da lista de Expedição.
                    </p>
                  )}

                  {erroRecotacao && (
                    <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 p-2 text-xs font-medium text-amber-900">
                      {erroRecotacao}
                    </p>
                  )}

                  {recotacao?.success && (
                    <div className="mt-3 space-y-2">
                      <p className="text-xs text-slate-500">
                        Peso usado: <strong>{((recotacao.pesoGramas ?? 0) / 1000).toFixed(2)} kg</strong>
                        {recotacao.pesoOrigem ? ` (${recotacao.pesoOrigem})` : ""} · Destino:{" "}
                        {recotacao.endereco ? `${recotacao.endereco.cidade}/${recotacao.endereco.uf}` : "—"}
                      </p>

                      {(recotacao.opcoes ?? []).map((o) => (
                        <div
                          key={o.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2"
                        >
                          <div className="text-xs">
                            <strong className="text-slate-800">{o.transportadora}</strong>
                            {o.servico ? <span className="text-slate-500"> · {o.servico}</span> : null}
                            <span className="text-slate-400"> · {o.prazo}</span>
                          </div>
                          <div className="flex items-center gap-2 text-xs">
                            <span className="font-bold text-slate-900">{formatCurrency(o.valor)}</span>
                            <span
                              className={
                                o.diferenca < 0
                                  ? "font-semibold text-emerald-700"
                                  : o.diferenca > 0
                                    ? "font-semibold text-amber-700"
                                    : "text-slate-400"
                              }
                            >
                              {o.diferenca === 0
                                ? "sem diferença"
                                : `${o.diferenca > 0 ? "+" : "−"}${formatCurrency(Math.abs(o.diferenca))}`}
                            </span>
                            {!o.dentroDaAlcada && (
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-800">
                                acima da alçada
                              </span>
                            )}
                            {podeAplicar(o) ? (
                              <button
                                type="button"
                                onClick={() => handleAplicar(o)}
                                disabled={Boolean(aplicandoId) || Boolean(aplicacao)}
                                className="rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 disabled:opacity-50"
                              >
                                {aplicandoId === o.id ? "Aplicando..." : "Aplicar"}
                              </button>
                            ) : podeAbonar(o.diferenca, podeTrocarAbonando) ? (
                              <span className="flex flex-wrap gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => escolherTroca(o, "ABONO")}
                                  disabled={Boolean(aplicandoId) || Boolean(aplicacao)}
                                  title="Troca a transportadora sem mudar o frete do cliente nem o total; a diferença fica registrada como abono."
                                  className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900 transition hover:bg-amber-100 disabled:opacity-50"
                                >
                                  {aplicandoId === o.id && modoTroca === "ABONO" ? "Trocando..." : "Trocar abonando"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => escolherTroca(o, "COBRANDO")}
                                  disabled={Boolean(aplicandoId) || Boolean(aplicacao)}
                                  title="Troca a transportadora sem mudar o frete da proposta nem o total; a diferença vira uma cobrança à parte e o despacho espera o pagamento."
                                  className="rounded-lg border border-sky-300 bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-900 transition hover:bg-sky-100 disabled:opacity-50"
                                >
                                  {aplicandoId === o.id && modoTroca === "COBRANDO" ? "Trocando..." : "Trocar cobrando a diferença"}
                                </button>
                              </span>
                            ) : (
                              <span
                                title={motivoBloqueio(o)}
                                className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-400"
                              >
                                Aplicar
                              </span>
                            )}
                          </div>
                        </div>
                      ))}

                      {(recotacao.avisos ?? []).map((aviso, i) => (
                        <p key={i} className="text-xs italic text-slate-500">{aviso}</p>
                      ))}

                      {erroAplicacao && (
                        <p className="rounded-xl border border-rose-200 bg-rose-50 p-2 text-xs font-medium text-rose-900">
                          {erroAplicacao}
                        </p>
                      )}

                      {aplicacao?.success && aplicacao.cobrando ? (
                        <div className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-xs text-sky-900">
                          <p className="font-semibold">Transportadora trocada cobrando a diferença à parte</p>
                          <p className="mt-1">
                            {aplicacao.transportadora}
                            {aplicacao.servico ? ` · ${aplicacao.servico}` : ""} — custa{" "}
                            <strong>{formatCurrency(aplicacao.valorOpcao ?? 0)}</strong>. Cobrança nova:{" "}
                            <strong>{formatCurrency(aplicacao.cobrancaValor ?? 0)}</strong>
                            {aplicacao.cobranca?.id_pagamento ? ` (${aplicacao.cobranca.id_pagamento})` : ""}.
                          </p>
                          <p>
                            O frete da proposta continua {formatCurrency(aplicacao.freteNovo ?? 0)} e o total{" "}
                            <strong>{formatCurrency(aplicacao.totalNovo ?? 0)}</strong> (não mudou). Gere o PIX, o boleto ou o link do
                            cartão na aba Pagamentos da proposta; o despacho libera quando o pagamento for confirmado.
                          </p>
                          {avisoCce ? <p className="mt-2 font-semibold">{avisoCce}</p> : null}
                        </div>
                      ) : aplicacao?.success && aplicacao.abono ? (
                        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                          <p className="font-semibold">
                            Transportadora trocada abonando a diferença{aplicacao.idempotente ? " (já estava feito)" : ""}
                          </p>
                          <p className="mt-1">
                            {aplicacao.transportadora}
                            {aplicacao.servico ? ` · ${aplicacao.servico}` : ""} — custa{" "}
                            <strong>{formatCurrency(aplicacao.valorOpcao ?? 0)}</strong>. Abonado:{" "}
                            <strong>{formatCurrency(aplicacao.abonoValor ?? 0)}</strong>.
                          </p>
                          <p>
                            O cliente continua pagando {formatCurrency(aplicacao.freteNovo ?? 0)} de frete. Total do pedido:{" "}
                            <strong>{formatCurrency(aplicacao.totalNovo ?? 0)}</strong> (não mudou).
                          </p>
                          {avisoCce ? <p className="mt-2 font-semibold">{avisoCce}</p> : null}
                        </div>
                      ) : aplicacao?.success ? (
                        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                          <p className="font-semibold">
                            Frete atualizado{aplicacao.idempotente ? " (já estava aplicado)" : ""}
                          </p>
                          <p className="mt-1">
                            {aplicacao.transportadora}
                            {aplicacao.servico ? ` · ${aplicacao.servico}` : ""} —{" "}
                            {formatCurrency(aplicacao.freteAnterior ?? 0)} → <strong>{formatCurrency(aplicacao.freteNovo ?? 0)}</strong>{" "}
                            ({(aplicacao.diferenca ?? 0) < 0 ? "−" : ""}
                            {formatCurrency(Math.abs(aplicacao.diferenca ?? 0))})
                          </p>
                          <p>
                            Total do pedido: {formatCurrency(aplicacao.totalAnterior ?? 0)} →{" "}
                            <strong>{formatCurrency(aplicacao.totalNovo ?? 0)}</strong>
                          </p>
                          <p className="mt-2 font-semibold">
                            A diferença de {formatCurrency(Math.abs(aplicacao.diferenca ?? 0))} ainda NÃO foi lançada na
                            conta do cliente. Registrado na timeline do pedido.
                          </p>
                          <p className="mt-1">
                            A liberação foi consumida. Uma nova recotação deste pedido depende de nova liberação.
                          </p>
                        </div>
                      ) : (
                        <p className="text-xs font-semibold text-slate-500">
                          Aplicar grava o frete novo na proposta e move o total pelo mesmo valor. A diferença NÃO vai
                          para a conta do cliente nesta fase.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
              {/* CORREIOS: codigo de rastreio, como sempre. TRANSPORTADORA e MOTOBOY: o
                  "Conhecimento", que costuma ser conhecido so depois do despacho e por isso
                  tambem se salva e corrige em "Editar dados de expedicao". Mesmo campo
                  (`expedicoes.codigo_rastreamento`); so Correios e rastreado
                  (lib/conhecimento). Valor ja gravado NAO e apagado ao trocar o tipo. */}
              {campoCodigoVisivel(tipoFrete) && (
              <div>
                <label className={labelClass}>{rotuloDoCampoCodigo(tipoFrete)}</label>
                <input
                  value={codigoRastreamento}
                  onChange={(e) => setCodigoRastreamento(e.target.value)}
                  placeholder={ehConhecimento(tipoFrete) ? "Número do conhecimento da transportadora" : "Ex.: AD173823345BR — ou gere pelos Correios na Fase 4"}
                  className={inputClass}
                />
              </div>
              )}
              {/* Prepostagem é sempre CIF: sai pelo cartão de postagem da
                  empresa. A modalidade entra na condição de propósito, para um
                  pedido legado marcado FOB nunca reabrir o botão. */}
              {modalidade === "CIF" && pedido.cifTransportadoraComPrepostagemViva && (
                <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
                  {AVISO_PREPOSTAGEM_VIVA_COM_TRANSPORTADORA}
                  {pedido.transportadoraNome ? ` (${pedido.transportadoraNome}).` : "."}
                </p>
              )}
              {modalidade === "CIF" && tipoFrete === "CORREIOS" && correiosOk && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={gerandoPrepostagem || salvando || faltantes.length > 0 || travaFreteBloqueia}
                      onClick={() => pedirPrepostagem("SEDEX")}
                      className="rounded-2xl bg-[#0f9f9a] px-4 py-2 text-xs font-bold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {gerandoPrepostagem ? "Gerando..." : "Gerar prepostagem SEDEX"}
                    </button>
                    <button
                      type="button"
                      disabled={gerandoPrepostagem || salvando || faltantes.length > 0 || travaFreteBloqueia}
                      onClick={() => pedirPrepostagem("PAC")}
                      className="rounded-2xl border border-[#0f9f9a] px-4 py-2 text-xs font-bold text-[#0f9f9a] transition hover:bg-teal-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      PAC
                    </button>
                  </div>
                  {/* Mesma ordem do rodapé: o que falta primeiro, divergência depois. */}
                  {faltantes.length > 0 ? (
                    <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
                      Falta informar {frasearFaltantes(faltantes)}. Emitir prepostagem é contratar transporte — o mesmo
                      que o &quot;Confirmar despacho&quot; exige vale aqui.
                    </p>
                  ) : travaFreteBloqueia ? (
                    <p className="text-xs font-medium text-rose-700 dark:text-rose-400">
                      Bloqueado: {mensagemTravaFrete} A prepostagem segue a mesma regra do despacho.
                    </p>
                  ) : null}
                </div>
              )}
              {/* AZUL (09/12/2026): no lugar da prepostagem, quando a transportadora do
                  despacho e a do cadastro 808. Opcional, como a prepostagem. */}
              {secaoAzul.secao === "aviso" && (
                <p className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                  {secaoAzul.aviso}
                </p>
              )}
              {secaoAzul.secao === "emitir" && (
                <AzulSecaoDespacho
                  idInt={pedido.idInt}
                  awb={awbAzulVigente}
                  status={awbAzulDaSessao ? "EMITIDA" : exp?.azulStatus ?? null}
                  awbCancelada={!awbAzulDaSessao && exp?.azulStatus === "CANCELADA" ? exp?.azulAwb ?? null : null}
                  motivoCancelamento={exp?.azulCanceladaMotivo ?? null}
                  motivoBloqueioExterno={motivoBloqueioAzul}
                  freteServico={pedido.freteServico}
                  ocupado={salvando || emitindoEtiqueta || gerandoPrepostagem}
                  salvarAntes={salvarAntesDaAzul}
                  onEmitida={(awb, ambiente, rastreio) => {
                    setAwbAzulDaSessao(awb);
                    // O rastreio da tela acompanha o gravado: sem isto, o "Confirmar despacho"
                    // regravaria o campo vazio por cima da AWB.
                    if (rastreio?.decisao === "gravar" || rastreio?.decisao === "falhou") {
                      // Falhou no banco: o campo ja vem preenchido e o Confirmar despacho grava.
                      setCodigoRastreamento(rastreio.texto ?? textoConhecimentoAzul(awb, null));
                    }
                    const nota =
                      rastreio?.decisao === "manter"
                        ? ` O conhecimento já gravado (${rastreio.atual}) foi mantido.`
                        : rastreio?.decisao === "falhou"
                          ? " A AWB ainda não foi gravada como conhecimento: ela já está no campo Conhecimento e vai junto no Confirmar despacho."
                          : " Gravada como conhecimento do pedido.";
                    showToast({
                      type: "success",
                      title: "AWB Azul emitida",
                      description: `AWB ${awb}${ambiente === "sandbox" ? " (teste — sandbox)" : ""}.${nota}`
                    });
                  }}
                />
              )}

            </>
          )}

          {/* Divergência com o orçamento: informa, não trava. A proposta não é
              reescrita — o despacho tem a palavra final sobre o que saiu. Fica
              logo abaixo do transporte, que é o que ela compara. */}
          {(modalidadeDivergente || transportadoraDivergente) && (
            <div className="rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-200">
              <p className="font-bold">Diferente do que o orçamento declarou</p>
              <ul className="mt-1.5 space-y-0.5">
                {modalidadeDivergente && pedido.modalidadeOrcamento !== null && (
                  <li>
                    Modalidade: orçamento <strong>{LABEL_MODALIDADE[pedido.modalidadeOrcamento]}</strong> · despacho{" "}
                    <strong>{modalidade !== null ? LABEL_MODALIDADE[modalidade] : "—"}</strong>
                  </li>
                )}
                {transportadoraDivergente && (
                  <li>
                    Transportadora: orçamento <strong>{nomeTransportadoraOrcamento}</strong> · despacho{" "}
                    <strong>{nomeTransportadoraParaGravar || "—"}</strong>
                  </li>
                )}
              </ul>
              <p className="mt-1.5 text-xs">
                Vale o que você declarar aqui. O orçamento não é alterado — a diferença fica registrada nas duas pontas.
              </p>
            </div>
          )}

          {/* OS CAMPOS QUE VAO NA ETIQUETA, na ordem do papel (04/09/2026):
              NF, peso, volumes e tipo numa linha; observacao embaixo. Cada um
              reflete na previa acima na hora — sem salvar, sem recarregar. */}
          <div className="grid gap-3 sm:grid-cols-[1.15fr_1fr_0.8fr_1fr]">
            <div>
              <label className={labelClass}>Nº da nota fiscal</label>
              <input
                // `?? ""` só para o TS: `temNotaAutorizada` já exige `nfNumero`
                // preenchido, mas ele não narrowa através do ternário.
                value={temNotaAutorizada ? pedido.nfNumero ?? "" : nfNumeroManual}
                onChange={(e) => setNfNumeroManual(e.target.value)}
                readOnly={temNotaAutorizada}
                placeholder={temNotaAutorizada ? "" : "Sem nota — digite se houver"}
                className={inputClass}
                style={temNotaAutorizada ? { background: "var(--card-hover)", color: "var(--muted)" } : undefined}
              />
              {temNotaAutorizada ? (
                <p className="mt-1 text-[11px]" style={{ color: "var(--muted-subtle)" }}>
                  Vem da nota emitida — não é editável aqui.
                </p>
              ) : null}
            </div>
            <div>
              <label className={labelClass}>Peso aferido (kg)</label>
              <input value={pesoKg} onChange={(e) => setPesoKg(e.target.value)} inputMode="decimal" placeholder="ex.: 12,4" className={inputClass} />
              {/* O previsto saiu do placeholder: com o campo nascendo
                  preenchido, o placeholder nunca mais apareceria — e e
                  justamente agora que o expedidor precisa comparar os dois. */}
              {pedido.pesoKg !== null ? (
                <p className="mt-1 text-[11px] text-slate-500">
                  Previsto: <strong>{pedido.pesoKg.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kg</strong>
                  {pedido.pesoOrigem ? ` (${pedido.pesoOrigem})` : ""}
                  {pedido.pesoRealSetoresKg !== null
                    ? ` · medido nos setores: ${pedido.pesoRealSetoresKg.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kg`
                    : ""}
                </p>
              ) : null}
              {pedido.setoresSemPesoReal > 0 ? (
                <p className="mt-1 text-[11px] font-medium text-amber-700">
                  {pedido.setoresSemPesoReal} setor(es) sem peso na Revisao — a soma esta incompleta, confira na balanca.
                </p>
              ) : null}
            </div>
            <div>
              <label className={labelClass}>Qtd. volumes</label>
              <input value={qtdVolumes} onChange={(e) => setQtdVolumes(e.target.value)} inputMode="numeric" className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Tipo de volume</label>
              <select value={tipoVolume} onChange={(e) => setTipoVolume(e.target.value)} className={inputClass}>
                {TIPOS_VOLUME.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
          </div>

          {/* OS DOIS CAMPOS DA ETIQUETA (02/09/2026).

              A "Observação logística (interna)" que ficava logo acima SAIU da
              tela: dois campos de observação confundiam o expedidor, e só um
              deles chegava a algum lugar — o outro gravava em `expedicoes.obs`
              e não era impresso em documento nenhum.

              A COLUNA CONTINUA NO BANCO, com o que já estava gravado. O modal
              simplesmente parou de enviá-la: `despachar` e `salvarDadosExpedicao`
              só escrevem o que recebem, então não há como apagar o que existe. */}
          <div>
            <label className={labelClass}>Observações (vão na etiqueta)</label>
            <textarea
              value={obsEtiqueta}
              onChange={(e) => setObsEtiqueta(e.target.value)}
              rows={3}
              placeholder="Ex.: PRODUTO FRÁGIL, RETIRA NO AEROPORTO ATÉ SEXTA"
              className={inputClass}
            />
          </div>

          {/* ETIQUETA (01/09/2026): saiu do menu de acoes da lista e passou a
              viver aqui, junto do despacho que ela documenta.

              So habilita com os campos minimos preenchidos — os MESMOS que o
              "Confirmar despacho" exige, por `camposMinimosDespacho`. Antes
              dava para imprimir o rotulo de um envio que ninguem tinha
              terminado de declarar: peso, volumes, transportadora e endereco
              em branco, e a etiqueta saindo assim mesmo.

              Em modo EDICAO `faltantes` e sempre vazio, entao o botao nasce
              habilitado — e por aqui que se reimprime a etiqueta de um pedido
              ja despachado.

              O rotulo do botao vem da propria regra de escolha do modelo, e e
              ele que avisa quando os Correios ainda nao tem prepostagem.

              LARGURA TOTAL, ABAIXO DOS CAMPOS (04/09/2026): e a acao que fecha
              o preenchimento da etiqueta, e desde esta data ela SALVA o
              formulario antes de abrir o PDF (ver `handleEmitirEtiqueta`). */}
          <div className="space-y-2">
            <button
              type="button"
              disabled={emitindoEtiqueta || salvando || acaoEtiqueta.bloqueada || faltantes.length > 0}
              onClick={() => void handleEmitirEtiqueta()}
              className="w-full rounded-2xl border-2 border-sky-400 bg-sky-100 py-4 text-lg font-bold uppercase tracking-wide text-sky-700 transition hover:bg-sky-200 disabled:cursor-not-allowed disabled:opacity-50 dark:border-sky-700 dark:bg-sky-950/40 dark:text-sky-300 dark:hover:bg-sky-950/60"
            >
              {emitindoEtiqueta ? "Salvando e abrindo..." : acaoEtiqueta.label}
            </button>
            {acaoEtiqueta.modelo === "AZUL" ? (
              <button
                type="button"
                disabled={abrindoMinuta || salvando}
                onClick={() => void handleMinutaAzul()}
                className="w-full rounded-2xl border-2 border-sky-400 bg-white py-3 text-base font-bold uppercase tracking-wide text-sky-700 transition hover:bg-sky-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-sky-700 dark:bg-slate-900 dark:text-sky-300 dark:hover:bg-sky-950/40"
              >
                {abrindoMinuta ? "Abrindo..." : "Minuta Azul"}
              </button>
            ) : null}
            {faltantes.length > 0 ? (
              <p className="text-center text-xs font-medium text-amber-700 dark:text-amber-400">
                Falta informar {frasearFaltantes(faltantes)} para emitir a etiqueta.
              </p>
            ) : acaoEtiqueta.bloqueada ? (
              <p className="text-center text-xs font-medium text-amber-700 dark:text-amber-400">
                O rótulo oficial dos Correios só existe depois da prepostagem — gere-a acima.
              </p>
            ) : null}
          </div>

          {precisaAvisoNf && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
              <p className="flex items-center gap-2 font-bold">
                <AlertTriangle className="h-4 w-4" /> Este pedido NÃO tem NF-e autorizada.
              </p>
              <label className="mt-2 flex items-center gap-2 font-semibold">
                <input type="checkbox" checked={confirmaSemNf} onChange={(e) => setConfirmaSemNf(e.target.checked)} className="h-4 w-4" />
                Despachar mesmo assim (há justificativa: remessa sem NF, retirada, etc.)
              </label>
            </div>
          )}
        </div>

        {/* PEDIDO COMPLEMENTAR (docs/business/PEDIDO-COMPLEMENTAR.md). */}
        {!modoEdicao && pedido.pedidoPrincipal ? (
          <div
            className={
              esteComplementoNaoPago
                ? "mx-5 mb-1 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-200"
                : "mx-5 mb-1 rounded-2xl border border-sky-200 bg-sky-50 p-3 text-xs text-sky-900 dark:border-sky-900/40 dark:bg-sky-950/30 dark:text-sky-200"
            }
          >
            <p className="font-semibold">Complemento do #{pedido.pedidoPrincipal.idInt}</p>
            <p className="mt-1">O despacho é feito pelo pedido principal, e os dois saem juntos.</p>
            {esteComplementoNaoPago ? (
              <>
                <p className="mt-1">
                  <strong>
                    Sem pagamento integral
                    {esteComplementoNaoPago.valorPago !== undefined && esteComplementoNaoPago.valorTotal !== undefined
                      ? ` (pago ${formatCurrency(esteComplementoNaoPago.valorPago)} de ${formatCurrency(esteComplementoNaoPago.valorTotal)})`
                      : ""}
                    : bloqueia o despacho
                  </strong>
                </p>
                {controleDesvincularSeparado}
              </>
            ) : null}
          </div>
        ) : null}
        {!modoEdicao && pedido.complementos.length > 0 ? (
          <div
            className={
              complementosBloqueantes.length > 0
                ? "mx-5 mb-1 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-200"
                : "mx-5 mb-1 rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900 dark:border-emerald-900/40 dark:bg-emerald-950/30 dark:text-emerald-200"
            }
          >
            <p className="font-semibold">Pedido complementar do mesmo evento</p>
            <ul className="mt-1 space-y-0.5">
              {pedido.complementos.map((c) => {
                const naoPago = complementosNaoPagos.find((n) => n.idInt === c.idInt);
                return (
                  <li key={c.idInt}>
                    #{c.idInt} —{" "}
                    {!c.prontoParaSair ? (
                      <strong>ainda em {c.statusInterno || "sem status"}: bloqueia o despacho</strong>
                    ) : naoPago ? (
                      <strong>
                        em EXPEDICAO sem pagamento integral
                        {naoPago.valorPago !== undefined && naoPago.valorTotal !== undefined
                          ? ` (pago ${formatCurrency(naoPago.valorPago)} de ${formatCurrency(naoPago.valorTotal)})`
                          : ""}
                        : bloqueia o despacho
                      </strong>
                    ) : (
                      <strong>em EXPEDICAO, sai junto</strong>
                    )}
                  </li>
                );
              })}
            </ul>
            {complementosBloqueantes.length > 0 ? controleDesvincularSeparado : null}
          </div>
        ) : null}

        {saldoBloqueia ? (
          <div className="mx-5 mb-1 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-200">
            <p className="font-semibold">Saldo a receber neste pedido</p>
            <p className="mt-1">{mensagemDoSaldo(saldoDespacho)}</p>
          </div>
        ) : null}
        {avaliaTrava &&
          trava &&
          (bloqueioRetiradaAdm ||
            trava.situacao === "PRECISA_RECOTAR" ||
            trava.situacao === "DENTRO_DO_LIMITE" ||
            trava.situacao === "ACIMA_DO_LIMITE" ||
            trava.situacao === "LIBERADO_ADM") && (
            <div
              className={
                travaFreteBloqueia
                  ? "mx-5 mb-1 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-200"
                  : trava.situacao === "LIBERADO_ADM"
                    ? "mx-5 mb-1 rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900 dark:border-emerald-900/40 dark:bg-emerald-950/30 dark:text-emerald-200"
                    : "mx-5 mb-1 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-200"
              }
            >
              <p className="font-semibold">
                {bloqueioRetiradaAdm
                  ? "⛔ Retirada no balcão: precisa da liberação de um ADM"
                  : trava.situacao === "PRECISA_RECOTAR"
                  ? "⛔ Recote o frete antes de despachar"
                  : trava.situacao === "ACIMA_DO_LIMITE"
                    ? "⛔ Recotação acima do limite de R$ 4,00"
                    : trava.situacao === "LIBERADO_ADM"
                      ? `🔓 Despacho liberado${trava.liberacao?.liberado_por_nome ? ` por ${trava.liberacao.liberado_por_nome}` : ""}`
                      : "⚠ Recotação dentro do limite de R$ 4,00"}
              </p>
              {bloqueioRetiradaAdm ? (
                <p className="mt-1" data-retirada-adm-bloqueio>
                  {MENSAGEM_RETIRADA_PRECISA_LIBERAR} O frete e o total da proposta não mudam.
                </p>
              ) : trava.situacao === "PRECISA_RECOTAR" && trava.exige_recotacao ? (
                <p className="mt-1" data-exige-recotacao>
                  O CEP de entrega não é o CEP cotado. Recote o frete (bloco &quot;Recotar frete&quot;) para o CEP de
                  entrega. A liberação de ADM não dispensa a recotação: ela só libera o valor a mais, depois de recotar.
                </p>
              ) : trava.situacao === "PRECISA_RECOTAR" && trava.cep_mudou && trava.mensagem ? (
                <p className="mt-1">{trava.mensagem}</p>
              ) : trava.situacao === "PRECISA_RECOTAR" ? (
                <p className="mt-1">
                  O endereço de entrega ou o transporte não são os que foram cotados. Recote o frete (bloco &quot;Recotar
                  frete&quot;) para medir a diferença: até R$ 4,00 acima do frete da proposta, o despacho segue.
                </p>
              ) : trava.valor_recotado !== undefined ? (
                <p className="mt-1">
                  Recotado{trava.opcao?.transportadora ? ` (${trava.opcao.transportadora})` : ""}:{" "}
                  <strong>{formatCurrency(trava.valor_recotado)}</strong>, contra{" "}
                  <strong>{formatCurrency(trava.frete_proposta ?? 0)}</strong> na proposta —{" "}
                  <strong>
                    {(trava.diferenca ?? 0) > 0 ? "+" : ""}
                    {formatCurrency(trava.diferenca ?? 0)}
                  </strong>
                  . O frete e o total da proposta não mudam.
                </p>
              ) : null}
              {trava.situacao === "LIBERADO_ADM" && trava.liberacao ? (
                <p className="mt-1">
                  Motivo: {trava.liberacao.motivo}. Vale para um despacho.
                  {podeLiberarDespacho ? (
                    <button
                      type="button"
                      onClick={() => void handleRevogarDespacho()}
                      disabled={liberandoDespacho}
                      className="ml-2 font-semibold underline underline-offset-2 disabled:opacity-50"
                    >
                      Cancelar liberação
                    </button>
                  ) : null}
                </p>
              ) : null}
              {travaFreteBloqueia && acaoAdm === "CANCELAR_ANTERIOR" ? (
                <p className="mt-2">
                  A liberação dada antes da recotação não vale para este CEP.
                  {podeLiberarDespacho ? (
                    <button
                      type="button"
                      onClick={() => void handleRevogarDespacho()}
                      disabled={liberandoDespacho}
                      className="ml-2 font-semibold underline underline-offset-2 disabled:opacity-50"
                    >
                      Cancelar liberação
                    </button>
                  ) : (
                    " Peça a um ADM da Expedição para cancelar e liberar de novo."
                  )}
                </p>
              ) : null}
              {travaFreteBloqueia && acaoAdm === "LIBERAR" ? (
                podeLiberarDespacho ? (
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <input
                      value={motivoLiberacaoDespacho}
                      onChange={(e) => setMotivoLiberacaoDespacho(e.target.value)}
                      placeholder="Motivo da liberação (obrigatório)"
                      aria-label="Motivo da liberação do despacho"
                      className="min-w-[16rem] flex-1 rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs text-slate-800 dark:border-rose-900/40 dark:bg-slate-900 dark:text-slate-100"
                    />
                    <button
                      type="button"
                      onClick={() => void handleLiberarDespacho()}
                      disabled={liberandoDespacho}
                      className="rounded-xl bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-800 disabled:opacity-50"
                    >
                      {liberandoDespacho ? "Liberando..." : "Liberar despacho (ADM)"}
                    </button>
                  </div>
                ) : (
                  <p className="mt-2">Só um ADM da Expedição pode liberar o despacho com essa diferença.</p>
                )
              ) : null}
            </div>
          )}

        {divergencia.temAviso && !modoEdicao && (
          <div className="mx-5 mb-1 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-200">
            {/* Faixa que SO INFORMA. Quem trava o despacho e o painel da trava de
                frete acima, com o veredito do banco (24/09/2026). */}
            <p className="font-semibold">⚠ O frete cobrado pode não refletir este envio</p>
            {divergencia.transporteMudou && (
              <p className="mt-1">
                Transporte: cotado como <strong>{labelTipoFrete(divergencia.transporteReferencia!)}</strong>, despacho
                como <strong>{labelTipoFrete(tipoFrete)}</strong>.
              </p>
            )}
            {divergencia.pesoExcedeuMargem && (
              <p className="mt-1">
                Peso: {((divergencia.peso.pesoCotadoGramas ?? 0) / 1000).toFixed(2)} kg cotados contra{" "}
                {(divergencia.peso.pesoAtualGramas / 1000).toFixed(2)} kg no despacho —{" "}
                <strong>{((divergencia.percentualAcimaDoCotado ?? 0) * 100).toFixed(1)}% acima</strong> (a tolerância é{" "}
                {((divergencia.toleranciaGramas ?? 0) / 1000).toFixed(2)} kg — 200 g ou 5%, o que for maior).
              </p>
            )}
            {divergencia.cepMudou && (
              <p className="mt-1">
                Destino: cotado para o CEP {formatarCep(divergencia.cepCotado)}, despacho para{" "}
                {formatarCep(divergencia.cepDespacho)}.
              </p>
            )}
            <p className="mt-2">
              {divergencia.pesoExcedeuMargem ? (
                <>
                  {/* PALIATIVO 26/08/2026: peso divergente avisa e NAO trava.
                      Rever quando existir o fluxo de abono ou de cobranca da
                      diferenca — ver `divergencia-frete-despacho.ts`. */}
                  O frete da proposta (<strong>{formatCurrency(pedido.freteValor ?? 0)}</strong>) foi calculado para um
                  peso menor e <strong>pode estar defasado</strong>. O despacho segue liberado: por ora não há como
                  cobrar nem abonar a diferença, e segurar o pedido não resolveria — recotar só aceita o que barateia.
                </>
              ) : (
                <>
                  O valor na proposta continua <strong>{formatCurrency(pedido.freteValor ?? 0)}</strong> — despachar não
                  o altera.
                </>
              )}
            </p>
          </div>
        )}

        {!modoEdicao && podeAvisarCliente && (resultadoAviso ? (
          <ResultadoAvisoNoDespacho resultado={resultadoAviso} />
        ) : (
          <CaixaAvisoNoDespacho aviso={avisoCliente} ocupado={salvando || avisando} />
        ))}

        {resultadoAviso ? (
          <div className="flex items-center justify-end gap-3 border-t border-slate-100 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-900/60">
            <button type="button" onClick={onDone} className="rounded-2xl bg-[#0b2f4a] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#123f61]">
              Fechar
            </button>
          </div>
        ) : (
        <div className="flex items-center justify-end gap-3 border-t border-slate-100 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-900/60">
          <button type="button" onClick={() => fecharComLembrete(onClose)} disabled={salvando || avisando} className="rounded-2xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
            Cancelar
          </button>
          {!modoEdicao && (
            <button
              type="button"
              onClick={() => void handleSalvarRascunho()}
              // A retirada do ADM so se grava no despacho, com a liberacao (lib/retirada-adm).
              disabled={salvando || avisando || retiradaAdmMarcada}
              title={retiradaAdmMarcada ? "A retirada no balcão só é gravada no despacho, com a liberação de um ADM." : undefined}
              className="rounded-2xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
            >
              Salvar sem despachar
            </button>
          )}
          {faltamParaSalvar ? (
            <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
              Falta informar {frasearFaltantes(faltantes)}
            </span>
          ) : travaBloqueia ? (
            <span className="text-xs font-medium text-rose-700 dark:text-rose-400">
              Bloqueado: {mensagemTrava}
            </span>
          ) : null}
          <button type="button" onClick={() => void handleConfirmar()} disabled={salvando || avisando || faltamParaSalvar || travaBloqueia || bloqueioPorComplemento || avaliacaoTelefone.bloqueia} title={avaliacaoTelefone.bloqueia ? "Corrija o telefone do destinatário" : undefined} className="rounded-2xl bg-[#0b2f4a] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#123f61] disabled:cursor-not-allowed disabled:opacity-50">
            {avisando ? "Enviando aviso..." : salvando ? "Salvando..." : modoEdicao ? "Salvar dados" : tipoEntrega === "RETIRADA" ? "Confirmar: aguardando retirada" : "Confirmar despacho"}
          </button>
        </div>
        )}
      </div>
    </div>

    {confirmarRegeracao ? (
      <ConfirmarAcaoModal
        titulo="Gerar outra prepostagem?"
        descricao={`Este pedido ja tem prepostagem nos Correios. Gerar a ${confirmarRegeracao} nao cancela a atual — o cancelamento continua sendo feito por voce no portal dos Correios.`}
        detalhe={
          <span className="flex flex-col gap-1.5">
            <span>
              Passa a ser a anterior:{" "}
              <span className="select-all font-mono font-bold">{prepostagemCorreios}</span>
            </span>
            {anteriorDoDialogo ? (
              <span>
                Sai do registro para sempre:{" "}
                <span className="select-all font-mono font-bold">{anteriorDoDialogo}</span> — copie agora se ainda
                precisar cancelar este objeto no portal.
              </span>
            ) : (
              <span>Nenhum registro anterior sera perdido: esta e a primeira substituicao.</span>
            )}
          </span>
        }
        rotuloConfirmar={`Gerar ${confirmarRegeracao}`}
        salvando={gerandoPrepostagem}
        onConfirmar={() => {
          const servico = confirmarRegeracao;
          setConfirmarRegeracao(null);
          // O codigo que o dialogo mostrou: o servidor compara com o gravado e recusa se mudou.
          void handleGerarPrepostagem(servico, prepostagemCorreios);
        }}
        onClose={() => setConfirmarRegeracao(null)}
      />
    ) : null}
    {confirmarSubsidio ? (
      <ConfirmarAcaoModal
        titulo="Frete subsidiado"
        descricao={mensagemFreteSubsidiado(confirmarSubsidio.valorAtual, confirmarSubsidio.opcao.valor)}
        detalhe="Cancelar não grava nada."
        rotuloConfirmar="Regravar frete"
        salvando={aplicandoId !== null}
        onConfirmar={() => {
          const { opcao } = confirmarSubsidio;
          const chave = chavesPorOpcao[opcao.id];
          setConfirmarSubsidio(null);
          if (!chave) {
            setErroAplicacao("Recote antes de aplicar.");
            return;
          }
          void gravarAplicacao(opcao, chave);
        }}
        onClose={() => setConfirmarSubsidio(null)}
      />
    ) : null}
    {abonoEscolhido ? (
      <ConfirmarAbonoModal
        modo={modoTroca}
        transportadora={abonoEscolhido.transportadora}
        servico={abonoEscolhido.servico}
        valorOpcao={abonoEscolhido.valor}
        freteAtual={recotacao?.freteAtual ?? pedido.freteValor ?? 0}
        temNotaAutorizada={pedido.nfStatus === "AUTORIZADA"}
        salvando={aplicandoId !== null}
        onConfirmar={(motivo, tipoCobranca) => void gravarAbono(abonoEscolhido, motivo, tipoCobranca)}
        onClose={() => setAbonoEscolhido(null)}
      />
    ) : null}
    </>
  );
}
