import { getSupabaseClient } from "@/lib/supabase/client";
import { bearerDaSessao } from "@/lib/supabase/bearer";
import { clonePagamentosMock } from "@/lib/mocks/pagamentos.mock";
import type { Cobranca } from "@/features/cobrancas/types";
import type { SupabasePagamentoV2Row } from "@/features/cobrancas/types.supabase";
import { mapSupabasePagamentoV2RowToCobranca } from "@/features/cobrancas/mappers";
import { getDataReferenciaCobranca, getEmpresaRecebedoraFixaById, FAMILIA_FATURADO_TIPOS } from "@/features/cobrancas/cobrancas-utils";
import { resolverUrlPdfBoleto } from "@/lib/boletos/pdf-url";
import { COBRANCAS_POR_PAGINA, LIMITE_DE_COBRANCAS_NA_CARGA, leituraBateuNoLimite } from "@/features/cobrancas/lib/limite-da-carga";
import { webhookConsultaBoletoC6 } from "@/features/cobrancas/lib/banco-boleto-biro";
import { lerPorIds, lerTodas, type ConsultaPaginavel } from "@/lib/supabase/ler-todas";
import { STATUS_FORA_DAS_PARTES, ehParteViva } from "@/features/cobrancas/lib/partes-do-pedido";
import { STATUS_DA_FILA, STATUS_FORA_DA_APROVACAO, juntarPendentesDaFila } from "@/features/cobrancas/lib/fila-sem-janela";

export const PAGAMENTOS_V2_SELECT_COLUMNS = [
  "id",
  "id_pagamento",
  "id_int",
  "os_ideal",
  "id_cliente",
  "cliente",
  "descricao",
  "valor",
  "status",
  "tipo_cobranca",
  "created_at",
  "paid_at",
  "vencimento",
  "confirmado",
  "confirmado_por",
  "aprovado_por",
  "empresa",
  "id_empresa",
  "documento",
  "atendente",
  "token_publico",
  "public_token",
  "url_cobranca",
  "pix_copia_cola",
  "linha_digitavel",
  "url_pdf",
  "motivo_cancela",
  "erro_pagamento",
  "obs_v2",
  "whats_contato",
  "id_fatura",
  "cod_solicitacao_inter",
  "data_confirmacao",
  "n_url_pdf",
  "boleto_enviadoo",
  "forma_pgto",
  "forma_fatu",
  // Reenvio fase 2B (18/11/2026): a coluna existe desde a 2A (22/10); com ela
  // na leitura, a cobrança da diferença de frete do reenvio sai do saldo da
  // proposta na tela (semCobrancaDeReenvio) como já sai no banco.
  "chave_reenvio",
  // Troca de transportadora cobrando a diferença (26/11/2026): mesma regra.
  "id_troca_frete"
] as const;

export const PAGAMENTOS_V2_SELECT = PAGAMENTOS_V2_SELECT_COLUMNS.join(", ");

export type CobrancasReadSource = "supabase" | "mock";

export type CobrancasReadResult = {
  source: CobrancasReadSource;
  cobrancas: Cobranca[];
  cobrancasStats: Cobranca[];
  warnings: string[];
  /**
   * Preenchido quando a consulta ao banco FALHOU. Nesse caso os arrays não
   * representam o estado real e não devem substituir o que já está em tela —
   * o provider preserva o último estado válido. Lista vazia sem `errorMessage`
   * significa consulta bem-sucedida e realmente sem cobranças.
   */
  errorMessage?: string;
  /**
   * A consulta concluiu SEM ERRO e sem nenhuma cobrança no conjunto inteiro.
   *
   * Distinto de `errorMessage`: aqui a leitura funcionou. Mas o efeito na tela
   * é o mesmo — nenhuma proposta consegue exibir cobrança —, e por isso quem
   * consome precisa saber que a lista vazia NÃO autoriza afirmar "esta
   * proposta não tem cobrança".
   */
  vazia?: boolean;
  /**
   * A leitura bateu no limite de linhas (`LIMITE_DE_COBRANCAS_NA_CARGA`): há
   * cobranças mais antigas que NÃO vieram. O conjunto serve para a lista, mas
   * não autoriza afirmar "esta proposta não tem cobrança".
   */
  incompleta?: boolean;
};

export type UpdatePagamentoV2EmpresaResult = {
  success: boolean;
  updated?: Cobranca | null;
  status?: number;
  errorMessage?: string;
};

type UpdatePagamentoV2EmpresaPayload = {
  id_empresa: number;
  empresa: string;
};

function cloneMockResult(): Cobranca[] {
  return clonePagamentosMock();
}

function getFallbackReason(reason: string) {
  return [`Leitura ` + reason + ". Fallback mock ativado."];
}

function getSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    return null;
  }

  return {
    url: url.replace(/\/$/, ""),
    anonKey
  };
}

function buildRestUrl(table: string, params: Record<string, string>) {
  const config = getSupabaseConfig();

  if (!config) {
    return null;
  }

  const url = new URL(`${config.url}/rest/v1/${table}`);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }

  return url;
}

/**
 * Teto de requisicoes simultaneas por lote. Os lotes eram buscados um apos o
 * outro: medido no navegador, em producao, 8 fetches de ~250 kB, cada um com
 * 175-275 ms mais o preflight, espalhados de 500 ms ate depois de 11.000 ms. O
 * custo nao estava em cada requisicao, estava na fila.
 *
 * 5 e um meio-termo deliberado: corta a fila sem abrir conexoes demais contra o
 * PostgREST a partir de toda aba aberta.
 */
const LOTES_SIMULTANEOS = 5;

/**
 * Roda `tarefa` sobre `itens` com no maximo `limite` execucoes simultaneas e
 * devolve os resultados NA ORDEM DE ENTRADA — nao na ordem de chegada.
 */
async function mapComConcorrencia<T, R>(
  itens: T[],
  limite: number,
  tarefa: (item: T, indice: number) => Promise<R>
): Promise<R[]> {
  const resultados = new Array<R>(itens.length);
  let proximo = 0;

  const trabalhador = async () => {
    while (true) {
      const indice = proximo;
      proximo += 1;
      if (indice >= itens.length) return;
      resultados[indice] = await tarefa(itens[indice], indice);
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(limite, itens.length) }, () => trabalhador())
  );

  return resultados;
}

type FiltrosDaCarga = {
  fetchInicio?: string;
  fetchFim?: string;
  idEmpresa?: number;
  atendente?: string;
  tipo?: string;
};

/** O mínimo do construtor de consulta que os filtros usam. */
interface ConsultaFiltravel<Q> {
  eq(coluna: string, valor: unknown): Q;
  in(coluna: string, valores: readonly unknown[]): Q;
}

/**
 * Empresa, vendedor e tipo: os filtros da tela que NÃO são o período. Saíram de
 * `montarConsulta` em 02/12/2026 sem mudar nada, para a leitura das pendentes
 * da Fila (sem período) usar exatamente os mesmos.
 */
function aplicarFiltrosSemData<Q extends ConsultaFiltravel<Q>>(query: Q, filters?: FiltrosDaCarga): Q {
  if (filters?.idEmpresa && filters.idEmpresa > 0) {
    query = query.eq("id_empresa", filters.idEmpresa);
  }
  // Filtro por vendedor: cobranças das propostas desse vendedor (dono da proposta), quem
  // quer que tenha lançado. `vendedor_da_proposta` é coluna calculada do banco (05/11/2026).
  if (filters?.atendente && filters.atendente !== "TODOS") {
    query = query.eq("vendedor_da_proposta", filters.atendente);
  }
  if (filters?.tipo && filters.tipo !== "TODOS") {
    if (filters.tipo === "E-CREDITO") {
      query = query.eq("tipo_cobranca", "E-CREDITO");
    } else if (filters.tipo === "PIX") {
      query = query.eq("tipo_cobranca", "PIX");
    } else if (filters.tipo === "BOLETO") {
      query = query.eq("tipo_cobranca", "BOLETO");
    } else if (filters.tipo === "FATURADO") {
      // Lista canônica (cobrancas-utils). Era um literal aqui — uma das
      // quatro definições divergentes consolidadas na Etapa 12.
      query = query.in("tipo_cobranca", [...FAMILIA_FATURADO_TIPOS]);
    } else if (filters.tipo === "CARTAO") {
      query = query.in("tipo_cobranca", ["CREDIT_CARD", "CARD_PARCELADO"]);
    }
  }
  return query;
}

/**
 * Pendentes de conferência de QUALQUER data (02/12/2026, caso 25427-I): PAID ou
 * A_VENCER com `confirmado` falso ou nulo, com os filtros da tela que não são o
 * período. A regra fina da Fila (`isFilaPadrao`) é aplicada depois, em
 * `juntarPendentesDaFila`. `lerTodas`: passa do teto de 1.000 sem perder linha
 * (em 02/12/2026 eram 2).
 *
 * `null` na falha: a carga do período segue sem elas, como era antes.
 */
async function fetchPendentesDaFilaRows(filters?: FiltrosDaCarga): Promise<SupabasePagamentoV2Row[] | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const leitura = await lerTodas<SupabasePagamentoV2Row>(
    () =>
      aplicarFiltrosSemData(
        client
          .from("pagamentos_v2")
          .select(PAGAMENTOS_V2_SELECT)
          .in("status", [...STATUS_DA_FILA])
          .or("confirmado.is.null,confirmado.eq.false"),
        filters
      ) as unknown as ConsultaPaginavel<SupabasePagamentoV2Row>,
    { chave: "id" }
  );
  if (leitura.error || !leitura.completo) {
    console.warn("[Cobrancas][FilaSemJanela] Leitura das pendentes da Fila falhou; a Fila fica só com o período:", leitura.error?.message);
    return null;
  }
  return leitura.data;
}

/**
 * Pendentes de AUTORIZAÇÃO de qualquer data (08/12/2026): família E- (e o
 * FATURADO antigo), `confirmado` falso ou nulo, fora CANCELADO e PAID, com os
 * filtros da tela que não são o período. A regra fina (`isPendenteAprovacao`,
 * que também tira o A_VENCER já autorizado) é aplicada depois, em
 * `juntarPendentesDaFila`. O filtro de tipo do banco é largo de propósito
 * (`E*`): quem decide é a regra da tela, não uma segunda cópia dela aqui.
 *
 * `null` na falha: a carga do período segue sem elas, como era antes.
 */
async function fetchPendentesAprovacaoRows(filters?: FiltrosDaCarga): Promise<SupabasePagamentoV2Row[] | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const leitura = await lerTodas<SupabasePagamentoV2Row>(
    () =>
      aplicarFiltrosSemData(
        client
          .from("pagamentos_v2")
          .select(PAGAMENTOS_V2_SELECT)
          .not("status", "in", `(${STATUS_FORA_DA_APROVACAO.join(",")})`)
          .or("confirmado.is.null,confirmado.eq.false")
          .or("tipo_cobranca.ilike.E*,tipo_cobranca.eq.FATURADO"),
        filters
      ) as unknown as ConsultaPaginavel<SupabasePagamentoV2Row>,
    { chave: "id" }
  );
  if (leitura.error || !leitura.completo) {
    console.warn("[Cobrancas][FilaSemJanela] Leitura das pendentes de aprovação falhou; a aba fica só com o período:", leitura.error?.message);
    return null;
  }
  return leitura.data;
}

async function fetchPagamentosV2Rows(filters?: {
  fetchInicio?: string;
  fetchFim?: string;
  idEmpresa?: number;
  atendente?: string;
  tipo?: string;
}, limit = LIMITE_DE_COBRANCAS_NA_CARGA) {
  const client = getSupabaseClient();

  if (!client) {
    return null;
  }

  const rows: SupabasePagamentoV2Row[] = [];
  const pageSize = COBRANCAS_POR_PAGINA;

  /**
   * Monta a consulta de UM lote. Colunas, filtros e ordenacao continuam
   * exatamente os de antes — o unico parametro e a faixa.
   */
  const montarConsulta = (from: number, to: number) => {
    let query = client
      .from("pagamentos_v2")
      .select(PAGAMENTOS_V2_SELECT);

    // Aplicar filtros de banco
    if (filters?.fetchInicio) {
      query = query.or(`created_at.gte.${filters.fetchInicio},data_confirmacao.gte.${filters.fetchInicio}`);
    }
    if (filters?.fetchFim) {
      query = query.or(`created_at.lte.${filters.fetchFim}T23:59:59,data_confirmacao.lte.${filters.fetchFim}T23:59:59`);
    }

    return aplicarFiltrosSemData(query, filters)
      .order("created_at", { ascending: false })
      .range(from, to);
  };

  /**
   * ONDAS, e nao um disparo unico de todos os lotes.
   *
   * O laco sequencial parava no primeiro lote incompleto (`data.length <
   * pageSize`), entao a quantidade de lotes so era conhecida percorrendo. O que
   * SEMPRE foi conhecido de antemao e o TETO: `from < limit` com pageSize 1000
   * da no maximo `limit / pageSize` faixas fixas.
   *
   * Cada onda dispara `LOTES_SIMULTANEOS` faixas juntas e so avanca para a
   * proxima se TODAS vierem cheias. Lote incompleto encerra — e o que viria
   * depois dele estaria vazio de qualquer jeito, entao o conjunto de linhas e o
   * mesmo do laco sequencial. O preco e no maximo `LOTES_SIMULTANEOS - 1`
   * requisicoes vazias, na onda em que os dados acabam.
   */
  const faixas: Array<{ from: number; to: number }> = [];
  for (let from = 0; from < limit; from += pageSize) {
    faixas.push({ from, to: from + pageSize - 1 });
  }

  for (let inicio = 0; inicio < faixas.length; inicio += LOTES_SIMULTANEOS) {
    const onda = faixas.slice(inicio, inicio + LOTES_SIMULTANEOS);

    // `mapComConcorrencia` devolve na ordem de entrada, entao concatenar aqui
    // reproduz a mesma sequencia que o `rows.push(...)` do laco produzia.
    const respostas = await mapComConcorrencia(onda, LOTES_SIMULTANEOS, async (faixa) => {
      const { data, error } = await montarConsulta(faixa.from, faixa.to).returns<SupabasePagamentoV2Row[]>();
      return { data, error };
    });

    // Falha de UM lote nao descarta os demais no meio do caminho: a onda inteira
    // termina antes da decisao. O desfecho continua o de antes — erro em
    // qualquer lote invalida a leitura, e o provider preserva o estado anterior.
    if (respostas.some((r) => r.error || !r.data || !Array.isArray(r.data))) {
      return null;
    }

    for (const { data } of respostas) {
      rows.push(...(data as SupabasePagamentoV2Row[]));
    }

    if (respostas.some((r) => (r.data as SupabasePagamentoV2Row[]).length < pageSize)) {
      break;
    }
  }

  return rows;
}

function mapRowsToCobrancas(rows: SupabasePagamentoV2Row[]) {
  return rows
    .map((row) => mapSupabasePagamentoV2RowToCobranca(row))
    .filter((row): row is Cobranca => Boolean(row));
}

function parseDateValue(value: string | undefined) {
  if (!value) {
    return 0;
  }

  const parsed = new Date(value).getTime();
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Ordem única da Conferência de pagamentos, para as duas abas.
 *
 * A chave é a data oficial da tela (`data_confirmacao -> paid_at -> created_at`,
 * via `getDataReferenciaCobranca`), NÃO `paid_at` puro. Com `paid_at` na frente,
 * qualquer modalidade sem liquidação bancária colapsava para 0 em
 * `parseDateValue` e caía em bloco no fim da lista — era o caso de E-Faturado,
 * com `paid_at` nulo em 234 das 237 cobranças, aparecendo abaixo de PIX
 * confirmados dias antes. Nenhum tipo de cobrança é tratado à parte aqui.
 */
function sortByConferenceRecency(items: Cobranca[]) {
  return [...items].sort((a, b) => {
    const refDiff =
      parseDateValue(getDataReferenciaCobranca(b)) - parseDateValue(getDataReferenciaCobranca(a));
    if (refDiff !== 0) {
      return refDiff;
    }

    return parseDateValue(b.created_at) - parseDateValue(a.created_at);
  });
}

/**
 * Enriquecimento dos clientes das cobrancas.
 *
 * USA O MESMO supabase-js DO RESTO DO PROVIDER, e nao `fetch` cru. O cache de
 * preflight do navegador e indexado por origem, URL, metodo e LISTA DE
 * CABECALHOS: `fetch` montado a mao mandava um conjunto (`apikey`,
 * `authorization`, `accept`, `accept-profile`) e o supabase-js manda outro
 * (com `x-client-info`), entao a mesma API precisava de duas entradas de cache.
 *
 * O papel no banco tambem muda, e foi conferido antes da migracao: o `fetch`
 * cru mandava sempre a anon key, o supabase-js manda o JWT da sessao. Em
 * `public.clientes` as duas politicas de SELECT sao PUBLIC com `using true`, e
 * `anon` e `authenticated` tem o mesmo grant — o conjunto de linhas nao muda.
 */
async function fetchClientesInfo(clientIds: number[]) {
  const client = getSupabaseClient();
  const uniqueIds = Array.from(new Set(clientIds)).filter(Boolean);
  if (!client || uniqueIds.length === 0) {
    return {};
  }

  const mapping: Record<number, { restricao: boolean; limite_credito: number; credito: number; nome: string; fantasia: string }> = {};
  const limit = 500;

  // Quantidade de lotes conhecida de antemao (`ceil(n / 500)`) e sem dependencia
  // entre eles: vao todos em paralelo, respeitado o teto. Os `chunk` sao
  // disjuntos, entao a ordem de chegada nao muda o mapa resultante.
  const lotes: number[][] = [];
  for (let i = 0; i < uniqueIds.length; i += limit) {
    lotes.push(uniqueIds.slice(i, i + limit));
  }

  await mapComConcorrencia(lotes, LOTES_SIMULTANEOS, async (chunk) => {
    try {
      // `nome` e `fantasia` entram na MESMA consulta que ja existia: servem ao
      // rotulo do socio pagador na linha, sem ida extra ao banco.
      const { data, error } = await client
        .from("clientes")
        .select("id_cliente,restricao,limite_credito,credito,nome,fantasia")
        .in("id_cliente", chunk)
        .returns<Array<{ id_cliente: unknown; restricao: unknown; limite_credito: unknown; credito: unknown; nome?: unknown; fantasia?: unknown }>>();

      // Mesma forma do `response.ok` de antes: lote que nao volta utilizavel e
      // ignorado em silencio; so excecao e registrada, no catch.
      if (!error && Array.isArray(data)) {
        data.forEach((row) => {
          const id = Number(row.id_cliente);
          if (Number.isFinite(id)) {
            mapping[id] = {
              restricao: Boolean(row.restricao),
              limite_credito: Number(row.limite_credito) || 0,
              credito: Number(row.credito) || 0,
              nome: String(row.nome ?? "").trim(),
              fantasia: String(row.fantasia ?? "").trim()
            };
          }
        });
      }
    } catch (err) {
      // Mesmo tratamento de antes: o lote que falha e registrado e ignorado,
      // sem derrubar os outros nem a leitura inteira.
      console.error("[CobrancasService] Erro ao consultar clientes em lote:", err);
    }
  });

  return mapping;
}

/**
 * Quem PAGA cada proposta, por `id_int`.
 *
 * POR QUE PRECISA DE CONSULTA PROPRIA
 *   `pagamentos_v2` nao tem `id_faturado` — so `id_cliente`, `id_int` e
 *   `id_fatura` (que e outra coisa). O pagador efetivo mora em
 *   `propostas.id_faturado`, entao nao da para resolver o socio dentro do
 *   enriquecimento de clientes que ja existia.
 *
 *   E uma leitura a mais, no mesmo formato das outras: roda DEPOIS da consulta
 *   principal, sobre os `id_int` que ela ja trouxe. Nao toca em `range`,
 *   `count`, no limite de 500 nem na paginacao.
 */
async function fetchFaturadoPorProposta(idInts: number[]) {
  // Mesmo cliente do resto do provider, pelo mesmo motivo de
  // `fetchClientesInfo`. Em `public.propostas` o SELECT tambem esta liberado
  // para PUBLIC (`Enable read access for all`) alem de `propostas_select_all`
  // para `authenticated`: trocar a anon key pelo JWT nao muda as linhas.
  const client = getSupabaseClient();
  const uniqueIds = Array.from(new Set(idInts)).filter(Boolean);
  const mapping: Record<number, { id_cliente: number | null; cliente: string; id_faturado: number | null }> = {};
  if (!client || uniqueIds.length === 0) return mapping;

  const limit = 500;
  // Mesma logica de `fetchClientesInfo`: lotes disjuntos, contagem conhecida,
  // nenhuma dependencia de ordem — paralelos com o mesmo teto.
  const lotes: number[][] = [];
  for (let i = 0; i < uniqueIds.length; i += limit) {
    lotes.push(uniqueIds.slice(i, i + limit));
  }

  await mapComConcorrencia(lotes, LOTES_SIMULTANEOS, async (chunk) => {
    try {
      const { data, error } = await client
        .from("propostas")
        .select("id_int,id_cliente,cliente,id_faturado")
        .in("id_int", chunk)
        .returns<Array<{ id_int: unknown; id_cliente: unknown; cliente: unknown; id_faturado: unknown }>>();

      if (!error && Array.isArray(data)) {
        data.forEach((row) => {
          const idInt = Number(row.id_int);
          if (!Number.isFinite(idInt)) return;
          const idCliente = Number(row.id_cliente);
          const idFaturado = Number(row.id_faturado);
          mapping[idInt] = {
            id_cliente: Number.isFinite(idCliente) ? idCliente : null,
            cliente: String(row.cliente ?? "").trim(),
            id_faturado: Number.isFinite(idFaturado) ? idFaturado : null
          };
        });
      }
    } catch (err) {
      // Igual ao anterior: falha de um lote nao interrompe os demais.
      console.error("[CobrancasService] Erro ao consultar o faturado das propostas:", err);
    }
  });
  return mapping;
}

async function fetchBoletosPDFs(idsPagamento: string[]) {
  const config = getSupabaseConfig();
  const uniqueIds = Array.from(new Set(idsPagamento)).filter(Boolean);
  if (!config || uniqueIds.length === 0) {
    return {};
  }

  const mapping: Record<string, string> = {};
  const limit = 200;

  for (let i = 0; i < uniqueIds.length; i += limit) {
    const chunk = uniqueIds.slice(i, i + limit);
    const url = new URL(`${config.url}/rest/v1/boletos`);
    url.searchParams.set("select", "id_pagamento,pdf_storage,url_pdf");
    url.searchParams.set("id_pagamento", `in.(${chunk.join(",")})`);

    try {
      const response = await fetch(url.toString(), {
        headers: {
          apikey: config.anonKey,
          authorization: `Bearer ${await bearerDaSessao(config.anonKey)}`,
          accept: "application/json",
          "accept-profile": "public"
        }
      });

      if (response.ok) {
        const data = await response.json().catch(() => null);
        if (Array.isArray(data)) {
          data.forEach((row: Record<string, unknown>) => {
            if (row.id_pagamento && typeof row.id_pagamento === "string" && (row.pdf_storage || row.url_pdf)) {
              // Normaliza antes de expor: `pdf_storage` do gerador interno é
              // caminho relativo (`<id_int>/parcela_N.pdf`) e quebrava como href
              // nas telas que consomem `cobranca.url_pdf`.
              const fileUrl = resolverUrlPdfBoleto(
                typeof row.url_pdf === "string" ? row.url_pdf : null,
                typeof row.pdf_storage === "string" ? row.pdf_storage : null
              );
              if (fileUrl) {
                mapping[row.id_pagamento] = fileUrl;
              }
            }
          });
        }
      }
    } catch {
      // Ignora erro
    }
  }

  return mapping;
}

export async function getCobrancasReadOnlyData(filters?: {
  fetchInicio?: string;
  fetchFim?: string;
  idEmpresa?: number;
  atendente?: string;
  tipo?: string;
}): Promise<CobrancasReadResult> {
  const inicioMs = Date.now();
  // Com período, a Fila de Conferência perderia o pendente criado antes dele
  // (caso 25427-I, 02/12/2026), e "Pendentes aprovação" o faturado ainda não
  // autorizado (08/12/2026): as pendentes vêm em leituras à parte, sem período,
  // ao mesmo tempo. Sem período a carga já traz todas. Uma leitura que falha
  // não derruba a outra.
  const comPeriodo = Boolean(filters?.fetchInicio || filters?.fetchFim);
  const [rows, pendentesFila, pendentesAprovacao] = await Promise.all([
    fetchPagamentosV2Rows(filters),
    comPeriodo ? fetchPendentesDaFilaRows(filters) : Promise.resolve(null),
    comPeriodo ? fetchPendentesAprovacaoRows(filters) : Promise.resolve(null)
  ]);
  const pendentesDaFila =
    pendentesFila || pendentesAprovacao ? [...(pendentesFila ?? []), ...(pendentesAprovacao ?? [])] : null;

  if (!rows) {
    // Sem Supabase configurado: modo mock legítimo (demo), como sempre foi.
    if (!getSupabaseClient()) {
      return {
        source: "mock",
        cobrancas: cloneMockResult(),
        cobrancasStats: cloneMockResult(),
        warnings: getFallbackReason("em `public.pagamentos_v2` indisponível, bloqueada ou sem configuração Supabase")
      };
    }

    // Supabase configurado e a consulta falhou: NÃO devolve mock. Substituir
    // cobranças reais por dados fictícios fazia pagamentos existentes sumirem
    // da tela até um F5. O provider preserva o último estado válido.
    return {
      source: "supabase",
      cobrancas: [],
      cobrancasStats: [],
      warnings: getFallbackReason("em `public.pagamentos_v2` — falha ao consultar"),
      errorMessage: "Não foi possível carregar as cobranças no banco de dados."
    };
  }

  // Só as pendentes que estão na Fila (`isFilaPadrao`) ou em Pendentes
  // aprovação (`isPendenteAprovacao`) e que o período não trouxe. O card de
  // pendentes de aprovação passa a contá-las; os de faturamento não (nenhuma é
  // conferida). Ver lib/fila-sem-janela.
  const mappedCobrancas = pendentesDaFila
    ? juntarPendentesDaFila(mapRowsToCobrancas(rows), mapRowsToCobrancas(pendentesDaFila)).todas
    : mapRowsToCobrancas(rows);

  // Quem paga cada proposta. Precisa vir de `propostas` porque `pagamentos_v2`
  // nao guarda `id_faturado` (ver fetchFaturadoPorProposta).
  const faturadoMap = await fetchFaturadoPorProposta(
    mappedCobrancas.map((c) => Number(c.id_int)).filter(Boolean)
  );

  // SOCIO PAGADOR DE VERDADE = `id_faturado` DIFERENTE de `id_cliente`.
  // `id_faturado` preenchido nao basta: na esmagadora maioria das propostas ele
  // e o proprio cliente, e trata-lo como socio encheria a lista de subtitulos
  // repetindo o titulo.
  const idsSocio: number[] = [];
  for (const c of mappedCobrancas) {
    const daProposta = faturadoMap[Number(c.id_int)];
    const faturado = daProposta?.id_faturado ?? null;
    const principal = daProposta?.id_cliente ?? c.id_cliente;
    if (faturado && principal && faturado !== principal) idsSocio.push(faturado);
  }

  // UMA consulta de clientes para os dois usos: os dados de credito do cliente
  // da cobranca e o rotulo do socio pagador.
  const clientIds = mappedCobrancas.map((c) => c.id_cliente).filter(Boolean);
  const clientMap = await fetchClientesInfo([...clientIds, ...idsSocio]);

  mappedCobrancas.forEach((c) => {
    const cInfo = clientMap[c.id_cliente];
    c.cliente_restricao = cInfo ? cInfo.restricao : false;
    c.cliente_limite_credito = cInfo ? cInfo.limite_credito : 0;
    c.cliente_credito = cInfo ? cInfo.credito : 0;

    // ATENCAO A INVERSAO: em `pagamentos_v2`, `id_cliente`/`cliente` guardam o
    // PAGADOR, nao o cliente principal. Verificado em 21/08/2026: nos 62 casos
    // com socio, a cobranca da proposta 21079 traz "TOY INTERIOR" (o faturado),
    // enquanto a proposta e de "TOY FORMATURAS". Por isso o TITULO tem de vir da
    // proposta, e o subtitulo e que recebe o pagador — usar `cobranca.cliente`
    // no titulo repetiria a mesma empresa nas duas linhas.
    const daProposta = faturadoMap[Number(c.id_int)];
    const faturado = daProposta?.id_faturado ?? null;
    const principal = daProposta?.id_cliente ?? null;

    c.cliente_principal_id = principal ?? c.id_cliente ?? null;
    c.cliente_principal_nome = daProposta?.cliente || c.cliente || "";

    if (faturado && principal && faturado !== principal) {
      const socio = clientMap[faturado];
      // Fantasia primeiro; sem ela, razao social. Um dos 49 socios nao tem
      // fantasia cadastrada e cai neste fallback.
      c.socio_pagador_nome = socio ? (socio.fantasia || socio.nome || null) : (c.cliente || null);
    } else {
      c.socio_pagador_nome = null;
    }
  });

  const boletosRows = mappedCobrancas.filter((c) => c.tipo_cobranca === "BOLETO" && c.id_pagamento);
  if (boletosRows.length > 0) {
    const idsPagamento = boletosRows.map((c) => c.id_pagamento);
    const boletosMap = await fetchBoletosPDFs(idsPagamento);
    mappedCobrancas.forEach((c) => {
      if (c.tipo_cobranca === "BOLETO" && c.id_pagamento && boletosMap[c.id_pagamento]) {
        c.url_pdf = boletosMap[c.id_pagamento] || c.url_pdf;
      }
    });
  }

  const cobrancasStats = sortByConferenceRecency(mappedCobrancas);
  const cobrancas = cobrancasStats.slice(0, 500);

  // Consulta concluiu com sucesso e não há cobranças: é um resultado legítimo
  // (ex.: filtro sem correspondência), e por isso NÃO é `errorMessage`. Mas
  // também não é inócuo: com o conjunto vazio, TODA proposta passa a parecer
  // sem cobrança na aba Pagamentos.
  //
  // Até 26/08/2026 este ramo devolvia `warnings: []`, e `loadData` só loga
  // quando há warnings — então uma carga vazia não deixava rastro NENHUM: sem
  // erro, sem log, e a tela afirmando que não havia cobrança. O diagnóstico da
  // proposta 21223 levou horas por causa disso. Agora ela é registrada com o
  // contexto necessário para diagnosticar depois, sem precisar reproduzir.
  if (cobrancasStats.length === 0) {
    const contexto = {
      origem: "getCobrancasReadOnlyData",
      filtros: filters ?? "(sem filtros)",
      linhasRecebidas: rows.length,
      linhasMapeadas: mappedCobrancas.length,
      duracaoMs: Date.now() - inicioMs
    };
    console.warn(
      "[Cobrancas][CargaVazia] A consulta concluiu SEM NENHUMA cobrança. " +
        "Enquanto este for o estado, nenhuma proposta consegue exibir cobrança.",
      contexto
    );

    return {
      source: "supabase",
      cobrancas: [],
      cobrancasStats: [],
      vazia: true,
      warnings: [
        `Carga sem nenhuma cobrança (${rows.length} linha(s) recebidas, ` +
          `${contexto.duracaoMs}ms). A tela não pode afirmar que uma proposta está sem cobrança.`
      ]
    };
  }

  // A leitura para no limite; chegar a ele significa que pode haver cobranças
  // mais antigas de fora. Antes isso era silencioso e a carga saía como "OK".
  const incompleta = leituraBateuNoLimite(rows.length);
  if (incompleta) {
    console.warn(
      "[Cobrancas][CargaIncompleta] A leitura bateu no limite de " +
        `${LIMITE_DE_COBRANCAS_NA_CARGA} cobranças: as mais antigas ficaram de fora.`,
      { origem: "getCobrancasReadOnlyData", filtros: filters ?? "(sem filtros)", linhasRecebidas: rows.length, duracaoMs: Date.now() - inicioMs }
    );
  }

  return {
    source: "supabase",
    cobrancas,
    cobrancasStats,
    incompleta,
    warnings: [
      "Lista limitada aos 500 registros mais recentes. Os cards usam o conjunto completo carregado para manter os totais reais dentro do limite da consulta.",
      ...(incompleta ? [`Carga incompleta: a leitura bateu no limite de ${LIMITE_DE_COBRANCAS_NA_CARGA} cobranças.`] : [])
    ]
  };
}

function normalizeEmpresaPayload(payload: UpdatePagamentoV2EmpresaPayload) {
  const empresa = getEmpresaRecebedoraFixaById(payload.id_empresa);

  if (!empresa) {
    return null;
  }

  return {
    id_empresa: empresa.id,
    empresa: empresa.nome
  };
}

export async function updatePagamentoV2Empresa(
  id: string,
  payload: UpdatePagamentoV2EmpresaPayload
): Promise<UpdatePagamentoV2EmpresaResult> {
  const config = getSupabaseConfig();

  if (!config) {
    return {
      success: false,
      errorMessage: "Configuracao Supabase ausente no ambiente do app."
    };
  }

  const normalizedPayload = normalizeEmpresaPayload(payload);

  if (!normalizedPayload) {
    return {
      success: false,
      errorMessage: "Empresa de destino invalida."
    };
  }

  // Grafias REAIS gravadas hoje, e nada além disso.
  //
  // A lista anterior — `E-Faturado, E-Amostras, E-Retrabalho, E-Cortesia,
  // E-Informe Pgto` — veio do sistema antigo e estava quebrada: o `in.()` do
  // PostgREST é case-sensitive, então `E-Retrabalho` nunca casava com
  // `E-RETRABALHO` (o que a tela grava) e `E-Amostras`, no plural, nunca
  // casava com `E-AMOSTRA`. Na prática só `E-Faturado` funcionava, e trocar a
  // empresa recebedora de um subtipo falhava em silêncio.
  //
  // `E-Cortesia`, `E-Informe Pgto` e `E-Amostras` saíram: conferido por
  // SELECT em 09/09/2026, ZERO linhas de cada um em produção. `E-Faturado`
  // fica — são 173 linhas vivas da grafia legada.
  const url = buildRestUrl("pagamentos_v2", {
    id: `eq.${id}`,
    tipo_cobranca: "in.(E-FATURADO,E-Faturado,E-PERMUTA,E-AMOSTRA,E-RETRABALHO)",
    status: "eq.A_VENCER",
    or: "(confirmado.is.null,confirmado.eq.false)",
    select: "id,id_pagamento,id_int,os_ideal,id_cliente,cliente,descricao,valor,status,tipo_cobranca,created_at,paid_at,vencimento,confirmado,confirmado_por,aprovado_por,empresa,id_empresa,documento,atendente,token_publico,public_token,url_cobranca,pix_copia_cola,linha_digitavel,url_pdf,motivo_cancela,erro_pagamento,obs_v2,whats_contato,id_fatura,cod_solicitacao_inter,data_confirmacao,n_url_pdf,boleto_enviadoo"
  });

  if (!url) {
    return {
      success: false,
      errorMessage: "Nao foi possivel montar a URL de update do Supabase."
    };
  }

  const response = await fetch(url.toString(), {
    method: "PATCH",
    headers: {
      apikey: config.anonKey,
      authorization: `Bearer ${await bearerDaSessao(config.anonKey)}`,
      accept: "application/json",
      "accept-profile": "public",
      "content-type": "application/json",
      prefer: "return=representation"
    },
    body: JSON.stringify(normalizedPayload)
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    return {
      success: false,
      errorMessage: `Erro HTTP ao atualizar empresa no Supabase: ${response.status} ${response.statusText}. ${body}`,
      status: response.status
    };
  }

  const data = (await response.json().catch(() => [])) as SupabasePagamentoV2Row[];

  if (!Array.isArray(data) || data.length !== 1) {
    return {
      success: false,
      errorMessage: "Atualizacao nao retornou exatamente um registro."
    };
  }

  const updated = mapSupabasePagamentoV2RowToCobranca(data[0]) ?? null;

  return {
    success: true,
    updated
  };
}

export async function createPagamentoV2Real(
  payload: {
    id_int: number;
    id_cliente: number;
    cliente: string;
    documento: string;
    valor: number;
    status: string;
    tipo_cobranca: string;
    empresa: string;
    id_empresa: number;
    os_ideal: string;
    atendente: string;
    descricao: string;
    vencimento?: string;
    obs_v2?: string;
  }
): Promise<{ success: boolean; data?: Cobranca | null; errorMessage?: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return { success: false, errorMessage: "Cliente do Supabase nao inicializado." };
  }

  const { data: createdRows, error: insertError } = await client
    .from("pagamentos_v2")
    .insert([
      {
        id_int: payload.id_int,
        id_cliente: payload.id_cliente,
        cliente: payload.cliente,
        documento: payload.documento,
        valor: payload.valor,
        status: payload.status,
        tipo_cobranca: payload.tipo_cobranca,
        empresa: payload.empresa,
        id_empresa: payload.id_empresa,
        os_ideal: payload.os_ideal,
        atendente: payload.atendente,
        descricao: payload.descricao,
        vencimento: payload.vencimento || null,
        obs_v2: payload.obs_v2 || null,
        confirmado: false
      }
    ])
    .select(PAGAMENTOS_V2_SELECT)
    .returns<SupabasePagamentoV2Row[]>();

  if (insertError) {
    console.error("[CobrancasService] Erro ao criar pagamento_v2:", insertError);
    return { success: false, errorMessage: insertError.message || "Erro desconhecido ao inserir cobranca." };
  }

  if (!createdRows || !createdRows.length) {
    return { success: false, errorMessage: "Cobranca inserida, mas nao retornou o registro criado." };
  }

  const createdRow = createdRows[0];
  const mappedCobranca = mapSupabasePagamentoV2RowToCobranca(createdRow) ?? null;

  // Registrar aviso curto em propostas_chat de forma silenciosa/amigavel
  try {
    const { error: chatError } = await client
      .from("propostas_chat")
      .insert([
        {
          id_int: payload.id_int,
          id_cliente: payload.id_cliente,
          mensagem: `Nova cobranca PIX registrada. Valor: R$ ${payload.valor.toFixed(2).replace(".", ",")}.`,
          tipo: "SISTEMA",
          autor_name: "Sistema",
          autor_nome: "Sistema",
          setor: "Financeiro",
          visivel_externo: false
        }
      ]);

    if (chatError) {
      console.warn("[CobrancasService] Erro ao gravar em propostas_chat:", chatError);
    }
  } catch (chatException) {
    console.warn("[CobrancasService] Excecao ao gravar em propostas_chat:", chatException);
  }

  return { success: true, data: mappedCobranca };
}

export async function updatePagamentoV2StatusConfirmacao(
  id: string,
  payload: {
    confirmado: boolean;
    confirmado_por: string | null;
    data_confirmacao: string | null;
    status?: string;
    aprovado_por?: string | null;
  }
): Promise<{ success: boolean; updated?: Cobranca | null; errorMessage?: string }> {
  const config = getSupabaseConfig();

  if (!config) {
    return {
      success: false,
      errorMessage: "Configuracao Supabase ausente no ambiente do app."
    };
  }

  const url = buildRestUrl("pagamentos_v2", {
    id: `eq.${id}`,
    select: PAGAMENTOS_V2_SELECT
  });

  if (!url) {
    return {
      success: false,
      errorMessage: "Nao foi possivel montar a URL de update do Supabase."
    };
  }

  const response = await fetch(url.toString(), {
    method: "PATCH",
    headers: {
      apikey: config.anonKey,
      authorization: `Bearer ${await bearerDaSessao(config.anonKey)}`,
      accept: "application/json",
      "accept-profile": "public",
      "content-type": "application/json",
      prefer: "return=representation"
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    return {
      success: false,
      errorMessage: `Erro HTTP ao atualizar status de confirmacao: ${response.status} ${response.statusText}. ${body}`
    };
  }

  const data = (await response.json().catch(() => [])) as SupabasePagamentoV2Row[];

  if (!Array.isArray(data) || data.length !== 1) {
    return {
      success: false,
      errorMessage: "Atualizacao nao retornou exatamente um registro de pagamento_v2."
    };
  }

  const updated = mapSupabasePagamentoV2RowToCobranca(data[0]) ?? null;

  return {
    success: true,
    updated
  };
}

/**
 * Relê UMA cobrança, com as mesmas colunas e o mesmo mapeamento da lista.
 *
 * Serve à confirmação da Conferência: a rota responde só `success`, e a linha
 * da lista é atualizada por esta leitura, sem esperar a recarga completa.
 * Devolve `null` quando a leitura falha ou a cobrança não existe — quem chama
 * segue com a recarga completa, que acerta a linha de qualquer forma.
 */
export async function lerCobrancaPorId(id: string): Promise<Cobranca | null> {
  const client = getSupabaseClient();
  if (!client || !id) {
    return null;
  }

  const { data, error } = await client
    .from("pagamentos_v2")
    .select(PAGAMENTOS_V2_SELECT)
    .eq("id", id)
    .returns<SupabasePagamentoV2Row[]>();

  if (error || !Array.isArray(data) || data.length !== 1) {
    return null;
  }

  return mapSupabasePagamentoV2RowToCobranca(data[0]) ?? null;
}

/**
 * Todas as cobranças de UMA proposta, com as mesmas colunas e o mesmo
 * mapeamento da lista completa — o mesmo conjunto que `getCobrancasByProposta`
 * do provider devolvia (a carga completa não tem filtro fixo, só ordem).
 *
 * Serve à lista de Pedidos, que desde 15/10/2026 não carrega mais a base
 * inteira ao abrir. Devolve `null` quando a leitura falha: quem chama NÃO pode
 * tratar falha como "sem cobranças".
 */
export async function listarCobrancasDaProposta(idInt: number): Promise<Cobranca[] | null> {
  const client = getSupabaseClient();
  if (!client || !Number.isFinite(idInt) || idInt <= 0) {
    return null;
  }

  const { data, error } = await client
    .from("pagamentos_v2")
    .select(PAGAMENTOS_V2_SELECT)
    .eq("id_int", idInt)
    .order("created_at", { ascending: false })
    .returns<SupabasePagamentoV2Row[]>();

  if (error || !Array.isArray(data)) {
    return null;
  }

  return mapRowsToCobrancas(data);
}

/**
 * Pagamento composto (04/12/2026, caso 26304): as cobranças VIVAS dos pedidos
 * (fora de CANCELADO, CANCELADA, EXTORNADO e RECUSADO, o critério da trava de
 * quitação) de qualquer data, status ou filtro, e o `valor_total` dos pedidos
 * que têm duas ou mais. Só leitura; a Conferência agrupa as partes com
 * `agruparPartesDoPedido` (lib/partes-do-pedido).
 *
 * Devolve `null` na falha: a tela segue agrupando só com o que já carregou.
 */
export async function lerPartesDosPedidos(
  idInts: readonly number[]
): Promise<{ partes: Cobranca[]; totais: Record<number, number> } | null> {
  const client = getSupabaseClient();
  const ids = Array.from(new Set(idInts.map(Number).filter((n) => Number.isFinite(n) && n > 0)));
  if (!client) return null;
  if (ids.length === 0) return { partes: [], totais: {} };

  const leitura = await lerPorIds<SupabasePagamentoV2Row, number>(
    ids,
    (lote) =>
      client
        .from("pagamentos_v2")
        .select(PAGAMENTOS_V2_SELECT)
        .in("id_int", lote)
        .not("status", "in", `(${STATUS_FORA_DAS_PARTES.join(",")})`) as unknown as ConsultaPaginavel<SupabasePagamentoV2Row>,
    { chave: "id" }
  );
  if (leitura.error || !leitura.completo) {
    console.warn("[Cobrancas][PartesDoPedido] Leitura das partes falhou; a lista agrupa só com o que já carregou:", leitura.error?.message);
    return null;
  }
  const partes = mapRowsToCobrancas(leitura.data).filter(ehParteViva);

  const contagem = new Map<number, number>();
  partes.forEach((p) => contagem.set(Number(p.id_int), (contagem.get(Number(p.id_int)) ?? 0) + 1));
  const compostos = Array.from(contagem.entries()).filter(([, n]) => n >= 2).map(([idInt]) => idInt);

  const totais: Record<number, number> = {};
  if (compostos.length > 0) {
    const leituraTotais = await lerPorIds<{ id_int: number; valor_total: number | string | null }, number>(
      compostos,
      (lote) =>
        client.from("propostas").select("id_int, valor_total").in("id_int", lote) as unknown as ConsultaPaginavel<{
          id_int: number;
          valor_total: number | string | null;
        }>,
      { chave: "id_int" }
    );
    if (!leituraTotais.error && leituraTotais.completo) {
      for (const linha of leituraTotais.data) {
        const total = Number(linha.valor_total);
        if (Number.isFinite(total)) totais[Number(linha.id_int)] = total;
      }
    } else {
      console.warn("[Cobrancas][PartesDoPedido] Leitura do total dos pedidos falhou; o resumo fica sem total:", leituraTotais.error?.message);
    }
  }
  return { partes, totais };
}

export async function consultarDetalhesBoletoC6(idBoletoC6: string, idEmpresa: number) {
  // Título da Birô no C6 (código do C6) consulta pelo fluxo próprio (19/11/2026);
  // os demais seguem no consulta-paid-c6, como antes.
  const response = await fetch(webhookConsultaBoletoC6(idEmpresa, idBoletoC6), {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      cod_C6: idBoletoC6,
      id_empresa: idEmpresa
    })
  });

  if (!response.ok) {
    throw new Error(`Erro na consulta C6: Status HTTP ${response.status}`);
  }

  const rawData = await response.json();
  const data = Array.isArray(rawData) ? rawData[0] : rawData;

  console.log("[pagamentos-v2.service] Retorno bruto C6:", JSON.stringify(data, null, 2));

  return data;
}

