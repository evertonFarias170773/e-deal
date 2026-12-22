/**
 * Ida e volta do histórico entre o banco e a API.
 *
 * A API confere o histórico byte a byte (os blocos de raciocínio valem só para a
 * conversa que os gerou). Por isso `conteudo` é texto JSON, regravado sem mexer,
 * e o print entra como referência ao arquivo do bucket, trocada pelo mesmo
 * conteúdo a cada chamada.
 */
import type Anthropic from "@anthropic-ai/sdk";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ResultadoDaConsulta } from "@/features/chamados/lib/consultas.server";
import type { Conferidos } from "@/features/chamados/lib/texto-pronto";
import { BUCKET_CHAMADOS } from "@/features/chamados/types";

export type LinhaDeMensagem = { origem: string; papel_api: string; texto: string | null; conteudo: string };
export type Print = { caminho: string; mime: string };

const TIPO_PRINT = "print_do_vibe";

/** Conteúdo gravado da mensagem da pessoa: os prints (por referência) e o texto. */
export function conteudoDaPessoa(texto: string, prints: Print[]): string {
  return JSON.stringify([...prints.map((p) => ({ type: TIPO_PRINT, ...p })), { type: "text", text: texto }]);
}

async function baixar(prints: SupabaseClient, caminho: string): Promise<string> {
  const { data, error } = await prints.storage.from(BUCKET_CHAMADOS).download(caminho);
  if (error || !data) throw new Error("print indisponível");
  return Buffer.from(await data.arrayBuffer()).toString("base64");
}

export async function montarHistorico(
  conversaId: number,
  linhas: LinhaDeMensagem[],
  prints: SupabaseClient | null
): Promise<Anthropic.MessageParam[]> {
  return Promise.all(
    linhas.map(async (l): Promise<Anthropic.MessageParam> => {
      const blocos = JSON.parse(l.conteudo) as Record<string, unknown>[];
      const content = await Promise.all(
        blocos.map(async (b) => {
          if (b.type !== TIPO_PRINT) return b;
          const caminho = String(b.caminho);
          // O caminho sai do banco, mas a service role ignora a RLS: só vale arquivo desta conversa.
          if (!prints || !caminho.startsWith(`conversa/${conversaId}/`) || caminho.includes("..")) throw new Error("print indisponível");
          return { type: "image", source: { type: "base64", media_type: b.mime, data: await baixar(prints, caminho) } };
        })
      );
      return { role: l.papel_api as "user" | "assistant", content: content as unknown as Anthropic.ContentBlockParam[] };
    })
  );
}

/** Junta os números que as consultas da conversa acharam no banco. Os de lista de candidatos existem, mas não identificam o pedido. */
export function numerosConferidos(mensagens: Anthropic.MessageParam[]): Conferidos {
  const achados: Conferidos = { pedidos: new Set(), cobrancas: new Set(), notas: new Set(), identificados: new Set() };
  for (const m of mensagens) {
    if (typeof m.content === "string") continue;
    for (const b of m.content) {
      if (b.type !== "tool_result" || typeof b.content !== "string") continue;
      const { conferidos = {}, candidatos } = JSON.parse(b.content) as Partial<ResultadoDaConsulta>;
      for (const tipo of ["pedidos", "cobrancas", "notas"] as const) for (const n of conferidos[tipo] ?? []) achados[tipo].add(n);
      if (!candidatos) for (const n of conferidos.pedidos ?? []) achados.identificados.add(n);
    }
  }
  return achados;
}
