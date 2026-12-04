export type ProdutoCategoria = string;

export type ProdutoNivelSeguranca = string;

export type ProdutoFoto = {
  id: string;
  idProduto: number;
  nomeProduto: string;
  imagensURL: string;
  principal?: boolean;
};

export type VariacaoGlobal = {
  id_variacao: number;
  nome: string;
  descricao: string;
  is_ativo: boolean;
};

export type TipoVariacao = {
  id: string;
  id_variacao: number;
  variacao: string;
  v_extra: number;
  peso: number;
  ref: string;
  is_ativo: boolean;
};

export type ProdutoVariacaoVinculo = {
  id: string;
  id_produto: number;
  id_variacao: number;
  is_obrigatorio: boolean;
  is_multiplo: boolean;
};

export type ProdutoVariacaoDetalhada = ProdutoVariacaoVinculo & {
  variacao: VariacaoGlobal;
  tipos: TipoVariacao[];
  /**
   * Opcoes do grupo que ESTE produto nao oferece (`produto_variacoes.opcoes_desligadas`,
   * ids de `tipos_variacoes` em texto, como `TipoVariacao.id`). Vazia ou ausente = todas.
   */
  opcoesDesligadas?: string[];
  /**
   * "Trazer selecionado" (`produto_variacoes.opcoes_padrao`): opcoes que ja vem escolhidas
   * ao adicionar o produto no orcamento e no site. So opcao ativa neste produto.
   */
  opcoesPadrao?: string[];
};

export type Produto = {
  id: string;
  created_at: string | null;
  id_produto: number;
  nomeReal: string;
  categoria: ProdutoCategoria;
  formato: string;
  valorUnt: number;
  valorFixo: number;
  /** `null` = nao carregado (vive em `produtos_custo`). */
  valor_custo: number | null;
  peso: number;
  prazo: string;
  /**
   * Prazo de producao em DIAS UTEIS (public.produtos.prazo_dias_uteis).
   *
   * Nulo e valor legitimo: significa "sem prazo utilizavel", nao zero. 11 dos 79
   * produtos estao assim em producao — 10 sem cadastro e 1 com texto ambiguo.
   *
   * Convive com `prazo`, que continua sendo texto livre e continua sendo a fonte
   * de todas as leituras atuais, inclusive de prazo-producao.ts. A troca da fonte
   * e rodada propria.
   */
  prazo_dias_uteis: number | null;
  nivelSeg: ProdutoNivelSeguranca;
  fraseCons: string;
  descricao: string;
  personalizacao: string;
  apelidos: string[];
  ativo: boolean;
  is_estoque: boolean;
  is_variacao: boolean;
  is_multiplo: boolean;
  cod_beneficio: string;
  ncm: string;
  descri_ncm: string;
  /** Nome na nota fiscal (NF-e e NFS-e). Vazio = a nota usa o nome do produto. */
  nome_fiscal: string;
  cest: string;
  origem: string;
  cod_origem: number | null;
  cod_bar: string;
  und_medida: string;
  cfop_interno: string;
  cfop_interestadual: string;
  unidade_comercial: string;
  unidade_tributavel: string;
  icms_origem: string;
  icms_situacao_tributaria: string;
  pis_situacao_tributaria: string;
  cofins_situacao_tributaria: string;
  informacoes_fiscais: string;
  id_formato?: string | null;
  id_modelo_cor?: string | null;
  quantidade_minima_venda?: number | null;
  tipo_blocagem?: string | null;
  id_gabarito?: number | null;
  setor_pcp?: string | null;
  /** "Frente e Verso" do cadastro: o verso com que o modelo NOVO deste produto nasce. Nulo = SÓ FRENTE. */
  verso_padrao?: string | null;
  fotos: ProdutoFoto[];
  variacoes: ProdutoVariacaoDetalhada[];
};

export type ProdutoFormState = {
  id_produto: string;
  nomeReal: string;
  categoria: ProdutoCategoria;
  formato: string;
  valorUnt: string;
  valorFixo: string;
  valor_custo: string;
  cod_beneficio: string;
  ncm: string;
  descri_ncm: string;
  /** Nome na nota fiscal (NF-e e NFS-e). Vazio = a nota usa o nome do produto. */
  nome_fiscal: string;
  cest: string;
  origem: string;
  cod_origem: string;
  cod_bar: string;
  und_medida: string;
  is_multiplo: boolean;
  cfop_interno: string;
  cfop_interestadual: string;
  unidade_comercial: string;
  unidade_tributavel: string;
  icms_origem: string;
  icms_situacao_tributaria: string;
  pis_situacao_tributaria: string;
  cofins_situacao_tributaria: string;
  informacoes_fiscais: string;
  peso: string;
  prazo: string;
  /** String porque vem de `<input>`. Vazio = nulo no banco, nunca zero. */
  prazo_dias_uteis: string;
  nivelSeg: ProdutoNivelSeguranca;
  fraseCons: string;
  descricao: string;
  personalizacao: string;
  apelidos: string;
  ativo: boolean;
  is_estoque: boolean;
  is_variacao: boolean;
  id_formato: string;
  id_modelo_cor: string;
  quantidade_minima_venda: string;
  tipo_blocagem: string;
  id_gabarito: string;
  setor_pcp: string;
  /** Vazio = sem valor (nulo no banco). */
  verso_padrao: string;
  fotos: ProdutoFoto[];
  variacoes: ProdutoVariacaoDetalhada[];
  /**
   * Campos OPCIONAIS que o boletim imprime para este produto — as linhas de
   * `public.produto_boletim_campos`. Nome do produto, quantidade e nome do
   * modelo sao obrigatorios e nao entram aqui.
   */
  boletimCampos: string[];
};
