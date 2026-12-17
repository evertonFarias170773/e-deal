/**
 * infra-saude.server.ts
 *
 * A leitura da "Saúde da infraestrutura": métricas da Supabase (memória, swap,
 * disco, processador, conexões, Realtime) mais `infra_saude_resumo()` (banco,
 * histórico e arquivos), transformadas nos cartões do painel.
 *
 * Este é o ÚNICO lugar que monta a leitura. Quem a consome:
 *   - a rota /api/admin/infra-saude (o painel do Dashboard), que confere o
 *     administrador antes;
 *   - a ferramenta consultar_saude_infra do Maestro
 *     (maestro-agent-infra.server.ts), que confere o administrador na execução.
 * Os dois recebem o MESMO objeto, com o mesmo cache de 10 minutos por instância
 * do servidor, e por isso o Maestro e o painel mostram os mesmos números no
 * mesmo horário.
 *
 * O corpo abaixo foi movido da rota sem alteração de lógica.
 *
 * ⚠️ Roda apenas no servidor (usa a service role). Quem chama é responsável por
 * conferir que o usuário é administrador.
 */

import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  LIMITES_SAUDE,
  avaliarNivel,
  taxaSwapBytesPorSegundo,
  type AmostraSwap,
  type BucketSaude,
  type InfraSaude,
  type LimpezaRegra,
  type MetricaSaude,
  type UltimaLimpeza
} from "./infra-saude";

const VALIDADE_MS = 10 * 60 * 1000;

/**
 * Última execução da limpeza semanal de arquivos (Edge Function limpeza-arquivos,
 * 17/12/2026): as linhas do lote mais recente. Sem tabela ou sem execução: null,
 * sem aviso — o resto do painel não depende disto.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- cliente sem tipos gerados, como o resto deste arquivo
async function lerUltimaLimpeza(admin: SupabaseClient<any>): Promise<UltimaLimpeza | null> {
  const { data: ultima, error } = await admin
    .from("limpeza_arquivos_execucoes")
    .select("lote, origem, iniciada_em")
    .order("iniciada_em", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error || !ultima) return null;
  const linha = ultima as { lote: string; origem: UltimaLimpeza["origem"]; iniciada_em: string };
  const { data: regras, error: erroRegras } = await admin
    .from("limpeza_arquivos_execucoes")
    .select("regra, modo, situacao, arquivos, bytes, erro")
    .eq("lote", linha.lote)
    .order("regra");
  if (erroRegras) return null;
  return {
    iniciadaEm: linha.iniciada_em,
    origem: linha.origem,
    regras: ((regras ?? []) as LimpezaRegra[]).map((r) => ({
      ...r,
      arquivos: Number(r.arquivos) || 0,
      bytes: Number(r.bytes) || 0
    }))
  };
}
let cache: { expiraEm: number; dados: InfraSaude } | null = null;

/**
 * Atividade do swap: o servidor só expõe contadores acumulados, então a taxa
 * sai de duas leituras. Uma curta, feita aqui mesmo (ESPERA_SWAP_MS entre as
 * duas, é o "agora"), e uma longa, contra a última leitura que ESTE servidor
 * guardou (pega rajadas que a curta perde). Vale a pior das duas. O servidor da
 * Vercel pode ser reciclado, então a longa é só um bônus: sem ela, vale a curta.
 */
const ESPERA_SWAP_MS = 4000;
const JANELA_LONGA_MAX_MS = 30 * 60 * 1000;
let ultimaAmostraSwap: AmostraSwap | null = null;

type Amostra = { nome: string; rotulos: Record<string, string>; valor: number };

/** Formato texto do Prometheus: `nome{rotulo="x",...} valor`. */
function lerMetricas(texto: string): Amostra[] {
  const amostras: Amostra[] = [];
  for (const linha of texto.split("\n")) {
    if (!linha || linha.startsWith("#")) continue;
    const m = /^([a-zA-Z_:][a-zA-Z0-9_:]*)(?:\{([^}]*)\})?\s+(\S+)/.exec(linha);
    if (!m) continue;
    const rotulos: Record<string, string> = {};
    for (const r of (m[2] ?? "").matchAll(/(\w+)="([^"]*)"/g)) rotulos[r[1]] = r[2];
    const valor = Number(m[3]);
    if (Number.isFinite(valor)) amostras.push({ nome: m[1], rotulos, valor });
  }
  return amostras;
}

function primeira(amostras: Amostra[], nome: string, filtro: (r: Record<string, string>) => boolean = () => true) {
  return amostras.find((a) => a.nome === nome && filtro(a.rotulos))?.valor ?? null;
}

function soma(amostras: Amostra[], nome: string) {
  const achadas = amostras.filter((a) => a.nome === nome);
  return achadas.length ? achadas.reduce((t, a) => t + a.valor, 0) : null;
}

function pct(parte: number | null, todo: number | null) {
  return parte === null || !todo ? null : (parte / todo) * 100;
}

function metrica(m: Omit<MetricaSaude, "nivel">): MetricaSaude {
  return { ...m, nivel: avaliarNivel(m.valor, m.sentido, m.amarelo, m.vermelho) };
}

async function buscarMetricas(url: string, serviceKey: string): Promise<Amostra[]> {
  const resposta = await fetch(`${url}/customer/v1/privileged/metrics`, {
    headers: { Authorization: `Basic ${Buffer.from(`service_role:${serviceKey}`).toString("base64")}` },
    cache: "no-store"
  });
  if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
  return lerMetricas(await resposta.text());
}

function amostraSwap(amostras: Amostra[]): AmostraSwap | null {
  const entrou = primeira(amostras, "node_vmstat_pswpin");
  const saiu = primeira(amostras, "node_vmstat_pswpout");
  return entrou === null || saiu === null ? null : { em: Date.now(), entrou, saiu };
}

type Resumo = {
  banco?: { bytes?: number; cache_hit_pct?: number | null };
  historico?: { total_bytes?: number; meses?: { mes: string; bytes: number }[] };
  storage?: {
    total_bytes?: number;
    bytes_30d?: number;
    buckets?: { bucket: string; publico: boolean; arquivos: number; bytes: number; bytes_30d: number }[];
  };
};

async function montar(url: string, serviceKey: string): Promise<InfraSaude> {
  const avisos: string[] = [];

  // A consulta ao banco corre durante a espera entre as duas leituras do swap.
  const admin = createSupabaseClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const resumoPromise = admin.rpc("infra_saude_resumo");
  const limpezaPromise = lerUltimaLimpeza(admin).catch(() => null);

  let amostras: Amostra[] = [];
  let swapAntes: AmostraSwap | null = null;
  let swapDepois: AmostraSwap | null = null;
  try {
    amostras = await buscarMetricas(url, serviceKey);
    swapAntes = amostraSwap(amostras);
    if (swapAntes) {
      await new Promise((r) => setTimeout(r, ESPERA_SWAP_MS));
      try {
        swapDepois = amostraSwap(await buscarMetricas(url, serviceKey));
      } catch (err) {
        console.error("[infra-saude] segunda leitura do swap falhou:", err);
      }
    }
  } catch (err) {
    console.error("[infra-saude] métricas da Supabase indisponíveis:", err);
    avisos.push("Não foi possível ler memória, disco, processador, conexões e Realtime agora.");
  }

  const swapAgora = swapDepois ?? swapAntes;
  const taxas: number[] = [];
  if (swapAntes && swapDepois) {
    const curta = taxaSwapBytesPorSegundo(swapAntes, swapDepois);
    if (curta !== null) taxas.push(curta);
  }
  if (swapAgora && ultimaAmostraSwap && swapAgora.em - ultimaAmostraSwap.em <= JANELA_LONGA_MAX_MS) {
    const longa = taxaSwapBytesPorSegundo(ultimaAmostraSwap, swapAgora);
    if (longa !== null) taxas.push(longa);
  }
  if (swapAgora) ultimaAmostraSwap = swapAgora;
  const atividadeSwap = taxas.length ? Math.max(...taxas) : null;

  let resumo: Resumo = {};
  const { data, error } = await resumoPromise;
  if (error) {
    console.error("[infra-saude] infra_saude_resumo falhou:", error.message);
    avisos.push("Não foi possível ler o tamanho do banco, o histórico e os arquivos agora.");
  } else {
    resumo = (data ?? {}) as Resumo;
  }

  const doBanco = (r: Record<string, string>) => r.service_type === "db";
  const memTotal = primeira(amostras, "node_memory_MemTotal_bytes", doBanco);
  const memLivre = primeira(amostras, "node_memory_MemAvailable_bytes", doBanco);
  const swapTotal = primeira(amostras, "node_memory_SwapTotal_bytes", doBanco);
  const swapLivre = primeira(amostras, "node_memory_SwapFree_bytes", doBanco);
  const discoDados = (r: Record<string, string>) => r.mountpoint === "/data";
  const discoTotal = primeira(amostras, "node_filesystem_size_bytes", discoDados);
  const discoLivre = primeira(amostras, "node_filesystem_avail_bytes", discoDados);
  const carga5 = primeira(amostras, "node_load5");
  const nucleos = new Set(amostras.filter((a) => a.nome === "node_cpu_seconds_total").map((a) => a.rotulos.cpu)).size || null;
  const conexoes = soma(amostras, "connection_stats_connection_count");
  const conexoesMax = primeira(amostras, "max_connections_connection_count");
  const realtime = primeira(amostras, "realtime_postgres_changes_total_subscriptions");

  const L = LIMITES_SAUDE;
  const meses = resumo.historico?.meses ?? [];
  const mesAtual = meses.length ? meses[meses.length - 1].bytes : null;

  const metricas: MetricaSaude[] = [
    metrica({
      chave: "memoria",
      titulo: "Memória livre",
      explicacao: "Quanto da memória do servidor do banco ainda está sobrando. Com pouca memória, as telas ficam lentas.",
      unidade: "pct",
      valor: pct(memLivre, memTotal),
      limite: 100,
      sentido: "abaixo",
      amarelo: L.memoriaLivrePct.amarelo,
      vermelho: L.memoriaLivrePct.vermelho
    }),
    metrica({
      chave: "swap",
      titulo: "Memória de emergência em atividade",
      explicacao:
        "Mostra se o servidor está, agora, passando dados da memória para o disco e de volta, o que deixa as telas lentas. Ocupação alta sozinha não é problema: o servidor guarda ali coisas paradas.",
      unidade: "taxa",
      valor: atividadeSwap,
      limite: null,
      sentido: "acima",
      amarelo: L.swapAtividadeBytesPorSegundo.amarelo,
      vermelho: L.swapAtividadeBytesPorSegundo.vermelho,
      detalhe:
        swapTotal !== null && swapLivre !== null
          ? `Ocupação: ${(pct(swapTotal - swapLivre, swapTotal) ?? 0).toFixed(0)}% de ${(swapTotal / 1024 ** 3).toFixed(1).replace(".", ",")} GB. Informação de apoio, não define a cor.`
          : null
    }),
    metrica({
      chave: "processador",
      titulo: "Carga do processador",
      explicacao: `Quanto trabalho o processador está fazendo na média dos últimos 5 minutos. ${nucleos ?? 2} é o máximo que ele aguenta sem fila.`,
      unidade: "carga",
      valor: carga5,
      limite: nucleos,
      sentido: "acima",
      amarelo: (nucleos ?? 2) * L.cargaFracao.amarelo,
      vermelho: (nucleos ?? 2) * L.cargaFracao.vermelho
    }),
    metrica({
      chave: "disco",
      titulo: "Disco do banco ocupado",
      explicacao: "Espaço usado no disco onde ficam os dados. A Supabase aumenta o disco sozinha, mas cobra a mais.",
      unidade: "pct",
      valor: discoTotal && discoLivre !== null ? pct(discoTotal - discoLivre, discoTotal) : null,
      limite: 100,
      sentido: "acima",
      amarelo: L.discoPct.amarelo,
      vermelho: L.discoPct.vermelho
    }),
    metrica({
      chave: "conexoes",
      titulo: "Conexões abertas no banco",
      explicacao: "Quantos programas estão conectados ao banco agora. Se chegar ao máximo, novos acessos são recusados.",
      unidade: "contagem",
      valor: conexoes,
      limite: conexoesMax,
      sentido: "acima",
      amarelo: (conexoesMax ?? 60) * L.conexoesFracao.amarelo,
      vermelho: (conexoesMax ?? 60) * L.conexoesFracao.vermelho
    }),
    metrica({
      chave: "realtime",
      titulo: "Telas atualizando ao vivo",
      explicacao: "Assinaturas de atualização automática (chat e pendências). O plano aguenta 500 ao mesmo tempo.",
      unidade: "contagem",
      valor: realtime,
      limite: L.realtime.limite,
      sentido: "acima",
      amarelo: L.realtime.amarelo,
      vermelho: L.realtime.vermelho
    }),
    metrica({
      chave: "storage",
      titulo: "Arquivos guardados",
      explicacao: "Soma de artes, PDFs, instaladores e anexos deste sistema. Os 100 GB do plano valem para a conta toda.",
      unidade: "bytes",
      valor: resumo.storage?.total_bytes ?? null,
      limite: L.storage.limite,
      sentido: "acima",
      amarelo: L.storage.amarelo,
      vermelho: L.storage.vermelho
    }),
    metrica({
      chave: "storage30d",
      titulo: "Arquivos novos em 30 dias",
      explicacao: "Quanto os arquivos cresceram no último mês. É o ritmo que diz quando os 100 GB acabam.",
      unidade: "bytes",
      valor: resumo.storage?.bytes_30d ?? null,
      limite: null,
      sentido: "acima",
      amarelo: L.storage30d.amarelo,
      vermelho: L.storage30d.vermelho
    }),
    metrica({
      chave: "historico",
      titulo: "Histórico de alterações do mês",
      explicacao: "Registro de quem mudou o quê. Correções em massa fazem este número saltar de uma vez.",
      unidade: "bytes",
      valor: mesAtual,
      limite: null,
      sentido: "acima",
      amarelo: L.historicoMes.amarelo,
      vermelho: L.historicoMes.vermelho
    }),
    metrica({
      chave: "cache",
      titulo: "Leituras atendidas pela memória",
      explicacao: "Quanto das consultas o banco responde sem ir ao disco. Abaixo de 99% as telas começam a pesar.",
      unidade: "pct",
      valor: resumo.banco?.cache_hit_pct ?? null,
      limite: 100,
      sentido: "abaixo",
      amarelo: L.cacheHitPct.amarelo,
      vermelho: L.cacheHitPct.vermelho
    })
  ];

  const buckets: BucketSaude[] = (resumo.storage?.buckets ?? []).map((b) => ({
    bucket: b.bucket,
    publico: Boolean(b.publico),
    arquivos: Number(b.arquivos) || 0,
    bytes: Number(b.bytes) || 0,
    bytes30d: Number(b.bytes_30d) || 0
  }));

  const agora = Date.now();
  return {
    limpeza: await limpezaPromise,
    geradoEm: new Date(agora).toISOString(),
    validoAte: new Date(agora + VALIDADE_MS).toISOString(),
    metricas,
    buckets,
    historicoMeses: meses.map((m) => ({ mes: m.mes, bytes: Number(m.bytes) || 0 })),
    avisos
  };
}

/**
 * A leitura do painel, com o cache de 10 minutos por instância do servidor.
 * Leitura com falha não fica presa: vale 1 minuto.
 */
export async function lerSaudeDaInfra(url: string, serviceKey: string): Promise<InfraSaude> {
  if (!cache || cache.expiraEm <= Date.now()) {
    const dados = await montar(url, serviceKey);
    // Leitura com falha não fica 10 minutos presa: tenta de novo em 1 minuto.
    const validade = dados.avisos.length ? 60 * 1000 : VALIDADE_MS;
    cache = { expiraEm: Date.now() + validade, dados: { ...dados, validoAte: new Date(Date.now() + validade).toISOString() } };
  }
  return cache.dados;
}

/** Igual a `lerSaudeDaInfra`, com a URL e a chave tiradas do ambiente do servidor. */
export async function lerSaudeDaInfraDoAmbiente(): Promise<InfraSaude> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) throw new Error("ENV AUSENTE: NEXT_PUBLIC_SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY");
  return lerSaudeDaInfra(url, serviceKey);
}
