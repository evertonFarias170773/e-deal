/**
 * Trocar forma de recebimento (16/12/2026, caso 26187) — regras puras, sem I/O.
 *
 * Origem FATURADO da troca de forma de pagamento: a cobrança faturada de um
 * pedido já vendido (com nota autorizada, entregue) passa a ser recebida por
 * E-Crédito ou E-Permuta, pelo mesmo valor. A nota e a venda continuam.
 *
 * A troca de PIX e de boleto à vista do C6 (`troca-forma-pagamento.ts`, rota
 * `trocar-forma-pagamento`) NÃO muda: esta origem tem rota própria
 * (`/api/cobrancas/trocar-forma-recebimento`) e a função do banco
 * `fin_troca_recebimento_faturado` (migration 20261216b), que confere tudo de
 * novo e faz a troca numa transação só.
 */
import { TODAS_AS_RECUSAS, type CodigoVeredito } from "@/features/cobrancas/cancelamento-elegibilidade";
import { formatCurrency } from "@/lib/formatters/currency";
import { ehCobrancaForaDaProposta } from "@/features/cobrancas/lib/cobranca-reenvio";
import { PREFIXO_TROCA_EM_ANDAMENTO } from "@/features/cobrancas/troca-forma-pagamento";

/** Tipos de origem: o faturado com título (a família faturado sem os subtipos sem título). */
const TIPOS_DE_ORIGEM = ["E-FATURADO", "FATURADO", "EFATURADO"];

/** Status em que a faturada ainda está em aberto. */
const STATUS_DE_ORIGEM = ["A-VENCER", "VENCIDO"];

function normalizar(valor: unknown): string {
  return String(valor ?? "").trim().toUpperCase().replace(/_/g, "-");
}

export function ehOrigemFaturado(tipoCobranca: unknown): boolean {
  return TIPOS_DE_ORIGEM.includes(normalizar(tipoCobranca));
}

export type CobrancaParaTrocaDeRecebimento = {
  tipo_cobranca: string | null;
  status: string | null;
  paid_at?: string | null;
};

/** A tela mostra a ação? Faturada em aberto. O resto quem decide é o servidor. */
export function cobrancaAceitaTrocaDeRecebimento(cobranca: CobrancaParaTrocaDeRecebimento): boolean {
  if (!ehOrigemFaturado(cobranca.tipo_cobranca)) return false;
  if (cobranca.paid_at != null) return false;
  return STATUS_DE_ORIGEM.includes(normalizar(cobranca.status));
}

/**
 * Recusas de cancelamento que valem nesta troca: todas, menos nota
 * autorizada, produção ativa (que inclui ENTREGUE) e título em aberto — este
 * a troca resolve, baixando o título no banco antes. Dinheiro recebido, título
 * pago, vínculo ambíguo e crédito consumido continuam barrando.
 */
export const RECUSAS_DA_TROCA_DE_RECEBIMENTO: readonly CodigoVeredito[] = TODAS_AS_RECUSAS.filter(
  (codigo) => codigo !== "NOTA_AUTORIZADA" && codigo !== "PRODUCAO_ATIVA" && codigo !== "TITULO_EM_ABERTO"
);

export type DestinoDaTrocaDeRecebimento = {
  tipo: "E-CREDITO" | "E-PERMUTA";
  rotulo: string;
  consomeCredito: boolean;
};

/**
 * Nenhum dos dois pede condição de pagamento (16/12/2026, pedido do Everton):
 * a E-Permuta não tem prazo — nasce sem condição e sem vencimento e quita na
 * liberação do financeiro, como hoje.
 */
export const DESTINOS_DA_TROCA_DE_RECEBIMENTO: readonly DestinoDaTrocaDeRecebimento[] = [
  { tipo: "E-CREDITO", rotulo: "E-Crédito", consomeCredito: true },
  { tipo: "E-PERMUTA", rotulo: "E-Permuta", consomeCredito: false }
];

export function destinoDaTrocaDeRecebimento(tipo: unknown): DestinoDaTrocaDeRecebimento | null {
  const alvo = normalizar(tipo);
  return DESTINOS_DA_TROCA_DE_RECEBIMENTO.find((d) => d.tipo === alvo) ?? null;
}

export type PagamentoDaTrocaDeRecebimento = CobrancaParaTrocaDeRecebimento & {
  id: string;
  id_int: number | null;
  id_cliente: number | null;
  id_pagamento: string | null;
  valor: number | string | null;
  reserva_estado: string | null;
  id_pendencia: number | null;
  motivo_troca: string | null;
  chave_reenvio?: string | null;
  id_troca_frete?: number | string | null;
};

export type RecusaDaTrocaDeRecebimento = { code: string; message: string; httpStatus: number };

/** O que a troca exige da faturada, além do veredito. Primeira recusa ou null. */
export function recusaDaCobrancaParaTrocaDeRecebimento(p: PagamentoDaTrocaDeRecebimento): RecusaDaTrocaDeRecebimento | null {
  if (!ehOrigemFaturado(p.tipo_cobranca)) {
    return { code: "TIPO_NAO_ACEITO", httpStatus: 409, message: "A troca de forma de recebimento vale só para cobrança faturada." };
  }
  if (p.id_int == null || p.id_cliente == null) {
    return { code: "SEM_PROPOSTA", httpStatus: 409, message: "A troca só vale para cobrança ligada a um pedido e a um pagador." };
  }
  if (ehCobrancaForaDaProposta(p)) {
    return {
      code: "COBRANCA_FORA_DA_PROPOSTA",
      httpStatus: 409,
      message: "Esta é a cobrança do frete do reenvio ou da diferença de frete: a forma não se troca aqui."
    };
  }
  if (p.paid_at != null || !STATUS_DE_ORIGEM.includes(normalizar(p.status))) {
    return { code: "NAO_EM_ABERTO", httpStatus: 409, message: "Só dá para trocar a forma de uma cobrança faturada em aberto." };
  }
  if (p.reserva_estado === "RESERVA_ATIVA" || p.id_pendencia != null) {
    return { code: "CONTA_CORRENTE", httpStatus: 409, message: "Cobrança vinculada à Conta Corrente. A troca não vale para ela." };
  }
  if (String(p.motivo_troca ?? "").trim()) {
    return {
      code: "TROCA_EM_ANDAMENTO",
      httpStatus: 409,
      message: String(p.motivo_troca).startsWith(PREFIXO_TROCA_EM_ANDAMENTO)
        ? "Esta cobrança já está em troca. Atualize a tela."
        : "Já existe uma troca registrada nesta cobrança. Atualize a tela."
    };
  }
  return null;
}

export type TituloDaTrocaDeRecebimento = {
  id: string;
  id_int: number | null;
  id_pagamento: string | null;
  is_faturado: boolean | null;
  parcela: number | null;
  total_parcelas: number | null;
  valor: number | string | null;
  vencimento: string | null;
  status: string | null;
  paid_at: string | null;
  deposito_conta: boolean | null;
  id_boleto_c6: string | null;
  id_empresa: number | null;
};

/**
 * Os títulos da cobrança entre os do pedido: os dela (id_pagamento) e os
 * legados sem id_pagamento, estes só quando ela é a única faturada do pedido
 * (`legadoEhDela`, decidido por quem chama, como resolverCobrancaDoTitulo).
 */
export function titulosDaCobranca(
  titulos: readonly TituloDaTrocaDeRecebimento[],
  idPagamento: string | null,
  legadoEhDela: boolean
): TituloDaTrocaDeRecebimento[] {
  const ref = String(idPagamento ?? "").trim();
  return titulos.filter((t) => {
    const dele = String(t.id_pagamento ?? "").trim();
    if (ref && dele === ref) return true;
    return legadoEhDela && !dele && t.is_faturado === true;
  });
}

export function tituloPago(t: TituloDaTrocaDeRecebimento): boolean {
  return t.paid_at != null || normalizar(t.status) === "PAID";
}

export function tituloEmAberto(t: TituloDaTrocaDeRecebimento): boolean {
  return normalizar(t.status) !== "CANCELADO" && !tituloPago(t);
}

/** Título que precisa ir ao banco: boleto com código. Depósito e sem código saem só da Carteira. */
export function tituloVaiAoBanco(t: TituloDaTrocaDeRecebimento): boolean {
  return t.deposito_conta !== true && Boolean(String(t.id_boleto_c6 ?? "").trim());
}

export function rotuloDoTitulo(t: Pick<TituloDaTrocaDeRecebimento, "parcela" | "total_parcelas">): string {
  return `${t.parcela ?? 1}/${t.total_parcelas ?? 1}`;
}

/** Título pago (inteiro ou parcial): a troca não vale. */
export function recusaPorTituloPago(titulos: readonly TituloDaTrocaDeRecebimento[]): RecusaDaTrocaDeRecebimento | null {
  const pago = titulos.find(tituloPago);
  if (!pago) return null;
  const valor = pago.valor != null ? ` (${formatCurrency(Number(pago.valor))})` : "";
  return {
    code: "TITULO_LIQUIDADO",
    httpStatus: 409,
    message: `O título ${rotuloDoTitulo(pago)}${valor} desta cobrança consta pago. A troca não vale: o cliente já pagou pelo faturado.`
  };
}

export type MovimentoDeCredito = {
  id: number;
  id_cliente: number;
  valor: number | string;
  tipo: string;
  origem: string | null;
  tipo_evento: string | null;
  id_pendencia: number | null;
  id_movimento_ref: number | null;
  observacao: string | null;
  created_at: string | null;
  cancelado: boolean | null;
};

export type LancamentoDeCredito = {
  id: number;
  valor: number;
  livre: number;
  observacao: string | null;
  created_at: string | null;
};

const centavos = (v: unknown) => Math.round(Number(v) * 100) || 0;

/**
 * Lançamentos avulsos de crédito do cliente (CREDITO sem pendência, não
 * cancelado, não estornado), com o que ainda está livre: valor menos os
 * débitos que apontam para ele (`id_movimento_ref`). Mais recentes primeiro.
 * E o saldo avulso: só os movimentos sem pendência, para o consumo nunca
 * encostar numa pendência de outro pedido. A função do banco confere de novo.
 */
export function creditoAvulsoDoCliente(movimentos: readonly MovimentoDeCredito[]): {
  lancamentos: LancamentoDeCredito[];
  saldoAvulso: number;
} {
  const vivos = movimentos.filter((m) => m.cancelado !== true);
  const estornados = new Set(vivos.filter((m) => m.tipo_evento === "ESTORNO" && m.id_movimento_ref != null).map((m) => m.id_movimento_ref));
  const usadoPor = new Map<number, number>();
  for (const m of vivos) {
    if (normalizar(m.tipo) === "DEBITO" && m.id_movimento_ref != null) {
      usadoPor.set(m.id_movimento_ref, (usadoPor.get(m.id_movimento_ref) ?? 0) + centavos(m.valor));
    }
  }
  const lancamentos = vivos
    .filter((m) => normalizar(m.tipo) === "CREDITO" && m.id_pendencia == null && m.tipo_evento !== "ESTORNO" && !estornados.has(m.id))
    .map((m) => ({
      id: m.id,
      valor: centavos(m.valor) / 100,
      livre: Math.max(0, centavos(m.valor) - (usadoPor.get(m.id) ?? 0)) / 100,
      observacao: m.observacao,
      created_at: m.created_at
    }))
    .filter((l) => l.livre > 0)
    .sort((a, b) => String(b.created_at ?? "").localeCompare(String(a.created_at ?? "")) || b.id - a.id);
  const saldoAvulso =
    vivos
      .filter((m) => m.id_pendencia == null)
      .reduce((s, m) => s + (normalizar(m.tipo) === "CREDITO" ? centavos(m.valor) : normalizar(m.tipo) === "DEBITO" ? -centavos(m.valor) : 0), 0) / 100;
  return { lancamentos, saldoAvulso };
}

/** Os que cobrem a cobrança inteira, e o sugerido: o mais recente de mesmo valor, senão o mais recente que cobre. */
export function lancamentosQueCobrem(
  lancamentos: readonly LancamentoDeCredito[],
  valor: number
): { cobrem: LancamentoDeCredito[]; sugerido: number | null } {
  const alvo = centavos(valor);
  const cobrem = lancamentos.filter((l) => centavos(l.livre) >= alvo);
  const mesmoValor = cobrem.find((l) => centavos(l.valor) === alvo);
  return { cobrem, sugerido: (mesmoValor ?? cobrem[0])?.id ?? null };
}

/**
 * E-Permuta com um crédito avulso livre de mesmo valor: a permuta pode já
 * estar lançada como crédito, e as duas juntas contariam a permuta duas vezes.
 */
export function avisoDePermutaComCredito(lancamentos: readonly LancamentoDeCredito[], valor: number): string | null {
  const alvo = centavos(valor);
  const igual = lancamentos.find((l) => centavos(l.valor) === alvo && centavos(l.livre) === alvo);
  if (!igual) return null;
  const quando = igual.created_at ? ` em ${igual.created_at.slice(8, 10)}/${igual.created_at.slice(5, 7)}/${igual.created_at.slice(0, 4)}` : "";
  return (
    `O cliente tem um crédito avulso livre de ${formatCurrency(igual.valor)}, lançado${quando}` +
    `${igual.observacao ? ` ("${igual.observacao}")` : ""}. Se ele é esta permuta, use E-Crédito: ` +
    "com E-Permuta, o crédito continua livre e a permuta conta duas vezes."
  );
}

/** Recusa da função do banco (TROCA_*, PERM/AUTH, CC_*), pronta para a resposta. null = falha que não é recusa. */
export function recusaDaFuncaoDaTroca(mensagem: string | null | undefined): { status: number; code: string; message: string } | null {
  const achado = String(mensagem ?? "").match(/\b(TROCA_[A-Z_]+|PERM|AUTH|CC_[A-Z_]+):\s*([\s\S]*)$/);
  if (!achado) return null;
  const permissao = achado[1] === "PERM" || achado[1] === "AUTH";
  const code = permissao ? "TROCA_PERMISSAO" : achado[1];
  const corpo = achado[2].trim().replace(/\.$/, "");
  const status = permissao ? 403 : code === "TROCA_PARAMS" || code === "TROCA_DESTINO" ? 400 : 409;
  return { status, code, message: `A forma de recebimento não foi trocada: ${corpo}.` };
}
