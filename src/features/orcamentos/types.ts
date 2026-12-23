import type { Cadastro, CadastroContato, CadastroEndereco, CadastroVinculoComercial } from "@/features/cadastros/types";
import type { ModalidadeFrete } from "@/features/expedicao/types";
import type { Produto, TipoVariacao, VariacaoGlobal } from "@/features/produtos/types";

import type { TransporteCategoria } from "@/features/orcamentos/lib/transporte-categoria";
import type { CategoriaFrete } from "@/features/orcamentos/lib/categoria-frete";

export type PropostaStatus = 
  | "NOVO" 
  | "NOVO / EM ARTE" 
  | "AGUARDANDO" 
  | "AGUARDANDO / EM ARTE" 
  | "AGUARDANDO / PENDENTE" 
  | "APROVADO" 
  | "APROVADO / EM ARTE" 
  | "REVISAO ATENDENTE" 
  | "REVISAO PRODUCAO" 
  | "EM PRODUCAO"
  | "EM IMPRESSAO"
  | "EM IMPRESSAO / PENDENTE"
  | "EM ACABAMENTO"
  | "EM ACABAMENTO / PENDENTE"
  | "EXPEDICAO"
  | "A RETIRAR" 
  | "EM TRANSITO" 
  | "ENTREGUE" 
  | "CANCELADO"
  | "STATUS_DESCONHECIDO";

export type PropostaCobrancaStatus = "NAO_GERADA" | "PENDENTE" | "GERADA" | "PAGA" | "CANCELADA";

export type PropostaVariacaoEscolhida = {
  id: string;
  id_variacao: number;
  variacao: VariacaoGlobal;
  tipo: TipoVariacao;
};

export type PedidoModeloState = {
  id?: number;
  tempId?: string;
  item_temp_id?: string;
  isPersisted: boolean;
  id_produto_proposta_origem?: number | null;
  nome_modelo: string;
  padrao: string | null;
  quantidade: number;
  tipo_numeracao: string | null;
  numeracao_inicio: number | null;
  numeracao_fim: number | null;
  verso_tipo: string | null;
  bloco?: string | null;
  gabarito_operacional?: string | null;
  status_arte?: string;
  status_producao?: string;
  /**
   * pedidos_modelos.amostra_arte_base64 — amostra renderizada da arte.
   * Somente leitura no formulário da proposta: é exibida no card do modelo,
   * mas nenhuma rotina de save a envia de volta (o upload/alteração da arte
   * continua sendo feito pelo fluxo de produção).
   */
  amostra_arte_base64?: string | null;
  /**
   * pedidos_modelos.verso_amostra_arte_base64 — amostra do verso da arte.
   * Mesmas regras do campo da frente: somente leitura no formulário da
   * proposta, exibida na visualização ampliada quando houver conteúdo.
   */
  verso_amostra_arte_base64?: string | null;
  /**
   * pedidos_modelos.variacoes_texto — texto consolidado das variações do item
   * de origem ("TAMANHO: 120 cm • ACABAMENTO: ..."). Recalculado a partir do
   * item específico da proposta (nunca por id_produto) ao criar, duplicar ou
   * alterar variações.
   */
  variacoes_texto?: string | null;
  ordem?: number;
  /** Camarote (producao_numeracoes.tipo = CAMAROTE): quantidade total de camarotes */
  Q_CAM?: number | null;
  /** Camarote: lugares por camarote */
  L_CAM?: number | null;
  /** Camarote: número inicial do camarote */
  C_INI?: number | null;
  /**
   * MAPA DE TEATRO (03/10/2026). Preenchidos quando o modelo nasceu de um setor
   * de `producao_mapas_teatro` (botão "Mapa Teatro" da aba Pedido). O vínculo é
   * por id; o nome do mapa vem do retrato gravado e serve só para exibir. A
   * revisão e o retrato (`mapa_teatro_snapshot`) ficam no banco, não na tela.
   */
  mapa_teatro_id?: string | null;
  mapa_teatro_setor_id?: string | null;
  mapa_teatro_nome?: string | null;
  /**
   * Só em modelo NOVO criado pelo Duplicar do produto: o `pedidos_modelos.id`
   * de onde o salvar copia a revisão e o retrato, direto do banco.
   */
  mapa_teatro_copiar_de?: number | null;
};

export type TipoDescontoProposta = "PERCENTUAL" | "VALOR";

export type PropostaItem = {
  id: string;
  id_produto_proposta_origem?: number;
  id_int?: number;
  id_produto: number;
  produto: Produto;
  nome: string;
  nome_produto?: string;
  /**
   * produtos_proposta.nome_fiscal, SÓ LEITURA: quem copia do produto é o gatilho
   * `trg_produtos_proposta_nome_fiscal`, quando o item entra na proposta. Nulo = a
   * nota usa o nome do item.
   */
  nomeFiscal?: string | null;
  formato: string;
  descricaoModelo: string;
  quantidade: number;
  qtd?: number;
  valorUnitario: number;
  valorFixo: number;
  subtotalBruto: number;
  acrescimoBonus: number;
  subtotal: number;
  prazo: string;
  pesoUnitario: number;
  pesoTotal: number;
  variacoesEscolhidas: PropostaVariacaoEscolhida[];
  statusItem?: string;
  /**
   * produtos_proposta.is_estoque — produto de prateleira, dispensa arte.
   * Snapshot congelado no save: alterar o cadastro do produto depois não muda
   * proposta já fechada. Ao montar um item novo vem de produto.is_estoque.
   */
  isEstoque?: boolean;
};

export type PropostaFrete = {
  id: string;
  id_int: number;
  transportadora: string;
  servico: string;
  valor: number;
  prazo: string;
  observacao: string;
  escolhido: boolean;
  chosen?: boolean;
  pesoUsado: number;
  valorOriginal?: number;
  valorMargem?: number;
  /**
   * Margem em % aplicada no valor (Azul, VEPPO; 20/12/2026). Vai para
   * `cotacao_frete.margem_percentual` e é a "margem da época" na recotação.
   * Ausente/nula = sem margem configurável ou cotação anterior a 20/12/2026.
   */
  margemPercentual?: number | null;
  volumes?: number;
  pesoKg?: number;
  id_cotacao?: number;
  /** `cotacao_frete.origem` (21/10/2026): COTACAO = card calculado; MANUAL = frete manual; vazio = antigo. Ver lib/origem-frete.ts. */
  origem?: "COTACAO" | "MANUAL" | null;
  /** Valor que a cotacao trouxe (so card COTACAO): o "Valor cobrado" nao pode diferir. */
  valorCotado?: number | null;
  /** Transportadora que o card COTACAO vincula; `undefined` = nao se sabe. */
  idTransportadoraCotada?: number | null;
  /** Valor cobrado digitado no card do motoboy interno (997); no banco, `propostas.frete_valor_digitado`. */
  valorDigitado?: boolean;
  /**
   * Frete "Preservado" com o peso antigo: a recotação por mudança de peso não
   * trouxe o serviço escolhido de volta (19/12/2026, caso 26717). No banco,
   * `cotacao_frete.desatualizado`. Trava a cobrança (vendedor e área do
   * cliente) e a liberação para produção até o vendedor escolher um frete novo.
   */
  desatualizado?: boolean;
  /**
   * CEP para o qual este card foi cotado (23/12/2026, pedido 26918). No banco,
   * `cotacao_frete.cep`. Diferente do CEP da entrega, trava cobrança e liberação.
   * Ausente = não se sabe. Ver lib/cep-da-cotacao.ts.
   */
  cepCotado?: string | null;
  /**
   * Frete manual lançado pelo formulário "Frete manual" (20/12/2026): contato,
   * número da cotação, anexo e autor. No banco, `fretes_manuais`, apontado por
   * `cotacao_frete.id_frete_manual`. Ausente em card automático e em frete
   * manual antigo. Ver lib/frete-manual.ts.
   */
  freteManual?: DadosFreteManual;
};

/** Um lançamento de frete manual (lib/frete-manual.ts, tabela `fretes_manuais`). */
export type DadosFreteManual = {
  /** `fretes_manuais.id`; ausente até o Salvar gravar o lançamento. */
  id?: number;
  idTransportadora: number;
  transportadoraNome: string;
  servico: string;
  valor: number;
  prazo: string;
  /** Peso considerado na cotação, em gramas: é o peso cotado da trava de frete desatualizado. */
  pesoConsiderado: number;
  contato: string;
  numeroCotacao: string | null;
  semNumeroMotivo: string | null;
  anexoCaminho: string | null;
  anexoNome: string | null;
  observacao: string | null;
  lancadoPorNome?: string | null;
  lancadoEm?: string | null;
};

export type PropostaResumo = {
  subtotalBrutoProdutos: number;
  acrescimoBonus: number;
  subtotalProdutos: number;
  descontoGeralTipo: TipoDescontoProposta;
  descontoGeralValor: number;
  descontoGeral: number;
  frete: number;
  valorTotal: number;
  pesoTotal: number;
  prazoProducao: string;
  prazoEntrega: string;
  /**
   * Os valores de antes do arredondamento em centavos (`resumoNoCentavo`),
   * para quem GRAVA a partir do resumo carregado (rascunho de NF-e,
   * consolidação do total) e não pode mudar o que grava.
   */
  semArredondar?: Pick<PropostaResumo, "subtotalProdutos" | "descontoGeral" | "valorTotal" | "frete">;
};

export type Proposta = {
  id: string;
  id_int: number;
  cliente: Cadastro;
  /**
   * Percentual do bônus de tabela especial GRAVADO na proposta (linha
   * `desconto_proposta` TABELA_ESPECIAL). `null`/ausente: não há linha — os
   * leitores aplicam 0%. Ver `bonusDaProposta`.
   */
  bonusTabelaEspecial?: number | null;
  /**
   * A proposta tem pagamento confirmado (a regra de `cc__valor_pago`)? Com ele,
   * o bônus gravado está CONGELADO: o formulário usa o gravado e o salvar não o
   * reescreve. Ver `bonusDaEdicao`.
   */
  pagamentoConfirmado?: boolean;
  compradorAutorizado?: CadastroVinculoComercial;
  contato: CadastroContato;
  /**
   * `propostas.contato` e `propostas.id_contato` como gravados. `contato` acima
   * é o do cadastro achado pelo nome (ou o primeiro, sem achar); este campo
   * existe para a edição não trocar o gravado por esse outro. Ver
   * `lib/contato-da-edicao.ts`.
   */
  contatoGravado?: { id: string | null; nome: string } | null;
  enderecoEntrega: CadastroEndereco;
  empresa: string;
  vendedor: string;
  data: string;
  status: PropostaStatus;
  itens: PropostaItem[];
  fretes: PropostaFrete[];
  freteEscolhidoId: string;
  /** propostas.modalidade_frete — quem paga, declarado na aba Fretes. */
  modalidadeFrete: ModalidadeFrete | null;
  /** propostas.id_transportadora_cliente — transportadora definida em FOB. */
  idTransportadoraCliente: number | null;
  resumo: PropostaResumo;
  descontoGeralTipo: TipoDescontoProposta;
  descontoGeralValor: number;
  formaPagamento: string;
  cobrancaStatus: PropostaCobrancaStatus;
  observacoes: string;
  /**
   * `propostas.obs_tecnica` — orientacao tecnica de producao do pedido, um
   * registro por proposta. Escrita pelo vendedor na aba Producao e revisada
   * pelo gerente no Bloco 2 do boletim: os dois editam ESTE campo.
   * Nao se confunde com `observacoes` (`obs_proposta`), que e comercial.
   */
  obsTecnica: string;
  /**
   * `propostas.obs_entrega` — instrucoes de entrega do pedido ("entregar na
   * quinta pela manha"). Mesmo desenho de `obsTecnica`: vendedor na aba
   * Producao / Expedicao, gerente no boletim, os dois na MESMA coluna. Sai no
   * boletim, nos PDFs da OS e nos cards da Expedicao.
   */
  obsEntrega: string;
  /**
   * `propostas.obs_nota_fiscal` (11/11/2026) - "Observacao para a nota fiscal".
   * Vai para as Informacoes Complementares da NF-e e da NFS-e. Editada no bloco 4
   * da aba Geral e na aba Producao / Expedicao / Notas (a MESMA coluna). Nao se
   * confunde com `observacoes` (`obs_proposta`, bloco 10), que e interna.
   */
  obsNotaFiscal: string;
  is_avulso?: boolean;
  clienteNaoCadastrado?: boolean;
  id_faturado?: number | null;
  status_interno?: string;
  /**
   * `propostas.is_prd_aprovado` — se a proposta esta na fila produtiva. A tela
   * de detalhe precisa disso para oferecer "Retirar da Producao" no menu de
   * acoes, com a MESMA condicao que a lista usa.
   */
  is_prd_aprovado?: boolean;
  /** `propostas.libera_nf` — o pedido esta na Fila de Faturamento. Para "Enviar para Fila de Faturamento". */
  libera_nf?: boolean;
  /**
   * `propostas.transporte_categoria` — lista fechada (RETIRA/MOTOBOY/CORREIOS/
   * TRANSPORTADORA). Nula quando ninguem escolheu, inclusive em toda proposta
   * anterior a 22/08/2026. Nao substitui `frete_escolhido`, que segue sendo o
   * rotulo livre, nem `modalidadeFrete`, que diz quem paga.
   */
  transporteCategoria?: TransporteCategoria | null;
  /**
   * `propostas.categoria_frete` — a coluna do painel da Expedicao, com sete
   * valores. DIMENSAO DIFERENTE de `transporteCategoria`, que tem quatro e
   * responde outra pergunta; ver o cabecalho de `lib/categoria-frete.ts`.
   * Nula = nao classificada.
   */
  categoriaFrete?: CategoriaFrete | null;
  /**
   * `propostas.frete_escolhido` cru — o ROTULO livre, exposto so para leitura.
   * A tela usa para mostrar o que estava registrado quando o texto nao
   * classifica em categoria nenhuma ("Frete Incluso", "A definir"). Nunca e
   * reescrito a partir daqui.
   */
  frete_escolhido?: string | null;
  dbValorTotal?: number | null;
  /**
   * `propostas.id_int_pedido_principal`. Preenchido, esta proposta e um PEDIDO
   * COMPLEMENTAR do pedido indicado (mesmo evento): endereco, contato, pagador,
   * modalidade e transportadora sao herdados e travados, e o frete nao e cotado
   * pela tela. Regra: docs/business/PEDIDO-COMPLEMENTAR.md.
   */
  idIntPedidoPrincipal: number | null;
  /** Complementos NAO cancelados desta proposta, quando ela e o principal. */
  complementos: Array<{ idInt: number; statusInterno: string }>;
  /**
   * `propostas.is_copia` + `id_int_origem_copia`: esta proposta nasceu do
   * "Duplicar proposta". `idIntOrigem` e nulo quando a original foi apagada.
   * So alimenta o aviso da tela (lib/aviso-copia.ts); nenhuma regra le isto.
   */
  copia?: { idIntOrigem: number | null } | null;
};

export type PropostaFormState = {
  id_int: string;
  empresa: string;
  vendedor: string;
  status: PropostaStatus;
  emArte?: boolean;
  clienteId: string;
  contatoId: string;
  /**
   * Nome do contato selecionado, resolvido pela tela na hora de salvar.
   * Existe porque contato adicionado direto na proposta vive só no estado da
   * tela (id sintético `cont_prop_<timestamp>`) e nunca esteve em
   * `cadastro.contatos` — sem isto o save não achava o nome e gravava o ID em
   * `propostas.contato`.
   */
  contatoNome?: string;
  enderecoId: string;
  compradorId: string;
  itens: PropostaItem[];
  /** IDs reais de produtos_proposta.id pendentes de DELETE no banco ao salvar */
  deletedProdutoPropostaIds: number[];
  /**
   * `pedidos_modelos.id` removidos na lista rápida de proposta COM cobrança
   * (24/09/2026): lá a lista não grava sozinha, e a exclusão vai no Salvar da
   * proposta. O `saveProposta` só a aplica nos caminhos autorizados pelo
   * `editar-paga` — proposta paga (`force`) e cobrança ativa não paga
   * (`gravarLotesComCobranca`); sem eles, é ignorada. Soma as exclusões de
   * todos os produtos: cada grade acrescenta as suas, nenhuma apaga as das
   * outras.
   */
  deletedModeloIds?: number[];
  pedidosModelos: PedidoModeloState[];
  briefingArtesDraft?: any;
  fretes: PropostaFrete[];
  freteEscolhidoId: string;
  /**
   * A tela trocou, nesta edição, a modalidade, a transportadora, o motoboy ou o
   * card escolhido. Depois da fase de orçamento é o que autoriza o
   * `saveProposta` a recalcular e regravar o frete — sem isto, fica o gravado.
   * Ver `freteSeRecalculaNaGravacao`. Ausente conta como "não mudou".
   */
  freteDeclaracaoAlterada?: boolean;
  /** Quem paga o transporte. Null em proposta anterior a 18/08/2026 ou ainda não declarada. */
  modalidadeFrete: ModalidadeFrete | null;
  /** Categoria do transporte escolhida na lista fechada. Null = nao escolheu. */
  transporteCategoria: TransporteCategoria | null;
  /**
   * A categoria de frete DECLARADA pelo usuario, e so ela.
   *
   * Existe porque `categoriaDoServico` resolve sozinha Correios, Motoboy, Veppo,
   * Sao Miguel, Azul, a retirada e os rotulos de EXTRAS — e devolve `null`
   * justamente onde ninguem tem como saber o meio: transportadora do cadastro em
   * FOB e frete manual. Nesses dois casos, e SO neles, a tela pergunta.
   *
   * A DERIVACAO VENCE ESTE CAMPO no salvamento. Quem declarou aereo e depois
   * trocou para um card do SEDEX fica com CORREIOS, nao com a declaracao velha.
   *
   * Opcional de proposito: quem monta `PropostaFormState` sem ele — o Maestro —
   * segue funcionando, e a proposta nasce sem categoria declarada.
   */
  categoriaFreteDeclarada?: CategoriaFrete | null;
  /** FK para clientes(id_cliente) — só transportadoras cadastradas e ativas. */
  idTransportadoraCliente: number | null;
  /**
   * `propostas.id_int_pedido_principal` — preenchido quando a proposta e um
   * PEDIDO COMPLEMENTAR. Decide as travas da tela e o salvamento neutro de
   * `saveProposta` (sem cotacao, sem colunas herdadas).
   *
   * Opcional pelo mesmo motivo de `categoriaFreteDeclarada`: quem monta
   * `PropostaFormState` sem ele — o Maestro — continua salvando proposta comum.
   */
  idIntPedidoPrincipal?: number | null;
  descontoGeralTipo: TipoDescontoProposta;
  descontoGeralValor: string;
  formaPagamento: string;
  observacoes: string;
  /** `propostas.obs_tecnica` — orientacao tecnica de producao (aba Producao). */
  obsTecnica: string;
  /** `propostas.obs_entrega` — instrucoes de entrega (aba Producao / Expedicao). */
  obsEntrega: string;
  /** `propostas.obs_nota_fiscal` - observacao para a nota fiscal (bloco 4 e aba Producao / Expedicao / Notas). */
  obsNotaFiscal: string;
  isAvulso?: boolean;
  valorProdutosManual?: string;
  valorFreteManual?: string;
  observacoesFreteManual?: string;
  clienteNaoCadastrado?: boolean;
  nomeClienteLivre?: string;
  cepLivre?: string;
  cidadeLivre?: string;
  ufLivre?: string;
};
