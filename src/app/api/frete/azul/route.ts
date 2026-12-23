/**
 * POST /api/frete/azul — uma cotação da Azul para a tela do orçamento (23/12/2026).
 *
 * O login da Azul só existe no servidor, então a tela, que antes chamava o
 * webhook do n8n direto do navegador, chama esta rota. Exige sessão. Devolve os
 * itens crus; a regra dos cards (nomes, unidades, margem) é de frete.service.
 *
 * Só leitura: nada é gravado e nada é criado na Azul.
 */
import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { cotarAzulNoServidor } from "@/features/orcamentos/services/cotacao-azul.server";
import { CotacaoFalhouError } from "@/features/orcamentos/lib/cotacao-sem-valor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Corpo = { grupo?: unknown; pesoTotalKg?: unknown; cep?: unknown; valorTotal?: unknown };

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
  const grupo = corpo?.grupo;
  const cep = typeof corpo?.cep === "string" ? corpo.cep.replace(/\D/g, "") : "";
  const pesoTotalKg = Number(corpo?.pesoTotalKg);
  const valorTotal = Number(corpo?.valorTotal);
  if (
    (grupo !== "ECOMM" && grupo !== "DEMAIS") ||
    cep.length !== 8 ||
    !Number.isFinite(pesoTotalKg) ||
    pesoTotalKg < 0 ||
    !Number.isFinite(valorTotal)
  ) {
    return NextResponse.json({ success: false, error: "Informe grupo, CEP, peso e valor." }, { status: 400 });
  }

  try {
    const itens = await cotarAzulNoServidor({ grupo, pesoTotalKg, cep, valorTotal });
    return NextResponse.json({ success: true, itens });
  } catch (erro) {
    const falhou = erro instanceof CotacaoFalhouError;
    return NextResponse.json(
      { success: false, falhou, error: falhou ? "A Azul recusou a cotação." : "A Azul não respondeu." },
      { status: 502 }
    );
  }
}
