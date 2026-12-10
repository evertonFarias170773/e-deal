/**
 * Contas a Pagar, P3 (10/12/2026): regras puras de título e parcelas (lista e formulário).
 * Quem decide é o banco (cp_titulo_salvar / cp_titulo_cancelar, migration 20261210d); aqui ficam
 * rótulos, a conversão do código de barras (a mesma do banco, para avisar antes de enviar), a
 * divisão do total em parcelas, as validações do formulário e as janelas dos cards.
 */

export const SITUACOES_TITULO: Array<{ valor: string; rotulo: string }> = [
  { valor: "RASCUNHO", rotulo: "Rascunho" },
  { valor: "AGUARDANDO_APROVACAO", rotulo: "Aguardando aprovação" },
  { valor: "APROVADO", rotulo: "Aprovado" },
  { valor: "REPROVADO", rotulo: "Reprovado" },
  { valor: "QUITADO", rotulo: "Quitado" },
  { valor: "CANCELADO", rotulo: "Cancelado" }
];

export const SITUACOES_PARCELA: Array<{ valor: string; rotulo: string }> = [
  { valor: "ABERTA", rotulo: "Aberta" },
  { valor: "PAGA", rotulo: "Paga" },
  { valor: "PENDENTE_CONFERENCIA", rotulo: "Pendente de conferência" },
  { valor: "CANCELADA", rotulo: "Cancelada" }
];

export const TIPOS_DOCUMENTO: Array<{ valor: string; rotulo: string }> = [
  { valor: "NFE", rotulo: "NF-e" },
  { valor: "NFSE", rotulo: "NFS-e" },
  { valor: "BOLETO", rotulo: "Boleto" },
  { valor: "FATURA", rotulo: "Fatura" },
  { valor: "RECIBO", rotulo: "Recibo" },
  { valor: "CONTRATO", rotulo: "Contrato" },
  { valor: "SEM_DOCUMENTO", rotulo: "Sem documento" }
];

export const FORMAS_PAGAMENTO_TITULO: Array<{ valor: string; rotulo: string }> = [
  { valor: "BOLETO", rotulo: "Boleto" },
  { valor: "PIX", rotulo: "PIX" },
  { valor: "TRANSFERENCIA", rotulo: "Transferência" },
  { valor: "DEBITO_AUTOMATICO", rotulo: "Débito automático" },
  { valor: "CARTAO_CREDITO", rotulo: "Cartão de crédito" },
  { valor: "DINHEIRO", rotulo: "Dinheiro" }
];

const rotuloDe = (lista: Array<{ valor: string; rotulo: string }>, v: string | null | undefined) =>
  lista.find((x) => x.valor === v)?.rotulo ?? (v ?? "");

export const rotuloSituacaoTitulo = (v: string | null | undefined) => rotuloDe(SITUACOES_TITULO, v);
export const rotuloSituacaoParcela = (v: string | null | undefined) => rotuloDe(SITUACOES_PARCELA, v);
export const rotuloTipoDocumento = (v: string | null | undefined) => rotuloDe(TIPOS_DOCUMENTO, v);
export const rotuloFormaPagamento = (v: string | null | undefined) => rotuloDe(FORMAS_PAGAMENTO_TITULO, v);

/** Título que ainda pode ser editado ou cancelado por quem lança (antes da aprovação). */
export function tituloEditavel(situacao: string | null | undefined): boolean {
  return situacao === "RASCUNHO" || situacao === "AGUARDANDO_APROVACAO";
}

/**
 * Código de barras de 44 dígitos a partir do digitado: 44 (código de barras), 47 (linha digitável
 * de boleto bancário) ou 48 (arrecadação/convênio). Vazio = null. Outro tamanho = "INVALIDO".
 * Mesma regra de public.cp__codigo_barras.
 */
export function codigoBarras44(digitado: string | null | undefined): string | null | "INVALIDO" {
  const d = String(digitado ?? "").replace(/\D/g, "");
  if (d === "") return null;
  if (d.length === 44) return d;
  if (d.length === 47) {
    return d.slice(0, 4) + d.slice(32, 33) + d.slice(33, 47) + d.slice(4, 9) + d.slice(10, 20) + d.slice(21, 31);
  }
  if (d.length === 48) return d.slice(0, 11) + d.slice(12, 23) + d.slice(24, 35) + d.slice(36, 47);
  return "INVALIDO";
}

/** "1.234,56" / "1234.56" / "1234,5" -> centavos inteiros; vazio ou inválido -> null. */
export function paraCentavos(texto: string | number | null | undefined): number | null {
  if (typeof texto === "number") return Number.isFinite(texto) ? Math.round(texto * 100) : null;
  const limpo = String(texto ?? "").trim().replace(/\s/g, "").replace(/^R\$/i, "");
  if (limpo === "") return null;
  const normal = limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo;
  if (!/^\d+(\.\d{1,2})?$/.test(normal)) return null;
  return Math.round(Number(normal) * 100);
}

export const centavosParaTexto = (c: number) =>
  (c / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Soma dias a uma data civil "AAAA-MM-DD" (sem fuso). */
export function somarDias(dataIso: string, dias: number): string {
  const [a, m, d] = dataIso.split("-").map(Number);
  const dt = new Date(Date.UTC(a, m - 1, d + dias));
  return dt.toISOString().slice(0, 10);
}

/** Soma meses mantendo o dia (31/01 + 1 mês = 28 ou 29/02). */
export function somarMeses(dataIso: string, meses: number): string {
  const [a, m, d] = dataIso.split("-").map(Number);
  const alvo = new Date(Date.UTC(a, m - 1 + meses, 1));
  const ultimo = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
  alvo.setUTCDate(Math.min(d, ultimo));
  return alvo.toISOString().slice(0, 10);
}

export type ParcelaForm = {
  vencimento: string;
  valor: string;
  desconto: string;
  acrescimo: string;
  codigo_barras: string;
  pix_copia_cola: string;
  observacoes: string;
};

export const parcelaVazia = (): ParcelaForm => ({
  vencimento: "",
  valor: "",
  desconto: "",
  acrescimo: "",
  codigo_barras: "",
  pix_copia_cola: "",
  observacoes: ""
});

/**
 * Divide o total em N parcelas iguais, mês a mês a partir do primeiro vencimento. A diferença de
 * centavos vai na ÚLTIMA parcela (C10-F10); o valor de cada uma pode ser ajustado depois à mão.
 */
export function dividirEmParcelas(totalCentavos: number, n: number, primeiroVencimento: string): ParcelaForm[] {
  if (!Number.isInteger(n) || n < 1 || totalCentavos <= 0) return [];
  const base = Math.floor(totalCentavos / n);
  return Array.from({ length: n }, (_, i) => ({
    ...parcelaVazia(),
    vencimento: primeiroVencimento ? somarMeses(primeiroVencimento, i) : "",
    valor: centavosParaTexto(i === n - 1 ? totalCentavos - base * (n - 1) : base)
  }));
}

export function somaParcelasCentavos(parcelas: ParcelaForm[]): number {
  return parcelas.reduce((s, p) => s + (paraCentavos(p.valor) ?? 0), 0);
}

export type TituloForm = {
  empresa_id: string;
  fornecedor_id: string;
  tipo_documento: string;
  numero_documento: string;
  serie: string;
  chave_acesso: string;
  data_emissao: string;
  /** "AAAA-MM" (campo de mês). */
  competencia: string;
  valor_total: string;
  categoria_id: string;
  conta_prevista_id: string;
  forma_pagamento: string;
  descricao: string;
  observacoes: string;
};

export const tituloVazio = (): TituloForm => ({
  empresa_id: "1",
  fornecedor_id: "",
  tipo_documento: "",
  numero_documento: "",
  serie: "",
  chave_acesso: "",
  data_emissao: "",
  competencia: "",
  valor_total: "",
  categoria_id: "",
  conta_prevista_id: "",
  forma_pagamento: "",
  descricao: "",
  observacoes: ""
});

/** Primeiro erro do formulário, ou null. O banco repete todas essas regras. */
export function validarTitulo(
  t: TituloForm,
  parcelas: ParcelaForm[],
  opcoes: { categoriaObrigatoria: boolean }
): string | null {
  if (!t.empresa_id) return "Escolha a empresa do título.";
  if (!t.fornecedor_id) return "Escolha o fornecedor.";
  if (!t.tipo_documento) return "Escolha o tipo de documento.";
  const chave = t.chave_acesso.replace(/\D/g, "");
  if (chave !== "" && chave.length !== 44) return "A chave de acesso precisa ter 44 dígitos.";
  const total = paraCentavos(t.valor_total);
  if (total === null || total <= 0) return "Informe o valor total do título.";
  if (opcoes.categoriaObrigatoria && !t.categoria_id) return "Escolha a categoria do título.";
  if (parcelas.length === 0) return "Informe ao menos uma parcela.";
  const codigos = new Set<string>();
  for (let i = 0; i < parcelas.length; i++) {
    const p = parcelas[i];
    if (!p.vencimento) return `Parcela ${i + 1}: informe o vencimento.`;
    const v = paraCentavos(p.valor);
    if (v === null || v <= 0) return `Parcela ${i + 1}: informe o valor.`;
    if (p.desconto.trim() && paraCentavos(p.desconto) === null) return `Parcela ${i + 1}: desconto inválido.`;
    if (p.acrescimo.trim() && paraCentavos(p.acrescimo) === null) return `Parcela ${i + 1}: acréscimo inválido.`;
    const cb = codigoBarras44(p.codigo_barras);
    if (cb === "INVALIDO") {
      return `Parcela ${i + 1}: código de barras ou linha digitável inválido (precisa ter 44, 47 ou 48 dígitos).`;
    }
    if (cb) {
      if (codigos.has(cb)) return "O mesmo código de barras foi informado em duas parcelas deste título.";
      codigos.add(cb);
    }
  }
  const soma = somaParcelasCentavos(parcelas);
  if (soma !== total) {
    return `A soma das parcelas (R$ ${centavosParaTexto(soma)}) é diferente do total do título (R$ ${centavosParaTexto(total)}).`;
  }
  return null;
}

const paraNumeroTexto = (texto: string) => {
  const c = paraCentavos(texto);
  return c === null ? "" : (c / 100).toFixed(2);
};

/** Corpo das RPCs: valores como "1234.56", competência "AAAA-MM-01". */
export function tituloParaBanco(t: TituloForm, situacao: "RASCUNHO" | "AGUARDANDO_APROVACAO") {
  return {
    ...t,
    chave_acesso: t.chave_acesso.replace(/\D/g, ""),
    valor_total: paraNumeroTexto(t.valor_total),
    competencia: t.competencia ? `${t.competencia}-01` : "",
    situacao
  };
}

export function parcelasParaBanco(parcelas: ParcelaForm[]) {
  return parcelas.map((p) => ({
    ...p,
    valor: paraNumeroTexto(p.valor),
    desconto: paraNumeroTexto(p.desconto),
    acrescimo: paraNumeroTexto(p.acrescimo)
  }));
}

/** Janelas dos cards da lista, a partir de "hoje" (data civil de São Paulo). */
export function janelasDosCards(hoje: string) {
  return { hoje, ate3dias: somarDias(hoje, 3), amanha: somarDias(hoje, 1) };
}

export function mensagemErroTitulo(erro: { code?: string; message?: string } | null | undefined): string {
  const msg = erro?.message ?? "";
  if (erro?.code === "42501" || msg.startsWith("PERM:")) return "Sem permissão para lançar no Contas a Pagar.";
  if (msg.startsWith("AUTH:")) return "Sessão expirada. Entre de novo no sistema.";
  return msg || "Não foi possível salvar o título. Tente de novo.";
}
