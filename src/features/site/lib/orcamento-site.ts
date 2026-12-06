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
/** Uma parte do item numa cor (06/12/2026): id de `site_produto(slug).modelos_cores[].id`. */
export type CorDaEntrada = { id: string; quantidade: number };
/** O que `site_produto` publica em `modelos_cores` (cores de `producao_cores` do formato do produto). */
export type CorDoProduto = { id: string; nome: string | null; cor?: string | null };
/** Um modelo do item (06/12/2026): nome do modelo, cor de `modelos_cores` (se o produto tiver escolha) e quantidade. */
export type ModeloDaEntrada = { nome: string; idCor: string | null; quantidade: number };
/**
 * A divisão conferida: vira um lote na aba Pedido, com o nome da cor em `padrao` e
 * `modelo` no nome do lote (sem `modelo`, o lote leva o nome do produto).
 */
export type LoteDeCor = { id: string | null; nome: string | null; quantidade: number; modelo?: string };
export const MAX_CORES_POR_ITEM = 30;
export const MAX_MODELOS_POR_ITEM = 50;
/** O campo do banco é texto sem limite; o maior nome já gravado tem 112 caracteres. */
export const MAX_NOME_MODELO = 120;
export type EntradaOrcamentoSite = {
  idCliente: number | null;
  cliente: ClienteNovoDaEntrada | null;
  entrega: EntregaDaEntrada | null;
  /** Código de `GET conta/eu` (enderecos[].id): endereço do cadastro usado como está. */
  idEndereco: string | null;
  itens: ItemDaEntrada[];
  /** Mesma posição de `itens`; `null` = o item não mandou cores. */
  cores: Array<CorDaEntrada[] | null>;
  /** Mesma posição de `itens`; `null` = o item não mandou modelos. */
  modelos?: Array<ModeloDaEntrada[] | null>;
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
  let idEndereco: string | null = null;
  if (c.id_endereco !== undefined && c.id_endereco !== null) {
    const id = typeof c.id_endereco === "string" ? c.id_endereco.trim().toLowerCase() : "";
    if (!/^[0-9a-f]{32}$/.test(id)) return { ok: false, erro: "id_endereco inválido: use o id de enderecos em GET conta/eu." };
    idEndereco = id;
  }
  if (idEndereco !== null && entrega !== null) return { ok: false, erro: "Mande id_endereco ou entrega, não os dois." };

  const itens = lerItens(c.itens);
  if (!itens.ok) return itens;
  const cores: EntradaOrcamentoSite["cores"] = [];
  const modelos: NonNullable<EntradaOrcamentoSite["modelos"]> = [];
  for (const [posicao, bruto] of (c.itens as unknown[]).entries()) {
    const campos = bruto as Record<string, unknown>;
    const r = lerCoresDoItem(campos.cores, posicao);
    if (!r.ok) return r;
    const m = lerModelosDoItem(campos.modelos, posicao);
    if (!m.ok) return m;
    if (r.valor !== null && m.valor !== null) return { ok: false, erro: `Item ${posicao + 1}: mande modelos ou cores, não os dois.` };
    cores.push(r.valor);
    modelos.push(m.valor);
  }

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
      idEndereco,
      itens: itens.valor,
      cores,
      modelos,
      frete,
      orientacoes: orientacoesBrutas || null,
      anexos: anexos.valor
    }
  };
}

/** Sem acento, sem caixa, sem espaço nem pontuação: "Av. Mário  Simões" = "av mario simoes". */
function comparavel(v: unknown): string {
  return String(v ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

/**
 * Endereço digitado no site igual a um do cadastro (06/12/2026): mesmo CEP, número e
 * rua, sem diferenciar maiúscula, acento, espaço e pontuação. O igual é usado como
 * está, sem gravar linha nova.
 */
export function mesmoEnderecoDoSite(
  digitado: { cep: string; endereco: string; numero: string },
  doCadastro: { cep?: string | null; endereco?: string | null; numero?: string | null }
): boolean {
  const cep = (v: unknown) => String(v ?? "").replace(/\D/g, "");
  return (
    cep(digitado.cep) !== "" &&
    cep(digitado.cep) === cep(doCadastro.cep) &&
    comparavel(digitado.numero) === comparavel(doCadastro.numero) &&
    comparavel(digitado.endereco) !== "" &&
    comparavel(digitado.endereco) === comparavel(doCadastro.endereco)
  );
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Formato de `itens[].cores`; o que a cor é (e se o produto tem cor) é conferido em `validarCoresDoItem`. */
export function lerCoresDoItem(bruto: unknown, posicao: number): Resultado<CorDaEntrada[] | null> {
  if (bruto === undefined || bruto === null) return { ok: true, valor: null };
  const onde = `Item ${posicao + 1}`;
  if (!Array.isArray(bruto)) return { ok: false, erro: `${onde}: cores deve ser uma lista de { id, quantidade }.` };
  if (bruto.length > MAX_CORES_POR_ITEM) return { ok: false, erro: `${onde}: no máximo ${MAX_CORES_POR_ITEM} cores.` };
  const lista: CorDaEntrada[] = [];
  for (const parte of bruto) {
    const p = (parte && typeof parte === "object" ? parte : {}) as Record<string, unknown>;
    const id = typeof p.id === "string" ? p.id.trim().toLowerCase() : "";
    if (!UUID.test(id)) return { ok: false, erro: `${onde}: cor sem id válido (use o id de modelos_cores).` };
    const quantidade = p.quantidade;
    if (typeof quantidade !== "number" || !Number.isSafeInteger(quantidade) || quantidade <= 0) {
      return { ok: false, erro: `${onde}: a quantidade de cada cor precisa ser um número inteiro maior que zero.` };
    }
    lista.push({ id, quantidade });
  }
  return { ok: true, valor: lista };
}

/**
 * Divisão do item entre cores (06/12/2026, decisão do Everton): o cliente reparte a
 * quantidade do item entre quantas cores quiser; a cor não muda o preço, que é o da
 * quantidade total. Produto com cor publicada (`modelos_cores` não vazio) exige a
 * lista; cada cor tem de ser do formato do produto, sem repetir, e a soma tem de dar
 * a quantidade do item. Não existe mínimo por cor no Vibe (conferido em 06/12/2026).
 */
export function validarCoresDoItem(
  item: ItemDaEntrada,
  cores: CorDaEntrada[] | null,
  doProduto: readonly CorDoProduto[] | null | undefined
): Resultado<LoteDeCor[]> {
  const publicadas = (doProduto ?? []).filter((c) => String(c.nome ?? "").trim() !== "");
  const produto = `Produto ${item.idProduto}`;
  if (publicadas.length === 0) {
    if (cores && cores.length > 0) return { ok: false, erro: `${produto} não tem escolha de cor: mande o item sem cores.` };
    return { ok: true, valor: [] };
  }
  if (!cores || cores.length === 0) return { ok: false, erro: semDivisao(item) };
  const porId = new Map(publicadas.map((c) => [String(c.id).toLowerCase(), String(c.nome).trim()]));
  const lotes: LoteDeCor[] = [];
  for (const parte of cores) {
    const nome = porId.get(parte.id);
    if (!nome) return { ok: false, erro: `${produto}: a cor ${parte.id} não existe para este produto.` };
    if (lotes.some((l) => l.id === parte.id)) return { ok: false, erro: `${produto}: a cor ${nome} aparece mais de uma vez.` };
    lotes.push({ id: parte.id, nome, quantidade: parte.quantidade });
  }
  const soma = lotes.reduce((s, l) => s + l.quantidade, 0);
  if (soma !== item.quantidade) {
    return { ok: false, erro: `${produto}: as cores somam ${soma}, mas a quantidade do item é ${item.quantidade}.` };
  }
  return { ok: true, valor: lotes };
}

const semDivisao = (item: ItemDaEntrada) =>
  `Produto ${item.idProduto} é vendido por cor: informe em modelos o nome, a cor e a quantidade de cada modelo (a soma precisa dar ${item.quantidade}).`;

/** Nome do modelo como gravado: sem espaço nas pontas e sem espaço repetido. */
const nomeLimpo = (v: string) => v.replace(/\s+/g, " ").trim();
/** Para "não repetir no item": sem caixa, acento nem espaço extra ("VIP" = "vip" = " Vip "). */
const nomeComparavel = (v: string) => nomeLimpo(v).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Formato de `itens[].modelos`; cor e soma são conferidas em `validarModelosDoItem`. */
export function lerModelosDoItem(bruto: unknown, posicao: number): Resultado<ModeloDaEntrada[] | null> {
  if (bruto === undefined || bruto === null) return { ok: true, valor: null };
  const onde = `Item ${posicao + 1}`;
  if (!Array.isArray(bruto)) return { ok: false, erro: `${onde}: modelos deve ser uma lista de { nome, id_cor, quantidade }.` };
  if (bruto.length > MAX_MODELOS_POR_ITEM) return { ok: false, erro: `${onde}: no máximo ${MAX_MODELOS_POR_ITEM} modelos.` };
  const lista: ModeloDaEntrada[] = [];
  for (const parte of bruto) {
    const p = (parte && typeof parte === "object" ? parte : {}) as Record<string, unknown>;
    const nome = typeof p.nome === "string" ? nomeLimpo(p.nome) : "";
    if (!nome) return { ok: false, erro: `${onde}: todo modelo precisa de nome.` };
    if (nome.length > MAX_NOME_MODELO) return { ok: false, erro: `${onde}: o nome do modelo tem no máximo ${MAX_NOME_MODELO} caracteres.` };
    // id_cor é opcional no formato; se é exigido depende das cores do produto (validarModelosDoItem).
    let idCor: string | null = null;
    if (p.id_cor !== undefined && p.id_cor !== null) {
      idCor = typeof p.id_cor === "string" ? p.id_cor.trim().toLowerCase() : "";
      if (!UUID.test(idCor)) return { ok: false, erro: `${onde}: modelo "${nome}" com id_cor inválido (use o id de modelos_cores).` };
    }
    const quantidade = p.quantidade;
    if (typeof quantidade !== "number" || !Number.isSafeInteger(quantidade) || quantidade <= 0) {
      return { ok: false, erro: `${onde}: a quantidade de cada modelo precisa ser um número inteiro maior que zero.` };
    }
    lista.push({ nome, idCor, quantidade });
  }
  return { ok: true, valor: lista };
}

/**
 * Como o produto trata a cor no site:
 *   - `publicadas` (modelos_cores) com mais de uma: o cliente escolhe a cor de cada modelo;
 *   - exatamente uma: a cor é ela, sem perguntar;
 *   - nenhuma: o lote leva `corPadrao` (a cor com que o lote novo nasce na aba Pedido,
 *     `produtos.id_modelo_cor` no formato do produto), ou fica sem cor.
 */
export type CorDoLoteDoProduto = { publicadas: readonly CorDoProduto[] | null | undefined; corPadrao: string | null };

const coresPublicadas = (c: CorDoLoteDoProduto) => (c.publicadas ?? []).filter((x) => String(x.nome ?? "").trim() !== "");

/**
 * Divisão do item por MODELO (06/12/2026, decisão do Everton), como a aba Pedido:
 * cada modelo tem nome, quantidade e, quando o produto tem escolha de cor, a cor.
 * Nome obrigatório e sem repetir no item; a cor pode repetir em modelos diferentes
 * (VIP e Staff na mesma cor); a soma tem de dar a quantidade do item. O preço
 * continua o da quantidade total.
 */
export function validarModelosDoItem(
  item: ItemDaEntrada,
  modelos: ModeloDaEntrada[] | null,
  cor: CorDoLoteDoProduto
): Resultado<LoteDeCor[]> {
  const publicadas = coresPublicadas(cor);
  const produto = `Produto ${item.idProduto}`;
  if (!modelos || modelos.length === 0) {
    return { ok: false, erro: `${produto}: informe em modelos o nome e a quantidade de cada modelo (a soma precisa dar ${item.quantidade}).` };
  }
  const porId = new Map(publicadas.map((c) => [String(c.id).toLowerCase(), String(c.nome).trim()]));
  const unica = publicadas.length === 1 ? { id: String(publicadas[0].id).toLowerCase(), nome: String(publicadas[0].nome).trim() } : null;
  const lotes: LoteDeCor[] = [];
  const nomes = new Set<string>();
  for (const m of modelos) {
    let idCor: string | null = null;
    let nomeCor: string | null = null;
    if (publicadas.length === 0) {
      if (m.idCor !== null) return { ok: false, erro: `${produto} não tem escolha de cor: mande o modelo "${m.nome}" sem id_cor.` };
      nomeCor = cor.corPadrao;
    } else if (m.idCor === null) {
      if (!unica) return { ok: false, erro: `${produto} tem mais de uma cor: informe o id_cor do modelo "${m.nome}".` };
      idCor = unica.id;
      nomeCor = unica.nome;
    } else {
      const achada = porId.get(m.idCor);
      if (!achada) return { ok: false, erro: `${produto}: a cor ${m.idCor} do modelo "${m.nome}" não existe para este produto.` };
      idCor = m.idCor;
      nomeCor = achada;
    }
    const chave = nomeComparavel(m.nome);
    if (nomes.has(chave)) return { ok: false, erro: `${produto}: o modelo "${m.nome}" aparece mais de uma vez.` };
    nomes.add(chave);
    lotes.push({ id: idCor, nome: nomeCor, quantidade: m.quantidade, modelo: m.nome });
  }
  const soma = lotes.reduce((s, l) => s + l.quantidade, 0);
  if (soma !== item.quantidade) {
    return { ok: false, erro: `${produto}: os modelos somam ${soma}, mas a quantidade do item é ${item.quantidade}.` };
  }
  return { ok: true, valor: lotes };
}

/** Recusa de `modelos` em produto de prateleira: o servidor responde 400 com este texto. */
export const modelosNaPrateleira = (idProduto: number) =>
  `Produto ${idProduto} é de prateleira: vai pronto, sem modelos. Mande o item sem modelos.`;

/**
 * A divisão do item em lotes da aba Pedido (06/12/2026):
 *   - prateleira: `modelos` não vale (quem chama recusa antes, com 400); `cores` segue a
 *     regra de antes; sem nada, nenhum lote (vai pronto, como na aba Pedido);
 *   - `modelos`: um lote por modelo (`validarModelosDoItem`);
 *   - `cores` (formato anterior, sem nome): um lote por cor com o nome do produto;
 *   - nada: produto com mais de uma cor publicada é recusado; os outros ganham UM lote com
 *     o nome do produto e a quantidade toda (a cor única, ou a cor padrão), e o vendedor
 *     divide depois.
 */
export function validarDivisaoDoItem(
  item: ItemDaEntrada,
  cores: CorDaEntrada[] | null,
  modelos: ModeloDaEntrada[] | null,
  cor: CorDoLoteDoProduto & { prateleira?: boolean }
): Resultado<LoteDeCor[]> {
  if (cor.prateleira) {
    if (modelos !== null) return { ok: false, erro: modelosNaPrateleira(item.idProduto) };
    return validarCoresDoItem(item, cores, cor.publicadas);
  }
  if (modelos !== null) return validarModelosDoItem(item, modelos, cor);
  if (cores !== null) return validarCoresDoItem(item, cores, cor.publicadas);
  const publicadas = coresPublicadas(cor);
  if (publicadas.length > 1) return { ok: false, erro: semDivisao(item) };
  const unica = publicadas[0];
  return {
    ok: true,
    valor: [{
      id: unica ? String(unica.id).toLowerCase() : null,
      nome: unica ? String(unica.nome).trim() : cor.corPadrao,
      quantidade: item.quantidade
    }]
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
