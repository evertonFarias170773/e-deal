import { getSupabaseClient } from "@/lib/supabase/client";
import {
  lerRespostaFornecedor,
  mensagemErroFornecedor,
  type FornecedorPagamentoEstado,
  type FornecedorPagamentoForm
} from "../lib/fornecedor-pagamento";

/**
 * Contas a Pagar, P1 (10/12/2026). Tudo passa pelas RPCs cp_fornecedor_* (SECURITY DEFINER,
 * cp__exigir_permissao). A tabela cp_fornecedores nao aceita escrita direta.
 */
export type ResultadoFornecedor =
  | { ok: true; estado: FornecedorPagamentoEstado }
  | { ok: false; erro: string };

async function chamar(funcao: string, args: Record<string, unknown>): Promise<ResultadoFornecedor> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, erro: "Supabase não inicializado." };
  const { data, error } = await client.rpc(funcao, args);
  if (error) return { ok: false, erro: mensagemErroFornecedor(error) };
  return { ok: true, estado: lerRespostaFornecedor(data) };
}

export function obterFornecedorPagamento(idCliente: number) {
  return chamar("cp_fornecedor_obter", { p_id_cliente: idCliente });
}

export function salvarFornecedorPagamento(idCliente: number, form: FornecedorPagamentoForm) {
  return chamar("cp_fornecedor_salvar", { p_id_cliente: idCliente, p_dados: form });
}

export function confirmarDadosBancariosFornecedor(idCliente: number) {
  return chamar("cp_fornecedor_confirmar_dados_bancarios", { p_id_cliente: idCliente });
}

export function recusarDadosBancariosFornecedor(idCliente: number, motivo: string) {
  return chamar("cp_fornecedor_recusar_dados_bancarios", { p_id_cliente: idCliente, p_motivo: motivo });
}

export function bloquearFornecedor(idCliente: number, bloquear: boolean, motivo: string) {
  return chamar("cp_fornecedor_bloquear", { p_id_cliente: idCliente, p_bloquear: bloquear, p_motivo: motivo });
}
