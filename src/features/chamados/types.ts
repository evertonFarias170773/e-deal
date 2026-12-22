/** Tipos e listas de "Reportar problema", usados pela tela e pelo servidor. */

/** As sessões do VS Code (uma por arquivo de contexto/). O chamado vai para uma delas. */
export const SESSOES = [
  { nome: "Financeiro", cuida: "cobranças, conferência, troca de forma de recebimento, conta corrente e créditos, Carteira (contas a receber), cancelar e reativar pedido por causa de cobrança" },
  { nome: "Fiscal", cuida: "NF-e, NFS-e, devolução, cancelamento de nota, carta de correção, dados fiscais do destinatário" },
  { nome: "Pedidos e Produção", cuida: "proposta, orçamento, itens, status do pedido, artes, boletim, setores, prazos, fretes, Expedição, Correios, API da Lisiton" },
  { nome: "Bancos", cuida: "registro de boleto, PIX e cartão no banco (C6 e Inter), pagamento que não baixou, layout de boleto" },
  { nome: "Contas a Pagar", cuida: "títulos e parcelas a pagar, fornecedores, notas recebidas, aprovação e baixa" },
  { nome: "Azul", cuida: "AWB, etiqueta, minuta e base de retirada da Azul Cargo" },
  { nome: "ChatGuru", cuida: "avisos ao cliente pelo WhatsApp, contatos do pedido, envio de orçamento" },
  { nome: "Catálogo", cuida: "cadastro de produto, peso, variações, categorias, preços do catálogo" },
  { nome: "Relatórios", cuida: "relatórios, totais de relatório, Dashboard, comissão" },
  { nome: "Área do Cliente", cuida: "área do cliente do site, login por código, orçamento feito pelo site" },
  { nome: "Layout e Estilo", cuida: "aparência, cores, menu, tema escuro, tela em celular" },
  { nome: "Manual–Maestro", cuida: "fichas do manual e respostas do Maestro" },
  { nome: "BANCO–SQL", cuida: "perfis, permissões, acesso de usuário, lentidão, correção de dado direto no banco" }
] as const;

export const NOMES_DAS_SESSOES: string[] = SESSOES.map((s) => s.nome);

export const URGENCIAS = ["ALTA", "MEDIA", "BAIXA"] as const;
export type Urgencia = (typeof URGENCIAS)[number];
export const ROTULO_URGENCIA: Record<Urgencia, string> = { ALTA: "Alta", MEDIA: "Média", BAIXA: "Baixa" };

export const ESPERAS = ["SIM", "NAO", "NAO_INFORMADO"] as const;
export type ClienteEsperando = (typeof ESPERAS)[number];
export const ROTULO_ESPERA: Record<ClienteEsperando, string> = { SIM: "sim", NAO: "não", NAO_INFORMADO: "não informado" };

export const STATUS_CHAMADO = ["NOVO", "EM_ANDAMENTO", "RESOLVIDO"] as const;
export type StatusChamado = (typeof STATUS_CHAMADO)[number];
export const ROTULO_STATUS: Record<StatusChamado, string> = {
  NOVO: "Novo",
  EM_ANDAMENTO: "Em andamento",
  RESOLVIDO: "Resolvido"
};

/** USUARIO só conversa e vê o que é dele, sem texto pronto nem custo; GESTOR vê tudo e muda o status. */
export type PapelChamados = "USUARIO" | "GESTOR";

export type DadoLido = { item: string; valor: string; fonte: string };

/** O que a IA entrega por problema (antes de o servidor conferir e montar o texto). */
export type ChamadoDaIa = {
  sessao: string;
  titulo: string;
  urgencia: Urgencia;
  cliente_esperando: ClienteEsperando;
  pedidos: string[];
  cobrancas: string[];
  notas: string[];
  /** As palavras com que a pessoa mandou registrar sem pedido; vazio no caso normal. */
  autorizacao_sem_pedido: string;
  errado: string;
  esperado: string;
  dados_lidos: DadoLido[];
  faca: string;
  nao: string;
  pare_se: string;
};

export type Chamado = {
  id: number;
  conversa_id: number;
  criado_por_nome: string | null;
  sessao: string;
  titulo: string;
  urgencia: Urgencia;
  cliente_esperando: ClienteEsperando;
  pedidos: string[];
  cobrancas: string[];
  notas: string[];
  nao_conferidos: string[];
  errado: string;
  esperado: string;
  dados_lidos: DadoLido[];
  /** Só vem para o gestor. */
  texto_pronto?: string;
  /** Só vem para o gestor. Tarefa atual do chamado; null = sem tarefa. */
  tarefa_id?: number | null;
  status: StatusChamado;
  status_em: string;
  created_at: string;
};

export type UsoDaConversa = {
  tokens_entrada: number;
  tokens_saida: number;
  tokens_cache_lidos: number;
  tokens_cache_gravados: number;
  custo_usd: number | null;
  modelo: string;
};

export type Conversa = { id: number; titulo: string; created_at: string; atualizado_em: string };

export type MensagemDaTela = {
  id: number;
  origem: "PESSOA" | "IA";
  texto: string;
  created_at: string;
  anexos: string[];
};

export const MAX_TEXTO = 8000;
export const MAX_PRINTS_POR_MENSAGEM = 3;
export const MAX_PRINTS_POR_CONVERSA = 10;
export const MAX_MENSAGENS_POR_CONVERSA = 40;
export const BUCKET_CHAMADOS = "chamados-anexos";
