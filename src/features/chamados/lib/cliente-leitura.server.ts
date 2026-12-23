/**
 * A TRAVA DE LEITURA de "Reportar problema".
 *
 * As consultas que a IA pede usam só este cliente. Ele recusa, antes de a
 * requisição sair do servidor, tudo o que não for GET (ou HEAD) numa tabela da
 * lista abaixo: INSERT/UPDATE/DELETE (POST, PATCH, PUT, DELETE), função do banco
 * (/rpc, inclusive por GET), Storage, Auth e Edge Function.
 *
 * Segunda barreira, do próprio banco: o PostgREST executa GET em transação
 * somente leitura. E vale a RLS da sessão de quem pergunta, sem service role.
 *
 * Roda apenas no servidor.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/** Tabelas que as consultas de `consultas.server.ts` leem. Tabela nova entra aqui de propósito. */
export const TABELAS_DE_LEITURA: ReadonlySet<string> = new Set([
  "boletos",
  "chamados",
  "clientes",
  "conta_corrente_pendencias",
  "cotacao_frete",
  "cp_parcelas",
  "cp_titulos",
  "expedicoes",
  "movimento_credito",
  "notas_fiscais",
  "notas_fiscais_pagamentos",
  "notas_servico",
  "pagamentos_v2",
  "perfis",
  "produtos_proposta",
  "propostas",
  "propostas_chat",
  "propostas_os",
  "propostas_os_setores",
  "tarefas_equipe",
  "usuarios"
]);

export class LeituraBloqueadaError extends Error {
  constructor(motivo: string) {
    super(`Trava de leitura: ${motivo}`);
    this.name = "LeituraBloqueadaError";
  }
}

export function criarFetchSomenteLeitura(urlDoProjeto: string, fetchReal: typeof fetch = fetch): typeof fetch {
  const origem = new URL(urlDoProjeto).origin;
  return async (entrada, init) => {
    const pedido = entrada instanceof Request ? entrada : null;
    const metodo = (init?.method ?? pedido?.method ?? "GET").toUpperCase();
    if (metodo !== "GET" && metodo !== "HEAD") throw new LeituraBloqueadaError(`método ${metodo} recusado.`);

    const url = new URL(pedido ? pedido.url : String(entrada));
    if (url.origin !== origem) throw new LeituraBloqueadaError("endereço fora do projeto.");
    const tabela = /^\/rest\/v1\/([a-z0-9_]+)$/.exec(url.pathname)?.[1];
    if (!tabela || !TABELAS_DE_LEITURA.has(tabela)) {
      throw new LeituraBloqueadaError(`${url.pathname} não está na lista de leitura.`);
    }
    return fetchReal(entrada, { ...init, redirect: "error" });
  };
}

export function criarClienteDeLeitura(url: string, anonKey: string, token: string): SupabaseClient {
  return createClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` }, fetch: criarFetchSomenteLeitura(url) },
    auth: { persistSession: false, autoRefreshToken: false }
  });
}
