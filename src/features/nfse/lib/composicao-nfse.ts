/**
 * Janela "Gerar NFS-e" — a COMPOSIÇÃO da nota: endereços do tomador, itens do
 * pedido, valor, pagamento (conferência e o texto das informações complementares)
 * e a triagem dos alertas.
 *
 * Módulo puro (sem imports). A janela mostra o que estas funções devolvem; o
 * que vai para as rotas continua sendo valor, descrição, endereço e serviço.
 */

/* --------------------------------------------------------------- endereços */

export type EnderecoBruto = {
  id: string;
  logradouro: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidade: string;
  uf: string;
  cep: string;
  tipo: string;
  municipioReconhecido: boolean;
};

export type OpcaoDeEndereco = {
  id: string;
  /** "Rua, nº – Bairro – Cidade/UF – CEP". */
  rotulo: string;
  /** Cadastro com texto inválido ("[object Object]", "NULL", "<RUA>"): não pode ser escolhido. */
  incompleto: boolean;
  municipioReconhecido: boolean;
  /** Quantos cadastros idênticos este representa (1 = sem repetição). */
  repeticoes: number;
};

/** Texto que denuncia cadastro quebrado, e não um endereço. */
export function textoDeCadastroInvalido(valor: string | null | undefined): boolean {
  const texto = String(valor ?? "").trim();
  if (!texto) return false;
  const maiusculo = texto.toUpperCase();
  return texto.includes("[object Object]") || maiusculo === "NULL" || maiusculo === "UNDEFINED" || /^<[^>]*>$/.test(texto);
}

/** O endereço tem algum campo com texto de cadastro quebrado? */
export function enderecoComCadastroIncompleto(e: EnderecoBruto): boolean {
  return [e.logradouro, e.numero, e.complemento, e.bairro, e.cidade, e.uf, e.cep].some(textoDeCadastroInvalido);
}

/**
 * Por que o tomador NÃO tem endereço utilizável na NFS-e, ou `null` se tem
 * (04/11/2026, pedido do financeiro). O endereço não é escolhido em lista: é o
 * PRINCIPAL do tomador, pela mesma regra do destinatário comercial da NF-e
 * (`escolherEnderecoPrincipal`). Sem ele, a janela avisa e o rascunho não sai.
 */
export function motivoSemEnderecoDoTomador(totalDeEnderecos: number, principal: EnderecoBruto | null): string | null {
  if (totalDeEnderecos === 0) {
    return "O tomador não tem endereço cadastrado. Cadastre o endereço principal no cadastro do cliente para criar a NFS-e.";
  }
  if (!principal) {
    return "O tomador não tem endereço principal no cadastro. Marque um endereço como Principal no cadastro do cliente para criar a NFS-e.";
  }
  if (enderecoComCadastroIncompleto(principal) || !limpo(principal.logradouro) || !limpo(principal.cidade) || !limpo(principal.uf)) {
    return "O endereço principal do tomador está com o cadastro incompleto (rua, cidade ou UF). Corrija-o no cadastro do cliente para criar a NFS-e.";
  }
  return null;
}

function limpo(valor: string | null | undefined): string {
  return String(valor ?? "").replace(/\s+/g, " ").trim();
}

function cepFormatado(cep: string): string {
  const digitos = cep.replace(/\D/g, "");
  return digitos.length === 8 ? `${digitos.slice(0, 5)}-${digitos.slice(5)}` : limpo(cep);
}

/** "Rua, nº – Bairro – Cidade/UF – CEP". Parte vazia some; nada vira "undefined". */
export function rotuloDoEndereco(e: EnderecoBruto): string {
  const rua = [limpo(e.logradouro), limpo(e.numero)].filter(Boolean).join(", ");
  const cidade = [limpo(e.cidade), limpo(e.uf).toUpperCase()].filter(Boolean).join("/");
  const cep = cepFormatado(e.cep);
  const partes = [rua, limpo(e.bairro), cidade, cep ? `CEP ${cep}` : ""].filter(Boolean);
  return partes.join(" – ") || "(endereço sem dados)";
}

function chaveDeRepeticao(e: EnderecoBruto): string {
  const semAcento = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
  return [semAcento(e.logradouro), semAcento(e.numero), e.cep.replace(/\D/g, "")].join("|");
}

/**
 * As opções do seletor. Cadastros idênticos (mesmo logradouro, número e CEP)
 * aparecem uma vez só: fica o primeiro que pode ser usado (sem texto inválido),
 * e entre iguais o de tipo PRINCIPAL. A ordem de entrada é mantida.
 */
export function opcoesDeEndereco(enderecos: readonly EnderecoBruto[]): OpcaoDeEndereco[] {
  const grupos = new Map<string, EnderecoBruto[]>();
  const ordem: string[] = [];
  for (const e of enderecos) {
    const chave = chaveDeRepeticao(e);
    if (!grupos.has(chave)) {
      grupos.set(chave, []);
      ordem.push(chave);
    }
    grupos.get(chave)!.push(e);
  }
  return ordem.map((chave) => {
    const grupo = grupos.get(chave)!;
    const nota = (e: EnderecoBruto) =>
      (enderecoComCadastroIncompleto(e) ? 0 : 4) + (e.municipioReconhecido ? 2 : 0) + (limpo(e.tipo).toUpperCase() === "PRINCIPAL" ? 1 : 0);
    const escolhido = grupo.reduce((melhor, e) => (nota(e) > nota(melhor) ? e : melhor), grupo[0]);
    return {
      id: escolhido.id,
      rotulo: rotuloDoEndereco(escolhido),
      incompleto: enderecoComCadastroIncompleto(escolhido),
      municipioReconhecido: escolhido.municipioReconhecido,
      repeticoes: grupo.length
    };
  });
}

/** Com um só endereço utilizável na lista inteira, ele vem escolhido; com vários, ninguém. */
export function enderecoInicial(opcoes: readonly OpcaoDeEndereco[]): string {
  return opcoes.length === 1 && !opcoes[0].incompleto ? opcoes[0].id : "";
}

/* ------------------------------------------------------------------- itens */

export type ItemDoPedido = {
  id: number;
  nome: string;
  /** `produtos_proposta.nome_fiscal`: preenchido, é ele que vai na descrição da nota. */
  nomeFiscal?: string | null;
  quantidade: number;
  valorUnitario: number;
  /** `produtos_proposta.valor_sub_total`: quantidade × unitário MAIS o valor fixo do item, quando há. */
  subtotal: number;
};

const centavos = (valor: number) => Math.round((Number(valor) || 0) * 100);

/** Soma dos subtotais dos itens marcados. */
export function somaDosItensMarcados(itens: readonly ItemDoPedido[], marcados: ReadonlySet<number>): number {
  return itens.reduce((total, item) => (marcados.has(item.id) ? total + centavos(item.subtotal) : total), 0) / 100;
}

/**
 * Quanto do preço de tabela o pedido realmente cobra pelos produtos.
 *
 * `valorDosProdutos` é `propostas.valor`: os itens JÁ com o desconto geral do
 * pedido e SEM o frete. Dividido pela soma dos subtotais, dá o fator do
 * desconto (0,9 num pedido com 10%). Sem desconto é 1. Valor estranho (zero,
 * negativo, maior que a soma) também vira 1: a janela nunca inventa desconto
 * nem acréscimo.
 */
export function fatorDoDesconto(valorDosProdutos: number | null | undefined, somaDeTodosOsItens: number): number {
  const liquido = Number(valorDosProdutos);
  if (!Number.isFinite(liquido) || liquido <= 0 || !(somaDeTodosOsItens > 0)) return 1;
  const fator = liquido / somaDeTodosOsItens;
  return fator > 0 && fator < 1 ? fator : 1;
}

/**
 * O valor que a janela sugere para a nota: os itens marcados, com o desconto
 * geral do pedido na mesma proporção. O frete não entra (não é serviço).
 */
export function valorSugeridoDaNota(itens: readonly ItemDoPedido[], marcados: ReadonlySet<number>, valorDosProdutos: number | null | undefined): number {
  const todos = itens.reduce((total, item) => total + centavos(item.subtotal), 0) / 100;
  const soma = somaDosItensMarcados(itens, marcados);
  return Math.round(soma * fatorDoDesconto(valorDosProdutos, todos) * 100) / 100;
}

/** Pelo menos um item tem de ficar marcado: o último não pode ser desmarcado. */
export function alternarItemMarcado(marcados: ReadonlySet<number>, id: number): Set<number> {
  const novo = new Set(marcados);
  if (novo.has(id)) {
    if (novo.size > 1) novo.delete(id);
  } else {
    novo.add(id);
  }
  return novo;
}

/* ----------------------------------------------------------------- tomador */

/** CPF ou CNPJ com máscara; o que não tem 11 nem 14 dígitos volta como está. */
export function documentoFormatado(documento: string | null | undefined): string {
  const bruto = String(documento ?? "").trim();
  const d = bruto.replace(/\D/g, "");
  if (d.length === 11) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
  if (d.length === 14) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
  return bruto;
}

/** Texto de contato para a tela: vazio, "NULL" ou "undefined" vira "não informado". */
export function contatoOuNaoInformado(valor: string | null | undefined): string {
  const texto = String(valor ?? "").trim();
  if (!texto || ["NULL", "UNDEFINED", "-"].includes(texto.toUpperCase())) return "não informado";
  return texto;
}

/* --------------------------------------------------------------- pagamento */

export type CobrancaDoPedido = {
  tipo: string | null;
  forma: string | null;
  valor: number | null;
  vencimento: string | null;
  status: string | null;
  confirmado: boolean | null;
  parcelas: number | null;
  intervaloDias: number | null;
  valorEntrada: number | null;
  /** `pagamentos_v2.paid_at`, quando a cobrança já foi paga. */
  pagoEm?: string | null;
};

export type ParcelaDaCobranca = { numero: number; total: number; vencimento: string | null; valor: number };

export type PagamentoParaConferencia = {
  forma: string;
  parcelas: number;
  valor: number;
  situacao: string;
  vencimentos: ParcelaDaCobranca[];
};

const NOME_DA_FORMA: Record<string, string> = {
  PIX: "PIX",
  BOLETO: "Boleto",
  CARD_PARCELADO: "Cartão",
  "E-FATURADO": "Faturado",
  "E-CREDITO": "Crédito do cliente",
  "E-AMOSTRA": "Amostra",
  "E-RETRABALHO": "Retrabalho",
  "E-PERMUTA": "Permuta"
};

function somarDias(dataIso: string, dias: number): string {
  const [ano, mes, dia] = dataIso.slice(0, 10).split("-").map(Number);
  const data = new Date(Date.UTC(ano, mes - 1, dia + dias));
  return data.toISOString().slice(0, 10);
}

/**
 * As parcelas de uma cobrança: a 1ª no vencimento da cobrança e as demais de
 * `intervaloDias` em `intervaloDias`; sem intervalo, só a 1ª tem data. A última
 * parcela leva o que sobrou do arredondamento.
 */
function parcelasDaCobranca(c: CobrancaDoPedido): { total: number; valor: number; entrada: number; vencimentos: ParcelaDaCobranca[] } {
  const total = Math.max(1, Math.trunc(Number(c.parcelas) || 1));
  const valor = Math.round((Number(c.valor) || 0) * 100) / 100;
  const entrada = Math.max(0, Math.round((Number(c.valorEntrada) || 0) * 100) / 100);
  const intervalo = Math.max(0, Math.trunc(Number(c.intervaloDias) || 0));
  const porParcela = Math.round(((valor - entrada) / total) * 100) / 100;

  const vencimentos: ParcelaDaCobranca[] = [];
  for (let i = 0; i < total; i += 1) {
    const data = c.vencimento ? (i === 0 ? c.vencimento.slice(0, 10) : intervalo > 0 ? somarDias(c.vencimento, intervalo * i) : null) : null;
    const valorDaParcela = i === total - 1 ? Math.round((valor - entrada - porParcela * (total - 1)) * 100) / 100 : porParcela;
    vencimentos.push({ numero: i + 1, total, vencimento: data, valor: valorDaParcela });
  }
  return { total, valor, entrada, vencimentos };
}

/** Cobrança cancelada não entra na conferência. */
export function cobrancaAtiva(c: CobrancaDoPedido): boolean {
  return !["CANCELADO", "CANCELADA"].includes(String(c.status ?? "").trim().toUpperCase());
}

/**
 * As cobranças ativas do pedido, do jeito que a seção "Pagamento do pedido"
 * mostra. SÓ PARA CONFERÊNCIA: a NFS-e nacional não leva parcelas, e nada daqui
 * é enviado à Focus.
 *
 * Os vencimentos das parcelas seguintes são calculados pelo intervalo da
 * condição (1ª no vencimento da cobrança, as demais de `intervaloDias` em
 * `intervaloDias`); sem intervalo, só a 1ª tem data.
 */
export function pagamentosParaConferencia(cobrancas: readonly CobrancaDoPedido[]): PagamentoParaConferencia[] {
  return cobrancas.filter(cobrancaAtiva).map((c) => {
    const tipo = String(c.tipo ?? "").trim().toUpperCase();
    const nome = NOME_DA_FORMA[tipo] ?? (tipo || "Não informada");
    const condicao = String(c.forma ?? "").trim();
    const { total, valor, vencimentos } = parcelasDaCobranca(c);

    const status = String(c.status ?? "").trim().toUpperCase();
    const situacao =
      status === "PAID" ? "Pago" : status === "A_VENCER" ? "A vencer" : status ? status.charAt(0) + status.slice(1).toLowerCase().replace(/_/g, " ") : "Sem status";

    return {
      forma: condicao && condicao.toUpperCase() !== tipo ? `${nome} · ${condicao}` : nome,
      parcelas: total,
      valor,
      situacao: c.confirmado === true ? situacao : `${situacao} (não confirmado)`,
      vencimentos
    };
  });
}

/* ------------------------------------------------ informações complementares */

/** Limite do campo `xInfComp` da NFS-e nacional. */
export const LIMITE_INFORMACOES_COMPLEMENTARES_NFSE = 2000;

const reais = (valor: number) => `R$ ${valor.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** "AAAA-MM-DD" → "DD/MM/AAAA". Data civil: não passa por `Date`, para não andar um dia. */
function dataCivil(iso: string | null | undefined): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso ?? ""));
  return m ? `${m[3]}/${m[2]}/${m[1]}` : null;
}

/** O dia, em Brasília, de um instante gravado no banco (`paid_at`). */
function diaEmBrasilia(instante: string | null | undefined): string | null {
  const texto = String(instante ?? "").trim();
  if (!texto) return null;
  const data = new Date(texto);
  if (Number.isNaN(data.getTime())) return null;
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric" }).format(data);
}

function listaComE(itens: string[]): string {
  return itens.length <= 1 ? itens.join("") : `${itens.slice(0, -1).join(", ")} e ${itens[itens.length - 1]}`;
}

/**
 * A frase de UMA cobrança, do jeito que sai escrita na nota. Só diz o que a
 * tela sabe: sem data gravada, a data não aparece; cartão não ganha vencimento
 * de parcela, porque quem define é a operadora.
 */
function fraseDaCobranca(c: CobrancaDoPedido): string {
  const tipo = String(c.tipo ?? "").trim().toUpperCase();
  const nome = NOME_DA_FORMA[tipo] ?? (String(c.tipo ?? "").trim() || "Não informada");
  const { total, valor, entrada, vencimentos } = parcelasDaCobranca(c);
  const pago = String(c.status ?? "").trim().toUpperCase() === "PAID";
  const pagoEm = pago ? diaEmBrasilia(c.pagoEm) : null;
  const quantas = `${total} ${total === 1 ? "parcela" : "parcelas"}`;

  if (tipo === "CARD_PARCELADO") {
    const cabeca = `Forma de pagamento: ${nome}, ${quantas}`;
    return pagoEm ? `${cabeca}. Pago em ${pagoEm} (${reais(valor)}).` : `${cabeca} (${reais(valor)}).`;
  }

  if (pago) {
    return pagoEm ? `Forma de pagamento: ${nome}. Pago em ${pagoEm} (${reais(valor)}).` : `Forma de pagamento: ${nome} (${reais(valor)}).`;
  }

  const comEntrada = entrada > 0 ? ` Entrada: ${reais(entrada)}.` : "";
  const datadas = vencimentos.map((v) => ({ data: dataCivil(v.vencimento), valor: v.valor }));
  const aPrazo = tipo === "E-FATURADO" || total > 1;

  if (!aPrazo) {
    // PIX e boleto em aberto: uma cobrança só, com o vencimento quando existe.
    return datadas[0].data
      ? `Forma de pagamento: ${nome}.${comEntrada} Vencimento: ${datadas[0].data} (${reais(datadas[0].valor)}).`
      : `Forma de pagamento: ${nome} (${reais(valor)}).${comEntrada}`;
  }
  if (datadas.some((v) => v.data === null)) return `Forma de pagamento: ${nome}. ${quantas} (${reais(valor)}).${comEntrada}`;
  const lista = listaComE(datadas.map((v) => `${v.data} (${reais(v.valor)})`));
  return `Forma de pagamento: ${nome}. ${quantas}.${comEntrada} ${total === 1 ? "Vencimento" : "Vencimentos"}: ${lista}.`;
}

/**
 * A condição de pagamento do pedido, uma cobrança ativa por linha. Sem cobrança
 * ativa, vazio. Desde 05/11/2026 a janela não a põe na nota (nem na descrição
 * nem nas complementares); fica como regra pronta, com os seus testes.
 */
export function textoDoPagamentoParaNota(cobrancas: readonly CobrancaDoPedido[]): string {
  return cobrancas.filter(cobrancaAtiva).map(fraseDaCobranca).join("\n");
}

/**
 * A descrição que a janela PROPÕE: as linhas dos itens e, na nota integral, a
 * linha do frete. Termina aí (05/11/2026, decisão do financeiro): a frase do
 * pagamento e a linha da natureza da operação, que entraram em 04/11, saíram da
 * descrição. Desde 12/11/2026 fecha com "Total: R$ X", o Valor da nota
 * (`valorDaNota`); sem valor, termina no frete como antes. A frase do pagamento
 * continua fora.
 */
export function descricaoDaNfse(descricaoDosItens: string, freteNaNota = 0, valorDaNota?: number | null): string {
  const total = Math.round((Number(valorDaNota) || 0) * 100) / 100;
  if (!(total > 0)) return [descricaoDosItens.trim(), linhaDoFrete(freteNaNota)].filter(Boolean).join("\n");
  // Com o Total no fim (12/11/2026), o "Total:" do desconto (que fecha só os
  // itens) sai: a descrição tem um Total só, o da nota, depois do frete.
  const linhas = descricaoDosItens.replace(/\r\n/g, "\n").trim().split("\n");
  if (linhas.length > 1 && LINHA_DO_TOTAL.test(linhas[linhas.length - 1])) linhas.pop();
  return [...linhas, linhaDoFrete(freteNaNota), linhaDoTotal(total)].filter(Boolean).join("\n");
}

/* ------------------------------------------------------------------- total */

/** Uma linha que começa com "Total:". */
const LINHA_DO_TOTAL = /^\s*Total\s*:/i;

/**
 * "Total: R$ 108,50", a última linha da descrição (12/11/2026, pedido do
 * Everton, caso 25173). É SEMPRE o campo "Valor da nota": nunca uma conta à
 * parte, para a descrição não divergir do valor que vai para a Focus.
 */
export function linhaDoTotal(valorDaNota: number): string {
  return `Total: ${reais(Math.round(valorDaNota * 100) / 100)}`;
}

/** O índice da última linha "Total:" do texto, ou -1. */
function indiceDoTotal(linhas: readonly string[]): number {
  for (let i = linhas.length - 1; i >= 0; i -= 1) if (LINHA_DO_TOTAL.test(linhas[i])) return i;
  return -1;
}

/**
 * O Valor da nota mudou: troca a última linha "Total:" pelo valor novo, mesmo
 * que a descrição tenha sido editada à mão. Sem linha "Total:", o texto fica
 * como está (quem apagou a linha decidiu não ter o total).
 */
export function trocarTotalDaDescricao(texto: string, valorDaNota: number): string {
  if (!(valorDaNota > 0)) return texto;
  const linhas = texto.replace(/\r\n/g, "\n").split("\n");
  const i = indiceDoTotal(linhas);
  if (i < 0) return texto;
  const nova = linhaDoTotal(valorDaNota);
  if (linhas[i] === nova) return texto;
  linhas[i] = nova;
  return linhas.join("\n");
}

export type ConferenciaDoTotal = { ok: true } | { ok: false; motivo: string };

/**
 * A linha "Total:" da descrição bate com o Valor da nota? A janela e a rota do
 * rascunho recusam quando não bate. Sem linha "Total:", passa.
 */
export function conferirTotalDaDescricao(texto: unknown, valorDaNota: number): ConferenciaDoTotal {
  const linhas = (typeof texto === "string" ? texto : "").replace(/\r\n/g, "\n").split("\n");
  const i = indiceDoTotal(linhas);
  if (i < 0) return { ok: true };
  const m = /^\s*Total\s*:\s*R\$\s*([\d.]+(?:,\d{1,2})?)\s*$/i.exec(linhas[i]);
  const escrito = m ? Math.round(Number(m[1].replace(/\./g, "").replace(",", ".")) * 100) : NaN;
  const daNota = Math.round(valorDaNota * 100);
  if (Number.isFinite(escrito) && escrito === daNota) return { ok: true };
  const lido = Number.isFinite(escrito) ? reais(escrito / 100) : `"${linhas[i].trim()}"`;
  return {
    ok: false,
    motivo: `A linha Total da descrição (${lido}) não bate com o Valor da nota (${reais(daNota / 100)}). Corrija um dos dois ou use "Refazer a partir dos itens".`
  };
}

/* ------------------------------------------------------------------- frete */

/**
 * O frete do pedido que entra na NFS-e (04/11/2026, decisão do dono, modelo 23991):
 * só na nota INTEGRAL, com todos os itens do pedido marcados. Nota parcial não
 * leva frete. Pedido sem frete (retirada, R$ 0,00) dá 0. O frete não leva desconto.
 */
export function freteQueEntraNaNota(itens: readonly ItemDoPedido[], marcados: ReadonlySet<number>, freteDoPedido: number | null | undefined): number {
  const frete = Math.round((Number(freteDoPedido) || 0) * 100) / 100;
  if (!(frete > 0)) return 0;
  return itens.every((item) => marcados.has(item.id)) ? frete : 0;
}

/** A nota deixa itens do pedido de fora? (aí o frete não entra) */
export function ehNotaParcial(itens: readonly ItemDoPedido[], marcados: ReadonlySet<number>): boolean {
  return itens.some((item) => !marcados.has(item.id));
}

/** "Frete - R$ 25,00", no formato das linhas dos itens. Sem frete, vazio. */
export function linhaDoFrete(frete: number): string {
  return frete > 0 ? `Frete - ${reais(frete)}` : "";
}

/** Valor sugerido da nota: itens marcados com o desconto proporcional, mais o frete da nota integral. */
export function valorSugeridoComFrete(
  itens: readonly ItemDoPedido[],
  marcados: ReadonlySet<number>,
  valorDosProdutos: number | null | undefined,
  freteDoPedido: number | null | undefined
): number {
  return Math.round((valorSugeridoDaNota(itens, marcados, valorDosProdutos) + freteQueEntraNaNota(itens, marcados, freteDoPedido)) * 100) / 100;
}

/**
 * As parcelas da condição de pagamento, para abrir o Preparar Cobrança já
 * preenchido a partir da NFS-e (04/11/2026). Mesma conta da frase escrita na
 * nota (`parcelasDaCobranca`): 1ª parcela no vencimento da cobrança e as demais
 * pelo intervalo. Sem entrada e com todos os vencimentos conhecidos; senão
 * `null`, e a janela abre como antes, para preencher à mão.
 */
export function parcelasParaLancamento(c: CobrancaDoPedido): ParcelaDaCobranca[] | null {
  if (!cobrancaAtiva(c)) return null;
  const { valor, entrada, vencimentos } = parcelasDaCobranca(c);
  if (entrada > 0 || !(valor > 0) || vencimentos.some((v) => !v.vencimento)) return null;
  return vencimentos;
}

/**
 * O texto como vai para o banco: sem as bordas em branco, sem caractere de
 * controle (a quebra de linha fica; a tabulação vira espaço) e com no máximo
 * 2.000 caracteres. Vazio vira `null`, e a nota nasce sem texto.
 */
export function limparInformacoesComplementares(texto: unknown): string | null {
  if (typeof texto !== "string") return null;
  const limpo = limparSemCortar(texto).slice(0, LIMITE_INFORMACOES_COMPLEMENTARES_NFSE).trim();
  return limpo || null;
}

/** Quantos caracteres o texto ocupa, contado como a rota conta. */
export function tamanhoDasInformacoesComplementares(texto: string): number {
  return limparSemCortar(texto).length;
}

function limparSemCortar(texto: string): string {
  return texto
    .replace(/\r\n?/g, "\n")
    .replace(/\t/g, " ")
    .replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, "")
    .trim();
}

/**
 * O texto GRAVADO na nota, para mostrar na janela. A coluna nunca fica vazia: o
 * banco grava a reserva "NBS:" e o código quando não há texto. Reserva não é
 * informação complementar — volta `null`, e a janela diz "Sem informações
 * complementares".
 */
export function informacoesComplementaresDaNota(gravado: string | null | undefined): string | null {
  const texto = String(gravado ?? "").trim();
  if (!texto || /^NBS:\s*\d*$/i.test(texto)) return null;
  return texto;
}

/* ------------------------------------------------------------------ status */

export type SeloDaNota = { rotulo: "Novo" | "Rascunho" | "Em análise" | "Autorizada" | "Erro"; tom: "neutro" | "aviso" | "sucesso" | "erro" };

/** O selo do cabeçalho, a partir da situação da nota (lib/regras-emissao). */
export function seloDaNota(situacao: "AUTORIZADA" | "RASCUNHO" | "EM_ANALISE" | "REENVIAR" | "ENCERRADA" | null): SeloDaNota {
  if (situacao === "AUTORIZADA") return { rotulo: "Autorizada", tom: "sucesso" };
  if (situacao === "EM_ANALISE") return { rotulo: "Em análise", tom: "aviso" };
  if (situacao === "REENVIAR" || situacao === "ENCERRADA") return { rotulo: "Erro", tom: "erro" };
  return { rotulo: "Rascunho", tom: "neutro" };
}

/**
 * O selo do cabeçalho da janela. Antes de criar o rascunho não existe nota: o
 * selo diz "Novo" — "Rascunho" ali contradizia o subtítulo "ainda sem rascunho".
 */
export function seloDoCabecalho(
  temNota: boolean,
  situacao: Parameters<typeof seloDaNota>[0]
): SeloDaNota {
  return temNota ? seloDaNota(situacao) : { rotulo: "Novo", tom: "neutro" };
}

/* ------------------------------------------------------- cartão de valores */

/** "Itens marcados (N)": quantos itens do pedido entram na nota. */
export function rotuloDosItensMarcados(quantos: number): string {
  return `Itens marcados (${Math.max(0, Math.trunc(Number(quantos) || 0))})`;
}

/**
 * A linha "Serviços" do cartão Valores aparece?
 * Quando a linha "Itens marcados" está na tela e tem o MESMO valor (em
 * centavos), "Serviços" só repetiria o número: some. Com valor diferente
 * (desconto do pedido, valor digitado à mão) ela aparece. Sem a linha dos itens
 * (nota já criada, pedido sem item) nada muda: "Serviços" continua.
 */
export function mostraLinhaDeServicos(itensMarcadosNaTela: boolean, somaDosItens: number, valorDosServicos: number): boolean {
  if (!itensMarcadosNaTela) return true;
  return Math.round((Number(somaDosItens) || 0) * 100) !== Math.round((Number(valorDosServicos) || 0) * 100);
}

/* ----------------------------------------------------------------- alertas */

export type AlertaDaNota = { tipo: string; codigo: string; mensagem: string; bloqueia_envio: boolean };

/** Avisos que só informam: nada a fazer agora, e a nota autoriza com eles. */
const CODIGOS_INFORMATIVOS = new Set([
  "INSCRICAO_MUNICIPAL_NFSE_NAO_INFORMADA",
  "NATUREZA_OPERACAO_NAO_INFORMADA",
  "REGIME_ESPECIAL_TRIBUTACAO_NAO_INFORMADO",
  "CODIGO_OPCAO_SIMPLES_NACIONAL_NAO_INFORMADO"
]);

export type AlertasSeparados = {
  /** Impedem o envio: a integração recusa enquanto existirem. */
  bloqueios: AlertaDaNota[];
  /** Não impedem, mas pedem uma olhada (endereço, e-mail, descrição genérica). */
  atencao: AlertaDaNota[];
  /** Só informam; ficam recolhidos. */
  informativos: AlertaDaNota[];
  /** Sem bloqueio: vale o banner verde. */
  validado: boolean;
};

export function separarAlertas(alertas: readonly AlertaDaNota[]): AlertasSeparados {
  const bloqueios = alertas.filter((a) => a.bloqueia_envio === true);
  const naoBloqueiam = alertas.filter((a) => a.bloqueia_envio !== true);
  return {
    bloqueios,
    atencao: naoBloqueiam.filter((a) => !CODIGOS_INFORMATIVOS.has(a.codigo)),
    informativos: naoBloqueiam.filter((a) => CODIGOS_INFORMATIVOS.has(a.codigo)),
    validado: bloqueios.length === 0
  };
}
