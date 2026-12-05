/**
 * Painel do cliente do site (05/12/2026): regras puras, sem banco.
 * Contrato em docs/api/site-conta.md (seção 8).
 *
 * A etapa que o cliente vê sai de `propostas.status_interno`, a lista oficial de
 * docs/business/FLUXO-OFICIAL-STATUS-PROPOSTAS.md (§3 e §4). Status fora da lista
 * NÃO vira etapa por palpite: fica "Em análise", como manda o §3.
 */

export type CodigoEtapa =
  | "AGUARDANDO_PAGAMENTO"
  | "AGUARDANDO_ARTE"
  | "EM_PRODUCAO"
  | "PRONTO_RETIRADA"
  | "ENVIADO"
  | "ENTREGUE"
  | "CANCELADO"
  | "EM_ANALISE";

export type Etapa = { codigo: CodigoEtapa; rotulo: string };

const ROTULOS: Record<CodigoEtapa, string> = {
  AGUARDANDO_PAGAMENTO: "Aguardando pagamento",
  AGUARDANDO_ARTE: "Aguardando arte",
  EM_PRODUCAO: "Em produção",
  PRONTO_RETIRADA: "Pronto para retirada",
  ENVIADO: "Enviado",
  ENTREGUE: "Entregue",
  CANCELADO: "Cancelado",
  EM_ANALISE: "Em análise"
};

/** Os valores exatos gravados no banco, por etapa (o filtro `.in` compara texto exato). */
export const STATUS_POR_ETAPA: Record<Exclude<CodigoEtapa, "EM_ANALISE">, readonly string[]> = {
  // Comercial inicial e financeiro pendente (§4).
  AGUARDANDO_PAGAMENTO: [
    "NOVO",
    "NOVO / EM ARTE",
    "NOVO_ARTE_APROVADA",
    "AGUARDANDO",
    "AGUARDANDO / EM ARTE",
    "AGUARDANDO_ARTE_APROVADA",
    "AGUARDANDO / PENDENTE"
  ],
  // Financeiro liberado; o motor leva a REVISAO ATENDENTE quando as artes estão aprovadas.
  // APROVADO é o valor legado que o gatilho financeiro grava antes do motor (§ "No banco").
  AGUARDANDO_ARTE: ["APROVADO", "LIBERADO", "LIBERADO / EM ARTE"],
  // Revisão, Produção e a Expedição antes do despacho.
  EM_PRODUCAO: [
    "REVISAO ATENDENTE",
    "REVISAO PRODUCAO",
    "EM PRODUCAO",
    "EM IMPRESSAO",
    "EM IMPRESSAO / PENDENTE",
    "EM ACABAMENTO",
    "EM ACABAMENTO / PENDENTE",
    "EXPEDICAO"
  ],
  PRONTO_RETIRADA: ["A RETIRAR"],
  ENVIADO: ["EM TRANSITO"],
  ENTREGUE: ["ENTREGUE"],
  // "cancelada" minúsculo existe no banco (1 linha em 09/2026).
  CANCELADO: ["CANCELADO", "CANCELADA", "cancelado", "cancelada"]
};

const ETAPA_DO_STATUS = new Map<string, CodigoEtapa>();
for (const [codigo, lista] of Object.entries(STATUS_POR_ETAPA)) {
  for (const s of lista) ETAPA_DO_STATUS.set(s.toUpperCase(), codigo as CodigoEtapa);
}

export function etapaDoStatus(status: string | null | undefined): Etapa {
  const codigo = ETAPA_DO_STATUS.get(String(status ?? "").trim().toUpperCase()) ?? "EM_ANALISE";
  return { codigo, rotulo: ROTULOS[codigo] };
}

/** Grupos da lista: orçamentos não pagos, pedidos (pagos ou liberados) e cancelados. */
export type GrupoLista = "orcamentos" | "pedidos" | "cancelados";

export const STATUS_DO_GRUPO: Record<GrupoLista, readonly string[]> = {
  orcamentos: STATUS_POR_ETAPA.AGUARDANDO_PAGAMENTO,
  pedidos: [
    ...STATUS_POR_ETAPA.AGUARDANDO_ARTE,
    ...STATUS_POR_ETAPA.EM_PRODUCAO,
    ...STATUS_POR_ETAPA.PRONTO_RETIRADA,
    ...STATUS_POR_ETAPA.ENVIADO,
    ...STATUS_POR_ETAPA.ENTREGUE
  ],
  cancelados: STATUS_POR_ETAPA.CANCELADO
};

export function lerGrupo(valor: string | null): GrupoLista | null | "invalido" {
  if (valor === null || valor === "" || valor === "todos") return null;
  return valor === "orcamentos" || valor === "pedidos" || valor === "cancelados" ? valor : "invalido";
}

/** Quem paga o frete, em linguagem de cliente (`propostas.modalidade_frete`: RETIRA/FOB/CIF). */
export function modalidadeDoFrete(valor: string | null | undefined): string | null {
  const m = String(valor ?? "").trim().toUpperCase();
  if (!m) return null;
  if (m === "CIF") return "Entrega contratada pela gráfica";
  if (m === "FOB") return "Frete por conta do cliente";
  if (m.startsWith("RETIRA")) return "Retirada na gráfica";
  return m;
}

/**
 * Link público de rastreio. Só Correios (a decisão de "é Correios" é do despacho,
 * `despachoEhCorreios`); transportadora e motoboy não têm página pública padrão.
 */
export function linkDeRastreio(codigo: string, ehCorreios: boolean): string | null {
  if (!ehCorreios || !/^[A-Z]{2}\d{9}[A-Z]{2}$/.test(codigo)) return null;
  return `https://rastreamento.correios.com.br/app/index.php?objetos=${codigo}`;
}

/** Forma de pagamento, como a área do cliente /p/ mostra (`rotuloPublico`). */
export function formaDoPagamento(tipo: string | null | undefined): string {
  const t = String(tipo ?? "").toUpperCase();
  if (t === "PIX" || t === "E-PIX") return "PIX";
  if (t === "CARD_PARCELADO" || t === "CREDIT_CARD") return "Cartão";
  if (t === "BOLETO") return "Boleto";
  if (t === "E-CREDITO") return "Crédito utilizado";
  if (t.startsWith("E-FATURADO")) return "Faturado";
  if (t === "DEPOSITO" || t === "E-DEPOSITO") return "Depósito";
  // Lançamentos internos que quitam o pedido sem dinheiro do cliente (retrabalho,
  // amostra, permuta): o cliente vê só que a gráfica cobriu esse valor.
  if (t === "E-RETRABALHO" || t === "E-AMOSTRA" || t === "E-PERMUTA") return "Ajuste da gráfica";
  return "Pagamento";
}

/** Cobranças que não contam (mesmo critério da trava de quitação). */
export const COBRANCA_IGNORADA = new Set(["CANCELADO", "CANCELADA", "EXTORNADO", "RECUSADO"]);

/** Situação da cobrança para o cliente. `hoje` = AAAA-MM-DD em São Paulo. */
export function situacaoDoPagamento(
  status: string | null | undefined,
  confirmado: boolean | null | undefined,
  vencimento: string | null | undefined,
  hoje: string
): { codigo: "PAGO" | "EM_CONFERENCIA" | "A_VENCER" | "VENCIDO" | "A_PAGAR"; rotulo: string } {
  const st = String(status ?? "").toUpperCase();
  if (st === "PAID") {
    return confirmado === true ? { codigo: "PAGO", rotulo: "Pago" } : { codigo: "EM_CONFERENCIA", rotulo: "Pago, em conferência" };
  }
  const venc = String(vencimento ?? "").slice(0, 10);
  if (st === "A_VENCER") {
    if (venc && venc < hoje) return { codigo: "VENCIDO", rotulo: "Vencido" };
    return { codigo: "A_VENCER", rotulo: "A vencer" };
  }
  if (venc && venc < hoje) return { codigo: "VENCIDO", rotulo: "Vencido" };
  return { codigo: "A_PAGAR", rotulo: "Aguardando pagamento" };
}

/** Referência de NF-e/NFS-e (`NFE-21078-002`, `NFS-23248-001`). */
export const REF_NOTA_VALIDA = /^[A-Z0-9][A-Z0-9-]{2,40}$/;

export const RESUMO_TAMANHO_LISTA = 5;
