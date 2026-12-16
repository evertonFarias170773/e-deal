import { NextResponse } from "next/server";
import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js";
import { verificarPermissaoServerSide, ehAdministradorServerSide } from "@/lib/auth/verificar-permissao";
import { verificarEscopoPropostaServerSide } from "@/lib/auth/verificar-escopo-proposta";
import { avaliarCancelamentoNoServidor } from "@/features/cobrancas/services/cancelamento-elegibilidade.server";
import { lerTodas } from "@/lib/supabase/ler-todas";
import { marcadorEmAndamento } from "@/features/cobrancas/troca-forma-pagamento";
import {
  DESTINOS_DA_TROCA_DE_RECEBIMENTO,
  RECUSAS_DA_TROCA_DE_RECEBIMENTO,
  avisoDePermutaComCredito,
  creditoAvulsoDoCliente,
  destinoDaTrocaDeRecebimento,
  lancamentosQueCobrem,
  recusaDaCobrancaParaTrocaDeRecebimento,
  recusaDaFuncaoDaTroca,
  recusaPorTituloPago,
  rotuloDoTitulo,
  tituloEmAberto,
  tituloVaiAoBanco,
  titulosDaCobranca,
  type DestinoDaTrocaDeRecebimento,
  type LancamentoDeCredito,
  type MovimentoDeCredito,
  type PagamentoDaTrocaDeRecebimento,
  type TituloDaTrocaDeRecebimento
} from "@/features/cobrancas/lib/troca-recebimento-faturado";
import { isFamiliaFaturado } from "@/features/cobrancas/cobrancas-utils";

/**
 * Trocar forma de recebimento (16/12/2026, caso 26187): cobrança FATURADA em
 * aberto -> E-Crédito ou E-Permuta, mesmo valor, mesmo pagador, mantendo a
 * nota. Vale com nota autorizada, com o pedido em produção e entregue.
 *
 *   GET  ?id=<cobrança>  — pode? para quais formas? quais títulos vão ao banco?
 *        quais lançamentos de crédito cobrem o valor (e o sugerido)?
 *   POST { id, tipo, motivo, id_movimento?, id_modelo_cobranca? }
 *
 * Quem: quem confirma pagamento na Conferência (conferencia.confirm, ou
 * administrador); E-Crédito também com credito.usar (ou administrador).
 *
 * Ordem do POST:
 *   1. marca "TROCA EM ANDAMENTO" na faturada (gravação condicional);
 *   2. cada título em aberto vai ao banco pelo cancelamento de título que já
 *      existe (/api/cobrancas/cancelar-boleto-faturado, com a sessão de quem
 *      troca) e sai da Carteira; depósito e título sem código saem só da
 *      Carteira. Para no primeiro que o banco não confirmar: solta a marca,
 *      registra no Histórico e nada mais muda;
 *   3. `fin_troca_recebimento_faturado`: confere tudo de novo e, numa
 *      transação, cria a nova, consome o crédito do lançamento escolhido
 *      (E-Crédito), cancela a faturada e grava o Histórico. Se recusar, a
 *      marca é solta e a faturada continua.
 *
 * A troca de PIX e boleto à vista (trocar-forma-pagamento) não passa por aqui.
 */
export const runtime = "nodejs";
export const maxDuration = 60;

const SELECT_PAGAMENTO =
  "id, id_int, id_cliente, id_pagamento, valor, status, paid_at, tipo_cobranca, reserva_estado, id_pendencia, " +
  "motivo_troca, chave_reenvio, id_troca_frete";

const SELECT_TITULO =
  "id, id_int, id_pagamento, is_faturado, parcela, total_parcelas, valor, vencimento, status, paid_at, deposito_conta, id_boleto_c6, id_empresa";

type Contexto = {
  supabase: SupabaseClient;
  token: string;
  userId: string;
  autor: string;
  ehAdmin: boolean;
  pagamento: PagamentoDaTrocaDeRecebimento;
};

type Falha = { falha: true; status: number; message: string; code?: string };

function falha(status: number, message: string, code?: string): Falha {
  return { falha: true, status, message, ...(code ? { code } : {}) };
}

function ehFalha(valor: unknown): valor is Falha {
  return typeof valor === "object" && valor !== null && (valor as { falha?: unknown }).falha === true;
}

function erro(status: number, message: string, code?: string, extra?: Record<string, unknown>) {
  return NextResponse.json({ success: false, ...(code ? { code } : {}), message, ...(extra ?? {}) }, { status });
}

async function carregarContexto(request: Request, idCobranca: string): Promise<Contexto | Falha> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return falha(500, "Erro interno no servidor de banco de dados.");

  const authHeader = request.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) return falha(401, "Sessão não encontrada.");

  const supabase = createSupabaseClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) return falha(401, "Sessão inválida.");
  const userId = authData.user.id;

  const ehAdmin = await ehAdministradorServerSide(supabase, userId);
  if (!ehAdmin && !(await verificarPermissaoServerSide(supabase, userId, "conferencia.confirm"))) {
    return falha(403, "Sem permissão para trocar a forma de recebimento (conferencia.confirm).", "SEM_PERMISSAO");
  }

  const { data: pagamento, error: erroPagamento } = await supabase
    .from("pagamentos_v2")
    .select(SELECT_PAGAMENTO)
    .eq("id", idCobranca)
    .maybeSingle<PagamentoDaTrocaDeRecebimento>();
  if (erroPagamento) return falha(503, "Não foi possível ler a cobrança no banco.");
  if (!pagamento) return falha(404, "Cobrança não encontrada no banco.");

  const { data: usuarioRow } = await supabase
    .from("usuarios")
    .select("is_super_adm, nome_usuario")
    .eq("user_id", userId)
    .maybeSingle<{ is_super_adm: boolean | null; nome_usuario: string | null }>();
  if (!usuarioRow) return falha(403, "Acesso negado a esta cobrança.");
  if (!usuarioRow.is_super_adm) {
    const { data: proposta } = await supabase
      .from("propostas")
      .select("empresa, vendedor")
      .eq("id_int", pagamento.id_int)
      .maybeSingle<{ empresa: string | null; vendedor: string | null }>();
    const escopoOk = proposta
      ? await verificarEscopoPropostaServerSide(supabase, userId, { empresa: proposta.empresa, vendedor: proposta.vendedor })
      : false;
    if (!escopoOk) return falha(403, "Acesso negado a esta cobrança.");
  }

  return {
    supabase,
    token,
    userId,
    autor: usuarioRow.nome_usuario || authData.user.email || "Sistema",
    ehAdmin,
    pagamento
  };
}

type Avaliacao = {
  destinos: DestinoDaTrocaDeRecebimento[];
  titulosEmAberto: TituloDaTrocaDeRecebimento[];
  credito: {
    disponivel: boolean;
    motivo: string | null;
    saldoAvulso: number | null;
    lancamentos: LancamentoDeCredito[];
    sugerido: number | null;
  };
  avisoPermuta: string | null;
  notaAutorizada: boolean;
};

/** Títulos do pedido e a decisão do legado (único faturado do pedido = dela). */
async function lerTitulosDaCobranca(ctx: Contexto): Promise<TituloDaTrocaDeRecebimento[] | Falha> {
  const { data: titulos, error } = await ctx.supabase.from("boletos").select(SELECT_TITULO).eq("id_int", ctx.pagamento.id_int);
  if (error) return falha(503, "Não foi possível ler os títulos da cobrança no banco.");
  const lista = (titulos ?? []) as TituloDaTrocaDeRecebimento[];
  const temLegado = lista.some((t) => !String(t.id_pagamento ?? "").trim() && t.is_faturado === true);
  let legadoEhDela = false;
  if (temLegado) {
    const { data: cobrancas, error: erroCobrancas } = await ctx.supabase
      .from("pagamentos_v2")
      .select("id, tipo_cobranca")
      .eq("id_int", ctx.pagamento.id_int);
    if (erroCobrancas) return falha(503, "Não foi possível ler as cobranças do pedido.");
    const faturadas = ((cobrancas ?? []) as { id: string; tipo_cobranca: string | null }[]).filter((c) => isFamiliaFaturado(c.tipo_cobranca));
    legadoEhDela = faturadas.length === 1 && faturadas[0].id === ctx.pagamento.id;
  }
  return titulosDaCobranca(lista, ctx.pagamento.id_pagamento, legadoEhDela);
}

async function lerCredito(ctx: Contexto, valor: number): Promise<Avaliacao["credito"] & { todos: LancamentoDeCredito[] }> {
  const vazio = { lancamentos: [], sugerido: null, todos: [] as LancamentoDeCredito[] };
  const podeUsar = ctx.ehAdmin || (await verificarPermissaoServerSide(ctx.supabase, ctx.userId, "credito.usar"));
  const leitura = await lerTodas<MovimentoDeCredito>(
    () =>
      ctx.supabase
        .from("movimento_credito")
        .select("id, id_cliente, valor, tipo, origem, tipo_evento, id_pendencia, id_movimento_ref, observacao, created_at, cancelado")
        .eq("id_cliente", Number(ctx.pagamento.id_cliente)) as never,
    { chave: "id" }
  );
  if (leitura.error || !leitura.completo) {
    return { disponivel: false, motivo: "Não foi possível ler o crédito do cliente.", saldoAvulso: null, ...vazio };
  }
  const { lancamentos, saldoAvulso } = creditoAvulsoDoCliente(leitura.data);
  const { cobrem, sugerido } = lancamentosQueCobrem(lancamentos, valor);
  if (!podeUsar) {
    return { disponivel: false, motivo: "E-Crédito exige a permissão de usar crédito (credito.usar).", saldoAvulso, ...vazio, todos: lancamentos };
  }
  if (Math.round(saldoAvulso * 100) < Math.round(valor * 100) || cobrem.length === 0) {
    return {
      disponivel: false,
      motivo: "Nenhum lançamento de crédito avulso do cliente cobre o valor inteiro (as pendências de outros pedidos não contam).",
      saldoAvulso,
      ...vazio,
      todos: lancamentos
    };
  }
  return { disponivel: true, motivo: null, saldoAvulso, lancamentos: cobrem, sugerido, todos: lancamentos };
}

async function avaliarTroca(ctx: Contexto): Promise<Avaliacao | Falha> {
  const recusa = recusaDaCobrancaParaTrocaDeRecebimento(ctx.pagamento);
  if (recusa) return falha(recusa.httpStatus, recusa.message, recusa.code);

  const elegibilidade = await avaliarCancelamentoNoServidor(ctx.supabase, ctx.pagamento.id, RECUSAS_DA_TROCA_DE_RECEBIMENTO);
  if (!elegibilidade.ok) return falha(elegibilidade.erro === "NAO_ENCONTRADA" ? 404 : 503, elegibilidade.mensagem, elegibilidade.erro);
  const { veredito } = elegibilidade;
  if (veredito.jaInativa) return falha(409, "Esta cobrança já está cancelada.", "JA_INATIVA");
  if (!veredito.pode) return falha(409, veredito.message, veredito.code);

  const { data: proposta, error: erroProposta } = await ctx.supabase
    .from("propostas")
    .select("status_interno")
    .eq("id_int", ctx.pagamento.id_int)
    .maybeSingle<{ status_interno: string | null }>();
  if (erroProposta) return falha(503, "Não foi possível ler o pedido no banco.");
  if (!proposta) return falha(404, "Pedido não encontrado.");
  if (String(proposta.status_interno ?? "").trim().toUpperCase() === "CANCELADO") {
    return falha(409, "Pedido cancelado não recebe cobrança nova.", "PROPOSTA_CANCELADA");
  }

  const titulos = await lerTitulosDaCobranca(ctx);
  if (ehFalha(titulos)) return titulos;
  const pago = recusaPorTituloPago(titulos);
  if (pago) return falha(pago.httpStatus, pago.message, pago.code);

  const valor = Number(ctx.pagamento.valor);
  const credito = await lerCredito(ctx, valor);
  const destinos = DESTINOS_DA_TROCA_DE_RECEBIMENTO.filter((d) => !d.consomeCredito || credito.disponivel);
  const { todos, ...creditoDaTela } = credito;
  return {
    destinos,
    titulosEmAberto: titulos.filter(tituloEmAberto),
    credito: creditoDaTela,
    avisoPermuta: avisoDePermutaComCredito(todos, valor),
    notaAutorizada: veredito.recusas.some((r) => r.code === "NOTA_AUTORIZADA")
  };
}

async function registrarHistorico(ctx: Contexto, mensagem: string) {
  const { error } = await ctx.supabase.from("propostas_chat").insert([
    {
      id_int: ctx.pagamento.id_int,
      id_cliente: ctx.pagamento.id_cliente,
      mensagem,
      tipo: "SISTEMA",
      autor_nome: ctx.autor,
      setor: "Financeiro",
      visivel_externo: false
    }
  ]);
  if (error) console.warn("[trocar-forma-recebimento] Falha ao registrar o Histórico:", error.message);
}

async function soltarMarca(ctx: Contexto, marca: string) {
  const { error } = await ctx.supabase
    .from("pagamentos_v2")
    .update({ motivo_troca: null })
    .eq("id", ctx.pagamento.id)
    .eq("motivo_troca", marca);
  if (error) console.error("[trocar-forma-recebimento] Falha ao soltar a marca da troca:", error.message);
}

/**
 * Baixa UM título: no banco pelo cancelamento de título que já existe (a rota
 * cancelar-boleto-faturado, com a sessão de quem troca), e na Carteira
 * (CANCELADO na linha que sobrou — o fluxo do Inter já a exclui). Depósito e
 * título sem código: só a Carteira, como no Contas a Receber.
 */
async function baixarTitulo(
  ctx: Contexto,
  origem: string,
  titulo: TituloDaTrocaDeRecebimento,
  motivo: string
): Promise<{ ok: true } | { ok: false; mensagem: string; noBanco: boolean }> {
  let noBanco = false;
  if (tituloVaiAoBanco(titulo)) {
    let resposta: Response;
    try {
      resposta = await fetch(`${origem}/api/cobrancas/cancelar-boleto-faturado`, {
        method: "POST",
        headers: { "content-type": "application/json", Authorization: `Bearer ${ctx.token}` },
        body: JSON.stringify({ boletoId: titulo.id, motivo })
      });
    } catch {
      return { ok: false, mensagem: "não foi possível falar com o banco", noBanco: false };
    }
    const dados = (await resposta.json().catch(() => null)) as { success?: boolean; message?: string } | null;
    if (!resposta.ok || dados?.success !== true) {
      return { ok: false, mensagem: dados?.message || `o banco não confirmou (HTTP ${resposta.status})`, noBanco: false };
    }
    noBanco = true;
  }
  const { data: aindaExiste, error: erroLeitura } = await ctx.supabase.from("boletos").select("id").eq("id", titulo.id).maybeSingle<{ id: string }>();
  if (erroLeitura) return { ok: false, mensagem: `não foi possível reler o título (${erroLeitura.message})`, noBanco };
  if (aindaExiste) {
    const { error } = await ctx.supabase.from("boletos").update({ status: "CANCELADO" }).eq("id", titulo.id).is("paid_at", null);
    if (error) return { ok: false, mensagem: `não foi possível tirar o título da Carteira (${error.message})`, noBanco };
  }
  return { ok: true };
}

export async function GET(request: Request) {
  try {
    const id = new URL(request.url).searchParams.get("id") || "";
    if (!id) return erro(400, "Informe a cobrança.");
    const ctx = await carregarContexto(request, id);
    if (ehFalha(ctx)) return erro(ctx.status, ctx.message, ctx.code);
    const avaliacao = await avaliarTroca(ctx);
    if (ehFalha(avaliacao)) {
      if (avaliacao.status === 409) return NextResponse.json({ success: true, pode: false, code: avaliacao.code, message: avaliacao.message });
      return erro(avaliacao.status, avaliacao.message, avaliacao.code);
    }
    return NextResponse.json({
      success: true,
      pode: true,
      idPagamento: ctx.pagamento.id_pagamento,
      valor: Number(ctx.pagamento.valor),
      ...avaliacao
    });
  } catch (e) {
    console.error("[trocar-forma-recebimento][GET]", e);
    return erro(500, "Erro interno ao verificar a troca de forma de recebimento.");
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const id = String(body.id ?? "").trim();
    const motivo = String(body.motivo ?? "").trim();
    const destino = destinoDaTrocaDeRecebimento(body.tipo);
    const idModelo = String(body.id_modelo_cobranca ?? "").trim();
    const idMovimento = Number(body.id_movimento ?? 0);
    if (!id) return erro(400, "Informe a cobrança.");
    if (!destino) return erro(400, "Forma de recebimento não aceita na troca.", "DESTINO_NAO_ACEITO");
    if (motivo.length < 5) return erro(400, "Descreva o motivo da troca (mínimo 5 caracteres).");
    if (destino.exigeCondicao && !idModelo) return erro(400, "Selecione uma condição de pagamento.");
    if (destino.consomeCredito && !(Number.isInteger(idMovimento) && idMovimento > 0)) {
      return erro(400, "Escolha o lançamento de crédito.");
    }

    const ctx = await carregarContexto(request, id);
    if (ehFalha(ctx)) return erro(ctx.status, ctx.message, ctx.code);
    const avaliacao = await avaliarTroca(ctx);
    if (ehFalha(avaliacao)) return erro(avaliacao.status, avaliacao.message, avaliacao.code);
    if (!avaliacao.destinos.some((d) => d.tipo === destino.tipo)) {
      return erro(409, avaliacao.credito.motivo && destino.consomeCredito ? avaliacao.credito.motivo : `${destino.rotulo} não vale para esta cobrança.`, "DESTINO_NAO_PERMITIDO");
    }
    if (destino.consomeCredito && !avaliacao.credito.lancamentos.some((l) => l.id === idMovimento)) {
      return erro(409, "O lançamento escolhido não cobre o valor inteiro, ou não é um crédito avulso deste cliente.", "LANCAMENTO_NAO_PERMITIDO");
    }

    const { pagamento, supabase } = ctx;
    const antigaRef = pagamento.id_pagamento || pagamento.id;

    // 1. Trava: só uma troca por cobrança.
    const marca = marcadorEmAndamento(ctx.autor, motivo);
    const { data: marcadas, error: erroMarca } = await supabase
      .from("pagamentos_v2")
      .update({ motivo_troca: marca })
      .eq("id", pagamento.id)
      .in("status", ["A_VENCER", "VENCIDO"])
      .is("motivo_troca", null)
      .select("id");
    if (erroMarca) return erro(503, "Não foi possível iniciar a troca. Nada foi alterado.");
    if (!Array.isArray(marcadas) || marcadas.length === 0) {
      return erro(409, "A cobrança mudou ou já está em troca. Atualize a tela. Nada foi alterado.", "TROCA_EM_ANDAMENTO");
    }

    // 2. Títulos em aberto: banco, um por vez; para no primeiro que falhar.
    const origemDaRequisicao = new URL(request.url).origin;
    const baixados: string[] = [];
    for (const titulo of avaliacao.titulosEmAberto) {
      const r = await baixarTitulo(ctx, origemDaRequisicao, titulo, `Troca de forma de recebimento (${destino.rotulo}): ${motivo}`);
      if (!r.ok) {
        await soltarMarca(ctx, marca);
        const jaSairam = baixados.length > 0 ? ` ${baixados.length} título(s) já tinham sido baixados no banco e saíram da Carteira; a cobrança volta ao Registro de Recebíveis.` : "";
        await registrarHistorico(
          ctx,
          `Troca de forma de recebimento não concluída (tentada por ${ctx.autor}): o título ${rotuloDoTitulo(titulo)} da cobrança ${antigaRef} não foi baixado (${r.mensagem}).${jaSairam} A cobrança faturada continua ativa. Motivo da troca: ${motivo}`
        );
        if (baixados.length > 0) {
          await supabase.from("pagamentos_v2").update({ boleto_enviadoo: false }).eq("id", pagamento.id);
        }
        return erro(
          409,
          `A forma de recebimento não foi trocada: o título ${rotuloDoTitulo(titulo)} não foi baixado (${r.mensagem}). A cobrança faturada continua ativa.${jaSairam} Resolva o título em Contas a Receber e tente de novo.`,
          "TITULO_NAO_BAIXADO"
        );
      }
      baixados.push(titulo.id);
    }

    // 3. A troca, numa transação, pela função do banco.
    const { data, error } = await supabase.rpc("fin_troca_recebimento_faturado", {
      p_id_origem: pagamento.id,
      p_destino: destino.tipo,
      p_motivo: motivo,
      p_id_movimento: destino.consomeCredito ? idMovimento : null,
      p_id_modelo_cobranca: destino.exigeCondicao ? idModelo : null,
      p_titulos_baixados: baixados
    });
    const nova = data as { id?: string; id_pagamento?: string | null; titulos_baixados?: number } | null;
    if (error || !nova?.id) {
      await soltarMarca(ctx, marca);
      const recusa = recusaDaFuncaoDaTroca(error?.message);
      if (baixados.length > 0) {
        await supabase.from("pagamentos_v2").update({ boleto_enviadoo: false }).eq("id", pagamento.id);
        await registrarHistorico(
          ctx,
          `ATENÇÃO: troca de forma de recebimento não concluída por ${ctx.autor}: ${baixados.length} título(s) da cobrança ${antigaRef} foram baixados no banco, mas a troca foi recusada (${recusa?.message ?? error?.message ?? "sem retorno"}). A cobrança faturada continua ativa e volta ao Registro de Recebíveis.`
        );
      }
      if (recusa) return erro(recusa.status, recusa.message, recusa.code);
      console.error("[trocar-forma-recebimento] função do banco:", error?.message);
      return erro(500, "Não foi possível trocar a forma de recebimento. A cobrança faturada continua ativa.");
    }

    return NextResponse.json({
      success: true,
      message: `Forma de recebimento trocada: ${antigaRef} (Faturado) cancelada e ${nova.id_pagamento ?? nova.id} (${destino.rotulo}) criada.`,
      nova: { id: nova.id, id_pagamento: nova.id_pagamento ?? null, tipo: destino.tipo },
      titulosBaixados: baixados.length
    });
  } catch (e) {
    console.error("[trocar-forma-recebimento][POST]", e);
    return erro(500, "Erro interno ao trocar a forma de recebimento. Confira as cobranças do pedido antes de tentar de novo.");
  }
}
