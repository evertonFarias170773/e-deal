/**
 * Contas a Pagar, P7 (10/12/2026): regras puras da baixa (pagamento registrado). Quem decide é o
 * banco (cp_baixa_registrar, cp_baixa_estornar, cp_pendencia_aceitar e cp_pendencia_complementar,
 * migration 20261210k); aqui a tela só avisa antes de enviar.
 */
import { centavosParaTexto, paraCentavos } from "./titulos";

export type ParcelaParaBaixa = {
  parcela_id: number;
  titulo_id: number;
  parcela_numero: number;
  parcelas_total: number;
  vencimento: string;
  valor_a_pagar: number;
  fornecedor_nome: string;
  empresa_id: number;
};

export type ItemBaixaForm = { parcela_id: number; incluir: boolean; valor_pago: string; juros: string; desconto: string };

export type DadosBaixaForm = {
  data_pagamento: string;
  conta_bancaria_id: string;
  forma_pagamento: string;
  observacoes: string;
};

export const itemInicial = (p: ParcelaParaBaixa): ItemBaixaForm => ({
  parcela_id: p.parcela_id,
  incluir: true,
  valor_pago: centavosParaTexto(Math.round(p.valor_a_pagar * 100)),
  juros: "",
  desconto: ""
});

/** Diferença em centavos (pago - devido); null se o valor pago não for um número. */
export function diferencaCentavos(valorAPagar: number, valorPagoTexto: string): number | null {
  const pago = paraCentavos(valorPagoTexto);
  if (pago === null) return null;
  return pago - Math.round(valorAPagar * 100);
}

export function textoDiferenca(dif: number): string {
  if (dif === 0) return "";
  return dif > 0
    ? `R$ ${centavosParaTexto(dif)} a mais: a parcela fica pendente de conferência até o ADM aceitar a diferença.`
    : `R$ ${centavosParaTexto(-dif)} a menos: a parcela fica pendente de conferência até o ADM aceitar a diferença ou registrar o complemento.`;
}

/** Primeiro erro antes de enviar, ou null. O banco repete todas essas regras (e as do título e do fornecedor). */
export function validarBaixa(
  parcelas: ParcelaParaBaixa[],
  itens: ItemBaixaForm[],
  dados: DadosBaixaForm,
  comprovante: File | null,
  hoje: string
): string | null {
  const incluidos = itens.filter((i) => i.incluir);
  if (incluidos.length === 0) return "Escolha ao menos uma parcela para baixar.";
  const empresas = new Set(incluidos.map((i) => parcelas.find((p) => p.parcela_id === i.parcela_id)?.empresa_id));
  if (empresas.size > 1) return "Um pagamento só junta parcelas da mesma empresa (a conta bancária é de uma empresa).";
  if (!comprovante) return "Anexe o comprovante do pagamento: sem comprovante não há baixa.";
  if (!dados.data_pagamento) return "Informe a data do pagamento.";
  if (dados.data_pagamento > hoje) return "A data do pagamento não pode ser futura.";
  if (!dados.conta_bancaria_id) return "Escolha a conta bancária de onde saiu o pagamento.";
  if (!dados.forma_pagamento) return "Escolha a forma de pagamento.";
  for (const i of incluidos) {
    const p = parcelas.find((x) => x.parcela_id === i.parcela_id);
    const nome = p ? `Título ${p.titulo_id}, parcela ${p.parcela_numero}` : `Parcela ${i.parcela_id}`;
    const pago = paraCentavos(i.valor_pago);
    if (pago === null || pago <= 0) return `${nome}: informe o valor pago.`;
    if (i.juros.trim() && paraCentavos(i.juros) === null) return `${nome}: juros inválido.`;
    if (i.desconto.trim() && paraCentavos(i.desconto) === null) return `${nome}: desconto inválido.`;
  }
  return null;
}

const paraNumeroTexto = (texto: string) => {
  const c = paraCentavos(texto);
  return c === null ? "" : (c / 100).toFixed(2);
};

export function itensParaBanco(itens: ItemBaixaForm[]) {
  return itens
    .filter((i) => i.incluir)
    .map((i) => ({ parcela_id: i.parcela_id, valor_pago: paraNumeroTexto(i.valor_pago), juros: paraNumeroTexto(i.juros), desconto: paraNumeroTexto(i.desconto) }));
}

export function somaPagoCentavos(itens: ItemBaixaForm[]): number {
  return itens.filter((i) => i.incluir).reduce((s, i) => s + (paraCentavos(i.valor_pago) ?? 0), 0);
}

const ROTULOS_PENDENCIA: Record<string, string> = {
  ABERTA: "Aberta",
  ACEITA: "Diferença aceita",
  COMPLEMENTADA: "Complemento registrado",
  ESTORNADA: "Baixa estornada"
};
export const rotuloSituacaoPendencia = (s: string) => ROTULOS_PENDENCIA[s] ?? s;
export const rotuloSituacaoBaixa = (s: string) => (s === "ESTORNADA" ? "Estornada" : "Ativa");

/** Parcela que pode entrar numa baixa nova: título aprovado e parcela aberta. */
export const parcelaBaixavel = (tituloSituacao: string, parcelaSituacao: string) =>
  tituloSituacao === "APROVADO" && parcelaSituacao === "ABERTA";
