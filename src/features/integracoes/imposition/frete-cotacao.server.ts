/**
 * Cotação de frete para o IMPOSITION (portal do link do cliente), 11/12/2026,
 * pedido do Everton. Contrato: docs/api/frete-cotacao-parceiro.md.
 *
 * SÓ CALCULA. Nenhuma escrita em banco: não grava `cotacao_frete`, proposta,
 * frete escolhido, cobrança, nem o contador do limite do site
 * (`site_frete_consumir`). Aplicar o frete continua sendo do Vibe.
 *
 * O MESMO CÁLCULO DO SITE. `cotarCepSemGravar` (features/site): Azul só nos
 * serviços das unidades elegíveis, VEPPO só nas cidades em que o fluxo do n8n
 * usa a distância já gravada (nas outras ele grava `enderecos` e por isso não é
 * chamado), 12 s por fonte.
 *
 * O PEDIDO MANDA. Do corpo só vêm o número do pedido, o token do link e o CEP
 * novo. Peso e valor declarado saem do pedido no servidor, com a precedência da
 * recotação da Expedição (`resolverPesoExpedicao`: aferido > bruto da revisão >
 * cotado > teórico) e o subtotal dos itens não cancelados. A origem é a da
 * Ideal, fixa nos fluxos de cotação, como em toda cotação do Vibe.
 *
 * Roda só no servidor (chave de serviço), e só lê.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { resolverPesoExpedicao } from "@/features/expedicao/lib/peso";
import { cotarCepSemGravar, type OpcaoFreteSite } from "@/features/site/services/frete-site.server";

export type EntradaFreteParceiro = { idInt: number; token: string; cep: string };

export type ResultadoFreteParceiro =
  /** Token não confere com o pedido, link inativo ou pedido inexistente: a mesma resposta. */
  | { tipo: "negado" }
  | { tipo: "sem_peso" }
  | { tipo: "recusado"; erro: string }
  | {
      tipo: "ok";
      opcoes: OpcaoFreteSite[];
      nao_cotaram: Array<{ fonte: string; motivo: string }>;
    };

/** Lê e confere o corpo. Qualquer campo além destes três é ignorado. */
export function lerEntradaFreteParceiro(corpo: unknown): { ok: true; valor: EntradaFreteParceiro } | { ok: false; erro: string } {
  if (!corpo || typeof corpo !== "object" || Array.isArray(corpo)) return { ok: false, erro: "Corpo inválido." };
  const c = corpo as Record<string, unknown>;
  const pedido = String(c.pedido ?? "").trim();
  if (!/^\d{1,9}$/.test(pedido) || Number(pedido) <= 0) return { ok: false, erro: "pedido inválido." };
  const token = typeof c.token === "string" ? c.token.trim() : "";
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(token)) return { ok: false, erro: "token inválido." };
  const cep = String(c.cep ?? "").replace(/\D/g, "");
  if (cep.length !== 8) return { ok: false, erro: "cep inválido: são 8 dígitos." };
  return { ok: true, valor: { idInt: Number(pedido), token, cep } };
}

/** O par pedido + token do link do cliente, ativo — a mesma conferência de `link_cliente_pedido`. */
async function linkConfere(service: SupabaseClient, idInt: number, token: string): Promise<boolean> {
  const { data, error } = await service
    .from("pedidos_links_cliente")
    .select("id")
    .eq("numero_pedido", String(idInt))
    .eq("token", token)
    .eq("ativo", true)
    .limit(1);
  if (error) throw new Error(`link do cliente: ${error.message}`);
  return (data ?? []).length > 0;
}

/** Peso (gramas) e subtotal dos itens do pedido, como a recotação da Expedição. */
export async function pesoEValorDoPedido(
  service: SupabaseClient,
  idInt: number
): Promise<{ pesoGramas: number; valor: number }> {
  const [exp, frete, itens] = await Promise.all([
    service.from("expedicoes").select("peso_kg, peso_bruto_kg").eq("id_int", idInt).maybeSingle(),
    service.from("cotacao_frete").select("peso").eq("id_int", idInt).eq("escolhido", true).limit(1).maybeSingle(),
    service.from("produtos_proposta").select("valor_sub_total, peso_total, status_item").eq("id_int", idInt)
  ]);
  for (const r of [exp, frete, itens]) if (r.error) throw new Error(`pedido ${idInt}: ${r.error.message}`);

  const ativos = ((itens.data ?? []) as Array<{ valor_sub_total: unknown; peso_total: unknown; status_item: unknown }>).filter(
    (i) => String(i.status_item ?? "PENDENTE") !== "CANCELADO"
  );
  const { pesoKg } = resolverPesoExpedicao({
    pesoAferidoKg: (exp.data as { peso_kg?: number | null } | null)?.peso_kg,
    pesoBrutoKg: (exp.data as { peso_bruto_kg?: number | null } | null)?.peso_bruto_kg,
    pesoCotadoGramas: (frete.data as { peso?: number | null } | null)?.peso,
    pesoTeoricoGramas: ativos.reduce((soma, i) => soma + (Number(i.peso_total) || 0), 0)
  });
  return {
    pesoGramas: pesoKg !== null ? Math.round(pesoKg * 1000) : 0,
    // Subtotal dos itens, nunca `propostas.valor_total` (que já embute o frete antigo).
    valor: Number(ativos.reduce((soma, i) => soma + (Number(i.valor_sub_total) || 0), 0).toFixed(2))
  };
}

export async function cotarFreteParaParceiro(
  service: SupabaseClient,
  entrada: EntradaFreteParceiro
): Promise<ResultadoFreteParceiro> {
  if (!(await linkConfere(service, entrada.idInt, entrada.token))) return { tipo: "negado" };

  const { pesoGramas, valor } = await pesoEValorDoPedido(service, entrada.idInt);
  if (pesoGramas <= 0) return { tipo: "sem_peso" };

  const r = await cotarCepSemGravar(service, { cep: entrada.cep, pesoGramas, valor, idIntPedido: entrada.idInt });
  if (r.tipo === "recusado") return r;
  return { tipo: "ok", opcoes: r.resposta.opcoes, nao_cotaram: r.resposta.nao_cotaram };
}
