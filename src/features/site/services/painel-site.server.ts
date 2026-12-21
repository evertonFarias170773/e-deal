/**
 * Painel do cliente do site (05/12/2026): resumo, detalhe e nota fiscal.
 * SÓ LEITURA. Contrato em docs/api/site-conta.md (seção 8).
 *
 * ESCOPO (a mesma regra de "meus orçamentos"): a proposta é da conta quando o
 * `id_cliente` dela está entre os clientes ligados ao e-mail da sessão, ou quando
 * a própria conta a criou pelo site (site_cliente_propostas). Fora disso: 403,
 * sem dizer se a proposta existe.
 *
 * FONTES, as mesmas do Vibe e do portal do parceiro (link_cliente_*):
 *   etapa ........ propostas.status_interno (lib/painel-site)
 *   itens ........ produtos_proposta + produtos_proposta_variacao/variacoes
 *   frete ........ propostas (modalidade, valor), cotacao_frete escolhida (prazo, serviço)
 *   rastreio ..... expedicoes > propostas_os (precedência de rastreio-lista.service)
 *   pagamentos ... pagamentos_v2 (sem cancelado/estornado/recusado); saldo pela
 *                  área do cliente /p/ (montarSituacaoAreaCliente)
 *   notas ........ notas_fiscais / notas_servico AUTORIZADA, produção, não cancelada
 *                  (filtro de link_cliente_notas_fiscais); arquivo no bucket privado
 *                  nfe-documentos, entregue por esta rota, nunca por link do Storage
 *   arte ......... pedidos_links_cliente.link ativo (o mesmo do botão da lista)
 *
 * NUNCA SAI: custo, margem, comissão, observações (obs_*), chat, vendedor,
 * dados do pagador/faturado, PIX copia-e-cola.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { ehTipoDevolucao, ehTipoRemessa } from "@/lib/fiscal/tipo-nota";
import { calcularSituacaoQuitacaoProposta } from "@/features/cobrancas/services/conferencia-financeira.service";
import { areaClienteFlagAtiva, derivarTokenAreaCliente, montarSituacaoAreaCliente } from "@/features/area-cliente/services/area-cliente.server";
import { despachoEhCorreios } from "@/features/expedicao/lib/conhecimento";
import { normalizarTipoFrete } from "@/features/expedicao/lib/tipo-frete";
import { lerArquivoDaNotaDaProposta, type ArquivoDaNotaLido } from "@/features/site/services/nota-site.server";
import {
  COBRANCA_IGNORADA,
  etapaDoStatus,
  formaDoPagamento,
  linkDeRastreio,
  modalidadeDoFrete,
  RESUMO_TAMANHO_LISTA,
  situacaoDoPagamento,
  STATUS_DO_GRUPO,
  STATUS_POR_ETAPA,
  type Etapa
} from "@/features/site/lib/painel-site";
import { clientesLigados, idsDosClientesDoEmail, type ClienteLigado, type SessaoSite } from "@/features/site/services/conta-site.server";

const URL_PAGAMENTO = (process.env.AREA_CLIENTE_URL_BASE || "https://vibe.ai-ideal.com.br").replace(/\/+$/, "");

const reais = (v: unknown) => Math.round((Number(v) || 0) * 100) / 100;
const hojeSP = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());

// ── Escopo ────────────────────────────────────────────────────────────────

export type Escopo = { ligados: Set<number>; criadas: Set<number> };

export async function escopoDaConta(service: SupabaseClient, sessao: SessaoSite): Promise<Escopo> {
  const ids = await idsDosClientesDoEmail(service, sessao.email);
  const { data, error } = await service.from("site_cliente_propostas").select("id_int").eq("id_conta", sessao.id_conta);
  if (error) throw new Error(`falha ao ler os orcamentos do site: ${error.message}`);
  return { ligados: new Set(ids), criadas: new Set((data ?? []).map((r) => Number(r.id_int))) };
}

/** Condição PostgREST do escopo, ou null quando a conta não enxerga nada. */
function condicaoDoEscopo(e: Escopo): string | null {
  const partes = [
    ...(e.ligados.size ? [`id_cliente.in.(${[...e.ligados].join(",")})`] : []),
    ...(e.criadas.size ? [`id_int.in.(${[...e.criadas].join(",")})`] : [])
  ];
  return partes.length ? partes.join(",") : null;
}

/** TRAVA: a proposta está no escopo? (reconferido em cada linha, além do filtro da consulta) */
export function propostaNoEscopo(e: Escopo, p: { id_int: unknown; id_cliente: unknown }): boolean {
  return e.ligados.has(Number(p.id_cliente)) || e.criadas.has(Number(p.id_int));
}

function linkDePagamento(numero: number, isAvulso: unknown): string | null {
  if (!areaClienteFlagAtiva() || isAvulso === true) return null;
  const token = derivarTokenAreaCliente(numero);
  return token ? `${URL_PAGAMENTO}/p/${token}` : null;
}

// ── Rastreio (mesma precedência de rastreio-lista.service) ─────────────────

export type Rastreio = {
  codigo: string;
  transportadora: string | null;
  link: string | null;
  enviado_em: string | null;
  entregue_em: string | null;
  ultimo_evento: string | null;
  ultimo_evento_em: string | null;
};

async function rastreiosDe(service: SupabaseClient, numeros: number[]): Promise<Map<number, Rastreio>> {
  const saida = new Map<number, Rastreio>();
  if (numeros.length === 0) return saida;
  const [exp, os] = await Promise.all([
    service
      .from("expedicoes")
      .select(
        "id_int, tipo_frete, transportadora_nome, codigo_rastreamento, correios_codigo_objeto, correios_id_prepostagem, data_despacho, data_entrega, correios_ultimo_evento, correios_ultimo_evento_em, updated_at"
      )
      .in("id_int", numeros)
      .order("updated_at", { ascending: true }),
    service.from("propostas_os").select("id_int, codigo_rastreamento").in("id_int", numeros)
  ]);
  if (exp.error) throw new Error(`falha ao ler expedicoes: ${exp.error.message}`);
  if (os.error) throw new Error(`falha ao ler propostas_os: ${os.error.message}`);

  for (const l of os.data ?? []) {
    const codigo = String(l.codigo_rastreamento ?? "").trim();
    if (!codigo) continue;
    saida.set(Number(l.id_int), {
      codigo,
      transportadora: null,
      link: linkDeRastreio(codigo.toUpperCase(), despachoEhCorreios({ tipoFrete: null, codigo })),
      enviado_em: null,
      entregue_em: null,
      ultimo_evento: null,
      ultimo_evento_em: null
    });
  }
  // Expedição por último: é a fonte mais forte e sobrescreve a OS antiga.
  for (const l of exp.data ?? []) {
    const objeto = String(l.correios_codigo_objeto ?? "").trim();
    const codigo = String(l.codigo_rastreamento ?? "").trim() || objeto;
    if (!codigo) continue;
    const tipo = String(l.tipo_frete ?? "").trim() ? normalizarTipoFrete(l.tipo_frete as string | null) : null;
    const ehCorreios = despachoEhCorreios({
      tipoFrete: tipo,
      correiosIdPrepostagem: l.correios_id_prepostagem as string | null,
      correiosCodigoObjeto: objeto || null,
      codigo
    });
    saida.set(Number(l.id_int), {
      codigo,
      transportadora: String(l.transportadora_nome ?? "").trim() || null,
      link: linkDeRastreio(codigo.toUpperCase(), ehCorreios),
      enviado_em: (l.data_despacho as string | null) ?? null,
      entregue_em: (l.data_entrega as string | null) ?? null,
      ultimo_evento: String(l.correios_ultimo_evento ?? "").trim() || null,
      ultimo_evento_em: (l.correios_ultimo_evento_em as string | null) ?? null
    });
  }
  return saida;
}

// ── Resumo ────────────────────────────────────────────────────────────────

export type CartaoResumo = {
  numero: number;
  data: string;
  id_cliente: number;
  etapa: Etapa;
  total: number;
  /** Só em "a pagar": quanto falta, pela mesma conta da trava de quitação. */
  a_pagar?: number;
  link_pagamento?: string | null;
  rastreio?: Rastreio | null;
};

export type Resumo = {
  clientes: ClienteLigado[];
  contagens: { a_pagar: number; em_producao: number; enviados: number; entregues: number; cancelados: number };
  a_pagar: CartaoResumo[];
  em_producao: CartaoResumo[];
  enviados: CartaoResumo[];
  entregues_recentes: CartaoResumo[];
};

const STATUS_EM_PRODUCAO = [...STATUS_POR_ETAPA.AGUARDANDO_ARTE, ...STATUS_POR_ETAPA.EM_PRODUCAO, ...STATUS_POR_ETAPA.PRONTO_RETIRADA];

type LinhaProposta = { id_int: number; created_at: string; status_interno: string | null; valor_total: number | null; id_cliente: number; is_avulso: boolean | null };

export async function resumoDaConta(service: SupabaseClient, sessao: SessaoSite): Promise<Resumo> {
  const escopo = await escopoDaConta(service, sessao);
  const clientes = await clientesLigados(service, [...escopo.ligados]);
  const cond = condicaoDoEscopo(escopo);
  const vazio: Resumo = {
    clientes,
    contagens: { a_pagar: 0, em_producao: 0, enviados: 0, entregues: 0, cancelados: 0 },
    a_pagar: [],
    em_producao: [],
    enviados: [],
    entregues_recentes: []
  };
  if (!cond) return vazio;

  const contar = async (status: readonly string[]) => {
    const { count, error } = await service
      .from("propostas")
      .select("id_int", { count: "exact", head: true })
      .or(cond)
      .in("status_interno", [...status]);
    if (error) throw new Error(`falha ao contar: ${error.message}`);
    return count ?? 0;
  };
  const listar = async (status: readonly string[]) => {
    const { data, error } = await service
      .from("propostas")
      .select("id_int, created_at, status_interno, valor_total, id_cliente, is_avulso")
      .or(cond)
      .in("status_interno", [...status])
      .order("created_at", { ascending: false })
      .order("id_int", { ascending: false })
      .limit(RESUMO_TAMANHO_LISTA);
    if (error) throw new Error(`falha ao listar: ${error.message}`);
    return ((data ?? []) as LinhaProposta[]).filter((p) => propostaNoEscopo(escopo, p));
  };

  const [cAPagar, cProducao, cEnviados, cEntregues, cCancelados, lAPagar, lProducao, lEnviados, lEntregues] = await Promise.all([
    contar(STATUS_DO_GRUPO.orcamentos),
    contar(STATUS_EM_PRODUCAO),
    contar(STATUS_POR_ETAPA.ENVIADO),
    contar(STATUS_POR_ETAPA.ENTREGUE),
    contar(STATUS_DO_GRUPO.cancelados),
    listar(STATUS_DO_GRUPO.orcamentos),
    listar(STATUS_EM_PRODUCAO),
    listar(STATUS_POR_ETAPA.ENVIADO),
    listar(STATUS_POR_ETAPA.ENTREGUE)
  ]);

  const rastreios = await rastreiosDe(service, [...lEnviados, ...lEntregues].map((p) => Number(p.id_int)));
  const cartao = (p: LinhaProposta): CartaoResumo => ({
    numero: Number(p.id_int),
    data: String(p.created_at),
    id_cliente: Number(p.id_cliente),
    etapa: etapaDoStatus(p.status_interno),
    total: reais(p.valor_total)
  });

  const aPagar = await Promise.all(
    lAPagar.map(async (p) => {
      let falta: number | undefined;
      try {
        const q = await calcularSituacaoQuitacaoProposta(service, Number(p.id_int));
        falta = reais(Math.max(0, q.valorTotalProposta - q.valorQuitadoAtual));
      } catch {
        falta = undefined; // sem o saldo, o cartão sai só com o total
      }
      return { ...cartao(p), a_pagar: falta, link_pagamento: linkDePagamento(Number(p.id_int), p.is_avulso) };
    })
  );

  return {
    clientes,
    contagens: { a_pagar: cAPagar, em_producao: cProducao, enviados: cEnviados, entregues: cEntregues, cancelados: cCancelados },
    a_pagar: aPagar,
    em_producao: lProducao.map(cartao),
    enviados: lEnviados.map((p) => ({ ...cartao(p), rastreio: rastreios.get(Number(p.id_int)) ?? null })),
    entregues_recentes: lEntregues.map((p) => ({ ...cartao(p), rastreio: rastreios.get(Number(p.id_int)) ?? null }))
  };
}

// ── Detalhe ───────────────────────────────────────────────────────────────

export type ItemDetalhe = {
  ref: number | null;
  produto: string;
  descricao: string | null;
  opcoes: Array<{ grupo: string | null; opcao: string }>;
  quantidade: number;
  /** Total do item dividido pela quantidade: o fixo (preparação) já diluído. */
  unitario: number;
  total: number;
};

export type PagamentoDetalhe = {
  forma: string;
  valor: number;
  data: string | null;
  vencimento: string | null;
  situacao: string;
  situacao_codigo: string;
  /** Só para cobrança em aberto: a página do banco/boleto, como o portal do parceiro mostra. */
  link: string | null;
};

export type NotaDetalhe = {
  tipo: "NF-e" | "NF-e de remessa" | "NF-e de devolução" | "NFS-e";
  numero: string | null;
  data: string | null;
  valor: number | null;
  /** Caminhos desta API (exigem o mesmo Bearer); null quando o arquivo não foi guardado. */
  pdf: string | null;
  xml: string | null;
};

export type Detalhe = {
  numero: number;
  data: string;
  id_cliente: number;
  cliente: string | null;
  status: string | null;
  etapa: Etapa;
  criado_no_site: boolean;
  itens: ItemDetalhe[];
  frete: { modalidade: string | null; transportadora: string | null; servico: string | null; prazo: string | null; valor: number };
  rastreio: Rastreio | null;
  valores: { total: number; pago: number; a_pagar: number };
  pagamentos: PagamentoDetalhe[];
  link_pagamento: string | null;
  /** Por que não dá para pagar pelo site, quando há saldo e não há link (texto para o cliente). */
  aviso_pagamento: string | null;
  notas: NotaDetalhe[];
  link_arte: string | null;
};

export type ResultadoDetalhe = { tipo: "ok"; detalhe: Detalhe } | { tipo: "fora_do_escopo" };

const caminhoDaNota = (numero: number, ref: string, arquivo: "pdf" | "xml") =>
  `/api/v1/site/conta/orcamentos/${numero}/nota?ref=${encodeURIComponent(ref)}&arquivo=${arquivo}`;
const temArquivo = (v: unknown) => String(v ?? "").trim() !== "";

export async function detalheDaProposta(service: SupabaseClient, sessao: SessaoSite, numero: number): Promise<ResultadoDetalhe> {
  const escopo = await escopoDaConta(service, sessao);
  const { data: p, error } = await service
    .from("propostas")
    .select("id_int, created_at, status_interno, valor_total, valor_frete, frete_escolhido, modalidade_frete, id_cliente, is_avulso")
    .eq("id_int", numero)
    .maybeSingle();
  if (error) throw new Error(`falha ao ler a proposta: ${error.message}`);
  if (!p || !propostaNoEscopo(escopo, p)) return { tipo: "fora_do_escopo" };

  const [itensRes, freteRes, pagRes, nfeRes, nfseRes, arteRes, cliRes, rastreios, situacao] = await Promise.all([
    service
      .from("produtos_proposta")
      .select("id, id_produto, nome_produto, modelo_descri, qtd, valor_sub_total, status_item")
      .eq("id_int", numero)
      .order("id"),
    service.from("cotacao_frete").select("servico, prazo").eq("id_int", numero).eq("escolhido", true).order("created_at", { ascending: false }).limit(1),
    service
      .from("pagamentos_v2")
      .select("tipo_cobranca, status, confirmado, valor, vencimento, paid_at, data_confirmacao, created_at, url_cobranca")
      .eq("id_int", numero)
      .order("created_at"),
    service
      .from("notas_fiscais")
      .select("ref, numero_nf, tipo_nota, data_autorizacao, valor_total_nf, url_danfe, url_xml, created_at")
      .eq("id_int", numero)
      .eq("status", "AUTORIZADA")
      .eq("ambiente", "producao")
      .is("data_cancelamento", null),
    service
      .from("notas_servico")
      .select("ref, numero_nfse, valor_servicos, url_pdf, url_xml, created_at")
      .eq("id_int", numero)
      .eq("status", "AUTORIZADA")
      .eq("ambiente", "producao")
      .is("data_cancelamento", null),
    service.from("pedidos_links_cliente").select("link").eq("id_int", String(numero)).eq("ativo", true).limit(1),
    service.from("clientes").select("nome, fantasia").eq("id_cliente", Number(p.id_cliente)).maybeSingle(),
    rastreiosDe(service, [numero]),
    montarSituacaoAreaCliente(service, numero)
  ]);
  for (const r of [itensRes, freteRes, pagRes, nfeRes, nfseRes, arteRes, cliRes]) {
    if (r.error) throw new Error(`falha ao ler o detalhe: ${r.error.message}`);
  }

  // Itens e opções (nome do grupo pela variação; o nome da opção vem gravado no item).
  const itens = (itensRes.data ?? []).filter((i) => String(i.status_item ?? "").toUpperCase() !== "CANCELADO");
  const idsItens = itens.map((i) => Number(i.id));
  const { data: opcoesLinhas, error: erroOpcoes } = idsItens.length
    ? await service.from("produtos_proposta_variacao").select("id_produto_proposta, id_variacao, nome_variacao").in("id_produto_proposta", idsItens).order("id")
    : { data: [], error: null };
  if (erroOpcoes) throw new Error(`falha ao ler as opcoes: ${erroOpcoes.message}`);
  const idsVariacao = [...new Set((opcoesLinhas ?? []).map((o) => Number(o.id_variacao)).filter((n) => n > 0))];
  const { data: variacoes, error: erroVar } = idsVariacao.length
    ? await service.from("variacoes").select("id_variacao, nome").in("id_variacao", idsVariacao)
    : { data: [], error: null };
  if (erroVar) throw new Error(`falha ao ler as variacoes: ${erroVar.message}`);
  const nomeGrupo = new Map((variacoes ?? []).map((v) => [Number(v.id_variacao), String(v.nome ?? "").trim() || null]));
  const opcoesPorItem = new Map<number, ItemDetalhe["opcoes"]>();
  for (const o of opcoesLinhas ?? []) {
    const opcao = String(o.nome_variacao ?? "").trim();
    if (!opcao) continue;
    const lista = opcoesPorItem.get(Number(o.id_produto_proposta)) ?? [];
    lista.push({ grupo: nomeGrupo.get(Number(o.id_variacao)) ?? null, opcao });
    opcoesPorItem.set(Number(o.id_produto_proposta), lista);
  }

  const hoje = hojeSP();
  const pagamentos: PagamentoDetalhe[] = (pagRes.data ?? [])
    .filter((c) => !COBRANCA_IGNORADA.has(String(c.status ?? "").toUpperCase()))
    .map((c) => {
      const s = situacaoDoPagamento(c.status, c.confirmado, c.vencimento, hoje);
      // Vencida fica sem link: o PIX/boleto dela já não vale no banco; o
      // `link_pagamento` da proposta (/p/) é que gera uma cobrança nova.
      const aberta = s.codigo === "A_PAGAR" || s.codigo === "A_VENCER";
      const url = String(c.url_cobranca ?? "").trim();
      return {
        forma: formaDoPagamento(c.tipo_cobranca),
        valor: reais(c.valor),
        data: (c.paid_at as string | null) ?? (c.data_confirmacao as string | null) ?? (c.created_at as string | null) ?? null,
        vencimento: (c.vencimento as string | null) ?? null,
        situacao: s.rotulo,
        situacao_codigo: s.codigo,
        link: aberta && /^https:\/\/\S+$/.test(url) ? url : null
      };
    });

  const notas: NotaDetalhe[] = [
    ...(nfeRes.data ?? []).map((n) => ({
      tipo: (ehTipoRemessa(n.tipo_nota as string | null) ? "NF-e de remessa" : ehTipoDevolucao(n.tipo_nota as string | null) ? "NF-e de devolução" : "NF-e") as NotaDetalhe["tipo"],
      numero: n.numero_nf ? String(n.numero_nf) : null,
      data: (n.data_autorizacao as string | null) ?? (n.created_at as string | null) ?? null,
      valor: n.valor_total_nf == null ? null : reais(n.valor_total_nf),
      pdf: temArquivo(n.url_danfe) ? caminhoDaNota(numero, String(n.ref), "pdf") : null,
      xml: temArquivo(n.url_xml) ? caminhoDaNota(numero, String(n.ref), "xml") : null
    })),
    ...(nfseRes.data ?? []).map((n) => ({
      tipo: "NFS-e" as const,
      numero: n.numero_nfse ? String(n.numero_nfse) : null,
      data: (n.created_at as string | null) ?? null,
      valor: n.valor_servicos == null ? null : reais(n.valor_servicos),
      pdf: temArquivo(n.url_pdf) ? caminhoDaNota(numero, String(n.ref), "pdf") : null,
      xml: temArquivo(n.url_xml) ? caminhoDaNota(numero, String(n.ref), "xml") : null
    }))
  ];

  const rastreio = rastreios.get(numero) ?? null;
  const frete = (freteRes.data ?? [])[0] as { servico?: string | null; prazo?: string | null } | undefined;
  const total = situacao ? situacao.total : reais(p.valor_total);
  const pago = situacao ? situacao.pago : 0;
  const cancelado = etapaDoStatus(p.status_interno as string | null).codigo === "CANCELADO";
  // Cancelado não tem saldo a pagar para o cliente (devolução é com o atendente).
  const aPagar = cancelado ? 0 : situacao ? situacao.aPagar : reais(p.valor_total);
  const podeLink = situacao?.situacao === "AGUARDANDO_PAGAMENTO" && aPagar > 0;
  const link = podeLink ? linkDePagamento(numero, p.is_avulso) : null;
  const linkArte = String((arteRes.data ?? [])[0]?.link ?? "").trim();
  const cli = cliRes.data as { nome?: string | null; fantasia?: string | null } | null;

  return {
    tipo: "ok",
    detalhe: {
      numero,
      data: String(p.created_at),
      id_cliente: Number(p.id_cliente),
      cliente: String(cli?.fantasia ?? "").trim() || String(cli?.nome ?? "").trim() || null,
      status: (p.status_interno as string | null) ?? null,
      etapa: etapaDoStatus(p.status_interno as string | null),
      criado_no_site: escopo.criadas.has(numero),
      itens: itens.map((i) => {
        const qtd = Number(i.qtd ?? 0);
        const totalItem = reais(i.valor_sub_total);
        return {
          ref: i.id_produto == null ? null : Number(i.id_produto),
          produto: String(i.nome_produto ?? "").trim(),
          descricao: String(i.modelo_descri ?? "").trim() || null,
          opcoes: opcoesPorItem.get(Number(i.id)) ?? [],
          quantidade: qtd,
          unitario: qtd > 0 ? Math.round((totalItem / qtd) * 10000) / 10000 : totalItem,
          total: totalItem
        };
      }),
      frete: {
        modalidade: modalidadeDoFrete(p.modalidade_frete as string | null),
        transportadora: rastreio?.transportadora ?? (String(p.frete_escolhido ?? "").trim() || null),
        servico: String(frete?.servico ?? "").trim() || null,
        prazo: String(frete?.prazo ?? "").trim() || null,
        valor: reais(p.valor_frete)
      },
      rastreio,
      valores: { total, pago, a_pagar: aPagar },
      pagamentos,
      link_pagamento: link,
      aviso_pagamento: aPagar > 0 && !link && situacao?.motivoBloqueio ? situacao.motivoBloqueio : null,
      notas,
      link_arte: /^https:\/\/\S+$/.test(linkArte) ? linkArte : null
    }
  };
}

// ── Arquivo da nota ───────────────────────────────────────────────────────

export type ResultadoArquivo = ArquivoDaNotaLido | { tipo: "fora_do_escopo" };

/**
 * PDF ou XML de uma nota DESTA proposta: primeiro o escopo da sessão (403 fora
 * dele), depois a leitura em nota-site.server (nota relida por ref + pedido,
 * caminho montado no servidor, arquivo entregue por aqui).
 */
export async function arquivoDaNota(
  service: SupabaseClient,
  sessao: SessaoSite,
  numero: number,
  ref: string,
  arquivo: "pdf" | "xml"
): Promise<ResultadoArquivo> {
  const escopo = await escopoDaConta(service, sessao);
  const { data: p, error } = await service.from("propostas").select("id_int, id_cliente").eq("id_int", numero).maybeSingle();
  if (error) throw new Error(`falha ao ler a proposta: ${error.message}`);
  if (!p || !propostaNoEscopo(escopo, p)) return { tipo: "fora_do_escopo" };
  return lerArquivoDaNotaDaProposta(service, numero, ref, arquivo);
}

