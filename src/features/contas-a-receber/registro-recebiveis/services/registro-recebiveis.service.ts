import { getSupabaseClient } from "@/lib/supabase/client";
import type { SupabaseClient } from "@supabase/supabase-js";
import { tituloEstaAtivo, tituloOcupaACobranca } from "@/features/contas-a-receber/lib/titulo-da-cobranca";
import { PAGAMENTOS_V2_SELECT } from "@/features/cobrancas/services/pagamentos-v2.service";
import { mapSupabasePagamentoV2RowToCobranca } from "@/features/cobrancas/mappers";
import { comPagadorAtual, lerPagadoresAtuais } from "@/features/cobrancas/lib/pagador-atual";
import type { SupabasePagamentoV2Row } from "@/features/cobrancas/types.supabase";
import type { Cobranca } from "@/features/cobrancas/types";
import type {
  PlanoParcelamento,
  RecebivelParaRegistro,
  RecebiveisParaRegistroResult
} from "../types";

const REGISTRO_SELECT = `${PAGAMENTOS_V2_SELECT}, p_valor_entrada, p_qtd_parcelas, p_dias_pra_inicio, p_intervalo`;
const PAGE_SIZE = 1000;
const BOLETOS_IN_BATCH = 200;
const EMPRESA_PLACEHOLDER = "definir empresa";

type BoletoExistenteRow = {
  id_int: number | string | null;
  status: string | null;
  id_pagamento: string | null;
};

function toNumberOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function resolvePlano(row: SupabasePagamentoV2Row): PlanoParcelamento | null {
  const qtdParcelas = toNumberOrNull(row.p_qtd_parcelas);
  if (!qtdParcelas || qtdParcelas < 1) {
    return null;
  }

  return {
    qtdParcelas,
    valorEntrada: toNumberOrNull(row.p_valor_entrada) ?? 0,
    diasPraInicio: toNumberOrNull(row.p_dias_pra_inicio) ?? 30,
    intervalo: toNumberOrNull(row.p_intervalo) ?? 30
  };
}

function isEmpresaIndefinida(cobranca: Cobranca): boolean {
  if (!cobranca.id_empresa || cobranca.id_empresa <= 0) {
    return true;
  }

  const empresa = (cobranca.empresa || "").trim();
  if (!empresa) {
    return true;
  }

  return empresa.toLowerCase() === EMPRESA_PLACEHOLDER;
}

async function fetchRowsPendentes(client: SupabaseClient): Promise<SupabasePagamentoV2Row[] | null> {
  const rows: SupabasePagamentoV2Row[] = [];

  // Paginação até página incompleta: não há limite fixo que oculte pendências.
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await client
      .from("pagamentos_v2")
      .select(REGISTRO_SELECT)
      .in("tipo_cobranca", ["E-FATURADO", "E-Faturado"])
      .eq("status", "A_VENCER")
      .eq("confirmado", true)
      .or("boleto_enviadoo.is.null,boleto_enviadoo.eq.false")
      .order("created_at", { ascending: false })
      .range(from, from + PAGE_SIZE - 1)
      .returns<SupabasePagamentoV2Row[]>();

    if (error || !Array.isArray(data)) {
      return null;
    }

    rows.push(...data);

    if (data.length < PAGE_SIZE) {
      break;
    }
  }

  return rows;
}

/**
 * Títulos ativos dos pedidos, agrupados por pedido. Quem decide se um título
 * é da cobrança é `tituloOcupaACobranca` (por `id_pagamento`), não o pedido.
 */
async function fetchTitulosAtivosPorPedido(
  client: SupabaseClient,
  idInts: number[]
): Promise<Map<number, BoletoExistenteRow[]> | null> {
  const porPedido = new Map<number, BoletoExistenteRow[]>();

  for (let i = 0; i < idInts.length; i += BOLETOS_IN_BATCH) {
    const lote = idInts.slice(i, i + BOLETOS_IN_BATCH);
    const { data, error } = await client
      .from("boletos")
      .select("id_int, status, id_pagamento")
      .in("id_int", lote)
      .returns<BoletoExistenteRow[]>();

    if (error || !Array.isArray(data)) {
      return null;
    }

    for (const boleto of data) {
      const idInt = toNumberOrNull(boleto.id_int);
      if (!idInt || !tituloEstaAtivo(boleto)) continue;
      const lista = porPedido.get(idInt) ?? [];
      lista.push(boleto);
      porPedido.set(idInt, lista);
    }
  }

  return porPedido;
}

export async function getRecebiveisParaRegistro(): Promise<RecebiveisParaRegistroResult> {
  const client = getSupabaseClient();

  if (!client) {
    return {
      itens: [],
      errorMessage: "Supabase não configurado. Verifique as variáveis de ambiente."
    };
  }

  const rows = await fetchRowsPendentes(client);

  if (!rows) {
    return {
      itens: [],
      errorMessage: "Não foi possível carregar os recebíveis pendentes de registro."
    };
  }

  const mapeados = rows
    .map((row) => ({ row, cobranca: mapSupabasePagamentoV2RowToCobranca(row) }))
    .filter((item): item is { row: SupabasePagamentoV2Row; cobranca: Cobranca } =>
      Boolean(item.cobranca)
    );

  const idInts = Array.from(
    new Set(
      mapeados
        .map(({ cobranca }) => cobranca.id_int)
        .filter((idInt) => Number.isFinite(idInt) && idInt > 0)
    )
  );

  const titulosPorPedido = await fetchTitulosAtivosPorPedido(client, idInts);

  if (!titulosPorPedido) {
    return {
      itens: [],
      errorMessage: "Não foi possível verificar títulos existentes no Contas a Receber."
    };
  }

  // Sem título, a cobrança acompanha o pagador atual do pedido (22/12/2026).
  const pagadores = await lerPagadoresAtuais(client, idInts);

  if (!pagadores) {
    return {
      itens: [],
      errorMessage: "Não foi possível conferir o pagador atual dos pedidos."
    };
  }

  // Pedido que ja gerou titulo — boleto ou deposito, que sao a mesma linha em
  // `boletos` e so diferem por `deposito_conta` — sai desta lista: ele passa a
  // viver na Carteira. E o mesmo desfecho de quando o boleto e gerado aqui na
  // tela, que some assim que a lista recarrega. `possuiBoletos` continua sendo
  // calculado e sobrevive no item como rede de seguranca do botao.
  //
  // O titulo conta POR COBRANCA (06/11/2026, pedido 24253): o boleto da entrada
  // de um pedido nao esconde a parte faturada dele. Titulo legado, sem
  // `id_pagamento`, segue escondendo o pedido inteiro (ver titulo-da-cobranca).
  const itens: RecebivelParaRegistro[] = mapeados
    .map(({ row, cobranca }) => ({
      cobranca: comPagadorAtual(cobranca, pagadores.get(cobranca.id_int)),
      plano: resolvePlano(row),
      possuiBoletos:
        cobranca.id_int > 0 &&
        (titulosPorPedido.get(cobranca.id_int) ?? []).some((titulo) => tituloOcupaACobranca(titulo, cobranca.id_pagamento)),
      empresaIndefinida: isEmpresaIndefinida(cobranca)
    }))
    .filter((item) => !item.possuiBoletos);

  return { itens, errorMessage: null };
}
