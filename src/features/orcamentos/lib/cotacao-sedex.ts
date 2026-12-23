import type { PropostaFrete } from "@/features/orcamentos/types";
import { CotacaoSemValorError, separarCardsSemValor } from "@/features/orcamentos/lib/cotacao-sem-valor";

/**
 * SEDEX E PAC: UM OBJETO COM O PESO TOTAL, SÓ ATÉ 30 KG (23/12/2026, decisão do
 * Everton).
 *
 * A cotação segue o que a etiqueta faz: a pré-postagem cria um objeto por
 * pedido, com o peso total. Até essa data o Vibe mandava ao n8n o peso inteiro
 * com `vol = ceil(peso / 14,5 kg)`, e o n8n multiplica o preço por `vol`: de
 * 14,5 a 25 kg o frete saía em dobro. Acima de 25 kg mandava metade do peso
 * vezes 2, e cotava até carga que os Correios não levam.
 */
export const LIMITE_CARGA_CORREIOS_GRAMAS = 30_000;

/** A carga cabe num objeto dos Correios? (milésimo de grama descarta ruído da soma) */
export function correiosLevaPeso(gramas: number): boolean {
  return Number(gramas.toFixed(3)) <= LIMITE_CARGA_CORREIOS_GRAMAS;
}

/**
 * Tira os cards padrão de SEDEX e PAC (R$ 80,00 e R$ 45,00, da proposta sem
 * cotação) quando a carga passa do limite. O card marcado fica: ele carrega o
 * frete já gravado na proposta, que não se altera na leitura.
 */
export function semCorreiosAcimaDoLimite<T extends { id: string; escolhido?: boolean }>(fretes: T[], gramas: number): T[] {
  if (correiosLevaPeso(gramas)) return fretes;
  return fretes.filter((f) => f.escolhido === true || (f.id !== "frete_sedex" && f.id !== "frete_pac"));
}

/**
 * COTAÇÃO DIRETA NOS CORREIOS (23/12/2026): o mesmo pedido que o fluxo SEDEX do
 * n8n fazia. Serviço 03220, origem 90660-130, caixa de 25 cm, sem valor declarado
 * nem adicionais. Quem chama é services/cotacao-sedex.server; o webhook
 * `sedex_vibe` fica de reserva (chave "sedex.via_n8n" de Configurações → Fretes).
 */
export const SERVICO_SEDEX = "03220";
export const ORIGEM_COTACAO_SEDEX = "90660130";

/** `peso` em gramas. */
export type EntradaCotacaoSedexDireta = { peso: number; cep: string };

export function montarCorpoPrecoSedex(entrada: EntradaCotacaoSedexDireta) {
  return {
    idLote: "1",
    parametrosProduto: [
      {
        coProduto: SERVICO_SEDEX,
        nuRequisicao: "1",
        cepOrigem: ORIGEM_COTACAO_SEDEX,
        cepDestino: entrada.cep.replace(/\D/g, ""),
        psObjeto: String(entrada.peso),
        tpObjeto: "2",
        comprimento: "25",
        largura: "25",
        altura: "25",
        servicosAdicionais: [],
        vlDeclarado: "0"
      }
    ]
  };
}

/**
 * Preço e prazo dos Correios -> o item que o webhook devolvia. `null` = resposta
 * sem preço. Sem prazo, o item sai só com o preço (o card diz "Sob consulta").
 */
export function itemDaRespostaCorreios(preco: unknown, prazo: unknown): Record<string, unknown> | null {
  const p = (Array.isArray(preco) ? preco[0] : preco) as { pcFinal?: unknown; txErro?: unknown } | null | undefined;
  const texto = String(p?.pcFinal ?? "").trim();
  if (!texto || p?.txErro) return null;
  // Os Correios escrevem "1.090,92".
  const valor = Number(texto.replace(/\./g, "").replace(",", "."));
  if (!Number.isFinite(valor)) return null;

  const z = prazo as { prazoEntrega?: unknown; entregaSabado?: unknown; entregaDomingo?: unknown } | null | undefined;
  const dias = Number(z?.prazoEntrega);
  const temPrazo = Number.isFinite(dias) && dias > 0;
  const ate = z?.entregaDomingo === "S" ? "domingo" : z?.entregaSabado === "S" ? "sábado" : "sexta";
  return {
    servico: "SEDEX",
    valor,
    prazo: temPrazo ? dias : undefined,
    texto_entrega: temPrazo ? `Entrega de segunda à ${ate}` : ""
  };
}

/**
 * Item da cotação (Correios direto ou webhook `sedex_vibe`) -> cards dos Correios (SEDEX e PAC).
 *
 * Desde 11/11/2026 (caso 25058) item sem valor não vira card: antes, um item
 * sem `servico`, `valor` e `prazo` virava "Correios / SEDEX / R$ 0,00 / Sob
 * consulta". Nenhum item com valor = `CotacaoSemValorError`, para a tela dizer
 * que o SEDEX não cotou. Itens sem valor ao lado de itens com valor saem da
 * lista e vão para `aoDescartarSemValor`.
 */
export function cardsDaRespostaSedex(
  data: unknown,
  input: { peso: number; id_int?: number | string; volumes: number },
  aoDescartarSemValor?: (servicos: string[]) => void
): PropostaFrete[] {
  let arrayData: Record<string, unknown>[];
  if (Array.isArray(data)) {
    arrayData = data as Record<string, unknown>[];
  } else if (data && typeof data === "object") {
    arrayData = [data as Record<string, unknown>];
  } else {
    throw new Error("Resposta inválida do serviço de frete.");
  }

  const cards = arrayData.map((item, idx): PropostaFrete => {
    const prazo = item.prazo as number | undefined;
    const servico = item.servico as string | undefined;
    const valor = item.valor as number | undefined;
    const texto_entrega = item.texto_entrega as string | undefined;

    const prazoText = prazo ? (prazo === 1 ? "1 dia útil" : `${prazo} dias úteis`) : "Sob consulta";

    return {
      id: `frete_${String(servico || "sedex").toLowerCase()}_${idx}`,
      id_int: typeof input.id_int === "number" ? input.id_int : Number(input.id_int) || 0,
      transportadora: servico === "SEDEX" ? "Correios SEDEX" : servico === "PAC" ? "Correios PAC" : servico || "Correios",
      servico: servico || "SEDEX",
      valor: Number(valor || 0),
      prazo: prazoText,
      observacao: texto_entrega || "",
      escolhido: false,
      pesoUsado: input.peso,
      volumes: input.volumes
    };
  });

  const { comValor, semValor } = separarCardsSemValor(cards);
  if (comValor.length === 0) throw new CotacaoSemValorError("SEDEX");
  if (semValor.length > 0) {
    console.warn("[FreteService] Correios: opção sem valor descartada:", semValor.map((c) => c.servico));
    aoDescartarSemValor?.(semValor.map((c) => c.servico));
  }
  return comValor;
}
