import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseClient } from "@/lib/supabase/client";
import { tokenDaSessao } from "@/lib/supabase/bearer";
import type { PropostaFrete } from "@/features/orcamentos/types";
import { mapCotacaoRowToPropostaFrete } from "@/features/orcamentos/lib/frete-do-texto";
import { fetchComSessao } from "@/lib/supabase/sessao";
import { regraAtualPermiteVeppo } from "@/features/orcamentos/lib/cidade-veppo";
import {
  juntarCotacoesAzul,
  lerCorpoCotacaoAzul,
  mapearCotacoesAzul,
  montarCorpoCotacaoAzul,
  grupoAzulLevaPeso,
  planejarCotacaoAzul,
  type EntradaCotacaoAzulDireta,
  type GrupoCotacaoAzul,
  type PlanoCotacaoAzul
} from "@/features/orcamentos/lib/cotacao-azul";
import { servicosAzulDaCidade, type UnidadeAzul } from "@/features/orcamentos/lib/unidades-azul";
import { cardsDaRespostaSedex, correiosLevaPeso, type EntradaCotacaoSedexDireta } from "@/features/orcamentos/lib/cotacao-sedex";
import { CotacaoFalhouError, CotacaoSemValorError, valorCotadoValido, veppoDeviaTerCotado } from "@/features/orcamentos/lib/cotacao-sem-valor";
import {
  CHAVE_POR_SERVICO_AZUL,
  filtrarServicosDesligados,
  margemQueVale,
  servicoFreteAtivo
} from "@/features/orcamentos/lib/config-frete";
import { carregarConfigFrete, lerCotacaoEscolhidaDoPedido } from "@/features/orcamentos/services/config-frete.service";

/**
 * Linha de public.cotacao_frete -> card da proposta. A regra mora em
 * lib/frete-do-texto, a mesma que o Salvar usa no texto do box 9 (14/11/2026).
 */
export { mapCotacaoRowToPropostaFrete };

const URL_COTACAO_SEDEX_N8N = "https://10074.hostoo.net.br/webhook/sedex_vibe";
const TIMEOUT_COTACAO_SEDEX_MS = 20_000;

/** Uma cotação direta nos Correios → itens crus, no formato do webhook. */
export type CotarSedexDireto = (entrada: EntradaCotacaoSedexDireta) => Promise<Record<string, unknown>[]>;

/** Navegador: a rota do Vibe, que tem as chaves dos Correios. */
const cotarSedexPelaRota: CotarSedexDireto = async (entrada) => {
  if (typeof window === "undefined") {
    throw new Error("Cotação do SEDEX no servidor exige opcoes.cotarSedexDireto.");
  }
  const response = await fetchComSessao("/api/frete/sedex", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(entrada),
    signal: AbortSignal.timeout(TIMEOUT_COTACAO_SEDEX_MS)
  });
  const data = (await response.json().catch(() => null)) as { success?: boolean; falhou?: boolean; itens?: unknown; error?: string } | null;
  if (data?.falhou) throw new CotacaoFalhouError("Correios SEDEX", String(data.error ?? ""));
  if (!response.ok || !data?.success || !Array.isArray(data.itens)) {
    throw new Error(`Erro na cotação SEDEX (${response.status}): ${data?.error ?? response.statusText}`);
  }
  return data.itens as Record<string, unknown>[];
};

/** Reserva: o webhook do n8n, que multiplica o preço por `vol` (sempre 1). */
async function cotarSedexPeloN8n(entrada: EntradaCotacaoSedexDireta): Promise<unknown> {
  const response = await fetch(URL_COTACAO_SEDEX_N8N, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ peso: String(entrada.peso), cep: entrada.cep, vol: 1 })
  });
  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Erro na cotação SEDEX (${response.status}): ${errorText || response.statusText}`);
  }
  return response.json();
}

/**
 * Cotação do SEDEX, direto nos Correios (23/12/2026). `peso` em GRAMAS.
 *
 * As chaves dos Correios só existem no servidor. No navegador a cotação passa pela
 * rota `/api/frete/sedex`; quem cota no servidor (Maestro, site, parceiro,
 * recotação, complementar) passa `cotarSedexDireto` (services/cotacao-sedex.server)
 * em `opcoes`. Com a chave "sedex.via_n8n" de Configurações → Fretes ligada, os
 * dois voltam ao webhook do n8n, como antes.
 *
 * Sempre um volume com o peso total, até 30 kg (lib/cotacao-sedex).
 */
export async function solicitarCotacaoSedex(input: {
  peso: number;
  cep: string;
  id_int?: number | string;
}, opcoes: {
  aoDescartarSemValor?: (servicos: string[]) => void;
  /** Client que lê a configuração (Configurações → Fretes). Ausente = o da sessão. */
  supabase?: SupabaseClient;
  /** Obrigatória no servidor (services/cotacao-sedex.server). Ausente = a rota, no navegador. */
  cotarSedexDireto?: CotarSedexDireto;
} = {}): Promise<PropostaFrete[]> {
  // Configuração (20/12/2026): SEDEX e PAC desligados = nem cota.
  const config = await carregarConfigFrete(opcoes.supabase ?? getSupabaseClient());
  if (!servicoFreteAtivo(config, "correios.sedex") && !servicoFreteAtivo(config, "correios.pac")) return [];
  // Acima do limite não é falha: sem card e sem aviso, como a Azul fora da regra.
  if (!correiosLevaPeso(input.peso)) return [];
  const entrada = { peso: input.peso, cep: input.cep.replace(/\D/g, "") };
  const cotarDireto = opcoes.cotarSedexDireto ?? cotarSedexPelaRota;

  // Item sem valor não vira card; nenhum com valor lança CotacaoSemValorError
  // (lib/cotacao-sedex, 11/11/2026, caso 25058).
  const data: unknown = config.sedexViaN8n ? await cotarSedexPeloN8n(entrada) : await cotarDireto(entrada);
  return filtrarServicosDesligados(
    config,
    cardsDaRespostaSedex(data, { peso: input.peso, id_int: input.id_int, volumes: 1 }, opcoes.aoDescartarSemValor)
  );
}

/**
 * Lists all freight quotes in public.cotacao_frete for the given id_int.
 */
export async function listarCotacoesFrete(id_int: number): Promise<PropostaFrete[]> {
  const client = getSupabaseClient();
  if (!client) {
    console.warn("[FreteService] Supabase client não inicializado.");
    return [];
  }

  const { data, error } = await client
    .from("cotacao_frete")
    // O lançamento do frete manual vem junto (20/12/2026, fretes_manuais).
    .select("*, frete_manual:fretes_manuais!id_frete_manual(*)")
    .eq("id_int", id_int)
    .order("id", { ascending: true });

  if (error) {
    console.error(`[FreteService] Erro ao buscar cotações de frete para #${id_int}:`, error);
    throw error;
  }

  return (data || []).map(mapCotacaoRowToPropostaFrete);
}

/**
 * Updates public.cotacao_frete to set chosen option to true and others to false.
 */
export async function escolherCotacaoFrete(id_int: number, id: number): Promise<void> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error("Cliente Supabase não inicializado.");
  }

  // 1. Mark all other options for this proposal (id_int) as chosen = false
  const { error: clearError } = await client
    .from("cotacao_frete")
    .update({ escolhido: false })
    .eq("id_int", id_int);

  if (clearError) {
    console.error(`[FreteService] Erro ao limpar escolhas para #${id_int}:`, clearError);
    throw clearError;
  }

  // 2. Mark the selected option as chosen = true
  const { error: chooseError } = await client
    .from("cotacao_frete")
    .update({ escolhido: true })
    .eq("id", id)
    .eq("id_int", id_int);

  if (chooseError) {
    console.error(`[FreteService] Erro ao salvar escolha de frete #${id} para #${id_int}:`, chooseError);
    throw chooseError;
  }
}

/**
 * Inserts a manual freight quote option into public.cotacao_frete.
 */
export async function adicionarCotacaoManual(input: {
  id_int: number;
  servico: string;
  prazo: string;
  valor: number;
  escolhido: boolean;
  cep?: string;
  peso?: number;
}): Promise<PropostaFrete> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error("Cliente Supabase não inicializado.");
  }

  const { data, error } = await client
    .from("cotacao_frete")
    .insert({
      id_int: input.id_int,
      servico: input.servico,
      prazo: input.prazo,
      valor: input.valor,
      escolhido: input.escolhido,
      cep: input.cep || null,
      peso: input.peso || null
    })
    .select()
    .single();

  if (error) {
    console.error(`[FreteService] Erro ao inserir cotação manual:`, error);
    throw error;
  }

  return mapCotacaoRowToPropostaFrete(data);
}

/**
 * Cotação da Azul Cargo, direto pelo Vibe (23/12/2026), pela base que despacha.
 *
 * O login da Azul só existe no servidor. No navegador a cotação passa pela rota
 * `/api/frete/azul`; quem cota no servidor (Maestro, site, parceiro, recotação,
 * complementar) passa `cotarAzulDireto` (services/cotacao-azul.server) em
 * `opcoes`. Com a chave "azul.via_n8n" de Configurações → Fretes ligada, os dois
 * voltam ao webhook `cotacao-azul` do n8n, como antes.
 *
 * `peso` chega em GRAMAS. Desde 27/10/2026 são DUAS cotações em paralelo, uma
 * por grupo (ECOMM, só para carga de até 30 kg; DEMAIS = EXPRESSO, STANDARD e
 * PREMIUM), e a caixa sai do peso: regra inteira, corpo e leitura da resposta
 * em `lib/cotacao-azul.ts`. Falha, timeout ou corpo vazio de um grupo não
 * derruba o outro; só quando os dois falham a função lança, como antes.
 * Quem chama (aba Fretes, recotação da Expedição, complementar, Maestro)
 * herda tudo isso sem mudar.
 *
 * VERIFICAÇÃO DA UNIDADE (02/11/2026): com `verificarUnidade` ligado e
 * `destino` (cidade + UF), só saem os serviços que as unidades elegíveis da
 * cidade atendem (`public.azul_unidades`, lib/unidades-azul). Cidade sem
 * unidade = nenhum card da Azul, e nem chama a Azul. Tabela vazia ou cidade
 * não resolvida = cota como antes, com aviso no log. Orçamento e Maestro ligam;
 * recotação da Expedição e complementar não ligam.
 */
const URL_COTACAO_AZUL = "https://10074.hostoo.net.br/webhook/cotacao-azul";
const TIMEOUT_COTACAO_AZUL_MS = 30_000;

/** Uma cotação direta na Azul → itens crus, no formato do webhook. */
export type CotarAzulDireto = (entrada: EntradaCotacaoAzulDireta) => Promise<Record<string, unknown>[]>;

/** Navegador: a rota do Vibe, que tem o login da Azul. */
const cotarAzulPelaRota: CotarAzulDireto = async (entrada) => {
  if (typeof window === "undefined") {
    throw new Error("Cotação da Azul no servidor exige opcoes.cotarAzulDireto.");
  }
  const response = await fetchComSessao("/api/frete/azul", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(entrada),
    signal: AbortSignal.timeout(TIMEOUT_COTACAO_AZUL_MS)
  });
  const data = (await response.json().catch(() => null)) as { success?: boolean; falhou?: boolean; itens?: unknown; error?: string } | null;
  if (data?.falhou) throw new CotacaoFalhouError("Azul Cargo", String(data.error ?? ""));
  if (!response.ok || !data?.success || !Array.isArray(data.itens)) {
    throw new Error(`Erro na cotação Azul Cargo (${response.status}): ${data?.error ?? response.statusText}`);
  }
  return data.itens as Record<string, unknown>[];
};

/** Reserva: o webhook do n8n. */
async function cotarAzulPeloN8n(plano: PlanoCotacaoAzul, input: { cep: string; valorTotal: number }): Promise<Record<string, unknown>[]> {
  const response = await fetch(URL_COTACAO_AZUL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(montarCorpoCotacaoAzul(plano, input)),
    signal: AbortSignal.timeout(TIMEOUT_COTACAO_AZUL_MS)
  });
  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Erro na cotação Azul Cargo (${response.status}): ${errorText || response.statusText}`);
  }
  // Corpo vazio = nenhuma opção deste grupo (serviço fora do contrato), não erro.
  return lerCorpoCotacaoAzul(await response.text());
}
const CACHE_UNIDADES_AZUL_MS = 10 * 60_000;

let cacheUnidadesAzul: { em: number; unidades: UnidadeAzul[] } | null = null;

/** Unidades elegíveis de `azul_unidades` (cache de 10 min). `null` = não deu para ler. */
async function carregarUnidadesAzul(client: SupabaseClient): Promise<UnidadeAzul[] | null> {
  if (cacheUnidadesAzul && Date.now() - cacheUnidadesAzul.em < CACHE_UNIDADES_AZUL_MS) {
    return cacheUnidadesAzul.unidades;
  }
  const { data, error } = await client
    .from("azul_unidades")
    .select("base, cidade, uf, servicos, elegivel")
    .eq("elegivel", true);
  if (error) {
    console.warn("[FreteService] Não deu para ler azul_unidades; cotando a Azul sem verificar a cidade:", error.message);
    return null;
  }
  cacheUnidadesAzul = { em: Date.now(), unidades: (data ?? []) as UnidadeAzul[] };
  return cacheUnidadesAzul.unidades;
}

async function cotarGrupoAzul(
  plano: PlanoCotacaoAzul,
  input: {
    cep: string;
    valorTotal: number;
    id_int?: number | string;
    pesoGramas: number;
    servicosPermitidos: readonly string[] | null;
    aoDescartarSemValor: (servico: string) => void;
    margemPercentualDe: (servicoGravado: string) => number;
    servicoAtivo: (servicoGravado: string) => boolean;
    viaN8n: boolean;
    cotarDireto: CotarAzulDireto;
  }
): Promise<PropostaFrete[]> {
  const itens = input.viaN8n
    ? await cotarAzulPeloN8n(plano, input)
    : await input.cotarDireto({ grupo: plano.grupo, pesoTotalKg: plano.pesoTotalKg, cep: input.cep, valorTotal: input.valorTotal });

  return mapearCotacoesAzul(itens, {
    id_int: input.id_int,
    pesoGramas: input.pesoGramas,
    plano,
    servicosPermitidos: input.servicosPermitidos,
    aoDescartarSemValor: input.aoDescartarSemValor,
    margemPercentualDe: input.margemPercentualDe,
    servicoAtivo: input.servicoAtivo
  });
}

export async function solicitarCotacaoAzulCargo(
  input: {
    peso: number;
    cep: string;
    valorTotal: number;
    id_int?: number | string;
    /** Cidade e UF de destino, para a verificação da unidade. */
    destino?: { cidade?: string | null; uf?: string | null } | null;
    /** Liga a verificação em `azul_unidades`. Padrão: desligada (como antes). */
    verificarUnidade?: boolean;
  },
  opcoes: {
    supabase?: SupabaseClient;
    aoDescartarSemValor?: (servicos: string[]) => void;
    /** Obrigatória no servidor (services/cotacao-azul.server). Ausente = a rota, no navegador. */
    cotarAzulDireto?: CotarAzulDireto;
  } = {}
): Promise<PropostaFrete[]> {
  // Configuração (20/12/2026): serviços desligados e margem. O pedido que já
  // tem um serviço da Azul escolhido cota esse serviço com a margem da época.
  const clientConfig = opcoes.supabase ?? getSupabaseClient();
  const config = await carregarConfigFrete(clientConfig);
  const chaveAzul = (servicoGravado: string) => CHAVE_POR_SERVICO_AZUL[String(servicoGravado ?? "").trim().toUpperCase()] ?? null;
  const servicoAtivo = (servicoGravado: string) => servicoFreteAtivo(config, chaveAzul(servicoGravado));
  if (!["ECOMM", "AZUL STANDARD", "AZUL EXPRESSO", "AZUL PREMIUM"].some(servicoAtivo)) return [];
  const escolhida = input.id_int ? await lerCotacaoEscolhidaDoPedido(clientConfig, input.id_int) : null;
  const margemPercentualDe = (servicoGravado: string) => {
    const chave = chaveAzul(servicoGravado);
    return chave ? margemQueVale(config, chave, escolhida).percentual : 0;
  };

  let servicosPermitidos: readonly string[] | null = null;
  if (input.verificarUnidade) {
    const client = opcoes.supabase ?? getSupabaseClient();
    const unidades = client ? await carregarUnidadesAzul(client) : null;
    servicosPermitidos = servicosAzulDaCidade(unidades, input.destino?.cidade, input.destino?.uf);
    if (servicosPermitidos === null) {
      console.warn("[FreteService] Verificação de unidade da Azul sem efeito (lista vazia/indisponível ou cidade não resolvida); cotando como antes.", {
        cidade: input.destino?.cidade ?? null,
        uf: input.destino?.uf ?? null,
        unidades: unidades?.length ?? null
      });
    } else if (servicosPermitidos.length === 0) {
      // Cidade sem unidade elegível da Azul: nenhuma opção, sem chamar a Azul.
      return [];
    }
  }

  // Serviços que vieram sem valor (lib/cotacao-sem-valor, 11/11/2026).
  const semValor: string[] = [];
  const ctx = {
    cep: input.cep.replace(/\D/g, ""),
    valorTotal: Number(input.valorTotal || 0),
    id_int: input.id_int,
    pesoGramas: input.peso,
    servicosPermitidos,
    aoDescartarSemValor: (servico: string) => {
      semValor.push(servico);
    },
    margemPercentualDe,
    servicoAtivo,
    viaN8n: config.azulViaN8n,
    cotarDireto: opcoes.cotarAzulDireto ?? cotarAzulPelaRota
  };
  const pesoTotalKg = input.peso / 1000;
  // Carga acima de 30 kg não vai em ECOMM (23/12/2026): o grupo nem é cotado.
  const grupos: GrupoCotacaoAzul[] = (["ECOMM", "DEMAIS"] as GrupoCotacaoAzul[]).filter(
    (g) =>
      grupoAzulLevaPeso(pesoTotalKg, g) &&
      (g === "ECOMM" ? servicoAtivo("ECOMM") : ["AZUL STANDARD", "AZUL EXPRESSO", "AZUL PREMIUM"].some(servicoAtivo))
  );
  if (grupos.length === 0) return [];

  const resultados = await Promise.allSettled(
    grupos.map((grupo) => cotarGrupoAzul(planejarCotacaoAzul(pesoTotalKg, grupo), ctx))
  );
  const { cards, erros } = juntarCotacoesAzul(resultados);

  if (erros.length === grupos.length) {
    throw erros[0] instanceof Error ? erros[0] : new Error(String(erros[0]));
  }
  for (const erro of erros) {
    console.warn("[FreteService] Um grupo da cotação Azul falhou; seguindo com o outro:", erro);
  }
  if (semValor.length > 0) {
    console.warn("[FreteService] Azul Cargo: opção sem valor descartada:", semValor);
    // Só opções sem valor: a Azul respondeu, mas não cotou.
    if (cards.length === 0) throw new CotacaoSemValorError("Azul Cargo");
    opcoes.aoDescartarSemValor?.(semValor);
  }
  return cards;
}

/**
 * Normalizes city names for the RPC payload (UPPERCASE, no accents).
 */
export function normalizeCityName(value: string): string {
  return value
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/**
 * IDENTIDADE ESTAVEL DA OPCAO (08/10/2026).
 *
 * O `id` e a identidade TRANSITORIA da opcao na cotacao: nada dele vai para
 * `cotacao_frete` (a linha nasce com id proprio do banco) nem e lido de volta
 * de `opcoes_cotadas`, que e so retrato de auditoria.
 *
 * Ele PRECISA ser o mesmo entre duas cotacoes iguais: quem aplica — a rota do
 * frete complementar (`/api/orcamentos/complementar/aplicar-frete`) e a
 * recotacao da Expedicao (`/api/expedicao/recotacao/aplicar`) — recota no
 * servidor e procura a opcao escolhida PELO ID. Com `Date.now()` no id, as
 * opcoes de Motoboy, Sao Miguel e VEPPO nunca eram encontradas e a aplicacao
 * morria em "a opcao escolhida nao apareceu na cotacao de agora", fechando um
 * beco no complementar de motoboy (pedido 23409, 07/10/2026).
 *
 * SEDEX e Azul ja eram estaveis (`frete_sedex_<servico>_<idx>` e
 * `frete_azul_<servico>_<idx>`) e nao mudam. Cada fonte abaixo devolve no
 * maximo UMA opcao por cotacao, entao o id fixo nao colide.
 */
/**
 * Request shipping carrier freight quotes from Supabase RPC.
 *
 * Sempre com o JWT do usuário: `calcular_frete_transportadora` roda como quem
 * chama e lê `transportadoras`, que não é aberta ao `anon`. No navegador vale o
 * client da sessão; no servidor não há sessão de navegador, e a rota PRECISA
 * passar o próprio client em `opcoes.supabase`. Até 26/09/2026 o caminho do
 * servidor caía na anon key sem avisar, e as rotas de recotação e de frete do
 * complementar cotavam transportadoras como `anon`.
 */
export async function solicitarCotacaoTransportadoras(
  input: {
    peso: number;
    cidade: string;
    uf: string;
    id_int?: number | string;
  },
  opcoes: { supabase?: SupabaseClient } = {}
): Promise<PropostaFrete[]> {
  const normalizedCidade = normalizeCityName(input.cidade);
  const normalizedUf = input.uf.toUpperCase().trim();
  const pesoKg = input.peso / 1000;

  const client = opcoes.supabase ?? getSupabaseClient();
  if (!client) {
    throw new Error("Configurações do Supabase ausentes no ambiente.");
  }
  if (!opcoes.supabase && !(await tokenDaSessao())) {
    throw new Error("Cotação de transportadoras exige usuário logado.");
  }

  const payload = {
    p_cidade: normalizedCidade,
    p_peso: pesoKg,
    p_uf: normalizedUf
  };

  const { data, error } = await client.rpc("calcular_frete_transportadora", payload);

  if (error) {
    throw new Error(`Erro na cotação de transportadoras: ${error.message}`);
  }

  // Resposta esperada: [{ sm: number, un: number, mb: number }]
  let row: Record<string, number> = {};
  if (Array.isArray(data) && data.length > 0) {
    row = data[0];
  } else if (data && typeof data === "object" && !Array.isArray(data)) {
    row = data as Record<string, number>;
  } else {
    throw new Error("Resposta inválida da cotação de transportadoras.");
  }

  const results: PropostaFrete[] = [];
  const idIntNum = typeof input.id_int === "number" ? input.id_int : (Number(input.id_int) || 0);
  // Configuração (20/12/2026): cada uma liga e desliga em Configurações → Fretes.
  const config = await carregarConfigFrete(client);

  // sm = Transportadora São Miguel
  if (servicoFreteAtivo(config, "sao_miguel") && row.sm !== undefined && row.sm > 0) {
    results.push({
      id: "frete_transp_sm",
      id_int: idIntNum,
      transportadora: "Transportadora São Miguel",
      servico: "SÃO MIGUEL",
      valor: Number(row.sm),
      prazo: "Sob consulta",
      observacao: "Cotação via transportadora",
      escolhido: false,
      pesoUsado: input.peso
    });
  }

  // un = Transportadora Unesul — DESCONTINUADA em 19/08/2026.
  // A RPC continua devolvendo `un`, e ele é deliberadamente ignorado aqui: parar
  // de oferecer é decisão de negócio, e o lugar dela é o código, não o banco. A
  // tabela `transportadoras` fica intocada (as tarifas UN estavam degradadas —
  // `1kg_UN` zerado em todas as linhas, sobrando ~R$ 1,00/kg sem piso, o que
  // fazia a Unesul aparecer sempre como a opção mais barata da lista).
  // O histórico segue legível: `normalizarTipoFrete` continua reconhecendo
  // "UNESUL" para as 35 cotações e 5 escolhas já gravadas.
  // 20/12/2026: a decisão foi para Configurações → Fretes, onde a Unesul nasce
  // DESLIGADA. Ligada lá, ela volta com o valor que a RPC devolver (as tarifas
  // da tabela `transportadoras` não mudaram: conferir antes de ligar).
  if (servicoFreteAtivo(config, "unesul") && row.un !== undefined && row.un > 0) {
    results.push({
      id: "frete_transp_un",
      id_int: idIntNum,
      transportadora: "Transportadora Unesul",
      servico: "UNESUL",
      valor: Number(row.un),
      prazo: "Sob consulta",
      observacao: "Cotação via transportadora",
      escolhido: false,
      pesoUsado: input.peso
    });
  }

  // mb = Motoboy
  if (servicoFreteAtivo(config, "motoboy") && row.mb !== undefined && row.mb > 0) {
    results.push({
      id: "frete_transp_mb",
      id_int: idIntNum,
      transportadora: "Motoboy",
      servico: "MOTOBOY",
      valor: Number(row.mb),
      prazo: "Sob consulta",
      observacao: "Entrega expressa local",
      escolhido: false,
      pesoUsado: input.peso
    });
  }

  return results;
}

/**
 * Cotação VEPPO da tela do orçamento.
 *
 * Desde 21/10/2026 o navegador NÃO chama mais o webhook `coordenadas` do n8n:
 * chama a rota `/api/frete/veppo`, que aplica no servidor a regra de sempre
 * (RS e fora de Porto Alegre), confere a cidade em `cidades_veppo` e só então
 * chama o n8n (services/frete-veppo.server). Cidade não atendida volta sem
 * cotação — a opção VEPPO não aparece, como quando a VEPPO não responde.
 *
 * A assinatura e o retorno são os de antes; nunca lança (erro = nenhuma cotação).
 * A regra de sempre também é conferida aqui, antes da rota, para RS fora de
 * Porto Alegre e outros estados não fazerem chamada nenhuma, como hoje.
 */
export async function solicitarCotacaoVeppo(input: {
  peso: number;
  valor: number;
  cidade: string;
  uf: string;
  id_int?: number | string;
}, opcoes: { aoNaoCotar?: () => void } = {}): Promise<PropostaFrete[]> {
  if (!regraAtualPermiteVeppo(input.uf, input.cidade)) {
    return [];
  }

  // "Não cotou" (11/11/2026) = a VEPPO devia cotar e não cotou: falha da rota,
  // n8n sem valor, lista ou corte não conferidos. Cidade não atendida não avisa.
  try {
    const response = await fetchComSessao("/api/frete/veppo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input)
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data?.success || !Array.isArray(data.fretes)) {
      opcoes.aoNaoCotar?.();
      return [];
    }
    const fretes = (data.fretes as PropostaFrete[]).filter((f) => valorCotadoValido(f.valor));
    if (veppoDeviaTerCotado(data.status) && fretes.length === 0) opcoes.aoNaoCotar?.();
    return fretes;
  } catch (error) {
    console.warn(`[FreteService] Erro ao consultar VEPPO:`, error);
    opcoes.aoNaoCotar?.();
    return [];
  }
}
