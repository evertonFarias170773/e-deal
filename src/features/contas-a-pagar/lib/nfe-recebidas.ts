/**
 * Contas a Pagar, etapa 2 (11/12/2026): notas de fornecedor recebidas pela Focus.
 *
 * Módulo PURO (sem rede e sem banco), usado pela rodada de hora em hora, pela simulação e pela tela:
 *  - qual CFOP é compra (o que não for vai para o quadro "Notas recebidas");
 *  - se a nota completa vira título automático (precisa de duplicata e de CFOP de compra);
 *  - o título que a automação manda para cp_titulo_salvar (mesmos campos que a importação da P5
 *    preenche na tela);
 *  - nome das variáveis de ambiente com o token da Focus de cada empresa (só nomes);
 *  - rótulos de estado e de decisão.
 */
import { parcelasDaNfe, type NfeLida } from "./nfe-xml";

/**
 * CFOP de compra, pelos 3 últimos dígitos (vale para 5xxx, 6xxx e 7xxx, que é como o emitente
 * escreve na nota de saída): venda de produção ou de mercadoria (101 a 125), com substituição
 * tributária (401 a 405), combustível (651 a 667) e venda com serviço sujeito ao ISS (933).
 * Fora daqui: devolução (2xx), remessa, retorno, conserto, bonificação, amostra, demonstração,
 * comodato e outras saídas (9xx, menos 933), transferência (151 a 156, 408, 409, 552, 557, 658, 659).
 */
const CFOP_COMPRA = new Set([
  "101", "102", "103", "104", "105", "106", "109", "110", "111", "112", "113", "114", "115", "116", "117", "118",
  "119", "120", "122", "123", "124", "125",
  "401", "402", "403", "405",
  "651", "652", "653", "654", "655", "656", "667",
  "933"
]);

const DESCRICAO_FAIXA: Array<[RegExp, string]> = [
  [/^[567]2\d\d$/, "devolução"],
  [/^[567]1(5[1-6])$/, "transferência"],
  [/^[567]9(10|11)$/, "bonificação, doação ou brinde / amostra grátis"],
  [/^[567]9(15|16)$/, "remessa ou retorno de conserto"],
  [/^[567]9(01|02|03|24|25)$/, "industrialização por conta de terceiros (remessa ou retorno)"],
  [/^[567]9(12|13)$/, "demonstração"],
  [/^[567]9(08|09)$/, "comodato"],
  [/^[567]9(05|06|07)$/, "depósito"],
  [/^[567]9(20|21)$/, "vasilhame ou sacaria"],
  [/^[567]949$/, "outra saída não especificada"],
  [/^[567]9\d\d$/, "remessa, retorno ou outra saída"]
];

export function cfopEhCompra(cfop: string): boolean {
  const c = String(cfop ?? "").replace(/\D/g, "");
  return c.length === 4 && /^[567]/.test(c) && CFOP_COMPRA.has(c.slice(1));
}

export function descricaoCfop(cfop: string): string {
  const c = String(cfop ?? "").replace(/\D/g, "");
  for (const [re, d] of DESCRICAO_FAIXA) if (re.test(c)) return d;
  return cfopEhCompra(c) ? "compra" : "não é compra";
}

export type AnaliseNota = { ok: true } | { ok: false; motivo: string };

/** Nota completa vira título automático? Precisa de duplicata e de todos os itens com CFOP de compra. */
export function analisarNotaParaTitulo(nfe: NfeLida): AnaliseNota {
  const fora = [...new Set(nfe.cfops.filter((c) => !cfopEhCompra(c)))];
  if (nfe.cfops.length === 0) return { ok: false, motivo: "O XML não traz itens com CFOP: conferir à mão." };
  if (fora.length > 0) {
    return { ok: false, motivo: `Não é compra: CFOP ${fora.map((c) => `${c} (${descricaoCfop(c)})`).join(", ")}.` };
  }
  if (nfe.duplicatas.length === 0) return { ok: false, motivo: "A nota não traz duplicata (vencimento): conferir à mão." };
  return { ok: true };
}

export type TituloAutomatico = {
  emitente: Record<string, string>;
  dados: Record<string, string>;
  parcelas: Array<{ vencimento: string; valor: string }>;
  aviso: string;
};

/**
 * O que a automação manda para cp_nfe_titulo_automatico: emitente (para cp_fornecedor_garantir),
 * cabeçalho e parcelas, como a tela da P5 preenche depois de ler o XML. Empresa, fornecedor, chave,
 * situação (AGUARDANDO_APROVACAO) e origem (AUTOMATICA) o banco completa.
 */
export function montarTituloAutomatico(nfe: NfeLida, formaPadrao: string | null): TituloAutomatico {
  const { total, parcelas, aviso } = parcelasDaNfe(nfe);
  const e = nfe.emitente;
  return {
    emitente: {
      documento: e.documento,
      nome: e.nome,
      fantasia: e.fantasia,
      ie: e.ie,
      telefone: e.telefone,
      logradouro: e.endereco.logradouro,
      numero: e.endereco.numero,
      complemento: e.endereco.complemento,
      bairro: e.endereco.bairro,
      cidade: e.endereco.cidade,
      uf: e.endereco.uf,
      cep: e.endereco.cep
    },
    dados: {
      tipo_documento: "NFE",
      numero_documento: nfe.numero,
      serie: nfe.serie,
      data_emissao: nfe.emissao,
      competencia: nfe.emissao.slice(0, 7),
      valor_total: total.toFixed(2),
      forma_pagamento: formaPadrao || (nfe.duplicatas.length ? "BOLETO" : ""),
      descricao: `NF-e ${nfe.numero}${nfe.serie ? `/${nfe.serie}` : ""} de ${e.nome}`,
      observacoes: "Lançado pela automação das notas recebidas (Focus)."
    },
    parcelas: parcelas.map((p) => ({ vencimento: p.vencimento, valor: p.valor.toFixed(2) })),
    aviso
  };
}

/** XML da Focus: nfeProc completo ou só o resumo (resNFe)? */
export function xmlCompleto(xml: string): boolean {
  return /<(?:[\w-]+:)?nfeProc\b/i.test(xml) && /<(?:[\w-]+:)?infNFe\b/i.test(xml) && !/<(?:[\w-]+:)?resNFe\b/i.test(xml);
}

/**
 * Empresas da automação: só as do grupo Ideal (Ideal Gráfica, Ideal Birô, E3 Brindes), pelo CNPJ.
 * A DSEG IMPRESSOS (41944974000100) é da Lisiton e fica fora: o cadastro dela na Focus é de outra
 * integração, fora do Vibe, e nenhum token dela é usado aqui (decisão do Everton, 11/12/2026).
 * Também são as variáveis de ambiente com o token de PRODUÇÃO da Focus de cada empresa. A primeira que
 * existir vale. Só nomes: o valor nunca sai do servidor.
 */
export const TOKEN_FOCUS_POR_CNPJ: Record<string, string[]> = {
  "14152597000102": ["FOCUS_TOKEN_PRODUCAO_IDEAL", "FACUS_TOKEN_PRODUCAO_IDEAL"],
  "33413131000150": ["FOCUS_TOKEN_PRODUCAO_BIRO"],
  "28699310000165": ["FOCUS_TOKEN_PRODUCAO_E3"]
};

/** A empresa (pelo CNPJ) entra na automação das notas recebidas? Só Ideal Gráfica, Ideal Birô e E3. */
export function empresaNaAutomacao(cnpj: string | null | undefined): boolean {
  return Object.prototype.hasOwnProperty.call(TOKEN_FOCUS_POR_CNPJ, String(cnpj ?? "").replace(/\D/g, ""));
}

/** Linha da simulação da rodada (rota simular e tela de Configurações). */
export type LinhaSimulacao = {
  chave: string;
  emitente: string;
  documento: string;
  valor: number;
  emissao: string;
  decisao: string;
  motivo: string;
  /** Para nota que já tem o XML completo e seria importada: o que aconteceria depois. */
  depoisDoXml?: { titulo: boolean; motivo: string; parcelas?: Array<{ vencimento: string; valor: string }>; total?: string };
};

/**
 * Começo do motivo gravado por cp__nfe_classificar para nota emitida antes da ligação. Essas notas ficam
 * no filtro "Anteriores à automação", fora do quadro principal e da contagem (revisão de 11/12/2026).
 */
export const MOTIVO_ANTERIOR_AUTOMACAO = "Emitida antes de a automação ser ligada";

/**
 * Estados em que a nota ainda espera lançamento: os mesmos que o UPDATE "Lançada à mão" de
 * cp_nfe_rodada_registrar liga a um título com a mesma chave (15/12/2026).
 */
export const ESTADOS_PENDENTES_DA_NOTA = ["NOVA", "CIENCIA_REGISTRADA", "NO_QUADRO"];

export const ESTADOS_NOTA: Record<string, string> = {
  NOVA: "Nova (ciência a registrar)",
  CIENCIA_REGISTRADA: "Ciência registrada, aguardando o XML",
  IMPORTADA: "Importada",
  NO_QUADRO: "No quadro",
  IGNORADA: "Ignorada"
};

export const DECISOES_SIMULACAO: Record<string, string> = {
  CIENCIA: "Registraria a ciência",
  JA_TEM_CIENCIA: "Já tem ciência: importaria quando o XML chegar",
  JA_LANCADA: "Já lançada: pularia sem erro",
  QUADRO: "Quadro Notas recebidas",
  ANTERIOR: "Filtro Anteriores à automação",
  IGNORADA: "Ignorada (cancelada ou denegada)"
};

export const rotuloEstadoNota = (e: string) => ESTADOS_NOTA[e] ?? e;
export const rotuloDecisao = (d: string) => DECISOES_SIMULACAO[d] ?? d;

/** Decisão para mostrar: nota do quadro emitida antes da ligação vai para o filtro Anteriores à automação. */
export const decisaoVisivel = (decisao: string, motivo: string) =>
  decisao === "QUADRO" && motivo.startsWith(MOTIVO_ANTERIOR_AUTOMACAO) ? "ANTERIOR" : decisao;

// ---------------------------------------------------------------------------------------------
// Prazo da ciência (23/12/2026, relato 12 da Edina): a Sefaz só aceita a ciência da operação até 10
// dias depois da AUTORIZAÇÃO da nota. A lista da Focus traz só a emissão; a autorização (dhRecbto) vem
// no XML, inclusive no resumo. Nota com emissão sem hora pode ter sido autorizada mais de um dia depois.

export const DIAS_PRAZO_CIENCIA = 10;
/** Contingência pode ser transmitida até 7 dias depois da emissão: além disso, a emissão já basta. */
const DIAS_FOLGA_AUTORIZACAO = 7;
const DIA_MS = 86_400_000;

/** Data e hora da autorização (dhRecbto) no XML completo ou no resumo da Focus; null se não vier. */
export function autorizacaoDoXml(xml: string): string | null {
  const v = /<(?:[\w-]+:)?dhRecbto>\s*([^<\s]+)\s*</i.exec(xml)?.[1] ?? "";
  return Number.isNaN(Date.parse(v)) ? null : v;
}

export type PrazoCiencia = { encerrado: boolean; diasRestantes: number; limite: string };

/** Prazo a partir da autorização (ou da emissão, enquanto ela não é conhecida). Sem data: null. */
export function prazoDaCiencia(base: string | null | undefined, agora: number = Date.now()): PrazoCiencia | null {
  const inicio = Date.parse(String(base ?? ""));
  if (Number.isNaN(inicio)) return null;
  const limite = inicio + DIAS_PRAZO_CIENCIA * DIA_MS;
  const falta = limite - agora;
  return { encerrado: falta <= 0, diasRestantes: Math.max(0, Math.floor(falta / DIA_MS)), limite: new Date(limite).toISOString() };
}

/** Vale ler a autorização na Focus? Só quando ela ainda pode mudar o prazo calculado pela emissão. */
export function precisaDaAutorizacao(emissao: string | null | undefined, agora: number = Date.now()): boolean {
  const t = Date.parse(String(emissao ?? ""));
  return Number.isNaN(t) || agora - t < (DIAS_PRAZO_CIENCIA + DIAS_FOLGA_AUTORIZACAO) * DIA_MS;
}

export function textoDiasRestantes(p: PrazoCiencia): string {
  if (p.diasRestantes === 0) return "falta menos de 1 dia";
  return p.diasRestantes === 1 ? "falta 1 dia" : `faltam ${p.diasRestantes} dias`;
}

export const MENSAGEM_PRAZO_ENCERRADO = "Prazo da Sefaz encerrado: peça o XML ao fornecedor";
