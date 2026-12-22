/** Leituras com a sessão do usuário (vale a RLS) e chamadas às rotas /api/chamados. */
import { getSupabaseClient } from "@/lib/supabase/client";
import { fetchComSessao } from "@/lib/supabase/sessao";
import type { ImagemDoTurno } from "@/features/maestro/core/simple/maestro-imagem";
import type { Chamado, Conversa, MensagemDaTela, PapelChamados, StatusChamado, UsoDaConversa } from "@/features/chamados/types";

const COLUNAS_USO = "tokens_entrada, tokens_saida, tokens_cache_lidos, tokens_cache_gravados, custo_usd, modelo";
const COLUNAS_CHAMADO =
  "id, conversa_id, criado_por_nome, sessao, tipo, atualizado_em, titulo, urgencia, cliente_esperando, pedidos, cobrancas, notas, nao_conferidos, " +
  "errado, esperado, dados_lidos, status, status_em, created_at";

function banco() {
  const client = getSupabaseClient();
  if (!client) throw new Error("Sem conexão com o banco.");
  return client;
}

/** Papel na aba, ou null (sem acesso, erro ou migration ainda não aplicada). */
export async function buscarMeuAcesso(): Promise<PapelChamados | null> {
  const { data, error } = await banco().rpc("chamados_meu_acesso");
  return !error && (data === "USUARIO" || data === "GESTOR") ? data : null;
}

export async function listarConversas(userId: string): Promise<Conversa[]> {
  const { data, error } = await banco()
    .from("chamados_conversas")
    .select("id, titulo, created_at, atualizado_em")
    .eq("user_id", userId)
    .order("atualizado_em", { ascending: false })
    .limit(30);
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as Conversa[];
}

/** `aguardando`: a última mensagem ficou sem resposta (falha ou resposta em andamento). */
export async function lerMensagens(conversaId: number): Promise<{ mensagens: MensagemDaTela[]; aguardando: boolean }> {
  const [m, a, ultima] = await Promise.all([
    banco()
      .from("chamados_mensagens")
      .select("id, origem, texto, created_at")
      .eq("conversa_id", conversaId)
      .in("origem", ["PESSOA", "IA"])
      .order("id")
      .limit(200),
    banco().from("chamados_anexos").select("id, mensagem_id").eq("conversa_id", conversaId).order("created_at"),
    banco().from("chamados_mensagens").select("papel_api").eq("conversa_id", conversaId).order("id", { ascending: false }).limit(1)
  ]);
  if (m.error) throw new Error(m.error.message);
  const anexos = a.data ?? [];
  return {
    mensagens: (m.data ?? []).map((l) => ({
      ...(l as Omit<MensagemDaTela, "anexos">),
      texto: (l.texto as string | null) ?? "",
      anexos: anexos.filter((x) => x.mensagem_id === l.id).map((x) => x.id as string)
    })),
    aguardando: ultima.data?.[0]?.papel_api === "user"
  };
}

export type ChamadoComUso = Chamado & { uso: UsoDaConversa | null; chamadosDaConversa: number };

/**
 * `conversaId`: só os da conversa aberta. `id`: só aquele chamado. Sem os dois: a lista do gestor.
 * O texto pronto, o custo e a tarefa são do gestor: para os outros, nem são pedidos ao banco.
 */
export async function listarChamados(filtro: { gestor: boolean; status?: StatusChamado; conversaId?: number; id?: number }): Promise<ChamadoComUso[]> {
  let consulta = banco()
    .from("chamados")
    .select(filtro.gestor ? `${COLUNAS_CHAMADO}, texto_pronto, tarefa_id, prints:relato->prints` : COLUNAS_CHAMADO)
    .order("created_at", { ascending: false })
    .limit(200);
  if (filtro.status) consulta = consulta.eq("status", filtro.status);
  if (filtro.conversaId) consulta = consulta.eq("conversa_id", filtro.conversaId);
  if (filtro.id) consulta = consulta.eq("id", filtro.id);
  const { data, error } = await consulta;
  if (error) throw new Error(error.message);
  const chamados = (data ?? []) as unknown as Chamado[];
  if (chamados.length === 0) return [];
  if (!filtro.gestor) return chamados.map((c) => ({ ...c, uso: null, chamadosDaConversa: 1 }));

  // O custo é da conversa: quando ela gera vários chamados, a tela divide.
  const ids = [...new Set(chamados.map((c) => c.conversa_id))];
  const [usos, irmaos] = await Promise.all([
    banco().from("chamados_conversas").select(`id, ${COLUNAS_USO}`).in("id", ids),
    banco().from("chamados").select("conversa_id").in("conversa_id", ids)
  ]);
  const porConversa = new Map(((usos.data ?? []) as unknown as (UsoDaConversa & { id: number })[]).map((u) => [u.id, u]));
  return chamados.map((c) => ({
    ...c,
    uso: porConversa.get(c.conversa_id) ?? null,
    chamadosDaConversa: Math.max(1, (irmaos.data ?? []).filter((i) => i.conversa_id === c.conversa_id).length)
  }));
}

export type RespostaDoEnvio =
  | { ok: true; conversaId: number; chamados: number[] }
  | { ok: false; mensagem: string; conversaId: number | null };

export async function enviarMensagem(corpo: {
  conversaId: number | null;
  texto?: string;
  imagens?: ImagemDoTurno[];
  repetir?: boolean;
}): Promise<RespostaDoEnvio> {
  try {
    const res = await fetchComSessao("/api/chamados/mensagens", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(corpo)
    });
    const d = (await res.json().catch(() => null)) as { success?: boolean; message?: string; conversaId?: number; chamados?: number[] } | null;
    if (res.ok && d?.success && d.conversaId) return { ok: true, conversaId: d.conversaId, chamados: d.chamados ?? [] };
    return { ok: false, mensagem: d?.message ?? "Não foi possível enviar. Tente de novo.", conversaId: d?.conversaId ?? corpo.conversaId };
  } catch (e) {
    return { ok: false, mensagem: e instanceof Error ? e.message : "Erro de rede.", conversaId: corpo.conversaId };
  }
}

export async function mudarStatus(id: number, status: StatusChamado): Promise<{ ok: boolean; mensagem?: string }> {
  try {
    const res = await fetchComSessao(`/api/chamados/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status })
    });
    const d = (await res.json().catch(() => null)) as { success?: boolean; message?: string } | null;
    return res.ok && d?.success ? { ok: true } : { ok: false, mensagem: d?.message ?? "Não foi possível mudar o status." };
  } catch (e) {
    return { ok: false, mensagem: e instanceof Error ? e.message : "Erro de rede." };
  }
}

/** URL local do print. Quem chama libera com URL.revokeObjectURL. */
export async function abrirPrint(id: string): Promise<string> {
  const res = await fetchComSessao(`/api/chamados/anexos/${id}`);
  if (!res.ok) throw new Error("Print indisponível.");
  return URL.createObjectURL(await res.blob());
}

/** Baixa o relato em .txt e os prints dele, com o mesmo número no nome. Devolve quantos prints falharam. */
export async function baixarRelato(id: number, texto: string, prints: { id: string }[]): Promise<number> {
  const baixar = (url: string, nome: string) => {
    const a = document.createElement("a");
    a.href = url;
    a.download = nome;
    a.click();
    // O navegador ainda está lendo o endereço logo depois do clique.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };
  baixar(URL.createObjectURL(new Blob([texto], { type: "text/plain;charset=utf-8" })), `relato-${id}.txt`);
  let falhas = 0;
  for (const [i, p] of prints.entries()) {
    try {
      const res = await fetchComSessao(`/api/chamados/anexos/${p.id}`);
      if (!res.ok) throw new Error("Print indisponível.");
      const imagem = await res.blob();
      const extensao = imagem.type.split("/")[1]?.replace("jpeg", "jpg") ?? "png";
      baixar(URL.createObjectURL(imagem), `relato-${id}-print-${i + 1}.${extensao}`);
    } catch {
      falhas += 1;
    }
  }
  return falhas;
}
