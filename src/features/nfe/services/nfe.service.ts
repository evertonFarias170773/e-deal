import { getSupabaseClient } from "@/lib/supabase/client";
import { ehNotaDeVenda, ehTipoDevolucao, ehTipoRemessa } from "@/lib/fiscal/tipo-nota";
import { ehRemessaAntesDaVenda, FORMA_REMESSA_ANTES_DA_VENDA, type NotaParaRemessaAntecipada } from "@/lib/fiscal/remessa-antecipada";
import { lerTodas, lerPorIds, type ConsultaPaginavel } from "@/lib/supabase/ler-todas";
import { cobrancaEhRetrabalho, marcaDeRetrabalho } from "@/lib/retrabalho";
import { resolverPagadorDoBoletoC6 } from "@/features/cobrancas/services/boleto-c6";
import { destinoDaRespostaDoCancelamento } from "@/features/cobrancas/services/cancelamento-c6";
import { nfeMocks } from "@/lib/mocks/nfe.mock";
import { mapSupabaseNfeRowToReadModel } from "../mappers";
import type { SupabaseNfeRow, NfeReadModel, SupabaseNfeItemRow, SupabaseNfePagamentoRow } from "../types";
import type { SupabaseBoletoRow } from "@/features/contas-a-receber/types.supabase";
import { getPropostaDetailById } from "@/features/orcamentos/services/orcamentos.service";
import { nomeDoItemNaNota } from "@/features/fiscal/lib/nome-fiscal";
import { PROPOSTA_STATUS_GROUP_NFE_ELIGIBLE } from "@/features/orcamentos/constants";
import { resolverPesoExpedicao } from "@/features/expedicao/lib/peso";
import { bonusDaProposta } from "@/features/orcamentos/lib/bonus-da-proposta";
import { valoresDosItensDaNota } from "@/features/nfe/lib/valor-item-nfe";
import { condicaoDaParcelaInicial, somarDiasIso } from "@/features/nfe/lib/parcela-inicial-nfe";
import { isFamiliaFaturado } from "@/features/cobrancas/cobrancas-utils";
import { buscarModeloCobrancaDaProposta, listarModelosCobranca } from "@/features/cobrancas/services/modelos-cobranca";
import type { ModeloCobranca } from "@/features/cobrancas/types";
import {
  canonizarTransportadora,
  ehCadastroSubstituido,
  ID_SVT_AZUL_ANTIGO,
  pedidoEhDosCorreios,
  transportadoraDoFrete,
  TRANSPORTADORAS_PARCEIRAS
} from "@/features/orcamentos/lib/transportadoras-parceiras";
import type { FaturavelOrigem } from "@/features/fiscal/types";
import {
  normalizarTipoContribuinte,
  tipoContribuintePorDocumento
} from "@/lib/fiscal/tipo-contribuinte";
import { escolherEnderecoPrincipal } from "@/lib/fiscal/endereco-principal";
import {
  entradaDoRascunho,
  formaDaNotaPelasParcelas,
  fraseDaEntrada,
  rotuloDaFormaFiscal,
  sugestaoPeloFaturadoComEntrada,
  type SugestaoEntradaBoleto
} from "@/features/nfe/lib/pagamento-entrada-boleto";
import type { LinhaDoPedido } from "@/features/cobrancas/lib/revisao-faturado-com-entrada";
import { complementaresComObservacao } from "@/features/fiscal/lib/observacao-nota-fiscal";
import { idDoPagadorDoPedido } from "@/lib/fiscal/pagador-do-pedido";

export const NFE_SELECT_COLUMNS = [
  "id",
  "id_int",
  "id_cliente",
  "ref",
  "ambiente",
  "modelo",
  "status",
  "status_focus",
  "status_sefaz",
  "mensagem_sefaz",
  "codigo_status_sefaz",
  "numero_nf",
  "serie",
  "chave_nfe",
  "protocolo",
  "data_autorizacao",
  "data_cancelamento",
  "natureza_operacao",
  "tipo_documento",
  "finalidade_emissao",
  "consumidor_final",
  "presenca_comprador",
  "tipo_contribuinte",
  "modalidade_frete",
  "id_cotacao_frete",
  "transportadora",
  "valor_frete",
  "peso_liquido",
  "peso_bruto",
  "quantidade_volumes",
  "especie_volumes",
  "marca_volumes",
  "numeracao_volumes",
  "informacoes_complementares",
  "observacoes_internas",
  "endereco_entrega_observacao",
  // O destinatario SO DESTA NOTA (18/09/2026). Nulo = usa o cadastro, e e o
  // caso de todas as notas de hoje. Existe para caber nos 60 caracteres do
  // layout sem alterar o nome do cliente na proposta e na etiqueta.
  "dest_nome",
  "dest_logradouro",
  "dest_numero",
  "dest_complemento",
  "dest_bairro",
  "valor_produtos",
  "valor_desconto",
  "valor_total_nf",
  "caminho_xml",
  "caminho_danfe",
  "url_xml",
  "url_danfe",
  "payload_envio",
  "payload_retorno",
  "payload_webhook",
  "erro_codigo",
  "erro_mensagem",
  "erros_validacao",
  "tentativas_envio",
  "ultima_tentativa_em",
  "criado_por",
  "criado_por_nome",
  "created_at",
  "updated_at",
  "id_empresa",
  "end_entrega",
  // `tipo_nota` (15/09/2026) viaja para a tela fiscal: a nota de REMESSA aparece
  // na lista como qualquer outra, mas nao oferece "Lancar no Contas a Receber".
  "tipo_nota",
  // O endereco de onde saem nome, CPF e endereco do destinatario da remessa: a
  // tela da nota mostra quem vai receber.
  "id_endereco_destinatario",
  "cond_pgto",
  "forma_pgto",
  "drop_natureza_op",
  "id_transportadora_cliente",
  "pgto_is_configurado"
] as const;

export const NFE_SELECT = NFE_SELECT_COLUMNS.join(", ");

export type NfeReadResult = {
  source: "supabase" | "mock";
  nfeList: NfeReadModel[];
};

function buildMockResult(): NfeReadResult {
  return {
    source: "mock",
    nfeList: nfeMocks.map(item => ({ ...item }))
  };
}

/**
 * Ordena por `created_at` (empate pelo `id`, para ser estável). Devolve a ordem
 * que a consulta única fazia no banco depois de uma leitura paginada pela chave.
 */
export function ordenarPorCreatedAt<T extends { created_at?: unknown; id?: unknown }>(linhas: T[], direcao: "asc" | "desc"): T[] {
  const sinal = direcao === "asc" ? 1 : -1;
  return [...linhas].sort((a, b) => {
    const porData = String(a.created_at ?? "").localeCompare(String(b.created_at ?? "")) * sinal;
    return porData !== 0 ? porData : String(a.id ?? "").localeCompare(String(b.id ?? ""));
  });
}

async function fetchNfeRows(): Promise<SupabaseNfeRow[] | null> {
  const client = getSupabaseClient();
  if (!client) {
    console.log("[Nfe][Debug] Supabase client absent - falling back to mocks.");
    return null;
  }

  console.log("[Nfe] Performing select query on public.notas_fiscais.");
  // TODAS as notas (04/11/2026): o `limit(2000)` de antes parava no teto de
  // 1.000 do banco e as mais antigas não apareciam. Pagina pela chave única
  // `id`; a ordem da tela (mais nova primeiro) é refeita depois. Leitura
  // incompleta conta como falha, como um erro contava.
  const leitura = await lerTodas<SupabaseNfeRow>(
    // O select vem de uma lista montada (string comum): o supabase-js não deriva
    // o tipo da linha, e antes o `.returns<SupabaseNfeRow[]>()` fazia o mesmo papel.
    () => client.from("notas_fiscais").select(NFE_SELECT) as unknown as ConsultaPaginavel<SupabaseNfeRow>,
    { chave: "id" }
  );
  const error = leitura.error ?? (leitura.completo ? null : { message: "leitura incompleta" });
  const data = error ? null : ordenarPorCreatedAt(leitura.data, "desc");

  if (error || !data) {
    console.log("[Nfe][Supabase] Select query failed - falling back to mocks.", {
      error: error instanceof Error ? error.message : error,
      hasData: Boolean(data)
    });
    return null;
  }

  return data;
}

export async function getNfeReadOnlyList(): Promise<NfeReadResult> {
  try {
    const rows = await fetchNfeRows();
    if (!rows || rows.length === 0) {
      return buildMockResult();
    }

    const uniqueClientIds = Array.from(new Set(rows.map(r => r.id_cliente).filter(Boolean)));
    const clientMap: Record<number, { nome: string; fantasia: string }> = {};

    if (uniqueClientIds.length > 0) {
      try {
        const client = getSupabaseClient();
        if (client) {
          // Em lotes (04/11/2026): com todas as notas a lista de clientes encosta no teto de 1.000.
          // Leitura incompleta fica sem nomes, como um erro ficava.
          const leituraClientes = await lerPorIds<{ id_cliente: number; nome: string | null; fantasia: string | null }, number>(
            uniqueClientIds as number[],
            (lote) => client.from("clientes").select("id_cliente, nome, fantasia").in("id_cliente", lote),
            { chave: "id_cliente" }
          );
          const clientsData = leituraClientes.completo ? leituraClientes.data : null;

          if (clientsData) {
            for (const c of clientsData) {
              clientMap[c.id_cliente] = {
                nome: c.nome || "",
                fantasia: c.fantasia || ""
              };
            }
          }
        }
      } catch (err) {
        console.warn("[NfeService] Failed to fetch client names/fantasias:", err);
      }
    }

    // O que a lista mostra sem abrir a nota vem da proposta de origem e da
    // cobrança. Em lotes de 200 pedidos (04/11/2026): com todas as notas são
    // mais de 1.000 pedidos e mais de 1.000 cobranças, e a consulta única cortava
    // (a forma de cobrança vinha vazia em parte das notas).
    const idsInt = Array.from(new Set(rows.map((r) => Number(r.id_int)).filter((n) => Number.isFinite(n) && n > 0)));
    const propostaPorId = new Map<number, {
      cliente: string | null; id_cliente: number | null; id_faturado: number | null;
      vendedor: string | null; status_interno: string | null;
    }>();
    let socioPorProposta = new Map<number, string>();
    const cobrancaPorProposta = new Map<number, string>();

    const client = getSupabaseClient();
    if (client && idsInt.length > 0) {
      const [propostasLidas, cobrancasLidas] = await Promise.all([
        lerPorIds<{
          id_int: number; cliente: string | null; id_cliente: number | null; id_faturado: number | null;
          vendedor: string | null; status_interno: string | null;
        }, number>(
          idsInt,
          (lote) => client.from("propostas").select("id_int,cliente,id_cliente,id_faturado,vendedor,status_interno").in("id_int", lote),
          { chave: "id_int" }
        ),
        lerPorIds<{ id: string; id_int: number | null; tipo_cobranca: string | null; created_at: string | null }, number>(
          idsInt,
          (lote) => client.from("pagamentos_v2").select("id,id_int,tipo_cobranca,created_at").in("id_int", lote),
          { chave: "id" }
        )
      ]);
      const propostasRes = {
        data: propostasLidas.data,
        error: propostasLidas.error ?? (propostasLidas.completo ? null : { message: "leitura incompleta" })
      };
      // A paginação ordena pela chave; a regra "a mais recente vence" precisa da ordem por created_at.
      const cobrancasRes = {
        data: ordenarPorCreatedAt(cobrancasLidas.data, "asc"),
        error: cobrancasLidas.error ?? (cobrancasLidas.completo ? null : { message: "leitura incompleta" })
      };

      if (propostasRes.error) {
        console.warn("[NfeService] Nao foi possivel ler as propostas do historico:", propostasRes.error.message);
      } else {
        (propostasRes.data ?? []).forEach((p) => propostaPorId.set(Number(p.id_int), {
          cliente: p.cliente, id_cliente: p.id_cliente, id_faturado: p.id_faturado,
          vendedor: p.vendedor, status_interno: p.status_interno
        }));
        socioPorProposta = await buscarSociosPagadores(
          client,
          [...propostaPorId.entries()].map(([idInt, p]) => ({
            id_int: idInt,
            id_cliente: p.id_cliente != null ? Number(p.id_cliente) : null,
            id_faturado: p.id_faturado != null ? Number(p.id_faturado) : null
          }))
        );
      }

      if (cobrancasRes.error) {
        console.warn("[NfeService] Nao foi possivel ler as cobrancas do historico:", cobrancasRes.error.message);
      } else {
        // Ordem crescente: a última escrita vence, que é a cobrança mais recente.
        (cobrancasRes.data ?? []).forEach((c: { id_int: number | null; tipo_cobranca: string | null }) => {
          const idInt = Number(c.id_int);
          const tipo = String(c.tipo_cobranca ?? "").trim();
          if (Number.isFinite(idInt) && tipo) cobrancaPorProposta.set(idInt, tipo);
        });
      }
    }

    const nfeList = rows.map(row => {
      const model = mapSupabaseNfeRowToReadModel(row);
      const clientInfo = clientMap[row.id_cliente];
      if (clientInfo) {
        model.nome = clientInfo.nome;
        model.fantasia = clientInfo.fantasia;
      }

      const daProposta = propostaPorId.get(Number(row.id_int));
      model.vendedor_pedido = daProposta?.vendedor ?? null;
      model.status_pedido = daProposta?.status_interno ?? null;
      model.socio_pagador_nome = socioPorProposta.get(Number(row.id_int)) ?? null;
      model.cliente_principal_nome = daProposta?.cliente ?? null;
      model.cliente_principal_id = daProposta?.id_cliente ?? null;
      model.tipo_cobranca = cobrancaPorProposta.get(Number(row.id_int)) ?? null;

      return model;
    });

    console.log("[Nfe] Retrieved and mapped real data.", { count: nfeList.length });
    
    return {
      source: "supabase",
      nfeList
    };
  } catch (err) {
    console.log("[Nfe] Catch block error - falling back to mocks.", err);
    return buildMockResult();
  }
}

// ==========================================
// FASE 2: PERSISTÊNCIA E VALIDAÇÃO DE RASCUNHOS
// ==========================================

export async function getNfeById(id: string): Promise<SupabaseNfeRow | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data, error } = await client
    .from("notas_fiscais")
    .select("*")
    .eq("id", id)
    .single();
  if (error) {
    console.error("[NfeService] Error fetching note by id:", error);
    return null;
  }
  return data;
}

export async function getNfeItems(idNotaFiscal: string): Promise<SupabaseNfeItemRow[]> {
  const client = getSupabaseClient();
  if (!client) return [];
  const { data, error } = await client
    .from("notas_fiscais_itens")
    .select("*")
    .eq("id_nota_fiscal", idNotaFiscal)
    .order("numero_item", { ascending: true });
  if (error) {
    console.error("[NfeService] Error fetching items:", error);
    return [];
  }
  return data || [];
}

export async function getNfePagamentos(idNotaFiscal: string): Promise<SupabaseNfePagamentoRow[]> {
  const client = getSupabaseClient();
  if (!client) return [];
  const { data, error } = await client
    .from("notas_fiscais_pagamentos")
    .select("*")
    .eq("id_nota_fiscal", idNotaFiscal)
    .eq("ativo", true)
    .order("numero_parcela", { ascending: true });
  if (error) {
    console.error("[NfeService] Error fetching payments:", error);
    return [];
  }
  return data || [];
}

export async function getNfeValidationGeral(ref: string) {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data, error } = await client
    .from("vw_notas_fiscais_validacao_geral")
    .select("*")
    .eq("ref", ref)
    .maybeSingle();
  if (error) {
    console.error("[NfeService] Error fetching validation view data:", error);
    return null;
  }
  return data;
}

/** Status em que a nota ainda aceita a troca do transportador sem efeito colateral. */
function notaAceitaTrocaDeTransportador(status: string | null | undefined): boolean {
  const s = String(status ?? "").trim().toUpperCase();
  // PRONTA_PARA_ENVIO fica de fora: o gatilho `fn_resetar_status_nfe_ao_editar`
  // devolveria a nota a PENDENTE e apagaria o payload.
  return s === "PENDENTE" || s.startsWith("ERRO") || s.startsWith("REJEIT");
}

/**
 * Cadastro substituído na nota vira o canônico (09/11/2026).
 *
 * A criação já traduz (`canonizarTransportadora`), mas o rascunho gravado antes
 * — ou escolhido à mão com o 663 — levaria os Correios de Brasília. Decisão do
 * financeiro: na nota, Correios é sempre o 39975. Roda ao reabrir o rascunho e
 * ao preparar o envio, os dois momentos em que a nota ainda é rascunho; o
 * UPDATE repete status e id antigo, para duas telas não se atropelarem. Nota
 * autorizada nunca é tocada.
 */
export async function canonizarTransportadoraDaNota(ref: string): Promise<{ trocou: boolean; de?: number; para?: number }> {
  const client = getSupabaseClient();
  if (!client) return { trocou: false };
  const { data: linha, error } = await client
    .from("notas_fiscais")
    .select("id, status, id_transportadora_cliente")
    .eq("ref", ref)
    .maybeSingle();
  if (error || !linha) return { trocou: false };
  const nota = linha as { id: string; status: string | null; id_transportadora_cliente: number | null };
  const idAtual = nota.id_transportadora_cliente === null ? null : Number(nota.id_transportadora_cliente);
  if (!ehCadastroSubstituido(idAtual) || !notaAceitaTrocaDeTransportador(nota.status)) return { trocou: false };
  const idCanonico = canonizarTransportadora(idAtual);
  if (idCanonico === null) return { trocou: false };

  const { data: cadastro } = await client
    .from("clientes")
    .select("nome, fantasia")
    .eq("id_cliente", idCanonico)
    .maybeSingle();
  const linhaCadastro = cadastro as { nome?: string | null; fantasia?: string | null } | null;
  const nomeCanonico = String(linhaCadastro?.nome ?? linhaCadastro?.fantasia ?? "").trim();

  const { data: atualizada, error: erroUpdate } = await client
    .from("notas_fiscais")
    .update({ id_transportadora_cliente: idCanonico, transportadora: nomeCanonico || null })
    .eq("id", nota.id)
    .eq("status", String(nota.status))
    .eq("id_transportadora_cliente", idAtual as number)
    .select("id");
  if (erroUpdate) {
    console.warn("[NfeService] Nao foi possivel trocar a transportadora substituida da nota:", erroUpdate.message);
    return { trocou: false };
  }
  if (!atualizada || atualizada.length === 0) return { trocou: false };
  console.log(`[NfeService] Transportadora da nota ${ref}: cadastro ${idAtual} trocado por ${idCanonico}.`);
  return { trocou: true, de: idAtual as number, para: idCanonico };
}

export async function prepararEnvioNfe(ref: string) {
  const client = getSupabaseClient();
  if (!client) throw new Error("Supabase client absent");
  // Correios de Brasilia (663) ou franquia no rascunho viram o 39975 antes de
  // o payload ser montado.
  await canonizarTransportadoraDaNota(ref);
  const { data, error } = await client.rpc("fn_preparar_envio_nfe", { p_ref: ref });
  if (error) throw error;
  return data;
}

export async function montarPayloadNfe(ref: string) {
  const client = getSupabaseClient();
  if (!client) throw new Error("Supabase client absent");
  const { data, error } = await client.rpc("fn_montar_payload_nfe", { p_ref: ref });
  if (error) throw error;
  return data;
}

export async function getAlertasNfe(ref: string) {
  const client = getSupabaseClient();
  if (!client) throw new Error("Supabase client absent");
  const { data, error } = await client.rpc("fn_alertas_nfe", { p_ref: ref });
  if (error) throw error;
  return data;
}

/**
 * Empresa emitente a partir do texto gravado na proposta.
 * Exportada para a conferência do Faturar julgar exatamente a mesma empresa que
 * o rascunho vai gravar — se as duas divergirem, a conferência mente.
 */
export function resolverEmpresaEmitente(empresaTexto: string | null | undefined): number {
  const texto = (empresaTexto || "").toUpperCase();
  if (texto.includes("BIRO") || texto.includes("BIRÔ")) return 2;
  if (texto.includes("E3")) return 3;
  return 1;
}

/**
 * Código fiscal da forma de pagamento, a partir de `pagamentos_v2.tipo_cobranca`.
 *
 * POR QUE EXISTE
 *   O rascunho lia `propostas.forma_pagamento` — coluna que NÃO existe. O valor
 *   vinha sempre indefinido, virava "A combinar" e caía no default 15 (boleto).
 *   Era por isso que nota de PIX nascia como boleto.
 *
 * A ORDEM IMPORTA
 *   `E-CREDITO` contém "CREDITO", mas é uso de crédito do cliente, não cartão.
 *   Por isso os valores conhecidos são decididos primeiro, e só o que sobra cai
 *   na busca por palavra.
 *
 * SEM CAIXA
 *   `E-Faturado` e `E-FATURADO` convivem na base (173 e 104 registros). A
 *   comparação normaliza; os registros ficam como estão.
 */
export function codigoFiscalDaCobranca(tipoCobranca: string | null | undefined): string {
  const texto = String(tipoCobranca ?? "").trim().toUpperCase();
  if (!texto) return "15";

  // Valores conhecidos de pagamentos_v2.tipo_cobranca, decididos por igualdade.
  const CONHECIDOS: Record<string, string> = {
    PIX: "17",
    BOLETO: "15",
    CARD_PARCELADO: "03",
    CREDIT_CARD: "03",
    "E-FATURADO": "15",
    "E-CREDITO": "15"
  };
  if (CONHECIDOS[texto]) return CONHECIDOS[texto];

  if (texto.includes("PIX") || texto.includes("TRANSFERENCIA") || texto.includes("TED")) return "17";
  if (texto.includes("DINHEIRO")) return "01";
  if (
    texto.includes("CARTAO") ||
    texto.includes("CARTÃO") ||
    texto.includes("CARD") ||
    texto.includes("CREDITO") ||
    texto.includes("CRÉDITO") ||
    texto.includes("DEBITO") ||
    texto.includes("DÉBITO")
  ) {
    return "03";
  }
  return "15";
}

/** Modalidade do frete da NF-e a partir da modalidade declarada na proposta. */
export function codigoModalidadeFrete(
  modalidadeProposta: string | null | undefined,
  valorFrete: number
): number {
  const texto = String(modalidadeProposta ?? "").trim().toUpperCase();
  if (texto === "CIF") return 0; // por conta do emitente
  if (texto === "FOB") return 1; // por conta do destinatário
  if (texto === "RETIRA") return 9; // sem ocorrência de transporte
  // Sem modalidade declarada: mantém o comportamento antigo, derivado do valor.
  // A conferência do Faturar avisa quando há frete e não há modalidade.
  return valorFrete > 0 ? 0 : 9;
}

/**
 * Forma de cobrança negociada de um pedido, lida de pagamentos_v2.
 * Quando há mais de uma cobrança, vale a mais recente — hoje nenhum pedido da
 * fila tem formas divergentes, mas a regra precisa ser determinística.
 */
export async function getTipoCobrancaDoPedido(idInt: number): Promise<string | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data, error } = await client
    .from("pagamentos_v2")
    .select("tipo_cobranca, created_at")
    .eq("id_int", idInt)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    console.warn("[NfeService] Nao foi possivel ler a cobranca do pedido:", error.message);
    return null;
  }
  const tipo = String((data as { tipo_cobranca?: string } | null)?.tipo_cobranca ?? "").trim();
  return tipo || null;
}

/** `entrega`, `ENTREGA`, `Entrega` — a base guarda as três. */
export function ehEnderecoDeEntrega(tipoEndereco: string | null | undefined): boolean {
  return String(tipoEndereco ?? "").trim().toLowerCase().startsWith("entrega");
}

/**
 * Para onde a mercadoria vai, segundo o que a proposta decidiu.
 *
 * POR QUE EXISTE
 *   A UF de destino era decidida em três lugares que discordavam: aqui, pelo
 *   endereço apontado no pedido; na tela de detalhe, pelo `uf` do cadastro do
 *   cliente; e na RPC do payload, pelo endereço marcado como principal. Quando o
 *   cliente tem sede num estado e recebe em outro, o CFOP saía interestadual e o
 *   `local_destino` saía interno — a rejeição 732 da NFE-20872-001.
 *
 *   Manda `propostas.id_endereco_ent`: é onde a mercadoria vai, e é a escolha do
 *   pedido. CFOP e idDest passam a nascer da mesma UF.
 *
 * NÃO CHUTA
 *   Sem endereço apontado, devolve null. Quem chama decide o que fazer — e a
 *   conferência do Faturar já barra esse caso antes de chegar aqui.
 */
export interface DestinoFiscal {
  /** UF do endereço escolhido no pedido, em maiúsculas. */
  uf: string;
  idEndereco: string;
  /** O endereço apontado é de entrega (e não o principal do cliente). */
  ehEntrega: boolean;
}

/**
 * Quem PAGA a proposta — e portanto quem recebe o documento fiscal.
 *
 * `propostas.id_faturado` quando difere de `id_cliente`; quando nao difere, sao
 * a mesma pessoa. Sem excecao: a nota nunca sai contra o cliente da proposta
 * quando ha um pagador distinto (o cliente e quem encomenda; o pagador e quem a
 * SEFAZ tem de ver).
 */
export async function resolverPagador(idInt: number): Promise<number | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data } = await client
    .from("propostas")
    .select("id_cliente,id_faturado")
    .eq("id_int", idInt)
    .maybeSingle();
  const linha = data as { id_cliente: number | null; id_faturado: number | null } | null;
  if (!linha) return null;
  // Regra unica com a NFS-e (lib/fiscal/pagador-do-pedido).
  return idDoPagadorDoPedido(linha);
}

/**
 * O endereco PRINCIPAL de um cliente, lido do banco.
 *
 * A REGRA de escolha (e o porque do desempate) vive em
 * `@/lib/fiscal/endereco-principal` — modulo proprio porque tres features
 * dependem dela: esta, a aba Destinatario da NF e a reconsulta de CNPJ do
 * cadastro, que sobrescreve exatamente a linha que esta funcao elege.
 */
export async function resolverEnderecoPrincipal(
  idCliente: number
): Promise<{ id: string; uf: string; tipoEndereco: string | null } | null> {
  const client = getSupabaseClient();
  if (!client || !idCliente) return null;

  const { data } = await client
    .from("enderecos")
    .select("id,uf,tipo_endereco,data_criacao")
    .eq("id_cliente", idCliente);

  const escolhido = escolherEnderecoPrincipal(
    (data ?? []) as Array<{
      id: string;
      uf: string | null;
      tipo_endereco: string | null;
      data_criacao: string | null;
    }>
  );
  if (!escolhido) return null;

  const uf = String(escolhido.uf ?? "").trim().toUpperCase();
  if (!uf) return null;
  return { id: String(escolhido.id), uf, tipoEndereco: escolhido.tipo_endereco };
}

/**
 * Destino fiscal da nota: sai do endereco PRINCIPAL do PAGADOR.
 *
 * Antes saia do endereco apontado no pedido (`id_endereco_ent`), que e o de
 * ENTREGA e pode ser o do agenciador. Destinatario e destino tem de ser a mesma
 * pessoa, senao a nota sai no nome de um e no endereco de outro — a rejeicao 732.
 *
 * `ehEntrega` NAO virou "o principal e de entrega": continua sendo a pergunta do
 * PEDIDO, porque e ela que decide se a nota leva o bloco de entrega em endereco
 * distinto do destinatario. Isso preserva o comportamento atual do
 * `end_entrega`, que nao esta nesta etapa.
 */
export async function resolverDestinoFiscal(idInt: number): Promise<DestinoFiscal | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  const { data: propostaRow } = await client
    .from("propostas")
    .select("id_cliente,id_faturado,id_endereco_ent")
    .eq("id_int", idInt)
    .maybeSingle();

  const linha = propostaRow as {
    id_cliente: number | null;
    id_faturado: number | null;
    id_endereco_ent: string | null;
  } | null;
  if (!linha) return null;

  const idPagador = idDoPagadorDoPedido(linha);
  if (!idPagador) return null;

  const principal = await resolverEnderecoPrincipal(idPagador);
  if (!principal) return null;

  // O bloco de entrega continua olhando o endereco do PEDIDO — ver o comentario
  // acima. Sem endereco no pedido, nao ha entrega em endereco proprio.
  const idEnderecoDoPedido = String(linha.id_endereco_ent ?? "").trim();
  let ehEntrega = false;
  if (idEnderecoDoPedido && idEnderecoDoPedido !== principal.id) {
    const { data: enderecoRow } = await client
      .from("enderecos")
      .select("tipo_endereco")
      .eq("id", idEnderecoDoPedido)
      .maybeSingle();
    ehEntrega = ehEnderecoDeEntrega(
      (enderecoRow as { tipo_endereco?: string | null } | null)?.tipo_endereco
    );
  }

  return { uf: principal.uf, idEndereco: principal.id, ehEntrega };
}

/** O texto quando o pagador não tem endereço principal (02/12/2026, caso 26094). */
export function mensagemClienteSemPrincipal(idCliente: number): string {
  return `O cliente ${idCliente} não tem endereço principal. Abra o cadastro do cliente e marque um endereço como Principal.`;
}

/**
 * Por que `resolverDestinoFiscal` não achou destino, no texto que leva a quem
 * corrige. O destino é o endereço PRINCIPAL do pagador, não o do orçamento: o
 * texto antigo mandava escolher o endereço no orçamento, o que não resolvia.
 * Só lê; qualquer outra falha (leitura, pagador ausente, principal sem UF)
 * mantém o texto de antes.
 */
export async function motivoSemDestinoFiscal(idInt: number): Promise<string> {
  const generica = "O pedido não aponta um endereço de destino válido. Escolha o endereço no orçamento antes de faturar.";
  const client = getSupabaseClient();
  if (!client) return generica;
  const { data: propostaRow, error: erroProposta } = await client
    .from("propostas")
    .select("id_cliente,id_faturado")
    .eq("id_int", idInt)
    .maybeSingle();
  if (erroProposta || !propostaRow) return generica;
  const idPagador = idDoPagadorDoPedido(propostaRow as { id_cliente: number | null; id_faturado: number | null });
  if (!idPagador) return generica;
  const { data: enderecos, error: erroEnderecos } = await client
    .from("enderecos")
    .select("id,tipo_endereco,data_criacao")
    .eq("id_cliente", idPagador);
  if (erroEnderecos) return generica;
  const principal = escolherEnderecoPrincipal(
    (enderecos ?? []) as Array<{ id: string; tipo_endereco: string | null; data_criacao: string | null }>
  );
  return principal ? generica : mensagemClienteSemPrincipal(idPagador);
}

/**
 * CFOP de venda conforme a operação seja interna ou interestadual.
 *
 * SOBREVIVE como fallback: vale quando a nota tem natureza que não casa com o
 * catálogo — o caso das notas antigas — e como default do rascunho novo. Quem
 * tem natureza reconhecida usa `cfopDaNatureza`.
 */
export function cfopDeVenda(ufDestino: string, ufEmitente: string): string {
  return ufDestino.trim().toUpperCase() === ufEmitente.trim().toUpperCase() ? "5101" : "6101";
}

/**
 * `INTERNA` ou `INTERESTADUAL`, na grafia que o catálogo usa em
 * `destino_operacao`. `null` quando falta UF dos dois lados — sem as duas não há
 * como saber se a operação cruza fronteira, e chutar seria escolher imposto.
 */
export function destinoDaOperacao(
  ufDestino: string,
  ufEmitente: string
): "INTERNA" | "INTERESTADUAL" | null {
  const destino = String(ufDestino ?? "").trim().toUpperCase();
  const emitente = String(ufEmitente ?? "").trim().toUpperCase();
  if (!destino || !emitente) return null;
  return destino === emitente ? "INTERNA" : "INTERESTADUAL";
}

/**
 * O CFOP que os itens da nota devem carregar, dado a natureza escolhida.
 *
 * O PAR INTERNO/INTERESTADUAL NÃO ESTÁ MODELADO NO CATÁLOGO, e a chave que
 * pareceria natural não serve: `(tipo_operacao, destino_operacao)` não é única,
 * porque VENDA tem duas linhas INTERNA (5101 e 5108) e duas INTERESTADUAL
 * (6101 e 6108). Casar por ela devolveria 6108 como par de 5101 — outra
 * operação.
 *
 * Então a convenção numérica da SEFAZ entra só para MONTAR A CHAVE, nunca para
 * produzir o código: o primeiro dígito muda (5↔6 nas saídas, 1↔2 nas entradas) e
 * os três últimos permanecem. A busca é por
 * `(tipo_operacao, três últimos dígitos, destino_operacao)` — combinação única
 * nas 8 linhas de NF-e — e o CFOP devolvido é sempre um que EXISTE na tabela.
 *
 * Nunca inventa código. Devolve `null` — e quem chama mantém o que já tem —
 * quando a natureza não está no catálogo, quando falta UF, ou quando o par não
 * foi cadastrado.
 */
export function cfopDaNatureza(
  descricaoNatureza: string | null | undefined,
  ufDestino: string,
  ufEmitente: string,
  catalogo: readonly NaturezaOperacaoNfe[]
): string | null {
  const descricao = String(descricaoNatureza ?? "").trim();
  if (!descricao) return null;

  const escolhida = (catalogo ?? []).find((linha) => linha.descricao === descricao);
  if (!escolhida) return null; // natureza fora do catálogo: nada a derivar

  const destino = destinoDaOperacao(ufDestino, ufEmitente);
  if (!destino) return null;

  const sufixo = escolhida.cfop.slice(-3);
  const par = (catalogo ?? []).find(
    (linha) =>
      linha.tipoOperacao === escolhida.tipoOperacao &&
      linha.cfop.slice(-3) === sufixo &&
      linha.destinoOperacao === destino
  );

  return par ? par.cfop : null;
}

/** As tres situacoes tributarias do item, como o catalogo as guarda. */
export type TributacaoDoItem = {
  icms_situacao_tributaria: string | null;
  pis_situacao_tributaria: string | null;
  cofins_situacao_tributaria: string | null;
};

/**
 * A tributação que os itens da nota devem carregar, dada a natureza escolhida.
 *
 * Irmã de `cfopDaNatureza`: mesma fonte, mesma linha do catálogo, mesma regra de
 * casamento por `descricao`. Só não precisa da UF — tributação não muda por
 * cruzar fronteira, o CFOP é que muda.
 *
 * DOIS NULOS DIFERENTES, e a diferença importa:
 *
 *   RETORNO `null` — a natureza não está no catálogo. Não há o que derivar, e
 *   quem chama mantém o que já tem. Mesma semântica de `cfopDaNatureza`.
 *
 *   CAMPO `null` DENTRO DO RETORNO — o catálogo ENCONTROU a linha e ela diz que
 *   não decide. É o caso de 5202 e 6202: devolução espelha a nota de origem, e
 *   nenhum cadastro sabe qual é. O item nasce vazio de propósito, e
 *   `levantarPendencias` barra a emissão até alguém informar.
 *
 * Nunca inventa valor. `icms_origem` não passa por aqui: continua fixo em 0.
 */
export function tributacaoDaNatureza(
  descricaoNatureza: string | null | undefined,
  catalogo: readonly NaturezaOperacaoNfe[]
): TributacaoDoItem | null {
  const descricao = String(descricaoNatureza ?? "").trim();
  if (!descricao) return null;

  const escolhida = (catalogo ?? []).find((linha) => linha.descricao === descricao);
  if (!escolhida) return null;

  return {
    icms_situacao_tributaria: escolhida.icmsSituacaoTributaria,
    pis_situacao_tributaria: escolhida.pisSituacaoTributaria,
    cofins_situacao_tributaria: escolhida.cofinsSituacaoTributaria
  };
}

/**
 * UF da empresa emitente, lida de `empresas`. Não é constante no código de
 * propósito: um mapa fixo aqui viraria uma quarta fonte, livre para divergir do
 * cadastro — que é exatamente o problema que esta rodada resolve.
 */
export async function ufDaEmpresaEmitente(idEmpresa: number): Promise<string> {
  const client = getSupabaseClient();
  if (!client) return "";
  const { data } = await client.from("empresas").select("uf").eq("id", idEmpresa).maybeSingle();
  return String((data as { uf?: string | null } | null)?.uf ?? "").trim().toUpperCase();
}

/**
 * Distribui o peso resolvido da expedicao entre os itens da nota, devolvendo o
 * peso UNITARIO em gramas de cada um, na ordem recebida.
 *
 * POR QUE O RATEIO EXISTE
 *   O cabecalho da nota nao e escrito por nos: o trigger
 *   `fn_recalcular_peso_nfe_por_itens` reescreve `peso_liquido` e `peso_bruto`
 *   como a soma de `peso_total_gramas` dos itens, a cada INSERT/UPDATE/DELETE.
 *   Gravar o peso aferido direto no cabecalho duraria ate o primeiro save do
 *   rascunho, que regrava os itens e dispara o trigger de novo. Entao o peso
 *   tem de entrar PELOS ITENS: o rateio e o veiculo, nao o objetivo.
 *
 *   O outro trigger colabora sem precisar mudar: `fn_preencher_peso_unitario_nfe_item`
 *   so busca `produtos.peso` quando `peso_unitario_gramas` chega ZERO — valor
 *   nao-zero e preservado — e ele mesmo refaz `peso_total = round(qtd * unitario, 4)`.
 *
 *   Nada disso chega a SEFAZ: o bloco de itens do payload nao tem campo de peso
 *   (conferido: 18 chaves, nenhuma delas de peso). Ela ve o cabecalho e os volumes.
 *
 * A REGRA
 *   Proporcional ao peso teorico do item. Quando TODOS os teoricos sao zero —
 *   produtos sem peso cadastrado — cai para rateio por quantidade; sem esse
 *   desvio a divisao seria por zero e a nota sairia sem peso nenhum.
 *
 * PRECISAO
 *   `peso_unitario_gramas` e `numeric(14,4)` e o cabecalho arredonda em 3 casas.
 *   Simulado o caminho completo pelos dois triggers nas 25 expedicoes com peso
 *   aferido, as de varios itens inclusive: 25 de 25 reproduzem o peso resolvido,
 *   erro maximo 0,000 kg.
 */
export function ratearPesoNosItens(
  itens: Array<{ quantidade?: number | null; pesoTotal?: number | null }>,
  pesoTotalGramas: number
): number[] {
  const somaTeorica = itens.reduce((soma, item) => soma + (item.pesoTotal || 0), 0);
  const somaQuantidade = itens.reduce((soma, item) => soma + (item.quantidade || 0), 0);

  return itens.map((item) => {
    const quantidade = item.quantidade || 0;
    if (quantidade <= 0 || pesoTotalGramas <= 0) return 0;

    const proporcao =
      somaTeorica > 0
        ? (item.pesoTotal || 0) / somaTeorica
        : somaQuantidade > 0
          ? quantidade / somaQuantidade
          : 0;

    return Number(((pesoTotalGramas * proporcao) / quantidade).toFixed(4));
  });
}

/**
 * Os status em que um rascunho pode ser DESCARTADO.
 *
 * Espelha, e não substitui, o guarda de `fn_excluir_rascunho_nfe`: a palavra
 * final é do banco, que além do status ainda recusa nota com número, chave,
 * protocolo, XML, DANFE ou evento registrado. Esta lista existe só para a tela
 * não oferecer uma ação que o banco vai negar.
 *
 * NÃO AMPLIE ESTA LISTA sem mudar a função: incluir AUTORIZADA aqui não
 * apagaria nada, só trocaria o "não aparece" por um erro na cara do operador.
 */
export const STATUS_DESCARTAVEIS_NFE = [
  "RASCUNHO",
  "PENDENTE",
  "ERRO_VALIDACAO",
  "ERRO_ENVIO",
  "PRONTA_PARA_ENVIO"
] as const;

export type ResultadoDescarte = { ok: boolean; mensagem: string; erro?: string };

/**
 * Descarta um rascunho de NF-e que nunca foi transmitido.
 *
 * Apaga a nota e as filhas (itens e pagamentos) por `fn_excluir_rascunho_nfe`,
 * que existe desde antes e já trata os casos difíceis. Aqui não há regra
 * nenhuma: a decisão de recusar é do banco, e o motivo dele é o que a tela
 * mostra. Duplicar a checagem no cliente só criaria duas verdades.
 */
export async function excluirRascunhoNfe(ref: string): Promise<ResultadoDescarte> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, mensagem: "Sem conexão com o banco.", erro: "SEM_CLIENTE" };

  const { data, error } = await client.rpc("fn_excluir_rascunho_nfe", { p_ref: ref });
  if (error) {
    console.error("[NfeService] Erro ao descartar rascunho:", error.message);
    return { ok: false, mensagem: error.message, erro: "RPC" };
  }

  const resposta = (data ?? {}) as { ok?: boolean; mensagem?: string; erro?: string };
  return {
    ok: resposta.ok === true,
    mensagem: String(resposta.mensagem ?? ""),
    erro: resposta.erro
  };
}

/** A proposta como `getPropostaDetailById` devolve, ja conferida como nao nula. */
export type PropostaDaNota = NonNullable<Awaited<ReturnType<typeof getPropostaDetailById>>>;

/** O transporte e o peso com que uma nota do pedido nasce. */
export type TransporteDaNota = {
  valorFrete: number;
  modalidadeFrete: number;
  pesoNotaGramas: number;
  pesoPorItem: number[];
  idTransportadoraNota: number | null;
  transportadoraNota: string;
  qtdVolumesNota: number;
  especieVolumesNota: string;
};

/**
 * Frete, peso, transportadora e volumes de uma nota que nasce do pedido.
 *
 * Saiu de dentro de `createOrReuseNfeDraft` (14/12/2026) sem mudar uma linha da
 * regra, para a remessa antecipada (`criarRascunhoRemessaAntecipada`) nascer com
 * o MESMO transporte e o MESMO peso que a venda do pedido teria. Os comentarios
 * abaixo sao os de la.
 */
export async function resolverTransporteDaNota(idInt: number, proposta: PropostaDaNota): Promise<TransporteDaNota> {
  const client = getSupabaseClient();
  if (!client) throw new Error("Supabase client not initialized");

  const valorFrete = (proposta.resumo?.semArredondar?.frete ?? proposta.resumo?.frete) || 0;
  const modalidadeFrete = codigoModalidadeFrete(proposta.modalidadeFrete, valorFrete);

  let totalPeso = 0;
  if (proposta.itens) {
    proposta.itens.forEach(it => {
      totalPeso += it.pesoTotal || 0;
    });
  }

  // O PESO DA NOTA PASSA A SER O DA EXPEDICAO, NAO O DO CATALOGO.
  //
  // Ate aqui a nota copiava `produtos_proposta.peso_total` — o peso teorico do
  // cadastro do produto — e ignorava a balanca, mesmo com o pedido pesado no
  // banco ha dias. Das 4 notas autorizadas comparaveis, as 4 divergiam do
  // aferido; uma delas em 28%.
  //
  // A precedencia NAO e escrita aqui: e a de `resolverPesoExpedicao`
  // (features/expedicao/lib/peso.ts), a mesma que a etiqueta, a declaracao de
  // conteudo, a prepostagem dos Correios e a recotacao ja usam. A NF-e era o
  // quinto consumidor e o unico fora da regra; passa a ser o quinto DENTRO
  // dela. Nivel 4 da precedencia e exatamente o teorico de antes, entao pedido
  // sem expedicao pesada continua saindo como sempre saiu.
  const { data: expedicaoRow } = await client
    .from("expedicoes")
    .select("peso_kg, peso_bruto_kg, id_transportadora_cliente, transportadora_nome, qtd_volumes, tipo_volume, categoria_frete")
    .eq("id_int", idInt)
    .maybeSingle();

  const expedicao = expedicaoRow as {
    peso_kg?: number | null;
    peso_bruto_kg?: number | null;
    id_transportadora_cliente?: number | null;
    transportadora_nome?: string | null;
    categoria_frete?: string | null;
    qtd_volumes?: number | null;
    tipo_volume?: string | null;
  } | null;
  const freteEscolhido = proposta.fretes?.find(f => f.id === proposta.freteEscolhidoId);

  const { pesoKg: pesoResolvidoKg, origem: pesoOrigem } = resolverPesoExpedicao({
    pesoAferidoKg: expedicao?.peso_kg,
    pesoBrutoKg: expedicao?.peso_bruto_kg,
    pesoCotadoGramas: freteEscolhido?.pesoUsado,
    pesoTeoricoGramas: totalPeso
  });

  // Sem nenhuma fonte utilizavel o resolvedor devolve null; ai vale o teorico,
  // que e o que a nota ja fazia.
  const pesoNotaGramas = pesoResolvidoKg !== null ? pesoResolvidoKg * 1000 : totalPeso;

  console.log(
    `[NfeService] Peso da nota #${idInt}: ${(pesoNotaGramas / 1000).toFixed(3)} kg ` +
      `(origem: ${pesoOrigem ?? "nenhuma"}; teorico do catalogo era ${(totalPeso / 1000).toFixed(3)} kg)`
  );

  const pesoPorItem = ratearPesoNosItens(proposta.itens ?? [], pesoNotaGramas);

  // TRANSPORTADORA E VOLUMES NASCEM PREENCHIDOS — Etapa 2.
  //
  // O `nfeInsert` nao semeava transportadora nenhuma: toda nota nascia com
  // `transportadora` e `id_transportadora_cliente` nulos, e alguem escolhia a
  // mao na aba Transporte/Frete. Media em 26/08/2026: 1 de 19 notas com o dado.
  // Volumes era pior — `1` e "CAIXA" FIXOS no codigo, ignorando o que o
  // expedidor contou e classificou na bancada.
  //
  // PRECEDENCIA: expedicao primeiro, proposta como fallback.
  //   A expedicao vem depois no fluxo e ja passou pela conferencia do despacho,
  //   entao quando ela existe e a fonte mais forte. A proposta cobre o resto —
  //   e o resto e grande: 10 das 19 notas de hoje foram criadas ANTES de haver
  //   expedicao (5 sem expedicao ate agora, 5 com expedicao criada depois).
  //
  // O ID E O NOME SAO RESOLVIDOS SEPARADAMENTE, de proposito: 16 das 27
  // expedicoes com nome de transportadora estao SEM o id. Exigir os dois juntos
  // jogaria fora o nome nesses casos.
  const idTransportadoraVinculado =
    expedicao?.id_transportadora_cliente ?? proposta.idTransportadoraCliente ?? null;

  // PEDIDO DOS CORREIOS SEM VINCULO usa o 39975 (09/11/2026, decisao do
  // financeiro). Era o caso da maioria: o vinculo so era gravado no clique do
  // card, e a nota da 24497 (NF 7762) saiu sem transportador nenhum.
  const correiosSemVinculo =
    idTransportadoraVinculado === null &&
    pedidoEhDosCorreios({
      modalidade: proposta.modalidadeFrete,
      card: proposta.fretes?.find((f) => f.id === proposta.freteEscolhidoId) ?? null,
      transporteCategoria: proposta.transporteCategoria ?? null,
      categoriaFrete: proposta.categoriaFrete ?? null,
      categoriaFreteExpedicao: expedicao?.categoria_frete ?? null
    });
  const idTransportadoraBruto = correiosSemVinculo ? TRANSPORTADORAS_PARCEIRAS.CORREIOS : idTransportadoraVinculado;

  // Um cadastro pode ter sido substituido por outro — os Correios chegaram em
  // tres (a franquia Beluno e a sede de Brasilia, 663, viram o 39975). Quem vale
  // na nota e o cadastro canonico (ver `transportadoras-parceiras.ts`).
  // AZUL (09/12/2026): o 808 (SVT) com frete da Azul vira o 70362, AZUL LINHAS
  // AEREAS (`transportadoraDoFrete`). Pedido aberto com o 808 gravado sai na nota
  // com a Azul sem gravar nada na proposta nem na expedicao. Frete proprio da
  // SVT, sem Azul no card, continua SVT.
  const idTransportadoraNota = transportadoraDoFrete({
    id: idTransportadoraBruto,
    modalidade: proposta.modalidadeFrete,
    card: freteEscolhido ?? null
  });
  // O nome da expedicao ("Correios", "SVT TRANSPORTES") nao serve quando o id veio
  // da regra: o nome sai do cadastro, junto com o CNPJ que o payload le dele.
  const transportadoraFoiTraduzida =
    ehCadastroSubstituido(idTransportadoraBruto) ||
    correiosSemVinculo ||
    (idTransportadoraBruto !== null && idTransportadoraNota !== canonizarTransportadora(idTransportadoraBruto));

  // Nome vindo da expedicao NAO serve quando o id foi traduzido: ele descreve o
  // cadastro antigo, e o payload manda nome e CNPJ juntos. Nome de um, documento
  // de outro seria pior que campo vazio.
  let transportadoraNota = transportadoraFoiTraduzida
    ? ""
    : String(expedicao?.transportadora_nome ?? "").trim();
  if (!transportadoraNota && idTransportadoraNota) {
    // Tem vinculo mas ninguem escreveu o nome: busca no cadastro em vez de
    // deixar o campo vazio numa nota que ja sabe quem e o transportador.
    const { data: transpRow } = await client
      .from("clientes")
      .select("nome, fantasia")
      .eq("id_cliente", idTransportadoraNota)
      .maybeSingle();
    const transp = transpRow as { nome?: string | null; fantasia?: string | null } | null;
    transportadoraNota = String(transp?.nome ?? transp?.fantasia ?? "").trim();
  }

  // Volumes: o que a bancada contou. Sem expedicao, os mesmos valores de antes.
  // `> 0` e nao `??` porque zero volume nao e informacao, e um `0` gravado aqui
  // sairia no bloco de volumes do payload como carga inexistente.
  const qtdVolumesExpedicao = Number(expedicao?.qtd_volumes ?? 0);
  const qtdVolumesNota = qtdVolumesExpedicao > 0 ? qtdVolumesExpedicao : 1;
  const especieVolumesNota = String(expedicao?.tipo_volume ?? "").trim() || "CAIXA";

  console.log(
    `[NfeService] Transporte da nota #${idInt}: transportadora="${transportadoraNota || "(vazia)"}" ` +
      `id=${idTransportadoraNota ?? "null"} volumes=${qtdVolumesNota} especie="${especieVolumesNota}" ` +
      `(expedicao ${expedicao ? "existe" : "AINDA NAO EXISTE"}${transportadoraFoiTraduzida ? `; cadastro ${idTransportadoraBruto} traduzido para ${idTransportadoraNota}` : ""})`
  );

  return {
    valorFrete,
    modalidadeFrete,
    pesoNotaGramas,
    pesoPorItem,
    idTransportadoraNota,
    transportadoraNota,
    qtdVolumesNota,
    especieVolumesNota
  };
}

/**
 * As linhas de `notas_fiscais_itens` de uma nota que nasce do pedido.
 *
 * Tambem saiu de `createOrReuseNfeDraft` (14/12/2026) sem mudar a regra: a venda
 * e a remessa antecipada copiam os itens do pedido do mesmo jeito. Quem muda entre
 * as duas e so o CFOP e a tributacao, que chegam por parametro.
 */
export function itensDaNotaPelaProposta(
  proposta: PropostaDaNota,
  args: {
    idNota: string;
    ref: string;
    idInt: number;
    cfop: string;
    tributacao: ReturnType<typeof tributacaoDaNatureza>;
    pesoPorItem: number[];
    valoresDosItens: ReturnType<typeof valoresDosItensDaNota>;
  }
) {
  const { idInt, pesoPorItem, valoresDosItens } = args;
  const cfopDosItens = args.cfop;
  const tributacaoDosItens = args.tributacao;
  const newNfe = { id: args.idNota, ref: args.ref };
  return (proposta.itens ?? []).map((item, idx) => {
    // O TOTAL DO ITEM NA NOTA PARTE DO SUBTOTAL DA PROPOSTA — nao `qtd x unitario`.
    //
    // `produtos_proposta.valor_sub_total` ja e mantido correto pelo trigger
    // `calcular_valor_sub_total`, que faz `qtd * (valor_base + valor_extra) + fixo`.
    // Montar o item da nota por `quantidade * valorUnitario` lia so o `valor_base`
    // e jogava fora DUAS parcelas do preco:
    //
    //   - `fixo`, o custo por LOTE (nao por unidade), presente em 1.129 dos 1.223
    //     itens da base — no pedido 20928 sao os 40,00 que faziam a nota sair
    //     160,00 onde a proposta diz 200,00;
    //   - `valor_extra`, o acrescimo unitario das variacoes escolhidas.
    //
    // Partir do subtotal corrige as duas de uma vez, porque as duas ja estao nele.
    //
    // O BONUS ENTRA EM `propostas.valor_total`, e por isso entra aqui.
    //   `subtotalBruto` e o espelho fiel de `valor_sub_total`: mesma formula do
    //   trigger, SEM o bonus — o trigger reescreve a coluna com o valor cheio. Ja
    //   `propostas.valor_total` sai COM o bonus (na 22066: produtos 151,00 brutos,
    //   135,90 com os 10%, total 147,53). Ate 14/09/2026 este comentario dizia o
    //   contrario, a nota partia do bruto e fechava acima da proposta.
    //   `valoresDosItensDaNota` parte do bruto e aplica o bonus do cliente,
    //   arredondando no centavo; sem bonus devolve o bruto, como antes.
    const quantidade = item.quantidade || 0;

    // O unitario da nota e esse total diluido na quantidade, em DEZ casas:
    // `notas_fiscais_itens.valor_unitario` e `numeric(16,10)` desde 11/09/2026 e
    // o layout 4.00 aceita vUnCom em 11v0-10.
    //
    // `valor_bruto` e o total do item, mas quem da a palavra final e o banco: o
    // trigger `fn_calcular_valor_bruto_nfe_item` reescreve esta coluna como
    // `round(quantidade * valor_unitario, 2)` em todo INSERT/UPDATE. Com 10 casas
    // os dois numeros coincidem: o erro por unidade e 0,5 x 10^-10, que so
    // desloca um centavo com quantidade acima de 10^8 — a maior da base hoje e
    // 115.830. Em 4 casas, 450 dos 1.397 itens divergiam, ate R$ 5,25 num item.
    const { valorBruto, valorUnitario } = valoresDosItens[idx];

    // Peso vindo do rateio do peso da expedicao, nao mais o teorico do item.
    // `peso_total_gramas` acompanha a formula do trigger — que vai refaze-lo
    // de qualquer jeito — para a linha nascer coerente.
    const pesoUnitario = pesoPorItem[idx] ?? 0;
    const pesoTotal = Number((quantidade * pesoUnitario).toFixed(4));

    return {
      id_nota_fiscal: newNfe.id,
      ref: newNfe.ref,
      id_int: idInt,
      id_produtos_proposta: typeof item.id === "number" ? item.id : null,
      id_produto: item.id_produto,
      numero_item: idx + 1,
      codigo_produto: String(item.produto?.id_produto || item.id_produto),
      // Nome na nota fiscal do produto, copiado na venda (30/11/2026); sem ele, o nome de hoje.
      descricao: nomeDoItemNaNota(item.nomeFiscal, item.nome) || "Item sem descrição",
      ncm: item.produto?.ncm || "49119900",
      cfop: cfopDosItens,
      unidade_comercial: "UN",
      unidade_tributavel: "UN",
      quantidade: item.quantidade,
      valor_unitario: valorUnitario,
      valor_bruto: valorBruto,
      quantidade_tributavel: item.quantidade,
      valor_unitario_tributavel: valorUnitario,
      // `icms_origem` continua fixo no código: não vem do catálogo.
      icms_origem: 0,
      icms_situacao_tributaria: tributacaoDosItens?.icms_situacao_tributaria ?? null,
      pis_situacao_tributaria: tributacaoDosItens?.pis_situacao_tributaria ?? null,
      cofins_situacao_tributaria: tributacaoDosItens?.cofins_situacao_tributaria ?? null,
      ativo: true,
      peso_unitario_gramas: pesoUnitario,
      peso_total_gramas: pesoTotal
    };
  });
}

export async function createOrReuseNfeDraft(idInt: number): Promise<SupabaseNfeRow> {
  const client = getSupabaseClient();
  if (!client) throw new Error("Supabase client not initialized");

  // 1. Já existe rascunho de VENDA em aberto? Então é ele — não nasce outro.
  //
  //    `tipo_nota is null` É O FILTRO QUE FALTAVA, e a falta era visível: o
  //    pedido 22192 tinha um rascunho de venda (NFE-22192-002) e um de REMESSA
  //    (NFE-22192-003), e esta consulta, sem filtro de tipo, devolvia a REMESSA.
  //    Clicar em Faturar abria a remessa como se fosse a nota de venda do
  //    pedido — outro destinatário, outro valor, outra natureza.
  //
  //    A remessa tem caminho próprio (`criarRascunhoRemessa`), que reaproveita o
  //    rascunho de remessa dela. Um nunca é o outro.
  //
  //    A ORDEM É EXPLÍCITA porque `limit(1)` sem ordem devolve a linha que o
  //    Postgres quiser. Com dois rascunhos de venda em aberto, o que vale é o
  //    mais antigo: é o que o operador começou primeiro.
  const { data: existing } = await client
    .from("notas_fiscais")
    .select("*")
    .eq("id_int", idInt)
    .eq("status", "PENDENTE")
    .is("tipo_nota", null)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (existing) {
    console.log(`[NfeService] Reusing existing draft for id_int=${idInt}, ref=${existing.ref}`);
    // Rascunho gravado com o 663 (Correios de Brasilia) reabre ja com o 39975.
    const troca = await canonizarTransportadoraDaNota(existing.ref);
    if (troca.trocou) {
      const { data: relida } = await client.from("notas_fiscais").select("*").eq("id", existing.id).maybeSingle();
      if (relida) return relida;
    }
    return existing;
  }

  // 2. Carregar detalhes da proposta comercial
  const proposta = await getPropostaDetailById(idInt);
  if (!proposta) {
    throw new Error(`Proposta #${idInt} não encontrada para faturamento.`);
  }

  // 3. Determinar próximo sufixo incremental da referência
  const { data: siblingNotes } = await client
    .from("notas_fiscais")
    .select("ref")
    .eq("id_int", idInt);

  let nextSuffix = 1;
  if (siblingNotes && siblingNotes.length > 0) {
    siblingNotes.forEach(note => {
      const parts = note.ref.split("-");
      const suffix = parseInt(parts[parts.length - 1], 10);
      if (!isNaN(suffix) && suffix >= nextSuffix) {
        nextSuffix = suffix + 1;
      }
    });
  }
  const ref = `NFE-${idInt}-${String(nextSuffix).padStart(3, "0")}`;

  // 4. Mapear empresa emitente
  const idEmpresa = resolverEmpresaEmitente(proposta.empresa);

  // 4b. O que a origem diz sobre cobrança e endereço de entrega.
  //     A cobrança vem de pagamentos_v2 — `propostas` não tem forma de pagamento.
  //     O endereço de entrega só é "de entrega" quando `id_endereco_ent` aponta
  //     para um endereço marcado como tal; caso contrário a nota usa o principal.
  const tipoCobranca = await getTipoCobrancaDoPedido(idInt);

  // O destino sai de uma fonte só: o endereço apontado no pedido. Dele nascem a
  //  UF, o CFOP e — depois de a RPC ser alinhada — o local_destino.
  const destino = await resolverDestinoFiscal(idInt);
  if (!destino) {
    throw new Error(await motivoSemDestinoFiscal(idInt));
  }

  // 5. Determinar parametrização fiscal básica e CFOP
  const ufEmitente = await ufDaEmpresaEmitente(idEmpresa);
  if (!ufEmitente) {
    throw new Error("A empresa emitente está sem UF cadastrada. Corrija em Empresas antes de faturar.");
  }
  const ufDest = destino.uf;
  const operacaoInterna = ufDest === ufEmitente;
  const cfopDefault = cfopDeVenda(ufDest, ufEmitente);

  // A NATUREZA DO RASCUNHO NOVO SAI DO CATÁLOGO, e os DOIS campos são gravados.
  //
  // Antes daqui saía um literal — `VENDA DE PRODUCAO PROPRIA` — e
  // `drop_natureza_op` não era mandado. Isso funcionava enquanto a trigger
  // `fn_defaults_rascunho_nfe` reescrevia os dois incondicionalmente. Ela deixou
  // de reescrever em 28/08 (virou rede de segurança, só age com os dois vazios),
  // e como o literal chega preenchido a trigger não age: o rascunho nasceria com
  // `drop_natureza_op` NULO e uma quarta grafia de "venda de produção própria".
  //
  // Nota sem `drop_natureza_op` não casa com o catálogo — e sem casar não há
  // CFOP a derivar, que é justamente o que esta rodada existe para fazer.
  //
  // O default de CFOP não muda: 5101 dentro do estado, 6101 fora.
  const catalogoNaturezas = await getNaturezasOperacaoNfe();
  const naturezaDoCatalogo = catalogoNaturezas.find((linha) => linha.cfop === cfopDefault) ?? null;
  const naturezaDefault =
    naturezaDoCatalogo?.natureza ??
    (operacaoInterna ? "VENDA DE PRODUCAO PROPRIA" : "VENDA DE PRODUCAO PROPRIA DEST. OUTRO ESTADO");
  const dropNaturezaDefault = naturezaDoCatalogo?.descricao ?? null;

  // O CFOP dos itens deriva da natureza da nota. Catálogo fora do ar ou linha
  // ausente cai no cálculo por UF, que é o comportamento de sempre.
  const cfopDosItens =
    cfopDaNatureza(dropNaturezaDefault, ufDest, ufEmitente, catalogoNaturezas) ?? cfopDefault;

  // A tributação sai da MESMA linha do catálogo. Para o rascunho novo, que
  // nasce sempre em venda de produção própria, isso dá 102/99/99 — os mesmos
  // valores que eram literais aqui.
  //
  // `null` só acontece com o catálogo fora do ar. Nesse caso o campo vai VAZIO
  // e a decisão fica com `trg_autopreencher_fiscal_nfe_item`, que preenche pelo
  // cadastro do produto. Repetir o literal aqui seria inventar tributação num
  // momento em que o app admite não saber.
  const tributacaoDosItens = tributacaoDaNatureza(dropNaturezaDefault, catalogoNaturezas);

  // ETAPA C — o destinatario da nota e o PAGADOR, nao o cliente da proposta.
  // O cliente encomenda; em parte dos casos e um agenciador com procuracao para
  // comprar em nome de outra empresa, e e essa outra que a SEFAZ tem de ver.
  // Boleto e cobranca ja saiam assim; a nota era a ultima que faltava.
  //
  // Vale so para rascunho NOVO: nada existente e reescrito. Rascunho em erro nao
  // e reaproveitado (a busca acima exige status PENDENTE), entao refaturar um
  // pedido antigo cria um rascunho novo, ja com o pagador.
  const idPagador = (await resolverPagador(idInt)) ?? proposta.cliente?.idCliente ?? null;
  let documentoPagador = proposta.cliente?.documento || "";
  let tipoContribuinteDoCadastro: string | null = null;
  if (idPagador) {
    // Uma consulta so, sempre — antes ela so acontecia quando o pagador era um
    // terceiro, porque o documento do proprio cliente ja vinha da proposta. O
    // `tipo_contribuinte` nao vem: a proposta nao carrega esse campo.
    const { data: pagadorRow } = await client
      .from("clientes")
      .select("documento,tipo_contribuinte")
      .eq("id_cliente", idPagador)
      .maybeSingle();
    const cadastroPagador = pagadorRow as {
      documento?: string | null;
      tipo_contribuinte?: string | null;
    } | null;
    if (idPagador !== proposta.cliente?.idCliente) {
      documentoPagador = String(cadastroPagador?.documento ?? "");
    }
    tipoContribuinteDoCadastro = cadastroPagador?.tipo_contribuinte ?? null;
  }

  const isCNPJ = documentoPagador.replace(/\D/g, "").length > 11;

  // O TIPO DE CONTRIBUINTE AGORA SAI DO CADASTRO DO PAGADOR.
  //
  // Ate 25/08/2026 ele era puro palpite por documento: CNPJ virava 1
  // (Contribuinte ICMS) e CPF virava 9. O palpite acerta o CPF e erra o CNPJ com
  // frequencia — a maioria dos clientes PJ da base nao e contribuinte de ICMS, e
  // declarar 1 para quem nao tem inscricao estadual e o caminho da rejeicao.
  //
  // O cadastro passa na frente; o palpite fica como rede, para quando o cadastro
  // nao tem valor traduzivel (vazio, NULL ou grafia nao reconhecida). Nenhum
  // rascunho existente e reescrito: isto roda so na criacao.
  const tipoContribuinte = Number(
    normalizarTipoContribuinte(tipoContribuinteDoCadastro) ??
      tipoContribuintePorDocumento(documentoPagador)
  );

  // `consumidor_final` SEGUE O TIPO DE CONTRIBUINTE, e nao mais o documento.
  //
  // A SEFAZ recusa a combinacao "nao contribuinte comprando para revenda" pela
  // regra E16a-40 (rejeicao 696): tipo 9 com consumidor final 0 nao existe. Era
  // exatamente o que nascia aqui, porque o tipo vinha do cadastro e o consumidor
  // final vinha do documento — um CNPJ cadastrado como 9 saia 9 + 0.
  //
  // CPF CONTINUA SEMPRE 1, em qualquer cenario. Sao 31 cadastros de pessoa
  // fisica marcados como tipo 2 na base, quase certamente erro de cadastro:
  // segui-los faria a nota declarar que a pessoa vai revender a mercadoria.
  // Entre repetir o erro do cadastro e ignora-lo, a nota ignora.
  //
  // Muda um caso so, e e o que motivou a correcao: CNPJ com cadastro tipo 9.
  // CNPJ tipo 1 e 2 seguem em 0, e CNPJ sem tipo cai no palpite por documento
  // (1) e tambem segue em 0 — nada mais se move.
  const consumidorFinal = isCNPJ && tipoContribuinte !== 9 ? 0 : 1;

  // Frete, peso, transportadora e volumes: `resolverTransporteDaNota`, a mesma
  // regra que a remessa antecipada usa (14/12/2026). O corpo e o que estava aqui.
  const {
    valorFrete,
    modalidadeFrete,
    pesoNotaGramas,
    pesoPorItem,
    idTransportadoraNota,
    transportadoraNota,
    qtdVolumesNota,
    especieVolumesNota
  } = await resolverTransporteDaNota(idInt, proposta);

  const pgtoConfigurado = Boolean(tipoCobranca);

  const nfeInsert = {
    id_int: idInt,
    // Destinatario = pagador (Etapa C). Todo o resto do cadastro — nome, CNPJ,
    // IE, indicador de IE — acompanha sozinho pelo join da RPC, que casa por
    // `nf.id_cliente`.
    id_cliente: idPagador,
    id_empresa: idEmpresa,
    ref,
    ambiente: "homologacao",
    modelo: "55",
    status: "PENDENTE",
    // Os valores de antes do arredondamento em centavos da tela (06/11/2026):
    // o rascunho da NF-e grava o que sempre gravou.
    valor_produtos: (proposta.resumo?.semArredondar?.subtotalProdutos ?? proposta.resumo?.subtotalProdutos) || 0,
    valor_desconto: (proposta.resumo?.semArredondar?.descontoGeral ?? proposta.resumo?.descontoGeral) || 0,
    valor_frete: valorFrete,
    valor_total_nf: (proposta.resumo?.semArredondar?.valorTotal ?? proposta.resumo?.valorTotal) || 0,
    cond_pgto: pgtoConfigurado,
    forma_pgto: tipoCobranca || "A Vista",
    // O RASCUNHO NASCE SEM ENDEREÇO DE ENTREGA, sempre.
    //
    // Até 18/09/2026 a criação copiava o endereço de entrega do pedido para cá,
    // e a nota abria com o checkbox "Usar endereço de entrega diferente" já
    // marcado. A NFE-22247-001 abriu assim para apontar um endereço IGUAL ao
    // principal — e ninguém tinha escolhido nada: a nota nasceu 0,27 segundo
    // antes de ser lida.
    //
    // O endereço diferente é exceção, e quem decide é o operador. Além disso,
    // gravar aqui apagava a distinção: `end_entrega` marcado passava a
    // significar as duas coisas ao mesmo tempo, "o sistema copiou do pedido" e
    // "alguém escolheu". Agora só o Salvar da tela escreve estes dois campos, e
    // marca gravada quer dizer uma coisa só.
    //
    // De quebra, o texto sai certo: a tela grava o JSON com a chave
    // `logradouro`, que é a que `fn_montar_payload_nfe` lê. Aqui a chave era
    // `endereco`, e o nome da rua sumia das informações complementares —
    // "4168, LOJA 101, ..." em vez de "RODOVIA RST-509, 4168, LOJA 101, ...".
    end_entrega: false,
    endereco_entrega_observacao: null,
    natureza_operacao: naturezaDefault,
    drop_natureza_op: dropNaturezaDefault,
    tipo_documento: 1, // Saída
    finalidade_emissao: 1, // Normal
    consumidor_final: consumidorFinal,
    presenca_comprador: 2, // Internet
    tipo_contribuinte: tipoContribuinte,
    modalidade_frete: modalidadeFrete,
    id_transportadora_cliente: idTransportadoraNota,
    transportadora: transportadoraNota || null,
    quantidade_volumes: qtdVolumesNota,
    especie_volumes: especieVolumesNota,
    // O NUMERO DO PEDIDO VAI NAS INFORMACOES COMPLEMENTARES.
    //
    // `fn_montar_payload_nfe` concatena este campo com o endereco de entrega em
    // `informacoes_adicionais_contribuinte` — entao basta gravar aqui para o
    // numero aparecer na nota, sem tocar na funcao do banco. O campo esta vazio
    // em todas as notas anteriores a 16/09/2026, e nenhuma delas e reescrita:
    // isto vale so para rascunho novo.
    //
    // Observacao para a nota fiscal do pedido (`propostas.obs_nota_fiscal`,
    // 11/11/2026): vai na linha de baixo, sem apagar o "Pedido N". O bloco 10
    // (`obs_proposta`) e interno e NAO entra. Rascunho que ja existia nao muda
    // aqui: a tela da nota oferece "Incluir".
    informacoes_complementares: complementaresComObservacao(`Pedido ${idInt}`, proposta.obsNotaFiscal),
    // Os dois triggers de peso reescrevem estas duas colunas a partir da soma
    // dos itens assim que eles entram. Gravamos aqui o MESMO numero que eles vao
    // impor, para que a linha nunca exista com um peso que ninguem mais defende.
    peso_liquido: pesoNotaGramas / 1000,
    peso_bruto: pesoNotaGramas / 1000,
    pgto_is_configurado: pgtoConfigurado
  };

  console.log("[NfeService] Inserting new notas_fiscais draft:", JSON.stringify(nfeInsert, null, 2));

  const { data: newNfe, error: insertError } = await client
    .from("notas_fiscais")
    .insert(nfeInsert)
    .select("*")
    .single();

  if (insertError || !newNfe) {
    console.error("[NfeService] Error inserting notas_fiscais row:", insertError);
    throw new Error(`Falha ao salvar cabeçalho da nota fiscal: ${insertError?.message}`);
  }

  // 6. Inserir itens da nota
  if (proposta.itens && proposta.itens.length > 0) {
    // O bonus de tabela especial do cliente da proposta entra no VALOR do item —
    // o mesmo percentual, lido do mesmo cadastro, que `getPropostaDetailById` ja
    // aplicou para chegar a `propostas.valor_total`. Sem consulta nova. Cliente sem
    // bonus (percentual 0, ou `usa_preco_fixo`) sai exatamente como antes.
    // Desde 01/10/2026 o percentual e o GRAVADO na proposta (linha
    // TABELA_ESPECIAL) e, sem ele, 0 — `bonusDaProposta`, a mesma regra de
    // `getPropostaDetailById`.
    const valoresDosItens = valoresDosItensDaNota(proposta.itens, bonusDaProposta(proposta.bonusTabelaEspecial));

    const itemsInsert = itensDaNotaPelaProposta(proposta, {
      idNota: newNfe.id,
      ref: newNfe.ref,
      idInt,
      cfop: cfopDosItens,
      tributacao: tributacaoDosItens,
      pesoPorItem,
      valoresDosItens
    });

    const { error: itemsError } = await client
      .from("notas_fiscais_itens")
      .insert(itemsInsert);

    if (itemsError) {
      console.error("[NfeService] Error inserting items:", itemsError);
    }
  }

  // 7. Recalcular totais no banco — ANTES da parcela, e isso e o conserto.
  //
  //    O cabecalho nasce com `valor_total_nf = proposta.resumo.valorTotal`, que
  //    e `propostas.valor_total`: o valor da COBRANCA, ja com o bonus de tabela
  //    especial descontado. O total real da nota so aparece quando
  //    `fn_recalcular_totais_nfe` soma itens + frete - desconto. Ate 14/09/2026
  //    os itens entravam pelo BRUTO e esse total ficava acima da cobranca; desde
  //    entao entram com o bonus (ver `valoresDosItensDaNota`) e os dois fecham.
  //
  //    A parcela era inserida ANTES desse recalculo, com o total velho — e por
  //    isso nascia com o valor da cobranca. Na NFE-22066-001: parcela R$ 147,53
  //    (a cobranca, com 10% de bonus) contra nota de R$ 162,63 (R$ 151,00 de
  //    produtos + R$ 11,63 de frete). A validacao acusava, corretamente, R$ 15,10.
  let totalDaNota = Number(newNfe.valor_total_nf) || 0;
  try {
    const { data: recalculo, error: recalculoError } = await client.rpc("fn_recalcular_totais_nfe", {
      p_ref: newNfe.ref
    });
    const recalculado = Number((recalculo as { valor_total_nf?: number } | null)?.valor_total_nf);
    if (!recalculoError && Number.isFinite(recalculado)) {
      totalDaNota = recalculado;
    } else if (recalculoError) {
      console.warn("[NfeService] fn_recalcular_totais_nfe failed:", recalculoError.message);
    }
  } catch (err) {
    console.warn("[NfeService] fn_recalcular_totais_nfe call failed:", err);
  }

  // 8. Inserir a parcela da nota, com o TOTAL DA NOTA.
  //
  //    O valor vem do recalculo acima, nunca da cobranca. A FORMA de pagamento
  //    continua vindo da cobranca — e so o valor que nao pode vir de la.
  //    Se o recalculo falhar, cai no total do cabecalho, como antes: a parcela
  //    nasce, e a validacao de divergencia continua la para acusar.
  //    A edicao manual segue livre depois, pela aba Pagamentos.
  const formaPgtoFocus = codigoFiscalDaCobranca(tipoCobranca);

  //    COBRANCA FATURADA NASCE PELA CONDICAO, NUNCA VENCENDO NO DIA.
  //
  //    Faturada leva duplicata, e duplicata vencendo na data de emissao e
  //    pagamento a vista para a SEFAZ: rejeicao 853. Ate 15/09/2026 todo rascunho
  //    nascia assim, e so passava se o operador escolhesse a condicao na aba.
  //
  //    Com condicao gravada na cobranca, as parcelas saem pela MESMA RPC que a
  //    aba usa (`fn_gerar_pagamentos_nfe`, sem alteracao), com quantidade, dias e
  //    intervalo do modelo — e a aba, ao abrir, deduz a condicao dessas parcelas.
  //    Sem condicao gravada, prazo minimo (`condicaoDaParcelaInicial`). Qualquer
  //    outra cobranca segue EXATAMENTE como antes, no bloco abaixo.
  //
  //    FATURADO COM ENTRADA (22/12/2026, caso 26836): a nota nasce com a entrada
  //    a vista e o restante em boleto, na condicao do restante. Se algo falhar,
  //    cai no caminho de sempre, logo abaixo, e a conferencia ao concluir acusa.
  const faturadoComEntrada = await lerSugestaoEntradaBoletoDoPedido(idInt).catch(() => null);
  const nasceuComEntrada = await gerarParcelasComEntradaNoRascunho(newNfe, faturadoComEntrada, totalDaNota);

  const modeloDaCobranca = !nasceuComEntrada && isFamiliaFaturado(tipoCobranca) ? await lerModeloDaCobranca(idInt) : null;
  const condicaoDaParcela = nasceuComEntrada ? null : condicaoDaParcelaInicial(tipoCobranca, modeloDaCobranca);

  let parcelasPelaCondicao = nasceuComEntrada;
  if (condicaoDaParcela) {
    try {
      const geracao = await gerarPagamentosNfe(
        newNfe.ref,
        0,
        condicaoDaParcela.qtdParcelas,
        condicaoDaParcela.diasPraInicio,
        condicaoDaParcela.intervalo,
        formaPgtoFocus,
        { arredondar: false }
      );
      parcelasPelaCondicao = Boolean(geracao?.ok);
      if (!parcelasPelaCondicao) {
        console.warn("[NfeService] fn_gerar_pagamentos_nfe recusou a condicao do rascunho:", geracao?.mensagem);
      }
    } catch (err) {
      console.warn("[NfeService] fn_gerar_pagamentos_nfe falhou no rascunho:", err);
    }
    console.log(
      `[NfeService] Parcela do rascunho ${newNfe.ref}: ${condicaoDaParcela.origem}` +
        `${condicaoDaParcela.condicao ? ` (${condicaoDaParcela.condicao})` : ""} — ` +
        `${condicaoDaParcela.qtdParcelas}x, ${condicaoDaParcela.diasPraInicio} dias, intervalo ${condicaoDaParcela.intervalo}` +
        `${parcelasPelaCondicao ? "" : "; RPC nao gerou, cai na parcela unica no primeiro vencimento"}`
    );
  }

  if (!parcelasPelaCondicao) {
    const paymentInsert = {
      id_int: idInt,
      ref: newNfe.ref,
      id_nota_fiscal: newNfe.id,
      numero_parcela: 1,
      total_parcelas: 1,
      // Faturada cuja RPC falhou: uma parcela no primeiro vencimento da condicao,
      // para nao nascer a vista. Nao faturada: o dia, como sempre.
      data_vencimento: condicaoDaParcela
        ? somarDiasIso(hojeLocalIso(), condicaoDaParcela.diasPraInicio)
        : new Date().toISOString().split("T")[0],
      valor: totalDaNota,
      forma_pagamento: formaPgtoFocus,
      ativo: true
    };

    const { error: paymentError } = await client
      .from("notas_fiscais_pagamentos")
      .insert(paymentInsert);

    if (paymentError) {
      console.error("[NfeService] Error inserting payment row:", paymentError);
    }
  }

  // 9. Buscar cópia atualizada
  const freshNote = await getNfeById(newNfe.id);
  return freshNote || newNfe;
}

/* ------------------------------------------------------------------ *
 * NF-e AVULSA — a nota que não nasce de proposta
 * ------------------------------------------------------------------ */

/** O que a criação da avulsa devolve. Erro é valor, não exceção. */
export type RascunhoAvulsoResultado =
  | { success: true; id: string; ref: string; idInt: number }
  | { success: false; error: string };

/**
 * O próximo sufixo de `ref` para um `id_int`, olhando as notas que já existem.
 *
 * O sufixo é o ÚLTIMO segmento da ref, e isso vale nos dois formatos:
 * `NFE-{id_int}-{seq}` do caminho com proposta e `NFE-AV-{n}-{seq}` da avulsa.
 * Ler o último elemento é o que torna a reemissão indiferente ao formato.
 *
 * Na criação de uma avulsa o `id_int` acabou de sair da sequence e não tem
 * irmãs, então isto devolve 1. A função existe para o caso de uma segunda nota
 * no mesmo `id_int` — reemissão — continuar numerando certo.
 *
 * A lógica é gêmea da que vive dentro de `createOrReuseNfeDraft`, e a duplicação
 * é deliberada: aquele caminho não é tocado. Se um dia as duas forem unificadas,
 * é aqui que a versão reutilizável já está.
 */
export async function proximoSufixoRefNfe(idInt: number): Promise<number> {
  const client = getSupabaseClient();
  if (!client) return 1;

  const { data } = await client.from("notas_fiscais").select("ref").eq("id_int", idInt);

  let proximo = 1;
  for (const linha of (data ?? []) as Array<{ ref: string | null }>) {
    const partes = String(linha.ref ?? "").split("-");
    const sufixo = parseInt(partes[partes.length - 1], 10);
    if (!Number.isNaN(sufixo) && sufixo >= proximo) proximo = sufixo + 1;
  }
  return proximo;
}

/**
 * Cria o rascunho de uma NF-e AVULSA: sem proposta, sem pedido, sem cobrança.
 *
 * POR QUE NÃO DÁ PARA REAPROVEITAR `createOrReuseNfeDraft`
 *   Aquela função abre com `getPropostaDetailById(idInt)` e aborta se não achar.
 *   Dali ela tira empresa emitente, destino fiscal, pagador, tipo de cobrança,
 *   peso da expedição e os itens. Tudo o que ela faz depende da proposta. Esta
 *   aqui parte de outro lugar: o destinatário é escolhido, e não deduzido.
 *
 * O `id_int` VEM DA RPC, SEMPRE
 *   `fn_proximo_id_int_nfe_avulsa()` devolve negativo, é atômica, e é o único
 *   caminho — a sequence é privada ao dono e nem `service_role` a alcança direto.
 *   O negativo é o que mantém a avulsa invisível para tudo que agrupa nota por
 *   pedido: Expedição, etiqueta, conferência de faturamento e a escolha da nota
 *   do pedido filtram por `id_int` de proposta, e nenhuma proposta é negativa.
 *
 *   A RPC é chamada TARDE, depois de toda validação. Número queimado não volta,
 *   e não há por que gastar um em cadastro incompleto. Buraco na numeração
 *   interna não custa nada; repetido custaria caro.
 *
 * A NOTA NASCE SEM ITENS. Eles entram depois, um a um, pela aba Itens. Os
 * triggers de total e de peso recalculam o cabeçalho a cada item que chega.
 */
export async function criarRascunhoNfeAvulsa(params: {
  idCliente: number;
  idEmpresa: number;
}): Promise<RascunhoAvulsoResultado> {
  const client = getSupabaseClient();
  if (!client) return { success: false, error: "Supabase client not initialized" };

  const idCliente = Number(params.idCliente);
  const idEmpresa = Number(params.idEmpresa);
  if (!Number.isFinite(idCliente) || idCliente <= 0) {
    return { success: false, error: "Escolha o destinatário da nota." };
  }
  if (!Number.isFinite(idEmpresa) || idEmpresa <= 0) {
    return { success: false, error: "Escolha a empresa emitente." };
  }

  try {
    // 1. UF dos dois lados. Sem elas não há como decidir interna x
    //    interestadual, e sem isso a natureza sairia no chute. Mesmas mensagens
    //    do caminho com proposta, apontando onde se corrige.
    const ufEmitente = await ufDaEmpresaEmitente(idEmpresa);
    if (!ufEmitente) {
      return {
        success: false,
        error: "A empresa emitente está sem UF cadastrada. Corrija em Empresas antes de emitir."
      };
    }

    const enderecoDestino = await resolverEnderecoPrincipal(idCliente);
    if (!enderecoDestino) {
      return {
        success: false,
        error:
          "O destinatário não tem endereço principal com UF. Corrija o cadastro antes de emitir nota avulsa."
      };
    }
    const ufDestino = enderecoDestino.uf;

    // 2. Natureza da operação, do CATÁLOGO, como o caminho com proposta faz.
    //    A avulsa nasce em venda de produção própria — 5101 dentro do estado,
    //    6101 fora. Quem for emitir remessa, devolução ou imobilizado troca no
    //    select do Resumo, e o CFOP e a tributação dos itens acompanham.
    //
    //    Catálogo fora do ar deixa os dois campos nulos DE PROPÓSITO: aí
    //    `fn_defaults_rascunho_nfe` age como rede de segurança e preenche pela
    //    UF. Escrever um literal aqui criaria uma grafia que o catálogo não
    //    conhece, e a nota não casaria com ele para derivar CFOP nem tributação.
    const catalogo = await getNaturezasOperacaoNfe();
    const linhaDoCatalogo =
      catalogo.find((linha) => linha.cfop === cfopDeVenda(ufDestino, ufEmitente)) ?? null;

    // 3. Consumidor final e tipo de contribuinte, do cadastro do destinatário —
    //    mesma regra do caminho com proposta: CPF é sempre consumidor final, e o
    //    tipo de contribuinte sai do cadastro, com o palpite por documento só
    //    como rede quando o cadastro não tem valor traduzível.
    const { data: cadastroRow } = await client
      .from("clientes")
      .select("documento,tipo_contribuinte")
      .eq("id_cliente", idCliente)
      .maybeSingle();
    const cadastro = cadastroRow as {
      documento?: string | null;
      tipo_contribuinte?: string | null;
    } | null;

    const documento = String(cadastro?.documento ?? "");
    const isCNPJ = documento.replace(/\D/g, "").length > 11;
    const tipoContribuinte = Number(
      normalizarTipoContribuinte(cadastro?.tipo_contribuinte ?? null) ??
        tipoContribuintePorDocumento(documento)
    );
    // Mesma regra do caminho com proposta: o consumidor final segue o tipo de
    // contribuinte, e CPF e sempre 1. Ver o comentario em `createOrReuseNfeDraft`.
    const consumidorFinal = isCNPJ && tipoContribuinte !== 9 ? 0 : 1;

    // 4. Só agora o número. Tudo que podia falhar já falhou.
    const { data: idIntData, error: idIntError } = await client.rpc(
      "fn_proximo_id_int_nfe_avulsa"
    );
    if (idIntError || idIntData === null || idIntData === undefined) {
      console.error("[NfeService] fn_proximo_id_int_nfe_avulsa falhou:", idIntError);
      return {
        success: false,
        error: "Não foi possível obter a numeração interna da nota avulsa. Tente novamente."
      };
    }

    const idInt = Number(idIntData);
    // A sequence é descendente com teto -1 e a RPC ainda checa o sinal, então
    // isto é a terceira barreira. Um positivo aqui significaria nota avulsa com
    // id_int de pedido — ela sumiria da Expedição e da etiqueta sem avisar.
    if (!Number.isFinite(idInt) || idInt >= 0) {
      console.error("[NfeService] id_int de avulsa nao negativo:", idIntData);
      return {
        success: false,
        error: "A numeração interna da nota avulsa veio inválida. Nada foi gravado."
      };
    }

    // 5. `NFE-AV-{n}-{seq}`, com `n` no valor absoluto — id_int -2 vira
    //    `NFE-AV-2-001`. Não colide com `NFE-{id_int}-{seq}`: "AV" não é número
    //    e são quatro segmentos contra três.
    const sufixo = await proximoSufixoRefNfe(idInt);
    const ref = `NFE-AV-${Math.abs(idInt)}-${String(sufixo).padStart(3, "0")}`;

    const nfeInsert = {
      id_int: idInt,
      id_cliente: idCliente,
      id_empresa: idEmpresa,
      ref,
      // Mesmo valor que o caminho com proposta grava. O envio sincroniza o
      // ambiente com `empresas.ambiente_nfe` antes de transmitir, então divergir
      // aqui só criaria duas regras para a mesma coisa.
      ambiente: "homologacao",
      modelo: "55",
      status: "PENDENTE",
      // Sem itens: os totais nascem zerados e os triggers os refazem a cada item.
      valor_produtos: 0,
      valor_desconto: 0,
      valor_frete: 0,
      valor_total_nf: 0,
      // Documento fiscal puro: sem cobrança, sem contas a receber.
      cond_pgto: false,
      pgto_is_configurado: false,
      end_entrega: false,
      endereco_entrega_observacao: null,
      natureza_operacao: linhaDoCatalogo?.natureza ?? null,
      drop_natureza_op: linhaDoCatalogo?.descricao ?? null,
      tipo_documento: 1,
      finalidade_emissao: 1,
      consumidor_final: consumidorFinal,
      presenca_comprador: 2,
      tipo_contribuinte: tipoContribuinte,
      // 9 = sem ocorrência de transporte. É o certo para o caso comum da avulsa
      // (venda não registrada, remessa, devolução) e continua editável na aba
      // Transporte.
      modalidade_frete: 9,
      quantidade_volumes: 1,
      especie_volumes: "CAIXA"
    };

    const { data: novaNota, error: insertError } = await client
      .from("notas_fiscais")
      .insert(nfeInsert)
      .select("*")
      .single();

    if (insertError || !novaNota) {
      console.error("[NfeService] Erro ao inserir nota avulsa:", insertError);
      return {
        success: false,
        error: insertError?.message || "Falha ao criar o rascunho da nota avulsa."
      };
    }

    const nota = novaNota as SupabaseNfeRow;
    console.log(
      `[NfeService] Rascunho avulso criado: ${nota.ref} (id_int ${idInt}, cliente ${idCliente}, empresa ${idEmpresa})`
    );

    return { success: true, id: String(nota.id), ref: String(nota.ref), idInt };
  } catch (err) {
    console.error("[NfeService] criarRascunhoNfeAvulsa error:", err);
    const msg = err instanceof Error ? err.message : "Erro ao criar a nota avulsa.";
    return { success: false, error: msg };
  }
}

export async function updateNfeDraft(
  id: string,
  updates: Partial<SupabaseNfeRow>,
  items: Partial<SupabaseNfeItemRow>[],
  pagamentos: Partial<SupabaseNfePagamentoRow>[],
  /**
   * CFOP derivado da natureza da nota, ou `null` quando não há o que derivar.
   * Não vem item a item de propósito: ver o bloco no passo 2b.
   */
  cfopDosItens?: string | null
): Promise<{ success: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { success: false, error: "Supabase client not initialized" };

  try {
    // 1. Atualizar cabeçalho
    if (Object.keys(updates).length > 0) {
      const { error: headerError } = await client
        .from("notas_fiscais")
        .update(updates)
        .eq("id", id);

      if (headerError) throw headerError;
    }

    // 2. Atualizar itens
    for (const it of items) {
      if (!it.id) continue;
      const itClone = { ...it };
      delete itClone.id;
      delete itClone.id_nota_fiscal;
      delete itClone.ref;
      delete itClone.id_int;
      // O CFOP NÃO VIAJA NO PAYLOAD DO ITEM. Ver o passo 2b.
      delete itClone.cfop;

      const { error: itemError } = await client
        .from("notas_fiscais_itens")
        .update(itClone)
        .eq("id", it.id);

      if (itemError) throw itemError;
    }

    // 2b. CFOP: UM update, UM valor, TODOS os itens.
    //
    // O CFOP é da NOTA, não do item — ele deriva da natureza da operação, que é
    // do cabeçalho. Gravar por item abria o caminho para itens discordarem entre
    // si na mesma nota, que é exatamente o defeito que esta rodada fecha. Aqui
    // não há esse caminho: a coluna é escrita uma vez, por `id_nota_fiscal`.
    //
    // `null` — natureza fora do catálogo, ou UF faltando — não escreve nada e os
    // itens mantêm o CFOP que já têm.
    if (cfopDosItens) {
      const { error: cfopError } = await client
        .from("notas_fiscais_itens")
        .update({ cfop: cfopDosItens })
        .eq("id_nota_fiscal", id);

      if (cfopError) throw cfopError;
    }

    // 3. Atualizar pagamentos
    for (const pg of pagamentos) {
      if (!pg.id) continue;
      const pgClone = { ...pg };
      delete pgClone.id;
      delete pgClone.id_nota_fiscal;
      delete pgClone.ref;
      delete pgClone.id_int;

      const { error: pgError } = await client
        .from("notas_fiscais_pagamentos")
        .update(pgClone)
        .eq("id", pg.id);

      if (pgError) throw pgError;
    }

    // 4. Recalcular totais
    if (updates.ref) {
      try {
        await client.rpc("fn_recalcular_totais_nfe", { p_ref: updates.ref });
      } catch (err) {
        console.warn("[NfeService] recalcular totals failed:", err);
      }
    }

    return { success: true };
  } catch (err) {
    console.error("[NfeService] updateNfeDraft failed:", err);
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, error: msg };
  }
}

interface SupabasePropostaSimple {
  id: string;
  id_int: number;
  id_cliente: number;
  cliente: string;
  valor: number;
  valor_total: number;
  vendedor: string;
  status_interno: string;
  empresa: string;
  created_at: string;
  libera_nf?: boolean | null;
  is_prd_aprovado?: boolean | null;
  /** `propostas.liberado_producao_em` — quando o pedido entrou em producao. */
  liberado_producao_em?: string | null;
  /** Vinculo da copia, para o destaque de retrabalho (`marcaDeRetrabalho`, 20/10/2026). */
  motivo_copia?: string | null;
  id_int_origem_copia?: number | null;
}

/**
 * Nome do sócio pagador por proposta.
 *
 * Sócio de verdade é `id_faturado` apontando para OUTRO cadastro que não o
 * `id_cliente`. `id_faturado` preenchido e igual ao cliente não é sócio — é o
 * próprio, e nesses casos o mapa não recebe entrada. Uma consulta para o
 * conjunto todo: não muda a paginação de quem chama.
 */
/**
 * TETO DE 1.000 LINHAS (04/11/2026). O banco devolve no máximo 1.000 linhas por
 * consulta, sem erro. A Fila lia `propostas` numa consulta só e perdia tudo
 * abaixo do milésimo pedido (o 22721 sumiu assim); a leitura das cobranças,
 * com 1.161 linhas, perdia as mais recentes. Mesmo conserto da Expedição
 * (d82bf9af): propostas em páginas, leituras por pedido em lotes de 200 ids.
 */
const LIMITE_LINHAS_FILA = 1000;
const IDS_POR_LOTE_FILA = 200;

/**
 * Roda a mesma consulta em lotes de ids e junta as linhas. Qualquer erro vale
 * para a leitura inteira, como na consulta única de antes. Cada id cai num só
 * lote, então a ordem das linhas de um mesmo pedido é a da consulta.
 */
async function lerEmLotesDaFila<T>(
  ids: readonly number[],
  montar: (lote: number[]) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>
): Promise<{ data: T[]; error: { message: string } | null }> {
  const lotes: number[][] = [];
  for (let i = 0; i < ids.length; i += IDS_POR_LOTE_FILA) lotes.push(ids.slice(i, i + IDS_POR_LOTE_FILA));
  const respostas = await Promise.all(lotes.map((lote) => montar(lote)));
  const data: T[] = [];
  for (const resposta of respostas) {
    if (resposta.error) return { data: [], error: resposta.error };
    const linhas = resposta.data ?? [];
    if (linhas.length >= LIMITE_LINHAS_FILA) {
      console.warn(`[NfeService] lote de ${IDS_POR_LOTE_FILA} ids devolveu ${linhas.length} linhas: pode ter cortado`);
    }
    data.push(...linhas);
  }
  return { data, error: null };
}

async function buscarSociosPagadores(
  client: NonNullable<ReturnType<typeof getSupabaseClient>>,
  linhas: Array<{ id_int: number | null; id_cliente: number | null; id_faturado: number | null }>
): Promise<Map<number, string>> {
  const socioPorProposta = new Map<number, string>();

  const idsSocio = Array.from(
    new Set(
      linhas
        .filter((l) => l.id_faturado != null && l.id_cliente != null && Number(l.id_faturado) !== Number(l.id_cliente))
        .map((l) => Number(l.id_faturado))
        .filter((id) => Number.isFinite(id) && id > 0)
    )
  );
  if (idsSocio.length === 0) return socioPorProposta;

  const { data, error } = await lerEmLotesDaFila<{ id_cliente: number; nome: string | null; fantasia: string | null }>(
    idsSocio,
    (lote) => client.from("clientes").select("id_cliente,nome,fantasia").in("id_cliente", lote)
  );

  if (error) {
    console.warn("[NfeService] Nao foi possivel ler os socios pagadores:", error.message);
    return socioPorProposta;
  }

  const nomePorCliente = new Map<number, string>();
  (data ?? []).forEach((c: { id_cliente: number; nome: string | null; fantasia: string | null }) => {
    // Fantasia primeiro; sem ela, razão social — mesmo critério da Conferência.
    nomePorCliente.set(Number(c.id_cliente), (c.fantasia || c.nome || "").trim());
  });

  linhas.forEach((l) => {
    if (l.id_faturado == null || l.id_cliente == null) return;
    if (Number(l.id_faturado) === Number(l.id_cliente)) return;
    const nome = nomePorCliente.get(Number(l.id_faturado));
    if (nome) socioPorProposta.set(Number(l.id_int), nome);
  });

  return socioPorProposta;
}

/**
 * Corta da Fila de Faturamento o pedido cujo CLIENTE esta marcado para NAO
 * receber nota (`clientes.nota = false`).
 *
 * O CLIENTE DO PEDIDO, NAO O PAGADOR. Sao coisas diferentes e a distincao e
 * deliberada: o destinatario da nota e o pagador (`propostas.id_faturado`), mas
 * quem decide se aquele pedido gera nota e quem comprou. Um agenciador que paga
 * por varios clientes nao pode arrastar para a fila o pedido de um cliente que
 * o Financeiro tirou dela — nem tirar o de quem continua faturando.
 *
 * CUSTO: uma consulta a mais, com os `id_cliente` que ja vieram no SELECT das
 * propostas. Nao ha join novo nem varredura de `clientes` — e o mesmo padrao
 * das consultas de cobranca e de socio pagador que ja rodam nesta funcao.
 *
 * FALHA PARA O LADO DE MOSTRAR: se a consulta der erro, ou se o cadastro do
 * cliente nao for encontrado, a proposta FICA na fila. Esconder trabalho de quem
 * fatura e pior do que mostrar demais — mesmo criterio ja adotado na contagem de
 * notas vivas logo abaixo.
 */
async function filtrarPorNotaDoClienteDoPedido(
  client: NonNullable<ReturnType<typeof getSupabaseClient>>,
  propostas: SupabasePropostaSimple[]
): Promise<SupabasePropostaSimple[]> {
  const idsCliente = Array.from(
    new Set(
      propostas
        .map((p) => Number(p.id_cliente))
        .filter((id) => Number.isFinite(id) && id > 0)
    )
  );
  if (idsCliente.length === 0) return propostas;

  const { data, error } = await lerEmLotesDaFila<{ id_cliente: number | null; nota: boolean | null }>(
    idsCliente,
    (lote) => client.from("clientes").select("id_cliente,nota").in("id_cliente", lote)
  );

  if (error) {
    console.warn("[NfeService] Nao foi possivel ler a flag `nota` dos clientes da fila:", error.message);
    return propostas;
  }

  const naoFatura = new Set<number>();
  (data ?? []).forEach((linha: { id_cliente: number | null; nota: boolean | null }) => {
    // Só o `false` EXPLICITO corta. `null` nao corta: a coluna e nulavel e um
    // NULL significa cadastro que nunca foi decidido, nao decisao de nao faturar.
    if (linha.nota === false) naoFatura.add(Number(linha.id_cliente));
  });

  if (naoFatura.size === 0) return propostas;
  return propostas.filter((p) => !naoFatura.has(Number(p.id_cliente)));
}

/**
 * Status de nota que NÃO tiram a proposta da fila de faturamento.
 * `RASCUNHO` acompanha `PENDENTE` porque é o mesmo estágio — é assim que
 * `getNfeActions` já os trata na tela.
 */
const STATUS_QUE_NAO_TIRAM_DA_FILA = ["CANCELADA", "DENEGADA", "PENDENTE", "RASCUNHO"];

export async function getFaturaveisPropostas(): Promise<FaturavelOrigem[]> {
  const client = getSupabaseClient();
  if (!client) {
    console.warn("[NfeService] Supabase client absent for getFaturaveisPropostas");
    return [];
  }

  try {
    const { data, error } = await lerPropostasDaFila(client);

    if (error) {
      console.error("[NfeService] Error fetching faturaveis propostas:", error);
      return [];
    }

    if (!data) return [];

    return await montarFilaDeFaturamento(client, data);
  } catch (err) {
    console.error("[NfeService] Exception in getFaturaveisPropostas:", err);
    return [];
  }
}

/**
 * As propostas da Fila, TODAS (04/11/2026): páginas de 1.000 por `id_int`
 * decrescente, cada página começando abaixo do último `id_int` lido. Pedido que
 * entra durante a leitura não repete nem empurra outro para fora. A regra de
 * quem entra é a de sempre. Exportada para o teste.
 */
export async function lerPropostasDaFila(
  client: NonNullable<ReturnType<typeof getSupabaseClient>>
): Promise<{ data: SupabasePropostaSimple[] | null; error: { message: string } | null }> {
  const todas: SupabasePropostaSimple[] = [];
  let abaixoDe: number | null = null;
  for (;;) {
    let consulta = client
      .from("propostas")
      .select("id,id_int,id_cliente,cliente,valor,valor_total,vendedor,status_interno,empresa,created_at,libera_nf,is_prd_aprovado,id_faturado,liberado_producao_em,motivo_copia,id_int_origem_copia")
      .eq("libera_nf", true)
      // Pedido cuja nota foi emitida no SISTEMA ANTIGO sai da fila (migration
      // 20260914_propostas_faturado_fora). Corte a mais, sem mexer nos outros:
      // `libera_nf` continua sendo a porta de entrada. Marca e desfaz pela rota
      // POST /api/fiscal/faturado-fora.
      .is("faturado_fora_em", null)
      // Pedido de TESTE encerrado nao e faturavel, diga `libera_nf` o que disser:
      // a marca vence. Mesmo corte do painel da Expedicao, da lista de Pedidos e
      // de Orcamentos — a fila fiscal era a unica tela operacional sem ele, e o
      // 22334, encerrado como teste, aparecia entre os prontos para emitir.
      // Nada no pedido muda: e so a listagem.
      .is("encerrado_teste_em", null);
    if (abaixoDe !== null) consulta = consulta.lt("id_int", abaixoDe);
    const { data, error } = await consulta.order("id_int", { ascending: false }).limit(LIMITE_LINHAS_FILA);
    if (error) return { data: null, error };
    const pagina = (data ?? []) as SupabasePropostaSimple[];
    todas.push(...pagina);
    if (pagina.length < LIMITE_LINHAS_FILA) break;
    const ultimo = Number(pagina[pagina.length - 1].id_int);
    if (!Number.isFinite(ultimo)) break;
    abaixoDe = ultimo;
  }
  return { data: todas, error: null };
}

async function montarFilaDeFaturamento(
  client: NonNullable<ReturnType<typeof getSupabaseClient>>,
  data: SupabasePropostaSimple[]
): Promise<FaturavelOrigem[]> {
  {
    const propostas = await filtrarPorNotaDoClienteDoPedido(client, data);

    // Quantas notas cada proposta já tem ADIANTE do rascunho. Não contam:
    //   - CANCELADA e DENEGADA, porque a proposta volta a ser faturável quando
    //     a nota morre;
    //   - PENDENTE e RASCUNHO, porque rascunho aberto é trabalho não terminado,
    //     e a fila é a lista de trabalho do Financeiro.
    // Serve para a fila esconder, por padrão, o que já saiu das mãos de quem
    // fatura — sem apagar o caminho, porque faturamento parcial é legítimo
    // (a 15720 tem 5 autorizadas).
    const idsInt = Array.from(
      new Set(propostas.map((row) => Number(row.id_int)).filter((id) => Number.isFinite(id) && id > 0))
    );

    // A forma de cobrança negociada de cada pedido, para a fila mostrar o que é
    // faturado sem abrir nada. Em lotes de pedidos (04/11/2026): numa consulta
    // só, as 1.161 cobranças passavam do teto e as MAIS RECENTES se perdiam.
    const cobrancaPorProposta = new Map<number, string>();
    // RETRABALHO (19/10/2026): na MESMA leitura, com o status, para a regra da
    // cobranca viva (`cobrancaEhRetrabalho`). O tipo exibido (a cobranca mais
    // recente, logo abaixo) nao muda.
    const idsComRetrabalho = new Set<number>();
    if (idsInt.length > 0) {
      const { data: cobrancas, error: cobrancasError } = await lerEmLotesDaFila<{
        id_int: number | null;
        tipo_cobranca: string | null;
        status?: string | null;
      }>(idsInt, (lote) =>
        client
          .from("pagamentos_v2")
          .select("id_int,tipo_cobranca,status,created_at")
          .in("id_int", lote)
          // Cada pedido cai num lote só: a ordem das cobranças DELE continua crescente.
          .order("created_at", { ascending: true })
      );

      if (cobrancasError) {
        console.warn("[NfeService] Nao foi possivel ler as cobrancas da fila:", cobrancasError.message);
      } else {
        // Ordem crescente: a última escrita vence, que é a cobrança mais recente.
        (cobrancas ?? []).forEach((linha: { id_int: number | null; tipo_cobranca: string | null; status?: string | null }) => {
          const idInt = Number(linha.id_int);
          if (Number.isFinite(idInt) && cobrancaEhRetrabalho(linha)) idsComRetrabalho.add(idInt);
          const tipo = String(linha.tipo_cobranca ?? "").trim();
          if (!Number.isFinite(idInt) || !tipo) return;
          cobrancaPorProposta.set(idInt, tipo);
        });
      }
    }

    const socioPorProposta = await buscarSociosPagadores(
      client,
      propostas.map((row) => ({
        id_int: Number(row.id_int),
        id_cliente: row.id_cliente != null ? Number(row.id_cliente) : null,
        id_faturado: (row as { id_faturado?: number | null }).id_faturado ?? null
      }))
    );

    const notasVivasPorProposta = new Map<number, number>();
    if (idsInt.length > 0) {
      const { data: notas, error: notasError } = await lerEmLotesDaFila<{
        id_int: number | null;
        status: string | null;
        tipo_nota?: string | null;
      }>(idsInt, (lote) => client.from("notas_fiscais").select("id_int,status,tipo_nota").in("id_int", lote));

      if (notasError) {
        // Sem a contagem, a fila mostra tudo — o estado de hoje. Errar exibindo
        // demais é melhor do que esconder um pedido que ainda precisa de nota.
        console.warn("[NfeService] Nao foi possivel contar notas por proposta:", notasError.message);
      } else {
        (notas ?? []).forEach((nota: { id_int: number | null; status: string | null; tipo_nota?: string | null }) => {
          const status = String(nota.status ?? "").toUpperCase();
          if (STATUS_QUE_NAO_TIRAM_DA_FILA.includes(status)) return;
          // Nota de REMESSA nao e faturamento: ela nao tira o pedido da fila nem
          // o marca como "ja tem nota". Quem fatura continua precisando emitir a
          // venda. Mesma regra de `escolherNotaAutorizadaDoPedido`.
          // A DEVOLUCAO (21/12/2026) tambem nao e faturamento.
          if (!ehNotaDeVenda(nota.tipo_nota)) return;
          const idInt = Number(nota.id_int);
          if (!Number.isFinite(idInt)) return;
          notasVivasPorProposta.set(idInt, (notasVivasPorProposta.get(idInt) ?? 0) + 1);
        });
      }
    }

    return propostas.map((row) => {
      let idEmpresa = 1;
      const empresaStr = (row.empresa || "").toUpperCase();
      if (empresaStr.includes("BIRO") || empresaStr.includes("BIRÔ")) {
        idEmpresa = 2;
      } else if (empresaStr.includes("E3")) {
        idEmpresa = 3;
      }

      const valorTotal = Number(row.valor_total) || Number(row.valor) || 0;

      return {
        id: `prop-${row.id}`,
        tipo: "PEDIDO",
        ref_origem: `#${row.id_int}`,
        id_cliente: Number(row.id_cliente),
        cliente_nome: String(row.cliente || "").trim(),
        cliente_fantasia: String(row.cliente || "").trim(),
        id_empresa: idEmpresa,
        status: "PENDENTE",
        valor_total: valorTotal,
        itens: [],
        created_at: row.created_at || new Date().toISOString(),
        notas_vivas: notasVivasPorProposta.get(Number(row.id_int)) ?? 0,
        tipo_cobranca: cobrancaPorProposta.get(Number(row.id_int)),
        vendedor: String(row.vendedor || "").trim(),
        status_interno: String(row.status_interno || "").trim(),
        socio_pagador_nome: socioPorProposta.get(Number(row.id_int)) ?? null,
        // O numero do pedido ja vinha, so era lido de volta do texto de
        // `ref_origem` por regex quando alguem precisava dele. Sai explicito
        // para os links nao dependerem do formato de um rotulo.
        id_int: Number(row.id_int),
        liberado_producao_em: row.liberado_producao_em ?? null,
        // Para o "Marcar como entregue" da Fila (13/10/2026): toda linha daqui tem libera_nf ligada.
        is_prd_aprovado: row.is_prd_aprovado === true,
        // Retrabalho pela regra unica (vinculo ou cobranca viva), 20/10/2026.
        isRetrabalho: marcaDeRetrabalho(row, idsComRetrabalho.has(Number(row.id_int))) !== null,
        retrabalhoOriginal: marcaDeRetrabalho(row, idsComRetrabalho.has(Number(row.id_int)))?.idIntOriginal ?? null
      };
    });
  }
}

export type ReabastecimentoTransportadora =
  | { preencheu: false; motivo: "JA_TEM" | "SEM_EXPEDICAO" | "SEM_DADO" | "ERRO" }
  | { preencheu: true; transportadora: string | null; idTransportadora: number | null };

/**
 * Preenche a transportadora da nota a partir da EXPEDIÇÃO, quando a nota está
 * sem ela.
 *
 * POR QUE EXISTE
 *   O rascunho copia a transportadora da expedição no nascimento — mas só se a
 *   expedição já existir. Quando a nota nasce antes do despacho, ela fica sem
 *   transportadora e NADA a reabastece depois: a NFE-21955-001 foi criada às
 *   14:51 e a expedição (SEDEX) só às 14:57, e a nota saiu sem transportadora
 *   nenhuma. Medido em 16/09/2026: 17 das 45 notas estão nessa situação.
 *
 *   O payload lê só a nota, de propósito — ele não vai atrás da expedição. Por
 *   isso o conserto é aqui, no momento em que o operador prepara o envio: é o
 *   último instante em que a informação ainda pode entrar, e é uma ação dele.
 *
 * NUNCA SOBRESCREVE
 *   Só age quando a nota está sem nome E sem vínculo. Escolha feita por alguém
 *   — inclusive a de deixar vazio numa retirada — fica como está. O `UPDATE`
 *   repete a condição no banco (`is("id_transportadora_cliente", null)`), para
 *   duas telas ao mesmo tempo não desfazerem uma à outra.
 *
 *   A tradução de cadastro substituído é a MESMA da criação do rascunho
 *   (`canonizarTransportadora`): nome do cadastro antigo com id novo seria pior
 *   que campo vazio, então nesse caso o nome vem do cadastro canônico.
 */
export async function preencherTransportadoraPelaExpedicao(args: {
  id: string;
  idInt: number;
  transportadoraAtual?: string | null;
  idTransportadoraAtual?: number | null;
}): Promise<ReabastecimentoTransportadora> {
  const client = getSupabaseClient();
  if (!client) return { preencheu: false, motivo: "ERRO" };

  const jaTem =
    String(args.transportadoraAtual ?? "").trim() !== "" || args.idTransportadoraAtual != null;
  if (jaTem) return { preencheu: false, motivo: "JA_TEM" };

  const { data: expedicaoRow, error: expedicaoErro } = await client
    .from("expedicoes")
    .select("transportadora_nome, id_transportadora_cliente")
    .eq("id_int", args.idInt)
    .maybeSingle();

  if (expedicaoErro) {
    console.warn("[NfeService] Nao foi possivel ler a expedicao para a transportadora:", expedicaoErro.message);
    return { preencheu: false, motivo: "ERRO" };
  }
  const expedicao = expedicaoRow as {
    transportadora_nome?: string | null;
    id_transportadora_cliente?: number | null;
  } | null;
  if (!expedicao) return { preencheu: false, motivo: "SEM_EXPEDICAO" };

  const idBruto = expedicao.id_transportadora_cliente ?? null;
  // AZUL (09/12/2026): o 808 com frete da Azul vira o 70362, como na criacao do
  // rascunho. O card e o rotulo gravado em `frete_escolhido` ("Azul Cargo", "ECOMM").
  type FreteDoPedido = { modalidade_frete?: string | null; frete_escolhido?: string | null };
  let freteDoPedido: FreteDoPedido | null = null;
  if (canonizarTransportadora(idBruto) === ID_SVT_AZUL_ANTIGO) {
    const { data: propostaRow } = await client
      .from("propostas")
      .select("modalidade_frete, frete_escolhido")
      .eq("id_int", args.idInt)
      .maybeSingle();
    freteDoPedido = (propostaRow as FreteDoPedido | null) ?? null;
  }
  const idCanonico = transportadoraDoFrete({
    id: idBruto,
    modalidade: freteDoPedido?.modalidade_frete ?? null,
    card: freteDoPedido ? { transportadora: freteDoPedido.frete_escolhido ?? null } : null
  });
  const traduzida = ehCadastroSubstituido(idBruto) || (idBruto !== null && idCanonico !== canonizarTransportadora(idBruto));

  let nome = traduzida ? "" : String(expedicao.transportadora_nome ?? "").trim();
  if (!nome && idCanonico) {
    const { data: cadastro } = await client
      .from("clientes")
      .select("nome, fantasia")
      .eq("id_cliente", idCanonico)
      .maybeSingle();
    const linha = cadastro as { nome?: string | null; fantasia?: string | null } | null;
    nome = String(linha?.nome ?? linha?.fantasia ?? "").trim();
  }

  if (!nome && !idCanonico) return { preencheu: false, motivo: "SEM_DADO" };

  const { data: atualizada, error: updateErro } = await client
    .from("notas_fiscais")
    .update({ transportadora: nome || null, id_transportadora_cliente: idCanonico })
    .eq("id", args.id)
    .is("id_transportadora_cliente", null)
    .select("id");

  if (updateErro) {
    console.warn("[NfeService] Nao foi possivel preencher a transportadora da nota:", updateErro.message);
    return { preencheu: false, motivo: "ERRO" };
  }
  if (!atualizada || atualizada.length === 0) return { preencheu: false, motivo: "JA_TEM" };

  return { preencheu: true, transportadora: nome || null, idTransportadora: idCanonico };
}

export async function trocarEmpresaNfe(
  ref: string,
  idEmpresa: number,
  usuario: string
): Promise<{ ok: boolean; mensagem?: string; error?: string }> {
  const client = getSupabaseClient();
  if (!client) throw new Error("Supabase client not initialized");
  const { data, error } = await client.rpc("fn_trocar_empresa_nfe", {
    p_ref: ref,
    p_id_empresa: idEmpresa,
    p_usuario: usuario
  });
  if (error) throw error;
  return data;
}

/**
 * A condicao gravada na cobranca do pedido (`pagamentos_v2.id_modelo_cobranca`),
 * ja resolvida no catalogo — a mesma que a aba Pagamentos pre-seleciona.
 * Falha de leitura vira `null`: o rascunho nasce pelo prazo minimo, nunca no dia.
 */
async function lerModeloDaCobranca(idInt: number): Promise<ModeloCobranca | null> {
  try {
    const idModelo = await buscarModeloCobrancaDaProposta(idInt);
    if (!idModelo) return null;
    const catalogo = await listarModelosCobranca();
    return catalogo.find((modelo) => String(modelo.id) === idModelo) ?? null;
  } catch (err) {
    console.warn("[NfeService] Nao foi possivel ler a condicao da cobranca:", err);
    return null;
  }
}

/**
 * Parcelas do rascunho de um pedido com "Faturado com entrada": a entrada na
 * forma da cobrança dela (nunca boleto, que viraria duplicata: rejeição 853) e
 * o restante em boleto. Depois, a frase nas Informações Complementares, na
 * linha de baixo do que já está lá.
 *
 * O prazo do restante é o da condição da cobrança, contado de hoje, a mesma
 * conta da nota faturada comum. Devolve `false`, sem entrada gravada, quando o
 * pedido não tem o par ou quando algo falhou: quem chama gera como sempre.
 */
async function gerarParcelasComEntradaNoRascunho(
  nota: SupabaseNfeRow,
  sugestao: SugestaoEntradaBoleto | null,
  totalDaNota: number
): Promise<boolean> {
  const client = getSupabaseClient();
  const entrada = entradaDoRascunho(sugestao, totalDaNota);
  if (!client || !sugestao || !entrada) return false;

  try {
    const condicao = condicaoDaParcelaInicial("E-FATURADO", await lerModeloDaCobranca(Number(nota.id_int)));
    // Sem condicao gravada, vale o que a cobranca do restante diz, nunca no dia.
    const pelaCondicao = condicao?.origem === "CONDICAO_DA_COBRANCA" ? condicao : null;
    const geracao = await gerarPagamentosNfe(
      nota.ref,
      entrada.valor,
      pelaCondicao?.qtdParcelas ?? sugestao.qtdParcelas,
      pelaCondicao?.diasPraInicio ?? Math.max(1, sugestao.diasPraInicio),
      pelaCondicao?.intervalo ?? sugestao.intervalo,
      "15",
      { arredondar: false }
    );
    if (!geracao?.ok) {
      console.warn("[NfeService] rascunho com entrada: o gerador recusou:", geracao?.mensagem);
      return false;
    }
    const ajuste = await ajustarEntradaDasParcelas(nota.ref, entrada.forma, entrada.data);
    if (!ajuste.ok) {
      // A entrada ficou em boleto e viraria duplicata: apaga o conjunto e deixa
      // o caminho de sempre gerar as parcelas.
      console.warn("[NfeService] rascunho com entrada: a entrada nao recebeu a forma:", ajuste.mensagem);
      await client.from("notas_fiscais_pagamentos").delete().eq("ref", nota.ref);
      return false;
    }
  } catch (err) {
    console.warn("[NfeService] rascunho com entrada falhou:", err);
    await client.from("notas_fiscais_pagamentos").delete().eq("ref", nota.ref);
    return false;
  }

  // Daqui em diante as parcelas ja estao certas; falha so deixa a nota sem a frase
  // (a tela oferece "Incluir").
  try {
    await sincronizarFormaDaNota(nota.id);
    const frase = fraseDaEntrada(await getNfePagamentos(nota.id), sugestao);
    if (frase) {
      const { error } = await client
        .from("notas_fiscais")
        .update({ informacoes_complementares: complementaresComObservacao(nota.informacoes_complementares, frase) })
        .eq("id", nota.id);
      if (error) console.warn("[NfeService] frase da entrada nao gravada:", error.message);
    }
  } catch (err) {
    console.warn("[NfeService] frase da entrada falhou:", err);
  }
  return true;
}

/** Data de hoje no fuso local, em YYYY-MM-DD. */
function hojeLocalIso(): string {
  const agora = new Date();
  const ano = agora.getFullYear();
  const mes = String(agora.getMonth() + 1).padStart(2, "0");
  const dia = String(agora.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

export type GerarPagamentosNfeOpcoes = {
  /** Parcela única com vencimento escolhido (YYYY-MM-DD). Ignora qtd/dias/intervalo. */
  vencimentoUnico?: string | null;
  /** Valor inteiro por parcela, com a diferença na última. Só vale de 2 parcelas em diante. */
  arredondar?: boolean;
};

/**
 * Gera as parcelas fiscais da nota. O cálculo é do servidor — esta função só
 * repassa os parâmetros para `fn_gerar_pagamentos_nfe`.
 *
 * `p_data_base` vai sempre com HOJE. Antes a RPC contava os dias a partir de
 * `notas_fiscais.created_at`, então uma nota criada há duas semanas gerava a
 * primeira parcela já vencida ou quase. O modal Preparar Cobrança sempre contou
 * a partir de hoje; a aba passa a fazer o mesmo. O default `null` da RPC segue
 * preservando o comportamento antigo para qualquer chamador que não mande nada.
 */
/**
 * A nota é de DEVOLUÇÃO (21/12/2026)? Ela não tem parcela: sai com uma linha só,
 * forma 90 e R$ 0,00, e o alerta DEVOLUCAO_PAGAMENTO_INVALIDO do banco recusa
 * qualquer outra coisa. Os geradores de parcela abaixo perguntam isto antes.
 */
async function notaEhDevolucao(client: NonNullable<ReturnType<typeof getSupabaseClient>>, ref: string): Promise<boolean> {
  const { data } = await client.from("notas_fiscais").select("tipo_nota").eq("ref", ref).maybeSingle();
  return ehTipoDevolucao((data as { tipo_nota?: string | null } | null)?.tipo_nota);
}

/**
 * A nota e REMESSA ANTES DA VENDA? (23/12/2026, caso 26732)
 *
 * Ela sai com uma linha so, 99 (Outros), no total da nota. A tela aceitava PIX
 * porque nada aqui perguntava o tipo da nota: so a devolucao era protegida. A remessa de
 * DEPOIS da venda devolve `false` e nao muda. Erro de leitura estoura: seguir
 * sem saber gravaria a parcela que esta regra existe para impedir.
 */
export async function notaEhRemessaAntesDaVenda(ref: string): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client || !ref) return false;
  const colunas = "ref, id_int, tipo_nota, status, ambiente, numero_nf, data_autorizacao, created_at";
  const { data: nota, error } = await client.from("notas_fiscais").select(colunas).eq("ref", ref).maybeSingle();
  if (error) throw error;
  const linha = nota as (NotaParaRemessaAntecipada & { id_int?: number | null }) | null;
  if (!linha || !ehTipoRemessa(linha.tipo_nota)) return false;
  const { data: doPedido, error: erroPedido } = await client
    .from("notas_fiscais")
    .select(colunas)
    .eq("id_int", Number(linha.id_int));
  if (erroPedido) throw erroPedido;
  return ehRemessaAntesDaVenda(linha, (doPedido ?? []) as NotaParaRemessaAntecipada[]);
}

export async function gerarPagamentosNfe(
  ref: string,
  valorEntrada: number,
  qtdParcelas: number,
  diasPraInicio: number,
  intervalo: number,
  formaPagamento: string,
  opcoes?: GerarPagamentosNfeOpcoes
): Promise<{ ok: boolean; mensagem?: string; error?: string }> {
  const client = getSupabaseClient();
  if (!client) throw new Error("Supabase client not initialized");
  if (await notaEhDevolucao(client, ref)) {
    return { ok: false, mensagem: "Nota de devolução não tem parcelas: ela sai sem pagamento (forma 90, R$ 0,00)." };
  }
  if (await notaEhRemessaAntesDaVenda(ref)) {
    return { ok: false, mensagem: "Remessa antes da venda não tem parcelas: ela sai com uma linha só, 99 - Outros, no total da nota." };
  }
  const { data, error } = await client.rpc("fn_gerar_pagamentos_nfe", {
    p_ref: ref,
    p_valor_entrada: valorEntrada,
    p_qtd_parcelas: qtdParcelas,
    p_dias_pra_inicio: diasPraInicio,
    p_intervalo: intervalo,
    p_forma_pagamento: formaPagamento,
    p_vencimento_unico: opcoes?.vencimentoUnico || null,
    p_arredondar: Boolean(opcoes?.arredondar),
    p_data_base: hojeLocalIso()
  });
  if (error) throw error;
  return data;
}

/**
 * Entrada + boleto (24/11/2026, caso 25427): o gerador de parcelas preenchido
 * pelas cobranças do "Faturado com entrada" do pedido. SÓ LEITURA, uma
 * consulta por `id_int`. `null` sem par ativo ou se a leitura falhar.
 */
export async function lerSugestaoEntradaBoletoDoPedido(idInt: number): Promise<SugestaoEntradaBoleto | null> {
  const client = getSupabaseClient();
  if (!client || !Number.isFinite(idInt) || idInt <= 0) return null;
  const { data, error } = await client
    .from("pagamentos_v2")
    .select("id, id_pagamento, tipo_cobranca, status, valor, paid_at, confirmado, vencimento, descricao, created_at, p_qtd_parcelas, p_valor_entrada, p_dias_pra_inicio, p_intervalo")
    .eq("id_int", idInt);
  if (error) {
    console.warn("[NfeService] leitura das cobranças do pedido para a entrada falhou:", error.message);
    return null;
  }
  return sugestaoPeloFaturadoComEntrada((data ?? []) as LinhaDoPedido[], hojeLocalIso());
}

/**
 * Depois do gerador: a parcela ENTRADA ganha a forma e a data escolhidas. O
 * gerador do banco grava todas as parcelas com a forma do boleto.
 */
export async function ajustarEntradaDasParcelas(
  ref: string,
  formaEntrada: string,
  dataEntrada: string | null
): Promise<{ ok: boolean; mensagem?: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, mensagem: "Supabase client not initialized" };
  const alteracao: Record<string, unknown> = {
    forma_pagamento: formaEntrada,
    descricao_forma_pagamento: rotuloDaFormaFiscal(formaEntrada)
  };
  if (dataEntrada) alteracao.data_vencimento = dataEntrada;
  const { data, error } = await client
    .from("notas_fiscais_pagamentos")
    .update(alteracao)
    .eq("ref", ref)
    .eq("ativo", true)
    .eq("tipo_registro", "ENTRADA")
    .select("id");
  if (error) return { ok: false, mensagem: error.message };
  if (!data || data.length !== 1) {
    return { ok: false, mensagem: `Esperava 1 parcela de entrada, achei ${data?.length ?? 0}.` };
  }
  return { ok: true };
}

/**
 * O `forma_pgto` do cabeçalho acompanha as parcelas ativas (24/11/2026, NF
 * 41686: a nota saiu em PIX com o cabeçalho dizendo boleto). Lê as parcelas e
 * grava só se mudou. Sem parcela ativa, não mexe. Devolve a forma gravada.
 */
export async function sincronizarFormaDaNota(idNotaFiscal: string): Promise<{ ok: boolean; forma: string | null; mensagem?: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, forma: null, mensagem: "Supabase client not initialized" };
  const parcelas = await getNfePagamentos(idNotaFiscal);
  const forma = formaDaNotaPelasParcelas(parcelas);
  if (!forma) return { ok: true, forma: null };
  const { error } = await client
    .from("notas_fiscais")
    .update({ forma_pgto: forma })
    .eq("id", idNotaFiscal)
    // `neq` sozinho pularia a nota com forma vazia (NULL <> x não é verdadeiro).
    .or(`forma_pgto.is.null,forma_pgto.neq.${forma}`);
  if (error) return { ok: false, forma, mensagem: error.message };
  return { ok: true, forma };
}

/** Título de contas a receber já lançado, usado como sugestão de vencimento. */
export type BoletoAtivoDaProposta = {
  id: string;
  parcela: number;
  total_parcelas: number | null;
  valor: number;
  vencimento: string;
  status: string | null;
  n_nf: string | null;
};

/**
 * Títulos ATIVOS da proposta, para sugerir vencimentos na aba Pagamentos.
 *
 * "Ativo" usa o mesmo predicado dos índices `boletos_unico_parcela_ativo` e
 * `idx_boletos_n_doc_boleto_ativo`: tudo que não é CANCELADO, com status nulo
 * contando como ativo. Divergir dessa normalização faria a tela sugerir a partir
 * de um título que o banco considera morto — ou ignorar um que ele considera vivo.
 *
 * Uma consulta só, por `id_int`. Nunca por linha.
 */
export async function getBoletosAtivosDaProposta(idInt: number): Promise<BoletoAtivoDaProposta[]> {
  const client = getSupabaseClient();
  if (!client || !Number.isFinite(idInt) || idInt <= 0) return [];

  const { data, error } = await client
    .from("boletos")
    .select("id, parcela, total_parcelas, valor, vencimento, status, n_nf")
    .eq("id_int", idInt)
    .order("parcela", { ascending: true });

  if (error) {
    console.error("[NfeService] getBoletosAtivosDaProposta failed:", error);
    return [];
  }

  return (data || [])
    .filter((linha) => String(linha.status ?? "").trim().toUpperCase() !== "CANCELADO")
    .map((linha) => ({
      id: String(linha.id),
      parcela: Number(linha.parcela) || 0,
      total_parcelas: linha.total_parcelas === null ? null : Number(linha.total_parcelas),
      valor: Number(linha.valor) || 0,
      vencimento: String(linha.vencimento ?? "").split("T")[0],
      status: linha.status === null ? null : String(linha.status),
      n_nf: linha.n_nf === null ? null : String(linha.n_nf)
    }));
}

/** Uma opção de natureza da operação, como o catálogo a guarda. */
export type NaturezaOperacaoNfe = {
  id: number;
  cfop: string;
  /** Rótulo com o CFOP na frente — vai inteiro para `drop_natureza_op`. */
  descricao: string;
  /**
   * O que vai para `natureza_operacao`, ou seja, para o `natOp` da NF-e.
   *
   * E o `natureza_curta` do catalogo quando ele existe; senao, a `descricao`
   * sem o prefixo `NNNN - `. O texto curto existe nas linhas cuja
   * descricao sem prefixo passa dos 60 caracteres do layout (5949/6949,
   * 5108/6108 e 1202/2202) e onde o financeiro pediu outro titulo
   * (5202/6202 "Devolução de Compra" e 5101/6101 "Venda de Produção Própria",
   * 03/11/2026).
   */
  natureza: string;
  /**
   * O texto curto do catalogo, quando existe. Nulo na maioria das linhas.
   *
   * Serve para a TELA saber que o que vai para a Sefaz nao e o rotulo longo
   * que ela exibia — ver `rotuloDaNaturezaOperacao`.
   */
  naturezaCurta: string | null;
  /** `VENDA`, `OUTRA_SAIDA`, `DEVOLUCAO`. Metade da chave do par de CFOP. */
  tipoOperacao: string;
  /** `INTERNA` ou `INTERESTADUAL`. A outra metade. */
  destinoOperacao: string;
  /** CSOSN da operação. `null` quando o catálogo não decide — ver `tributacaoDaNatureza`. */
  icmsSituacaoTributaria: string | null;
  /** CST de PIS. `null` tem o mesmo sentido. */
  pisSituacaoTributaria: string | null;
  /** CST de COFINS. `null` tem o mesmo sentido. */
  cofinsSituacaoTributaria: string | null;
};

/** Tira o prefixo de CFOP do rótulo. Mesma derivação de `fn_sync_natureza_operacao_nfe`. */
export function naturezaSemPrefixoCfop(descricao: string): string {
  return String(descricao ?? "").replace(/^\s*\d{4}\s*-\s*/, "").trim();
}

/**
 * Como a natureza aparece PARA O OPERADOR, no drop da nota.
 *
 * Quando a linha tem texto curto, mostra o CFOP mais esse texto — que e
 * exatamente o que vai no `natOp` da NF-e. Sem texto curto, mostra a
 * `descricao` inteira, como sempre foi.
 *
 * SO A EXIBICAO. O valor gravado continua sendo a `descricao`, que e a chave
 * que casa `notas_fiscais.drop_natureza_op` com o catalogo e da qual saem o
 * CFOP e a tributacao dos itens. Trocar o `value` por este rotulo desligaria
 * as duas derivacoes.
 */
export function rotuloDaNaturezaOperacao(linha: NaturezaOperacaoNfe): string {
  return linha.naturezaCurta ? `${linha.cfop} - ${linha.naturezaCurta}` : linha.descricao;
}

/**
 * As naturezas de operação disponíveis para NF-e.
 *
 * Fonte única: `nfe_naturezas_operacao`. O texto NÃO é literal no código — havia
 * três grafias para a mesma ideia (o código, a trigger de defaults e o catálogo),
 * e duas delas viviam fora da tabela feita para isso.
 *
 * `natureza` sai de `descricao` sem o prefixo, e não de `observacao`: naquela
 * coluna, 5949 e 6949 guardam INSTRUÇÃO AO OPERADOR ("USAR SOMENTE QUANDO NÃO
 * HOUVER CFOP MAIS ESPECÍFICO"), que não pode ir no campo natOp da nota.
 */
export async function getNaturezasOperacaoNfe(): Promise<NaturezaOperacaoNfe[]> {
  const client = getSupabaseClient();
  if (!client) return [];

  const { data, error } = await client
    .from("nfe_naturezas_operacao")
    // `tipo_operacao` e `destino_operacao` alimentam `cfopDaNatureza`; as três
    // de situação tributária alimentam `tributacaoDaNatureza`; `natureza_curta`
    // é o texto que cabe nos 60 caracteres do `natOp`.
    .select("id, cfop, descricao, natureza_curta, tipo_operacao, destino_operacao, icms_situacao_tributaria, pis_situacao_tributaria, cofins_situacao_tributaria")
    .eq("modelo_fiscal", "NFE")
    .eq("ativo", true)
    .order("cfop", { ascending: true });

  if (error) {
    console.error("[NfeService] Erro ao carregar naturezas de operacao:", error);
    return [];
  }

  return (data ?? []).map((linha) => ({
    id: Number(linha.id),
    cfop: String(linha.cfop ?? ""),
    descricao: String(linha.descricao ?? ""),
    // O texto CURTO tem preferencia — mesma regra de
    // `fn_defaults_rascunho_nfe` e `fn_sync_natureza_operacao_nfe`, para os
    // tres caminhos que gravam a natureza dizerem a mesma coisa.
    natureza:
      String(linha.natureza_curta ?? "").trim() ||
      naturezaSemPrefixoCfop(String(linha.descricao ?? "")),
    naturezaCurta: String(linha.natureza_curta ?? "").trim() || null,
    tipoOperacao: String(linha.tipo_operacao ?? ""),
    destinoOperacao: String(linha.destino_operacao ?? ""),
    // `null` PRESERVADO: é a resposta do catálogo para a devolução de saída,
    // não um campo que ninguém preencheu. Virar "" aqui apagaria a distinção.
    icmsSituacaoTributaria: linha.icms_situacao_tributaria ?? null,
    pisSituacaoTributaria: linha.pis_situacao_tributaria ?? null,
    cofinsSituacaoTributaria: linha.cofins_situacao_tributaria ?? null
  }));
}

export async function getTransportadoras() {
  const client = getSupabaseClient();
  if (!client) return [];
  const { data, error } = await client
    .from("clientes")
    .select("id_cliente, nome, fantasia, documento, cidade_uf")
    .eq("categoria", "TRANSPORTADORA")
    .eq("ativo", true);
  if (error) {
    console.error("[NfeService] Error fetching transportadoras:", error);
    return [];
  }
  return data || [];
}

export async function insertNfeItem(
  item: Omit<SupabaseNfeItemRow, "id" | "editado_manualmente">
): Promise<SupabaseNfeItemRow | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data, error } = await client
    .from("notas_fiscais_itens")
    .insert({
      ...item,
      ativo: true
    })
    .select("*")
    .single();
  if (error) {
    console.error("[NfeService] Error inserting item:", error);
    return null;
  }
  return data;
}

export async function deleteNfeItem(id: string): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  const { error } = await client
    .from("notas_fiscais_itens")
    .delete()
    .eq("id", id);
  if (error) {
    console.error("[NfeService] Error deleting item:", error);
    return false;
  }
  return true;
}

export async function recalcularTotaisNfe(ref: string): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  const { error } = await client.rpc("fn_recalcular_totais_nfe", { p_ref: ref });
  if (error) {
    console.error("[NfeService] Error calling fn_recalcular_totais_nfe:", error);
    return false;
  }
  return true;
}

export interface SimpleProduct {
  id_produto: number;
  nomeReal: string;
  ncm: string | null;
  und_medida: string | null;
  unidade_comercial: string | null;
  valorUnt: number | null;
  peso: number | null;
  ativo: boolean;
}

export async function searchActiveProducts(): Promise<SimpleProduct[]> {
  const client = getSupabaseClient();
  if (!client) return [];
  const { data, error } = await client
    .from("produtos")
    .select("id_produto, nomeReal, ncm, und_medida, unidade_comercial, valorUnt, peso, ativo")
    .eq("ativo", true)
    .order("id_produto", { ascending: true });
  if (error) {
    console.error("[NfeService] Error searching active products:", error);
    return [];
  }
  return data || [];
}

export async function updateNfeItem(
  itemId: string,
  ref: string,
  itemUpdates: Partial<SupabaseNfeItemRow>
): Promise<{ success: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { success: false, error: "Supabase client not initialized" };

  try {
    const { error } = await client
      .from("notas_fiscais_itens")
      .update(itemUpdates)
      .eq("id", itemId);

    if (error) throw error;

    // Recalcular totais no banco
    await recalcularTotaisNfe(ref);
    return { success: true };
  } catch (err) {
    console.error("[NfeService] updateNfeItem failed:", err);
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, error: msg };
  }
}

export async function recreateSinglePayment(
  idNotaFiscal: string,
  ref: string,
  idInt: number,
  valorTotal: number,
  formaPagamento: string
): Promise<{ success: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { success: false, error: "Supabase client not initialized" };

  try {
    // Devolução: a única linha possível é forma 90 com R$ 0,00, qualquer que
    // seja o total ou a forma que a tela mandou.
    const devolucao = await notaEhDevolucao(client, ref);
    if (devolucao) {
      formaPagamento = "90";
      valorTotal = 0;
    } else if (await notaEhRemessaAntesDaVenda(ref)) {
      // Remessa ANTES da venda (23/12/2026): sempre 99 - Outros, no total que
      // está no banco, qualquer que seja a forma ou o valor que a tela mandou.
      const { data: nota, error: erroNota } = await client
        .from("notas_fiscais")
        .select("valor_total_nf")
        .eq("ref", ref)
        .single();
      if (erroNota) throw erroNota;
      formaPagamento = FORMA_REMESSA_ANTES_DA_VENDA;
      valorTotal = Number((nota as { valor_total_nf?: number | string | null }).valor_total_nf) || 0;
    }

    // 1. Soft-delete (set ativo = false) existing payments for the note
    const { error: updateError } = await client
      .from("notas_fiscais_pagamentos")
      .update({ ativo: false })
      .eq("id_nota_fiscal", idNotaFiscal);

    if (updateError) throw updateError;

    // 2. Insert new single à vista payment
    const paymentInsert = {
      id_int: idInt,
      ref: ref,
      id_nota_fiscal: idNotaFiscal,
      numero_parcela: 1,
      total_parcelas: 1,
      data_vencimento: new Date().toISOString().split("T")[0],
      valor: valorTotal,
      forma_pagamento: formaPagamento,
      ...(devolucao ? { descricao_forma_pagamento: "Sem pagamento" } : {}),
      ativo: true
    };

    const { error: insertError } = await client
      .from("notas_fiscais_pagamentos")
      .insert(paymentInsert);

    if (insertError) throw insertError;

    return { success: true };
  } catch (err) {
    console.error("[NfeService] recreateSinglePayment failed:", err);
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function previewNfeRascunho(ref: string): Promise<{ success: boolean; url?: string; blob?: Blob; error?: string }> {
  try {
    const response = await fetch("/api/nfe/preview", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ ref })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      return { success: false, error: errorData.error || `Erro HTTP: ${response.status}` };
    }

    const data = await response.json();
    if (data && (data.url_pdf || data.url || data.ok)) {
      return { success: true, url: data.url_pdf || data.url };
    } else {
      return { success: false, error: data.mensagem || data.error || "A resposta da função não conteve uma URL de preview." };
    }
  } catch (err) {
    console.error("[NfeService] previewNfeRascunho proxy failed:", err);
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function invalidateNfePayments(idNotaFiscal: string): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  
  try {
    const { error } = await client
      .from("notas_fiscais_pagamentos")
      .update({ ativo: false })
      .eq("id_nota_fiscal", idNotaFiscal);
      
    if (error) {
      console.error("[NfeService] Invalidate payments failed:", error);
      return false;
    }
    return true;
  } catch (err) {
    console.error("[NfeService] Invalidate payments failed:", err);
    return false;
  }
}

/**
 * Parcelas fiscais ativas e títulos de cada nota, para a coluna Contas a
 * Receber do Histórico.
 *
 * EM LOTES DE 200 REFS (25/11/2026). Desde cdfb3351 a leitura mandava todas as
 * refs num filtro só; com a lista inteira (a2788fb3, 04/11) eram 2.079 refs,
 * ~33 mil caracteres na URL, e o banco respondia "Bad Request" — toda nota
 * aparecia "Sem vencimentos fiscais". Passam no máximo 956 refs (a 957ª nota é
 * de 30/10). `lerPorIds` também pagina dentro do lote (teto de 1.000 linhas).
 *
 * `falhou`: qualquer das duas leituras incompleta. Aí os mapas voltam vazios e
 * a tela mostra "Não foi possível carregar" — erro de leitura não pode parecer
 * "sem vencimentos" nem "não lançado".
 */
export async function getNfeFinanceiroStatus(refs: string[]): Promise<{
  paymentsCountMap: Record<string, number>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  boletosMap: Record<string, any[]>;
  falhou: boolean;
}> {
  const client = getSupabaseClient();
  if (!client) return { paymentsCountMap: {}, boletosMap: {}, falhou: true };
  if (refs.length === 0) return { paymentsCountMap: {}, boletosMap: {}, falhou: false };

  try {
    const [leituraParcelas, leituraBoletos] = await Promise.all([
      lerPorIds<{ ref: string | null; id: number }, string>(
        refs,
        (lote) =>
          client
            .from("notas_fiscais_pagamentos")
            .select("ref, id")
            .in("ref", lote)
            .eq("ativo", true) as unknown as ConsultaPaginavel<{ ref: string | null; id: number }>,
        { chave: "id" }
      ),
      // Todos os campos que a revisão dos boletos usa.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      lerPorIds<any, string>(
        refs,
        (lote) =>
          client
            .from("boletos")
            .select("id, id_int, ext_reference, valor, parcela, total_parcelas, vencimento, status, deposito_conta, id_boleto_c6, nosso_numero, linha_digitavel, multa, juros_dia, descricao, nome_cliente, documento, id_cliente, id_empresa, n_nf, is_faturado")
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            .in("ext_reference", lote) as unknown as ConsultaPaginavel<any>,
        { chave: "id" }
      )
    ]);

    if (leituraParcelas.error || !leituraParcelas.completo || leituraBoletos.error || !leituraBoletos.completo) {
      console.error("[NfeService] Leitura do financeiro das notas falhou:", leituraParcelas.error ?? leituraBoletos.error);
      return { paymentsCountMap: {}, boletosMap: {}, falhou: true };
    }
    const paymentsData = leituraParcelas.data;
    const boletosData = leituraBoletos.data;

    const paymentsCountMap: Record<string, number> = {};
    paymentsData?.forEach((p) => {
      if (p.ref) {
        paymentsCountMap[p.ref] = (paymentsCountMap[p.ref] || 0) + 1;
      }
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const boletosMap: Record<string, any[]> = {};
    boletosData?.forEach((b) => {
      const ref = b.ext_reference as string;
      if (ref) {
        if (!boletosMap[ref]) {
          boletosMap[ref] = [];
        }
        boletosMap[ref].push(b);
      }
    });

    return { paymentsCountMap, boletosMap, falhou: false };
  } catch (err) {
    console.error("[NfeService] getNfeFinanceiroStatus failed:", err);
    return { paymentsCountMap: {}, boletosMap: {}, falhou: true };
  }
}

/**
 * Tipos de `pagamentos_v2.tipo_cobranca` que representam venda faturada — a
 * única que vira título em contas a receber. PIX, cartão, crédito e boleto à
 * vista se resolvem no próprio checkout e não entram aqui.
 *
 * O banco guarda grafias mistas ("E-FATURADO" e "E-Faturado") e underscore,
 * então a comparação é sempre sobre a forma normalizada.
 */
const TIPOS_COBRANCA_FATURADA = new Set([
  "E-FATURADO",
  "FATURADO",
  "E-RETRABALHO",
  "E-PERMUTA",
  "E-AMOSTRA"
]);

/** Status em que a cobrança não está mais em aberto. */
const STATUS_COBRANCA_QUITADA_OU_MORTA = new Set([
  "PAID",
  "CANCELADO",
  "CANCELADA",
  "EXTORNADO",
  "RECUSADO"
]);

const normalizarTipoCobranca = (valor: unknown): string =>
  String(valor ?? "").trim().toUpperCase().replace(/_/g, "-");

/**
 * A mesma regra de `getFaturadoEmAbertoPorIdInt`, linha a linha, para quem
 * precisa da cobrança e não só do total (lançamento da NFS-e, 14/10/2026).
 */
export function ehCobrancaFaturadaEmAberto(linha: {
  tipo_cobranca?: unknown;
  status?: unknown;
  paid_at?: unknown;
}): boolean {
  return (
    TIPOS_COBRANCA_FATURADA.has(normalizarTipoCobranca(linha.tipo_cobranca)) &&
    !STATUS_COBRANCA_QUITADA_OU_MORTA.has(String(linha.status ?? "").trim().toUpperCase()) &&
    !linha.paid_at
  );
}

export type FaturadoEmAberto = {
  /** Quantas cobranças faturadas não pagas existem para o id_int. */
  qtd: number;
  /** Soma dos valores dessas cobranças — o total que o título tem de fechar. */
  soma: number;
};

/**
 * Total faturado EM ABERTO por proposta (`id_int`).
 *
 * Serve a duas coisas em NotasFiscaisPage: decidir se a nota pode oferecer
 * "Lançar no Contas a Receber" (só venda faturada oferece) e dar o total contra
 * o qual a soma das parcelas fiscais é conferida.
 *
 * A conferência é por TOTAIS do id_int, não por cobrança individual: a mesma
 * venda pode ter sido dividida em vários pagamentos, e o que precisa fechar é a
 * soma.
 */
export async function getFaturadoEmAbertoPorIdInt(
  idInts: number[]
): Promise<Record<number, FaturadoEmAberto>> {
  const client = getSupabaseClient();
  const mapa: Record<number, FaturadoEmAberto> = {};
  if (!client || idInts.length === 0) return mapa;

  const unicos = Array.from(new Set(idInts.filter((n) => Number.isFinite(n) && n > 0)));
  const LOTE = 200;

  for (let i = 0; i < unicos.length; i += LOTE) {
    const lote = unicos.slice(i, i + LOTE);
    const { data, error } = await client
      .from("pagamentos_v2")
      .select("id_int, valor, tipo_cobranca, status, paid_at")
      .in("id_int", lote)
      .returns<Array<{ id_int: number | null; valor: number | null; tipo_cobranca: string | null; status: string | null; paid_at: string | null }>>();

    if (error) {
      console.error("[NfeService] getFaturadoEmAbertoPorIdInt failed:", error);
      return mapa;
    }

    for (const linha of data || []) {
      const idInt = Number(linha.id_int);
      if (!Number.isFinite(idInt) || idInt <= 0) continue;
      if (!TIPOS_COBRANCA_FATURADA.has(normalizarTipoCobranca(linha.tipo_cobranca))) continue;
      if (STATUS_COBRANCA_QUITADA_OU_MORTA.has(String(linha.status ?? "").trim().toUpperCase())) continue;
      if (linha.paid_at) continue;

      const atual = mapa[idInt] || { qtd: 0, soma: 0 };
      atual.qtd += 1;
      atual.soma = Math.round((atual.soma + (Number(linha.valor) || 0)) * 100) / 100;
      mapa[idInt] = atual;
    }
  }

  return mapa;
}

export async function updateBoletoInDb(
  id: string,
  updates: {
    vencimento?: string;
    valor?: number;
    descricao?: string;
    deposito_conta?: boolean;
    multa?: number | null;
    juros_dia?: number | null;
  }
) {
  const client = getSupabaseClient();
  if (!client) throw new Error("Supabase client not initialized");

  // Whitelist rígida dos campos editáveis para impedir alterações acidentais de campos bancários
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const cleanUpdates: Record<string, any> = {};
  const allowed = ["vencimento", "valor", "descricao", "deposito_conta", "multa", "juros_dia"];
  for (const key of allowed) {
    if (key in updates) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      cleanUpdates[key] = (updates as any)[key];
    }
  }

  const { data, error } = await client
    .from("boletos")
    .update(cleanUpdates)
    .eq("id", id)
    .select("*");

  if (error) throw error;
  return data;
}


/**
 * Erro de uma rota bancária, com o código que ela devolveu. `INTER_EM_PROCESSAMENTO`
 * (04/11/2026): o banco aceitou a cobrança e o título ficou em processamento —
 * não é falha, e o título NÃO pode ser registrado de novo.
 */
export class ErroDaRotaBancaria extends Error {
  // Campo declarado e atribuído à mão, não via parameter property: o modo de
  // teste padrão (`--experimental-strip-types`) só remove tipos e recusa
  // `readonly code` no construtor. Mesma ordem de antes: super, code, name.
  readonly code: string | null;

  constructor(mensagem: string, code: string | null) {
    super(mensagem);
    this.code = code;
    this.name = "ErroDaRotaBancaria";
  }
}

export function ehRegistroEmProcessamento(erro: unknown): boolean {
  return erro instanceof ErroDaRotaBancaria && erro.code === "INTER_EM_PROCESSAMENTO";
}

/**
 * Chama uma rota server-side de título faturado. O servidor relê `id_empresa`
 * no banco e decide o provedor — o cliente não escolhe.
 *
 * `delegarLegado: true` significa empresa 1 ou 3: o chamador segue no fluxo
 * antigo, sem nenhuma alteração de comportamento.
 */
async function chamarRotaBoletoFaturado(rota: string, corpo: Record<string, unknown>) {
  const client = getSupabaseClient();
  if (!client) throw new Error("Supabase client not initialized");

  const sessao = await client.auth.getSession();
  const token = sessao.data.session?.access_token || "";

  const resposta = await fetch(rota, {
    method: "POST",
    headers: { "content-type": "application/json", "Authorization": `Bearer ${token}` },
    body: JSON.stringify(corpo)
  });

  const resultado = await resposta.json().catch(() => null);

  if (!resposta.ok || !resultado?.success) {
    throw new ErroDaRotaBancaria(
      resultado?.message || "Falha na operação bancária do título faturado.",
      typeof resultado?.code === "string" ? resultado.code : null
    );
  }

  return resultado as { success: true; delegarLegado?: boolean; data?: Record<string, unknown> };
}


export { resolverPagadorDoBoletoC6 };

export async function registerBoletoViaN8n(boleto: SupabaseBoletoRow, overrideEmail?: string) {
  // O registro acontece INTEIRO no servidor (02/10/2026), para as três empresas:
  // a rota confere a permissão, relê o título do banco, chama o banco (Inter na
  // Birô, C6 nas outras duas) e grava o retorno no título. Até então, nas
  // empresas 1 e 3, o navegador chamava o webhook do n8n direto.
  const registro = await chamarRotaBoletoFaturado("/api/cobrancas/registrar-boleto-faturado", {
    boletoId: boleto.id,
    overrideEmail
  });

  // `any` como antes: os chamadores leem o retorno do banco campo a campo, com
  // os vários nomes que o C6 e o Inter usam.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return { success: true, data: (registro.data || {}) as Record<string, any> };
}


export async function deleteBoletoFromBankViaN8n(
  boletoId: string,
  idBoletoC6: string,
  idEmpresa: number,
  motivo?: string,
  opcoes?: {
    /**
     * Recusa do banco vira só a exceção com o motivo. Sem isto, a recusa por
     * título já baixado no banco cancela o título no ERP e devolve a cobrança
     * ao Registro de recebíveis — o que o "Refazer boleto" não pode fazer.
     */
    semBaixaLocal?: boolean;
  }
) {
  // O CANCELAMENTO NO BANCO É INTEIRO DO SERVIDOR (07/10/2026), para as três
  // empresas: a rota confere a permissão, relê o título e chama o banco (Inter
  // na Birô, C6 nas outras duas). Até então, nas empresas 1 e 3, ESTA função
  // chamava o webhook `del-boleto-vibe` do n8n direto do navegador.
  //
  // Daqui não sai mais chamada ao banco, em caso nenhum — é o que garante que
  // não exista cancelamento duplo. `idBoletoC6` e `idEmpresa` ficaram na
  // assinatura para não mexer nos chamadores, mas não são enviados: quem
  // decide é o servidor, relendo do banco de dados.
  void idBoletoC6;
  void idEmpresa;

  const client = getSupabaseClient();
  if (!client) throw new Error("Supabase client not initialized");

  const sessao = await client.auth.getSession();
  const token = sessao.data.session?.access_token || "";

  const resposta = await fetch("/api/cobrancas/cancelar-boleto-faturado", {
    method: "POST",
    headers: { "content-type": "application/json", "Authorization": `Bearer ${token}` },
    body: JSON.stringify({
      boletoId,
      motivo: String(motivo || "").trim() || "Cancelamento solicitado no Registro de Recebiveis."
    })
  });

  const resultado = (await resposta.json().catch(() => null)) as Record<string, unknown> | null;

  // A regra do que fazer com a resposta mora em `cancelamento-c6.ts`, testada
  // sem navegador: só a recusa DO BANCO abre os dois caminhos de recusa.
  const destino = destinoDaRespostaDoCancelamento({ ok: resposta.ok, resultado }, opcoes);

  if (destino.acao === "SUCESSO") {
    return { success: true, data: destino.data };
  }
  if (destino.acao === "RELATAR_RECUSA") {
    return await resolverRecusaDoBanco(destino.motivo, boletoId);
  }
  throw new Error(destino.mensagem);
}

/**
 * O banco dá baixa automática no boleto alguns dias depois do vencimento. A
 * partir daí ele recusa o cancelamento — não existe mais título ativo para
 * cancelar.
 *
 * Isso NÃO é falha: o objetivo, tirar o boleto de circulação, já está cumprido.
 * Tratar como erro deixava o financeiro sem saída no caso mais comum (cliente
 * não paga no vencimento e depois quer pagar por PIX) e obrigava a corrigir o
 * banco de dados na mão.
 *
 * A DECISÃO MUDOU DE LUGAR EM 26/08/2026. Ela vivia aqui, no cliente: o
 * predicado da recusa, a consulta de pagamento e a conclusão. Agora quem decide
 * é `POST /api/cobrancas/titulo-inativo-no-banco`, no servidor — inclusive a
 * confirmação de que não houve pagamento, que é o que separa "saiu de
 * circulação" de "foi pago". Esta função só RELATA a recusa do banco.
 *
 * Desde 07/10/2026 o webhook do C6 é chamado pela rota
 * `cancelar-boleto-faturado`, e não mais daqui. O relato continua existindo
 * porque a decisão de dar baixa local segue em rota própria: a rota de
 * cancelamento devolve a recusa (`RECUSA_DO_BANCO`) e esta função a entrega.
 */
async function resolverRecusaDoBanco(motivo: string, boletoId: string) {
  const client = getSupabaseClient();
  if (!client) throw new Error(motivo);

  const sessao = await client.auth.getSession();
  const token = sessao.data.session?.access_token || "";
  if (!token) throw new Error(motivo);

  const resposta = await fetch("/api/cobrancas/titulo-inativo-no-banco", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ boletoId, motivoRecusa: motivo })
  });

  const dados = await resposta.json().catch(() => null);

  if (!resposta.ok || !dados?.success) {
    // Inclui o caso em que a recusa NÃO é de inatividade: aí é erro mesmo, e o
    // servidor devolve a mensagem que o operador precisa ler.
    throw new Error(dados?.message || motivo);
  }

  console.warn(`[deleteBoletoFromBankViaN8n] ${boletoId}: título já inativo no banco, cancelado no ERP.`);
  return { success: true, jaInativoNoBanco: true, data: dados };
}

export function getNfeDisplayStatus(note: {
  status?: string | null;
  erro_codigo?: string | null;
  status_focus?: string | null;
  status_sefaz?: string | null;
}) {
  if (
    (note.status || "").toUpperCase() === "RETORNO_FOCUS" &&
    note.erro_codigo &&
    !note.status_focus &&
    !note.status_sefaz
  ) {
    return "FALHA_INTEGRACAO";
  }
  return note.status || "PENDENTE";
}

export interface SupabaseNotaEventoRow {
  id?: string;
  tipo_documento: "NFE" | "NFSE";
  ref: string;
  tipo_evento: "AUTORIZACAO" | "REJEICAO" | "CONSULTA" | "WEBHOOK" | "CARTA_CORRECAO" | "CANCELAMENTO" | "INUTILIZACAO";
  sequencia_evento?: number | null;
  status_evento?: string | null;
  status_sefaz?: string | null;
  mensagem_sefaz?: string | null;
  caminho_xml?: string | null;
  caminho_pdf?: string | null;
  url_xml?: string | null;
  url_pdf?: string | null;
  justificativa?: string | null;
  correcao?: string | null;
  payload_envio?: Record<string, unknown> | null;
  payload_retorno?: Record<string, unknown> | null;
  origem?: string | null;
  criado_por?: string | null;
  criado_por_nome?: string | null;
  created_at?: string;
}

export async function insertNotaEvento(
  payload: Partial<SupabaseNotaEventoRow>
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  try {
    const { error } = await client
      .from("notas_eventos")
      .insert(payload);

    if (error) {
      console.error("[NfeService] insertNotaEvento failed:", error);
      return false;
    }

    return true;
  } catch (err) {
    console.error("[NfeService] insertNotaEvento exception:", err);
    return false;
  }
}

export async function getNotaEventos(tipoDocumento: "NFE" | "NFSE", ref: string): Promise<SupabaseNotaEventoRow[]> {
  const client = getSupabaseClient();
  if (!client) return [];

  try {
    const { data, error } = await client
      .from("notas_eventos")
      .select("*")
      .eq("tipo_documento", tipoDocumento)
      .eq("ref", ref)
      .order("created_at", { ascending: false });

    if (error) throw error;
    return data || [];
  } catch (err) {
    console.error("[NfeService] getNotaEventos failed:", err);
    return [];
  }
}

export async function getNotaEventosForRefs(
  tipoDocumento: "NFE" | "NFSE",
  refs: string[]
): Promise<SupabaseNotaEventoRow[]> {
  const client = getSupabaseClient();
  if (!client || refs.length === 0) return [];

  try {
    // Em lotes de refs (17/11/2026): o Histórico passa TODAS as notas (~1.600)
    // e a URL com o `in` de todas passava de 14 mil caracteres; o servidor
    // recusava, a lista de eventos voltava vazia e nenhuma carta de correção
    // aparecia no menu (NF 41390). Mesma ordem de antes: mais recente primeiro.
    const leitura = await lerPorIds<SupabaseNotaEventoRow, string>(
      refs,
      (lote) =>
        client
          .from("notas_eventos")
          .select("*")
          .eq("tipo_documento", tipoDocumento)
          .in("ref", lote) as unknown as ConsultaPaginavel<SupabaseNotaEventoRow>,
      { chave: "id" }
    );
    if (leitura.error || !leitura.completo) throw leitura.error ?? new Error("leitura incompleta dos eventos");
    return [...leitura.data].sort((a, b) => String(b.created_at ?? "").localeCompare(String(a.created_at ?? "")));
  } catch (err) {
    console.error("[NfeService] getNotaEventosForRefs failed:", err);
    return [];
  }
}






