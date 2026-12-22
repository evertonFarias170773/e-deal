/**
 * Validação estrutural de telefone brasileiro.
 *
 * ESPELHO da regra que roda no n8n (workflow `CARTAO C6 - IDEAL - E3`,
 * id `rxCDH6IwnG06guBD`, nós `Normaliza Ideal C6` e `Normaliza Ideal C`; e
 * `CARTAO C6 - BIRO`, `aivdVtRTVUqdY8s2`, nó `Normaliza Biro C6`).
 * Mudou aqui, muda lá — e vice-versa. `telefoneParaApi` tem cópia na Edge
 * (`supabase/functions/pagamento-publico/telefone-conversa.ts`).
 *
 * Por que existe em dois lugares: o n8n é a última linha de defesa e revalida
 * tudo, porque o checkout também é aberto fora do ERP (link público reaberto
 * dias depois, cadastro alterado no meio do caminho). Este módulo existe só
 * para avisar o vendedor ANTES de criar a cobrança, quando ainda dá para
 * corrigir sem o cliente esbarrar no erro na tela do banco.
 *
 * Contexto: o C6 valida `payer.phone_number` com `^[0-9]{1,11}$` e passou a
 * recusar string vazia em 03/08/2026. Pior: os campos do pagador ficam
 * BLOQUEADOS no checkout do banco, então número errado trava o cliente sem
 * possibilidade de correção por ele.
 */

/** Faixa de DDD atribuível no Brasil. */
const DDD_MIN = 11;
const DDD_MAX = 99;

export function soDigitos(valor: unknown): string {
  return String(valor ?? "").replace(/\D/g, "");
}

export type OpcoesTelefone = {
  /**
   * Recusa telefone fixo. Usar nos fluxos de CARTÃO: o campo do checkout do
   * provedor é "Celular" e rejeita fixo na tela — mesmo o fixo passando no
   * regex da API (`^[0-9]{1,11}$`), o cliente fica travado sem poder corrigir.
   * Comprovado em 06/08/2026: `51 37192870` (fixo válido) gerou checkout e a
   * tela do C6 marcou "Celular inválido".
   */
  somenteCelular?: boolean;
};

/**
 * Celular: 11 dígitos, DDD 11-99 e nono dígito obrigatório na 3ª posição.
 * Fixo: 10 dígitos, DDD 11-99 e prefixo entre 2 e 5 — aceito só quando
 * `somenteCelular` não é exigido.
 */
export function telefoneBRValido(digitos: string, opcoes?: OpcoesTelefone): boolean {
  if (digitos.length !== 10 && digitos.length !== 11) return false;

  const ddd = Number(digitos.slice(0, 2));
  if (!(ddd >= DDD_MIN && ddd <= DDD_MAX)) return false;

  if (digitos.length === 11) return digitos[2] === "9";
  if (opcoes?.somenteCelular) return false;
  return digitos[2] >= "2" && digitos[2] <= "5";
}

/**
 * Devolve o número pronto para o provedor, ou string vazia quando não há
 * número confiável. Nunca completa dígito que falta — um celular sem o nono
 * dígito é recusado, não "consertado": só o cliente sabe o número certo.
 */
export function normalizarTelefoneBR(valor: unknown, opcoes?: OpcoesTelefone): string {
  const digitos = soDigitos(valor);
  if (!digitos) return "";

  // 1) Como está cadastrado tem precedência: já sendo válido, nada é removido.
  if (telefoneBRValido(digitos, opcoes)) return digitos;

  // 2) DDI 55 só sai quando o que sobra é estruturalmente válido.
  if (digitos.startsWith("55")) {
    const semDDI = digitos.slice(2);
    if (telefoneBRValido(semDDI, opcoes)) return semDDI;
  }

  return "";
}

/** DDDs que existem no Brasil (Anatel). Fora desta lista, 11 dígitos não são número nacional. */
const DDDS_DO_BRASIL = new Set([
  11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 24, 27, 28, 31, 32, 33, 34, 35, 37, 38,
  41, 42, 43, 44, 45, 46, 47, 48, 49, 51, 53, 54, 55, 61, 62, 63, 64, 65, 66, 67, 68, 69,
  71, 73, 74, 75, 77, 79, 81, 82, 83, 84, 85, 86, 87, 88, 89, 91, 92, 93, 94, 95, 96, 97, 98, 99
]);

/**
 * Número de fora do Brasil, com o DDI, como o ChatGuru guarda (16/11/2026; ex.:
 * Uruguai 598 95038797). Devolve os dígitos sem mudança, ou null.
 *   - não começa com 55;
 *   - 12 ou 13 dígitos (nenhum número nacional tem esse tamanho sem o 55);
 *   - 11 dígitos: fora só o que pode ser celular nacional gravado sem o 55, isto
 *     é, DDD do Brasil seguido do 9 (ex.: 51 98460-8848). DDD do Brasil SEM o 9
 *     na terceira posição não é número nacional de 11 dígitos: é DDI de fora
 *     (22/12/2026, pedido 26914: Suíça 41 79 593 26 43, lido como Curitiba).
 * Ids de 14 ou 15 dígitos do WhatsApp não são telefone e ficam de fora.
 */
export function numeroEstrangeiro(valor: unknown): string | null {
  const n = typeof valor === "string" || typeof valor === "number" ? soDigitos(valor) : "";
  if (!/^[1-9]\d{10,12}$/.test(n) || n.startsWith("55")) return null;
  if (n.length === 11 && n[2] === "9" && DDDS_DO_BRASIL.has(Number(n.slice(0, 2)))) return null;
  return n;
}

/**
 * DDD + número (10 ou 11 dígitos, sem o 55) com DDD que existe no Brasil, ou
 * null. Não confere o 9 nem o prefixo: é só "isto é um telefone do Brasil".
 */
export function nacionalComDddDoBrasil(valor: unknown): string | null {
  let digitos = soDigitos(valor);
  if ((digitos.length === 12 || digitos.length === 13) && digitos.startsWith("55")) digitos = digitos.slice(2);
  if (digitos.length !== 10 && digitos.length !== 11) return null;
  return DDDS_DO_BRASIL.has(Number(digitos.slice(0, 2))) ? digitos : null;
}

/**
 * O número para as APIs (PIX, boleto à vista e o que mais exigir celular com o
 * 9), a partir do telefone da conversa do ChatGuru (14/11/2026, decisão da
 * diretoria). FUNÇÃO ÚNICA: quem manda telefone do Guru para fora passa por aqui.
 *
 * O Guru guarda 55 + DDD + número, e 82% dos números estão sem o 9 (o WhatsApp
 * antigo). A regra:
 *   - DDI 55 sai quando sobra um número nacional (10 ou 11 dígitos);
 *   - celular de 8 dígitos (começa de 6 a 9) ganha o 9 depois do DDD;
 *   - fixo (8 dígitos começando de 2 a 5) fica como está;
 *   - celular que já tem o 9 (11 dígitos) fica como está;
 *   - número de fora do Brasil (numeroEstrangeiro) e DDD que não existe no
 *     Brasil devolvem "" (16/11/2026, decisão do Everton: nunca mandamos número
 *     estrangeiro para banco; o "5989503879" uruguaio do cadastro virava
 *     59989503879). A cópia no banco (fn_telefone_para_api, NF-e) ficou com a
 *     faixa 11 a 99 de antes, por decisão: a NF-e não muda;
 *   - o resto (tamanho errado, vazio) devolve "".
 * Devolve DDD + número, só dígitos, como o cadastro guarda.
 */
export function telefoneParaApi(valor: unknown): string {
  if (numeroEstrangeiro(valor)) return "";
  const digitos = nacionalComDddDoBrasil(valor);
  if (!digitos) return "";
  const numero = digitos.slice(2);
  if (numero.length === 9) return numero[0] === "9" ? digitos : "";
  // 8 dígitos: celular antigo (6 a 9) ganha o 9; fixo (2 a 5) fica.
  if (numero[0] >= "6" && numero[0] <= "9") return `${digitos.slice(0, 2)}9${numero}`;
  if (numero[0] >= "2" && numero[0] <= "5") return digitos;
  return "";
}

/**
 * Texto que o CLIENTE lê quando o cartão não tem celular para mandar ao banco
 * (23/11/2026): na página de pagamento (Edge pagamento-publico, mesma frase em
 * `mensagem-checkout.ts`) e na área do cliente, antes de abrir as parcelas.
 */
export const MENSAGEM_CARTAO_SEM_CELULAR =
  "Não encontramos um celular válido para o pagamento com cartão. Fale com o seu vendedor.";

export type FontesTelefonePagador = {
  /**
   * Telefone da conversa PRINCIPAL do pedido no ChatGuru (`propostas_contatos_chatguru`),
   * cru, como o Guru guarda. Passa por `telefoneParaApi` e vem ANTES de tudo
   * (23/11/2026, regra de 17/11: o telefone mandado aos bancos sai da conversa
   * principal; sem ela, o de sempre). No n8n é o campo `telefone_conversa` que a
   * página de pagamento manda ao webhook do cartão.
   */
  telefoneConversa?: string | null;
  /** Contato gravado na própria cobrança (`pagamentos_v2.whats_contato`). */
  whatsContato?: string | null;
  whatsapp1?: string | null;
  whatsapp2?: string | null;
  telefoneFixo?: string | null;
};

export type TelefonePagadorResolvido = {
  /** Número normalizado, ou "" quando nenhuma fonte serve. */
  telefone: string;
  /** Rótulo da fonte aproveitada, para exibição. */
  origem: string | null;
  valido: boolean;
};

/**
 * Mesma cadeia e mesma ordem do n8n: conversa principal do pedido → contato da
 * cobrança → WhatsApp 1 → WhatsApp 2 → telefone fixo, ficando com a PRIMEIRA
 * fonte que resulta válida (e não com a primeira preenchida). A conversa passa
 * antes por `telefoneParaApi` (DDI fora, o 9 só no celular do Brasil, número
 * estrangeiro ou DDD inexistente = vazio), como a Edge faz antes de mandar.
 */
export function resolverTelefonePagador(
  fontes: FontesTelefonePagador,
  opcoes?: OpcoesTelefone
): TelefonePagadorResolvido {
  const candidatos: Array<{ origem: string; valor: string | null | undefined }> = [
    { origem: "Conversa principal do pedido", valor: telefoneParaApi(fontes.telefoneConversa) },
    { origem: "Contato da cobrança", valor: fontes.whatsContato },
    { origem: "WhatsApp 1", valor: fontes.whatsapp1 },
    { origem: "WhatsApp 2", valor: fontes.whatsapp2 },
    { origem: "Telefone fixo", valor: fontes.telefoneFixo }
  ];

  for (const candidato of candidatos) {
    const telefone = normalizarTelefoneBR(candidato.valor, opcoes);
    if (telefone) return { telefone, origem: candidato.origem, valido: true };
  }

  return { telefone: "", origem: null, valido: false };
}

/**
 * Explica em uma frase por que o número não serve. É o texto que o vendedor lê
 * no modal — precisa dizer o que está errado, não só que está errado.
 * Devolve null quando o número é válido.
 */
export function diagnosticarTelefone(valor: unknown, opcoes?: OpcoesTelefone): string | null {
  const digitos = soDigitos(valor);

  if (!digitos) {
    const texto = String(valor ?? "").trim();
    // Cadastro antigo às vezes traz nome ou texto no campo de telefone.
    return texto ? "não tem números" : "não preenchido";
  }
  if (telefoneBRValido(digitos, opcoes)) return null;

  if (digitos.startsWith("55") && telefoneBRValido(digitos.slice(2), opcoes)) return null;

  if (digitos.length < 10) {
    return `tem ${digitos.length} dígito${digitos.length === 1 ? "" : "s"} — falta o DDD ou faltam dígitos do número`;
  }

  if (digitos.length === 10) {
    const ddd = Number(digitos.slice(0, 2));
    if (!(ddd >= DDD_MIN && ddd <= DDD_MAX)) return `DDD ${digitos.slice(0, 2)} não existe`;
    if (digitos[2] >= "6") return "é um celular antigo, sem o nono dígito";
    if (opcoes?.somenteCelular) return "é um telefone fixo, e o checkout do cartão só aceita celular";
    return "não é um fixo nem um celular válido";
  }

  if (digitos.length === 11) {
    const ddd = Number(digitos.slice(0, 2));
    if (!(ddd >= DDD_MIN && ddd <= DDD_MAX)) return `DDD ${digitos.slice(0, 2)} não existe`;
    return "tem 11 dígitos mas não tem o 9 logo após o DDD";
  }

  if (digitos.startsWith("55")) {
    return "tem o DDI 55, mas o número nacional está incompleto ou fora do padrão";
  }

  return `tem ${digitos.length} dígitos — mais do que um telefone brasileiro`;
}

/** Formatação só para exibição: (51) 9 9550 6078 / (51) 3093 2840. */
export function formatarTelefoneBR(valor: unknown): string {
  const digitos = soDigitos(valor);
  if (digitos.length === 11) {
    return `(${digitos.slice(0, 2)}) ${digitos[2]} ${digitos.slice(3, 7)} ${digitos.slice(7)}`;
  }
  if (digitos.length === 10) {
    return `(${digitos.slice(0, 2)}) ${digitos.slice(2, 6)} ${digitos.slice(6)}`;
  }
  return String(valor ?? "");
}
