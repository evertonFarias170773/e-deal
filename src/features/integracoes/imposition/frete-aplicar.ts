/**
 * Regras puras da gravação do frete pelo portal do Imposition (rota
 * /api/v1/parceiros/frete/aplicar), 11/12/2026, pedido do Everton.
 * Contrato: docs/api/frete-cotacao-parceiro.md.
 *
 * TRAVA. Só pedido no status NOVO e sem cobrança ativa em `pagamentos_v2`
 * (cancelada não conta), a mesma de `link_cliente_definir_endereco_entrega`
 * (migration 20261211a).
 *
 * O QUE A ABA FRETES GRAVA, para um card cotado em CIF na fase de orçamento
 * (`saveProposta`): em `propostas`, `frete_escolhido`, `valor_frete`,
 * `modalidade_frete`, `transporte_categoria`, `id_transportadora_cliente`,
 * `frete_valor_digitado`, `categoria_frete` e `cep`; em `cotacao_frete`, DELETE
 * das linhas do pedido e INSERT da escolhida (serviço, valor, prazo, peso
 * cotado, origem, CEP). As regras abaixo são as mesmas funções que o Salvar usa.
 * O texto do orçamento (box 9) não é regravado aqui: o próximo Salvar refaz.
 */
import { categoriaDoServico, categoriaPorNomeConhecido } from "@/features/orcamentos/lib/categoria-frete";
import { freteCifZeroRecusado } from "@/features/orcamentos/lib/frete-cif-zero";
import { nomeTransporteEfetivo } from "@/features/orcamentos/lib/modalidade-frete";
import { categoriaDerivadaDaEscolha } from "@/features/orcamentos/lib/transporte-categoria";
import { vinculoPeloCardEscolhido } from "@/features/orcamentos/lib/transportadoras-parceiras";

export const MENSAGEM_TROCA_BLOQUEADA =
  "Este pedido não permite mais trocar o endereço de entrega nem o frete pelo link. Fale com o seu vendedor.";

/** Status e quantidade de cobranças ATIVAS (não canceladas) do pedido. */
export function trocaDeEntregaPermitida(statusInterno: string | null | undefined, cobrancasAtivas: number): boolean {
  return String(statusInterno ?? "").trim().toUpperCase() === "NOVO" && cobrancasAtivas === 0;
}

export type EntradaAplicarFrete = {
  idInt: number;
  token: string;
  opcao: { transportadora: string; servico: string };
  /** Só confere: se veio e não bate com a cotação de agora, recusa. Nunca é gravado. */
  valorExibido: number | null;
};

/** Lê e confere o corpo da rota aplicar. Peso, valor e CEP do corpo não são lidos. */
export function lerEntradaAplicarFrete(corpo: unknown): { ok: true; valor: EntradaAplicarFrete } | { ok: false; erro: string } {
  if (!corpo || typeof corpo !== "object" || Array.isArray(corpo)) return { ok: false, erro: "Corpo inválido." };
  const c = corpo as Record<string, unknown>;
  const pedido = String(c.pedido ?? "").trim();
  if (!/^\d{1,9}$/.test(pedido) || Number(pedido) <= 0) return { ok: false, erro: "pedido inválido." };
  const token = typeof c.token === "string" ? c.token.trim() : "";
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(token)) return { ok: false, erro: "token inválido." };
  const o = c.opcao;
  if (!o || typeof o !== "object" || Array.isArray(o)) return { ok: false, erro: "opcao inválida: envie transportadora e servico." };
  const transportadora = typeof (o as Record<string, unknown>).transportadora === "string" ? String((o as Record<string, unknown>).transportadora).trim() : "";
  const servico = typeof (o as Record<string, unknown>).servico === "string" ? String((o as Record<string, unknown>).servico).trim() : "";
  if (!transportadora || !servico || transportadora.length > 120 || servico.length > 120) {
    return { ok: false, erro: "opcao inválida: envie transportadora e servico." };
  }
  let valorExibido: number | null = null;
  const v = (o as Record<string, unknown>).valor;
  if (v !== undefined && v !== null) {
    const n = Number(v);
    if (!Number.isFinite(n) || n < 0) return { ok: false, erro: "opcao.valor inválido." };
    valorExibido = n;
  }
  return { ok: true, valor: { idInt: Number(pedido), token, opcao: { transportadora, servico }, valorExibido } };
}

const normalizar = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim().toLowerCase();

/** A opção escolhida entre os cartões da cotação de agora: transportadora e serviço iguais. */
export function acharCartao<T extends { transportadora: string; servico: string }>(
  cartoes: readonly T[],
  opcao: { transportadora: string; servico: string }
): T | null {
  const t = normalizar(opcao.transportadora);
  const s = normalizar(opcao.servico);
  return cartoes.find((c) => normalizar(c.transportadora) === t && normalizar(c.servico) === s) ?? null;
}

/** Mesmo mapeamento do `freteNome` do Salvar, para um card escolhido. */
export function freteNomeDoCartao(cartao: { id: string; transportadora: string }): string {
  const t = cartao.transportadora.toUpperCase();
  if (cartao.id === "frete_sedex" || t.includes("SEDEX")) return "SEDEX";
  if (cartao.id === "frete_pac" || t.includes("PAC")) return "PAC";
  if (cartao.id === "frete_retirada" || t.includes("RETIRA")) return "RETIRADA";
  return cartao.transportadora;
}

export type PlanoGravacaoFrete = {
  proposta: {
    frete_escolhido: string;
    valor_frete: number;
    modalidade_frete: "CIF";
    transporte_categoria: string | null;
    id_transportadora_cliente: number | null;
    frete_valor_digitado: null;
    categoria_frete: string | null;
    cep: string;
  };
  cotacao: {
    servico: string;
    valor: number;
    prazo: string;
    peso: number;
    origem: "COTACAO";
    cep: string;
    escolhido: true;
    margem_percentual: number | null;
  };
};

/**
 * O que gravar para o cartão escolhido. `null` quando o Salvar recusaria
 * (frete CIF a zero sem o cliente poder editar o frete).
 */
export function planoDaGravacao(args: {
  cartao: { id: string; transportadora: string; servico: string; valor: number; prazo: string; margemPercentual?: number | null };
  pesoGramas: number;
  cep: string;
  idTransportadoraAtual: number | null;
  vinculoAbonado: number | null;
  clientePodeEditarFrete: boolean;
}): PlanoGravacaoFrete | null {
  const { cartao } = args;
  const valor = Number(Number(cartao.valor).toFixed(2));
  if (
    freteCifZeroRecusado({
      modalidade: "CIF",
      valorFrete: valor,
      isAvulso: false,
      ehComplemento: false,
      clientePodeEditarFrete: args.clientePodeEditarFrete
    })
  ) {
    return null;
  }
  const freteNome = nomeTransporteEfetivo(freteNomeDoCartao(cartao), "CIF", null);
  return {
    proposta: {
      frete_escolhido: freteNome,
      valor_frete: valor,
      modalidade_frete: "CIF",
      transporte_categoria: categoriaDerivadaDaEscolha("CIF", `${cartao.transportadora ?? ""} ${cartao.servico ?? ""}`, false),
      id_transportadora_cliente: vinculoPeloCardEscolhido({
        modalidade: "CIF",
        card: cartao,
        idDaTela: args.idTransportadoraAtual,
        vinculoAbonado: args.vinculoAbonado
      }),
      frete_valor_digitado: null,
      categoria_frete: categoriaDoServico(freteNome, cartao.servico, "CIF") ?? categoriaPorNomeConhecido(freteNome, cartao.servico),
      cep: args.cep
    },
    cotacao: {
      servico: cartao.servico || freteNome,
      valor,
      prazo: cartao.prazo || "A combinar",
      peso: args.pesoGramas,
      origem: "COTACAO",
      cep: args.cep,
      escolhido: true,
      // Margem da época (Configurações → Fretes, 20/12/2026): a recotação usa esta.
      margem_percentual: typeof cartao.margemPercentual === "number" ? cartao.margemPercentual : null
    }
  };
}
