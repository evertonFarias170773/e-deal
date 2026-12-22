/**
 * O RELATO que o Everton leva ao FalaTom (22/12/2026). O formato é montado aqui, no
 * servidor: a IA entrega as partes, e número, quem pediu, hora da leitura, texto
 * original e prints não dependem dela.
 */
import { semSegredo } from "@/features/chamados/lib/segredos";
import {
  ROTULO_ESPERA,
  ROTULO_TIPO,
  type ClienteEsperando,
  type DadoLido,
  type PartesDoRelato,
  type RelatoDaIa,
  type RelatoGuardado,
  type TipoDoRelato,
  type Urgencia
} from "@/features/chamados/types";

/** Números que alguma consulta da conversa encontrou no banco. */
export type Conferidos = { pedidos: Set<string>; cobrancas: Set<string>; notas: Set<string>; /** Pedidos consultados diretamente. */ identificados: Set<string> };

type Numeros = { pedidos: string[]; cobrancas: string[]; notas: string[] };

export function numerosNaoConferidos(c: Numeros, conferidos: Omit<Conferidos, "identificados">): string[] {
  return [
    ...c.pedidos.filter((n) => !conferidos.pedidos.has(n)).map((n) => `pedido ${n}`),
    ...c.cobrancas.filter((n) => !conferidos.cobrancas.has(n)).map((n) => `cobrança ${n}`),
    ...c.notas.filter((n) => !conferidos.notas.has(n)).map((n) => `nota ${n}`)
  ];
}

/** Relato aberto, como está no banco, em que a IA pode juntar. */
export type RelatoAberto = Numeros & { id: number; nao_conferidos: string[]; relato: RelatoGuardado; atualizado_em: string | null };

/** O que vai para `chamados_fechar_turno`. */
export type LinhaDoRelato = Numeros & {
  juntar_em: number | null;
  base: string | null;
  criado_por_nome: string;
  titulo: string;
  tipo: TipoDoRelato;
  urgencia: Urgencia;
  cliente_esperando: ClienteEsperando;
  nao_conferidos: string[];
  errado: string;
  esperado: string;
  dados_lidos: DadoLido[];
  relato: RelatoGuardado;
  texto_pronto: string;
};

export type ContextoDoRelato = {
  conversaId: number;
  quem: string;
  quando: string;
  relatos: string[];
  /** Ids dos prints da conversa, na ordem em que foram enviados. */
  prints: string[];
  conferidos: Conferidos;
};

const unir = (a: string[], b: string[]) => [...new Set([...a, ...b])];

/** Monta o relato novo ou, com `aberto`, junta nele sem perder o que já estava lá. */
export function montarRelato(bruto: RelatoDaIa, ctx: ContextoDoRelato, aberto: RelatoAberto | null): LinhaDoRelato {
  const c = semSegredo(bruto);
  const antes = aberto?.relato;
  const numeros = {
    pedidos: unir(aberto?.pedidos ?? [], c.pedidos),
    cobrancas: unir(aberto?.cobrancas ?? [], c.cobrancas),
    notas: unir(aberto?.notas ?? [], c.notas)
  };
  // O que já tinha sido conferido em outra conversa continua conferido.
  const jaVistos = aberto ? [...aberto.pedidos.map((n) => `pedido ${n}`), ...aberto.cobrancas.map((n) => `cobrança ${n}`), ...aberto.notas.map((n) => `nota ${n}`)] : [];
  const naoConferidos = numerosNaoConferidos(numeros, ctx.conferidos).filter((n) => !jaVistos.includes(n) || aberto!.nao_conferidos.includes(n));

  const descritos = c.prints.flatMap((p) => (ctx.prints[p.numero - 1] ? [{ id: ctx.prints[p.numero - 1], mostra: p.mostra }] : []));
  const original = { conversa: ctx.conversaId, quem: ctx.quem, textos: semSegredo(ctx.relatos) };
  const manter = (campo: keyof PartesDoRelato) => c[campo] || antes?.[campo] || "";

  const relato: RelatoGuardado = {
    impacto: manter("impacto"),
    cliente: manter("cliente"),
    fez: manter("fez"),
    aconteceu: manter("aconteceu"),
    esperava: manter("esperava"),
    regra: manter("regra"),
    orientado: manter("orientado"),
    outros: manter("outros"),
    // Suspeita descartada e pergunta respondida saem.
    suspeita: c.suspeita,
    sem_resposta: c.sem_resposta,
    quem: unir(antes?.quem ?? [], [ctx.quem]),
    leituras: [...(antes?.leituras ?? []), ...(c.dados_lidos.length ? [{ quando: ctx.quando, dados: c.dados_lidos }] : [])],
    originais: [...(antes?.originais ?? []).filter((o) => o.conversa !== ctx.conversaId), original],
    prints: [...(antes?.prints ?? []).filter((p) => !descritos.some((d) => d.id === p.id)), ...descritos],
    sem_pedido: numeros.pedidos.some((n) => !naoConferidos.includes(`pedido ${n}`))
      ? ""
      : antes?.sem_pedido || (c.autorizacao_sem_pedido ? `${ctx.quem}: "${c.autorizacao_sem_pedido.replace(/\s+/g, " ")}"` : "")
  };
  const linha = {
    ...numeros,
    juntar_em: aberto?.id ?? null,
    base: aberto?.atualizado_em ?? null,
    criado_por_nome: ctx.quem,
    titulo: c.resumo,
    tipo: c.tipo,
    urgencia: c.urgencia,
    cliente_esperando: c.cliente_esperando,
    nao_conferidos: naoConferidos,
    errado: relato.aconteceu,
    esperado: relato.esperava,
    dados_lidos: relato.leituras.flatMap((l) => l.dados),
    relato
  };
  return { ...linha, texto_pronto: textoDoRelato(linha) };
}

const citar = (texto: string) => texto.split("\n").map((l) => `> ${l}`.trimEnd());
const campo = (rotulo: string, valor: string, vazio: string) => `${rotulo}:${valor.includes("\n") ? "\n" : " "}${valor || vazio}`;
const lista = (rotulo: string, itens: string[]) => (itens.length ? `${rotulo} ${itens.join(", ")}` : "");

/** O corpo do relato. A primeira linha (número e hora) só existe depois de gravar: ver `cabecalhoDoRelato`. */
export function textoDoRelato(l: Omit<LinhaDoRelato, "texto_pronto">): string {
  const r = l.relato;
  const envolvidos = [lista("pedido", l.pedidos), lista("nota", l.notas), lista("cobrança", l.cobrancas), r.cliente ? `cliente ${r.cliente}` : ""].filter(Boolean);
  const variasConversas = r.originais.length > 1;
  return [
    `Quem pediu: ${r.quem.join(", ")}`,
    `Resumo: ${l.titulo}`,
    `Tipo: ${ROTULO_TIPO[l.tipo]}`,
    `${campo("Impacto", r.impacto, "não informado")}${/[.!?]$/.test(r.impacto) ? "" : "."} Cliente esperando: ${ROTULO_ESPERA[l.cliente_esperando]}.`,
    `Envolvidos: ${envolvidos.join("; ") || "nenhum número informado"}`,
    ...(r.sem_pedido ? [`Pedido não identificado. Registrado assim mesmo por ordem de ${r.sem_pedido}.`] : []),
    campo("O que a pessoa fez", r.fez, "não informado"),
    campo("O que aconteceu", r.aconteceu, "não informado"),
    campo("O que ela esperava", r.esperava, "não informado"),
    ...(r.leituras.length
      ? r.leituras.flatMap((lt) => [
          `Dados lidos do banco em ${lt.quando} (confira de novo antes de agir):`,
          ...lt.dados.map((d) => `- ${d.item}: ${d.valor}${d.fonte ? ` (${d.fonte})` : ""}`)
        ])
      : ["Dados lidos do banco: nenhum"]),
    ...(l.nao_conferidos.length ? [`Não conferido no banco: ${l.nao_conferidos.join(", ")}.`] : []),
    campo("Suspeita, não provada", r.suspeita, "nenhuma"),
    campo("Regra dita pela pessoa", r.regra, "nenhuma"),
    campo("O que o agente já orientou neste chat", r.orientado, "nada"),
    campo("Outros pontos citados", r.outros, "nenhum"),
    campo("Ficou sem resposta", r.sem_resposta, "nada"),
    "Texto original:",
    ...r.originais.flatMap((o) => [
      ...(variasConversas ? [`${o.quem}, conversa ${o.conversa}:`] : []),
      ...o.textos.flatMap((t, i) => [...(i ? [">"] : []), ...citar(t)])
    ]),
    `Prints: ${r.prints.length ? r.prints.length : "nenhum"}`,
    ...r.prints.map((p, i) => `${i + 1}. ${p.mostra || "sem descrição"}`)
  ].join("\n");
}
