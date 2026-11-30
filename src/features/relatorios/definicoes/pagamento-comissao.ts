import type { SupabaseClient } from "@supabase/supabase-js";
import { formatCurrency } from "@/lib/formatters/currency";
import { formatDataCivil } from "@/lib/formatters/date";
import { lerPorIds, lerTodas, type ConsultaPaginavel } from "@/lib/supabase/ler-todas";
import {
  ehBaseComissao,
  percentualDaComissao,
  ROTULO_BASE,
  textoDasFaixas,
  valorDaComissao,
  type BaseComissao
} from "../lib/comissao";
import {
  CHAVE_DATA_USADA,
  DATA_NOTA_FISCAL,
  nuncaTeraNota,
  primeiraNotaPorPedido,
  rotuloDataUsada,
  selecionarPorNota,
  usaNotaFiscal,
  type NotaParaData,
  type PropostaSemNota,
  type SelecaoPorNota,
  type VendaDoPedido
} from "../lib/comissao-data";
import type { ConsultaRelatorio, LinhaRelatorio, ModeloPdf, RelatorioDef, ResultadoRelatorio } from "../types";

/**
 * Pagamento de comissão (03/11/2026) — uma linha por vendedor, com o total vendido no período
 * (com e sem frete) e a comissão pela tabela de faixas (`lib/comissao.ts`).
 *
 * Critério de venda: o do relatório Vendas, sem nada novo. Os números vêm da MESMA função do
 * banco (`rpc_relatorio_vendas_json`), chamada uma vez sem filtro (para achar os vendedores do
 * período) e uma vez por vendedor com o filtro Vendedor, exatamente como o card Vendas faz
 * quando se escolhe um vendedor. Por isso o total de cada linha é o do card Vendas filtrado pelo
 * mesmo período e vendedor. Desde 05/11/2026 a função atribui a venda ao vendedor dono da
 * proposta, qualquer que seja quem lançou o pagamento; o aviso de pedido com mais de um vendedor
 * só aparece se uma proposta sem dono tiver lançadores diferentes. A função confere a permissão
 * `relatorios.vendas_pagas`.
 *
 * Data usada (30/11/2026): "Fechamento do pedido" é o padrão, o caminho descrito acima. Em "Emissão
 * da nota fiscal" o pedido cai no dia da primeira nota autorizada (regra em `lib/comissao-data.ts`):
 * a mesma função do Vendas é chamada sem recorte de data e no período, e só o mês de cada pedido é
 * escolhido aqui. Cada pedido tem um dono só, então a soma por vendedor sai das linhas. Pedido que
 * ainda vai ter nota fica fora até ela sair; o que nunca terá segue a data de fechamento.
 *
 * A base (com ou sem frete) é escolha de quem paga: enquanto não escolhida, %, ticket médio e
 * comissão ficam em branco. Nada é gravado; o recibo sai da rota `/api/relatorios/[slug]/recibo`.
 */

export const SLUG_PAGAMENTO_COMISSAO = "pagamento-comissao";

/** Pedido sem vendedor: a função do banco devolve este nome, e o filtro Vendedor não o acha. */
const SEM_VENDEDOR = "Não informado";
/** Teto de vendedores por período (cada um é uma chamada à função). */
const MAX_VENDEDORES = 60;

type Totais = { quantidade_vendas?: number; total_com_frete?: number | string; total_sem_frete?: number | string };
type VendaApi = { numero_proposta?: number; vendedor?: string | null; valor_com_frete?: number | string | null; valor_sem_frete?: number | string | null };
type RespostaVendas = { totais?: Totais; vendas?: VendaApi[] };

type DadosConsulta = {
  inicio: string;
  fim: string;
  base: string;
  geral: Totais;
  pedidosComMaisDeUmVendedor: number;
  vendedores: { nome: string; totais: Totais }[];
  /** Só em "Emissão da nota fiscal". */
  porNota?: Omit<SelecaoPorNota, "vendas"> & { notasSemData: number };
};

/** Período que abrange todas as vendas (a função do Vendas exige datas). */
const TODAS_AS_DATAS = { inicio: "2000-01-01", fim: "2099-12-31" };

const numero = (v: number | string | null | undefined) => Number(v ?? 0);
const somar = (a: number, b: number) => Math.round((a + b) * 100) / 100;

function argumentos(consulta: ConsultaRelatorio, vendedores: string[] | null) {
  return {
    p_data_inicio: consulta.inicio,
    p_data_fim: consulta.fim,
    p_empresas: null,
    p_formas_pagamento: null,
    p_vendedores: vendedores,
    p_incluir_frete: true,
    p_situacao: null
  };
}

async function consultar(
  supabase: SupabaseClient,
  consulta: ConsultaRelatorio
): Promise<{ data: unknown; error: { code?: string; message: string } | null }> {
  if (usaNotaFiscal(consulta.filtros)) return consultarPorNota(supabase, consulta);

  const geral = await supabase.rpc("rpc_relatorio_vendas_json", argumentos(consulta, null));
  if (geral.error) return { data: null, error: geral.error };
  const vendas = ((geral.data ?? {}) as RespostaVendas).vendas ?? [];

  // A função junta os vendedores do pedido com " / " (ex.: "Everton Farias / Lisiane Colbeich").
  const nomes = new Set<string>();
  let pedidosComMaisDeUmVendedor = 0;
  for (const v of vendas) {
    const partes = String(v.vendedor ?? "").split(" / ").map((p) => p.trim()).filter(Boolean);
    if (partes.length > 1) pedidosComMaisDeUmVendedor++;
    partes.forEach((p) => nomes.add(p));
  }
  if (nomes.size > MAX_VENDEDORES) return { data: null, error: { code: "LIMITE", message: "vendedores demais" } };

  const lista = [...nomes].filter((n) => n !== SEM_VENDEDOR);
  const respostas = await Promise.all(
    lista.map((nome) => supabase.rpc("rpc_relatorio_vendas_json", argumentos(consulta, [nome])))
  );
  const falha = respostas.find((r) => r.error);
  if (falha?.error) return { data: null, error: falha.error };

  const vendedores = lista.map((nome, i) => ({ nome, totais: ((respostas[i].data ?? {}) as RespostaVendas).totais ?? {} }));

  // Sem vendedor: o filtro do banco não acha, então soma as linhas da consulta geral.
  const semVendedor = vendas.filter((v) => String(v.vendedor ?? "").trim() === SEM_VENDEDOR);
  if (semVendedor.length > 0) {
    vendedores.push({
      nome: SEM_VENDEDOR,
      totais: {
        quantidade_vendas: semVendedor.length,
        total_com_frete: semVendedor.reduce((s, v) => somar(s, numero(v.valor_com_frete)), 0),
        total_sem_frete: semVendedor.reduce((s, v) => somar(s, numero(v.valor_sem_frete)), 0)
      }
    });
  }

  const dados: DadosConsulta = {
    inicio: consulta.inicio,
    fim: consulta.fim,
    base: consulta.filtros.base ?? "",
    geral: ((geral.data ?? {}) as RespostaVendas).totais ?? {},
    pedidosComMaisDeUmVendedor,
    vendedores
  };
  return { data: dados, error: null };
}

const vendaDoPedido = (v: VendaApi): VendaDoPedido => ({
  numero_proposta: Number(v.numero_proposta),
  vendedor: String(v.vendedor ?? "").trim() || SEM_VENDEDOR,
  com_frete: numero(v.valor_com_frete),
  sem_frete: numero(v.valor_sem_frete)
});

/** NF-e e NFS-e autorizadas de produção, todas: a primeira de um pedido pode ser de qualquer mês. */
async function lerNotas(supabase: SupabaseClient) {
  type LinhaNfe = { id: string; id_int: number; status: string; data_cancelamento: string | null; emissao: string | null; data_autorizacao: string | null };
  type LinhaNfse = { id: string; id_int: number; status: string; data_cancelamento: string | null; emissao: string | null };
  const [nfe, nfse] = await Promise.all([
    lerTodas<LinhaNfe>(
      () =>
        supabase
          .from("notas_fiscais")
          .select("id,id_int,status,data_cancelamento,data_autorizacao,emissao:payload_envio->>data_emissao")
          .eq("ambiente", "producao")
          .eq("status", "AUTORIZADA") as unknown as ConsultaPaginavel<LinhaNfe>,
      { chave: "id" }
    ),
    lerTodas<LinhaNfse>(
      () =>
        supabase
          .from("notas_servico")
          .select("id,id_int,status,data_cancelamento,emissao:payload_retorno->>data_emissao")
          .eq("ambiente", "producao")
          .eq("status", "AUTORIZADA") as unknown as ConsultaPaginavel<LinhaNfse>,
      { chave: "id" }
    )
  ]);
  // Leitura incompleta poria pedido com nota no mês errado: melhor não mostrar.
  if (!nfe.completo) return { notas: null, error: nfe.error ?? { message: "leitura incompleta das NF-e" } };
  if (!nfse.completo) return { notas: null, error: nfse.error ?? { message: "leitura incompleta das NFS-e" } };
  const notas: NotaParaData[] = [
    ...nfe.data.map((n) => ({ ...n, datas: [n.emissao, n.data_autorizacao] })),
    ...nfse.data.map((n) => ({ ...n, datas: [n.emissao] }))
  ];
  return { notas, error: null };
}

/** Dos pedidos sem nota autorizada, os que nunca terão uma no Vibe. */
async function lerNuncaTeraNota(supabase: SupabaseClient, pedidos: number[]) {
  const propostas = await lerPorIds<PropostaSemNota, number>(
    pedidos,
    (lote) =>
      supabase
        .from("propostas")
        .select("id_int,id_cliente,faturado_fora_em,is_avulso")
        .in("id_int", lote) as unknown as ConsultaPaginavel<PropostaSemNota>,
    { chave: "id_int" }
  );
  if (!propostas.completo) return { nunca: null, error: propostas.error ?? { message: "leitura incompleta das propostas" } };
  type Cliente = { id_cliente: number };
  // Só o `false` explícito, como na Fila de Faturamento.
  const clientes = await lerTodas<Cliente>(
    () => supabase.from("clientes").select("id_cliente").eq("nota", false) as unknown as ConsultaPaginavel<Cliente>,
    { chave: "id_cliente" }
  );
  if (!clientes.completo) return { nunca: null, error: clientes.error ?? { message: "leitura incompleta dos clientes" } };
  return { nunca: nuncaTeraNota(propostas.data, new Set(clientes.data.map((c) => Number(c.id_cliente)))), error: null };
}

async function consultarPorNota(
  supabase: SupabaseClient,
  consulta: ConsultaRelatorio
): Promise<{ data: unknown; error: { code?: string; message: string } | null }> {
  const [todas, doPeriodo, leitura] = await Promise.all([
    supabase.rpc("rpc_relatorio_vendas_json", argumentos({ ...consulta, ...TODAS_AS_DATAS }, null)),
    supabase.rpc("rpc_relatorio_vendas_json", argumentos(consulta, null)),
    lerNotas(supabase)
  ]);
  if (todas.error) return { data: null, error: todas.error };
  if (doPeriodo.error) return { data: null, error: doPeriodo.error };
  if (!leitura.notas) return { data: null, error: leitura.error };

  const { dias, semData } = primeiraNotaPorPedido(leitura.notas);
  const vendasDoPeriodo = (((doPeriodo.data ?? {}) as RespostaVendas).vendas ?? []).map(vendaDoPedido);
  const semNota = vendasDoPeriodo.map((v) => v.numero_proposta).filter((pedido) => !dias.has(pedido));
  const { nunca, error } = await lerNuncaTeraNota(supabase, semNota);
  if (!nunca) return { data: null, error };
  const { vendas, ...contagens } = selecionarPorNota(
    (((todas.data ?? {}) as RespostaVendas).vendas ?? []).map(vendaDoPedido),
    vendasDoPeriodo,
    dias,
    nunca,
    consulta.inicio,
    consulta.fim
  );
  const totaisDe = (lista: VendaDoPedido[]): Totais => ({
    quantidade_vendas: lista.length,
    total_com_frete: lista.reduce((s, v) => somar(s, v.com_frete), 0),
    total_sem_frete: lista.reduce((s, v) => somar(s, v.sem_frete), 0)
  });
  const nomes = [...new Set(vendas.map((v) => v.vendedor))];

  const dados: DadosConsulta = {
    inicio: consulta.inicio,
    fim: consulta.fim,
    base: consulta.filtros.base ?? "",
    geral: totaisDe(vendas),
    pedidosComMaisDeUmVendedor: 0,
    vendedores: nomes.map((nome) => ({ nome, totais: totaisDe(vendas.filter((v) => v.vendedor === nome)) })),
    porNota: { ...contagens, notasSemData: semData }
  };
  return { data: dados, error: null };
}

/** Linha do relatório já com a base aplicada (a mesma conta da tela, do PDF e do recibo). */
export type LinhaComissao = {
  vendedor: string;
  periodo: string;
  com_frete: number;
  sem_frete: number;
  percentual: number | null;
  qtd_pedidos: number;
  ticket_medio: number | null;
  comissao: number | null;
};

export function calcularLinha(nome: string, periodo: string, totais: Totais, base: BaseComissao | null): LinhaComissao {
  const comFrete = numero(totais.total_com_frete);
  const semFrete = numero(totais.total_sem_frete);
  const qtd = numero(totais.quantidade_vendas);
  const total = base === "COM_FRETE" ? comFrete : base === "SEM_FRETE" ? semFrete : null;
  return {
    vendedor: nome,
    periodo,
    com_frete: comFrete,
    sem_frete: semFrete,
    percentual: total === null ? null : percentualDaComissao(total),
    qtd_pedidos: qtd,
    ticket_medio: total === null || qtd === 0 ? null : Math.round((total / qtd) * 100) / 100,
    comissao: total === null ? null : valorDaComissao(total)
  };
}

function normalizar(resposta: unknown): ResultadoRelatorio {
  const d = (resposta ?? {}) as Partial<DadosConsulta>;
  const base = ehBaseComissao(d.base) ? d.base : null;
  const porNota = d.porNota;
  const intervalo = d.inicio && d.fim ? `${formatDataCivil(d.inicio)} a ${formatDataCivil(d.fim)}` : "";
  const periodo = porNota ? `${intervalo} (emissão da nota fiscal)` : intervalo;

  const linhas = (d.vendedores ?? [])
    .map((v) => calcularLinha(v.nome, periodo, v.totais, base))
    .filter((l) => l.qtd_pedidos > 0)
    .sort((a, b) => b.com_frete - a.com_frete || a.vendedor.localeCompare(b.vendedor, "pt-BR"));

  const somaCom = linhas.reduce((s, l) => somar(s, l.com_frete), 0);
  const somaSem = linhas.reduce((s, l) => somar(s, l.sem_frete), 0);
  const somaComissao = base ? linhas.reduce((s, l) => somar(s, l.comissao ?? 0), 0) : null;
  const geral = d.geral ?? {};

  const avisos: string[] = [];
  if (porNota) {
    const pedidos = (q: number) => `${q} ${q === 1 ? "pedido" : "pedidos"}`;
    avisos.push(
      `Data usada: emissão da nota fiscal. O total não bate com o relatório Vendas, que usa a data de fechamento do pedido. ${pedidos(porNota.pelaNota)} pela emissão da primeira nota autorizada e ${pedidos(porNota.peloFechamento)} que nunca terão nota no Vibe (cliente sem nota, faturado por fora ou avulso), pela data de fechamento.`
    );
    if (porNota.aguardando.pedidos > 0) {
      const { pedidos: q, com_frete, sem_frete } = porNota.aguardando;
      avisos.push(
        `Fora da lista, esperando nota: ${pedidos(q)} ${q === 1 ? "fechado" : "fechados"} neste período, ${formatCurrency(com_frete)} com frete (${formatCurrency(sem_frete)} sem frete). Cada um conta só no mês da primeira nota autorizada.`
      );
    }
    if (porNota.vieramDeOutroPeriodo > 0 || porNota.foramParaOutroPeriodo > 0) {
      avisos.push(
        `Em relação à data de fechamento, ${pedidos(porNota.vieramDeOutroPeriodo)} de outro período entraram aqui pela nota e ${pedidos(porNota.foramParaOutroPeriodo)} fechados neste período ficaram para o período da nota. Se o mês vizinho foi pago pela data de fechamento, confira para não pagar duas vezes nem deixar de pagar.`
      );
    }
    if (porNota.notasSemData > 0) avisos.push(`Notas autorizadas sem data de emissão guardada, desconsideradas: ${porNota.notasSemData}.`);
  }
  if (!base) avisos.push("Escolha a Base da comissão (com frete ou sem frete) para ver o %, o ticket médio e o valor da comissão.");
  if ((d.pedidosComMaisDeUmVendedor ?? 0) > 0) {
    const n = d.pedidosComMaisDeUmVendedor ?? 0;
    avisos.push(
      `${n} ${n === 1 ? "pedido tem" : "pedidos têm"} mais de um vendedor: cada um entra com os pagamentos que lançou, como no relatório Vendas filtrado por vendedor. Por isso a soma das linhas pode passar do total do período em pedidos e no valor sem frete (o frete do pedido sai na linha de cada vendedor).`
    );
  }
  // O filtro Vendedor do banco procura o nome por trecho: um nome dentro de outro traz os dois.
  const nomes = linhas.map((l) => l.vendedor);
  for (const a of nomes) {
    const contem = nomes.filter((b) => b !== a && b.toLowerCase().includes(a.toLowerCase()));
    if (contem.length > 0) {
      avisos.push(`O nome "${a}" está dentro de ${contem.map((c) => `"${c}"`).join(", ")}: a linha de "${a}" pode somar pedidos de outro vendedor. Confira antes de pagar.`);
    }
  }
  if (linhas.some((l) => l.vendedor === SEM_VENDEDOR)) {
    avisos.push(`"${SEM_VENDEDOR}" são pedidos sem vendedor no pagamento; não há a quem pagar essa comissão sem conferir o pedido.`);
  }

  const linhasRelatorio: LinhaRelatorio[] = linhas.map((l) => ({ ...l }));

  return {
    linhas: linhasRelatorio,
    total: {
      vendedor: `${linhas.length} ${linhas.length === 1 ? "vendedor" : "vendedores"}`,
      com_frete: somaCom,
      sem_frete: somaSem,
      qtd_pedidos: linhas.reduce((s, l) => s + l.qtd_pedidos, 0),
      comissao: somaComissao
    },
    cards: [
      { titulo: "Vendedores", valor: String(linhas.length), descricao: "Com venda fechada no período.", tom: "info" },
      {
        titulo: "Vendas com frete",
        valor: formatCurrency(numero(geral.total_com_frete)),
        descricao: porNota ? "Total do período pela emissão da nota fiscal." : "Total do período, igual ao relatório Vendas com frete.",
        tom: "success"
      },
      {
        titulo: "Vendas sem frete",
        valor: formatCurrency(numero(geral.total_sem_frete)),
        descricao: porNota ? "Total do período pela emissão da nota fiscal." : "Total do período, igual ao relatório Vendas sem frete.",
        tom: "neutral"
      },
      {
        titulo: "Comissão a pagar",
        valor: somaComissao === null ? "—" : formatCurrency(somaComissao),
        descricao: base ? `Soma das comissões, base ${ROTULO_BASE[base].toLowerCase()}.` : "Escolha a base da comissão.",
        tom: base ? "warning" : "neutral"
      }
    ],
    avisos,
    extras: { base }
  };
}

const moeda = (v: unknown) => (v === null || v === undefined ? "—" : formatCurrency(Number(v)));
const pct = (v: unknown) =>
  v === null || v === undefined
    ? "—"
    : `${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;

function montarPdf(resultado: ResultadoRelatorio, contexto: Parameters<NonNullable<RelatorioDef["pdf"]>["montar"]>[1]): ModeloPdf {
  const base = ehBaseComissao(resultado.extras?.base) ? (resultado.extras?.base as BaseComissao) : null;
  const t = resultado.total;
  const porNota = usaNotaFiscal(contexto.consulta.filtros);
  return {
    titulo: "Pagamento de comissão",
    empresa: "Todas as empresas",
    periodo: `${formatDataCivil(contexto.consulta.inicio)} a ${formatDataCivil(contexto.consulta.fim)}`,
    filtros: [
      `Base da comissão: ${base ? ROTULO_BASE[base] : "não escolhida"}`,
      ...(porNota ? [`Data usada: ${rotuloDataUsada(true)}`] : [])
    ],
    criterio: `${(porNota ? REFERENCIA_NOTA : REFERENCIA_FECHAMENTO).criterio} Faixas: ${textoDasFaixas()}.`,
    secoes: [
      {
        titulo: "Comissão por vendedor",
        colunas: [
          { titulo: "Vendedor", largura: 2.4 },
          { titulo: "Vendas com frete", largura: 1.4, alinhamento: "right" },
          { titulo: "Vendas sem frete", largura: 1.4, alinhamento: "right" },
          { titulo: "% comissão", largura: 0.9, alinhamento: "right" },
          { titulo: "Pedidos", largura: 0.8, alinhamento: "right" },
          { titulo: "Ticket médio", largura: 1.2, alinhamento: "right" },
          { titulo: "Comissão", largura: 1.3, alinhamento: "right" }
        ],
        linhas: resultado.linhas.map((l) => [
          String(l.vendedor ?? ""),
          moeda(l.com_frete),
          moeda(l.sem_frete),
          pct(l.percentual),
          String(l.qtd_pedidos ?? 0),
          moeda(l.ticket_medio),
          moeda(l.comissao)
        ]),
        linhaTotal: [String(t.vendedor ?? "Total"), moeda(t.com_frete), moeda(t.sem_frete), "", String(t.qtd_pedidos ?? ""), "", moeda(t.comissao)]
      }
    ],
    resumo: resultado.cards.map((c) => ({ rotulo: c.titulo, valor: c.valor, destaque: c.titulo === "Comissão a pagar" })),
    notas: resultado.avisos,
    geradoEm: contexto.geradoEm,
    geradoPor: contexto.geradoPor
  };
}

const REFERENCIA_FECHAMENTO = {
  rotulo: "Data de fechamento do pedido",
  criterio:
    "O que conta como venda é exatamente o do relatório Vendas: propostas com pagamento fechado no período, pagas ou faturadas a vencer, pelo dia do fechamento do pedido; ficam de fora vendas de teste, amostra e retrabalho. O total de cada vendedor é o do relatório Vendas filtrado pelo mesmo vendedor. A faixa de % sai do total do vendedor na base escolhida e vale sobre o total inteiro."
};

const REFERENCIA_NOTA = {
  rotulo: "Data de emissão da nota fiscal",
  criterio:
    "O que conta como venda, o valor e o vendedor são os do relatório Vendas; só o mês muda. O pedido inteiro entra no dia da emissão da primeira nota autorizada, NF-e ou NFS-e (dia de São Paulo); nota cancelada não conta. Pedido que ainda vai ter nota fica fora até ela sair; o que nunca terá nota no Vibe (cliente sem nota, faturado por fora ou avulso) entra pela data de fechamento. Por isso o total não bate com o relatório Vendas. A faixa de % sai do total do vendedor na base escolhida e vale sobre o total inteiro."
};

export const pagamentoComissao: RelatorioDef = {
  slug: SLUG_PAGAMENTO_COMISSAO,
  area: "vendas",
  titulo: "Pagamento de comissão",
  descricao: "Total vendido por vendedor no período, com e sem frete, a comissão pela faixa e o recibo em A4 de cada um.",
  // A mesma permissão do relatório Vendas: mostra a venda de todos os vendedores.
  permissao: "relatorios.vendas_pagas",

  dataReferencia: REFERENCIA_FECHAMENTO,
  dataReferenciaDe: (filtros) => (usaNotaFiscal(filtros) ? REFERENCIA_NOTA : REFERENCIA_FECHAMENTO),

  periodo: { presets: ["mes", "mes_anterior", "custom"], padrao: "mes_anterior", maxDias: 366 },

  filtros: [
    {
      chave: "base",
      rotulo: "Base da comissão",
      todasRotulo: "Escolha a base",
      opcoes: [
        { valor: "COM_FRETE", rotulo: ROTULO_BASE.COM_FRETE },
        { valor: "SEM_FRETE", rotulo: ROTULO_BASE.SEM_FRETE }
      ]
    },
    {
      chave: CHAVE_DATA_USADA,
      rotulo: "Data usada",
      todasRotulo: rotuloDataUsada(false),
      opcoes: [{ valor: DATA_NOTA_FISCAL, rotulo: rotuloDataUsada(true) }]
    }
  ],
  notaDosFiltros: (f) =>
    ehBaseComissao(f.base)
      ? `Comissão calculada sobre as vendas ${ROTULO_BASE[f.base].toLowerCase()}.`
      : "Base da comissão ainda não escolhida.",

  colunas: [
    { id: "vendedor", titulo: "Vendedor", tipo: "texto" },
    { id: "periodo", titulo: "Período", tipo: "texto" },
    { id: "com_frete", titulo: "Vendas com frete", tipo: "moeda" },
    { id: "sem_frete", titulo: "Vendas sem frete", tipo: "moeda" },
    { id: "percentual", titulo: "% da comissão", tipo: "percentual" },
    { id: "qtd_pedidos", titulo: "Qtd de pedidos", tipo: "inteiro" },
    { id: "ticket_medio", titulo: "Ticket médio", tipo: "moeda" },
    { id: "comissao", titulo: "Valor da comissão", tipo: "moeda" }
  ],
  ordenacaoPadrao: { coluna: "com_frete", direcao: "desc" },

  consultar,
  normalizar,
  pdf: {
    nomeArquivo: ({ inicio, fim, filtros }) =>
      `pagamento-comissao${usaNotaFiscal(filtros) ? "_emissao-nota" : ""}_${inicio}_a_${fim}.pdf`,
    montar: montarPdf
  }
};
