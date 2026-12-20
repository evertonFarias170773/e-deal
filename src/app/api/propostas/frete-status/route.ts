/**
 * Situação do frete de uma proposta: o peso cotado ainda vale?
 *
 * Existe como rota, e não como cálculo na tela, por um motivo concreto: o
 * painel de cobrança recebe o objeto `proposta` carregado na montagem da
 * página. Na aba Pagamentos do mesmo editor em que a quantidade acabou de
 * mudar, esse objeto ainda carrega o peso antigo — a comparação daria "em
 * dia" justamente no caso que ela existe para pegar. Aqui os dois lados são
 * lidos do banco no instante da checagem.
 *
 * Somente leitura: nenhuma escrita, em nenhuma tabela.
 *
 * Regras em features/orcamentos/services/frete-desatualizado.ts; a leitura
 * em situacao-frete-pedido.ts, a mesma da área do cliente e da liberação
 * para produção (19/12/2026).
 */
import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { lerSituacaoFretePedido } from "@/features/orcamentos/services/situacao-frete-pedido";

export async function GET(request: Request) {
  const idInt = Number(new URL(request.url).searchParams.get("idInt"));

  if (!Number.isFinite(idInt) || idInt <= 0) {
    return NextResponse.json({ success: false, error: "Proposta nao informada." }, { status: 400 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    console.error("[frete-status] ENV AUSENTE");
    return NextResponse.json({ success: false, error: "Erro interno no servidor." }, { status: 500 });
  }

  const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) {
    return NextResponse.json({ success: false, error: "Sessao nao encontrada." }, { status: 401 });
  }

  const supabase = createSupabaseClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false }
  });

  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    return NextResponse.json({ success: false, error: "Sessao invalida." }, { status: 401 });
  }

  const leitura = await lerSituacaoFretePedido(supabase, idInt);
  if (!leitura.ok) {
    return NextResponse.json({ success: false, error: leitura.erro }, { status: 500 });
  }
  const { situacao } = leitura;

  return NextResponse.json({
    success: true,
    situacao,
    mensagem: leitura.mensagem
  });
}
