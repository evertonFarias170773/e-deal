/**
 * Nota de REMESSA ANTES DA VENDA (14/12/2026, decisão do Everton).
 *
 * O CASO
 *   O pedido 26634: a 30E compra, em São Paulo; a mercadoria vai para a Janaína,
 *   no Rio de Janeiro, e a cobrança ainda está a vencer. A mercadoria precisa
 *   viajar com nota agora, e a venda para o comprador sai depois. No sistema
 *   antigo a Edina emitia a remessa primeiro.
 *
 * O QUE JÁ EXISTIA E NÃO MUDA
 *   A remessa DEPOIS da venda (`criarRascunhoRemessa`), que nasce da nota de
 *   venda autorizada. Esta aqui nasce do PEDIDO, com os mesmos parâmetros
 *   fiscais (5949/6949, situação 400, PIS/COFINS 99, sem duplicata) e o
 *   mesmo destinatário: quem recebe, no endereço de entrega.
 *
 * QUANDO UMA REMESSA É "ANTECIPADA"
 *   Não há coluna para isso, de propósito: a resposta sai das datas. É a
 *   remessa criada quando o pedido ainda não tinha nenhuma venda autorizada de
 *   produção. A remessa de depois da venda só nasce de uma venda autorizada,
 *   então nunca cai aqui.
 *
 * Regras puras, sem banco: quem lê as notas é o serviço.
 */
import { escolherNotaAutorizadaDoPedido, type NotaCandidata } from "./nota-do-pedido";
import { ehNotaDeVenda } from "./tipo-nota";

export type NotaParaRemessaAntecipada = NotaCandidata & {
  id?: string | null;
  ref?: string | null;
  chave_nfe?: string | null;
};

const emMilissegundos = (valor: unknown): number => Date.parse(String(valor ?? "")) || 0;
const maiusculo = (valor: unknown): string => String(valor ?? "").trim().toUpperCase();
const soDigitos = (valor: unknown): string => String(valor ?? "").replace(/\D/g, "");

export const ehRemessa = (nota: NotaCandidata): boolean => maiusculo(nota.tipo_nota) === "REMESSA";

/** AUTORIZADA, de PRODUÇÃO e com número: o mesmo recorte da nota do pedido. */
const autorizadaDeProducao = (nota: NotaCandidata): boolean =>
  maiusculo(nota.status) === "AUTORIZADA" &&
  maiusculo(nota.ambiente) === "PRODUCAO" &&
  String(nota.numero_nf ?? "").trim() !== "";

/** Status em que a remessa ainda é rascunho e pode ser reaberta. */
export const STATUS_REMESSA_REAPROVEITAVEL = ["PENDENTE", "RASCUNHO", "PRONTA_PARA_ENVIO", "ERRO_VALIDACAO", "ERRO_ENVIO"];

/** Status em que a remessa está a caminho da SEFAZ: não se cria outra. */
const STATUS_REMESSA_EM_ENVIO = ["PROCESSANDO", "PROCESSANDO_AUTORIZACAO"];

/** Quando a primeira venda autorizada de produção saiu, ou `null` se não saiu. */
function primeiraVendaAutorizadaEm(notas: readonly NotaCandidata[]): number | null {
  const datas = notas
    // Só VENDA marca o corte: a devolução (21/12/2026) também não é venda.
    .filter((nota) => ehNotaDeVenda(nota.tipo_nota) && autorizadaDeProducao(nota))
    .map((nota) => emMilissegundos(nota.data_autorizacao) || emMilissegundos(nota.created_at))
    .filter((ms) => ms > 0);
  return datas.length > 0 ? Math.min(...datas) : null;
}

/** As remessas antecipadas do pedido: criadas antes de qualquer venda autorizada. */
export function remessasAntecipadas<T extends NotaParaRemessaAntecipada>(notas: readonly T[] | null | undefined): T[] {
  const lista = notas ?? [];
  const corte = primeiraVendaAutorizadaEm(lista);
  return lista.filter((nota) => ehRemessa(nota) && (corte === null || emMilissegundos(nota.created_at) < corte));
}

/**
 * Esta nota é uma remessa ANTES da venda? (23/12/2026, caso 26732)
 *
 * Ela sai com UMA linha de pagamento: forma 99 (Outros), no total da nota já com
 * o desconto, como as remessas que a SEFAZ autoriza. A linha acompanha o total e
 * não vira PIX, boleto nem parcela. A remessa de depois da venda não entra aqui.
 */
export function ehRemessaAntesDaVenda(
  nota: NotaParaRemessaAntecipada | null | undefined,
  notasDoPedido: readonly NotaParaRemessaAntecipada[] | null | undefined
): boolean {
  if (!nota || !ehRemessa(nota)) return false;
  const outras = (notasDoPedido ?? []).filter((n) => n.ref !== nota.ref);
  return remessasAntecipadas([...outras, nota]).some((n) => n.ref === nota.ref);
}

/** Forma fiscal da remessa antes da venda: 99 - Outros. */
export const FORMA_REMESSA_ANTES_DA_VENDA = "99";

/** Uma linha ativa só, e na forma 99? O valor é conferido pela conciliação de sempre. */
export function linhaUnicaDaRemessa(
  parcelas: ReadonlyArray<{ forma_pagamento?: string | null; ativo?: boolean | null }>
): boolean {
  const ativas = parcelas.filter((p) => p.ativo !== false);
  return ativas.length === 1 && String(ativas[0].forma_pagamento ?? "").trim() === FORMA_REMESSA_ANTES_DA_VENDA;
}

/** A remessa antecipada AUTORIZADA mais recente, ou `null`. */
export function remessaAntecipadaAutorizada<T extends NotaParaRemessaAntecipada>(
  notas: readonly T[] | null | undefined
): T | null {
  const autorizadas = remessasAntecipadas(notas).filter(autorizadaDeProducao);
  if (autorizadas.length === 0) return null;
  return [...autorizadas].sort(
    (a, b) => emMilissegundos(b.data_autorizacao) - emMilissegundos(a.data_autorizacao) || emMilissegundos(b.created_at) - emMilissegundos(a.created_at)
  )[0];
}

/**
 * A nota que ACOMPANHA A MERCADORIA: o que a AWB da Azul, a etiqueta e a lista da
 * Expedição precisam.
 *
 * A venda autorizada vence sempre (`escolherNotaAutorizadaDoPedido`, sem mudança).
 * Só quando o pedido ainda NÃO tem venda autorizada vale a remessa autorizada mais
 * recente — é o caso da remessa antes da venda. Conferência, boleto e contas a
 * receber NÃO usam esta função: para eles a nota do pedido continua sendo só a de
 * venda.
 */
export function escolherNotaDeTransporteDoPedido<T extends NotaParaRemessaAntecipada>(
  notas: readonly T[] | null | undefined
): T | null {
  const venda = escolherNotaAutorizadaDoPedido(notas);
  if (venda) return venda;
  const remessas = (notas ?? []).filter((nota) => ehRemessa(nota) && autorizadaDeProducao(nota));
  if (remessas.length === 0) return null;
  return [...remessas].sort(
    (a, b) => emMilissegundos(b.data_autorizacao) - emMilissegundos(a.data_autorizacao) || emMilissegundos(b.created_at) - emMilissegundos(a.created_at)
  )[0];
}

export type DecisaoRemessaAntecipada =
  | { acao: "CRIAR" }
  | { acao: "REABRIR"; nota: NotaParaRemessaAntecipada }
  | { acao: "RECUSAR"; motivo: string };

/**
 * Pode nascer uma remessa antecipada neste pedido?
 *
 *   - com venda autorizada de produção: NÃO — a remessa sai pelo menu da venda
 *     ("Gerar nota de remessa"), como sempre;
 *   - com remessa antecipada autorizada: NÃO, enquanto ela valer;
 *   - com remessa antecipada sendo transmitida: NÃO, para não sair em dobro;
 *   - com rascunho de remessa antecipada: REABRE o rascunho, como o Faturar faz;
 *   - senão: CRIA.
 */
export function decidirRemessaAntecipada(idInt: number, notas: readonly NotaParaRemessaAntecipada[] | null | undefined): DecisaoRemessaAntecipada {
  const lista = notas ?? [];
  const venda = escolherNotaAutorizadaDoPedido(lista);
  if (venda) {
    return {
      acao: "RECUSAR",
      motivo: `O pedido #${idInt} já tem nota de venda autorizada (NF ${String(venda.numero_nf ?? "").trim()}). A remessa sai pelo menu dessa nota, em "Gerar nota de remessa".`
    };
  }

  const antecipadas = remessasAntecipadas(lista);
  const autorizada = remessaAntecipadaAutorizada(lista);
  if (autorizada) {
    return {
      acao: "RECUSAR",
      motivo: `O pedido #${idInt} já tem nota de remessa autorizada (NF ${String(autorizada.numero_nf ?? "").trim()}). Só sai outra se essa for cancelada.`
    };
  }

  const emEnvio = antecipadas.find((nota) => STATUS_REMESSA_EM_ENVIO.includes(maiusculo(nota.status)));
  if (emEnvio) {
    return {
      acao: "RECUSAR",
      motivo: `A nota de remessa ${String(emEnvio.ref ?? "").trim()} do pedido #${idInt} está sendo transmitida. Aguarde o retorno da SEFAZ.`
    };
  }

  const rascunho = [...antecipadas]
    .filter((nota) => STATUS_REMESSA_REAPROVEITAVEL.includes(maiusculo(nota.status)))
    .sort((a, b) => emMilissegundos(a.created_at) - emMilissegundos(b.created_at))[0];
  if (rascunho) return { acao: "REABRIR", nota: rascunho };

  return { acao: "CRIAR" };
}

/** O texto com que a VENDA cita a remessa antecipada nas informações adicionais. */
export function citacaoDaRemessa(remessa: Pick<NotaParaRemessaAntecipada, "numero_nf" | "chave_nfe">): string {
  const numero = String(remessa.numero_nf ?? "").trim();
  const chave = soDigitos(remessa.chave_nfe);
  return `Mercadoria remetida pela NF-e de remessa nº ${numero}${chave ? `, chave ${chave}` : ""}.`;
}

/**
 * As informações complementares da venda COM a citação, sem repetir.
 *
 * Devolve `null` quando não há o que mudar: o texto já cita a remessa (procura a
 * chave, que é única; sem chave, o próprio texto da citação).
 */
export function complementaresComCitacao(
  texto: string | null | undefined,
  remessa: Pick<NotaParaRemessaAntecipada, "numero_nf" | "chave_nfe">
): string | null {
  const atual = String(texto ?? "");
  const chave = soDigitos(remessa.chave_nfe);
  const citacao = citacaoDaRemessa(remessa);
  const jaCita = chave.length === 44 ? soDigitos(atual).includes(chave) : atual.includes(citacao);
  if (jaCita) return null;
  return atual.trim() ? `${atual.replace(/\s+$/, "")}\n${citacao}` : citacao;
}
