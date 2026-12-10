/**
 * Leitor do XML de NF-e (modelo 55) para o Contas a Pagar (P5, 10/12/2026).
 *
 * Módulo PURO (sem DOM, sem rede, sem banco): roda no navegador (importação pela tela) e no servidor
 * (captura pela Focus, etapa 2). Lê nfeProc ou NFe solta, com ou sem prefixo de namespace.
 *
 * Devolve só o que o título precisa: chave, número, série, emissão, emitente (com endereço),
 * destinatário, valor da nota e duplicatas. Não decide nada sobre o título: quem confere destinatário,
 * duplicidade e fornecedor é quem chama (tela) e o banco (cp_titulo_salvar).
 */

export type EnderecoEmitente = {
  logradouro: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidade: string;
  uf: string;
  cep: string;
};

export type Duplicata = { numero: string; vencimento: string; valor: number };

export type NfeLida = {
  chave: string;
  modelo: string;
  numero: string;
  serie: string;
  /** AAAA-MM-DD (data civil da emissão, como está no XML). */
  emissao: string;
  emitente: {
    documento: string;
    nome: string;
    fantasia: string;
    ie: string;
    telefone: string;
    endereco: EnderecoEmitente;
  };
  destinatario: { documento: string; nome: string };
  valorNota: number;
  duplicatas: Duplicata[];
  /** cStat do protocolo de autorização, quando o XML é o nfeProc (100 = autorizada). */
  protocoloStatus: string;
};

export type ResultadoLeitura = { ok: true; nfe: NfeLida } | { ok: false; erro: string };

/** Dígito verificador da chave (módulo 11, pesos 2 a 9 da direita para a esquerda). Igual a cp__chave_nfe_valida. */
export function digitoChaveNfe(chave43: string): number {
  let soma = 0;
  for (let i = 0; i < 43; i++) {
    const peso = 2 + ((42 - i) % 8);
    soma += Number(chave43[i]) * peso;
  }
  const dv = 11 - (soma % 11);
  return dv >= 10 ? 0 : dv;
}

export function chaveNfeValida(chave: string | null | undefined): boolean {
  const c = String(chave ?? "");
  if (!/^\d{44}$/.test(c)) return false;
  return digitoChaveNfe(c.slice(0, 43)) === Number(c[43]);
}

const ENTIDADES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

function decodificar(texto: string): string {
  return texto
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
      if (e[0] === "#") {
        const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return Number.isFinite(n) ? String.fromCodePoint(n) : m;
      }
      return ENTIDADES[e.toLowerCase()] ?? m;
    })
    .trim();
}

/** Conteúdo do primeiro elemento `tag` (com ou sem prefixo), ou "" se não houver. */
function bloco(xml: string, tag: string): string {
  const re = new RegExp(`<(?:[\\w-]+:)?${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[\\w-]+:)?${tag}>`, "i");
  return re.exec(xml)?.[1] ?? "";
}

/** Todos os elementos `tag` (conteúdo de cada um). */
function blocos(xml: string, tag: string): string[] {
  const re = new RegExp(`<(?:[\\w-]+:)?${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[\\w-]+:)?${tag}>`, "gi");
  return [...xml.matchAll(re)].map((m) => m[1]);
}

const texto = (xml: string, tag: string) => decodificar(bloco(xml, tag));
const numero = (s: string) => {
  const n = Number(s.replace(",", "."));
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
};
const digitos = (s: string) => s.replace(/\D/g, "");

export function lerNfeXml(xml: string): ResultadoLeitura {
  const conteudo = String(xml ?? "");
  const inf = /<(?:[\w-]+:)?infNFe\b([^>]*)>([\s\S]*?)<\/(?:[\w-]+:)?infNFe>/i.exec(conteudo);
  if (!inf) return { ok: false, erro: "Este arquivo não é o XML de uma NF-e (falta o grupo infNFe)." };
  const atributos = inf[1];
  const corpo = inf[2];

  const idAttr = /\bId\s*=\s*"NFe(\d{44})"/i.exec(atributos)?.[1] ?? "";
  const chaveProt = digitos(texto(conteudo, "chNFe"));
  const chave = idAttr || chaveProt;
  if (!chave) return { ok: false, erro: "Não foi possível ler a chave de acesso do XML." };
  if (!chaveNfeValida(chave)) return { ok: false, erro: `Chave de acesso ${chave} inválida: o dígito verificador não confere.` };

  const ide = bloco(corpo, "ide");
  const modelo = texto(ide, "mod");
  if (modelo && modelo !== "55") {
    return { ok: false, erro: `Este XML é de modelo ${modelo}; a importação aceita só NF-e (modelo 55).` };
  }

  const emit = bloco(corpo, "emit");
  const ender = bloco(emit, "enderEmit");
  const dest = bloco(corpo, "dest");
  const icmsTot = bloco(bloco(corpo, "total"), "ICMSTot");
  const cobr = bloco(corpo, "cobr");

  const emissaoBruta = texto(ide, "dhEmi") || texto(ide, "dEmi");
  const duplicatas: Duplicata[] = blocos(cobr, "dup").map((d) => ({
    numero: texto(d, "nDup"),
    vencimento: texto(d, "dVenc").slice(0, 10),
    valor: numero(texto(d, "vDup"))
  }));

  return {
    ok: true,
    nfe: {
      chave,
      modelo: modelo || "55",
      numero: texto(ide, "nNF"),
      serie: texto(ide, "serie"),
      emissao: emissaoBruta.slice(0, 10),
      emitente: {
        documento: digitos(texto(emit, "CNPJ") || texto(emit, "CPF")),
        nome: texto(emit, "xNome"),
        fantasia: texto(emit, "xFant"),
        ie: texto(emit, "IE"),
        telefone: digitos(texto(ender, "fone")),
        endereco: {
          logradouro: texto(ender, "xLgr"),
          numero: texto(ender, "nro"),
          complemento: texto(ender, "xCpl"),
          bairro: texto(ender, "xBairro"),
          cidade: texto(ender, "xMun"),
          uf: texto(ender, "UF"),
          cep: digitos(texto(ender, "CEP"))
        }
      },
      destinatario: {
        documento: digitos(texto(dest, "CNPJ") || texto(dest, "CPF")),
        nome: texto(dest, "xNome")
      },
      valorNota: numero(texto(icmsTot, "vNF")),
      duplicatas,
      protocoloStatus: texto(bloco(conteudo, "infProt"), "cStat")
    }
  };
}

/**
 * Parcelas do título a partir da nota: as duplicatas (vencimento e valor) ou, sem duplicata, uma
 * parcela com o valor da nota e vencimento em branco. O total do título é a soma das parcelas: se as
 * duplicatas não somam o valor da nota (desconto, parte à vista), `aviso` diz a diferença.
 */
export function parcelasDaNfe(nfe: NfeLida): { total: number; parcelas: Array<{ vencimento: string; valor: number }>; aviso: string } {
  if (nfe.duplicatas.length === 0) {
    return {
      total: nfe.valorNota,
      parcelas: [{ vencimento: "", valor: nfe.valorNota }],
      aviso: "A nota não traz duplicatas: preencha o vencimento da parcela."
    };
  }
  const centavos = nfe.duplicatas.reduce((s, d) => s + Math.round(d.valor * 100), 0);
  const total = centavos / 100;
  const diferenca = Math.round(nfe.valorNota * 100) - centavos;
  const brl = (v: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return {
    total,
    parcelas: nfe.duplicatas.map((d) => ({ vencimento: d.vencimento, valor: d.valor })),
    aviso:
      diferenca === 0
        ? ""
        : `As duplicatas somam R$ ${brl(total)} e a nota vale R$ ${brl(nfe.valorNota)}: o título usa a soma das duplicatas. Confira.`
  };
}
