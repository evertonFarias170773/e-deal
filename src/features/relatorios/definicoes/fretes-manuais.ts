import { formatCurrency } from "@/lib/formatters/currency";
import { carregarVendedores } from "../lib/opcoes";
import type { LinhaRelatorio, RelatorioDef, ResultadoRelatorio } from "../types";

/**
 * Fretes manuais — rastreio para a diretoria (20/12/2026, decisão do Everton).
 *
 * Dados: `rpc_relatorio_fretes_manuais` (migration 20261220a). Uma linha por
 * lançamento do formulário "Frete manual" da aba Fretes (`fretes_manuais`), com
 * quem lançou, contato na transportadora, número da cotação, peso considerado e
 * o peso atual do pedido. "Em uso" = o lançamento é o frete escolhido do pedido
 * hoje. Frete manual de antes do formulário não tem lançamento e não aparece.
 * A função confere a permissão `relatorios.vendas_pagas` (a do relatório Vendas).
 */

type LinhaApi = {
  id: number;
  id_int: number;
  vendedor: string | null;
  status: string | null;
  lancado_em: string;
  lancado_por: string | null;
  transportadora: string;
  servico: string;
  valor: number | string;
  prazo: string;
  contato: string;
  numero_cotacao: string | null;
  sem_numero_motivo: string | null;
  peso_considerado: number | string;
  peso_atual: number | string;
  em_uso: boolean;
  tem_anexo: boolean;
};

type RespostaApi = {
  totais?: { lancamentos?: number; pedidos?: number; em_uso?: number; valor?: number | string; acima_do_considerado?: number };
  linhas?: LinhaApi[];
};

const n = (v: number | string | null | undefined) => Number(v ?? 0);

/** Dia em São Paulo, AAAA-MM-DD (a coluna "data" do relatório). */
function diaSP(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(iso));
}

function horaSP(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}

export function pesoEmKg(gramas: number): string {
  return `${(gramas / 1000).toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 3 })} kg`;
}

export function normalizarFretesManuais(resposta: unknown): ResultadoRelatorio {
  const r = (resposta ?? {}) as RespostaApi;
  const t = r.totais ?? {};

  const linhas: LinhaRelatorio[] = (r.linhas ?? []).map((l) => {
    const considerado = n(l.peso_considerado);
    const atual = n(l.peso_atual);
    return {
      pedido: l.id_int,
      vendedor: l.vendedor ?? "",
      data: diaSP(l.lancado_em),
      hora: horaSP(l.lancado_em),
      lancado_por: l.lancado_por ?? "",
      transportadora: l.transportadora,
      servico: l.servico,
      valor: n(l.valor),
      prazo: l.prazo,
      contato: l.contato,
      cotacao: l.numero_cotacao ? l.numero_cotacao : `Sem número: ${l.sem_numero_motivo ?? ""}`,
      peso_considerado: considerado,
      peso_atual: atual,
      acima: atual - considerado >= 1 ? "Sim" : "Não",
      em_uso: l.em_uso ? "Sim" : "Não",
      anexo: l.tem_anexo ? "Sim" : "Não"
    };
  });

  const lancamentos = n(t.lancamentos);
  return {
    linhas,
    total: {
      pedido: `${lancamentos} ${lancamentos === 1 ? "lançamento" : "lançamentos"}`,
      valor: n(t.valor)
    },
    cards: [
      {
        titulo: "Lançamentos",
        valor: String(lancamentos),
        descricao: "Fretes manuais lançados no período.",
        tom: "info"
      },
      {
        titulo: "Pedidos",
        valor: String(n(t.pedidos)),
        descricao: "Pedidos com frete manual lançado no período.",
        tom: "neutral"
      },
      {
        titulo: "Em uso",
        valor: String(n(t.em_uso)),
        descricao: "Lançamentos que são o frete escolhido do pedido hoje.",
        tom: "neutral"
      },
      {
        titulo: "Valor lançado",
        valor: formatCurrency(n(t.valor)),
        descricao: "Soma do valor cobrado de todos os lançamentos.",
        tom: "success"
      },
      {
        titulo: "Peso acima do considerado",
        valor: String(n(t.acima_do_considerado)),
        descricao: "Em uso e com o pedido mais pesado que o peso considerado: a cobrança e a liberação ficam travadas.",
        tom: n(t.acima_do_considerado) > 0 ? "warning" : "neutral"
      }
    ]
  };
}

export const fretesManuais: RelatorioDef = {
  slug: "fretes-manuais",
  area: "vendas",
  titulo: "Fretes manuais",
  descricao: "Fretes lançados à mão na aba Fretes: transportadora, valor, contato, número da cotação e pesos.",
  permissao: "relatorios.vendas_pagas",

  dataReferencia: {
    rotulo: "Data do lançamento",
    criterio:
      "O frete manual entra no período pelo dia em que foi gravado (o Salvar da proposta, horário de Brasília). Cada lançamento é uma linha, mesmo que o vendedor tenha trocado o frete depois: a coluna \"Em uso\" diz se ele ainda é o frete escolhido. Fretes manuais de antes de 20/12/2026 não têm lançamento e não aparecem. O peso atual é a soma dos itens ativos do pedido agora."
  },

  periodo: { presets: ["hoje", "mes", "mes_anterior", "custom"], padrao: "mes", maxDias: 366 },

  filtros: [{ chave: "vendedor", rotulo: "Vendedor", todasRotulo: "Todos os vendedores", carregarOpcoes: carregarVendedores }],

  colunas: [
    { id: "pedido", titulo: "Pedido", tipo: "inteiro", alinhamento: "left", formatar: (v) => String(v) },
    { id: "vendedor", titulo: "Vendedor", tipo: "texto" },
    { id: "data", titulo: "Data", tipo: "data" },
    { id: "hora", titulo: "Hora", tipo: "texto" },
    { id: "lancado_por", titulo: "Lançado por", tipo: "texto" },
    { id: "transportadora", titulo: "Transportadora", tipo: "texto" },
    { id: "servico", titulo: "Serviço", tipo: "texto" },
    { id: "valor", titulo: "Valor", tipo: "moeda" },
    { id: "prazo", titulo: "Prazo", tipo: "texto" },
    { id: "contato", titulo: "Contato", tipo: "texto" },
    { id: "cotacao", titulo: "Nº da cotação", tipo: "texto" },
    { id: "peso_considerado", titulo: "Peso considerado", tipo: "inteiro", formatar: pesoEmKg },
    { id: "peso_atual", titulo: "Peso atual", tipo: "inteiro", formatar: pesoEmKg },
    { id: "acima", titulo: "Acima do considerado", tipo: "texto", alinhamento: "center" },
    { id: "em_uso", titulo: "Em uso", tipo: "texto", alinhamento: "center" },
    { id: "anexo", titulo: "Anexo", tipo: "texto", alinhamento: "center" }
  ],
  ordenacaoPadrao: { coluna: "data", direcao: "desc" },

  rpc: {
    nome: "rpc_relatorio_fretes_manuais",
    argumentos: ({ inicio, fim, filtros }) => ({
      p_data_inicio: inicio,
      p_data_fim: fim,
      p_vendedores: filtros.vendedor ? [filtros.vendedor] : null
    })
  },
  normalizar: normalizarFretesManuais
};
