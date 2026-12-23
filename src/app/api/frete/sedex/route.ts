/**
 * POST /api/frete/sedex — a cotação do SEDEX para a tela do orçamento (23/12/2026).
 *
 * As chaves dos Correios só existem no servidor, então a tela, que antes chamava o
 * webhook do n8n direto do navegador, chama esta rota. Exige sessão. Devolve o
 * item cru; a regra do card é de frete.service.
 *
 * Só leitura: nada é gravado e nada é criado nos Correios.
 */
import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { cotarSedexNoServidor } from "@/features/orcamentos/services/cotacao-sedex.server";
import { CotacaoFalhouError } from "@/features/orcamentos/lib/cotacao-sem-valor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

type Corpo = { peso?: unknown; cep?: unknown };

export async function POST(request: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return NextResponse.json({ success: false, error: "Erro interno no servidor." }, { status: 500 });
  }

  const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) {
    return NextResponse.json({ success: false, error: "Sessão não encontrada." }, { status: 401 });
  }
  const supabase = createSupabaseClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    return NextResponse.json({ success: false, error: "Sessão inválida." }, { status: 401 });
  }

  let corpo: Corpo | null;
  try {
    corpo = (await request.json()) as Corpo | null;
  } catch {
    corpo = null;
  }
  const cep = typeof corpo?.cep === "string" ? corpo.cep.replace(/\D/g, "") : "";
  const peso = Number(corpo?.peso);
  if (cep.length !== 8 || !Number.isFinite(peso) || peso <= 0) {
    return NextResponse.json({ success: false, error: "Informe CEP e peso." }, { status: 400 });
  }

  try {
    const itens = await cotarSedexNoServidor({ peso, cep });
    return NextResponse.json({ success: true, itens });
  } catch (erro) {
    const falhou = erro instanceof CotacaoFalhouError;
    return NextResponse.json(
      { success: false, falhou, error: falhou ? "Os Correios recusaram a cotação." : "Os Correios não responderam." },
      { status: 502 }
    );
  }
}
