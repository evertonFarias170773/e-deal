import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Modelo único de relatório (24/10/2026).
 *
 * Cada relatório é um módulo em `definicoes/` que exporta UM objeto
 * `RelatorioDef` e entra na lista de `registro.ts`. A página base
 * (`ReportPage`), a rota de dados (`/api/relatorios/[slug]`) e o menu leem só
 * esse objeto: acrescentar ou alterar um relatório não mexe em outro nem na base.
 *
 * Tudo aqui é puro (sem React, sem servidor): a mesma definição roda no
 * navegador (filtros, colunas, CSV) e na rota (permissão, argumentos da RPC).
 * A soma e a agregação acontecem no banco; o navegador só ordena e exibe.
 */

export type AreaRelatorio =
  | "vendas"
  | "financeiro"
  | "producao"
  | "expedicao"
  | "produtos"
  | "infraestrutura";

/**
 * Atalhos de período. "mes" vai do dia 1º até hoje (relatório de coisa que já aconteceu);
 * "mes_completo" e "proximo_mes" olham para a frente (relatório de vencimento, por exemplo).
 */
export type PresetPeriodo = "hoje" | "mes" | "mes_completo" | "proximo_mes" | "mes_anterior" | "custom";

export type Opcao = { valor: string; rotulo: string };

export type FiltroDef = {
  /** Nome do parâmetro na URL e no pedido à rota. */
  chave: string;
  rotulo: string;
  /** Rótulo da opção "sem filtro". */
  todasRotulo: string;
  /** Opções fixas. Com elas, a rota só aceita um desses valores. */
  opcoes?: Opcao[];
  /** Opções vindas do banco, carregadas no navegador (ex.: vendedores). */
  carregarOpcoes?: () => Promise<Opcao[]>;
};

export type TipoColuna = "texto" | "inteiro" | "moeda" | "data" | "percentual";

/** Linha de relatório: um registro plano, por id de coluna. */
export type LinhaRelatorio = Record<string, string | number | null>;

export type ColunaDef = {
  /** Chave do valor dentro da linha. */
  id: string;
  titulo: string;
  tipo: TipoColuna;
  /** Padrão: texto à esquerda, número/moeda à direita. */
  alinhamento?: "left" | "right" | "center";
  /** Opcional: texto do número na tela e no CSV (ex.: "falta R$ 10,00"). Ordena pelo número. */
  formatar?: (valor: number) => string;
  /** Opcional: a célula com este número aparece em destaque (cor de retrabalho, negrito). */
  realce?: (valor: number) => boolean;
};

export type CardResumo = {
  titulo: string;
  valor: string;
  descricao: string;
  tom?: "success" | "info" | "warning" | "danger" | "neutral";
};

/** Linha de subtotal ou total, calculada pelo banco (ex.: por forma de pagamento). */
export type Subtotal = {
  grupo: "forma" | "empresa" | "total";
  chave: string;
  rotulo: string;
  quantidade: number;
  valor: number;
  /** Observação curta mostrada ao lado (ex.: "Sem movimento no banco"). */
  nota?: string;
};

/** Resultado já normalizado: o que a tela exibe. */
export type ResultadoRelatorio = {
  linhas: LinhaRelatorio[];
  /** Linha de total, por id de coluna. Vem do banco, nunca somada na tela. */
  total: Record<string, string | number | null>;
  /** De 3 a 5 cards. */
  cards: CardResumo[];
  /** Subtotais opcionais, mostrados abaixo dos cards e levados ao PDF. */
  subtotais?: Subtotal[];
  /** Avisos para quem lê (ex.: arquivo que falta). Aparecem na tela, em destaque. */
  avisos?: string[];
  /** Dados de apoio do próprio relatório (ex.: emitente), usados só pelo seu PDF e pelo seu zip. */
  extras?: Record<string, unknown>;
  /**
   * Opções de filtro que dependem do período (ex.: transportadoras dos despachos), por chave
   * do filtro. A tela usa quando o filtro não tem `opcoes` fixas. Opcional.
   */
  opcoesDosFiltros?: Record<string, Opcao[]>;
  /** Tabela de resumo opcional, mostrada antes da lista (ex.: totais por categoria). */
  resumo?: {
    titulo: string;
    colunas: ColunaDef[];
    linhas: LinhaRelatorio[];
    total: Record<string, string | number | null>;
  };
  /** Mais de uma tabela de resumo, uma depois da outra (ex.: por empresa, por vendedor). */
  resumos?: ResumoRelatorio[];
  /** Só em relatório com `paginacao`: a página que a rota de dados devolveu. */
  paginacao?: PaginaDoRelatorio;
};

export type ResumoRelatorio = NonNullable<ResultadoRelatorio["resumo"]>;

/** Página devolvida pela rota de dados. Total e cards continuam sendo do período inteiro. */
export type PaginaDoRelatorio = {
  pagina: number;
  tamanho: number;
  totalLinhas: number;
  totalPaginas: number;
};

/* ── PDF (base reaproveitável: ver pdf/RelatorioPdfDocument.tsx) ─────────────── */

export type ColunaPdf = { titulo: string; largura: number; alinhamento?: "left" | "right" | "center" };

export type SecaoPdf = {
  titulo: string;
  nota?: string;
  colunas: ColunaPdf[];
  /** Células já formatadas (texto). */
  linhas: string[][];
  subtotal?: { rotulo: string; valor: string };
  /** Linha final em negrito, uma célula por coluna (ex.: "Total 42 notas" com as somas). */
  linhaTotal?: string[];
  /** Opcional: a seção não se divide entre páginas, ou começa em página nova. Sem ele, quebra onde der. */
  quebra?: "inteira" | "nova_pagina";
};

/** Tudo que o gerador de PDF precisa; o texto já vem pronto da definição. */
export type ModeloPdf = {
  titulo: string;
  /** Empresa e período: vazio, a linha não sai. */
  empresa: string;
  periodo: string;
  filtros: string[];
  criterio: string;
  secoes: SecaoPdf[];
  resumo: { rotulo: string; valor: string; destaque?: boolean }[];
  /** Parágrafos finais (fonte, avisos). */
  notas?: string[];
  geradoEm: string;
  geradoPor: string;
};

/** O que a rota repassa à definição para montar o PDF. */
export type ContextoPdf = {
  consulta: ConsultaRelatorio;
  /** "Ideal Gráfica", "Todas as empresas"... */
  empresa: string;
  /** Filtros legíveis ("Forma de pagamento: PIX"). */
  filtros: string[];
  geradoEm: string;
  geradoPor: string;
};

/** O que a rota repassa à definição depois de validar. */
export type ConsultaRelatorio = {
  inicio: string;
  fim: string;
  /** Valor de cada filtro da definição ("" = sem filtro). */
  filtros: Record<string, string>;
};

export type RelatorioDef = {
  /** Único em toda a lista; vira parte do endereço e da rota de dados. */
  slug: string;
  /**
   * Opcional: escolha no topo da tela entre este relatório e outros no mesmo endereço (ex.: NF-e |
   * NFS-e). Sem valor na URL, vale este. As variantes têm de ter o mesmo `slug` e a mesma
   * `permissao`. Resolvida por `lib/variantes.ts`, igual na tela e no servidor.
   */
  variantes?: {
    /** Nome do parâmetro na URL e no pedido à rota. */
    chave: string;
    rotulo: string;
    /** Rótulo deste relatório na escolha. */
    rotuloPadrao: string;
    outras: { valor: string; rotulo: string; relatorio: RelatorioDef }[];
  };
  /** Opcional: começo do nome do CSV, quando não é o `slug`. */
  nomeCsv?: string;
  area: AreaRelatorio;
  titulo: string;
  descricao: string;
  /** Chave do catálogo de permissões. A rota e a página conferem a mesma. */
  permissao: string;

  /** Cabeçalho: qual data o relatório usa, escrito para quem lê. */
  dataReferencia: {
    /** Ex.: "Data do pagamento". */
    rotulo: string;
    /** O que entra e o que fica de fora, em uma ou duas frases. */
    criterio: string;
  };
  /** Opcional: a data usada quando ela depende do filtro. Sem ele, vale `dataReferencia`. */
  dataReferenciaDe?: (filtros: Record<string, string>) => { rotulo: string; criterio: string };

  periodo: {
    presets: PresetPeriodo[];
    padrao: PresetPeriodo;
    /** Período máximo em dias (protege o banco). */
    maxDias: number;
  };

  /** Opcional: retrato do momento. A tela não mostra período e o CSV leva só o dia. */
  semPeriodo?: boolean;

  filtros: FiltroDef[];
  /**
   * Frase que depende do filtro ativo (ex.: "Valor mostrado: sem frete."), somada ao
   * cabeçalho da tela. Opcional.
   */
  notaDosFiltros?: (filtros: Record<string, string>) => string;
  colunas: ColunaDef[];
  /**
   * Opcional: id da coluna que separa a lista em blocos, na ordem em que `normalizar` entregou.
   * A ordenação vale dentro do bloco. Não combina com `paginacao` nem com `acoes/`.
   */
  agruparPor?: string;
  ordenacaoPadrao: { coluna: string; direcao: "asc" | "desc" };

  /**
   * Opcional, para lista longa: a rota de dados devolve à tela uma página de `tamanho` linhas,
   * na ordem em que `normalizar` entregou (a tela não reordena). Total e cards são do período
   * inteiro; CSV (`pagina=todas`) e PDF levam todas as linhas. Sem este campo, nada muda.
   */
  paginacao?: { tamanho: number };

  /**
   * De onde vêm os dados — uma das duas formas (a rota roda a que existir):
   * - `rpc`: função do banco que já devolve tudo agregado (preferida);
   * - `consultar`: consulta direta com o cliente da sessão do usuário, para fonte que é
   *   tabela e não precisa de função nova. Roda só na rota (servidor), nunca no navegador.
   */
  rpc?: {
    nome: string;
    argumentos: (consulta: ConsultaRelatorio) => Record<string, unknown>;
  };
  consultar?: (
    supabase: SupabaseClient,
    consulta: ConsultaRelatorio
  ) => PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }>;
  /** Transforma a resposta (da RPC ou de `consultar`) em linhas, total e cards. Roda na rota. */
  normalizar: (resposta: unknown) => ResultadoRelatorio;
  /**
   * Opcional: roda no servidor depois de `normalizar`, com o cliente de serviço (leitura de
   * arquivos privados). Só lê; devolve o resultado enriquecido (avisos, extras).
   */
  complementar?: (resultado: ResultadoRelatorio, servico: SupabaseClient | null) => Promise<ResultadoRelatorio>;
  /** Opcional: com ele, a página mostra Baixar XML (zip) e a rota `/xml` monta o arquivo. */
  zip?: {
    rotulo: string;
    nomeArquivo: (consulta: ConsultaRelatorio) => string;
    montar: (resultado: ResultadoRelatorio, servico: SupabaseClient) => Promise<ArquivosDoZip>;
  };
  /** Opcional: com ele, a página mostra Baixar PDF e Imprimir. */
  pdf?: {
    nomeArquivo: (consulta: ConsultaRelatorio) => string;
    montar: (resultado: ResultadoRelatorio, contexto: ContextoPdf) => ModeloPdf;
  };
};

/** Arquivos que vão para o zip e os que faltaram (o zip sai com os que existem). */
export type ArquivosDoZip = {
  arquivos: { nome: string; conteudo: Uint8Array }[];
  ausentes: string[];
};

/** Dados de uma área do menu. */
export type AreaDef = {
  id: AreaRelatorio;
  rotulo: string;
  descricao: string;
};
