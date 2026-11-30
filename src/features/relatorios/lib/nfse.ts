/**
 * Regras do relatório de NFS-e (30/11/2026) — módulo puro, sem imports: leitura do XML guardado,
 * separação das notas do período e números que faltam na sequência.
 */

/** Linha de `notas_servico`, só com o que o relatório usa. */
export type NotaServicoApi = {
  id: string;
  ref: string | null;
  numero_nfse: string | null;
  status: string | null;
  data_cancelamento: string | null;
  valor_servicos: number | string | null;
  valor_liquido: number | string | null;
  data_emissao: string | null;
  tomador: string | null;
  cnpj_tomador: string | null;
  cpf_tomador: string | null;
};

export type XmlNfse = {
  /** "NFS" + dígitos, quando o XML traz. */
  id: string;
  numero: string;
  valorServicos: number | null;
  total: number | null;
  /** Nulo quando a nota não informa o valor do ISS. */
  iss: number | null;
  /** "Não", "Sim", "Sim (intermediário)" ou nulo quando o XML não diz. */
  retido: string | null;
  simplesNacional: boolean;
};

function valorDaTag(xml: string, tag: string): string | null {
  const m = xml.match(new RegExp(`<(?:\\w+:)?${tag}(?:\\s[^>]*)?>([^<]*)<`));
  const texto = m ? m[1].trim() : "";
  return texto === "" ? null : texto;
}

function numeroDaTag(xml: string, tag: string): number | null {
  const texto = valorDaTag(xml, tag);
  if (texto === null || !/^\d+(\.\d+)?$/.test(texto)) return null;
  return Number(texto);
}

const RETIDO: Record<string, string> = { "1": "Não", "2": "Sim", "3": "Sim (intermediário)" };

/** Lê o XML da NFS-e nacional. Nulo quando o texto não é uma NFS-e. */
export function lerXmlNfse(xml: string): XmlNfse | null {
  const numero = valorDaTag(xml, "nNFSe");
  if (!numero) return null;
  const simples = valorDaTag(xml, "opSimpNac");
  return {
    id: (xml.match(/<(?:\w+:)?infNFSe[^>]*\sId="([^"]+)"/) ?? [])[1] ?? "",
    numero,
    valorServicos: numeroDaTag(xml, "vServ"),
    total: numeroDaTag(xml, "vLiq"),
    iss: numeroDaTag(xml, "vISSQN"),
    retido: RETIDO[valorDaTag(xml, "tpRetISSQN") ?? ""] ?? null,
    // 2 = MEI, 3 = ME/EPP optante.
    simplesNacional: simples === "2" || simples === "3"
  };
}

/** Dia da emissão em São Paulo (AAAA-MM-DD), ou nulo quando a nota não tem a data. */
export function diaDaEmissao(nota: Pick<NotaServicoApi, "data_emissao">): string | null {
  if (!nota.data_emissao) return null;
  const data = new Date(nota.data_emissao);
  return Number.isNaN(data.getTime()) ? null : data.toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
}

export type SituacaoNfse = "AUTORIZADA" | "CANCELADA" | "OUTRA";

export function situacaoNfse(nota: Pick<NotaServicoApi, "status" | "data_cancelamento">): SituacaoNfse {
  const status = String(nota.status ?? "").trim().toUpperCase();
  if (status === "CANCELADA" || nota.data_cancelamento) return "CANCELADA";
  return status === "AUTORIZADA" ? "AUTORIZADA" : "OUTRA";
}

const inteiro = (valor: string | null) => (valor && /^\d+$/.test(valor.trim()) ? Number(valor) : null);

/** [[139, 148], [150, 150]] vira "139 a 148, 150". */
export function textoDasFaixas(faixas: Array<[number, number]>): string {
  return faixas.map(([de, ate]) => (de === ate ? String(de) : `${de} a ${ate}`)).join(", ");
}

type NumeroDatado = { numero: number; dia: string };

export type SequenciaNfse = {
  faixas: Array<[number, number]>;
  quantidade: number;
  anterior: NumeroDatado | null;
  seguinte: NumeroDatado | null;
  /** Preenchido quando o período alcança a primeira nota do ERP e a numeração começou antes dela. */
  primeiraNoErp: NumeroDatado | null;
};

/**
 * Números que o ERP não tem na sequência do período: entre a última nota antes dele e a primeira
 * depois dele (sem uma delas, entre a menor e a maior do período). Toda nota de produção com número
 * conta como existente, inclusive a cancelada. A data do número que falta não é conhecida, então a
 * mesma lacuna aparece nos períodos dos dois lados.
 */
export function sequenciaDoPeriodo(notas: NotaServicoApi[], inicio: string, fim: string): SequenciaNfse {
  const numeradas = notas
    .map((n) => ({ numero: inteiro(n.numero_nfse), dia: diaDaEmissao(n) }))
    .filter((n): n is { numero: number; dia: string | null } => n.numero !== null);
  const datadas = numeradas.filter((n): n is NumeroDatado => n.dia !== null);
  const maior = (l: NumeroDatado[]) => l.reduce<NumeroDatado | null>((m, n) => (!m || n.numero > m.numero ? n : m), null);
  const menor = (l: NumeroDatado[]) => l.reduce<NumeroDatado | null>((m, n) => (!m || n.numero < m.numero ? n : m), null);

  const doPeriodo = datadas.filter((n) => n.dia >= inicio && n.dia <= fim);
  const antes = maior(datadas.filter((n) => n.dia < inicio));
  const depois = menor(datadas.filter((n) => n.dia > fim));
  const anterior = antes ?? menor(doPeriodo);
  const seguinte = depois ?? maior(doPeriodo);

  const faixas: Array<[number, number]> = [];
  let quantidade = 0;
  if (anterior && seguinte) {
    const existentes = [...new Set(numeradas.map((n) => n.numero))]
      .filter((n) => n >= anterior.numero && n <= seguinte.numero)
      .sort((a, b) => a - b);
    for (let i = 1; i < existentes.length; i++) {
      const de = existentes[i - 1] + 1;
      const ate = existentes[i] - 1;
      if (de > ate) continue;
      faixas.push([de, ate]);
      quantidade += ate - de + 1;
    }
  }
  const primeira = menor(datadas);
  return {
    faixas,
    quantidade,
    anterior,
    seguinte,
    primeiraNoErp: !antes && primeira && primeira.numero > 1 && primeira.dia <= fim ? primeira : null
  };
}

/** CNPJ ou CPF com pontuação; outro tamanho volta como está. */
export function formatarDocumento(documento: string | null | undefined): string {
  const d = String(documento ?? "").replace(/\D/g, "");
  if (d.length === 14) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
  if (d.length === 11) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
  return String(documento ?? "");
}
