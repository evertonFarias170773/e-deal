/** O formato em que a IA é obrigada a responder, e a conferência dele no servidor. */
import { ESPERAS, TIPOS_DO_RELATO, URGENCIAS, type DadoLido, type RelatoDaIa } from "@/features/chamados/types";

export type RespostaDaIa = { mensagem: string; relatos: RelatoDaIa[] };

const texto = { type: "string" } as const;
const lista = { type: "array", items: texto } as const;

function objeto(propriedades: Record<string, unknown>) {
  return { type: "object", properties: propriedades, required: Object.keys(propriedades), additionalProperties: false };
}

const descrito = (description: string) => ({ type: "string", description });

export const ESQUEMA_DA_RESPOSTA = objeto({
  mensagem: { type: "string", description: "O que a pessoa lê no chat. Se faltar informação, termina com UMA pergunta." },
  relatos: {
    type: "array",
    description:
      "Só os problemas cujo resumo a pessoa já confirmou, um item por problema. Vazio enquanto falta informação, pedido ou confirmação.",
    items: objeto({
      juntar_em: { type: "integer", description: "Número do relato aberto do mesmo caso, visto em relatos_abertos. 0 para relato novo." },
      confirmacao: descrito("As palavras exatas com que a pessoa confirmou o resumo, copiadas da última mensagem dela."),
      resumo: descrito("Uma frase simples, até 160 caracteres, com o número do pedido quando houver."),
      tipo: { type: "string", enum: [...TIPOS_DO_RELATO] },
      urgencia: { type: "string", enum: [...URGENCIAS] },
      impacto: descrito("O que está parado agora."),
      cliente_esperando: { type: "string", enum: [...ESPERAS] },
      pedidos: { ...lista, description: "Números dos pedidos, só dígitos." },
      cobrancas: { ...lista, description: "Números das cobranças, como 26400-D." },
      notas: { ...lista, description: "Números das notas fiscais, só dígitos." },
      cliente: descrito("Nome e código do cliente, ou vazio."),
      autorizacao_sem_pedido: descrito(
        "Vazio quando há pedido identificado. Sem pedido, as palavras exatas com que a pessoa mandou registrar assim mesmo, copiadas da mensagem dela."
      ),
      fez: descrito("O que a pessoa fez, em ordem, com a tela e os valores que ela usou."),
      aconteceu: descrito("O que aconteceu, com a mensagem de erro exata entre aspas."),
      esperava: descrito("O que a pessoa esperava que acontecesse."),
      dados_lidos: {
        type: "array",
        description: "Só valores que uma consulta desta conversa devolveu. Ao juntar, só as leituras novas.",
        items: objeto({ item: texto, valor: texto, fonte: { type: "string", description: "Nome da consulta." } })
      },
      suspeita: descrito("Causa possível, não provada, e por que se suspeita dela. Vazio se não houver."),
      regra: descrito("Regra de trabalho que a pessoa disse, copiada nas palavras dela. Vazio se não disse."),
      orientado: descrito("O que você já orientou nesta conversa e no que deu, inclusive o que não funcionou. Vazio se nada."),
      outros: descrito("O que a pessoa citou e não entrou acima, inclusive o que ela disse estar resolvido. Vazio se nada."),
      sem_resposta: descrito("O que você perguntou, ou precisava saber, e ficou sem resposta. Vazio se nada."),
      prints: {
        type: "array",
        description: "Os prints desta conversa que tratam deste problema.",
        items: objeto({ numero: { type: "integer", description: "1 para o primeiro print da conversa, 2 para o segundo..." }, mostra: texto })
      }
    })
  }
});

/** Conversa aberta antes do relato tem o formato de bloco congelado e não recebe mais mensagem. */
export const ehFormatoDeRelato = (esquema: unknown) => JSON.stringify(esquema ?? null).includes('"juntar_em"');

const MAX_RELATOS = 8;

function txt(valor: unknown, limite: number): string {
  return typeof valor === "string" ? valor.replace(/\u0000/g, "").trim().slice(0, limite) : "";
}

function umDe<T extends string>(valor: unknown, opcoes: readonly T[], campo: string): T {
  const achado = opcoes.find((o) => o === valor);
  if (!achado) throw new Error(`${campo} inválido`);
  return achado;
}

function numeros(valor: unknown, padrao: RegExp): string[] {
  const itens = Array.isArray(valor) ? valor.map((v) => String(v).replace(/^[#nº°\s]+/i, "").trim().toUpperCase()) : [];
  return [...new Set(itens.filter((v) => padrao.test(v)))].slice(0, 50);
}

function dados(valor: unknown): DadoLido[] {
  if (!Array.isArray(valor)) return [];
  return valor
    .slice(0, 40)
    .map((d) => {
      const o = (d ?? {}) as Record<string, unknown>;
      return { item: txt(o.item, 200), valor: txt(o.valor, 500), fonte: txt(o.fonte, 80) };
    })
    .filter((d) => d.item && d.valor);
}

/** Lança se a resposta não serve: o formato é garantido pela API, mas quem grava confere. */
export function interpretarResposta(bruto: string): RespostaDaIa {
  const o = JSON.parse(bruto) as Record<string, unknown>;
  const mensagem = txt(o.mensagem, 8000);
  if (!mensagem) throw new Error("mensagem vazia");
  const lidos = Array.isArray(o.relatos) ? o.relatos.slice(0, MAX_RELATOS) : [];
  const relatos = lidos.map((item): RelatoDaIa => {
    const c = (item ?? {}) as Record<string, unknown>;
    const pronto: RelatoDaIa = {
      juntar_em: Number.isSafeInteger(c.juntar_em) && Number(c.juntar_em) > 0 ? Number(c.juntar_em) : 0,
      confirmacao: txt(c.confirmacao, 300),
      resumo: txt(c.resumo, 200).replace(/\s+/g, " "),
      tipo: umDe(c.tipo, TIPOS_DO_RELATO, "tipo"),
      urgencia: umDe(c.urgencia, URGENCIAS, "urgencia"),
      impacto: txt(c.impacto, 2000),
      cliente_esperando: umDe(c.cliente_esperando, ESPERAS, "cliente_esperando"),
      pedidos: numeros(c.pedidos, /^\d{1,9}$/),
      cobrancas: numeros(c.cobrancas, /^\d{1,9}(-[A-Z0-9]{1,6})?$/),
      notas: numeros(c.notas, /^\d{1,12}$/),
      cliente: txt(c.cliente, 200),
      autorizacao_sem_pedido: txt(c.autorizacao_sem_pedido, 300),
      fez: txt(c.fez, 4000),
      aconteceu: txt(c.aconteceu, 4000),
      esperava: txt(c.esperava, 4000),
      dados_lidos: dados(c.dados_lidos),
      suspeita: txt(c.suspeita, 4000),
      regra: txt(c.regra, 2000),
      orientado: txt(c.orientado, 4000),
      outros: txt(c.outros, 4000),
      sem_resposta: txt(c.sem_resposta, 2000),
      prints: (Array.isArray(c.prints) ? c.prints : []).slice(0, 10).map((p) => {
        const o = (p ?? {}) as Record<string, unknown>;
        return { numero: Number(o.numero) || 0, mostra: txt(o.mostra, 1000).replace(/\s+/g, " ") };
      })
    };
    if (!pronto.resumo || !pronto.aconteceu || !pronto.esperava) throw new Error("relato incompleto");
    return pronto;
  });
  return { mensagem, relatos };
}
