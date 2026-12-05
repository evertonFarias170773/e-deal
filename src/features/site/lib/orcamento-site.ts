/**
 * Orçamento criado pelo cliente no site (etapa 2 de 3, 02/12/2026): regras puras,
 * sem banco. Contrato em docs/api/site-conta.md.
 *
 * Nada de valor vem do navegador: o corpo traz só o que o cliente ESCOLHEU
 * (produto, quantidade, opções, qual frete, qual cliente). Preço, peso e frete
 * são refeitos no servidor.
 */
import { validateDocumentByTipo } from "@/features/cadastros/utils/documento";
import { calculateItemSubtotal, calculateItemWeight, createItemFromProduto } from "@/features/orcamentos/orcamento-utils";
import type { PropostaItem, PropostaVariacaoEscolhida } from "@/features/orcamentos/types";
import type { Produto, TipoVariacao, VariacaoGlobal } from "@/features/produtos/types";
import { lerItens, type ItemDaEntrada } from "@/features/site/lib/frete-site";

export const MAX_ANEXOS = 10;
export const ANEXO_MAX_BYTES = 50 * 1024 * 1024;
export const MAX_ORIENTACOES = 5000;
export const ANEXOS_BUCKET = "site-anexos";

/** Extensão aceita → tipo gravado no bucket (o bucket só aceita estes tipos). */
export const TIPOS_DE_ANEXO: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  tif: "image/tiff",
  tiff: "image/tiff",
  ai: "application/postscript",
  cdr: "application/x-cdr",
  zip: "application/zip"
};

export type ClienteNovoDaEntrada = {
  tipoPessoa: "FISICA" | "JURIDICA";
  documentoDigitos: string;
  nome: string;
  telefone: string;
};
export type EntregaDaEntrada = {
  cep: string;
  endereco: string;
  numero: string;
  complemento: string | null;
  bairro: string;
  cidade: string;
  uf: string;
};
export type AnexoDaEntrada = { nome: string; extensao: string; tipo: string; tamanho: number };
export type EntradaOrcamentoSite = {
  idCliente: number | null;
  cliente: ClienteNovoDaEntrada | null;
  entrega: EntregaDaEntrada | null;
  itens: ItemDaEntrada[];
  frete: { transportadora: string; servico: string } | null;
  orientacoes: string | null;
  anexos: AnexoDaEntrada[];
};

type Resultado<T> = { ok: true; valor: T } | { ok: false; erro: string };

const texto = (v: unknown, max = 200): string => (typeof v === "string" ? v.trim().slice(0, max) : "");

export function lerCliente(bruto: unknown): Resultado<ClienteNovoDaEntrada> {
  const c = (bruto && typeof bruto === "object" ? bruto : {}) as Record<string, unknown>;
  const digitos = texto(c.documento, 30).replace(/\D/g, "");
  const tipoPessoa = digitos.length === 11 ? "FISICA" : "JURIDICA";
  const validacao = validateDocumentByTipo(digitos, tipoPessoa === "FISICA" ? "CPF" : "CNPJ");
  if (!validacao.isValid) return { ok: false, erro: "CPF ou CNPJ inválido." };
  const nome = texto(c.nome, 150);
  if (nome.length < 2) return { ok: false, erro: "Informe o nome ou a razão social." };
  const telefone = texto(c.telefone, 30).replace(/\D/g, "");
  if (telefone.length < 10 || telefone.length > 13) return { ok: false, erro: "Informe um telefone com DDD." };
  return { ok: true, valor: { tipoPessoa, documentoDigitos: validacao.digits, nome, telefone } };
}

export function lerEntrega(bruto: unknown): Resultado<EntregaDaEntrada> {
  const e = (bruto && typeof bruto === "object" ? bruto : {}) as Record<string, unknown>;
  const cep = texto(e.cep, 12).replace(/\D/g, "");
  if (cep.length !== 8) return { ok: false, erro: "Informe o CEP da entrega com 8 dígitos." };
  const valor: EntregaDaEntrada = {
    cep,
    endereco: texto(e.endereco),
    numero: texto(e.numero, 20),
    complemento: texto(e.complemento, 100) || null,
    bairro: texto(e.bairro, 100),
    cidade: texto(e.cidade, 100),
    uf: texto(e.uf, 2).toUpperCase()
  };
  if (!valor.endereco || !valor.numero || !valor.bairro || !valor.cidade || !/^[A-Z]{2}$/.test(valor.uf)) {
    return { ok: false, erro: "Endereço de entrega incompleto: rua, número, bairro, cidade e UF." };
  }
  return { ok: true, valor };
}

function lerAnexos(bruto: unknown): Resultado<AnexoDaEntrada[]> {
  if (bruto === undefined || bruto === null) return { ok: true, valor: [] };
  if (!Array.isArray(bruto)) return { ok: false, erro: "Anexos inválidos." };
  if (bruto.length > MAX_ANEXOS) return { ok: false, erro: `No máximo ${MAX_ANEXOS} anexos.` };
  const anexos: AnexoDaEntrada[] = [];
  for (const item of bruto) {
    const a = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
    const nome = texto(a.nome).replace(/[\\/\u0000-\u001f]/g, "_");
    const extensao = (/\.([A-Za-z0-9]{2,4})$/.exec(nome)?.[1] ?? "").toLowerCase();
    const tipo = TIPOS_DE_ANEXO[extensao];
    if (!nome || !tipo) return { ok: false, erro: `Anexo "${nome || "sem nome"}": só PDF, imagem, AI, CDR ou ZIP.` };
    const tamanho = Number(a.tamanho);
    if (!Number.isSafeInteger(tamanho) || tamanho <= 0 || tamanho > ANEXO_MAX_BYTES) {
      return { ok: false, erro: `Anexo "${nome}": até 50 MB.` };
    }
    anexos.push({ nome, extensao, tipo, tamanho });
  }
  return { ok: true, valor: anexos };
}

export function lerEntradaOrcamento(corpo: unknown): Resultado<EntradaOrcamentoSite> {
  const c = (corpo && typeof corpo === "object" ? corpo : {}) as Record<string, unknown>;

  let idCliente: number | null = null;
  if (c.id_cliente !== undefined && c.id_cliente !== null) {
    if (typeof c.id_cliente !== "number" || !Number.isSafeInteger(c.id_cliente) || c.id_cliente <= 0) {
      return { ok: false, erro: "id_cliente inválido." };
    }
    idCliente = c.id_cliente;
  }
  let cliente: ClienteNovoDaEntrada | null = null;
  if (c.cliente !== undefined && c.cliente !== null) {
    const r = lerCliente(c.cliente);
    if (!r.ok) return r;
    cliente = r.valor;
  }
  if (idCliente !== null && cliente !== null) return { ok: false, erro: "Mande id_cliente ou cliente, não os dois." };

  let entrega: EntregaDaEntrada | null = null;
  if (c.entrega !== undefined && c.entrega !== null) {
    const r = lerEntrega(c.entrega);
    if (!r.ok) return r;
    entrega = r.valor;
  }

  const itens = lerItens(c.itens);
  if (!itens.ok) return itens;

  let frete: EntradaOrcamentoSite["frete"] = null;
  if (c.frete !== undefined && c.frete !== null) {
    const f = (typeof c.frete === "object" ? c.frete : {}) as Record<string, unknown>;
    const transportadora = texto(f.transportadora);
    const servico = texto(f.servico);
    if (!transportadora || !servico) return { ok: false, erro: "Frete: informe transportadora e servico, como vieram da cotação." };
    frete = { transportadora, servico };
  }

  if (c.orientacoes_arte !== undefined && c.orientacoes_arte !== null && typeof c.orientacoes_arte !== "string") {
    return { ok: false, erro: "orientacoes_arte deve ser texto." };
  }
  const orientacoesBrutas = typeof c.orientacoes_arte === "string" ? c.orientacoes_arte.trim() : "";
  if (orientacoesBrutas.length > MAX_ORIENTACOES) return { ok: false, erro: `Orientações da arte: até ${MAX_ORIENTACOES} caracteres.` };

  const anexos = lerAnexos(c.anexos);
  if (!anexos.ok) return anexos;

  return {
    ok: true,
    valor: {
      idCliente,
      cliente,
      entrega,
      itens: itens.valor,
      frete,
      orientacoes: orientacoesBrutas || null,
      anexos: anexos.valor
    }
  };
}

export type LinhaTipoVariacao = {
  id: number;
  id_variacao: number;
  variacao: string | null;
  v_extra: number | null;
  peso: number | null;
  ref: string | null;
  is_ativo: boolean | null;
};
export type LinhaVariacao = { id_variacao: number; nome: string | null; descricao: string | null; is_ativo: boolean | null };

/**
 * O item como a tela do orçamento o monta: `createItemFromProduto` com o preço do
 * cadastro (ou da tabela de preço fixo do cliente, como `recalculateItem` da tela),
 * as opções escolhidas como variações e subtotal/peso pelas mesmas contas.
 * O bônus do cliente NÃO entra aqui: quem aplica é o próprio Salvar.
 *
 * `precoSite` é o preço que o site publica (`site_produto`); quando difere do
 * cadastro, vale o do site, que é o que o cliente viu.
 */
export function montarItemDoSite(params: {
  produto: Produto;
  quantidade: number;
  opcoes: number[];
  tipos: Map<number, LinhaTipoVariacao>;
  variacoes: Map<number, LinhaVariacao>;
  precoSite: number;
  precoFixoDoCliente: number | null;
  indice: number;
}): PropostaItem {
  const { produto } = params;
  const base =
    params.precoFixoDoCliente !== null
      ? createItemFromProduto(produto, params.quantidade, 0, false, params.precoFixoDoCliente)
      : createItemFromProduto(produto, params.quantidade, 0, false);
  if (params.precoFixoDoCliente === null && Math.abs(params.precoSite - base.valorUnitario) > 0.000001) {
    base.valorUnitario = params.precoSite;
  }

  const variacoesEscolhidas: PropostaVariacaoEscolhida[] = params.opcoes.map((idOpcao) => {
    const t = params.tipos.get(idOpcao);
    if (!t) throw new Error(`opcao ${idOpcao} sem linha em tipos_variacoes`);
    const v = params.variacoes.get(Number(t.id_variacao));
    const variacao: VariacaoGlobal = {
      id_variacao: Number(t.id_variacao),
      nome: String(v?.nome ?? ""),
      descricao: String(v?.descricao ?? ""),
      is_ativo: v?.is_ativo !== false
    };
    const tipo: TipoVariacao = {
      id: String(t.id),
      id_variacao: Number(t.id_variacao),
      variacao: String(t.variacao ?? "").trim(),
      v_extra: Number(t.v_extra) || 0,
      peso: Number(t.peso) || 0,
      ref: String(t.ref ?? ""),
      is_ativo: t.is_ativo !== false
    };
    return { id: `escolha_${produto.id_produto}_${t.id_variacao}_${t.id}`, id_variacao: Number(t.id_variacao), variacao, tipo };
  });

  const item = { ...base, id: `site_item_${params.indice + 1}`, variacoesEscolhidas };
  return { ...item, ...calculateItemSubtotal(item, 0), pesoTotal: calculateItemWeight(item) };
}
