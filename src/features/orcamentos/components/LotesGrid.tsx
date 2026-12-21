"use client";

/**
 * Lista rápida dos lotes de um item: colar a lista do cliente, digitar, e o
 * banco acompanha.
 *
 * POR QUE ELA EXISTE
 *   Montar um pedido de 20 lotes pela pilha de cards custa 4 idas ao servidor
 *   e a reabertura do formulário por lote — medido em produção: 3min42s para
 *   13 lotes, 18,5 s cada. E como cada lote é validado contra a quantidade do
 *   item já gravada, distribuir uma lista nova obrigava a ir antes à aba
 *   Orçamento aumentar a quantidade, voltar, e repetir a cada ajuste.
 *
 * A REGRA QUE ELA INVERTE
 *   Aqui a lista manda: a quantidade do item passa a ser a soma dos lotes,
 *   gravada junto, numa chamada só (POST /api/pedidos/lotes-em-massa). Por
 *   isso a grade não tem trava de saldo nem corta número digitado — não existe
 *   saldo a estourar quando o item acompanha a soma.
 *
 * OS CAMPOS SÃO OS DO CARD (23/09/2026), NUMA LINHA POR LOTE (24/09/2026)
 *   Cada lote é editado com `ModeloCampos` — o mesmo bloco de campos, ordem e
 *   regras de exibição do modo cards. Na grade os campos não têm rótulo: há
 *   UM cabeçalho por produto (`CabecalhoDaLista`), e cada lote é uma linha
 *   só — células no grid de `colunasDaLista`, o status da arte e os botões
 *   de duplicar e excluir. O número do modelo vai dentro do campo Modelo. A
 *   janela de amostra (`AmostraDoModelo`, frente e verso lado a lado) só
 *   aparece com o botão "Amostras" do produto ligado (`amostrasVisiveis`).
 *   O que continua sendo só da grade: colar a lista, Enter criar a próxima
 *   linha, "+ N linhas", os modos de numeração e a soma que manda na
 *   quantidade do item. Gravar não fecha a grade: sair dela é "Ver como
 *   cards", e ela já abre aberta ao entrar na aba.
 *   Item de prateleira (24/09/2026): só Qtd e Cor papel, sem janela de
 *   amostra — a regra vive em `ModeloCampos` (`modo="lista"`). O nome do
 *   lote, que não tem campo ali, é o do produto (`nomeDoLote`).
 *
 * GRAVA UMA VEZ SÓ, EM "GRAVAR LOTE" (25/09/2026)
 *   O salvamento automático saiu (23/09 a 25/09). Gravando a cada campo, a
 *   primeira linha preenchida de uma grade de 10 já disparava a confirmação de
 *   redução (soma 2 x item 10), cada gravação recotava o frete, e a linha
 *   gravada enquanto outra ficava completa perdia o id e era inserida de novo.
 *   Agora o usuário monta a grade inteira e grava uma vez: a rota compara a
 *   soma com a quantidade do item, pede a confirmação se faltar, grava e
 *   recalcula o que precisar, uma vez. Com alteração não gravada, sair da aba,
 *   ir para os cards ou fechar a página pergunta antes (`onAlteracoesNaoGravadas`).
 *   Em proposta com cobrança nada muda: a grade espelha no formulário e grava
 *   pelo Salvar da proposta (`onPendente`).
 *   Os ids das linhas novas saem das chaves ENVIADAS (`chavesNovas`), nunca de
 *   uma recontagem da tela depois da resposta — era isso que duplicava lote.
 *   A rota é a da grade, não o caminho do card (`criarModelo` /
 *   `atualizarModeloParcial`): aquele valida cada lote contra o saldo do item,
 *   que é justamente a regra que a lista inverte.
 *
 *   O que segura a gravação:
 *     - linha NOVA sem os obrigatórios (nome, Qtd, cor quando o produto a
 *       imprime) fica de fora do envio, e não conta na soma;
 *     - linha que JÁ EXISTE no banco e ficou incompleta segura o envio inteiro:
 *       mandar sem ela faria a rota calcular a quantidade do item sem um lote
 *       que continua lá; mandar com ela seria recusado;
 *   A quantidade do item só é regravada quando a soma mudou de fato — a rota
 *   compara antes de escrever; cor, bloco e numerador não mexem nela.
 *
 * O "SALVAR ALTERAÇÕES" DA PROPOSTA TAMBÉM GRAVA (01/10/2026)
 *   O botão flutuante salvava a proposta e recarregava a página sem olhar para
 *   a grade: o que estava só nela se perdia. Agora a página fala com cada grade
 *   por `onRegistrar` (`GradeDeLotesApi`): pergunta se há linha que não pode ser
 *   gravada (e nesse caso não salva nem recarrega nada, mostrando o motivo) e,
 *   sem cobrança, manda gravar pela MESMA rota do "Gravar lote" antes de salvar
 *   a proposta. Linha nova em que ninguém mexeu não segura nada.
 *
 * O CHECKLIST DO BOLETIM (Etapa 6b)
 *   Coluna de campo que o produto não tem marcado em `produto_boletim_campos`
 *   não aparece, e lote NOVO não recebe valor nela — nem a cor do produto, nem
 *   o "Sequencial" que o numerador do cadastro sugeriria, nem a faixa. Lote que
 *   já existe segue com o que tem: a grade devolve o valor intacto e a rota
 *   tira a coluna do UPDATE. A mesma regra do formulário do PCP, em
 *   lib/checklist-lote; produto sem checklist fica como sempre foi.
 *
 * MAPA TEATRO (03/10/2026)
 *   O botão ao lado do "Gravar lote" abre a lista de mapas de
 *   `producao_mapas_teatro`. Escolhido o mapa, entra uma linha por setor com
 *   cadeiras — nome do setor e quantidade de lugares — e a grade grava na hora,
 *   pela mesma rota: é o servidor que confere que o setor é do mapa e grava a
 *   revisão e o retrato. A linha só carrega os ids (mapa e setor); o vínculo
 *   nunca é por nome. Linha de mapa não entra nos modos de numeração, e pode
 *   ser gravada sem a cor do papel, que o usuário escolhe depois. Um produto
 *   usa um mapa só; em proposta com cobrança o botão fica desligado.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Copy, GripVertical, Plus, Trash2 } from "lucide-react";
import { moverNaLista } from "@/features/orcamentos/lib/ordem-dos-modelos";
import { useAppToast } from "@/components/common/AppToast";
import { StatusBadge } from "@/components/common/StatusBadge";
import { fetchComSessao, SessaoExpiradaError } from "@/lib/supabase/sessao";
import { interpretarColagem, somaQuantidades, type CorOpcao } from "@/features/orcamentos/services/lotes-colagem";
import { coresUsadasNosOutrosLotes } from "@/features/orcamentos/lib/cores-usadas-no-modelo";
import {
  avisoDoFimDivergente,
  derivarCamposNumeracao,
  divergenciaDoFim,
  fimDaGradeParaLote,
  loteSeguradoPeloNumerador,
  type ModeloNumeracaoCampos,
  type NumeracaoOpcao
} from "@/features/orcamentos/numeracao-modelo-utils";
import { aplicarNumeracao, type ModoNumeracao } from "@/features/orcamentos/services/lotes-numeracao";
import {
  anularColunasEscondidas,
  checklistVisivel,
  seletorDeCorTemOpcao,
  mostraCampo
} from "@/features/orcamentos/lib/checklist-lote";
import { listChecklistDeProdutos } from "@/features/produtos/services/produto-boletim-campos.service";
import {
  AmostraDoModelo,
  CabecalhoDaLista,
  colunasDaLista,
  getArteStatusTone,
  gridDaLista,
  ModeloCampos,
  modeloCompleto,
  type CorDoPapelOpcao
} from "@/features/orcamentos/components/ModeloCampos";
import type { PedidoModeloState } from "@/features/orcamentos/types";
import { versoDaLinhaNova } from "@/features/orcamentos/lib/verso-do-modelo";
import { MapaTeatroSeletor, type MapaTeatroEscolhido } from "@/features/orcamentos/components/MapaTeatroSeletor";

/** Teto para a criação em lote: acima disso é engano de digitação, não pedido. */
const MAX_LINHAS_DE_UMA_VEZ = 200;

export type LinhaLote = {
  /** `pedidos_modelos.id` quando a linha já existe no banco. */
  id?: number | null;
  nome_modelo: string;
  quantidade: number | "";
  padrao: string | null;
  /** Campos herdados que a grade devolve intactos quando o campo está escondido. */
  tipo_numeracao?: string | null;
  numeracao_inicio?: number | null;
  numeracao_fim?: number | null;
  verso_tipo?: string | null;
  bloco?: string | null;
  gabarito_operacional?: string | null;
  variacoes_texto?: string | null;
  /** Camarote (numerador tipo CAMAROTE): os mesmos três campos do card. */
  Q_CAM?: number | null;
  L_CAM?: number | null;
  C_INI?: number | null;
  /** Somente leitura na grade: alimentam a janela de amostra. */
  status_arte?: string;
  amostra_arte_base64?: string | null;
  verso_amostra_arte_base64?: string | null;
  /** Só na tela: cor colada que não casou com o cadastro. */
  corNaoReconhecida?: string | null;
  /** Mapa de Teatro: o mapa e o setor de onde a linha nasceu (vínculo por id). */
  mapa_teatro_id?: string | null;
  mapa_teatro_setor_id?: string | null;
  /** Só para exibir; quem grava o nome no retrato é o servidor. */
  mapa_teatro_nome?: string | null;
};

/**
 * A linha como a grade a guarda: `chave` é a identidade na tela, estável da
 * criação ao id do banco — é a key do React e o que casa a resposta da rota
 * com a linha nova. Índice como key faria o campo Bloco de uma linha herdar o
 * estado "Outro" da vizinha removida.
 */
type LinhaDaGrade = LinhaLote & { chave: string };

let contadorDeChaves = 0;
function novaChave(): string {
  contadorDeChaves += 1;
  return `lote_${Date.now()}_${contadorDeChaves}`;
}

/**
 * Como nasce um lote novo deste item: cor do papel e numerador vindos do
 * cadastro do produto, mais os defaults de verso e bloco.
 *
 * Quem monta isso é o PedidoModelosTab, num lugar só, e o mesmo objeto
 * alimenta o card "Adicionar modelo" e esta grade. Antes a grade criava linha
 * sem numerador, e o vendedor tinha que abrir lote por lote depois só para
 * escolher o que o cadastro já sabia.
 */
export type PadroesDeLote = {
  padrao: string | null;
  gabarito_operacional: string | null;
  tipo_numeracao: string;
  numeracao_inicio: number | null;
  verso_tipo: string;
  bloco: string;
};

/** Desfecho de uma gravação da grade, para quem a dispara de fora dela. */
export type ResultadoDaGravacao = { ok: true } | { ok: false; motivo: string };

/** O que o "Salvar alterações" da proposta precisa de cada grade. */
export type GradeDeLotesApi = {
  /** Linha mexida que não pode ser gravada como está, em palavras para o usuário; null = nenhuma. */
  impedimento: () => string | null;
  /** Sem cobrança: há alteração que só a rota da grade leva ao banco. */
  temNaoGravado: () => boolean;
  /** Sem cobrança: grava como o "Gravar lote". */
  gravar: () => Promise<ResultadoDaGravacao>;
};

type Lote = LinhaDaGrade;

/** O que a linha entrega ao `ModeloCampos`: os mesmos valores do card. */
function valoresDoCard(l: Lote) {
  return {
    nome_modelo: l.nome_modelo,
    quantidade: Number(l.quantidade) || 0,
    padrao: l.padrao ?? null,
    tipo_numeracao: l.tipo_numeracao ?? null,
    numeracao_inicio: l.numeracao_inicio ?? null,
    numeracao_fim: l.numeracao_fim ?? null,
    verso_tipo: l.verso_tipo ?? null,
    bloco: l.bloco ?? null,
    gabarito_operacional: l.gabarito_operacional ?? null,
    Q_CAM: l.Q_CAM ?? null,
    L_CAM: l.L_CAM ?? null,
    C_INI: l.C_INI ?? null
  };
}

export function LotesGrid({
  idInt,
  idProduto,
  item,
  itemPrateleira,
  linhasIniciais,
  cores,
  numeracoes,
  padroes,
  coresOpcoes,
  itemIdFormato,
  simplificado,
  autoSaveHabilitado,
  amostrasVisiveis,
  onGravado,
  onAmpliarArte,
  onPendente,
  onAlteracoesNaoGravadas,
  onRegistrar,
  reordenavel = false,
  onOrdemGravada
}: {
  idInt: number;
  /**
   * `produtos_proposta.id_produto` do item: é por ele que a grade lê o checklist
   * do boletim do produto. Nulo ou zero = sem produto de catálogo, sem regra.
   */
  idProduto: number | null;
  item: { id_produto_proposta_origem: number; nome: string; quantidade: number };
  /**
   * Produto de prateleira (`produtos_proposta.is_estoque`): vendido pronto, sem
   * arte e sem lote desenhado. O lote não tem nome próprio a inventar — o que
   * identifica a peça é o próprio produto, e é ele que a grade usa.
   */
  itemPrateleira: boolean;
  linhasIniciais: LinhaLote[];
  /** Cores do formato do item: a colagem casa a lista do cliente com elas. */
  cores: CorOpcao[];
  /** Cadastro de numerações: só para saber quantos números cada unidade consome (TICKET). */
  numeracoes: NumeracaoOpcao[];
  /** Com o que um lote novo deste item já nasce preenchido. */
  padroes: PadroesDeLote;
  /** Cadastro completo de cores, para os dropdowns do card (`ModeloCampos` filtra pelo formato). */
  coresOpcoes: CorDoPapelOpcao[];
  /** UUID do formato do item — o que o card usa para filtrar cor e numerador. */
  itemIdFormato: string | null;
  /** Proposta 100% de prateleira: só Cor papel, Qtd, Verso e Numerador, como no card. */
  simplificado: boolean;
  /**
   * Proposta com cobrança: sem auto-save. O botão "Fechar lote" continua sendo
   * o caminho de gravação de hoje — e a rota recusa a proposta cobrada, como
   * sempre recusou.
   */
  autoSaveHabilitado: boolean;
  /** Botão "Amostras" do produto: mostra a amostra da arte abaixo de cada lote. */
  amostrasVisiveis: boolean;
  /** Chamado depois de cada gravação: o pai espelha os lotes com os ids e, se a quantidade mudou, o item. */
  onGravado: (resultado: {
    qtdItem: number;
    qtdAnterior: number;
    freteMensagem: string | null;
    /** Lotes como ficaram no banco, com os ids — o pai precisa deles para nao duplicar no proximo salvamento. */
    lotes: Record<string, unknown>[];
  }) => void;
  /** A arte ampliada abre no mesmo modal do modo cards. */
  onAmpliarArte: (arte: { frente: string; verso: string | null; nome: string }) => void;
  /**
   * Proposta com cobrança (24/09/2026): a grade NÃO grava sozinha — a rota em
   * massa recusa proposta cobrada. Cada alteração vai para o formulário por
   * aqui (lotes, excluídos e a soma, que vira a quantidade do item) e é
   * gravada pelo Salvar da proposta, no caminho de proposta paga (editar-paga).
   * Ausente = sem cobrança, auto-save de sempre.
   */
  /** Sem cobrança: avisa o pai se há alteração não gravada (aviso ao sair da aba). */
  onAlteracoesNaoGravadas?: (naoGravadas: boolean) => void;
  onPendente?: (pendente: {
    lotes: Array<LinhaLote & { chave: string }>;
    removerIds: number[];
    soma: number;
  }) => void;
  /** A grade se apresenta ao Salvar da proposta (null ao desmontar). */
  onRegistrar?: (api: GradeDeLotesApi | null) => void;
  /**
   * Mostra a alça de arrastar (24/11/2026). A MESMA trava da edição dos lotes:
   * lista só para ver = sem alça. A rota `/api/pedidos/modelos-ordem` confere
   * de novo no servidor.
   */
  reordenavel?: boolean;
  /** A ordem nova foi gravada: os ids do produto, na ordem nova (o pai espelha). */
  onOrdemGravada?: (idsNaOrdem: number[]) => void;
}) {
  const { showToast } = useAppToast();

  /**
   * Checklist do boletim do produto. `null` enquanto não carregou E para
   * produto sem registro — nos dois casos a grade fica como sempre foi. Quem
   * garante a regra no banco é a rota; aqui é para a tela não oferecer nem
   * pré-preencher o que o produto não imprime.
   *
   * Declarado ANTES de `linhas`: o estado inicial das linhas chama
   * `novaLinha()`, que lê `visivel`.
   */
  const [camposDoProduto, setCamposDoProduto] = useState<string[] | null>(null);
  const visivel = useMemo(() => checklistVisivel(camposDoProduto), [camposDoProduto]);
  const mostraCor = mostraCampo(visivel, "cor");
  const mostraFaixa = mostraCampo(visivel, "numeracao_faixa");

  /**
   * AS LINHAS VIVEM NA REF, E O ESTADO ESPELHA A REF.
   *
   * A gravação roda em respostas assíncronas e em timers, que leem a versão
   * mais nova das linhas — não a que o render capturou. Todo mutador passa por
   * `mutar`, que escreve na ref e no estado na mesma chamada, então a fila de
   * gravação nunca manda uma lista velha. É o mesmo desenho do `latestModelo`
   * do card.
   */
  const [linhas, setLinhas] = useState<Lote[]>(() =>
    (linhasIniciais.length > 0 ? linhasIniciais : [novaLinhaAutomatica()]).map((l) => ({ ...l, chave: novaChave() }))
  );
  const linhasRef = useRef<Lote[]>(linhas);
  const removidosRef = useRef<number[]>([]);
  /**
   * Chaves das linhas em que o usuário mexeu (digitou, colou, duplicou). Linha
   * fora daqui — a automática, as do "+ N linhas", o lote antigo intocado — não
   * tem nada digitado a perder; linha daqui que não esteja completa segura o
   * Salvar da proposta.
   */
  const tocadasRef = useRef<Set<string>>(new Set());
  /**
   * MODELO NOVO NASCE EM "CADA MODELO COMEÇA DO 1" (30/09/2026, decisão do dono).
   * Item sem lote abre com o modo marcado, e a numeração de cada lote começa
   * do 1. Item que já tem lote abre sem modo, como sempre: marcar aqui
   * renumeraria lotes gravados. `modoAutomaticoRef` diz que a marcação foi da
   * grade, não do usuário — se os lotes gravados chegarem depois da montagem
   * (a grade monta antes de `pedidos_modelos` carregar), o modo automático sai.
   */
  const [modoNumeracao, setModoNumeracao] = useState<ModoNumeracao | null>(() =>
    linhasIniciais.length === 0 ? "CADA_DO_1" : null
  );
  const modoRef = useRef<ModoNumeracao | null>(modoNumeracao);
  const modoAutomaticoRef = useRef(modoNumeracao !== null);

  /**
   * A LINHA AUTOMÁTICA — a que a grade cria sozinha quando o item não tem lote.
   *
   * Ela nasce na montagem, e a grade monta antes de as cores e os numeradores
   * carregarem: `padroes` ainda vinha vazio, e a primeira linha ficava sem Cor
   * papel e sem Numerador, enquanto as adicionadas depois (mesmo `novaLinha`, já
   * com os padrões) vinham preenchidas. Agora, enquanto ninguém mexer nela, ela
   * é refeita pelo MESMO `novaLinha()` quando os padrões ou o checklist chegam
   * — o efeito logo abaixo das edições. Guarda a `chave` dela; vira null quando
   * o usuário edita a linha, cola uma lista, ela é gravada ou some.
   */
  const [linhaAutomatica] = useState<string | null>(() => (linhasIniciais.length === 0 ? linhas[0]?.chave ?? null : null));
  const linhaAutomaticaRef = useRef<string | null>(linhaAutomatica);
  const [gravando, setGravando] = useState(false);
  const [quantasLinhas, setQuantasLinhas] = useState<number | "">(1);
  const [seletorDeMapaAberto, setSeletorDeMapaAberto] = useState(false);

  // Estado do auto-save, igual ao do card: fila serial, um pedido em voo por
  // vez, o seguinte espera e dispara ao terminar.
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [erroSalvar, setErroSalvar] = useState<string | null>(null);
  const salvandoRef = useRef(false);
  const pendenteRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const okTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const montadoRef = useRef(true);
  /** O que já está no banco. Igual ao que seria enviado = nada a gravar. */
  const ultimaAssinaturaRef = useRef<string | null>(null);
  /** Retrato do último estado gravado — base do aviso de alteração não gravada. */
  const retratoGravadoRef = useRef<string | null>(null);

  function mutar(fn: (atual: Lote[]) => Lote[]) {
    const proximo = fn(linhasRef.current);
    linhasRef.current = proximo;
    setLinhas(proximo);
  }

  // ─── A grade segue o pai quando os lotes mudam por fora dela ───────────────
  // As linhas são semeadas uma vez, no mount. Desde que a grade abre sozinha ao
  // entrar na aba (24/09/2026) ela monta ANTES de `pedidos_modelos` chegar — e
  // ficava com uma linha vazia enquanto os cards mostravam tudo (o Salvar
  // recarrega a página em ?tab=pedido). Quando o CONJUNTO DE IDS que o pai
  // manda muda e a grade não tem nada seu por gravar, ressemeia: o que veio do
  // banco entra, e linha nova com algo digitado é preservada no fim. Ids iguais
  // = o que mudou já é o espelho do onGravado, ou edição em curso: não mexe,
  // para não tirar o foco de quem está digitando.
  const chaveIniciais = JSON.stringify(
    linhasIniciais.map((l) => [
      l.id, l.nome_modelo, l.quantidade, l.padrao, l.tipo_numeracao, l.numeracao_inicio, l.numeracao_fim,
      l.verso_tipo, l.bloco, l.gabarito_operacional, l.Q_CAM, l.L_CAM, l.C_INI
    ])
  );
  const chaveSemeadaRef = useRef(chaveIniciais);
  useEffect(() => {
    if (chaveSemeadaRef.current === chaveIniciais) return;
    chaveSemeadaRef.current = chaveIniciais;
    if (salvandoRef.current || pendenteRef.current || timerRef.current || naoGravadoRef.current) return;
    const idsDaGrade = new Set(linhasRef.current.map((l) => l.id).filter((id): id is number => id != null));
    const idsDoPai = new Set(linhasIniciais.map((l) => l.id).filter((id): id is number => id != null));
    const mesmosIds = idsDaGrade.size === idsDoPai.size && [...idsDoPai].every((id) => idsDaGrade.has(id));
    if (mesmosIds) return;
    // A linha automática intocada não é "algo digitado": com lotes do banco
    // chegando, ela sai — senão sobrava uma linha vazia depois deles.
    const novasComAlgo = linhasRef.current.filter(
      (l) => !l.id && l.chave !== linhaAutomaticaRef.current && (l.nome_modelo.trim() || l.quantidade !== "" || l.padrao)
    );
    const proximo: Lote[] = [...linhasIniciais.map((l) => ({ ...l, chave: novaChave() })), ...novasComAlgo];
    linhasRef.current = proximo;
    setLinhas(proximo);
    linhaAutomaticaRef.current = null;
    // Chegaram lotes gravados: o "cada do 1" automático não pode renumerá-los.
    if (idsDoPai.size > 0 && modoAutomaticoRef.current) {
      modoAutomaticoRef.current = false;
      modoRef.current = null;
      setModoNumeracao(null);
    }
    // A base do "nada a gravar" é recalculada no efeito abaixo, já com as linhas novas.
    ultimaAssinaturaRef.current = null;
  }, [chaveIniciais, linhasIniciais]);

  useEffect(() => {
    const id = Number(idProduto);
    if (!Number.isInteger(id) || id <= 0) return;

    let ativo = true;
    void (async () => {
      const mapa = await listChecklistDeProdutos([id]);
      if (!ativo) return;
      const campos = mapa.get(id) ?? [];
      setCamposDoProduto(campos);
      // Linhas NOVAS criadas antes de o checklist chegar nasceram com os
      // defaults do cadastro: limpa nelas o que o produto não imprime. Linha
      // que já existe no banco não é tocada.
      const regra = checklistVisivel(campos);
      mutar((atual) => atual.map((l) => (l.id ? l : anularColunasEscondidas(l, regra))));
    })();

    return () => {
      ativo = false;
    };
  }, [idProduto]);

  const soma = useMemo(() => somaQuantidades(linhas), [linhas]);
  const naoReconhecidas = linhas.filter((l) => l.corNaoReconhecida).length;

  // A numeração é DERIVADA, nunca guardada em estado: assim ela nunca fica
  // velha depois de mudar uma quantidade, remover ou reordenar um lote.
  // Faixa escondida: nenhum modo de numeração se aplica, e a linha fica como
  // está (lote novo sem Nº inicial não ganha faixa).
  const modoEfetivo = mostraFaixa ? modoNumeracao : null;

  /**
   * Nº FINAL GRAVADO × CALCULADO (09/10/2026).
   * A grade refaz o Nº Final em memória ao abrir; o banco pode ter outro número
   * (o numerador mudou depois da gravação — pedido 23161). Aqui a comparação é
   * do que está GRAVADO (`linhasIniciais`, o retrato do banco que o pai mantém)
   * com a conta de hoje. Só avisa: nada é gravado ao abrir, e o aviso some
   * quando o modelo é salvo. Produto que não usa a faixa não é conferido.
   */
  const fimDivergentePorId = useMemo(() => {
    const mapa = new Map<number, string>();
    if (!mostraFaixa) return mapa;
    for (const gravada of linhasIniciais) {
      if (!gravada.id) continue;
      const divergencia = divergenciaDoFim(gravada, numeracoes);
      if (divergencia) mapa.set(gravada.id, avisoDoFimDivergente(divergencia));
    }
    return mapa;
  }, [linhasIniciais, numeracoes, mostraFaixa]);

  /**
   * NUMERADOR FORA DA LISTA (29/10/2026). A conta abaixo usava ×1 quando o
   * numerador do lote ainda não estava na lista (carregando, ou nome ausente):
   * Ticket gravado com Nº final = QTD nos pedidos 24054, 24420 e 24500. Agora a
   * linha nova ou tocada nesse estado fica sem Nº final, não vai para a rota nem
   * para o Salvar, e a grade diz por quê. Quando a lista chega, `numerar` refaz
   * a conta (depende de `numeracoes`) e o repasse ao Salvar é refeito.
   * Linha do banco em que ninguém mexeu segue com o Nº final gravado.
   */
  const gravadasPorId = useMemo(
    () => new Map(linhasIniciais.filter((l) => l.id).map((l) => [Number(l.id), { ...l, id: Number(l.id) }])),
    [linhasIniciais]
  );
  const gravadaDe = (l: { id?: number | null }) => (l.id ? gravadasPorId.get(Number(l.id)) ?? null : null);
  const segurada = (l: Lote) => loteSeguradoPeloNumerador(l, gravadaDe(l), numeracoes);
  /** Por que as linhas seguradas não gravam, ou null. */
  function motivoDasSeguradas(lista: Lote[]): string | null {
    const presas = lista.filter(segurada);
    if (presas.length === 0) return null;
    if (numeracoes.length === 0) {
      return `${item.nome}: a lista de numeradores ainda está carregando. Aguarde um instante e grave de novo.`;
    }
    const nomes = Array.from(new Set(presas.map((l) => String(l.gabarito_operacional ?? "").trim())));
    return `${item.nome}: o numerador ${nomes.map((n) => `"${n}"`).join(", ")} não está na lista de numeradores. Escolha o numerador de novo para calcular o Nº final.`;
  }

  const numerar = useCallback(
    (lista: Lote[], modo: ModoNumeracao | null): Lote[] => {
      // Linha de Mapa de Teatro fica FORA dos modos de numeração: os assentos
      // são os do mapa, e gerar faixa 1–N nela seria numeração inventada. Ela
      // também não move a sequência das outras.
      const comuns = aplicarNumeracao(
        lista.filter((l) => !l.mapa_teatro_setor_id),
        mostraFaixa ? modo : null,
        (inicio, qtd, linha) =>
          fimDaGradeParaLote(inicio, qtd, linha, linha.id ? gravadasPorId.get(Number(linha.id)) ?? null : null, numeracoes)
      );
      let i = 0;
      return lista.map((l) => (l.mapa_teatro_setor_id ? l : comuns[i++]));
    },
    [numeracoes, mostraFaixa, gravadasPorId]
  );

  const linhasNumeradas = useMemo(() => numerar(linhas, modoEfetivo), [linhas, modoEfetivo, numerar]);

  const quantasCriar = Math.min(MAX_LINHAS_DE_UMA_VEZ, Math.max(1, Number(quantasLinhas) || 1));

  /**
   * Nome do lote como vai para o banco. Prateleira não tem campo Modelo na
   * lista: sem nome, vai o do produto — a mesma regra de `novaLinha` e da
   * colagem, e sem ela a linha nunca ficaria "completa". Produto normal e
   * lote já batizado seguem com o que têm, sem mexer.
   */
  const nomeDoLote = (l: Lote) => (itemPrateleira && !l.nome_modelo?.trim() ? item.nome : l.nome_modelo);

  // O seletor de cor deste produto tem opção? Sem formato, ou com formato sem
  // cores, a cor não é cobrada e a linha grava com ela vazia.
  const temCores = seletorDeCorTemOpcao(itemIdFormato, coresOpcoes);

  const completa = (l: Lote) =>
    modeloCompleto({ ...l, nome_modelo: nomeDoLote(l), quantidade: Number(l.quantidade) || 0 }, visivel, temCores);

  /**
   * O que impede gravar a grade como está — ou null. Conta a linha em que o
   * usuário mexeu e que está sem obrigatório, nova ou do banco: ela não entra
   * na gravação, e salvar a proposta recarrega a página, o que descartaria o
   * que foi digitado. Lote antigo incompleto em que ninguém mexeu não segura
   * nada — continua como está no banco.
   */
  function impedimento(): string | null {
    const semNumerador = motivoDasSeguradas(numerar(linhasRef.current, modoRef.current).filter((l) => l.id || completa(l)));
    if (semNumerador) return semNumerador;
    const presas = linhasRef.current.filter((l) => !completa(l) && tocadasRef.current.has(l.chave));
    if (presas.length === 0) return null;
    const faltam = new Set<string>();
    for (const l of presas) {
      if (!nomeDoLote(l)?.trim()) faltam.add("Modelo");
      if (!(Number(l.quantidade) > 0)) faltam.add("Qtd");
      if (mostraCor && !l.padrao?.trim()) faltam.add("Cor papel");
    }
    return `${item.nome}: ${presas.length} modelo(s) sem ${[...faltam].join(", ")}`;
  }

  /**
   * A LINHA AUTOMÁTICA NASCE COM A QUANTIDADE DO ITEM (21/12/2026).
   *
   * Item sem lote abria com uma linha de Qtd em branco, e em proposta com
   * cobrança a grade repassava ao formulário a soma 0 — só abrir a aba Pedido
   * zerava a quantidade do produto e o total do rodapé (pedido de teste 26937:
   * R$ 202,18 → R$ 58,18). Agora ela nasce com a quantidade do item: quem só
   * dá nome e cor grava o lote com a quantidade que o produto já tem. As linhas
   * do "+ Linha" continuam em branco (ver `novaLinha`).
   */
  function novaLinhaAutomatica(): Lote {
    const qtdDoItem = Number(item.quantidade);
    return { ...novaLinha(), quantidade: Number.isFinite(qtdDoItem) && qtdDoItem > 0 ? qtdDoItem : "" } as Lote;
  }

  /** A linha automática em que ninguém mexeu: não é alteração a gravar nem a repassar. */
  function automaticaIntocada(l: Lote): boolean {
    return !l.id && linhaAutomaticaRef.current !== null && l.chave === linhaAutomaticaRef.current;
  }

  function novaLinha(base?: LinhaLote): Lote {
    // Herda da linha anterior o que não costuma variar entre lotes do mesmo
    // produto e, quando não há de quem herdar, cai no cadastro do produto — é
    // o que evita lote nascendo sem numerador. A quantidade nasce em branco de
    // propósito, para ninguém gravar por engano o número da linha anterior.
    return anularColunasEscondidas({
      chave: novaChave(),
      // Prateleira nasce com o nome do produto: não há arte nem lote desenhado a
      // batizar, e exigir digitação era barrar o fechamento por um vazio que a
      // própria grade tinha acabado de criar. O caminho de COLAR já fazia isto
      // (`nomePadrao`, abaixo) — o "+" ficava de fora, na mesma tela.
      // Produto normal segue nascendo vazio: ali o nome do lote é informação de
      // verdade, e a validação continua inteira.
      nome_modelo: base?.nome_modelo ?? (itemPrateleira ? item.nome : ""),
      quantidade: "" as const,
      padrao: base?.padrao ?? padroes.padrao,
      tipo_numeracao: base?.tipo_numeracao ?? padroes.tipo_numeracao,
      numeracao_inicio: base?.numeracao_inicio ?? padroes.numeracao_inicio,
      verso_tipo: versoDaLinhaNova(base?.verso_tipo, padroes.verso_tipo),
      bloco: base?.bloco ?? padroes.bloco,
      gabarito_operacional: base?.gabarito_operacional ?? padroes.gabarito_operacional,
      variacoes_texto: base?.variacoes_texto ?? null
    } as Lote, visivel);
  }

  // ─── Auto-save ─────────────────────────────────────────────────────────────

  const setStatusSeMontado = (s: typeof saveStatus, erro: string | null = null) => {
    if (!montadoRef.current) return;
    setSaveStatus(s);
    setErroSalvar(erro);
    if (s === "saved") {
      if (okTimerRef.current) clearTimeout(okTimerRef.current);
      okTimerRef.current = setTimeout(() => { if (montadoRef.current) setSaveStatus("idle"); }, 2000);
    }
  };

  /** O lote como a rota o recebe. */
  function montarLote(l: Lote) {
    const lote = {
      id: l.id ?? null,
      nome_modelo: nomeDoLote(l),
      quantidade: Number(l.quantidade),
      padrao: l.padrao,
      tipo_numeracao: l.tipo_numeracao,
      numeracao_inicio: l.numeracao_inicio,
      numeracao_fim: l.numeracao_fim,
      verso_tipo: l.verso_tipo,
      bloco: l.bloco,
      gabarito_operacional: l.gabarito_operacional,
      variacoes_texto: l.variacoes_texto,
      Q_CAM: l.Q_CAM ?? null,
      L_CAM: l.L_CAM ?? null,
      C_INI: l.C_INI ?? null
    };
    // Novo: coluna escondida vai null. Existente: vai como veio do banco,
    // e a rota a tira do UPDATE.
    if (l.id) return lote;
    const novo = anularColunasEscondidas(lote, visivel);
    // Setor de Mapa de Teatro: só os dois ids. Nome, quantidade, revisão e
    // retrato são do servidor, que lê o mapa e confere o setor.
    return l.mapa_teatro_id && l.mapa_teatro_setor_id
      ? { ...novo, mapa_teatro_id: l.mapa_teatro_id, mapa_teatro_setor_id: l.mapa_teatro_setor_id }
      : novo;
  }

  /** Linha nova de setor de mapa: vai para a rota mesmo sem a cor do papel. */
  const novaDeMapa = (l: Lote) =>
    !l.id && Boolean(l.mapa_teatro_id && l.mapa_teatro_setor_id) && Boolean(nomeDoLote(l)?.trim()) && Number(l.quantidade) > 0;

  /** O que seria enviado agora, ou o motivo de não enviar. */
  function prepararEnvio():
    | { lotes: ReturnType<typeof montarLote>[]; removerIds: number[]; chavesNovas: string[] }
    | { segurar: string } {
    const numeradas = numerar(linhasRef.current, modoRef.current);
    const existenteIncompleta = numeradas.find((l) => l.id && !completa(l));
    if (existenteIncompleta) {
      return { segurar: `Complete os campos obrigatórios do modelo #${existenteIncompleta.id} para voltar a gravar.` };
    }
    const enviaveis = numeradas.filter((l) => l.id || completa(l) || novaDeMapa(l));
    // Numerador fora da lista: a linha não vai, e nada vai sem ela — gravar o
    // resto deixaria a soma do item sem esse lote.
    const semNumerador = motivoDasSeguradas(enviaveis);
    if (semNumerador) return { segurar: semNumerador };
    const removerIds = removidosRef.current;
    if (enviaveis.length === 0 && removerIds.length === 0) return { segurar: "" };
    // Mesma regra do "Gravar lote" (ex-"Fechar lote") de sempre: sem quantidade nenhuma não há o que gravar.
    if (somaQuantidades(enviaveis) <= 0) return { segurar: "Informe a quantidade de pelo menos um lote." };
    // A chave de cada linha NOVA enviada, na ordem do envio: é por ela que o id
    // devolvido pela rota volta para a linha certa.
    const chavesNovas = enviaveis.filter((l) => !l.id).map((l) => l.chave);
    return { lotes: enviaveis.map(montarLote), removerIds, chavesNovas };
  }

  /**
   * O que a grade tem de gravável agora, para saber se há alteração não
   * gravada: linhas do banco, linhas novas com Qtd e as exclusões. Linha nova
   * vazia (criada pelo "+ N linhas" e não preenchida) não conta.
   */
  function retratoDaGrade(): string {
    const numeradas = numerar(linhasRef.current, modoRef.current);
    return JSON.stringify({
      // A linha automática intocada não conta: ela nasce com a Qtd do item e
      // não é nada que alguém digitou.
      l: numeradas.filter((l) => (l.id || l.quantidade !== "") && !automaticaIntocada(l)).map(montarLote),
      r: removidosRef.current
    });
  }

  const assinaturaDe = (envio: { lotes: unknown[]; removerIds: number[] }) =>
    JSON.stringify({ lotes: envio.lotes, removerIds: envio.removerIds });

  // Ao abrir, o banco é o que a tela mostra: nada a gravar até alguém mexer.
  // Roda depois do primeiro render (antes de qualquer interação) e uma vez só:
  // a guarda pela ref segura as passagens seguintes.
  useEffect(() => {
    if (ultimaAssinaturaRef.current !== null) return;
    const inicial = prepararEnvio();
    ultimaAssinaturaRef.current = "segurar" in inicial ? "" : assinaturaDe(inicial);
    retratoGravadoRef.current = retratoDaGrade();
  });

  // Alteração não gravada: compara com o retrato do último estado gravado.
  // Com cobrança o mesmo retrato alimenta o aviso da barra ("Alterações
  // pendentes"); lá quem guarda a saída é o formulário, que recebeu o espelho.
  const [naoGravado, setNaoGravado] = useState(false);
  const naoGravadoRef = useRef(false);
  /** Linha mexida e incompleta: não está no banco nem no formulário. */
  const [temLinhaPresa, setTemLinhaPresa] = useState(false);
  useEffect(() => {
    if (retratoGravadoRef.current === null) return;
    const sim = retratoDaGrade() !== retratoGravadoRef.current;
    naoGravadoRef.current = sim;
    setNaoGravado(sim);
    setTemLinhaPresa(impedimento() !== null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linhas, modoNumeracao]);
  // Lista de numeradores chegou: a linha segurada por ela pode ter sido solta.
  useEffect(() => {
    if (retratoGravadoRef.current === null) return;
    setTemLinhaPresa(impedimento() !== null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [numeracoes]);
  // O que se perde ao sair: sem cobrança, tudo que não foi gravado; com
  // cobrança, só a linha presa — o resto já está no formulário.
  const perdeAoSair = temLinhaPresa || (!onPendente && naoGravado);
  // Pelo ref: o pai passa uma função nova a cada render, e avisar "false" e
  // "true" de novo a cada um deles re-renderizava a página inteira à toa.
  const avisarSaidaRef = useRef(onAlteracoesNaoGravadas);
  useEffect(() => {
    avisarSaidaRef.current = onAlteracoesNaoGravadas;
  });
  useEffect(() => {
    avisarSaidaRef.current?.(perdeAoSair);
  }, [perdeAoSair]);
  useEffect(() => () => avisarSaidaRef.current?.(false), []);

  /**
   * Devolve o desfecho para quem chama de fora (o Salvar da proposta); o
   * "Gravar lote" ignora o retorno e lê o status na barra, como sempre.
   */
  async function executarSave(
    opcoes: { forcado?: boolean; confirmarReducao?: boolean } = {}
  ): Promise<ResultadoDaGravacao> {
    const { forcado = false, confirmarReducao = false } = opcoes;
    if (!autoSaveHabilitado && !forcado) return { ok: true };

    // Requisição em voo: enfileira e sai. O próprio término reprocessa.
    if (salvandoRef.current) {
      pendenteRef.current = true;
      return { ok: false, motivo: "os lotes ainda estão sendo gravados. Tente de novo em instantes." };
    }

    const envio = prepararEnvio();
    if ("segurar" in envio) {
      if (envio.segurar) setStatusSeMontado(forcado ? "error" : "idle", envio.segurar);
      return envio.segurar ? { ok: false, motivo: envio.segurar } : { ok: true };
    }
    const assinatura = assinaturaDe(envio);
    if (assinatura === ultimaAssinaturaRef.current) {
      if (forcado) setStatusSeMontado("saved");
      return { ok: true };
    }

    salvandoRef.current = true;
    setGravando(true);
    setStatusSeMontado("saving");

    let falha: string | null = null;
    try {
      const resposta = await fetchComSessao("/api/pedidos/lotes-em-massa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idInt,
          idProdutoProposta: item.id_produto_proposta_origem,
          confirmarReducao,
          removerIds: envio.removerIds,
          lotes: envio.lotes
        })
      });

      const dados = await resposta.json().catch(() => null);

      if (!resposta.ok || !dados?.success) {
        if (dados?.code === "CONFIRMAR_REDUCAO" && !confirmarReducao) {
          // Reduzir a quantidade do item derruba subtotal e peso: a mesma
          // confirmação de sempre, uma vez, no fim da edição do campo.
          const ok = window.confirm(
            `${dados.message}\n\nA quantidade do item vai de ${dados.qtdAtual} para ${dados.novaQtd}, ` +
            "e o subtotal e o peso acompanham. Confirmar?"
          );
          salvandoRef.current = false;
          setGravando(false);
          if (ok) {
            return await executarSave({ forcado, confirmarReducao: true });
          }
          // O que foi digitado fica na tela; o banco fica como estava.
          const naoConfirmada = "Redução não confirmada: a quantidade do item não foi alterada.";
          setStatusSeMontado("error", naoConfirmada);
          return { ok: false, motivo: naoConfirmada };
        }
        const recusa = dados?.message || "Não foi possível gravar os lotes.";
        setStatusSeMontado("error", recusa);
        return { ok: false, motivo: recusa };
      }

      // Os ids das linhas novas: a rota devolve os lotes do item em ordem, e os
      // que a tela ainda não conhecia são os recém-inseridos, na ordem em que
      // foram enviados. Só o id e o que vem do banco entram na linha; o que o
      // usuário digitou enquanto o pedido estava em voo continua na tela.
      const devolvidos = (Array.isArray(dados.lotes) ? dados.lotes : []) as Record<string, unknown>[];
      const idsConhecidos = new Set(envio.lotes.map((l) => Number(l.id)).filter((id) => id > 0));
      const novosDevolvidos = devolvidos.filter((d) => !idsConhecidos.has(Number(d.id)));
      // Pelas chaves ENVIADAS, não por uma recontagem da tela: uma linha que
      // ficou completa depois do envio não pode roubar o id de outra.
      const chavesNovas = envio.chavesNovas;
      const idPorChave = new Map<string, number>();
      if (novosDevolvidos.length === chavesNovas.length) {
        chavesNovas.forEach((chave, i) => idPorChave.set(chave, Number(novosDevolvidos[i].id)));
      } else {
        console.warn(`[LotesGrid] ${chavesNovas.length} lote(s) novo(s) enviados, ${novosDevolvidos.length} devolvido(s): ids não aplicados.`);
      }
      const porId = new Map(devolvidos.map((d) => [Number(d.id), d] as const));
      mutar((atual) =>
        atual.map((l) => {
          const id = l.id ? Number(l.id) : idPorChave.get(l.chave);
          if (!id) return l;
          const doBanco = porId.get(id);
          return {
            ...l,
            id,
            status_arte: (doBanco?.status_arte as string | undefined) ?? l.status_arte,
            // Setor de mapa: o nome e a quantidade que valem são os que o
            // servidor leu do mapa e gravou.
            ...(l.mapa_teatro_setor_id && doBanco
              ? {
                  nome_modelo: String(doBanco.nome_modelo ?? l.nome_modelo),
                  quantidade: Number(doBanco.quantidade) || l.quantidade
                }
              : {})
          };
        })
      );
      removidosRef.current = [];
      const depois = prepararEnvio();
      ultimaAssinaturaRef.current = "segurar" in depois ? "" : assinaturaDe(depois);
      retratoGravadoRef.current = retratoDaGrade();
      naoGravadoRef.current = false;
      if (montadoRef.current) setNaoGravado(false);

      setStatusSeMontado("saved");
      onGravado({
        qtdItem: Number(dados.qtdItem),
        qtdAnterior: Number(dados.qtdAnterior),
        freteMensagem: dados.freteMensagem || null,
        lotes: devolvidos
      });
    } catch (erro) {
      falha =
        erro instanceof SessaoExpiradaError
          ? erro.message
          : erro instanceof Error
            ? erro.message
            : "Falha ao gravar.";
      setStatusSeMontado("error", falha);
    } finally {
      salvandoRef.current = false;
      if (montadoRef.current) setGravando(false);
    }

    if (pendenteRef.current) {
      pendenteRef.current = false;
      await executarSave({ forcado });
    }
    return falha ? { ok: false, motivo: falha } : { ok: true };
  }

  // Desmontagem: nada é gravado sozinho (25/09/2026). O aviso de alteração
  // não gravada é do pai, antes de sair da aba.
  useEffect(() => {
    montadoRef.current = true;
    return () => {
      montadoRef.current = false;
      if (okTimerRef.current) clearTimeout(okTimerRef.current);
    };
  }, []);

  // ─── Edição das linhas ─────────────────────────────────────────────────────

  /**
   * Uma alteração vinda do `ModeloCampos`, com as mesmas derivações do card
   * (Qtd do camarote, Nº Final do ticket). `imediato` vem do próprio campo:
   * selects gravam na hora, texto e número esperam o debounce ou o blur.
   */
  function alterar(indice: number, partial: Partial<PedidoModeloState>, imediato = false) {
    if (linhasRef.current[indice]?.chave === linhaAutomaticaRef.current) linhaAutomaticaRef.current = null;
    const chaveMexida = linhasRef.current[indice]?.chave;
    if (chaveMexida) tocadasRef.current.add(chaveMexida);
    mutar((atual) =>
      atual.map((l, i) => {
        if (i !== indice) return l;
        const base: ModeloNumeracaoCampos = {
          quantidade: Number(l.quantidade) || 0,
          tipo_numeracao: l.tipo_numeracao ?? null,
          numeracao_inicio: l.numeracao_inicio ?? null,
          numeracao_fim: l.numeracao_fim ?? null,
          gabarito_operacional: l.gabarito_operacional ?? null,
          Q_CAM: l.Q_CAM ?? null,
          L_CAM: l.L_CAM ?? null,
          C_INI: l.C_INI ?? null
        };
        const derivados = derivarCamposNumeracao(base, partial as Partial<ModeloNumeracaoCampos>, numeracoes);
        return {
          ...l,
          ...partial,
          ...derivados,
          // Escolher a cor no dropdown resolve a cor colada que não casou.
          ...(partial.padrao !== undefined ? { corNaoReconhecida: null } : {})
        } as Lote;
      })
    );
    // Nada grava aqui: a grade inteira vai em "Gravar lote".
    void imediato;
  }

  function acrescentar(indice?: number, quantas = 1) {
    mutar((atual) => {
      const base = indice !== undefined ? atual[indice] : atual[atual.length - 1];
      // novaLinha por índice, não uma cópia do mesmo objeto: linhas que
      // compartilhassem referência editariam umas às outras.
      return [...atual, ...Array.from({ length: quantas }, () => novaLinha(base))];
    });
    // Linha nova nasce incompleta: nada a gravar por enquanto.
  }

  /**
   * Duplicar (24/09/2026): o lote novo copia tudo do original, INCLUSIVE a
   * quantidade — ao contrário do Enter e do "+ Linha", que nascem com a Qtd em
   * branco. Entra logo abaixo do original, completo, e grava na hora: a rota
   * devolve o id, que vira o número do modelo. Nº Inicial e Final seguem o
   * modo de numeração em uso (`numerar`, derivado no envio e na tela); sem
   * modo marcado, a faixa é a do original, como o lote que ele copia.
   */
  /**
   * ARRASTAR PARA REORDENAR (24/11/2026). Só lote já gravado tem alça, e só com
   * a grade sem nada por gravar: a ordem vai sozinha para o banco ao soltar
   * (`/api/pedidos/modelos-ordem`), e misturar com edição pendente faria a
   * linha nova gravar depois no fim, fora do lugar escolhido.
   *
   * Arrastar não renumera: com um modo de numeração marcado, os números que a
   * tela mostra ficam nas linhas como estão e o modo é desmarcado; marcar de
   * novo numera na ordem nova. Só a coluna `ordem` é gravada.
   */
  const [arrastando, setArrastando] = useState<number | null>(null);
  const [alvoDoArraste, setAlvoDoArraste] = useState<number | null>(null);
  const [gravandoOrdem, setGravandoOrdem] = useState(false);
  /** A reordenação não é alteração a levar ao Salvar da proposta (`onPendente`). */
  const pularRepasseRef = useRef(false);

  async function soltar(de: number, para: number) {
    setArrastando(null);
    setAlvoDoArraste(null);
    if (!reordenavel || de === para) return;
    if (gravando || gravandoOrdem || salvandoRef.current || pendenteRef.current || timerRef.current || naoGravadoRef.current || temLinhaPresa) {
      showToast({
        type: "error",
        title: "Grave antes de mudar a ordem",
        description: `${item.nome}: há alteração não gravada nesta lista. Grave o lote e arraste de novo.`
      });
      return;
    }
    const antes = linhasRef.current;
    const modoAntes = modoRef.current;
    const base = modoAntes ? numerar(antes, modoAntes) : antes;
    const depois = moverNaLista(base, de, para);
    const idsAntes = antes.filter((l) => l.id).map((l) => Number(l.id));
    const idsDepois = depois.filter((l) => l.id).map((l) => Number(l.id));
    if (idsAntes.join(",") === idsDepois.join(",")) return;

    const fixarBase = () => {
      ultimaAssinaturaRef.current = null;
      const envio = prepararEnvio();
      ultimaAssinaturaRef.current = "segurar" in envio ? "" : assinaturaDe(envio);
      retratoGravadoRef.current = retratoDaGrade();
    };
    pularRepasseRef.current = Boolean(onPendente);
    mutar(() => depois);
    if (modoAntes) {
      modoRef.current = null;
      modoAutomaticoRef.current = false;
      setModoNumeracao(null);
    }
    fixarBase();

    setGravandoOrdem(true);
    let falha: string | null = null;
    try {
      const resposta = await fetchComSessao("/api/pedidos/modelos-ordem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idInt, idProdutoProposta: item.id_produto_proposta_origem, ids: idsDepois })
      });
      const dados = await resposta.json().catch(() => null);
      if (!resposta.ok || !dados?.success) falha = dados?.message || "Não foi possível gravar a ordem.";
    } catch (e) {
      falha = e instanceof SessaoExpiradaError ? "Sua sessão expirou. Entre de novo e arraste outra vez." : "Não foi possível gravar a ordem.";
    }
    if (!montadoRef.current) return;
    setGravandoOrdem(false);
    if (falha) {
      // Volta a tela para a ordem do banco; os números ficam como estavam.
      pularRepasseRef.current = Boolean(onPendente);
      mutar(() => (modoAntes ? base : antes));
      fixarBase();
      showToast({ type: "error", title: "Ordem não gravada", description: falha });
      return;
    }
    onOrdemGravada?.(idsDepois);
    setStatusSeMontado("saved");
  }

  function duplicar(indice: number) {
    mutar((atual) => {
      const base = atual[indice];
      if (!base) return atual;
      const copia = { ...novaLinha(base), quantidade: base.quantidade };
      tocadasRef.current.add(copia.chave);
      return [...atual.slice(0, indice + 1), copia, ...atual.slice(indice + 1)];
    });
  }

  function remover(indice: number) {
    mutar((atual) => {
      const alvo = atual[indice];
      if (alvo?.id) removidosRef.current = [...removidosRef.current, Number(alvo.id)];
      const resto = atual.filter((_, i) => i !== indice);
      return resto.length > 0 ? resto : [novaLinha()];
    });
  }

  function colar(evento: React.ClipboardEvent, indice: number) {
    const texto = evento.clipboardData.getData("text");
    if (!texto.includes("\n") && !texto.includes("\t")) return; // colagem de um valor só: comportamento normal
    linhaAutomaticaRef.current = null;

    evento.preventDefault();
    // Sem coluna de cor, a cor da lista é descartada — não há onde mostrá-la e
    // o lote não deve recebê-la.
    const lidas = interpretarColagem(texto, cores).map((l) =>
      mostraCor ? l : { ...l, padrao: null, corNaoReconhecida: null }
    );
    if (lidas.length === 0) {
      showToast({
        type: "warning",
        title: "Nada reconhecido na lista",
        description: "Esperado uma linha por lote, com a cor e a quantidade — como sai da planilha."
      });
      return;
    }

    // Colar SEMPRE acrescenta. Substituir apagaria trabalho já digitado, e o
    // gesto é o mais perigoso da tela.
    const nomePadrao = linhasRef.current[indice]?.nome_modelo?.trim() || item.nome;
    mutar((atual) => {
      const semVaziaFinal = atual.filter((l) => l.id || l.nome_modelo.trim() || l.quantidade !== "" || l.padrao);
      const base = atual[atual.length - 1];
      // O que veio da lista (cor e quantidade) manda; o resto do lote vem dos
      // padrões, senão colar 20 linhas geraria 20 lotes sem numerador.
      const coladas = lidas.map((l) => ({ ...novaLinha(base), ...l, nome_modelo: nomePadrao }));
      coladas.forEach((l) => tocadasRef.current.add(l.chave));
      return [...semVaziaFinal, ...coladas];
    });

    const semCor = lidas.filter((l) => l.corNaoReconhecida).length;
    showToast({
      type: semCor > 0 ? "warning" : "success",
      title: `${lidas.length} lote(s) lidos da lista`,
      description: semCor > 0 ? `${semCor} cor(es) não reconhecidas — escolha na Cor papel.` : undefined
    });
  }

  /**
   * MAPA TEATRO: uma linha por setor com cadeiras, e grava na hora.
   *
   * A linha nasce com os padrões do produto (cor, verso, bloco), como qualquer
   * lote novo, mas SEM numeração e sem numerador: nada é gerado além do modelo
   * e do vínculo. Setor que já está no produto não entra de novo; setor sem
   * cadeiras não vira modelo, e o usuário é avisado dos dois.
   */
  function aplicarMapaTeatro(mapa: MapaTeatroEscolhido) {
    setSeletorDeMapaAberto(false);
    const mapaDoProduto = linhasRef.current.find((l) => l.mapa_teatro_id)?.mapa_teatro_id ?? null;
    if (mapaDoProduto && mapaDoProduto.toLowerCase() !== mapa.id.toLowerCase()) {
      showToast({
        type: "warning",
        title: "Este produto já usa outro mapa",
        description: "Um produto usa um Mapa de Teatro só. Para outro mapa, use outro produto."
      });
      return;
    }
    const jaNoProduto = new Set(linhasRef.current.map((l) => l.mapa_teatro_setor_id).filter(Boolean));
    const semCadeiras = mapa.setores.filter((s) => s.lugares <= 0);
    const novos = mapa.setores.filter((s) => s.lugares > 0 && !jaNoProduto.has(s.id));
    const avisoSemCadeiras =
      semCadeiras.length > 0
        ? `Sem cadeiras, não ${semCadeiras.length === 1 ? "virou" : "viraram"} modelo: ${semCadeiras.map((s) => s.nome || s.id).join(", ")}.`
        : undefined;

    if (novos.length === 0) {
      showToast({
        type: "warning",
        title: semCadeiras.length === mapa.setores.length ? "Mapa sem cadeiras" : "Nenhum setor novo",
        description:
          semCadeiras.length === mapa.setores.length
            ? `Nenhum setor de "${mapa.nome}" tem cadeiras: nenhum modelo foi criado.`
            : `Os setores de "${mapa.nome}" já estão neste produto. ${avisoSemCadeiras ?? ""}`.trim()
      });
      return;
    }

    linhaAutomaticaRef.current = null;
    mutar((atual) => {
      // A linha vazia em que ninguém mexeu sai, como na colagem.
      const semVazias = atual.filter((l) => l.id || l.nome_modelo.trim() || l.quantidade !== "" || l.mapa_teatro_setor_id);
      const base = semVazias[semVazias.length - 1];
      return [
        ...semVazias,
        ...novos.map((setor) => ({
          ...novaLinha(base),
          nome_modelo: setor.nome || setor.id,
          quantidade: setor.lugares,
          tipo_numeracao: null,
          numeracao_inicio: null,
          numeracao_fim: null,
          gabarito_operacional: null,
          Q_CAM: null,
          L_CAM: null,
          C_INI: null,
          mapa_teatro_id: mapa.id,
          mapa_teatro_setor_id: setor.id,
          mapa_teatro_nome: mapa.nome
        }))
      ];
    });

    void (async () => {
      const desfecho = await executarSave({ forcado: true });
      if (!montadoRef.current) return;
      if (desfecho.ok) {
        showToast({
          type: avisoSemCadeiras ? "warning" : "success",
          title: `${novos.length} ${novos.length === 1 ? "modelo criado" : "modelos criados"} do mapa "${mapa.nome}"`,
          description: avisoSemCadeiras
        });
      } else {
        showToast({
          type: "error",
          title: "Mapa Teatro não gravado",
          description: `${desfecho.motivo} Os setores estão na lista: corrija e use Gravar lote.`
        });
      }
    })();
  }

  function alternarModo(modo: ModoNumeracao) {
    modoAutomaticoRef.current = false;
    const proximo = modoRef.current === modo ? null : modo;
    modoRef.current = proximo;
    setModoNumeracao(proximo);
  }

  // A linha automática acompanha os padrões do produto (ver `linhaAutomaticaRef`):
  // o MESMO `novaLinha()` das linhas adicionadas, mantendo a chave.
  const chavePadroes = JSON.stringify(padroes);
  useEffect(() => {
    const chave = linhaAutomaticaRef.current;
    if (!chave) return;
    const indice = linhasRef.current.findIndex((l) => l.chave === chave);
    if (indice < 0 || linhasRef.current[indice].id) {
      linhaAutomaticaRef.current = null;
      return;
    }
    const refeita = { ...novaLinhaAutomatica(), chave };
    mutar((atual) => atual.map((l, i) => (i === indice ? refeita : l)));
    // Só padrões e checklist refazem a linha: são o que `novaLinha` lê.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chavePadroes, visivel]);

  const colunas = colunasDaLista({ simplificado, visivel, itemPrateleira, temCoresParaEscolher: temCores });

  // Proposta com cobrança: espelha no formulário a cada alteração (ver
  // `onPendente`). A primeira passagem é o que veio do banco: nada a espelhar.
  const espelhouRef = useRef(false);
  /** Já houve repasse de verdade (alguém mexeu): só então a chegada da lista o refaz. */
  const repassouRef = useRef(false);
  function repassarAoSalvar() {
    if (!onPendente) return;
    const numeradas = numerar(linhasRef.current, modoRef.current);
    // Linha nova sem os obrigatórios fica fora, como no envio da rota.
    const gravaveis = numeradas.filter((l) => (l.id || completa(l)) && !automaticaIntocada(l));
    // Numerador fora da lista: o lote não vai ao Salvar (o Salvar fica segurado
    // pelo `impedimento`). A soma conta com ele, para a quantidade do item não
    // oscilar enquanto a lista carrega.
    const lotes = gravaveis.filter((l) => !segurada(l)).map((l) => ({ ...l, ...montarLote(l), chave: l.chave }));
    // Nenhum lote gravável e nada excluído: a grade não tem quantidade a propor,
    // e a do item fica como está. Antes ia 0 — e só abrir a aba Pedido, com a
    // linha automática ainda em branco, zerava o produto no formulário (26937).
    const soma =
      gravaveis.length === 0 && removidosRef.current.length === 0
        ? Number(item.quantidade) || 0
        : somaQuantidades(gravaveis);
    onPendente({ lotes, removerIds: [...removidosRef.current], soma });
    repassouRef.current = true;
  }
  useEffect(() => {
    if (!onPendente) return;
    if (pularRepasseRef.current) {
      pularRepasseRef.current = false;
      return;
    }
    if (!espelhouRef.current) {
      espelhouRef.current = true;
      return;
    }
    repassarAoSalvar();
    // Só as linhas e o modo disparam: são as duas fontes do que vai ao Salvar.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linhas, modoNumeracao]);
  // A lista de numeradores chegou (ou mudou): refaz a conta e o repasse. Sem
  // repasse anterior não há nada a refazer — o formulário segue com o banco.
  useEffect(() => {
    if (!onPendente || !repassouRef.current) return;
    repassarAoSalvar();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [numeracoes]);

  // A grade se apresenta ao Salvar da proposta. A cada render, para as funções
  // serem as do render mais novo (elas leem `visivel`, `onGravado`, o item).
  useEffect(() => {
    onRegistrar?.({
      impedimento,
      temNaoGravado: () => !onPendente && naoGravadoRef.current,
      gravar: async () => {
        const desfecho = await executarSave({ forcado: true });
        return desfecho.ok ? desfecho : { ok: false, motivo: `${item.nome}: ${desfecho.motivo}` };
      }
    });
  });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => () => onRegistrar?.(null), []);

  const incompletas = linhas.filter(
    (l) => !l.id && !completa(l) && !automaticaIntocada(l) && (l.nome_modelo.trim() || l.quantidade !== "" || l.padrao)
  ).length;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-2 text-sm">
          <span className="font-semibold text-slate-800">{linhas.length} lote(s)</span>
          <span className="text-slate-300">·</span>
          <span className="font-semibold text-slate-800">{soma.toLocaleString("pt-BR")} un</span>
          {soma !== item.quantidade && (
            <span className="ml-1 text-xs font-semibold text-amber-600">
              quantidade do item: {item.quantidade.toLocaleString("pt-BR")} → {soma.toLocaleString("pt-BR")}
            </span>
          )}
          <span className="ml-2 flex items-center gap-1.5 text-[11px] font-bold">
            {saveStatus === "idle" && !naoGravado && <span className="flex h-2 w-2 rounded-full bg-slate-300" title="Sem alterações pendentes"></span>}
            {saveStatus !== "saving" && naoGravado && <span className="text-amber-600">Não gravado</span>}
            {saveStatus === "saving" && <span className="text-amber-600">Salvando...</span>}
            {saveStatus === "saved" && <span className="text-teal-600">Salvo</span>}
            {saveStatus === "error" && <span className="text-red-500">Erro ao salvar</span>}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="number"
            min={1}
            max={MAX_LINHAS_DE_UMA_VEZ}
            value={quantasLinhas}
            onChange={(e) =>
              setQuantasLinhas(
                e.target.value === ""
                  ? ""
                  : Math.min(MAX_LINHAS_DE_UMA_VEZ, Math.max(1, Number(e.target.value) || 1))
              )
            }
            title="Quantas linhas criar de uma vez"
            aria-label="Quantas linhas criar de uma vez"
            className="w-16 rounded-xl border border-slate-200 px-2 py-2 text-center text-xs font-bold text-slate-700 outline-none"
          />
          <button
            type="button"
            onClick={() => acrescentar(undefined, quantasCriar)}
            className="flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-200"
          >
            <Plus className="h-4 w-4" /> {quantasCriar > 1 ? `${quantasCriar} linhas` : "Linha"}
          </button>
          {/* MAPA TEATRO: cria um modelo por setor de um mapa cadastrado e
              grava pela rota da grade. Com cobrança a grade não grava sozinha,
              e o vínculo só é gravado pelo servidor: o botão fica desligado.
              Prateleira não tem modelo desenhado, então não tem mapa. */}
          {!itemPrateleira && (
            <button
              type="button"
              onClick={() => setSeletorDeMapaAberto(true)}
              disabled={gravando || Boolean(onPendente)}
              title={
                onPendente
                  ? "Proposta com cobrança: o Mapa Teatro só entra antes da cobrança."
                  : "Criar os modelos deste produto a partir de um Mapa de Teatro"
              }
              className="rounded-xl border border-[#0b2f4a] bg-white px-4 py-2 text-xs font-bold text-[#0b2f4a] transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Mapa Teatro
            </button>
          )}
          {/* O caminho de gravação de sempre: grava o que estiver pendente e
              fica na grade. Em proposta com cobrança a grade não grava: quem
              grava é o Salvar da proposta (editar-paga). */}
          {onPendente ? (
            <span className={`rounded-xl px-3 py-2 text-xs font-bold ${naoGravado ? "bg-amber-50 text-amber-700" : "text-slate-500"}`}>
              {naoGravado
                ? "Alterações pendentes: use Salvar alterações da proposta"
                : "Proposta com cobrança: grava pelo Salvar da proposta"}
            </span>
          ) : (
          <button
            type="button"
            onClick={() => void executarSave({ forcado: true })}
            disabled={gravando}
            className="rounded-xl bg-[#0b2f4a] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#123f61] disabled:opacity-60"
          >
            {gravando ? "Gravando..." : "Gravar lote"}
          </button>
          )}
        </div>
      </div>

      {/* Motivo da recusa no próprio contexto: redução não confirmada, obrigatório
          faltando num lote gravado, cobrança ativa, falha de rede. */}
      {erroSalvar && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-semibold text-red-700">
          {erroSalvar}
        </div>
      )}

      {mostraFaixa && (
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5">
        <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Numeração</span>
        <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
          <input
            type="checkbox"
            checked={modoNumeracao === "CADA_DO_1"}
            onChange={() => alternarModo("CADA_DO_1")}
            className="h-4 w-4 rounded border-slate-300"
          />
          Cada modelo começa do 1
        </label>
        <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
          <input
            type="checkbox"
            checked={modoNumeracao === "SEQUENCIAL"}
            onChange={() => alternarModo("SEQUENCIAL")}
            className="h-4 w-4 rounded border-slate-300"
          />
          Sequencial entre os modelos
        </label>
        <span className="text-[11px] text-slate-500">
          {modoNumeracao === "CADA_DO_1"
            ? "1–300, 1–150, 1–80"
            : modoNumeracao === "SEQUENCIAL"
              ? "1–300, 301–450, 451–530"
              : "Sem marcar, cada lote mantém o Nº inicial que já tem."}
        </span>
      </div>
      )}

      {/* A linha de instruções saiu (24/09/2026); fica só o aviso que muda o
          que é gravado. */}
      {incompletas > 0 && (
        <p className="px-1 text-[11px] font-semibold text-amber-600">
          {incompletas} lote(s) ainda sem os obrigatórios — não são gravados até ficarem completos.
        </p>
      )}

      <div className="space-y-2">
        {/* Um cabeçalho por produto: as mesmas colunas das células de cada lote,
            mais a coluna do status da arte e o espaço dos botões. */}
        <div className="flex items-end gap-2 px-3">
          {reordenavel && <span className="w-5 shrink-0" />}
          <CabecalhoDaLista colunas={colunas} className="min-w-0 flex-1" />
          <span className="w-28 shrink-0 text-center text-[11px] font-bold uppercase tracking-wider text-slate-500">
            {itemPrateleira ? "" : "Arte"}
          </span>
          <span className="w-16 shrink-0" />
        </div>

        {linhasNumeradas.map((linha, indice) => (
          <div
            key={linha.chave}
            data-lote-id={linha.id ?? undefined}
            onDragOver={(e) => {
              if (arrastando === null) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = "move";
              if (alvoDoArraste !== indice) setAlvoDoArraste(indice);
            }}
            onDrop={(e) => {
              if (arrastando === null) return;
              e.preventDefault();
              void soltar(arrastando, indice);
            }}
            className={`rounded-xl border px-3 py-2 ${
              alvoDoArraste === indice && arrastando !== null && arrastando !== indice
                ? "border-teal-500 ring-2 ring-teal-200"
                : linha.corNaoReconhecida
                  ? "border-red-300 bg-red-50/40"
                  : "border-slate-200 bg-white"
            } ${arrastando === indice ? "opacity-50" : ""}`}
          >
            <div className="flex items-center gap-2">
              {reordenavel && (
                linha.id ? (
                  <span
                    draggable={!gravandoOrdem}
                    role="button"
                    aria-label="Arrastar para mudar a ordem"
                    title="Arraste para mudar a ordem dos modelos"
                    data-alca-ordem={linha.id}
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = "move";
                      e.dataTransfer.setData("text/plain", String(linha.id));
                      const linhaEl = e.currentTarget.closest("[data-lote-id]");
                      if (linhaEl instanceof HTMLElement) e.dataTransfer.setDragImage(linhaEl, 16, 16);
                      setArrastando(indice);
                    }}
                    onDragEnd={() => {
                      setArrastando(null);
                      setAlvoDoArraste(null);
                    }}
                    className={`flex w-5 shrink-0 justify-center text-slate-400 hover:text-slate-700 ${
                      gravandoOrdem ? "cursor-wait opacity-40" : "cursor-grab active:cursor-grabbing"
                    }`}
                  >
                    <GripVertical className="h-4 w-4" />
                  </span>
                ) : (
                  <span className="w-5 shrink-0" title="Grave o lote para poder mudar a ordem" />
                )
              )}
              <div className="grid min-w-0 flex-1 items-center gap-2" style={{ gridTemplateColumns: gridDaLista(colunas) }}>
                <ModeloCampos
                  modelo={valoresDoCard(linha)}
                  coresOpcoes={coresOpcoes}
                  numeracoesOpcoes={numeracoes}
                  itemIdFormato={itemIdFormato}
                  simplificado={simplificado}
                  visivel={visivel}
                  itemPrateleira={itemPrateleira}
                  coresJaUsadas={coresUsadasNosOutrosLotes(
                    itemPrateleira,
                    linhasNumeradas.filter((_, i) => i !== indice)
                  )}
                  modo="lista"
                  identificador={linha.id ? `#${linha.id}` : "novo"}
                  onChange={(partial, imediato) => alterar(indice, partial, imediato)}
                  // Sem salvamento automático: sair do campo não grava nada.
                  onBlurCampo={() => {}}
                  onPaste={(e) => colar(e, indice)}
                  onEnterQtd={() => acrescentar(indice)}
                  numeracaoInicioTravada={
                    modoEfetivo
                      ? "Com um modo de numeração marcado acima, o Nº Inicial é calculado. Desmarque para editar."
                      : null
                  }
                />
              </div>
              {/* Status da arte na própria linha. Prateleira não entra em arte. */}
              <div className="flex w-28 shrink-0 justify-center">
                {!itemPrateleira && (
                  <StatusBadge status={linha.status_arte || "PENDENTE"} tone={getArteStatusTone(linha.status_arte)} />
                )}
              </div>
              <div className="flex w-16 shrink-0 justify-end gap-1">
                <button
                  type="button"
                  title="Duplicar modelo (com a quantidade)"
                  onClick={() => duplicar(indice)}
                  className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                >
                  <Copy className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  title="Remover lote"
                  onClick={() => remover(indice)}
                  className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            {linha.id && fimDivergentePorId.has(linha.id) && (
              <p data-fim-divergente={linha.id} role="alert" className="mt-1 rounded-lg border border-red-200 bg-red-50 px-2 py-1 text-xs font-semibold text-red-700">
                {fimDivergentePorId.get(linha.id)}
              </p>
            )}

            {linha.corNaoReconhecida && (
              <p className="mt-1 text-[11px] font-semibold text-red-600">
                cor da lista não reconhecida: “{linha.corNaoReconhecida}” — escolha na Cor papel
              </p>
            )}

            {/* A janela de amostra do modo cards, só com "Amostras" ligado — prateleira não tem. */}
            {amostrasVisiveis && (
              <AmostraDoModelo modelo={linha} itemPrateleira={itemPrateleira} modo="lista" onAmpliar={onAmpliarArte} />
            )}
          </div>
        ))}
      </div>

      {naoReconhecidas > 0 && (
        <p className="px-1 text-[11px] font-semibold text-red-600">
          {naoReconhecidas} cor(es) da lista não existem no cadastro deste produto — escolha na Cor papel de cada lote.
        </p>
      )}

      {seletorDeMapaAberto && (
        <MapaTeatroSeletor
          nomeDoProduto={item.nome}
          mapaAtualId={linhas.find((l) => l.mapa_teatro_id)?.mapa_teatro_id ?? null}
          onEscolher={aplicarMapaTeatro}
          onClose={() => setSeletorDeMapaAberto(false)}
        />
      )}
    </div>
  );
}
