/**
 * O orçamento do site visto de DENTRO do Vibe (02/12/2026): quadro "Pedido do
 * site" na aba Geral da proposta. As tabelas site_cliente_* e o bucket
 * site-anexos são fechados (só service_role); quem abre é a pessoa logada no
 * Vibe que já consegue ler a proposta pela própria sessão — a mesma regra da
 * página da proposta.
 */
import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { ANEXOS_BUCKET } from "@/features/site/lib/orcamento-site";

export type AnexoDoSite = { id: number; nome: string; tamanho: number; enviado: boolean };
export type PedidoDoSite = {
  origem: "site";
  email_conta: string | null;
  email_nao_confirmado: boolean;
  vendedor_do_rodizio: boolean;
  orientacoes_arte: string | null;
  entrega_informada: Record<string, unknown> | null;
  criado_em: string;
  anexos: AnexoDoSite[];
};

const erro = (status: number, message: string) => NextResponse.json({ success: false, message }, { status });

/** Sessão do Vibe pelo Bearer, como as outras rotas de /api/orcamentos. */
export async function usuarioDoVibe(request: Request): Promise<{ ok: true; supabase: SupabaseClient } | { ok: false; resposta: NextResponse }> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return { ok: false, resposta: erro(500, "Erro interno no servidor.") };
  const authHeader = request.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) return { ok: false, resposta: erro(401, "Sessão não encontrada.") };
  const supabase = createSupabaseClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return { ok: false, resposta: erro(401, "Sessão inválida.") };
  return { ok: true, supabase };
}

/** A pessoa enxerga a proposta pela própria sessão? */
export async function propostaVisivel(supabase: SupabaseClient, idInt: number): Promise<boolean> {
  const { data } = await supabase.from("propostas").select("id_int").eq("id_int", idInt).maybeSingle();
  return Boolean(data);
}

/** Dados do site da proposta, ou null quando ela não veio do site. */
export async function pedidoDoSite(service: SupabaseClient, idInt: number): Promise<PedidoDoSite | null> {
  const { data: linha, error } = await service
    .from("site_cliente_propostas")
    .select("id_int, id_conta, email_nao_confirmado, vendedor_do_rodizio, orientacoes_arte, entrega_informada, criado_em")
    .eq("id_int", idInt)
    .maybeSingle();
  if (error) throw new Error(`falha ao ler o pedido do site: ${error.message}`);
  if (!linha) return null;

  const [{ data: conta }, { data: anexos, error: erroAnexos }, { data: arquivos }] = await Promise.all([
    service.from("site_cliente_contas").select("email").eq("id", linha.id_conta).maybeSingle(),
    service.from("site_cliente_anexos").select("id, caminho, nome_arquivo, tamanho").eq("id_int", idInt).order("id"),
    service.storage.from(ANEXOS_BUCKET).list(`proposta/${idInt}`, { limit: 100 })
  ]);
  if (erroAnexos) throw new Error(`falha ao ler os anexos: ${erroAnexos.message}`);
  const enviados = new Set((arquivos ?? []).map((a) => `proposta/${idInt}/${a.name}`));

  return {
    origem: "site",
    email_conta: conta?.email ? String(conta.email) : null,
    email_nao_confirmado: linha.email_nao_confirmado === true,
    vendedor_do_rodizio: linha.vendedor_do_rodizio === true,
    orientacoes_arte: linha.orientacoes_arte ?? null,
    entrega_informada: (linha.entrega_informada as Record<string, unknown> | null) ?? null,
    criado_em: String(linha.criado_em),
    anexos: (anexos ?? []).map((a) => ({
      id: Number(a.id),
      nome: String(a.nome_arquivo),
      tamanho: Number(a.tamanho),
      enviado: enviados.has(String(a.caminho))
    }))
  };
}

/** Link assinado de 60 s para baixar um anexo, com o nome original. */
export async function linkDoAnexo(
  service: SupabaseClient,
  idAnexo: number
): Promise<{ idInt: number; url: string } | { idInt: number | null; url: null }> {
  const { data: anexo } = await service
    .from("site_cliente_anexos")
    .select("id_int, caminho, nome_arquivo")
    .eq("id", idAnexo)
    .maybeSingle();
  if (!anexo) return { idInt: null, url: null };
  const { data, error } = await service.storage
    .from(ANEXOS_BUCKET)
    .createSignedUrl(String(anexo.caminho), 60, { download: String(anexo.nome_arquivo) });
  if (error || !data) return { idInt: Number(anexo.id_int), url: null };
  return { idInt: Number(anexo.id_int), url: data.signedUrl };
}
