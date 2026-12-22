/** O formato em que a IA é obrigada a responder, e a conferência dele no servidor. */
import { ESPERAS, NOMES_DAS_SESSOES, URGENCIAS, type ChamadoDaIa, type DadoLido } from "@/features/chamados/types";

export type RespostaDaIa = { mensagem: string; chamados: ChamadoDaIa[] };

const texto = { type: "string" } as const;
const lista = { type: "array", items: texto } as const;

function objeto(propriedades: Record<string, unknown>) {
  return { type: "object", properties: propriedades, required: Object.keys(propriedades), additionalProperties: false };
}

export const ESQUEMA_DA_RESPOSTA = objeto({
  mensagem: { type: "string", description: "O que a pessoa lê no chat. Se faltar informação, termina com UMA pergunta." },
  chamados: {
    type: "array",
    description:
      "Só os problemas já entendidos nesta resposta, um item por problema. Vazio enquanto falta informação ou o pedido não foi identificado.",
    items: objeto({
      sessao: { type: "string", enum: NOMES_DAS_SESSOES },
      titulo: { type: "string", description: "Uma linha, até 120 caracteres, com o número do pedido quando houver." },
      urgencia: { type: "string", enum: [...URGENCIAS] },
      cliente_esperando: { type: "string", enum: [...ESPERAS] },
      pedidos: { ...lista, description: "Números dos pedidos, só dígitos." },
      cobrancas: { ...lista, description: "Números das cobranças, como 26400-D." },
      notas: { ...lista, description: "Números das notas fiscais, só dígitos." },
      autorizacao_sem_pedido: {
        type: "string",
        description:
          "Vazio quando há pedido identificado. Sem pedido, as palavras exatas com que a pessoa mandou registrar assim mesmo, copiadas da mensagem dela."
      },
      errado: texto,
      esperado: texto,
      dados_lidos: {
        type: "array",
        description: "Só valores que uma consulta desta conversa devolveu.",
        items: objeto({ item: texto, valor: texto, fonte: { type: "string", description: "Nome da consulta." } })
      },
      faca: { type: "string", description: "O que a sessão deve investigar ou corrigir, um passo por linha." },
      nao: { type: "string", description: "O que não pode ser mexido, um item por linha." },
      pare_se: { type: "string", description: "Quando parar e perguntar ao Everton." }
    })
  }
});

/** Conversa aberta antes desta regra tem outro formato congelado e segue sem ela. */
export const exigePedido = (esquema: unknown) => JSON.stringify(esquema).includes('"autorizacao_sem_pedido"');

const MAX_CHAMADOS = 8;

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
  const lidos = Array.isArray(o.chamados) ? o.chamados.slice(0, MAX_CHAMADOS) : [];
  const chamados = lidos.map((item): ChamadoDaIa => {
    const c = (item ?? {}) as Record<string, unknown>;
    const pronto: ChamadoDaIa = {
      sessao: umDe(c.sessao, NOMES_DAS_SESSOES, "sessao"),
      titulo: txt(c.titulo, 200),
      urgencia: umDe(c.urgencia, URGENCIAS, "urgencia"),
      cliente_esperando: umDe(c.cliente_esperando, ESPERAS, "cliente_esperando"),
      pedidos: numeros(c.pedidos, /^\d{1,9}$/),
      cobrancas: numeros(c.cobrancas, /^\d{1,9}(-[A-Z0-9]{1,6})?$/),
      notas: numeros(c.notas, /^\d{1,12}$/),
      autorizacao_sem_pedido: txt(c.autorizacao_sem_pedido, 300),
      errado: txt(c.errado, 4000),
      esperado: txt(c.esperado, 4000),
      dados_lidos: dados(c.dados_lidos),
      faca: txt(c.faca, 4000),
      nao: txt(c.nao, 2000),
      pare_se: txt(c.pare_se, 2000)
    };
    if (!pronto.titulo || !pronto.errado || !pronto.esperado) throw new Error("chamado incompleto");
    return pronto;
  });
  return { mensagem, chamados };
}
