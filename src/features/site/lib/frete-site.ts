/**
 * Regras puras da cotação de frete do site (01/12/2026): leitura da entrada e
 * validação dos itens contra o que o site publica (`site_produto`). Nada aqui
 * acessa banco ou rede. A conta de peso e subtotal é a do orçamento.
 */
import { calculateItemSubtotal, calculateItemWeight } from "@/features/orcamentos/orcamento-utils";
import type { PropostaItem } from "@/features/orcamentos/types";

export const MAX_ITENS = 20;
export const MAX_OPCOES_POR_ITEM = 20;
export const MAX_QUANTIDADE = 100_000;

export type ItemDaEntrada = { idProduto: number; quantidade: number; opcoes: number[] };
export type EntradaFreteSite = { cep: string; itens: ItemDaEntrada[] };

/** O que `site_produto` devolve e a cotação usa. */
export type ProdutoDoSite = {
  id_produto: number;
  preco_unitario: number | null;
  valor_fixo: number | null;
  quantidade_minima: number | null;
  peso_g: number | null;
  variacoes: Array<{
    id_variacao: number;
    nome: string | null;
    obrigatoria: boolean;
    multipla: boolean;
    opcoes: Array<{ id: number; nome: string | null; extra: number; peso_g: number }>;
  }>;
  /** Cores do formato quando o produto vende por cor (aba Site); vazio nos outros. O frete não usa. */
  modelos_cores?: Array<{ id: string; nome: string | null; cor: string | null }>;
  /** Não é de prateleira: o fechamento divide o item em modelos (20261206a). */
  pede_modelos?: boolean;
};

type Resultado<T> = { ok: true; valor: T } | { ok: false; erro: string };

const inteiroPositivo = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v > 0;

export function lerEntrada(corpo: unknown): Resultado<EntradaFreteSite> {
  const c = (corpo && typeof corpo === "object" ? corpo : {}) as Record<string, unknown>;
  const cep = typeof c.cep === "string" ? c.cep.trim() : "";
  if (!/^\d{5}-?\d{3}$/.test(cep)) return { ok: false, erro: "Informe um CEP com 8 dígitos." };
  const itens = lerItens(c.itens);
  if (!itens.ok) return itens;
  return { ok: true, valor: { cep: cep.replace("-", ""), itens: itens.valor } };
}

/** Os itens do carrinho, no mesmo formato da cotação de frete e do orçamento do site. */
export function lerItens(brutos: unknown): Resultado<ItemDaEntrada[]> {
  if (!Array.isArray(brutos) || brutos.length === 0) return { ok: false, erro: "Informe ao menos um item." };
  if (brutos.length > MAX_ITENS) return { ok: false, erro: `No máximo ${MAX_ITENS} itens.` };

  const itens: ItemDaEntrada[] = [];
  for (const bruto of brutos) {
    const i = (bruto && typeof bruto === "object" ? bruto : {}) as Record<string, unknown>;
    if (!inteiroPositivo(i.id_produto) || i.id_produto > 32_767) return { ok: false, erro: "id_produto inválido." };
    if (!inteiroPositivo(i.quantidade)) return { ok: false, erro: "Quantidade inválida." };
    if (i.quantidade > MAX_QUANTIDADE) return { ok: false, erro: `Quantidade acima de ${MAX_QUANTIDADE}.` };
    const opcoes: unknown = i.opcoes ?? [];
    if (!Array.isArray(opcoes) || opcoes.length > MAX_OPCOES_POR_ITEM || !opcoes.every(inteiroPositivo)) {
      return { ok: false, erro: "Opções inválidas." };
    }
    if (new Set(opcoes).size !== opcoes.length) return { ok: false, erro: "Opção repetida." };
    itens.push({ idProduto: i.id_produto, quantidade: i.quantidade, opcoes });
  }
  return { ok: true, valor: itens };
}

/** Confere o item contra o produto publicado e devolve peso (g) e subtotal, pela conta do orçamento. */
export function avaliarItem(
  item: ItemDaEntrada,
  produto: ProdutoDoSite | null | undefined
): Resultado<{ pesoGramas: number; subtotal: number }> {
  if (!produto) return { ok: false, erro: `Produto ${item.idProduto} não está publicado no site.` };
  const minimo = Number(produto.quantidade_minima) || 1;
  if (item.quantidade < minimo) return { ok: false, erro: `Produto ${item.idProduto}: quantidade mínima de ${minimo}.` };

  const pendentes = new Set(item.opcoes);
  const variacoesEscolhidas: Array<{ tipo: { v_extra: number; peso: number } }> = [];
  for (const grupo of produto.variacoes ?? []) {
    const escolhidas = grupo.opcoes.filter((o) => pendentes.has(Number(o.id)));
    for (const o of escolhidas) {
      pendentes.delete(Number(o.id));
      variacoesEscolhidas.push({ tipo: { v_extra: Number(o.extra) || 0, peso: Number(o.peso_g) || 0 } });
    }
    const nome = grupo.nome ?? "grupo de opções";
    if (!grupo.multipla && escolhidas.length > 1) {
      return { ok: false, erro: `Produto ${item.idProduto}: escolha só uma opção em ${nome}.` };
    }
    // Grupo obrigatório sem nenhuma opção ativa não tem como ser preenchido.
    if (grupo.obrigatoria && grupo.opcoes.length > 0 && escolhidas.length === 0) {
      return { ok: false, erro: `Produto ${item.idProduto}: escolha uma opção em ${nome}.` };
    }
  }
  if (pendentes.size > 0) {
    return { ok: false, erro: `Produto ${item.idProduto}: opção ${[...pendentes][0]} não disponível.` };
  }

  const base = {
    quantidade: item.quantidade,
    valorUnitario: Number(produto.preco_unitario) || 0,
    valorFixo: Number(produto.valor_fixo) || 0,
    pesoUnitario: Number(produto.peso_g) || 0,
    variacoesEscolhidas: variacoesEscolhidas as unknown as PropostaItem["variacoesEscolhidas"]
  };
  if (base.pesoUnitario <= 0) return { ok: false, erro: `Produto ${item.idProduto} sem peso cadastrado.` };
  return { ok: true, valor: { pesoGramas: calculateItemWeight(base), subtotal: calculateItemSubtotal(base).subtotal } };
}

/**
 * VEPPO SEM GRAVAÇÃO. O fluxo `coordenadas` do n8n usa a distância já gravada
 * em `enderecos` quando a menor e a maior da cidade caem na mesma faixa de
 * preço; fora disso, consulta o mapa e GRAVA a distância. O site só cota quando
 * o fluxo vai usar a gravada. Estas funções repetem a decisão dele (conferida
 * em 01/12/2026); na dúvida, não cota.
 */
const semAcento = (v: string) => v.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** Padrão `ilike` que o fluxo usa para achar a cidade, ou `null` quando o nome foge do esperado. */
export function padraoCidadeVeppo(cidade: string): string | null {
  const base = semAcento(cidade);
  if (!/^[a-z][a-z '-]*$/.test(base)) return null;
  return base.replace(/[aeioucn]/g, "_");
}

function faixaKm(km: number): number {
  if (km <= 100) return 0;
  if (km <= 200) return 1;
  if (km <= 300) return 2;
  return km <= 600 ? 3 : 4;
}

type LinhaDistancia = { cidade: string | null; distancia: number | null } | null | undefined;

export function veppoUsaDistanciaGravada(cidade: string, menor: LinhaDistancia, maior: LinhaDistancia): boolean {
  if (!menor || !maior) return false;
  const a = Number(menor.distancia);
  const b = Number(maior.distancia);
  if (!(a > 0) || !(b > 0)) return false;
  const chave = semAcento(cidade);
  if (semAcento(menor.cidade ?? "") !== chave || semAcento(maior.cidade ?? "") !== chave) return false;
  return faixaKm(a) === faixaKm(b);
}

/** Balde do limite: IPv6 conta pela rede /64, que é o que um visitante recebe. */
export function redeDoIp(ip: string): string {
  if (!ip.includes(":") || ip.includes(".")) return ip;
  const [inicio, fim] = ip.split("::");
  const a = inicio ? inicio.split(":") : [];
  const b = fim ? fim.split(":") : [];
  const zeros: string[] = Array(Math.max(0, 8 - a.length - b.length)).fill("0");
  const grupos = fim === undefined ? a : [...a, ...zeros, ...b];
  return grupos.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, "").toLowerCase()).join(":");
}
