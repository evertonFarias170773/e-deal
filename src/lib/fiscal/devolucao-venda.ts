/**
 * NF-e de DEVOLUÇÃO DE VENDA DE PRODUÇÃO PRÓPRIA (21/12/2026) — as regras, sem
 * tela e sem banco.
 *
 * É uma NF-e de ENTRADA emitida pela própria empresa quando o cliente devolve
 * mercadoria e não emite nota dele (ex.: pessoa física). Pedido da Edina
 * (Financeiro); migration 20261221c.
 *
 *   - nasce de uma NF-e de VENDA autorizada de produção, emitida pelo Vibe e com
 *     chave gravada — sem isso não há o que referenciar;
 *   - `tipo_nota = 'DEVOLUCAO'`, tipo de operação 0 (entrada), finalidade 4
 *     (devolução), a chave da venda em `chave_nfe_referenciada`;
 *   - CFOP 1201 se o cliente é da UF da empresa, 2201 se é de outra;
 *   - itens, valor unitário e tributação (CSOSN, PIS, COFINS, origem) saem da
 *     venda; a quantidade é escolhida, e NUNCA passa do saldo devolvível;
 *   - sem frete (modalidade 9) e sem pagamento (forma 90, valor 0,00): é só
 *     fiscal. Cobrança, Conta Corrente e crédito do cliente não são tocados.
 *
 * O ITEM DA DEVOLUÇÃO SABE DE QUAL ITEM DA VENDA VEIO pela `observacao` do item
 * ("Devolução do item 2 da NFE-26710-001"). Não há coluna própria para isso, e o
 * texto também serve a quem lê a nota na tela.
 */

export const CFOP_DEVOLUCAO_INTERNA = "1201";
export const CFOP_DEVOLUCAO_INTERESTADUAL = "2201";
export const FORMA_SEM_PAGAMENTO = "90";
export const MODALIDADE_SEM_FRETE = "9";
export const TIPO_DOCUMENTO_ENTRADA = "0";
export const FINALIDADE_DEVOLUCAO = "4";

/** Status em que a devolução já não existe para o saldo: o que voltou, voltou de novo. */
const STATUS_QUE_NAO_CONTAM = ["CANCELADA", "DENEGADA"];

/** Status de rascunho: a devolução pode ser reaberta em vez de nascer outra. */
export const STATUS_DEVOLUCAO_REABRIVEL = [
  "PENDENTE",
  "RASCUNHO",
  "PRONTA_PARA_ENVIO",
  "ERRO_VALIDACAO",
  "ERRO_ENVIO",
  "ERRO_AUTORIZACAO"
];

const maiusculo = (valor: unknown) => String(valor ?? "").trim().toUpperCase();
export const soDigitos = (valor: unknown) => String(valor ?? "").replace(/\D/g, "");
const arredondar = (valor: number, casas: number) => {
  const fator = 10 ** casas;
  return Math.round((valor + Number.EPSILON) * fator) / fator;
};

/** 1201 dentro do estado, 2201 fora. `null` quando falta uma das UFs. */
export function cfopDaDevolucao(ufEmitente: string | null | undefined, ufDestinatario: string | null | undefined): string | null {
  const origem = maiusculo(ufEmitente);
  const destino = maiusculo(ufDestinatario);
  if (origem.length !== 2 || destino.length !== 2) return null;
  return origem === destino ? CFOP_DEVOLUCAO_INTERNA : CFOP_DEVOLUCAO_INTERESTADUAL;
}

/** O texto que liga o item da devolução ao item da venda. */
export function marcaDoItemDevolvido(refVenda: string, numeroItemVenda: number): string {
  return `Devolução do item ${numeroItemVenda} da ${refVenda}`;
}

/** Lê a marca de volta: de qual item de qual venda o item devolvido veio. */
export function lerMarcaDoItemDevolvido(observacao: string | null | undefined): { refVenda: string; numeroItem: number } | null {
  const achado = /Devolução do item (\d+) da (NFE-[A-Za-z0-9-]+)/.exec(String(observacao ?? ""));
  if (!achado) return null;
  return { refVenda: achado[2], numeroItem: Number(achado[1]) };
}

export type NotaDeVendaParaDevolucao = {
  ref?: string | null;
  status?: string | null;
  ambiente?: string | null;
  tipo_nota?: string | null;
  numero_nf?: string | number | null;
  chave_nfe?: string | null;
};

/**
 * A venda aceita devolução? `null` quando sim; senão o motivo, pronto para a tela.
 *
 * Só VENDA (nem remessa, nem outra devolução), AUTORIZADA, de PRODUÇÃO e com a
 * chave de 44 dígitos que a SEFAZ devolveu. É também a resposta para "a nota
 * original não é do Vibe": sem a linha autorizada no Vibe, com chave, não há
 * devolução por aqui.
 */
export function motivoParaNaoDevolver(venda: NotaDeVendaParaDevolucao | null | undefined): string | null {
  if (!venda) return "A nota de venda não foi encontrada no Vibe.";
  const tipo = maiusculo(venda.tipo_nota);
  if (tipo === "REMESSA") return "Nota de remessa não tem devolução de venda.";
  if (tipo === "DEVOLUCAO") return "Esta já é uma nota de devolução.";
  if (maiusculo(venda.status) !== "AUTORIZADA") return "A devolução só sai de uma NF-e de venda AUTORIZADA.";
  if (maiusculo(venda.ambiente) !== "PRODUCAO") return "A devolução só sai de uma NF-e de venda de produção.";
  if (String(venda.numero_nf ?? "").trim() === "") return "A NF-e de venda está sem número gravado no Vibe.";
  if (soDigitos(venda.chave_nfe).length !== 44) return "A NF-e de venda está sem a chave de acesso gravada no Vibe.";
  return null;
}

export type ItemDaVenda = {
  numero_item: number;
  descricao?: string | null;
  quantidade: number;
  valor_unitario: number;
};

export type NotaDeDevolucaoExistente = {
  ref?: string | null;
  status?: string | null;
  itens: Array<{ observacao?: string | null; quantidade?: number | string | null; ativo?: boolean | null }>;
};

/** Quanto de cada item da venda já voltou, somando as devoluções que valem. */
export function devolvidoPorItem(
  refVenda: string,
  devolucoes: readonly NotaDeDevolucaoExistente[],
  ignorarRef?: string | null
): Map<number, number> {
  const total = new Map<number, number>();
  for (const nota of devolucoes) {
    if (STATUS_QUE_NAO_CONTAM.includes(maiusculo(nota.status))) continue;
    if (ignorarRef && String(nota.ref ?? "") === ignorarRef) continue;
    for (const item of nota.itens ?? []) {
      if (item.ativo === false) continue;
      const marca = lerMarcaDoItemDevolvido(item.observacao);
      if (!marca || marca.refVenda !== refVenda) continue;
      total.set(marca.numeroItem, arredondar((total.get(marca.numeroItem) ?? 0) + (Number(item.quantidade) || 0), 4));
    }
  }
  return total;
}

export type SaldoDoItem = ItemDaVenda & { devolvido: number; saldo: number };

/** Vendido, já devolvido e o que ainda pode voltar, item a item. */
export function saldoDevolvivel(
  refVenda: string,
  itensVenda: readonly ItemDaVenda[],
  devolucoes: readonly NotaDeDevolucaoExistente[],
  ignorarRef?: string | null
): SaldoDoItem[] {
  const devolvido = devolvidoPorItem(refVenda, devolucoes, ignorarRef);
  return itensVenda.map((item) => {
    const jaVoltou = devolvido.get(item.numero_item) ?? 0;
    return { ...item, devolvido: jaVoltou, saldo: Math.max(0, arredondar(item.quantidade - jaVoltou, 4)) };
  });
}

/** O valor do item devolvido: quantidade x valor unitário da venda, em centavos. */
export function valorDoItemDevolvido(quantidade: number, valorUnitario: number): number {
  return arredondar(quantidade * valorUnitario, 2);
}

export type EscolhaDeItem = { numero_item: number; quantidade: number };

/**
 * Confere a escolha da tela contra o saldo. Lista vazia = pode seguir.
 * Quantidade zero ou vazia quer dizer "este item não volta" e é ignorada.
 */
export function conferirEscolha(saldos: readonly SaldoDoItem[], escolha: readonly EscolhaDeItem[]): string[] {
  const problemas: string[] = [];
  const porItem = new Map(saldos.map((s) => [s.numero_item, s]));
  const validas = escolha.filter((e) => Number(e.quantidade) !== 0);
  if (validas.length === 0) problemas.push("Escolha ao menos um item e a quantidade que volta.");
  for (const e of validas) {
    const saldo = porItem.get(e.numero_item);
    const qtd = Number(e.quantidade);
    if (!saldo) {
      problemas.push(`O item ${e.numero_item} não existe na nota de venda.`);
      continue;
    }
    const nome = saldo.descricao ? ` (${saldo.descricao})` : "";
    if (!Number.isFinite(qtd) || qtd < 0) {
      problemas.push(`Item ${e.numero_item}${nome}: quantidade inválida.`);
    } else if (qtd > saldo.saldo + 1e-9) {
      problemas.push(
        `Item ${e.numero_item}${nome}: ${qtd} é mais do que pode voltar. Vendido ${saldo.quantidade}, já devolvido ${saldo.devolvido}, saldo ${saldo.saldo}.`
      );
    } else if (valorDoItemDevolvido(qtd, saldo.valor_unitario) <= 0) {
      problemas.push(`Item ${e.numero_item}${nome}: a quantidade dá valor zero na nota.`);
    }
  }
  return problemas;
}

export type ItemDaNotaDeDevolucao = {
  numero_item?: number | null;
  observacao?: string | null;
  quantidade?: number | string | null;
  cfop?: string | null;
  ativo?: boolean | null;
};

export type NotaDeDevolucaoParaEmitir = {
  ref: string;
  tipo_documento?: string | number | null;
  finalidade_emissao?: string | number | null;
  chave_nfe_referenciada?: string | null;
  modalidade_frete?: string | number | null;
};

/**
 * A conferência do SERVIDOR, na hora de emitir. A tela já conferiu na criação,
 * mas os itens do rascunho continuam editáveis na tela da nota: aqui vale o que
 * está gravado. Lista vazia = pode emitir.
 */
export function conferirDevolucaoParaEmitir(args: {
  nota: NotaDeDevolucaoParaEmitir;
  itens: readonly ItemDaNotaDeDevolucao[];
  venda: NotaDeVendaParaDevolucao | null;
  itensVenda: readonly ItemDaVenda[];
  outrasDevolucoes: readonly NotaDeDevolucaoExistente[];
}): string[] {
  const problemas: string[] = [];
  const { nota, venda } = args;

  if (String(nota.tipo_documento ?? "").trim() !== TIPO_DOCUMENTO_ENTRADA) problemas.push("A devolução tem de ser NF-e de entrada (tipo 0).");
  if (String(nota.finalidade_emissao ?? "").trim() !== FINALIDADE_DEVOLUCAO) problemas.push("A devolução tem de ter finalidade 4 (devolução).");
  if (String(nota.modalidade_frete ?? "").trim() !== MODALIDADE_SEM_FRETE) problemas.push("A devolução sai sem frete (modalidade 9).");

  const motivo = motivoParaNaoDevolver(venda);
  if (motivo) {
    problemas.push(motivo);
    return problemas;
  }
  if (soDigitos(nota.chave_nfe_referenciada) !== soDigitos(venda?.chave_nfe)) {
    problemas.push("A chave referenciada não é a da nota de venda.");
  }

  const refVenda = String(venda?.ref ?? "");
  const ativos = args.itens.filter((i) => i.ativo !== false);
  if (ativos.length === 0) problemas.push("A devolução não tem itens.");

  const saldos = saldoDevolvivel(refVenda, args.itensVenda, args.outrasDevolucoes, nota.ref);
  const porItem = new Map(saldos.map((s) => [s.numero_item, s]));
  const pedido = new Map<number, number>();
  for (const item of ativos) {
    const marca = lerMarcaDoItemDevolvido(item.observacao);
    if (!marca || marca.refVenda !== refVenda) {
      problemas.push(`O item ${item.numero_item ?? "?"} da devolução não diz de qual item da venda ${refVenda} veio.`);
      continue;
    }
    const cfop = String(item.cfop ?? "").trim();
    if (cfop !== CFOP_DEVOLUCAO_INTERNA && cfop !== CFOP_DEVOLUCAO_INTERESTADUAL) {
      problemas.push(`O item ${item.numero_item ?? "?"} da devolução está com CFOP ${cfop || "vazio"}; use 1201 ou 2201.`);
    }
    pedido.set(marca.numeroItem, arredondar((pedido.get(marca.numeroItem) ?? 0) + (Number(item.quantidade) || 0), 4));
  }
  for (const [numeroItem, qtd] of pedido) {
    const saldo = porItem.get(numeroItem);
    if (!saldo) {
      problemas.push(`O item ${numeroItem} não existe na nota de venda ${refVenda}.`);
    } else if (qtd > saldo.saldo + 1e-9) {
      problemas.push(
        `Item ${numeroItem}${saldo.descricao ? ` (${saldo.descricao})` : ""}: a devolução leva ${qtd}, mas só ${saldo.saldo} pode voltar (vendido ${saldo.quantidade}, já devolvido ${saldo.devolvido}).`
      );
    }
  }
  return problemas;
}
