import type { SupabaseClient } from "@supabase/supabase-js";
import { formatCurrency } from "@/lib/formatters/currency";
import { formatDataCivil } from "@/lib/formatters/date";
import { lerPorIds, lerTodas, type ConsultaPaginavel } from "@/lib/supabase/ler-todas";
import { idEmpresaDoPdf } from "@/features/orcamentos/lib/empresa-pdf";
import {
  cobrancaEhRetrabalho,
  FORMA_RETRABALHO,
  MOTIVO_COPIA_RETRABALHO,
  retrabalhoConfirmadoParaLista
} from "@/lib/retrabalho";
import { carregarVendedores, OPCOES_EMPRESA } from "../lib/opcoes";
import type {
  ColunaDef,
  ConsultaRelatorio,
  LinhaRelatorio,
  ModeloPdf,
  RelatorioDef,
  ResultadoRelatorio,
  ResumoRelatorio
} from "../types";

/**
 * Retrabalhos (08/12/2026) — os pedidos refeitos de cortesia, pela data de criação do retrabalho.
 *
 * Retrabalho é a regra de `src/lib/retrabalho.ts`: pedido com `motivo_copia = RETRABALHO` (Duplicar
 * proposta → Retrabalho) ou com cobrança E-Retrabalho viva. Pedido cancelado entra quando teve o
 * motivo ou qualquer E-Retrabalho (a cobrança morre junto com ele), mas só na lista e só com o filtro
 * Incluir cancelados: nunca no resumo, nos cards nem no total.
 *
 * E-Retrabalho conferido = cobranças E-Retrabalho vivas, confirmadas, PAID ou A_VENCER (a mesma conta
 * da lista Retrabalhos da Conferência e do quadro do Dashboard). Diferença = total do pedido menos o
 * conferido: positiva falta cortesia, negativa a cortesia passou do total.
 *
 * Só lê (sessão de quem abriu), sem função nova no banco. Não muda Vendas, Comissão, Curva ABC nem
 * Dashboard: eles continuam tirando o retrabalho do faturamento como antes.
 */

type Proposta = {
  id_int: number;
  created_at: string;
  cliente: string | null;
  vendedor: string | null;
  empresa: string | null;
  status_interno: string | null;
  valor_total: number | string | null;
  motivo_copia: string | null;
  id_int_origem_copia: number | null;
};
type Cobranca = { id: number; id_int: number | null; tipo_cobranca: string | null; status: string | null; confirmado: boolean | null; valor: number | string | null };
type Item = { id: number; id_int: number; nome_produto: string | null; qtd: number | string | null; valor_sub_total: number | string | null };
type Expedicao = { id: number; id_int: number; data_despacho: string | null };

type Dados = {
  propostas: Proposta[];
  cobrancas: Cobranca[];
  itens: Item[];
  expedicoes: Expedicao[];
  vendedores: Record<string, string>;
  inicio: string;
  fim: string;
  filtros: Record<string, string>;
};

const COLUNAS_PROPOSTA =
  "id_int,created_at,cliente,vendedor,empresa,status_interno,valor_total,motivo_copia,id_int_origem_copia";
const STATUS_CANCELADO = "CANCELADO";
const SEM_VINCULO = "— sem vínculo (anterior a 19/10)";
const NOME_EMPRESA: Record<number, string> = Object.fromEntries(OPCOES_EMPRESA.map((o) => [Number(o.valor), o.rotulo]));

const numero = (v: unknown) => {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
};
const centavos = (v: number) => Math.round(v * 100) / 100;
const normalizar = (s: unknown) => String(s ?? "").trim().toUpperCase();
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** Dia civil em São Paulo de um instante do banco. */
export function diaEmSaoPaulo(instante: string | null | undefined): string {
  if (!instante) return "";
  const d = new Date(instante);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
}

function somarDias(dia: string, dias: number) {
  const d = new Date(`${dia}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/** "falta R$ 10,00", "a mais R$ 5,00" ou "—" (sem diferença). */
export function textoDaDiferenca(valor: number): string {
  const v = centavos(valor);
  if (v === 0) return "—";
  return v > 0 ? `falta ${formatCurrency(v)}` : `a mais ${formatCurrency(-v)}`;
}

async function consultar(supabase: SupabaseClient, { inicio, fim, filtros }: ConsultaRelatorio) {
  // Um dia de folga de cada lado; o corte exato (dia em São Paulo) fica em `normalizar`.
  const de = `${somarDias(inicio, -1)}T00:00:00Z`;
  const ate = `${somarDias(fim, 2)}T00:00:00Z`;

  // Todas as cobranças E-Retrabalho, vivas ou não (são poucas): elas dizem quais pedidos antigos são retrabalho.
  const cobrancas = await lerTodas<Cobranca>(
    () =>
      supabase
        .from("pagamentos_v2")
        .select("id,id_int,tipo_cobranca,status,confirmado,valor")
        .ilike("tipo_cobranca", FORMA_RETRABALHO) as unknown as ConsultaPaginavel<Cobranca>,
    { chave: "id" }
  );
  if (!cobrancas.completo) return { data: null, error: cobrancas.error ?? { message: "leitura incompleta das cobranças" } };

  const pelaCobranca = [...new Set(cobrancas.data.map((c) => Number(c.id_int)).filter((id) => id > 0))];
  const [pelMotivo, pelasCobrancas] = await Promise.all([
    lerTodas<Proposta>(
      () =>
        supabase
          .from("propostas")
          .select(COLUNAS_PROPOSTA)
          .ilike("motivo_copia", MOTIVO_COPIA_RETRABALHO)
          .gte("created_at", de)
          .lt("created_at", ate) as unknown as ConsultaPaginavel<Proposta>,
      { chave: "id_int" }
    ),
    lerPorIds<Proposta, number>(
      pelaCobranca,
      (lote) =>
        supabase
          .from("propostas")
          .select(COLUNAS_PROPOSTA)
          .in("id_int", lote)
          .gte("created_at", de)
          .lt("created_at", ate) as unknown as ConsultaPaginavel<Proposta>,
      { chave: "id_int" }
    )
  ]);
  if (!pelMotivo.completo) return { data: null, error: pelMotivo.error ?? { message: "leitura incompleta dos pedidos" } };
  if (!pelasCobrancas.completo) return { data: null, error: pelasCobrancas.error ?? { message: "leitura incompleta dos pedidos" } };

  const porId = new Map<number, Proposta>();
  for (const p of [...pelMotivo.data, ...pelasCobrancas.data]) porId.set(Number(p.id_int), p);
  const propostas = [...porId.values()];
  const ids = propostas.map((p) => Number(p.id_int));

  const [itens, expedicoes] = await Promise.all([
    lerPorIds<Item, number>(
      ids,
      (lote) =>
        supabase.from("produtos_proposta").select("id,id_int,nome_produto,qtd,valor_sub_total").in("id_int", lote) as unknown as ConsultaPaginavel<Item>,
      { chave: "id" }
    ),
    lerPorIds<Expedicao, number>(
      ids,
      (lote) => supabase.from("expedicoes").select("id,id_int,data_despacho").in("id_int", lote) as unknown as ConsultaPaginavel<Expedicao>,
      { chave: "id" }
    )
  ]);
  if (!itens.completo) return { data: null, error: itens.error ?? { message: "leitura incompleta dos produtos" } };
  if (!expedicoes.completo) return { data: null, error: expedicoes.error ?? { message: "leitura incompleta dos despachos" } };

  // Vendedor dono: o mesmo nome do relatório Vendas (e-mail do atendente vira o nome comercial).
  const vendedores: Record<string, string> = {};
  const brutos = [...new Set(propostas.map((p) => String(p.vendedor ?? "").trim()).filter(Boolean))];
  const respostas = await Promise.all(
    brutos.map(async (bruto) =>
      bruto.includes("@") ? { bruto, r: await supabase.rpc("vendedor_nome_do_atendente", { p_atendente: bruto }) } : { bruto, r: null }
    )
  );
  for (const { bruto, r } of respostas) {
    if (r?.error) return { data: null, error: r.error };
    vendedores[bruto] = String(r?.data ?? bruto).trim() || bruto;
  }

  const data: Dados = {
    propostas,
    cobrancas: cobrancas.data,
    itens: itens.data,
    expedicoes: expedicoes.data,
    vendedores,
    inicio,
    fim,
    filtros
  };
  return { data, error: null };
}

type Retrabalho = {
  id: number;
  dia: string;
  original: number | null;
  cliente: string;
  vendedor: string;
  idEmpresa: number | null;
  empresa: string;
  produtos: { nome: string; qtd: number; valor: number }[];
  total: number;
  conferido: number;
  diferenca: number;
  status: string;
  despacho: string | null;
  cancelado: boolean;
};

const COLUNAS_RESUMO = (titulo: string): ColunaDef[] => [
  { id: "nome", titulo, tipo: "texto" },
  { id: "quantidade", titulo: "Retrabalhos", tipo: "inteiro" },
  { id: "total", titulo: "Valor total", tipo: "moeda" },
  { id: "conferido", titulo: "E-Retrabalho conferido", tipo: "moeda" }
];

function montarResumo(
  titulo: string,
  [rotulo, rotuloPlural]: [string, string],
  retrabalhos: Retrabalho[],
  partes: (r: Retrabalho) => { nome: string; peso: number; qtd?: number }[],
  comQuantidadeDeItens = false
): ResumoRelatorio {
  const grupos = new Map<string, { quantidade: number; itens: number; total: number; conferido: number }>();
  for (const r of retrabalhos) {
    for (const parte of partes(r)) {
      const g = grupos.get(parte.nome) ?? { quantidade: 0, itens: 0, total: 0, conferido: 0 };
      g.quantidade += 1;
      g.itens += parte.qtd ?? 0;
      g.total += r.total * parte.peso;
      g.conferido += r.conferido * parte.peso;
      grupos.set(parte.nome, g);
    }
  }
  const linhas: LinhaRelatorio[] = [...grupos.entries()]
    .map(([nome, g]) => ({
      nome,
      quantidade: g.quantidade,
      ...(comQuantidadeDeItens ? { itens: g.itens } : {}),
      total: centavos(g.total),
      conferido: centavos(g.conferido)
    }))
    .sort((a, b) => Number(b.total) - Number(a.total) || String(a.nome).localeCompare(String(b.nome), "pt-BR"));
  const colunas = COLUNAS_RESUMO(rotulo);
  if (comQuantidadeDeItens) colunas.splice(2, 0, { id: "itens", titulo: "Quantidade", tipo: "inteiro" });
  return {
    titulo,
    colunas,
    linhas,
    total: {
      nome: plural(linhas.length, rotulo.toLowerCase(), rotuloPlural),
      quantidade: comQuantidadeDeItens ? null : retrabalhos.length,
      ...(comQuantidadeDeItens ? { itens: linhas.reduce((s, l) => s + Number(l.itens), 0) } : {}),
      total: centavos(retrabalhos.reduce((s, r) => s + r.total, 0)),
      conferido: centavos(retrabalhos.reduce((s, r) => s + r.conferido, 0))
    }
  };
}

/** Itens do mesmo produto (lotes, artes) viram uma linha com a quantidade somada, na ordem do pedido. */
function juntarPorNome(itens: Item[]) {
  const porNome = new Map<string, { nome: string; qtd: number; valor: number }>();
  for (const i of [...itens].sort((a, b) => a.id - b.id)) {
    const nome = String(i.nome_produto ?? "").trim() || "Sem nome";
    const atual = porNome.get(nome) ?? { nome, qtd: 0, valor: 0 };
    atual.qtd += numero(i.qtd);
    atual.valor += numero(i.valor_sub_total);
    porNome.set(nome, atual);
  }
  return [...porNome.values()];
}

/** Peso de cada produto no pedido: a parte do valor dos itens (ou igual, se não houver valor). */
function partesPorProduto(r: Retrabalho) {
  if (r.produtos.length === 0) return [{ nome: "Sem produto", peso: 1, qtd: 0 }];
  const soma = r.produtos.reduce((s, p) => s + Math.max(p.valor, 0), 0);
  return r.produtos.map((p) => ({
    nome: p.nome,
    peso: soma > 0 ? Math.max(p.valor, 0) / soma : 1 / r.produtos.length,
    qtd: p.qtd
  }));
}

export function normalizarRetrabalhos(resposta: unknown): ResultadoRelatorio {
  const { propostas = [], cobrancas = [], itens = [], expedicoes = [], vendedores = {}, inicio = "", fim = "", filtros = {} } =
    (resposta ?? {}) as Partial<Dados>;

  const cobrancasDe = new Map<number, Cobranca[]>();
  for (const c of cobrancas) {
    const id = Number(c.id_int);
    cobrancasDe.set(id, [...(cobrancasDe.get(id) ?? []), c]);
  }
  const itensDe = new Map<number, Item[]>();
  for (const i of itens) itensDe.set(Number(i.id_int), [...(itensDe.get(Number(i.id_int)) ?? []), i]);
  const despachoDe = new Map<number, string>();
  for (const e of expedicoes) {
    if (!e.data_despacho) continue;
    const atual = despachoDe.get(Number(e.id_int));
    if (!atual || e.data_despacho > atual) despachoDe.set(Number(e.id_int), e.data_despacho);
  }

  const todos: Retrabalho[] = [];
  for (const p of propostas) {
    const id = Number(p.id_int);
    const dia = diaEmSaoPaulo(p.created_at);
    if (!dia || (inicio && dia < inicio) || (fim && dia > fim)) continue;
    const cobs = cobrancasDe.get(id) ?? [];
    const cancelado = normalizar(p.status_interno) === STATUS_CANCELADO;
    const peloMotivo = normalizar(p.motivo_copia) === MOTIVO_COPIA_RETRABALHO;
    // Ativo: o motivo ou uma E-Retrabalho viva. Cancelado: o motivo ou qualquer E-Retrabalho.
    if (!peloMotivo && !(cancelado ? cobs.length > 0 : cobs.some(cobrancaEhRetrabalho))) continue;

    const idEmpresa = idEmpresaDoPdf(p.empresa);
    const total = centavos(numero(p.valor_total));
    const conferido = centavos(cobs.filter(retrabalhoConfirmadoParaLista).reduce((s, c) => s + numero(c.valor), 0));
    const bruto = String(p.vendedor ?? "").trim();
    const original = Number(p.id_int_origem_copia);
    todos.push({
      id,
      dia,
      original: Number.isInteger(original) && original > 0 ? original : null,
      cliente: String(p.cliente ?? "").trim() || "Sem cliente",
      vendedor: (bruto && vendedores[bruto]) || bruto || "Não informado",
      idEmpresa,
      empresa: idEmpresa ? NOME_EMPRESA[idEmpresa] : "Não informada",
      produtos: juntarPorNome(itensDe.get(id) ?? []),
      total,
      conferido,
      diferenca: centavos(total - conferido),
      status: String(p.status_interno ?? "").trim() || "—",
      despacho: despachoDe.get(id) ?? null,
      cancelado
    });
  }

  const filtrados = todos
    .filter((r) => !filtros.empresa || String(r.idEmpresa ?? "") === filtros.empresa)
    .filter((r) => !filtros.vendedor || r.vendedor === filtros.vendedor)
    .filter((r) => filtros.diferenca !== "SIM" || r.diferenca !== 0)
    .sort((a, b) => b.dia.localeCompare(a.dia) || b.id - a.id);
  const ativos = filtrados.filter((r) => !r.cancelado);
  const listados = filtros.cancelados === "SIM" ? filtrados : ativos;
  const cancelados = listados.length - ativos.length;

  const linhas: LinhaRelatorio[] = listados.map((r) => ({
    retrabalho: r.id,
    original: r.original ? `#${r.original}` : SEM_VINCULO,
    cliente: r.cliente,
    vendedor: r.vendedor,
    empresa: r.empresa,
    data: r.dia,
    produtos: r.produtos.length ? r.produtos.map((p) => `${p.nome} × ${p.qtd.toLocaleString("pt-BR")}`).join("; ") : "—",
    total: r.total,
    conferido: r.conferido,
    diferenca: r.diferenca,
    status: r.status,
    despacho: r.despacho ? diaEmSaoPaulo(r.despacho) : null
  }));

  const total = centavos(ativos.reduce((s, r) => s + r.total, 0));
  const conferido = centavos(ativos.reduce((s, r) => s + r.conferido, 0));
  const falta = centavos(ativos.reduce((s, r) => s + Math.max(r.diferenca, 0), 0));
  const aMais = centavos(ativos.reduce((s, r) => s + Math.max(-r.diferenca, 0), 0));
  const comDiferenca = ativos.filter((r) => r.diferenca !== 0).length;
  const semVinculo = ativos.filter((r) => !r.original).length;

  const avisos: string[] = [];
  if (semVinculo > 0) {
    avisos.push(
      `${plural(semVinculo, "retrabalho não tem", "retrabalhos não têm")} o pedido original: ${semVinculo === 1 ? "é anterior" : "são anteriores"} a 19/10/2026, quando o Duplicar passou a gravar o vínculo, e ${semVinculo === 1 ? "é reconhecido" : "são reconhecidos"} só pela cobrança E-Retrabalho.`
    );
  }
  if (cancelados > 0) avisos.push(`${plural(cancelados, "retrabalho cancelado aparece", "retrabalhos cancelados aparecem")} na lista, fora do resumo, dos cards e do total.`);

  return {
    linhas,
    total: {
      retrabalho: plural(ativos.length, "retrabalho", "retrabalhos"),
      total,
      conferido,
      diferenca: [falta ? `falta ${formatCurrency(falta)}` : "", aMais ? `a mais ${formatCurrency(aMais)}` : ""].filter(Boolean).join(" · ") || "—"
    },
    cards: [
      { titulo: "Retrabalhos", valor: String(ativos.length), descricao: "Criados no período, sem os cancelados.", tom: "info" },
      { titulo: "Valor total", valor: formatCurrency(total), descricao: "Soma do total dos pedidos de retrabalho.", tom: "neutral" },
      { titulo: "E-Retrabalho conferido", valor: formatCurrency(conferido), descricao: "Cortesia confirmada (E-Retrabalho paga ou a vencer).", tom: "success" },
      {
        titulo: "Com diferença",
        valor: String(comDiferenca),
        descricao: comDiferenca
          ? [falta ? `Falta ${formatCurrency(falta)}` : "", aMais ? `a mais ${formatCurrency(aMais)}` : ""].filter(Boolean).join("; ") + "."
          : "A cortesia cobre o total de todos.",
        tom: comDiferenca ? "danger" : "neutral"
      }
    ],
    avisos,
    resumos: ativos.length
      ? [
          montarResumo("Por empresa", ["Empresa", "empresas"], ativos, (r) => [{ nome: r.empresa, peso: 1 }]),
          montarResumo("Por vendedor dono", ["Vendedor", "vendedores"], ativos, (r) => [{ nome: r.vendedor, peso: 1 }]),
          montarResumo("Por cliente", ["Cliente", "clientes"], ativos, (r) => [{ nome: r.cliente, peso: 1 }]),
          montarResumo("Por produto", ["Produto", "produtos"], ativos, partesPorProduto, true)
        ]
      : []
  };
}

const CRITERIO =
  "Entra o pedido criado no período (data de criação) pelo Duplicar proposta → Retrabalho ou com cobrança E-Retrabalho. E-Retrabalho conferido é a cortesia confirmada, paga ou a vencer; a diferença é o total do pedido menos esse valor. Retrabalho cancelado fica fora do resumo e só aparece na lista com Incluir cancelados. No resumo por produto, o pedido com mais de um produto reparte o total e o conferido pelo valor de cada item. Retrabalho é cortesia: continua fora de Vendas, Comissão, Curva ABC e Dashboard.";

function montarPdf(r: ResultadoRelatorio, ctx: Parameters<NonNullable<RelatorioDef["pdf"]>["montar"]>[1]): ModeloPdf {
  const moeda = (v: unknown) => (v === null || v === undefined || v === "" ? "—" : typeof v === "number" ? formatCurrency(v) : String(v));
  const texto = (v: unknown) => (v === null || v === undefined || v === "" ? "—" : String(v));
  const secoesResumo = (r.resumos ?? []).map((s) => ({
    titulo: s.titulo,
    quebra: "inteira" as const,
    colunas: s.colunas.map((c, i) => ({
      titulo: c.titulo,
      largura: i === 0 ? 5 : 2,
      alinhamento: i === 0 ? ("left" as const) : ("right" as const)
    })),
    linhas: s.linhas.map((l) => s.colunas.map((c) => (c.tipo === "moeda" ? moeda(l[c.id]) : texto(l[c.id])))),
    linhaTotal: s.colunas.map((c, i) => (i === 0 ? "Total" : c.tipo === "moeda" ? moeda(s.total[c.id]) : s.total[c.id] == null ? "" : texto(s.total[c.id])))
  }));
  return {
    titulo: "Retrabalhos",
    empresa: ctx.empresa,
    periodo: `${formatDataCivil(ctx.consulta.inicio)} a ${formatDataCivil(ctx.consulta.fim)} (data de criação do retrabalho)`,
    filtros: ctx.filtros,
    criterio: CRITERIO.replace("→", ">"),
    secoes: [
      ...secoesResumo,
      {
        titulo: "Lista",
        quebra: "nova_pagina",
        nota: r.avisos?.join(" ") || undefined,
        colunas: [
          { titulo: "Retrab. / Original", largura: 2.2 },
          { titulo: "Criado", largura: 1.6 },
          { titulo: "Cliente / Produtos", largura: 5.5 },
          { titulo: "Vendedor", largura: 2.2 },
          { titulo: "Total", largura: 1.8, alinhamento: "right" },
          { titulo: "Conferido", largura: 1.8, alinhamento: "right" },
          { titulo: "Diferença", largura: 2.2, alinhamento: "right" },
          { titulo: "Status / Despacho", largura: 2.2 }
        ],
        linhas: r.linhas.map((l) => [
          `#${l.retrabalho}\n${l.original}`,
          formatDataCivil(String(l.data)),
          `${texto(l.cliente)}\n${texto(l.produtos)}`,
          texto(l.vendedor),
          moeda(l.total),
          moeda(l.conferido),
          textoDaDiferenca(Number(l.diferenca)),
          `${texto(l.status)}\n${l.despacho ? formatDataCivil(String(l.despacho)) : "sem despacho"}`
        ]),
        linhaTotal: [texto(r.total.retrabalho), "", "", "", moeda(r.total.total), moeda(r.total.conferido), texto(r.total.diferenca), ""]
      }
    ],
    resumo: r.cards.map((c, i) => ({ rotulo: c.titulo, valor: c.valor, destaque: i === 2 })),
    geradoEm: ctx.geradoEm,
    geradoPor: ctx.geradoPor
  };
}

export const retrabalhos: RelatorioDef = {
  slug: "retrabalhos",
  area: "vendas",
  titulo: "Retrabalhos",
  descricao: "Pedidos refeitos de cortesia: de quem, de quê, quanto e se o E-Retrabalho cobre o total.",
  permissao: "relatorios.retrabalhos",

  dataReferencia: { rotulo: "Data de criação do retrabalho", criterio: CRITERIO },
  periodo: { presets: ["hoje", "mes", "mes_anterior", "custom"], padrao: "mes", maxDias: 366 },

  filtros: [
    { chave: "empresa", rotulo: "Empresa", todasRotulo: "Todas as empresas", opcoes: OPCOES_EMPRESA },
    { chave: "vendedor", rotulo: "Vendedor", todasRotulo: "Todos os vendedores", carregarOpcoes: carregarVendedores },
    {
      chave: "diferenca",
      rotulo: "Diferença",
      todasRotulo: "Com e sem diferença",
      opcoes: [{ valor: "SIM", rotulo: "Só com diferença" }]
    },
    {
      chave: "cancelados",
      rotulo: "Cancelados",
      todasRotulo: "Sem os cancelados",
      opcoes: [{ valor: "SIM", rotulo: "Incluir cancelados" }]
    }
  ],

  colunas: [
    { id: "retrabalho", titulo: "Retrabalho", tipo: "inteiro", alinhamento: "left" },
    { id: "original", titulo: "Pedido original", tipo: "texto" },
    { id: "cliente", titulo: "Cliente", tipo: "texto" },
    { id: "vendedor", titulo: "Vendedor dono", tipo: "texto" },
    { id: "empresa", titulo: "Empresa", tipo: "texto" },
    { id: "data", titulo: "Criado em", tipo: "data" },
    { id: "produtos", titulo: "Produtos e quantidades", tipo: "texto" },
    { id: "total", titulo: "Total do pedido", tipo: "moeda" },
    { id: "conferido", titulo: "E-Retrabalho conferido", tipo: "moeda" },
    { id: "diferenca", titulo: "Diferença", tipo: "moeda", formatar: textoDaDiferenca, realce: (v) => centavos(v) !== 0 },
    { id: "status", titulo: "Status atual", tipo: "texto" },
    { id: "despacho", titulo: "Despacho", tipo: "data" }
  ],
  ordenacaoPadrao: { coluna: "data", direcao: "desc" },

  consultar,
  normalizar: normalizarRetrabalhos,
  pdf: {
    nomeArquivo: ({ inicio, fim }) => `retrabalhos_${inicio}_a_${fim}.pdf`,
    montar: montarPdf
  }
};
