/**
 * Gravação do frete escolhido no portal do Imposition (rota
 * /api/v1/parceiros/frete/aplicar), 11/12/2026, pedido do Everton.
 * Contrato: docs/api/frete-cotacao-parceiro.md.
 *
 * ORDEM. O portal salva o endereço (`link_cliente_definir_endereco_entrega`) e
 * depois aplica o frete. Aqui o CEP é o do endereço de entrega ATUAL do pedido
 * (`propostas.id_endereco_ent`), nunca o do corpo. Peso e valor declarado saem
 * do pedido, como na cotação (`pesoEValorDoPedido`); o valor gravado é o da
 * cotação feita agora, no servidor.
 *
 * TRAVA DENTRO DA GRAVAÇÃO (a mesma da função do endereço): status NOVO e
 * nenhuma cobrança ativa em `pagamentos_v2` (cancelada não conta). Conferida antes de cotar, de novo no UPDATE
 * da proposta (`status_interno = NOVO` e `valor_frete` igual ao lido) e mais uma
 * vez antes de tocar `cotacao_frete`; se uma cobrança aparecer entre a proposta e
 * a cotação, a proposta volta ao que era.
 *
 * GRAVA COMO A ABA FRETES (`saveProposta`, card CIF na fase de orçamento):
 * colunas de frete da proposta e DELETE + INSERT em `cotacao_frete`. Os três
 * triggers de `cotacao_frete` rodam como no Salvar: `recalcular_proposta_v3`
 * refaz `valor` e `valor_total`; `atualizar_status_financeiro_proposta`, com o
 * pedido NOVO sem cobrança ou só com canceladas, regrava NOVO. Nenhuma cobrança é criada ou mexida.
 *
 * Duas partes: `planejarAplicacaoFrete` (lê, cota e decide, sem escrever) e
 * `gravarPlanoFrete` (escreve). A prova roda o plano dentro de uma transação
 * com ROLLBACK.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { transportadoraDoUltimoAbono } from "@/features/expedicao/lib/abono-frete";
import { cotarCepSemGravar } from "@/features/site/services/frete-site.server";
import { pesoEValorDoPedido } from "@/features/integracoes/imposition/frete-cotacao.server";
import { OPCAO_RETIRA_BALCAO } from "@/features/maestro/core/agent/maestro-agent-frete.server";
import {
  acharCartao,
  freteNomeDoCartao,
  planoDaGravacao,
  trocaDeEntregaPermitida,
  type EntradaAplicarFrete,
  type PlanoGravacaoFrete
} from "@/features/integracoes/imposition/frete-aplicar";

export type ResultadoPlanoFrete =
  | { tipo: "negado" }
  | { tipo: "bloqueado" }
  | { tipo: "sem_entrega"; erro: string }
  | { tipo: "sem_peso" }
  | { tipo: "recusado"; erro: string }
  | { tipo: "opcao_indisponivel"; opcoes: Array<{ transportadora: string; servico: string; valor: number; prazo: string }> }
  | { tipo: "valor_mudou"; valor: number }
  | {
      tipo: "ok";
      idInt: number;
      plano: PlanoGravacaoFrete;
      /** `valor_frete` lido: a gravação só vale com ele ainda igual. */
      valorFreteLido: number | string | null;
      frete: { transportadora: string; servico: string; valor: number; prazo: string };
    };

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

/** Cobranças ATIVAS do pedido: cancelada não conta (decisão do Everton, 11/12/2026). */
async function contarCobrancas(service: SupabaseClient, idInt: number): Promise<number> {
  const { count, error } = await service
    .from("pagamentos_v2")
    .select("id", { count: "exact", head: true })
    .eq("id_int", idInt)
    .or("status.is.null,status.not.ilike.CANCELADO");
  if (error) throw new Error(`cobrancas do pedido ${idInt}: ${error.message}`);
  return count ?? 0;
}

type LinhaProposta = {
  status_interno: string | null;
  modalidade_frete: string | null;
  frete_escolhido: string | null;
  valor_frete: number | string | null;
  id_endereco_ent: string | null;
  id_transportadora_cliente: number | null;
  id_cliente: number | null;
  is_avulso: boolean | null;
  id_int_pedido_principal: number | null;
};

export async function planejarAplicacaoFrete(service: SupabaseClient, entrada: EntradaAplicarFrete): Promise<ResultadoPlanoFrete> {
  const { idInt } = entrada;
  if (!(await linkConfere(service, idInt, entrada.token))) return { tipo: "negado" };

  const { data: prop, error } = await service
    .from("propostas")
    .select(
      "status_interno, modalidade_frete, frete_escolhido, valor_frete, id_endereco_ent, id_transportadora_cliente, id_cliente, is_avulso, id_int_pedido_principal"
    )
    .eq("id_int", idInt)
    .maybeSingle();
  if (error) throw new Error(`pedido ${idInt}: ${error.message}`);
  if (!prop) return { tipo: "negado" };
  const p = prop as LinhaProposta;

  if (!trocaDeEntregaPermitida(p.status_interno, await contarCobrancas(service, idInt))) return { tipo: "bloqueado" };
  if (p.is_avulso || p.id_int_pedido_principal != null) return { tipo: "recusado", erro: "Este pedido não usa frete cotado pelo link." };
  const modalidade = String(p.modalidade_frete ?? "").trim().toUpperCase();
  if (modalidade === "RETIRA" || modalidade === "FOB" || String(p.frete_escolhido ?? "").trim().toUpperCase().startsWith("RETIR")) {
    return { tipo: "recusado", erro: "Este pedido não tem frete por entrega (retirada ou frete por conta do cliente)." };
  }

  if (!p.id_endereco_ent) return { tipo: "sem_entrega", erro: "O pedido ainda não tem endereço de entrega. Salve o endereço antes de aplicar o frete." };
  const { data: end, error: erroEnd } = await service.from("enderecos").select("cep").eq("id", p.id_endereco_ent).maybeSingle();
  if (erroEnd) throw new Error(`endereco do pedido ${idInt}: ${erroEnd.message}`);
  const cep = String((end as { cep?: string | null } | null)?.cep ?? "").replace(/\D/g, "");
  if (cep.length !== 8) return { tipo: "sem_entrega", erro: "O endereço de entrega do pedido não tem CEP válido." };

  const { pesoGramas, valor } = await pesoEValorDoPedido(service, idInt);
  if (pesoGramas <= 0) return { tipo: "sem_peso" };

  const cotacao = await cotarCepSemGravar(service, { cep, pesoGramas, valor, idIntPedido: idInt });
  if (cotacao.tipo === "recusado") return cotacao;

  const cartao = acharCartao(cotacao.cartoes, entrada.opcao);
  if (!cartao) {
    return {
      tipo: "opcao_indisponivel",
      opcoes: cotacao.resposta.opcoes.map((o) => ({ transportadora: o.transportadora, servico: o.servico, valor: o.valor, prazo: o.prazo }))
    };
  }
  // A cotação do site traz "Retira no Balcão"; retirada não é frete de entrega e não se aplica pelo link.
  if (cartao.id === OPCAO_RETIRA_BALCAO.id || freteNomeDoCartao(cartao) === "RETIRADA") {
    return { tipo: "recusado", erro: "Retirada no balcão não é aplicada pelo link. Fale com o seu vendedor." };
  }
  if (entrada.valorExibido !== null &&Math.round(entrada.valorExibido * 100) !== Math.round(Number(cartao.valor) * 100)) {
    return { tipo: "valor_mudou", valor: Number(Number(cartao.valor).toFixed(2)) };
  }

  const [vinculoAbonado, cadastro] = await Promise.all([
    transportadoraDoUltimoAbono(service, idInt),
    p.id_cliente != null
      ? service.from("clientes").select("pode_editar_frete").eq("id_cliente", p.id_cliente).maybeSingle()
      : Promise.resolve({ data: null, error: null })
  ]);
  if (cadastro.error) throw new Error(`cadastro do pedido ${idInt}: ${cadastro.error.message}`);

  const plano = planoDaGravacao({
    cartao,
    pesoGramas,
    cep,
    idTransportadoraAtual: p.id_transportadora_cliente != null ? Number(p.id_transportadora_cliente) : null,
    vinculoAbonado,
    clientePodeEditarFrete: (cadastro.data as { pode_editar_frete?: boolean | null } | null)?.pode_editar_frete === true
  });
  if (!plano) return { tipo: "recusado", erro: "Essa opção veio sem valor de frete. Escolha outra." };

  return {
    tipo: "ok",
    idInt,
    plano,
    valorFreteLido: p.valor_frete,
    frete: { transportadora: cartao.transportadora, servico: cartao.servico, valor: plano.cotacao.valor, prazo: plano.cotacao.prazo }
  };
}

const COLUNAS_FRETE_DA_PROPOSTA =
  "frete_escolhido, valor_frete, modalidade_frete, transporte_categoria, id_transportadora_cliente, frete_valor_digitado, categoria_frete, cep";

/** `bloqueado` = a trava valeu no meio da gravação; `mudou` = outra operação mexeu no frete. */
export async function gravarPlanoFrete(
  service: SupabaseClient,
  r: Extract<ResultadoPlanoFrete, { tipo: "ok" }>
): Promise<{ tipo: "ok" } | { tipo: "bloqueado" } | { tipo: "mudou" }> {
  const { idInt, plano } = r;

  // Antes: as colunas que vão mudar e as linhas de cotacao_frete (para voltar se precisar).
  const [antes, linhasAntes] = await Promise.all([
    service.from("propostas").select(COLUNAS_FRETE_DA_PROPOSTA).eq("id_int", idInt).single(),
    service.from("cotacao_frete").select("*").eq("id_int", idInt)
  ]);
  if (antes.error) throw new Error(`pedido ${idInt}: ${antes.error.message}`);
  if (linhasAntes.error) throw new Error(`cotacao_frete ${idInt}: ${linhasAntes.error.message}`);

  // 1. Proposta, com a trava no próprio UPDATE: NOVO e o frete ainda o lido.
  let update = service.from("propostas").update(plano.proposta).eq("id_int", idInt).eq("status_interno", "NOVO");
  update = r.valorFreteLido === null ? update.is("valor_frete", null) : update.eq("valor_frete", r.valorFreteLido);
  const { data: atualizadas, error: erroUpdate } = await update.select("id_int");
  if (erroUpdate) throw new Error(`gravar frete no pedido ${idInt}: ${erroUpdate.message}`);
  if ((atualizadas ?? []).length !== 1) {
    const { data: agora } = await service.from("propostas").select("status_interno").eq("id_int", idInt).maybeSingle();
    return String((agora as { status_interno?: string } | null)?.status_interno ?? "").toUpperCase() === "NOVO" ? { tipo: "mudou" } : { tipo: "bloqueado" };
  }

  const voltarProposta = async () => {
    const { error } = await service.from("propostas").update(antes.data as Record<string, unknown>).eq("id_int", idInt);
    if (error) console.error(`[parceiro-frete] pedido ${idInt}: nao voltou a proposta: ${error.message}`);
  };

  // 2. Cobrança criada no meio? A proposta volta e cotacao_frete nem é tocada.
  if ((await contarCobrancas(service, idInt)) > 0) {
    await voltarProposta();
    return { tipo: "bloqueado" };
  }

  // 3. cotacao_frete como o Salvar: DELETE das linhas do pedido + INSERT da escolhida.
  const { error: erroDelete } = await service.from("cotacao_frete").delete().eq("id_int", idInt);
  if (erroDelete) {
    await voltarProposta();
    throw new Error(`limpar cotacao_frete ${idInt}: ${erroDelete.message}`);
  }
  const { error: erroInsert } = await service.from("cotacao_frete").insert({ id_int: idInt, ...plano.cotacao });
  if (erroInsert) {
    // Devolve as linhas de antes e a proposta: o pedido fica como estava.
    const linhas = (linhasAntes.data ?? []) as Array<Record<string, unknown>>;
    if (linhas.length) {
      const { error } = await service.from("cotacao_frete").insert(linhas);
      if (error) console.error(`[parceiro-frete] pedido ${idInt}: cotacao_frete nao voltou: ${error.message}`);
    }
    await voltarProposta();
    throw new Error(`inserir cotacao_frete ${idInt}: ${erroInsert.message}`);
  }
  return { tipo: "ok" };
}
