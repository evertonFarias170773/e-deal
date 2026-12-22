/** Tipos e listas de "Reportar problema", usados pela tela e pelo servidor. */

export const URGENCIAS = ["ALTA", "MEDIA", "BAIXA"] as const;
export type Urgencia = (typeof URGENCIAS)[number];
export const ROTULO_URGENCIA: Record<Urgencia, string> = { ALTA: "Alta", MEDIA: "Média", BAIXA: "Baixa" };

export const ESPERAS = ["SIM", "NAO", "NAO_INFORMADO"] as const;
export type ClienteEsperando = (typeof ESPERAS)[number];
export const ROTULO_ESPERA: Record<ClienteEsperando, string> = { SIM: "sim", NAO: "não", NAO_INFORMADO: "não informado" };

export const TIPOS_DO_RELATO = ["ERRO", "MELHORIA"] as const;
export type TipoDoRelato = (typeof TIPOS_DO_RELATO)[number];
export const ROTULO_TIPO: Record<TipoDoRelato, string> = { ERRO: "erro", MELHORIA: "melhoria" };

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

/** As partes do relato que a IA escreve. */
export type PartesDoRelato = {
  impacto: string;
  cliente: string;
  /** O que a pessoa fez. */
  fez: string;
  aconteceu: string;
  esperava: string;
  suspeita: string;
  /** Regra dita pela pessoa, nas palavras dela. */
  regra: string;
  /** O que o agente já orientou na conversa. */
  orientado: string;
  outros: string;
  sem_resposta: string;
};

/** O que a IA entrega por problema (antes de o servidor conferir e montar o texto). */
export type RelatoDaIa = PartesDoRelato & {
  /** Número do relato aberto em que este entra; 0 = relato novo. */
  juntar_em: number;
  /** As palavras com que a pessoa confirmou o resumo. */
  confirmacao: string;
  resumo: string;
  tipo: TipoDoRelato;
  urgencia: Urgencia;
  cliente_esperando: ClienteEsperando;
  pedidos: string[];
  cobrancas: string[];
  notas: string[];
  /** As palavras com que a pessoa mandou registrar sem pedido; vazio no caso normal. */
  autorizacao_sem_pedido: string;
  dados_lidos: DadoLido[];
  /** `numero`: posição do print na conversa, a partir de 1. */
  prints: { numero: number; mostra: string }[];
};

/** `chamados.relato`: tudo o que é preciso para refazer o texto quando algo é juntado. */
export type RelatoGuardado = PartesDoRelato & {
  quem: string[];
  leituras: { quando: string; dados: DadoLido[] }[];
  originais: { conversa: number; quem: string; textos: string[] }[];
  prints: { id: string; mostra: string }[];
  sem_pedido: string;
};

export type Chamado = {
  id: number;
  conversa_id: number;
  criado_por_nome: string | null;
  /** Só no formato antigo. */
  sessao: string | null;
  /** null = chamado do formato antigo (bloco para a sessão), de antes do relato. */
  tipo: TipoDoRelato | null;
  /** Última vez em que algo foi juntado ao relato. */
  atualizado_em: string | null;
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
  /** Só vem para o gestor: os prints do relato, para baixar. */
  prints?: { id: string }[] | null;
  /** Só vem para o gestor. Tarefa atual do chamado; null = sem tarefa. */
  tarefa_id?: number | null;
  status: StatusChamado;
  status_em: string;
  created_at: string;
};

const dataHora = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });

/** Primeira linha do texto copiado. O número só existe depois de gravar, por isso fica fora de `texto_pronto`. */
export function cabecalhoDoChamado(c: Pick<Chamado, "id" | "tipo" | "created_at" | "atualizado_em">): string {
  if (!c.tipo) return `Chamado nº ${c.id}`;
  return `RELATO nº ${c.id} · ${dataHora(c.created_at)}${c.atualizado_em ? ` · atualizado em ${dataHora(c.atualizado_em)}` : ""}`;
}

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
