/**
 * limpeza-arquivos — limpeza semanal de arquivos (17/12/2026, aprovada pelo Everton).
 *
 * Quem chama: o pg_cron (domingo 03:30 em Brasília) pela função
 * public.limpeza_arquivos_tick(), com o token do Vault no cabeçalho
 * `x-limpeza-token`. Sem token válido: 401. verify_jwt desligado porque o
 * agendador não tem JWT; a conferência é o token (limpeza_arquivos_conferir_token).
 *
 * POST { origem?: 'agendada' | 'manual', simulacao?: boolean }
 *
 * Para cada regra ativa (public.limpeza_arquivos_regras):
 *   1. avalia em SQL (public.limpeza_arquivos_avaliar) o que sairia;
 *      a regra 'instaladores' recebe os arquivos que os manifestos .json apontam;
 *   2. trava: mais arquivos que limite_arquivos ou mais bytes que limite_bytes
 *      -> 'parada_no_limite', não apaga nada da regra;
 *   3. modo 'simulacao' (ou simulacao=true no corpo) -> só registra;
 *   4. modo 'apagar' -> apaga pela API de arquivos, em lotes de 100;
 *   5. grava uma linha em public.limpeza_arquivos_execucoes.
 * Uma regra com erro não impede as outras.
 *
 * Pastas do parceiro Imposition (artes, tracedraw-backups,
 * amostras_renderizadas): nenhuma regra toca nelas sem nova aprovação do
 * Everton (17/12/2026). conferirPastas recusa a regra sem pastas liberadas e
 * qualquer item nessas pastas, antes da trava e também na simulação.
 */

import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { arquivosDosManifestos, conferirPastas, decidir, emLotes, type Regra, type Situacao } from "./logica.ts";

type Item = { bucket: string; nome: string; bytes: number; criado_em: string; motivo: string };
type Avaliacao = { arquivos: number; bytes: number; resumo: Record<string, unknown>; itens: Item[] };

const LISTA_MAX = 1000;

function resposta(corpo: unknown, status = 200) {
  return new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } });
}

async function protegidosDosManifestos(db: SupabaseClient): Promise<string[]> {
  const { data: arquivos, error } = await db.storage.from("agent-releases").list("", { limit: 1000 });
  if (error) throw new Error(`Não foi possível listar agent-releases: ${error.message}`);
  const manifestos = (arquivos ?? []).filter((a) => a.name.toLowerCase().endsWith(".json"));
  if (!manifestos.length) throw new Error("Nenhum manifesto .json em agent-releases");
  const lidos: { nome: string; texto: string }[] = [];
  for (const m of manifestos) {
    const { data, error: erroBaixar } = await db.storage.from("agent-releases").download(m.name);
    if (erroBaixar || !data) throw new Error(`Não foi possível ler o manifesto ${m.name}`);
    lidos.push({ nome: m.name, texto: await data.text() });
  }
  return arquivosDosManifestos(lidos);
}

async function rodarRegra(
  db: SupabaseClient,
  regra: Regra,
  lote: string,
  origem: "agendada" | "manual",
  forcarSimulacao: boolean
) {
  const iniciadaEm = new Date().toISOString();
  const modo = forcarSimulacao ? "simulacao" : regra.modo;
  const linha: Record<string, unknown> = { lote, origem, regra: regra.codigo, modo, iniciada_em: iniciadaEm };

  try {
    conferirPastas(regra.codigo);
    const protegidos = regra.codigo === "instaladores" ? await protegidosDosManifestos(db) : [];
    const { data, error } = await db.rpc("limpeza_arquivos_avaliar", {
      p_regra: regra.codigo,
      p_protegidos: protegidos,
      p_max: Math.max(LISTA_MAX, regra.limite_arquivos)
    });
    if (error) throw new Error(`Avaliação falhou: ${error.message}`);
    const av = data as Avaliacao;
    conferirPastas(regra.codigo, av.itens ?? []);
    const situacao: Situacao = decidir(regra, av, forcarSimulacao);

    let itensDaLista = av.itens;
    let arquivos = Number(av.arquivos) || 0;
    let bytes = Number(av.bytes) || 0;
    let erro: string | null = null;

    if (situacao === "apagou") {
      // Dentro da trava: a lista é completa (arquivos <= limite_arquivos <= p_max).
      if (av.itens.length !== arquivos) throw new Error("Lista incompleta; nada apagado.");
      const apagados: Item[] = [];
      const porPasta = new Map<string, Item[]>();
      for (const it of av.itens) porPasta.set(it.bucket, [...(porPasta.get(it.bucket) ?? []), it]);
      for (const [pasta, itens] of porPasta) {
        for (const parte of emLotes(itens, 100)) {
          const { data: removidos, error: erroRemover } = await db.storage.from(pasta).remove(parte.map((i) => i.nome));
          if (erroRemover) {
            erro = `${pasta}: ${erroRemover.message}`;
            break;
          }
          const nomes = new Set((removidos ?? []).map((r) => r.name));
          apagados.push(...parte.filter((i) => nomes.has(i.nome)));
        }
        if (erro) break;
      }
      itensDaLista = apagados;
      arquivos = apagados.length;
      bytes = apagados.reduce((t, i) => t + (Number(i.bytes) || 0), 0);
    }

    Object.assign(linha, {
      situacao: erro ? "erro" : situacao,
      arquivos,
      bytes,
      lista: itensDaLista.slice(0, LISTA_MAX),
      lista_total: situacao === "apagou" ? itensDaLista.length : Number(av.arquivos) || 0,
      resumo: av.resumo ?? {},
      erro
    });
  } catch (e) {
    Object.assign(linha, { situacao: "erro", erro: e instanceof Error ? e.message : String(e) });
  }

  linha.terminada_em = new Date().toISOString();
  const { error: erroGravar } = await db.from("limpeza_arquivos_execucoes").insert(linha);
  if (erroGravar) console.error("[limpeza-arquivos] relatório não gravado:", erroGravar.message);
  return {
    regra: regra.codigo,
    modo,
    situacao: linha.situacao,
    arquivos: linha.arquivos ?? 0,
    bytes: linha.bytes ?? 0,
    erro: linha.erro ?? null
  };
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return resposta({ erro: "METODO" }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  const chave = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !chave) return resposta({ erro: "AMBIENTE" }, 500);
  const db = createClient(url, chave, { auth: { persistSession: false, autoRefreshToken: false } });

  const token = req.headers.get("x-limpeza-token") ?? "";
  const { data: valido, error: erroToken } = await db.rpc("limpeza_arquivos_conferir_token", { p_token: token });
  if (erroToken || valido !== true) return resposta({ erro: "NAO_AUTORIZADO" }, 401);

  const corpo = (await req.json().catch(() => ({}))) as { origem?: string; simulacao?: boolean };
  const origem = corpo.origem === "agendada" ? "agendada" : "manual";
  const forcarSimulacao = corpo.simulacao === true;

  const { data: regras, error } = await db
    .from("limpeza_arquivos_regras")
    .select("codigo, modo, limite_arquivos, limite_bytes")
    .eq("ativa", true)
    .order("codigo");
  if (error) return resposta({ erro: "REGRAS", detalhe: error.message }, 500);

  const lote = crypto.randomUUID();
  const resultados = [];
  for (const r of (regras ?? []) as Regra[]) {
    resultados.push(await rodarRegra(db, { ...r, limite_bytes: Number(r.limite_bytes) }, lote, origem, forcarSimulacao));
  }
  console.log("[limpeza-arquivos]", lote, JSON.stringify(resultados));
  return resposta({ lote, resultados });
});
