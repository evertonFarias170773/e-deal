import { getSupabaseClient } from "@/lib/supabase/client";
import { fetchComSessao } from "@/lib/supabase/sessao";
import { ANEXO_CP_BUCKET, mimeDoArquivo, validarAnexo } from "../lib/anexos";
import { mensagemErroTitulo } from "../lib/titulos";

/**
 * Contas a Pagar, P4 (10/12/2026): anexos do título. Lista pela RLS (contas_pagar.view); envio em
 * três passos (rota assina o upload -> navegador sobe direto ao bucket -> RPC cp_anexo_registrar);
 * leitura pela rota, que devolve um link de 60 s; remover pela RPC cp_anexo_remover (inativa).
 */
export type Anexo = {
  id: number;
  titulo_id: number;
  tipo: string;
  nome_arquivo: string;
  tipo_mime: string | null;
  tamanho_bytes: number | null;
  descricao: string | null;
  ativo: boolean;
  enviado_em: string;
  removido_em: string | null;
  removido_motivo: string | null;
};

export type Resultado<T> = { ok: true; dado: T } | { ok: false; erro: string };

export async function listarAnexos(tituloId: number): Promise<Resultado<Anexo[]>> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, erro: "Supabase não inicializado." };
  const { data, error } = await client
    .from("cp_anexos")
    .select("id,titulo_id,tipo,nome_arquivo,tipo_mime,tamanho_bytes,descricao,ativo,enviado_em,removido_em,removido_motivo")
    .eq("titulo_id", tituloId)
    .order("enviado_em", { ascending: false });
  if (error) return { ok: false, erro: mensagemErroTitulo(error) };
  return { ok: true, dado: (data ?? []) as Anexo[] };
}

async function lerJson(r: Response): Promise<Record<string, unknown>> {
  try {
    return (await r.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export async function enviarAnexo(tituloId: number, arquivo: File, tipo: string, descricao: string): Promise<Resultado<null>> {
  const mime = mimeDoArquivo(arquivo.name, arquivo.type);
  const invalido = validarAnexo(arquivo.name, arquivo.type, arquivo.size, tipo);
  if (invalido) return { ok: false, erro: invalido };

  const prep = await fetchComSessao(`/api/contas-a-pagar/titulos/${tituloId}/anexos/preparar`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nome: arquivo.name, tipo: mime, tamanho: arquivo.size })
  });
  const corpo = await lerJson(prep);
  if (!prep.ok || corpo.success !== true) return { ok: false, erro: String(corpo.message ?? "Não foi possível preparar o envio.") };

  const client = getSupabaseClient();
  if (!client) return { ok: false, erro: "Supabase não inicializado." };
  const caminho = String(corpo.caminho);
  const { error: errUp } = await client.storage
    .from(ANEXO_CP_BUCKET)
    .uploadToSignedUrl(caminho, String(corpo.token), arquivo, { contentType: mime });
  if (errUp) return { ok: false, erro: `Falha ao enviar "${arquivo.name}": ${errUp.message}` };

  const { error } = await client.rpc("cp_anexo_registrar", {
    p_titulo_id: tituloId,
    p_tipo: tipo,
    p_caminho: caminho,
    p_nome: arquivo.name,
    p_tipo_mime: mime,
    p_tamanho: arquivo.size,
    p_descricao: descricao
  });
  if (error) return { ok: false, erro: mensagemErroTitulo(error) };
  return { ok: true, dado: null };
}

/** Link de 60 s do anexo. `baixar` = força download com o nome original. */
export async function linkDoAnexo(anexoId: number, baixar = false): Promise<Resultado<string>> {
  const r = await fetchComSessao(`/api/contas-a-pagar/anexos/${anexoId}${baixar ? "?baixar=1" : ""}`, { method: "GET" });
  const corpo = await lerJson(r);
  if (!r.ok || corpo.success !== true || typeof corpo.url !== "string") {
    return { ok: false, erro: String(corpo.message ?? "Não foi possível abrir o anexo.") };
  }
  return { ok: true, dado: corpo.url };
}

export async function removerAnexo(anexoId: number, motivo: string): Promise<Resultado<null>> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, erro: "Supabase não inicializado." };
  const { error } = await client.rpc("cp_anexo_remover", { p_id: anexoId, p_motivo: motivo });
  if (error) return { ok: false, erro: mensagemErroTitulo(error) };
  return { ok: true, dado: null };
}
