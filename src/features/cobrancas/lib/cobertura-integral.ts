/**
 * Cobertura integral conferida para o pedido avançar (08/12/2026, caso 26226).
 *
 * O 26226 (R$ 1.040,00) foi para a produção com uma única E-Retrabalho de
 * R$ 1,00 conferida: a liberação exigia "todas as cobranças ativas conferidas",
 * sem somar valores. Agora o pedido só avança (status e liberação para a
 * produção) quando as cobranças ativas conferidas cobrem o total, AO CENTAVO,
 * com 1 cobrança ou várias.
 *
 * A CONTA MORA NO BANCO, num ponto só: `public.cobertura_integral_conferida`
 * (migration 20261208a). Os gatilhos `check_and_promote_proposta` e
 * `atualizar_status_financeiro_proposta` e a liberação para a produção
 * (`liberarPropostaParaProducao`, por onde passam o botão, a janela de aviso e
 * a liberação automática de prateleira) leem a mesma função. Contam PAID, ou
 * A_VENCER conferida; fora CANCELADO/CANCELADA/EXTORNADO/RECUSADO e a cobrança
 * de frete de reenvio e de troca de frete.
 *
 * Conferir uma cobrança parcial continua permitido: a rota de confirmar e a
 * conferência automática não mudam. O que não anda é o pedido.
 *
 * Este arquivo é só a leitura do resultado e a mensagem; sem banco, para o teste
 * (`scripts/testes/cobertura-integral.test.mts`).
 */

export const CODIGO_COBERTURA_INCOMPLETA = "COBERTURA_INCOMPLETA" as const;

/** A linha que `cobertura_integral_conferida` devolve (bigint chega como número ou texto). */
export type LinhaCobertura = {
  total_centavos: number | string | null;
  conferido_centavos: number | string | null;
  falta_centavos: number | string | null;
  cobre: boolean | null;
};

export type Cobertura = {
  totalCentavos: number;
  conferidoCentavos: number;
  faltaCentavos: number;
  cobre: boolean;
};

function inteiro(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n) : 0;
}

/**
 * Lê a resposta da RPC. Sem linha, ou linha estranha, NÃO cobre: na dúvida o
 * pedido não anda (quem chama trata a falha de leitura à parte).
 */
export function lerCobertura(dados: unknown): Cobertura | null {
  const linha = (Array.isArray(dados) ? dados[0] : dados) as LinhaCobertura | null | undefined;
  if (!linha || typeof linha !== "object") return null;
  const totalCentavos = inteiro(linha.total_centavos);
  const conferidoCentavos = inteiro(linha.conferido_centavos);
  const faltaCentavos = Math.max(0, totalCentavos - conferidoCentavos);
  // A decisão é a do banco; a conta local só confere que ela não contradiz os números.
  const cobre = linha.cobre === true && totalCentavos > 0 && conferidoCentavos >= totalCentavos;
  return { totalCentavos, conferidoCentavos, faltaCentavos, cobre };
}

function reais(centavos: number): string {
  return (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

/** "Falta conferir R$ 1.039,00 de R$ 1.040,00 (conferido R$ 1,00)." */
export function mensagemCoberturaIncompleta(c: Cobertura): string {
  if (c.totalCentavos <= 0) {
    return "O pedido está sem valor total gravado: não pode avançar sem cobertura conferida. Confira o total da proposta.";
  }
  return (
    `Falta conferir ${reais(c.faltaCentavos)} de ${reais(c.totalCentavos)} (conferido ${reais(c.conferidoCentavos)}). ` +
    "O pedido só vai para a produção quando as cobranças conferidas cobrem o total."
  );
}
