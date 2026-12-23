/**
 * O frete cotado ainda vale para o peso atual da proposta?
 *
 * POR QUE ISSO EXISTE
 *   O frete é cotado na aba Fretes, para um peso. Depois disso a quantidade
 *   dos itens pode mudar — e vai mudar mais, quando a montagem do pedido
 *   passar a ser feita pela aba Pedido. O valor do frete NÃO acompanha: ele
 *   fica congelado no que foi cotado. Cobrar do cliente um frete calculado
 *   para outro peso é prejuízo silencioso, para um lado ou para o outro.
 *   Decisão do dono: não recalcular sozinho, e sim impedir a GERAÇÃO DA
 *   COBRANÇA até o frete ser refeito na aba Fretes.
 *
 * O QUE NÃO BLOQUEIA, E POR QUÊ
 *   As duas exceções vêm dos dados, não de teoria. Em 13/08/2026 havia 1.871
 *   cotações escolhidas na base: 1.217 com valor zero e 1.196 sem peso
 *   registrado. Bloquear qualquer uma das duas transformaria o alerta em
 *   ruído diário sobre frete que não custa nada, ou travaria todo o histórico
 *   anterior à correção que passou a gravar o peso cotado.
 *
 * Sem I/O de propósito: a rota lê o banco e a tela decide o que mostrar, as
 * duas a partir daqui.
 */

import { cepsDivergem, formatarCep } from "@/features/orcamentos/lib/cep-da-cotacao";

/**
 * Diferença abaixo disto é arredondamento, não mudança de pedido.
 *
 * As duas pontas não têm a mesma precisão: a cotação grava o peso em gramas
 * INTEIRAS (1.717 das 1.874 cotações escolhidas), enquanto o peso do item é
 * fracionário (peso_uni × qtd). Comparar com tolerância zero bloqueava 15 das
 * 26 propostas divergentes por MENOS DE UM GRAMA — e em 12 delas o modal
 * mostrava o mesmo número dos dois lados ("269 g na cotação, 269 g agora"),
 * sem nada para o usuário corrigir. Como a âncora é no máximo o arredondamento
 * para cima do total, 1 grama cobre exatamente esse ruído: uma mudança real de
 * pedido move centenas de gramas.
 */
const TOLERANCIA_GRAMAS = 1;

export type MotivoFreteCobranca =
  | "EM_DIA"
  | "SEM_COTACAO"
  | "FRETE_SEM_CUSTO"
  | "SEM_ANCORA"
  | "SEM_ITENS"
  | "PESO_DIVERGENTE"
  /**
   * O frete escolhido ficou "Preservado" numa recotação por mudança de peso:
   * o serviço escolhido não voltou e o card seguiu com o peso e o valor antigos
   * (`cotacao_frete.desatualizado`, 19/12/2026, caso 26717). Bloqueia até o
   * vendedor escolher um frete novo.
   */
  | "FRETE_DESATUALIZADO"
  /**
   * O frete foi cotado para um CEP e a entrega é em outro (23/12/2026, pedidos
   * 26918 e 26919). Bloqueia até recotar para o CEP da entrega.
   */
  | "CEP_DIVERGENTE"
  /** RETIRA ou FOB: não há frete cobrado, então o peso não muda o que o cliente paga. Não bloqueia. */
  | "SEM_COBRANCA_DE_FRETE"
  /** Pedido complementar CIF sem frete complementar aplicado. Bloqueia. */
  | "FRETE_COMPLEMENTAR_PENDENTE"
  /**
   * Pedido complementar em RETIRA ou FOB: herda a modalidade do original e sai
   * junto, sem cotação e sem frete complementar (PEDIDO-COMPLEMENTAR.md §5.1,
   * §7.6 e §11). Não há frete a cobrar. Não bloqueia.
   */
  | "FRETE_COMPLEMENTAR_HERDADO"
  /** Pedido complementar desvinculado: o frete aplicado não vale mais. Bloqueia. */
  | "FRETE_COMPLEMENTAR_INVALIDADO";

export type SituacaoFreteCobranca = {
  /**
   * Impede gerar cobrança? Impedem `PESO_DIVERGENTE`, `CEP_DIVERGENTE`, `FRETE_DESATUALIZADO` e, no pedido complementar (CIF),
   * `FRETE_COMPLEMENTAR_PENDENTE` e `FRETE_COMPLEMENTAR_INVALIDADO`.
   */
  bloqueia: boolean;
  motivo: MotivoFreteCobranca;
  /** Peso com que o frete foi cotado, em gramas. Null quando não há âncora. */
  pesoCotadoGramas: number | null;
  /** Peso atual da proposta, em gramas. */
  pesoAtualGramas: number;
  /** Positivo = pedido ficou mais pesado que o cotado. */
  diferencaGramas: number;
  valorFrete: number;
  servico: string | null;
  /** Só em `CEP_DIVERGENTE`: os dois CEPs, já formatados. */
  cepCotado?: string;
  cepEntrega?: string;
};

function numero(valor: unknown): number {
  const n = Number(valor);
  return Number.isFinite(n) ? n : 0;
}

export function formatarPesoGramas(gramas: number): string {
  if (Math.abs(gramas) < 1000) return `${Math.round(gramas)} g`;
  const kg = gramas / 1000;
  return `${kg.toFixed(kg >= 100 ? 0 : 1).replace(".", ",")} kg`;
}

export function avaliarFreteParaCobranca(entrada: {
  /** `cotacao_frete.peso` da linha escolhida. */
  pesoCotadoGramas: number | null | undefined;
  /** Soma de `produtos_proposta.peso_total` dos itens não cancelados. */
  pesoAtualGramas: number | null | undefined;
  /** `cotacao_frete.valor` da linha escolhida. */
  valorFrete: number | null | undefined;
  servico?: string | null;
  /** Existe linha escolhida em `cotacao_frete`? */
  temCotacao: boolean;
  /**
   * `cotacao_frete.desatualizado` da linha escolhida: o card ficou "Preservado"
   * com o peso antigo numa recotação (19/12/2026). Opcional: quem não informa
   * segue a regra de antes.
   */
  marcadoDesatualizado?: boolean;
  /**
   * `propostas.modalidade_frete`. RETIRA e FOB não têm frete cobrado e não
   * entram na trava (19/12/2026). Opcional, como o de cima.
   */
  modalidade?: string | null;
  /**
   * `cotacao_frete.cep` e o CEP do endereço de entrega do pedido (23/12/2026).
   * Opcionais: sem um dos dois (chamador que não informa, cotação antiga, pedido
   * sem endereço) não há o que comparar e nada muda.
   */
  cepCotado?: string | null;
  cepEntrega?: string | null;
  /** A proposta tem ao menos um item ativo? Sem item não há peso a comparar. */
  temItens: boolean;
  /**
   * PEDIDO COMPLEMENTAR (docs/business/PEDIDO-COMPLEMENTAR.md). Opcional de
   * propósito: quem não informa — toda proposta comum e os outros chamadores —
   * segue exatamente a regra de sempre.
   *   - `vinculado`: `propostas.id_int_pedido_principal` preenchido;
   *   - `temFreteAplicado`: existe linha vigente em `complementos_frete`;
   *   - `desvinculado`: a linha vigente tem `desvinculado_em` preenchido;
   *   - `modalidade`: `propostas.modalidade_frete` do complemento, herdada
   *     do original na criação e travada — a mesma que a tela mostra em
   *     "Herdado do pedido #X: <modalidade>".
   */
  complemento?: {
    vinculado: boolean;
    temFreteAplicado: boolean;
    desvinculado: boolean;
    modalidade?: string | null;
  };
}): SituacaoFreteCobranca {
  const pesoAtual = numero(entrada.pesoAtualGramas);
  const valorFrete = numero(entrada.valorFrete);
  const pesoCotadoBruto = numero(entrada.pesoCotadoGramas);
  const pesoCotado = pesoCotadoBruto > 0 ? pesoCotadoBruto : null;

  const base = {
    pesoCotadoGramas: pesoCotado,
    pesoAtualGramas: pesoAtual,
    diferencaGramas: pesoCotado === null ? 0 : Math.round((pesoAtual - pesoCotado) * 100) / 100,
    valorFrete,
    servico: entrada.servico ?? null
  };

  // PEDIDO COMPLEMENTAR, antes de qualquer outra regra. O frete dele não é
  // escolhido em card: é a diferença do peso somado, aplicada por rota própria.
  // Sem ela, a cotação do complemento está vazia e as regras abaixo diriam
  // SEM_COTACAO — liberando uma cobrança sem frete nenhum.
  if (entrada.complemento?.desvinculado) {
    return { ...base, bloqueia: true, motivo: "FRETE_COMPLEMENTAR_INVALIDADO" };
  }
  if (entrada.complemento?.vinculado && !entrada.complemento.temFreteAplicado) {
    // RETIRA e FOB não têm frete a cobrar: o complemento nunca terá linha em
    // complementos_frete, e bloquear aqui travava a cobrança para sempre
    // (caso 25107, complemento do 24984 em RETIRA). CIF segue bloqueando.
    const modalidade = String(entrada.complemento.modalidade ?? "").trim().toUpperCase();
    if (modalidade === "RETIRA" || modalidade === "FOB") {
      return { ...base, bloqueia: false, motivo: "FRETE_COMPLEMENTAR_HERDADO" };
    }
    return { ...base, bloqueia: true, motivo: "FRETE_COMPLEMENTAR_PENDENTE" };
  }

  // Proposta sem frete escolhido: não há o que comparar, e o próprio fluxo de
  // salvamento já exige frete antes de fechar o orçamento.
  if (!entrada.temCotacao) {
    return { ...base, bloqueia: false, motivo: "SEM_COTACAO" };
  }

  // RETIRA e FOB: o cliente busca ou contrata o transporte. Não há frete
  // cobrado a defender (a regra do valor zero abaixo já cobria quase todos;
  // aqui fica explícito, também para a liberação para produção).
  const modalidade = String(entrada.modalidade ?? "").trim().toUpperCase();
  if (modalidade === "RETIRA" || modalidade === "FOB") {
    return { ...base, bloqueia: false, motivo: "SEM_COBRANCA_DE_FRETE" };
  }

  // Frete sem custo (retirada no balcão, incluso, por conta da empresa): o
  // peso não muda o que o cliente paga.
  if (valorFrete === 0) {
    return { ...base, bloqueia: false, motivo: "FRETE_SEM_CUSTO" };
  }

  // Card "Preservado" com o peso antigo: vale mesmo que o peso tenha voltado,
  // porque ninguém escolheu um frete novo depois da recotação (caso 26717).
  if (entrada.marcadoDesatualizado === true) {
    return { ...base, bloqueia: true, motivo: "FRETE_DESATUALIZADO" };
  }

  // Cotado para um CEP, entrega em outro: o valor é de outro destino, para mais
  // ou para menos. Vem antes do peso, e não depende de haver peso cotado. Sem
  // item ativo não bloqueia, pela mesma razão do SEM_ITENS abaixo.
  if (entrada.temItens && cepsDivergem(entrada.cepCotado, entrada.cepEntrega)) {
    return {
      ...base,
      bloqueia: true,
      motivo: "CEP_DIVERGENTE",
      cepCotado: formatarCep(entrada.cepCotado),
      cepEntrega: formatarCep(entrada.cepEntrega)
    };
  }

  // Cotação anterior à gravação do peso cotado: não dá para saber se mudou.
  // Não inventar divergência — bloquear aqui travaria o histórico inteiro.
  if (pesoCotado === null) {
    return { ...base, bloqueia: false, motivo: "SEM_ANCORA" };
  }

  // Proposta sem item ativo pesa zero, e zero contra qualquer âncora pareceria
  // divergência máxima. Não é: é proposta que ainda não tem produto, estado
  // que o salvamento trata explicitamente para não derrubar o saldo da
  // cobrança que o usuário está tentando gerar. Além disso não teria saída —
  // a aba Fretes desabilita a recotação justamente quando não há peso.
  if (!entrada.temItens) {
    return { ...base, bloqueia: false, motivo: "SEM_ITENS" };
  }

  if (Math.abs(base.diferencaGramas) >= TOLERANCIA_GRAMAS) {
    return { ...base, bloqueia: true, motivo: "PESO_DIVERGENTE" };
  }

  return { ...base, bloqueia: false, motivo: "EM_DIA" };
}

/** Texto do modal de bloqueio. Fala de peso e de dinheiro, não de tabela. */
export function mensagemFreteDesatualizado(situacao: SituacaoFreteCobranca): string {
  if (situacao.motivo === "FRETE_COMPLEMENTAR_PENDENTE") {
    return (
      "Este é um pedido complementar e o frete complementar ainda está pendente. " +
      "Cote e aplique o frete complementar na aba Fretes antes de gerar a cobrança."
    );
  }
  if (situacao.motivo === "FRETE_COMPLEMENTAR_INVALIDADO") {
    return (
      "Este pedido foi desvinculado do pedido principal, e o frete complementar aplicado não vale mais. " +
      "Ele passou a precisar de frete próprio: refaça o frete na aba Fretes antes de gerar a cobrança."
    );
  }
  if (situacao.motivo === "FRETE_DESATUALIZADO") {
    const servico = situacao.servico ? ` (${situacao.servico})` : "";
    const pesos =
      situacao.pesoCotadoGramas !== null && Math.abs(situacao.diferencaGramas) >= TOLERANCIA_GRAMAS
        ? ` Foi cotado para ${formatarPesoGramas(situacao.pesoCotadoGramas)} e o pedido tem ${formatarPesoGramas(situacao.pesoAtualGramas)} agora.`
        : "";
    return (
      `O frete escolhido${servico} está desatualizado: a recotação não trouxe o serviço de volta e ele ficou com o valor antigo.${pesos} ` +
      "Escolha um frete novo na aba Fretes e salve antes de gerar a cobrança."
    );
  }
  if (situacao.motivo === "CEP_DIVERGENTE") {
    const servico = situacao.servico ? ` (${situacao.servico})` : "";
    return (
      `O frete de R$ ${situacao.valorFrete.toFixed(2).replace(".", ",")}${servico} foi cotado para o CEP ${situacao.cepCotado} ` +
      `e a entrega é no CEP ${situacao.cepEntrega}. Atualize o frete na aba Fretes e salve antes de gerar a cobrança.`
    );
  }
  if (situacao.motivo !== "PESO_DIVERGENTE" || situacao.pesoCotadoGramas === null) {
    return "";
  }
  const direcao = situacao.diferencaGramas > 0 ? "mais pesado" : "mais leve";
  const servico = situacao.servico ? ` (${situacao.servico})` : "";
  return (
    `O pedido está ${direcao} do que foi cotado: ` +
    `${formatarPesoGramas(situacao.pesoCotadoGramas)} na cotação, ` +
    `${formatarPesoGramas(situacao.pesoAtualGramas)} agora. ` +
    `O frete de R$ ${situacao.valorFrete.toFixed(2).replace(".", ",")}${servico} ` +
    "foi calculado para o peso antigo. Atualize o frete na aba Fretes antes de gerar a cobrança."
  );
}

/** Texto que o cliente vê na área do cliente quando o frete trava o pagamento (19/12/2026). */
export const MENSAGEM_FRETE_AREA_CLIENTE = "O frete deste pedido precisa ser atualizado. Fale com o seu atendente.";

/** Peso em kg, com até 3 casas: 366,7 g → "0,367 kg"; 19.705 g → "19,705 kg". */
export function formatarPesoKg(gramas: number): string {
  const kg = (Number(gramas) || 0) / 1000;
  return `${kg.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 3 })} kg`;
}

export type VereditoFreteLiberacao = { bloqueia: boolean; mensagem: string };

/**
 * A trava da LIBERAÇÃO PARA PRODUÇÃO (19/12/2026, decisão do Everton depois do
 * 26717: o pedido foi liberado com frete cotado para 366,7 g pesando 19,7 kg).
 *
 * Recusa, sem confirmação para passar por cima, quando:
 *   - o frete está marcado como desatualizado (card "Preservado");
 *   - o CEP cotado é diferente do CEP da entrega (23/12/2026, 26918); ou
 *   - o peso dos itens está ACIMA do cotado além da tolerância (a mesma da
 *     cobrança, 1 g). Peso menor não trava a liberação (o pedido
 *     foi de peso ACIMA, como no 26717). A cobrança continua conferindo os
 *     dois sentidos.
 * RETIRA, FOB e frete sem custo não entram (saem de `avaliarFreteParaCobranca`
 * como SEM_COBRANCA_DE_FRETE e FRETE_SEM_CUSTO). O pedido complementar também
 * não: o frete dele é o complementar, com regra própria na cobrança.
 */
export function avaliarFreteParaLiberacao(situacao: SituacaoFreteCobranca): VereditoFreteLiberacao {
  if (situacao.motivo === "CEP_DIVERGENTE") {
    return {
      bloqueia: true,
      mensagem: `O frete foi cotado para o CEP ${situacao.cepCotado} e a entrega é no CEP ${situacao.cepEntrega}. Atualize o frete antes de liberar.`
    };
  }
  const acima = situacao.motivo === "PESO_DIVERGENTE" && situacao.diferencaGramas > 0;
  if (situacao.motivo !== "FRETE_DESATUALIZADO" && !acima) return { bloqueia: false, mensagem: "" };
  // Marcado sem diferença de peso (pesos iguais): não repete o mesmo peso duas vezes.
  if (situacao.pesoCotadoGramas === null || Math.abs(situacao.diferencaGramas) < TOLERANCIA_GRAMAS) {
    return { bloqueia: true, mensagem: "O frete deste pedido está desatualizado. Atualize o frete antes de liberar." };
  }
  return {
    bloqueia: true,
    mensagem:
      `O frete foi cotado para ${formatarPesoKg(situacao.pesoCotadoGramas)} e o pedido tem ${formatarPesoKg(situacao.pesoAtualGramas)}. ` +
      "Atualize o frete antes de liberar."
  };
}
