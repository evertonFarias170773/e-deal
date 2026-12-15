import type { PostgrestError } from "@supabase/supabase-js";
import { getSupabaseClient } from "@/lib/supabase/client";
import { FORMA_RETRABALHO, cobrancaEhRetrabalho, marcaDeRetrabalho } from "@/lib/retrabalho";
import { formatDocument } from "@/lib/formatters/document";
import { telefoneDestinatario } from "../lib/telefone-destinatario";
import { emLotes } from "../lib/em-lotes";
import {
  nomeTransportadoraCadastro,
  nomeTransporteEfetivo
} from "@/features/orcamentos/lib/modalidade-frete";
import {
  categoriaDoServico,
  categoriaFreteVigente,
  categoriaPorNomeConhecido,
  ehCategoriaFrete
} from "@/features/orcamentos/lib/categoria-frete";
import { ID_SVT_AZUL_ANTIGO, TRANSPORTADORAS_PARCEIRAS, transportadoraDoFrete } from "@/features/orcamentos/lib/transportadoras-parceiras";
import { bairroExibivel } from "../lib/bairro-do-card";
import {
  cifComTransportadoraForaDosCorreios,
  cifPorTransportadora,
  cifTransportadoraBarradaPorPrepostagem,
  labelTipoFrete,
  normalizarTipoFrete
} from "../lib/tipo-frete";
import { temPagadorDistinto } from "../lib/destinatario-etiqueta";
import { idEnderecoEntregaVigente } from "../lib/endereco-entrega";
import { escolherNotaDeTransporteDoPedido } from "@/lib/fiscal/remessa-antecipada";
import {
  COLUNAS_NOTA_DO_PEDIDO,
  type NotaCandidata
} from "@/lib/fiscal/nota-do-pedido";
import { danfesDoPedido, COLUNAS_DANFE_DO_PEDIDO, type DanfeDoPedido } from "@/lib/fiscal/danfes-do-pedido";
import { resolverPesoExpedicao } from "../lib/peso";
import { STATUS_FUNIL_EXPEDICAO, STATUS_PEDIDO_EM_ABERTO } from "../lib/pedido-em-aberto";
import { promessaNoDia } from "../lib/promessa-do-card";
import {
  agruparReenvios,
  envioDoReenvioAberto,
  rastreioDoReenvioAberto,
  reenvioDoPedido,
  type LinhaReenvio
} from "../lib/reenvio";
import type {
  ContatoDestinatario,
  EtapaExpedicao,
  ExpedicaoRegistro,
  ModalidadeFrete,
  NfStatusExpedicao,
  PedidoExpedicao,
  TipoFreteNormalizado
} from "../types";

/**
 * Linha de `notas_fiscais` como a lista da Expedição a lê.
 *
 * `ref` e `url_danfe` entraram em 16/09/2026 para o botão de DANFE do card: são
 * duas colunas a mais na consulta em lote que já rodava, e nenhuma consulta
 * nova.
 */
type NotaFiscalExpedicaoRow = NotaCandidata & {
  id_int: number | null;
  ref: string | null;
  url_danfe: string | null;
};

/**
 * A lista mudou de arquivo em 19/09/2026 (ver `lib/pedido-em-aberto.ts`) e
 * continua saindo daqui para quem ja a importava.
 */
export { STATUS_FUNIL_EXPEDICAO };

/**
 * ═══════════════════════════════════════════════════════════════════════════
 * DUAS JANELAS DIFERENTES, DE PROPOSITO. NAO UNIFICAR.
 * ═══════════════════════════════════════════════════════════════════════════
 *   DIAS_ENTREGUE_VISIVEL = 30  →  por quanto tempo um entregue PERMANECE NO
 *     PAINEL. Ela decide quem ENTRA na lista: encurta-la nao mexe so num
 *     numero, tira o pedido da visao "Todas", do Kanban e da BUSCA. Medido em
 *     06/09/2026: 44 entregues visiveis com 30 dias, 24 com 7 — os outros 20
 *     sumiriam de tudo.
 *
 *   DIAS_ENTREGUE_NO_CARD = 7   →  o recorte do CARD "Entregues": o que ele
 *     conta e o que ele filtra ao ser clicado. E uma pergunta operacional
 *     ("o que saiu esta semana?"), nao um corte de dados.
 *
 * A tentacao de unificar e real e a conta parece bater — mas encurtar a
 * primeira para 7 apagaria pedido do painel inteiro, e alongar a segunda para
 * 30 devolveria ao cartao a pergunta errada. Elas respondem coisas diferentes.
 *
 * O texto do cartao ("Ultimos 7 dias", em ExpedicaoPage) acompanha a SEGUNDA.
 */
const DIAS_ENTREGUE_VISIVEL = 30;
const DIAS_ENTREGUE_NO_CARD = 7;

export function hojeSaoPaulo(): string {
  // en-CA formata como YYYY-MM-DD, comparável por string.
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

/** Converte um instante ISO para a data-calendário (YYYY-MM-DD) em America/Sao_Paulo. */
function diaSaoPaulo(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(iso));
}

function etapaDoStatus(status: string): EtapaExpedicao {
  if (status === "EXPEDICAO") return "PRONTO";
  if (status === "A RETIRAR") return "A_RETIRAR";
  if (status === "EM TRANSITO") return "EM_TRANSITO";
  if (status === "ENTREGUE") return "ENTREGUE";
  if (status.startsWith("EM ACABAMENTO")) return "ACABAMENTO";
  return "PRODUCAO";
}

/** Diferença em dias entre duas datas YYYY-MM-DD (b - a). */
function diffDias(a: string, b: string): number {
  const ms = Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`);
  return Math.round(ms / 86400000);
}

/**
 * Contato de um cadastro de `clientes`, ja mascarado para exibicao.
 *
 * Telefone: `whatsapp_1` antes de `telefone_fixo`, pela MESMA funcao que a
 * etiqueta 10x15 usa (`lib/telefone-destinatario.ts`) — as duas telas mostram
 * o mesmo numero, e nenhuma mostra um nome no lugar dele.
 */
function contatoDoCadastro(
  cadastro: { documento: string | null; whatsapp_1: string | null; telefone_fixo: string | null } | undefined
): ContatoDestinatario {
  return {
    documento: cadastro?.documento ? formatDocument(String(cadastro.documento)) : "",
    telefone: telefoneDestinatario(cadastro?.whatsapp_1, cadastro?.telefone_fixo)
  };
}

/** Colunas de `propostas` que o painel lê. */
const COLUNAS_PROPOSTA_PAINEL =
  // `id_endereco_ent` (02/09/2026): o endereço de entrega DEFINIDO NA
  // PROPOSTA. Entrou na mesma linha que já vinha — zero consulta a mais
  // aqui. É `text` na tabela, e aponta para `enderecos.id` (uuid).
  "id_int, cliente, id_cliente, id_faturado, empresa, vendedor, status_interno, libera_nf, volume, modalidade_frete, id_transportadora_cliente, valor_frete, id_endereco_ent, categoria_frete, id_int_pedido_principal, motivo_copia, id_int_origem_copia";

/** Teto de linhas por resposta do PostgREST neste projeto. */
const LIMITE_LINHAS = 1000;

/**
 * Primeiro instante (UTC) do dia que fica `dias` antes de `hoje`, no relógio de
 * São Paulo. Folga de um dia a mais: o corte exato continua no laço do painel.
 */
export function inicioJanelaEntregue(hoje: string, dias: number): string {
  const base = Date.parse(`${hoje}T00:00:00-03:00`);
  return new Date(base - (dias + 1) * 86400000).toISOString();
}

/** Ids por lote nas consultas do painel: 200 pedidos ficam bem abaixo das 1.000 linhas. */
const IDS_POR_LOTE = 200;

/**
 * Roda a mesma consulta em lotes de ids e junta as linhas (03/11/2026). Com mais
 * de 1.000 pedidos no painel, uma consulta única por `.in("id_int", ids)` bate no
 * teto de 1.000 linhas e corta dados (o peso de 33 pedidos sumia na prova). O
 * primeiro erro de qualquer lote vale para a consulta inteira, como antes.
 */
async function porLotes<T>(
  ids: readonly number[],
  montar: (lote: number[]) => PromiseLike<{ data: T[] | null; error: PostgrestError | null }>
): Promise<{ data: T[]; error: PostgrestError | null }> {
  const respostas = await Promise.all(emLotes(ids, IDS_POR_LOTE).map((lote) => montar(lote)));
  const data: T[] = [];
  for (const resposta of respostas) {
    if (resposta.error) return { data: [], error: resposta.error };
    const linhas = resposta.data ?? [];
    if (linhas.length >= LIMITE_LINHAS) {
      console.warn(`[expedicao.service] lote de ${IDS_POR_LOTE} ids devolveu ${linhas.length} linhas: pode ter cortado`);
    }
    data.push(...linhas);
  }
  return { data, error: null };
}

type ClientePainel = NonNullable<ReturnType<typeof getSupabaseClient>>;
type Campo = string | number | boolean | null;
type PropostaPainelRow = {
  id_int: number;
  cliente: string | null;
  id_cliente: Campo;
  id_faturado: Campo;
  empresa: string | null;
  vendedor: string | null;
  status_interno: string | null;
  libera_nf: boolean | null;
  volume: Campo;
  modalidade_frete: string | null;
  id_transportadora_cliente: Campo;
  valor_frete: Campo;
  id_endereco_ent: string | null;
  categoria_frete: string | null;
  id_int_pedido_principal: number | null;
  motivo_copia: string | null;
  id_int_origem_copia: number | null;
};

/**
 * As propostas do painel: abertos numa consulta, entregues recentes noutra.
 * Exportada para o teste; a tela só usa `listarPainelExpedicao`.
 */
export async function lerPropostasDoPainel(
  client: ClientePainel,
  hoje: string = hojeSaoPaulo()
): Promise<{ propostas: PropostaPainelRow[] | null; error: unknown }> {
  // a) Abertos. Pedido de teste encerrado sai do painel sem ser apagado. Corte
  // independente do auto-ocultar de ENTREGUE: um é sobre pedido que nunca foi
  // real, o outro é sobre pedido real que já terminou.
  const abertos = await client
    .from("propostas")
    .select(COLUNAS_PROPOSTA_PAINEL)
    .eq("is_prd_aprovado", true)
    .in("status_interno", STATUS_PEDIDO_EM_ABERTO)
    .is("encerrado_teste_em", null)
    .order("id_int", { ascending: false });
  if (abertos.error || !abertos.data) return { propostas: null, error: abertos.error };
  if (abertos.data.length >= LIMITE_LINHAS) {
    console.warn(`[expedicao.service] ${abertos.data.length} pedidos abertos: perto do teto de ${LIMITE_LINHAS} linhas`);
  }

  // b) Entregues: primeiro os ids com entrega na janela ou sem data (páginas de
  // 1.000, porque o mês sozinho já passa de 800), depois as propostas em lotes.
  const desde = inicioJanelaEntregue(hoje, DIAS_ENTREGUE_VISIVEL);
  const idsCandidatos: number[] = [];
  for (let inicio = 0; ; inicio += LIMITE_LINHAS) {
    const pagina = await client
      .from("expedicoes")
      .select("id_int")
      .or(`data_entrega.gte.${desde},data_entrega.is.null`)
      .order("id_int", { ascending: false })
      .range(inicio, inicio + LIMITE_LINHAS - 1);
    if (pagina.error || !pagina.data) return { propostas: null, error: pagina.error };
    for (const linha of pagina.data) {
      const id = Number(linha.id_int);
      if (Number.isFinite(id)) idsCandidatos.push(id);
    }
    if (pagina.data.length < LIMITE_LINHAS) break;
  }

  const lotes = await Promise.all(
    emLotes(Array.from(new Set(idsCandidatos)), 200).map((lote) =>
      client
        .from("propostas")
        .select(COLUNAS_PROPOSTA_PAINEL)
        .eq("is_prd_aprovado", true)
        .eq("status_interno", "ENTREGUE")
        .is("encerrado_teste_em", null)
        .in("id_int", lote)
    )
  );
  const entregues: PropostaPainelRow[] = [];
  for (const lote of lotes) {
    if (lote.error || !lote.data) return { propostas: null, error: lote.error };
    entregues.push(...lote.data);
  }

  const propostas = [...abertos.data, ...entregues].sort((a, b) => Number(b.id_int) - Number(a.id_int));
  return { propostas, error: null };
}

export async function listarPainelExpedicao(): Promise<PedidoExpedicao[]> {
  const client = getSupabaseClient();
  if (!client) {
    console.warn("[expedicao.service] Supabase client não inicializado.");
    return [];
  }

  // 1. Propostas do funil, em DUAS consultas (03/11/2026).
  //
  // Antes era uma só, com os 13 status, e o corte de 30 dias do ENTREGUE vinha
  // depois, em memória. O banco devolve no máximo 1.000 linhas: com 1.057
  // entregues acumulados, a lista parava no #22952 e pedido ABERTO mais antigo
  // (22249, 22721, 13020...) sumia do painel e da busca. Agora:
  //   a) abertos (tudo menos ENTREGUE): ~190 linhas, longe do limite;
  //   b) ENTREGUE só dos que têm `expedicoes.data_entrega` na janela ou vazia
  //      (vazia continua visível, como no corte abaixo, que segue valendo).
  //      ENTREGUE sem linha nenhuma em `expedicoes` deixa de entrar: eram 0 em
  //      03/11 (todo ENTREGUE do funil tem data_entrega).
  // O conjunto final é o mesmo de antes do limite; só deixa de perder pedido.
  const { propostas, error: propError } = await lerPropostasDoPainel(client);

  if (propError || !propostas) {
    console.error("[expedicao.service] Erro ao buscar propostas:", propError);
    return [];
  }
  return montarPedidosDoPainel(client, propostas, false);
}

/** Termo mínimo da busca no banco inteiro: com menos, uma letra solta traria a base toda. */
export const BUSCA_MINIMA = 3;
/** Teto de entregues que a busca traz de fora da janela (os mais recentes primeiro). */
export const MAX_ENTREGUES_DA_BUSCA = 200;

const escaparIlike = (termo: string) => termo.replace(/[\\%_]/g, (c) => `\\${c}`);

/**
 * BUSCA SEM JANELA (03/12/2026). O painel carrega só os entregues dos últimos
 * 30 dias; a busca com 3 caracteres ou mais procura ENTREGUE em qualquer data,
 * como a Conferência de pagamentos. Número: pedido, cadastro ou pedido
 * principal, exatos. Texto: razão gravada na proposta, razão ou fantasia do
 * cadastro e código de rastreio. Transportadora não entra: "correios" traria
 * milhares de pedidos.
 *
 * Os pedidos voltam montados pelo MESMO caminho do painel, então o card e as
 * ações são os mesmos. Só leitura.
 */
export async function buscarEntreguesEmQualquerData(
  termoBruto: string
): Promise<{ pedidos: PedidoExpedicao[]; cortado: boolean }> {
  const termo = termoBruto.trim();
  const client = getSupabaseClient();
  if (!client || termo.length < BUSCA_MINIMA) return { pedidos: [], cortado: false };

  const base = () =>
    client
      .from("propostas")
      .select("id_int")
      .eq("is_prd_aprovado", true)
      .eq("status_interno", "ENTREGUE")
      .is("encerrado_teste_em", null)
      .order("id_int", { ascending: false })
      .limit(MAX_ENTREGUES_DA_BUSCA + 1);

  const consultas: PromiseLike<{ data: { id_int: number | null }[] | null; error: PostgrestError | null }>[] = [];
  if (/^\d+$/.test(termo)) {
    const n = Number(termo);
    if (Number.isSafeInteger(n) && n <= 2_147_483_647) {
      consultas.push(base().eq("id_int", n), base().eq("id_cliente", n), base().eq("id_int_pedido_principal", n));
    }
  } else {
    const padrao = `%${escaparIlike(termo)}%`;
    consultas.push(base().ilike("cliente", padrao));
    const [porNome, porFantasia, porRastreio] = await Promise.all([
      client.from("clientes").select("id_cliente").ilike("nome", padrao).limit(MAX_ENTREGUES_DA_BUSCA),
      client.from("clientes").select("id_cliente").ilike("fantasia", padrao).limit(MAX_ENTREGUES_DA_BUSCA),
      client
        .from("expedicoes")
        .select("id_int")
        .ilike("codigo_rastreamento", padrao)
        .order("id_int", { ascending: false })
        .limit(MAX_ENTREGUES_DA_BUSCA)
    ]);
    for (const r of [porNome, porFantasia, porRastreio]) {
      if (r.error) console.warn("[expedicao.service] busca sem janela:", r.error.message);
    }
    const idsCliente = [
      ...new Set([...(porNome.data ?? []), ...(porFantasia.data ?? [])].map((c) => Number(c.id_cliente)).filter((n) => n > 0))
    ];
    for (const lote of emLotes(idsCliente, IDS_POR_LOTE)) consultas.push(base().in("id_cliente", lote));
    const idsRastreio = (porRastreio.data ?? []).map((e) => Number(e.id_int)).filter((n) => n > 0);
    if (idsRastreio.length > 0) consultas.push(base().in("id_int", idsRastreio));
  }

  const respostas = await Promise.all(consultas);
  const ids = new Set<number>();
  for (const r of respostas) {
    if (r.error) {
      console.warn("[expedicao.service] busca sem janela:", r.error.message);
      continue;
    }
    for (const linha of r.data ?? []) {
      const id = Number(linha.id_int);
      if (Number.isFinite(id)) ids.add(id);
    }
  }
  const ordenados = [...ids].sort((a, b) => b - a);
  const cortado = ordenados.length > MAX_ENTREGUES_DA_BUSCA;
  const escolhidos = ordenados.slice(0, MAX_ENTREGUES_DA_BUSCA);
  if (escolhidos.length === 0) return { pedidos: [], cortado: false };

  const linhas = await porLotes(escolhidos, (lote) =>
    client
      .from("propostas")
      .select(COLUNAS_PROPOSTA_PAINEL)
      .eq("is_prd_aprovado", true)
      .eq("status_interno", "ENTREGUE")
      .is("encerrado_teste_em", null)
      .in("id_int", lote)
  );
  if (linhas.error) {
    console.error("[expedicao.service] busca sem janela:", linhas.error);
    return { pedidos: [], cortado: false };
  }
  const propostas = (linhas.data as unknown as PropostaPainelRow[]).sort((a, b) => Number(b.id_int) - Number(a.id_int));
  return { pedidos: await montarPedidosDoPainel(client, propostas, true), cortado };
}

/**
 * Monta os cards a partir das propostas. `semJanela` = busca: o entregue de
 * mais de 30 dias fica (no painel ele sai). Nada mais muda entre os dois.
 */
async function montarPedidosDoPainel(
  client: ClientePainel,
  propostas: PropostaPainelRow[],
  semJanela: boolean
): Promise<PedidoExpedicao[]> {
  if (propostas.length === 0) return [];

  const ids = propostas.map((p) => Number(p.id_int));
  // Transportadoras são clientes: entram no MESMO `in` que já busca os clientes
  // do painel, sem ida e volta extra. Sem isso o nome da transportadora declarada
  // no orçamento não existiria no mapa e a coluna FRETE cairia de volta no texto
  // da cotação — que em FOB diz "SEDEX".
  const idsCliente = Array.from(
    new Set(
      [
        ...propostas.map((p) => Number(p.id_cliente)),
        ...propostas.map((p) => Number(p.id_transportadora_cliente)),
        // A Azul (70362) entra sempre: o 808 com frete da Azul e lido como ela.
        TRANSPORTADORAS_PARCEIRAS.AZUL,
        // O PAGADOR entra no MESMO `in`, pela mesma razao que a transportadora:
        // pagador tambem e um cadastro de `clientes`, e a lista precisa do NOME
        // dele para a coluna do cliente. Zero consulta a mais — sao alguns ids
        // no mesmo IN que ja rodava.
        ...propostas.map((p) => Number(p.id_faturado))
      ].filter((n) => Number.isFinite(n) && n > 0)
    )
  );

  // 2..6 em paralelo — cada bloco é tolerante a falha individual (warn + vazio),
  // MENOS cotacao_frete, cujo erro é logado com destaque (foi o bug da tela antiga).
  const [
    osRes,
    fretesRes,
    nfsRes,
    expRes,
    clientesRes,
    pesosRes,
    liberacoesRes,
    recotacoesRes,
    setoresRes,
    complementosRes,
    retrabalhoRes,
    reenviosRes
  ] = await Promise.all([
    porLotes(ids, (lote) => client
      .from("propostas_os")
      .select("id_int, data_termino, codigo_rastreamento, obs")
      .in("id_int", lote)),
    porLotes(ids, (lote) => client
      .from("cotacao_frete")
      .select("id_int, servico, valor, peso, cep")
      .eq("escolhido", true)
      .in("id_int", lote)),
    porLotes(ids, (lote) => client
      .from("notas_fiscais")
      .select(`id_int, ${COLUNAS_NOTA_DO_PEDIDO}, ${COLUNAS_DANFE_DO_PEDIDO}`)
      .in("id_int", lote)),
    porLotes(ids, (lote) => client
      .from("expedicoes")
      .select(
        "id_int, modalidade_frete, tipo_frete, categoria_frete, transportadora_nome, id_transportadora_cliente, peso_kg, peso_bruto_kg, qtd_volumes, tipo_volume, id_endereco_entrega, id_cliente_destinatario_etiqueta, codigo_rastreamento, correios_id_prepostagem, correios_codigo_objeto, prepostagem_cancelada_em, correios_id_prepostagem_anterior, correios_codigo_objeto_anterior, data_pronto, data_despacho, coletado_em, data_entrega, despachado_por, retirado_por, obs, obs_etiqueta, nf_numero_manual, etiqueta_impressa_em, azul_awb, azul_status, azul_cancelada_motivo"
      )
      .in("id_int", lote)),
    idsCliente.length > 0
      ? porLotes(idsCliente, (lote) => client
          .from("clientes")
          // `documento`, `whatsapp_1` e `telefone_fixo` (02/09/2026): o modal
          // Despachar passou a exibir CPF/CNPJ e telefone do destinatario, que
          // pode ser o cliente OU o pagador — os dois ja estao neste `in`.
          // Mesma linha que ja vinha, nenhuma consulta a mais.
          .select("id_cliente, nome, fantasia, cidade_uf, documento, whatsapp_1, telefone_fixo")
          .in("id_cliente", lote))
      : Promise.resolve({ data: [], error: null } as const),
    porLotes(ids, (lote) => client.from("produtos_proposta").select("id_int, peso_total").in("id_int", lote)),
    // Liberacao ATIVA da recotacao (Parte C): quem autorizou e quando. Vem
    // junto da lista de proposito — o menu Acoes e o modal Despachar precisam
    // ler a MESMA fonte, senao um mostra liberado e o outro bloqueado.
    porLotes(ids, (lote) => client
      .from("expedicao_recotacao_liberacoes")
      .select("id, id_int, liberado_em, liberado_por_nome")
      .is("consumida_em", null)
      .is("revogada_em", null)
      .in("id_int", lote)),
    // Ultima recotacao aplicada: vira a referencia de peso/CEP no despacho,
    // porque `cotacao_frete` nao muda quando uma recotacao e aplicada.
    porLotes(ids, (lote) => client
      .from("expedicao_recotacoes")
      .select("id_int, peso_gramas, cep, aplicado_em")
      .in("id_int", lote)
      .order("aplicado_em", { ascending: false })),
    // Peso REAL por setor, medido na Revisão do boletim. A soma vira o "Peso
    // aferido" que o despacho abre preenchido — antes o expedidor tinha de
    // repetir na bancada uma pesagem que a produção já havia feito.
    porLotes(ids, (lote) => client.from("propostas_os_setores").select("id_int, setor, peso_real_kg").in("id_int", lote)),
    // PEDIDO COMPLEMENTAR: complementos abertos dos pedidos do painel. Consulta
    // propria porque complemento em NOVO ou AGUARDANDO nao esta no funil — e o
    // card do principal precisa mostrar que ele existe e ainda nao chegou.
    porLotes(ids, (lote) => client
      .from("propostas")
      .select("id_int, id_int_pedido_principal, status_interno")
      .in("id_int_pedido_principal", lote)
      .neq("status_interno", "CANCELADO")),
    // RETRABALHO (19/10/2026): as cobrancas E-RETRABALHO dos pedidos do painel, NO
    // MESMO lote (em paralelo, sem ida e volta a mais). O status vem junto para a
    // regra da cobranca viva (`cobrancaEhRetrabalho`). Falhou, o card fica sem o
    // destaque — nada mais depende disto.
    porLotes(ids, (lote) => client
      .from("pagamentos_v2")
      .select("id_int, tipo_cobranca, status")
      .in("id_int", lote)
      .ilike("tipo_cobranca", FORMA_RETRABALHO)),
    // REENVIO (fase 1, 22/10/2026): os ciclos de reenvio dos pedidos do painel,
    // no mesmo lote. Falhou, o card fica sem o selo e sem o item de reenvio
    // aberto — o banco segue decidindo tudo na RPC.
    porLotes(ids, (lote) => client
      .from("expedicao_reenvios")
      // Fase 2B (18/11/2026): diferenca, nota nova e frete do ciclo. Exige a
      // migration 20261118 aplicada antes deste codigo. Modo e valor a cobrar
      // (18/11/2026) exigem a 20261118c.
      .select("id_int, ciclo, motivo, autor_nome, criado_em, tipo_frete_anterior, tipo_frete_novo, data_despacho_anterior, diferenca, exige_nota, frete_origem, frete_novo, abono_valor, modo_cobranca, valor_cobrar, opcao_frete, id_endereco_novo, rastreio_anterior:envio_anterior->>codigo_rastreamento")
      .in("id_int", lote))
  ]);
  if (reenviosRes.error) {
    console.warn("[expedicao.service] Nao foi possivel ler os reenvios:", reenviosRes.error.message);
  }
  const reenviosPorPedido = agruparReenvios((reenviosRes.data ?? []) as LinhaReenvio[]);

  if (fretesRes.error) {
    console.error("[expedicao.service] Erro ao buscar cotacao_frete (frete ficará 'A definir'):", fretesRes.error);
  }
  if (retrabalhoRes.error) {
    console.warn("[expedicao.service] Nao foi possivel ler as cobrancas de retrabalho (cards sem o destaque):", retrabalhoRes.error.message);
  }
  const idsComRetrabalho = new Set(
    ((retrabalhoRes.data ?? []) as { id_int: number | null; tipo_cobranca: string | null; status: string | null }[])
      .filter(cobrancaEhRetrabalho)
      .map((c) => Number(c.id_int))
  );
  for (const [nome, res] of [
    ["propostas_os", osRes],
    ["notas_fiscais", nfsRes],
    ["expedicoes", expRes],
    ["clientes", clientesRes],
    ["produtos_proposta", pesosRes],
    ["expedicao_recotacao_liberacoes", liberacoesRes],
    ["expedicao_recotacoes", recotacoesRes],
    ["propostas (complementos)", complementosRes]
  ] as const) {
    if (res.error) console.warn(`[expedicao.service] Erro ao buscar ${nome}:`, res.error);
  }

  // Complementos por pedido principal, em ordem de numero.
  const complementosMap = new Map<number, PedidoExpedicao["complementos"]>();
  for (const row of [...(complementosRes.data ?? [])].sort((a, b) => Number(a.id_int) - Number(b.id_int))) {
    const principal = Number(row.id_int_pedido_principal);
    if (!Number.isFinite(principal)) continue;
    const statusInterno = String(row.status_interno ?? "");
    const lista = complementosMap.get(principal) ?? [];
    lista.push({
      idInt: Number(row.id_int),
      statusInterno,
      prontoParaSair: statusInterno.trim().toUpperCase() === "EXPEDICAO"
    });
    complementosMap.set(principal, lista);
  }

  const liberacaoMap = new Map<number, { id: number; liberadoEm: string; liberadoPorNome: string | null }>();
  for (const row of liberacoesRes.data ?? []) {
    liberacaoMap.set(Number(row.id_int), {
      id: Number(row.id),
      liberadoEm: String(row.liberado_em),
      liberadoPorNome: row.liberado_por_nome ?? null
    });
  }

  // Vem ordenado por aplicado_em DESC: a primeira de cada id_int e a vigente.
  const recotacaoMap = new Map<number, { pesoGramas: number | null; cep: string | null }>();
  for (const row of recotacoesRes.data ?? []) {
    const chave = Number(row.id_int);
    if (recotacaoMap.has(chave)) continue;
    recotacaoMap.set(chave, {
      pesoGramas: row.peso_gramas !== null && row.peso_gramas !== undefined ? Number(row.peso_gramas) : null,
      cep: row.cep ? String(row.cep) : null
    });
  }

  const osMap = new Map<number, { data_termino: string | null; codigo_rastreamento: string | null; obs: string | null }>();
  for (const row of osRes.data ?? []) {
    if (row.id_int !== null) osMap.set(Number(row.id_int), row);
  }

  const freteMap = new Map<number, { servico: string | null; valor: number | null; peso: number | null; cep: string | null }>();
  for (const row of fretesRes.data ?? []) freteMap.set(Number(row.id_int), row);

  // NF: AUTORIZADA vence; senão qualquer nota não-cancelada conta como PENDENTE.
  //
  // Um pedido pode ter VÁRIAS notas — é o desenho do faturamento parcial.
  // Antes, entre duas autorizadas a última lida
  // sobrescrevia a anterior, então o número exibido dependia da ordem em que o
  // Postgres devolvesse as linhas. Agora a escolha passa pelo mesmo critério da
  // etiqueta (`escolherNotaDeTransporteDoPedido`: venda; sem venda, a remessa antecipada), e as duas telas mostram a mesma
  // nota.
  //
  // O ramo PENDENTE fica: `NfStatusExpedicao` tem esse estado, a lista o exibe
  // como selo e o Despachar avisa quando o pedido não está AUTORIZADO. Aplicar o
  // filtro estrito aqui apagaria esse aviso e faria pedido com rascunho parecer
  // pedido sem nota nenhuma.
  const notasPorPedido = new Map<number, NotaFiscalExpedicaoRow[]>();
  for (const row of nfsRes.data ?? []) {
    const idInt = Number(row.id_int);
    if (!Number.isFinite(idInt)) continue;
    const lista = notasPorPedido.get(idInt);
    if (lista) lista.push(row as NotaFiscalExpedicaoRow);
    else notasPorPedido.set(idInt, [row as NotaFiscalExpedicaoRow]);
  }

  const nfMap = new Map<number, { status: NfStatusExpedicao; numero: string | null }>();
  for (const [idInt, notas] of notasPorPedido) {
    // O mesmo critério da etiqueta: a venda; sem venda autorizada, a remessa
    // antes da venda autorizada (14/12/2026).
    const autorizada = escolherNotaDeTransporteDoPedido(notas);
    if (autorizada) {
      nfMap.set(idInt, { status: "AUTORIZADA", numero: String(autorizada.numero_nf ?? "") || null });
      continue;
    }

    // Sem autorizada utilizável: vale qualquer nota viva como PENDENTE.
    const viva = notas.find((nota) => String(nota.status ?? "").toUpperCase() !== "CANCELADA");
    if (viva) {
      nfMap.set(idInt, { status: "PENDENTE", numero: viva.numero_nf ? String(viva.numero_nf) : null });
    }
  }

  // O que dá para BAIXAR é outra pergunta, e por isso é outro mapa: `nfMap`
  // responde "qual nota representa o pedido" (uma, nunca a remessa); este
  // responde "o que o operador pode ter em mãos" — todas as autorizadas, com a
  // remessa junto. Sai do MESMO lote de notas, sem consulta a mais.
  const danfesPorPedido = new Map<number, DanfeDoPedido[]>();
  for (const [idInt, notas] of notasPorPedido) {
    const danfes = danfesDoPedido(notas);
    if (danfes.length > 0) danfesPorPedido.set(idInt, danfes);
  }

  const expMap = new Map<number, ExpedicaoRegistro>();
  for (const row of expRes.data ?? []) {
    expMap.set(Number(row.id_int), {
      idInt: Number(row.id_int),
      modalidadeFrete: (row.modalidade_frete as ModalidadeFrete | null) ?? null,
      tipoFrete: (row.tipo_frete as TipoFreteNormalizado | null) ?? null,
      categoriaFrete: ehCategoriaFrete(row.categoria_frete) ? row.categoria_frete : null,
      transportadoraNome: row.transportadora_nome ?? null,
      idTransportadoraCliente: row.id_transportadora_cliente !== null ? Number(row.id_transportadora_cliente) : null,
      pesoKg: row.peso_kg !== null ? Number(row.peso_kg) : null,
      pesoBrutoKg: row.peso_bruto_kg !== null ? Number(row.peso_bruto_kg) : null,
      qtdVolumes: row.qtd_volumes !== null ? Number(row.qtd_volumes) : null,
      tipoVolume: row.tipo_volume ?? null,
      idEnderecoEntrega: row.id_endereco_entrega ?? null,
      codigoRastreamento: row.codigo_rastreamento ?? null,
      idClienteDestinatarioEtiqueta:
        row.id_cliente_destinatario_etiqueta !== null && row.id_cliente_destinatario_etiqueta !== undefined
          ? Number(row.id_cliente_destinatario_etiqueta)
          : null,
      correiosIdPrepostagem: row.correios_id_prepostagem ?? null,
      prepostagemCanceladaEm: (row.prepostagem_cancelada_em as string | null) ?? null,
      correiosIdPrepostagemAnterior: (row.correios_id_prepostagem_anterior as string | null) ?? null,
      correiosCodigoObjetoAnterior: (row.correios_codigo_objeto_anterior as string | null) ?? null,
      correiosCodigoObjeto: row.correios_codigo_objeto ?? null,
      dataPronto: row.data_pronto ?? null,
      dataDespacho: row.data_despacho ?? null,
      coletadoEm: row.coletado_em ?? null,
      dataEntrega: row.data_entrega ?? null,
      despachadoPor: row.despachado_por ?? null,
      retiradoPor: row.retirado_por ?? null,
      obs: row.obs ?? null,
      obsEtiqueta: row.obs_etiqueta ?? null,
      nfNumeroManual: row.nf_numero_manual ?? null,
      etiquetaImpressaEm: row.etiqueta_impressa_em ?? null,
      azulAwb: row.azul_awb ?? null,
      azulStatus: row.azul_status ?? null,
      azulCanceladaMotivo: row.azul_cancelada_motivo ?? null
    });
  }

  const clienteMap = new Map<
    number,
    {
      nome: string | null;
      fantasia: string | null;
      cidade_uf: string | null;
      documento: string | null;
      whatsapp_1: string | null;
      telefone_fixo: string | null;
    }
  >();
  for (const row of clientesRes.data ?? []) clienteMap.set(Number(row.id_cliente), row);

  /**
   * Peso real somado por pedido, e quantos setores ficaram sem medir.
   * Setor sem `peso_real_kg` não conta como zero: ele simplesmente não entra na
   * soma, e o contador diz que o total está incompleto.
   */
  const pesoRealSetores = new Map<number, { somaKg: number; medidos: number; semPeso: number }>();
  for (const linha of setoresRes.data ?? []) {
    const idInt = Number(linha.id_int);
    const atual = pesoRealSetores.get(idInt) ?? { somaKg: 0, medidos: 0, semPeso: 0 };
    const kg = Number(linha.peso_real_kg);
    if (Number.isFinite(kg) && kg > 0) {
      atual.somaKg += kg;
      atual.medidos += 1;
    } else {
      atual.semPeso += 1;
    }
    pesoRealSetores.set(idInt, atual);
  }

  const pesoTeoricoGramas = new Map<number, number>();
  for (const row of pesosRes.data ?? []) {
    const idInt = Number(row.id_int);
    const g = Number(row.peso_total) || 0;
    pesoTeoricoGramas.set(idInt, (pesoTeoricoGramas.get(idInt) ?? 0) + g);
  }

  /**
   * ENDEREÇOS DE ENTREGA, resolvidos numa consulta só (02/09/2026).
   *
   * Segunda onda, e não dentro do `Promise.all` acima, porque o conjunto de ids
   * depende de `expedicoes`, que só chega ali: são os endereços da PROPOSTA
   * (`id_endereco_ent`) MAIS os já gravados no despacho
   * (`expedicoes.id_endereco_entrega`), que nos pedidos já despachados podem ser
   * outro — e são, em 21229 e 21000.
   *
   * É um `in` por ids explícitos, não um `in` por `id_cliente`: `enderecos` não
   * tem FK para `clientes`, e filtrar pelo dono traria linhas órfãs e deixaria
   * de fora um endereço cujo `id_cliente` esteja errado. Uma ida ao banco para
   * a lista inteira, nenhuma por linha.
   */
  const idsEndereco = Array.from(
    new Set(
      [
        ...propostas.map((p) => String(p.id_endereco_ent ?? "").trim()),
        ...Array.from(expMap.values()).map((e) => String(e.idEnderecoEntrega ?? "").trim())
      ].filter((id) => id !== "")
    )
  );

  const enderecoMap = new Map<string, { rotulo: string; cep: string | null; cidadeUf: string; bairro: string }>();
  if (idsEndereco.length > 0) {
    // EM LOTES DE 100 (21/10/2026): um `in` com ~640 uuids vira uma url de ~25 KB e o gateway responde
    // 400 acima de ~16 KB — o mapa ficava vazio e todo pedido aparecia "sem endereco". Ver lib/em-lotes.ts.
    const respostas = await Promise.all(
      emLotes(idsEndereco, 100).map((lote) =>
        client.from("enderecos").select("id, endereco, numero, complemento, bairro, cidade, uf, cep").in("id", lote)
      )
    );
    const enderecosData = respostas.flatMap((r) => r.data ?? []);
    for (const r of respostas) {
      if (r.error) {
        // Tolerante como os demais blocos: sem endereço o modal avisa e bloqueia,
        // que é melhor do que derrubar o painel inteiro.
        console.warn("[expedicao.service] Erro ao buscar enderecos de entrega:", r.error);
      }
    }
    for (const e of enderecosData) {
      // MESMO formato do rótulo que `listarEnderecosCliente` monta, para o
      // texto do modal não mudar de cara agora que ele não vem mais de lá.
      const linha = [
        [e.endereco, e.numero].filter(Boolean).join(", "),
        e.complemento,
        e.bairro,
        [e.cidade, e.uf].filter(Boolean).join("/")
      ]
        .filter(Boolean)
        .join(" - ");
      const cep = e.cep ? String(e.cep) : null;
      // `cidadeUf` sai da MESMA linha que já vinha (03/09/2026): `cidade` e `uf`
      // já eram lidas para montar o rótulo acima, e agora ficam disponíveis
      // separadas — o card precisa da cidade de ENTREGA, não a do cadastro.
      enderecoMap.set(String(e.id), {
        rotulo: `${linha}${cep ? ` (CEP ${cep})` : ""}`,
        cep,
        cidadeUf: [e.cidade, e.uf].filter(Boolean).join("/"),
        // O bairro da mesma linha, limpo: o card o mostra nas entregas por motoboy.
        bairro: bairroExibivel(e.bairro)
      });
    }
  }

  const hoje = hojeSaoPaulo();
  const resultado: PedidoExpedicao[] = [];

  for (const p of propostas) {
    const idInt = Number(p.id_int);
    const statusInterno = String(p.status_interno ?? "");
    const etapa = etapaDoStatus(statusInterno);
    const os = osMap.get(idInt);
    const frete = freteMap.get(idInt);
    const exp = expMap.get(idInt) ?? null;
    const nf = nfMap.get(idInt);
    const idCliente = p.id_cliente !== null ? Number(p.id_cliente) : null;
    const cli = idCliente !== null ? clienteMap.get(idCliente) : undefined;

    // Entregue some do painel após 30 dias (sem data_entrega registrada, mantém).
    let entregueNaJanelaDoCard = false;
    if (etapa === "ENTREGUE" && exp?.dataEntrega) {
      const dataEntregueDia = diaSaoPaulo(exp.dataEntrega);
      const diasDesdeEntrega = diffDias(dataEntregueDia, hoje);
      if (diasDesdeEntrega > DIAS_ENTREGUE_VISIVEL && !semJanela) continue;
      /**
       * O RECORTE DO CARD, decidido AQUI e não na tela.
       *
       * A tela roda em render, e calcular "hoje" ali é chamada impura no meio
       * do React — o mesmo eslint que já barrou `Date.now()` na lista de OS. O
       * serviço já tem `hoje` em mãos e já leu esta data para o corte acima,
       * então o sinal sai de graça e chega pronto: a página só lê um booleano.
       *
       * Entregue SEM `data_entrega` fica de fora do card. Ele permanece visível
       * no painel (o corte acima o mantém), mas não há data para afirmar que
       * saiu nos últimos 7 dias, e contar sem saber seria chutar.
       */
      entregueNaJanelaDoCard = diasDesdeEntrega <= DIAS_ENTREGUE_NO_CARD;
    }

    const dataPromessa = os?.data_termino ?? null;
    // data_termino é timestamp SEM timezone (não timestamptz) — slice direto já
    // é a data-calendário correta; não trocar por diaSaoPaulo (isso é só para
    // instantes timestamptz em UTC, como expedicoes.data_entrega acima).
    const promessaDia = dataPromessa ? dataPromessa.slice(0, 10) : null;
    const emAberto = etapa !== "ENTREGUE";

    // Rascunho (dados gravados sem despachar) NAO vence a cotacao aqui: a lista,
    // a visao por transportadora e a etiqueta mostram o estado CONFIRMADO. Ver
    // `despachoConfirmado` em types.ts.
    // Alimentava o atraso ate 02/09/2026; hoje quem congela o atraso e a SAIDA
    // da etapa de EXPEDICAO, nao esta data. Ver `naEtapaDeExpedicao` abaixo.
    const despachoConfirmado = Boolean(exp?.dataDespacho);


    /**
     * O ATRASO CONGELA AO SAIR DA ETAPA DE EXPEDICAO (02/09/2026, Etapa 7).
     *
     * Era `!despachoConfirmado`, de 25/08/2026, quando confirmar o despacho e
     * sair de `EXPEDICAO` eram o mesmo evento. Deixaram de ser: em
     * TRANSPORTADORA e MOTOBOY o pedido agora FICA em `EXPEDICAO` aguardando
     * coleta, com `data_despacho` preenchida. Pela regra antiga o relogio
     * pararia ali — e o volume ainda esta na casa, ainda e responsabilidade da
     * bancada, e ainda pode atrasar.
     *
     * O que congela e a SAIDA: `A RETIRAR`, `EM TRANSITO` e `ENTREGUE` sao
     * prazo de transportadora ou de balcao, que `data_termino` nao mede.
     *
     * HISTORICO. Ate 25/08/2026 a conta nao tinha onde parar antes de
     * `ENTREGUE`: 20925, 20928 e 20481 sairam em 20/08 para uma promessa de
     * 21/08 — dentro do prazo — e o painel marcava os tres como "ATRASADO 4d",
     * numero que crescia sozinho todo dia. `data_despacho` resolveu aquilo e
     * hoje resolve menos, porque despachar deixou de significar sair.
     *
     * `prometidoHoje` ficou INTOCADO ATE 09/09/2026: ele responde "o que promete
     * sair hoje", e um pedido que ja saiu HOJE continua sendo verdade nesse
     * chip. So o atraso parava. Ver a correcao logo abaixo.
     *
     * Medido em 02/09/2026 sobre o painel: as duas regras davam o MESMO
     * resultado em todos os pedidos — zero trocam de estado.
     */
    const naEtapaDeExpedicao = etapa === "PRODUCAO" || etapa === "ACABAMENTO" || etapa === "PRONTO";
    const atrasadoDias =
      naEtapaDeExpedicao && promessaDia && promessaDia < hoje ? diffDias(promessaDia, hoje) : 0;

    /**
     * ═════════════════════════════════════════════════════════════════════════
     * O "PROMETIDO HOJE" TAMBEM RECONHECE A SAIDA — MAS NAO DO MESMO JEITO QUE
     * O ATRASO. SAO DUAS REGRAS DIFERENTES, DE PROPOSITO (11/09/2026).
     *
     *   ATRASO          para por ETAPA   — fora da bancada, para.
     *   PROMETIDO HOJE  para por CARIMBO — fora da bancada, qualquer carimbo
     *                   tira, inclusive o de hoje. Sem carimbo, continua.
     *
     * Eram TRES ate 11/09/2026: `A_RETIRAR` tinha uma regra por DIA, so dele.
     * Ver "O BALCAO ENTROU NA MESMA REGRA", abaixo.
     * ═════════════════════════════════════════════════════════════════════════
     *
     * O QUE A ASSIMETRIA ERA
     *   Em 25/08 e 02/09 o atraso ganhou um ponto de parada — sair da bancada —
     *   e o `prometidoHoje` foi DELIBERADAMENTE deixado sem ele, com o argumento
     *   registrado acima: "um pedido que ja saiu hoje continua sendo verdade
     *   nesse chip". A intencao era manter o dia visivel enquanto ele acontece.
     *
     * O CASO QUE AQUELE ARGUMENTO NAO PREVIU
     *   Sair ADIANTADO. O 21722 foi postado nos Correios em 08/09 as 13:32 para
     *   uma promessa de 09/09, e no dia 09 aparecia no card "Expedicao do dia" —
     *   um pedido a caminho, sem nenhuma acao de expedicao pendente, ocupando a
     *   lista que responde "o que tem de sair hoje". O argumento falava de "saiu
     *   HOJE"; ele saiu ontem.
     *
     * A REGRA DE ENTAO: corte por DIA, nao por etapa — fora da bancada, contava
     *   enquanto a saida fosse de HOJE. Saiu em qualquer dia anterior, parava.
     *   O argumento para manter o que saiu hoje era nao deixar o dia "sem
     *   registro do que ja foi cumprido".
     *
     *   Essa regra por DIA foi revogada em duas etapas: primeiro para
     *   EM_TRANSITO (09/09), depois para A_RETIRAR (11/09). Hoje ela nao
     *   sobrevive em lugar nenhum, e por isso `saiuEmOutroDia` deixou de
     *   existir — a data da saida nao decide mais nada aqui.
     *
     * ─────────────────────────────────────────────────────────────────────────
     * REVERTIDO NO MESMO DIA, PARA EM TRANSITO (09/09/2026, 2a decisao)
     * ─────────────────────────────────────────────────────────────────────────
     *   Aquele argumento nao sobreviveu ao painel real: com ele, 21862, 21789 e
     *   21459 — os tres despachados hoje — ocupavam 3 das 7 linhas do card. A
     *   lista que responde "o que tem de sair hoje" estava 43% preenchida com
     *   volume que ja saiu e nao pede acao nenhuma.
     *
     *   O registro do que foi cumprido nao se perdeu: ele existe melhor no card
     *   "Em transito" e no chip de `carimboDaEtapa` ("Coletado 09/09 14:31"),
     *   que dizem QUANDO saiu — coisa que o card do dia nunca disse.
     *
     *   O corte novo esta logo abaixo, em `jaSaiu`.
     *
     * PRECEDENTE INVERSO, E POR QUE ESTE NAO O REPETE
     *   Em 01/09 o Kanban descartava EM_TRANSITO por conta propria e esse
     *   filtro foi REMOVIDO — ver `KanbanTransportadoras.tsx:316-326`: um corte
     *   escondido dentro de um componente passou a contradizer os cards do
     *   topo, que contavam outra coisa.
     *
     *   Aqui e o oposto disso, e de proposito: o corte e do CARD, feito uma vez
     *   no `prometidoHoje` que o card le. Kanban e card seguem alinhados porque
     *   leem a MESMA lista filtrada (`listaExibida`), e nao porque cada um
     *   repete a regra por conta propria. Quem quiser mudar o recorte mexe
     *   aqui, num lugar so, e os dois acompanham.
     *
     * O CARIMBO DA SAIDA, POR ETAPA
     *   EM_TRANSITO → `coletadoEm ?? dataDespacho`. Sao as duas entradas da
     *     etapa: Correios chega pela postagem (a postagem e a coleta) e
     *     transportadora/motoboy chegam pela coleta, depois de esperar o carro.
     *     E o mesmo par que o chip de status do card ja usa.
     *   A_RETIRAR   → `dataDespacho`. Aqui ele nao e "saida": e a CHEGADA AO
     *     BALCAO, o instante em que o volume ficou disponivel para o cliente
     *     buscar. E o mesmo campo que `carimboDaEtapa` mostra como "No balcao".
     *   ENTREGUE    → nao chega aqui: `emAberto` ja o exclui.
     *
     * SEM CARIMBO, CONTINUA CONTANDO. Sem data nao da para afirmar que o pedido
     *   saiu ou chegou ao balcao, e sumir do card e pior que sobrar nele: quem
     *   sobra e visto e corrigido, quem some nao e procurado.
     *
     * A BANCADA NAO MUDA. `PRODUCAO`, `ACABAMENTO` e `PRONTO` nem chegam a este
     *   teste. O 21594 e o exemplo: ele tem `dataDespacho` de 03/09 de uma
     *   passagem anterior que `voltarStatus` nao limpou, esta em ACABAMENTO e
     *   conta por ATRASO — e segue contando, porque o carimbo velho nem e lido.
     */
    const foraDaBancada = etapa === "A_RETIRAR" || etapa === "EM_TRANSITO" || etapa === "ENTREGUE";
    const saidaDaBancada = etapa === "EM_TRANSITO" ? (exp?.coletadoEm ?? exp?.dataDespacho) : exp?.dataDespacho;
    /**
     * ═════════════════════════════════════════════════════════════════════════
     * O BALCAO ENTROU NA MESMA REGRA DO TRANSITO (11/09/2026).
     * ═════════════════════════════════════════════════════════════════════════
     *
     * Em 09/09 EM_TRANSITO passou a sair do card com QUALQUER carimbo, e
     * A_RETIRAR ficou de fora com o argumento de que "em retirada nada saiu: o
     * volume esta no balcao esperando o cliente, ainda e responsabilidade da
     * casa". O argumento descrevia a posse do volume, nao a pergunta do card.
     *
     * O QUE O CARD PERGUNTA e "o que a Expedicao ainda tem de fazer hoje". Uma
     * vez no balcao, a Expedicao ja fez a parte dela — o proximo passo e o
     * cliente aparecer, e isso nao e tarefa da bancada nem tem prazo que ela
     * controle. O 21866 e o caso: chegou ao balcao em 11/09 as 09:45 e passou o
     * dia inteiro ocupando a lista do que tem de sair, sem nada a fazer nele.
     *
     * ELE NAO SOME DA TELA, muda de card: continua em "A retirar", que e
     * exatamente onde alguem vai procurar quando o cliente chegar. O card do
     * dia perde uma linha morta; nenhum pedido perde lugar.
     *
     * POR QUE ISSO COLAPSA AS TRES REGRAS EM DUAS. Com A_RETIRAR e EM_TRANSITO
     * cortando por carimbo, e ENTREGUE excluido por `emAberto`, nao sobra etapa
     * em que a DATA da saida decida alguma coisa. `saiuEmOutroDia` morreu junto,
     * e nao deve voltar: se alguem precisar de novo de "saiu em outro dia", o
     * que mudou foi a pergunta do card, nao a conta.
     *
     * A REDE DE SEGURANCA FICA INTEIRA, e agora vale para as duas etapas: sem
     * carimbo nenhum `saidaDaBancada` e nula, `jaSaiu` e falso e o pedido
     * CONTINUA no card. Os dois casos sao INDISTINGUIVEIS daqui — um pedido
     * pode ter saido e perdido o registro, ou pode nao ter saido, e so o
     * segundo pede acao. Medido em 11/09/2026: ZERO pedidos em transito ou no
     * balcao sem carimbo no painel. A excecao nao custa nada hoje e existe para
     * o dia em que custar.
     *
     * O ATRASO NAO MUDA. `A_RETIRAR` nunca entrou no card por atraso —
     * `naEtapaDeExpedicao`, la em cima, e so PRODUCAO/ACABAMENTO/PRONTO —,
     * entao nao existe pedido no balcao que este corte tire de vista por
     * estar atrasado. A unica porta dele era `prometidoHoje`.
     */
    const jaSaiu = foraDaBancada && Boolean(saidaDaBancada);

    // Mesma regra, so a comparacao de data muda (lib/promessa-do-card): o card "Proximos dias" le
    // `prometidoFuturo`, com a MESMA referencia de `hoje` e o mesmo corte de "ja saiu".
    const entradaPromessa = { emAberto, promessaDia, hoje, jaSaiu };
    const prometidoHoje = promessaNoDia(entradaPromessa, "IGUAL_A_HOJE");
    const prometidoFuturo = promessaNoDia(entradaPromessa, "POSTERIOR_A_HOJE");

    const expConfirmado = despachoConfirmado ? exp : null;

    const modalidadeOrcamento = (p.modalidade_frete as ModalidadeFrete | null) ?? null;
    // AZUL (09/12/2026): orcamento com o 808 (SVT) e frete da Azul chega ao painel e
    // ao Despachar como o 70362 (`transportadoraDoFrete`), entao o despacho grava a
    // Azul sem ninguem regravar a proposta. Frete proprio da SVT continua 808.
    const idTransportadoraOrcamento =
      p.id_transportadora_cliente !== null && p.id_transportadora_cliente !== undefined
        ? (() => {
            const bruto = Number(p.id_transportadora_cliente);
            return bruto === ID_SVT_AZUL_ANTIGO
              ? transportadoraDoFrete({ id: bruto, modalidade: p.modalidade_frete, card: frete ?? null }) ?? bruto
              : bruto;
          })()
        : null;
    const transportadoraOrcamento =
      idTransportadoraOrcamento !== null
        ? nomeTransportadoraCadastro(
            (() => {
              const cadastro = clienteMap.get(idTransportadoraOrcamento);
              return cadastro ? { id_cliente: idTransportadoraOrcamento, ...cadastro } : null;
            })()
          )
        : null;

    /**
     * CIF COM TRANSPORTADORA DECLARADA (07/10/2026) — o predicado único de
     * `lib/tipo-frete.ts`, resolvido UMA VEZ por pedido. A lista, o Kanban, o
     * modal Despachar e a rota de prepostagem decidem pela mesma função; aqui o
     * resultado também segue pronto no pedido, para a tela não recalcular.
     *
     * Só leitura: nada é gravado. Com despacho confirmado os dois são falsos e
     * `expedicoes` continua soberana.
     */
    const entradaCif = {
      modalidade: modalidadeOrcamento,
      despachoConfirmado,
      idTransportadora: idTransportadoraOrcamento,
      nomeTransportadora: transportadoraOrcamento,
      tipoFreteCotado: normalizarTipoFrete(frete?.servico),
      correiosIdPrepostagem: exp?.correiosIdPrepostagem ?? null,
      prepostagemCanceladaEm: exp?.prepostagemCanceladaEm ?? null
    };
    const porTransportadoraEmCif = cifPorTransportadora(entradaCif);
    const colunaCorreiosNaoVale = cifComTransportadoraForaDosCorreios(entradaCif);
    const transportadoraComPrepostagemViva = cifTransportadoraBarradaPorPrepostagem(entradaCif);

    /**
     * REENVIO ABERTO (19/11/2026, caso #24552): o envio e o do CICLO. A data de
     * despacho gravada e a do envio que voltou (por isso `expConfirmado` existe),
     * e o tipo, a transportadora, a categoria e o rastreio de `expedicoes` ou da
     * proposta sao os do primeiro envio. `envioDoReenvioAberto` (lib/reenvio).
     */
    const reenvio = reenvioDoPedido(reenviosPorPedido.get(idInt) ?? [], exp?.dataDespacho);
    const envioReenvio = reenvio?.aberto
      ? envioDoReenvioAberto(reenvio.aberto, {
          modalidade: exp?.modalidadeFrete ?? modalidadeOrcamento,
          transportadoraNome: exp?.transportadoraNome,
          idTransportadoraCliente: exp?.idTransportadoraCliente,
          categoriaFrete: exp?.categoriaFrete
        })
      : null;

    const tipoFrete: TipoFreteNormalizado = envioReenvio?.tipoFrete
      ? envioReenvio.tipoFrete
      : porTransportadoraEmCif
      ? "TRANSPORTADORA"
      : (expConfirmado?.tipoFrete ?? normalizarTipoFrete(frete?.servico));
    /**
     * AGUARDANDO COLETA, derivado UMA VEZ (02/09/2026, Etapa 7).
     *
     * As quatro condicoes do Desenho A, e nenhuma a mais: despacho confirmado,
     * coleta ainda nao registrada, pedido AINDA em `EXPEDICAO` (etapa `PRONTO`)
     * e transporte que espera carro. Correios vai direto a `EM TRANSITO` — a
     * postagem E a coleta — e retirada vai a `A RETIRAR`; nenhum dos dois entra.
     *
     * `tipoFrete` aqui ja e o resolvido acima: com despacho confirmado ele vem
     * de `expedicoes.tipo_frete`, que e a declaracao do expedidor. E ela que
     * decide, nao o texto da cotacao.
     *
     * REENVIO ABERTO (22/10/2026) nao aguarda coleta: a `data_despacho` e a do
     * envio que voltou, e o que falta e despachar de novo (`lib/reenvio.ts`).
     */
    const aguardandoColeta =
      despachoConfirmado &&
      !exp?.coletadoEm &&
      etapa === "PRONTO" &&
      (tipoFrete === "TRANSPORTADORA" || tipoFrete === "MOTOBOY") &&
      !reenvio?.aberto;

    /**
     * O DEGRAU 4 DA CATEGORIA: derivação NA LEITURA, sem gravar nada.
     *
     * CUSTO ZERO. Nada de join novo, nada de consulta por linha: `frete.servico`,
     * `modalidade_frete` e a transportadora resolvida já vinham no mesmo
     * pipeline que a lista sempre fez. Este bloco só combina o que já estava na
     * mão.
     *
     * DUAS FONTES, pela mesma precedência do resto do módulo:
     *
     *   DESPACHADO → vale o que o expedidor registrou (`tipoFrete` e
     *     `transportadoraNome` já vêm resolvidos com o despacho na frente).
     *     É o que impede o degrau 4 de contradizer o degrau 1 num pedido cuja
     *     `expedicoes.categoria_frete` ainda é nula — o caso de todo despacho
     *     anterior a 05/09/2026.
     *
     *   AINDA NÃO DESPACHADO → vale o orçamento, e aí o serviço cotado só entra
     *     FORA de FOB: sob FOB o card é resíduo (o SEDEX de valor zero que
     *     ninguém contratou), e deixá-lo entrar classificaria como Correios um
     *     pedido que os Correios nunca vão tocar — o mesmo cuidado que o
     *     `saveProposta` e a correção de frete já tomam.
     *
     * NÃO É BACKFILL: o resultado morre nesta resposta. Some sozinho conforme as
     * propostas forem salvas com a categoria gravada, porque os degraus 1 e 2
     * respondem antes.
     */
    const nomeParaCategoria =
      expConfirmado?.transportadoraNome ||
      (porTransportadoraEmCif ? transportadoraOrcamento : null) ||
      nomeTransporteEfetivo(frete?.servico, modalidadeOrcamento, transportadoraOrcamento) ||
      "";
    const modalidadeParaCategoria = expConfirmado?.modalidadeFrete ?? modalidadeOrcamento;
    const servicoParaCategoria = despachoConfirmado
      ? tipoFrete
      : modalidadeParaCategoria === "FOB" || porTransportadoraEmCif
        ? null
        : (frete?.servico ?? null);
    /**
     * A TABELA DE NOMES entra atras da derivacao forte, e so aqui no degrau 4:
     * nenhuma proposta com `categoria_frete` gravada passa por este calculo, e
     * nenhuma declaracao de usuario e sobreposta — as duas ja responderam nos
     * degraus 1 e 2. E o que faz Braspress, SVT e as demais sairem de EXTRAS no
     * historico sem que nada seja escrito no banco.
     */
    const categoriaDerivadaNaLeitura =
      categoriaDoServico(nomeParaCategoria, servicoParaCategoria, modalidadeParaCategoria) ??
      categoriaPorNomeConhecido(nomeParaCategoria, servicoParaCategoria);

    // Precedência única (lib/peso.ts): aferido > bruto da revisão > cotado > teórico.
    const { pesoKg, origem: pesoOrigem } = resolverPesoExpedicao({
      pesoAferidoKg: exp?.pesoKg,
      pesoBrutoKg: exp?.pesoBrutoKg,
      pesoCotadoGramas: frete?.peso,
      pesoTeoricoGramas: pesoTeoricoGramas.get(idInt)
    });

    /**
     * RAZAO — o nome de sempre. `propostas.cliente` e o nome gravado NA
     * PROPOSTA; o cadastro so entra como rede de seguranca quando ele vier
     * vazio. Continua sendo o que a lista, a busca e os documentos usam.
     */
    const nomeRazao = p.cliente || cli?.nome || cli?.fantasia || `Proposta #${idInt}`;
    /**
     * FANTASIA primeiro — so para exibicao no card do Kanban (ver
     * `clienteExibicao` em types.ts). Cai na razao quando o cadastro nao tem
     * fantasia: sao 5 dos 24 clientes do painel em 02/09/2026, quase todos
     * pessoa fisica, onde razao e fantasia seriam o mesmo nome de qualquer
     * forma. Sem consulta nova — `fantasia` ja vem no `in` de `clientes`.
     */
    const nomeFantasia = String(cli?.fantasia ?? "").trim() || nomeRazao;

    /**
     * DESPACHO CONFIRMADO VENCE (ver `enderecoEntrega` em types.ts). Rascunho
     * NÃO vence: sem `data_despacho` o que vale é a proposta, mesma lógica de
     * `expConfirmado` que o transporte e a etiqueta já seguem.
     */
    const idEnderecoVigente = idEnderecoEntregaVigente({
      despachoConfirmado,
      idGravadoNoDespacho: exp?.idEnderecoEntrega,
      idDefinidoNaProposta: p.id_endereco_ent as string | null | undefined
    });
    const enderecoResolvido = idEnderecoVigente ? enderecoMap.get(idEnderecoVigente) ?? null : null;
    const origemEndereco =
      despachoConfirmado && String(exp?.idEnderecoEntrega ?? "").trim() ? "DESPACHO" : "PROPOSTA";

    resultado.push({
      idInt,
      cliente: nomeRazao,
      clienteExibicao: nomeFantasia,
      enderecoEntrega: enderecoResolvido && idEnderecoVigente
        ? {
            id: idEnderecoVigente,
            rotulo: enderecoResolvido.rotulo,
            cep: enderecoResolvido.cep,
            cidadeUf: enderecoResolvido.cidadeUf,
            bairro: enderecoResolvido.bairro,
            origem: origemEndereco
          }
        : null,
      idCliente,
      // Pagador (24/08/2026): vem na MESMA linha que a lista ja lia, para o modal
      // Despachar poder oferecer os enderecos dele sem consulta extra.
      idFaturado: p.id_faturado !== null && p.id_faturado !== undefined ? Number(p.id_faturado) : null,
      // Nome do pagador, SO quando ele difere do cliente do pedido. A regra de
      // "difere" e a mesma `temPagadorDistinto` que o modal Despachar e a
      // etiqueta usam — os tres precisam concordar sobre quem e o pagador.
      // `nome || fantasia` desde 04/09/2026: a MESMA ordem do documento (razão
      // social primeiro, fantasia como reserva). Era o inverso, e com o
      // destinatário fixado no pagador a lista diria um nome e a etiqueta
      // imprimiria outro no mesmo pedido.
      pagador: (() => {
        const idPagador = Number(p.id_faturado);
        if (!temPagadorDistinto(idCliente, Number.isFinite(idPagador) ? idPagador : null)) return "";
        const cadastro = clienteMap.get(idPagador);
        return String(cadastro?.nome ?? "").trim() || String(cadastro?.fantasia ?? "").trim() || `#${idPagador}`;
      })(),
      // Contato dos dois destinatarios possiveis. O do pagador so existe quando
      // ele e distinto — mesma condicao do drop no modal.
      contatoCliente: contatoDoCadastro(cli),
      contatoPagador: temPagadorDistinto(idCliente, Number(p.id_faturado) || null)
        ? contatoDoCadastro(clienteMap.get(Number(p.id_faturado)))
        : null,
      cidadeUf: cli?.cidade_uf ?? "",
      empresa: p.empresa || "",
      vendedor: (p.vendedor as string | null) || "",
      pesoRealSetoresKg: (pesoRealSetores.get(idInt)?.medidos ?? 0) > 0
        ? Number(pesoRealSetores.get(idInt)!.somaKg.toFixed(3))
        : null,
      setoresSemPesoReal: pesoRealSetores.get(idInt)?.semPeso ?? 0,
      statusInterno,
      etapa,
      dataPromessa,
      atrasadoDias,
      prometidoHoje,
      prometidoFuturo,
      tipoFrete,
      // O que o VENDEDOR declarou no orçamento. Não vira `tipoFrete` nem
      // sobrescreve nada: é a referência que o despacho pré-seleciona e contra
      // a qual a divergência do expedidor é mostrada.
      modalidadeOrcamento,
      /**
       * A precedencia da categoria e a MESMA da modalidade, e e resolvida AQUI,
       * uma vez por pedido: o painel recebe a resposta pronta. `exp?.categoriaFrete`
       * e nao `expConfirmado?`, porque a propria funcao ja decide o que fazer com
       * o rascunho — repetir a condicao aqui seria a regra em dois lugares.
       */
      /** Entregue dentro da janela do card. Ver as duas janelas no topo. */
      entregueNaJanelaDoCard,
      // CIF por transportadora: "CORREIOS" gravado na proposta ou no rascunho é o
      // resíduo do serviço cotado (o próprio Corrigir frete o regrava), e não
      // pode prender o pedido na coluna dos Correios. Qualquer outra categoria
      // gravada continua valendo.
      // Desde 12/11/2026 (24974) vale qualquer que seja o texto da cotação:
      // `cifComTransportadoraForaDosCorreios`, so para a coluna.
      categoriaFrete: envioReenvio?.categoriaFrete ?? categoriaFreteVigente(
        ehCategoriaFrete(p.categoria_frete) && !(colunaCorreiosNaoVale && p.categoria_frete === "CORREIOS")
          ? p.categoria_frete
          : null,
        colunaCorreiosNaoVale && exp?.categoriaFrete === "CORREIOS" ? null : (exp?.categoriaFrete ?? null),
        despachoConfirmado,
        categoriaDerivadaNaLeitura
      ),
      idTransportadoraOrcamento,
      cifPorTransportadora: porTransportadoraEmCif,
      cifTransportadoraComPrepostagemViva: transportadoraComPrepostagemViva,
      // `freteServico` continua sendo o texto CRU da cotação: é o "frete cotado"
      // que o DespacharModal mostra como referência, e mexer nele apagaria a
      // evidência de com o que o frete foi calculado.
      freteServico: frete?.servico ?? "",
      freteCep: frete?.cep ? String(frete.cep) : null,
      // Precedência preservada: o despacho é soberano. O que muda é o degrau
      // seguinte — antes caía direto no texto da cotação, que sob FOB diz
      // "SEDEX" num pedido que os Correios nunca vão tocar.
      transportadoraNome:
        envioReenvio?.transportadoraNome ||
        expConfirmado?.transportadoraNome ||
        (porTransportadoraEmCif ? transportadoraOrcamento : null) ||
        nomeTransporteEfetivo(frete?.servico, modalidadeOrcamento, transportadoraOrcamento) ||
        "",
      /**
       * O QUE A COLUNA FRETE ESCREVE (31/08/2026).
       *
       * Campo SÓ de exibição, criado porque a coluna decidia pela classificação
       * do texto de `cotacao_frete.servico`: `tipoFrete === "INDEFINIDO"`
       * imprimia "A definir" e DESCARTAVA o transportador, mesmo com
       * `propostas.id_transportadora_cliente` preenchido. Foi o caso do 21202
       * entre 27 e 31/08 — serviço "AÉREO ECONOMICO", fora do vocabulário de
       * `normalizarTipoFrete`, com a SVT TRANSPORTES definida no orçamento e
       * exibida sem dificuldade pelo modal Despachar.
       *
       * A ordem, e a razão de cada degrau:
       *   1. despacho confirmado manda — `expedicoes.transportadora_nome` é o
       *      que de fato levou a caixa, e esse comportamento fica intacto;
       *   2. classificação FALHOU (`INDEFINIDO`) e existe vínculo? então o
       *      cadastro responde. É exatamente o buraco relatado: o texto do
       *      serviço não diz nada reconhecível, e a coluna preferia "A definir"
       *      a olhar `propostas.id_transportadora_cliente`, que o modal
       *      Despachar lê sem dificuldade;
       *   3. o mesmo `nomeTransporteEfetivo` que a coluna já usava;
       *   4. o vínculo de novo, para o caso de nem texto haver;
       *   5. o rótulo do tipo — e `labelTipoFrete("INDEFINIDO")` já é
       *      "A definir", que assim só sobra quando não há absolutamente nada.
       *
       * POR QUE O DEGRAU 2 É CONDICIONADO A `INDEFINIDO`, e não incondicional.
       * Medido em 31/08/2026 sobre as 26 propostas com transportadora definida:
       * pondo o cadastro acima do texto sem condição, DEZ linhas trocariam de
       * rótulo — seis Correios passariam de "SEDEX" para "CORREIOS SEDE", e
       * "SÃO MIGUEL" viraria "EXPRESSO SAO MIGUEL S/A". Nenhuma delas está
       * errada hoje, e trocá-las não era o pedido. Condicionado, mudam só as
       * duas linhas que exibiam "A definir" tendo transporte conhecido.
       *
       * `transportadoraNome` NÃO foi alterado: ele alimenta o agrupamento "Por
       * transportadora", a busca textual e o pré-preenchimento do DespacharModal,
       * e mexer nele mudaria os três de carona. Este campo é outro, e só a
       * coluna o lê. `tipoFrete` também segue intocado — aqui ele é apenas LIDO.
       */
      rotuloTransporte:
        expConfirmado?.transportadoraNome ||
        (tipoFrete === "INDEFINIDO" || porTransportadoraEmCif ? transportadoraOrcamento : null) ||
        nomeTransporteEfetivo(frete?.servico, modalidadeOrcamento, transportadoraOrcamento) ||
        transportadoraOrcamento ||
        labelTipoFrete(tipoFrete),
      freteValor: frete?.valor !== null && frete?.valor !== undefined ? Number(frete.valor) : null,
      /**
       * `propostas.valor_frete` — o que a proposta COBRA hoje.
       *
       * Distinto de `freteValor`, que e `cotacao_frete.valor`, o valor COTADO.
       * Os dois nascem iguais no salvamento do orcamento e permanecem iguais na
       * base inteira hoje (44 de 44 pedidos do painel em 01/09/2026), mas
       * divergem por desenho depois de uma recotacao: aplicar recotacao grava
       * `propostas.valor_frete` e NAO toca em `cotacao_frete`, que e imutavel
       * para a Expedicao (tres triggers reescreveriam valor_total e
       * status_interno).
       *
       * Veio na MESMA linha do select de `propostas` que ja rodava — nenhuma
       * consulta a mais. Quem exibe "o frete do pedido" deve ler daqui.
       */
      freteCobrado: p.valor_frete !== null && p.valor_frete !== undefined ? Number(p.valor_frete) : null,
      pesoKg,
      pesoOrigem,
      pesoCotadoGramas: frete?.peso !== null && frete?.peso !== undefined ? Number(frete.peso) : null,
      volumes: exp?.qtdVolumes ?? (p.volume !== null ? Number(p.volume) : null),
      nfStatus: nf?.status ?? "SEM_NF",
      nfNumero: nf?.numero ?? null,
      danfes: danfesPorPedido.get(idInt) ?? [],
      liberaNf: p.libera_nf === true,
      // Retrabalho pela regra unica (vinculo ou cobranca viva), 20/10/2026.
      isRetrabalho: marcaDeRetrabalho(p, idsComRetrabalho.has(idInt)) !== null,
      retrabalhoOriginal: marcaDeRetrabalho(p, idsComRetrabalho.has(idInt))?.idIntOriginal ?? null,
      // Prepostagem marcada como cancelada: a lista passa a se comportar como
      // "sem rastreio" — some da coluna, some da busca e o item "Rastrear
      // objeto" nao aparece. O banco NAO muda: `expedicoes.codigo_rastreamento`
      // e o objeto continuam gravados, porque a marcacao e sobre exibicao, nao
      // sobre apagar a prova de que o objeto existiu.
      //
      // O fallback de `propostas_os.codigo_rastreamento` tambem e ignorado aqui:
      // aquele espelho guarda o codigo do objeto morto e, sem isto, o traria de
      // volta pela porta dos fundos.
      // Reenvio aberto: o rastreio do envio que voltou nao vale, nem pelo espelho
      // `propostas_os` (19/11/2026).
      codigoRastreamento: reenvio?.aberto
        ? rastreioDoReenvioAberto(exp?.codigoRastreamento, reenvio.aberto.rastreioAnterior)
        : exp?.prepostagemCanceladaEm
        ? ""
        : exp?.codigoRastreamento || os?.codigo_rastreamento || "",
      obsOs: os?.obs ?? "",
      // "Envio já preparado": prepostagem Correios OU 10x15 registrada OU rastreio (de qualquer origem).
      // Reenvio aberto: so conta o que foi feito DEPOIS do reenvio (a prepostagem e
      // o rastreio do envio que voltou nao preparam o envio novo).
      etiquetaGerada: reenvio?.aberto
        ? Boolean(
            rastreioDoReenvioAberto(exp?.codigoRastreamento, reenvio.aberto.rastreioAnterior) ||
              (exp?.etiquetaImpressaEm && Date.parse(exp.etiquetaImpressaEm) > Date.parse(reenvio.aberto.criadoEm))
          )
        : Boolean(
            exp?.correiosIdPrepostagem || exp?.etiquetaImpressaEm || exp?.codigoRastreamento || os?.codigo_rastreamento
          ),
      expedicao: exp,
      liberacaoRecotacao: liberacaoMap.get(idInt) ?? null,
      recotacaoVigente: recotacaoMap.get(idInt) ?? null,
      despachoConfirmado,
      aguardandoColeta,
      pedidoPrincipal:
        p.id_int_pedido_principal !== null && p.id_int_pedido_principal !== undefined
          ? { idInt: Number(p.id_int_pedido_principal) }
          : null,
      complementos: complementosMap.get(idInt) ?? [],
      reenvio
    });
  }

  // Urgência primeiro: atrasados (mais atrasado no topo) → prometidos hoje →
  // demais por promessa mais próxima; sem promessa vai para o fim de cada grupo.
  resultado.sort((a, b) => {
    if (a.atrasadoDias !== b.atrasadoDias) return b.atrasadoDias - a.atrasadoDias;
    if (a.prometidoHoje !== b.prometidoHoje) return a.prometidoHoje ? -1 : 1;
    const pa = a.dataPromessa ?? "9999-12-31";
    const pb = b.dataPromessa ?? "9999-12-31";
    if (pa !== pb) return pa < pb ? -1 : 1;
    return b.idInt - a.idInt;
  });

  return resultado;
}
