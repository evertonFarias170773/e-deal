/**
 * Hora de corte por tipo de transporte, de Configurações → Fretes
 * (`fretes_config_hora_corte`, 20/12/2026). Lida uma vez por minuto; sem
 * conseguir ler, valem as horas de antes (hora-entrega).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseClient } from "@/lib/supabase/client";
import { definirHorasDeCorte, horaDoBanco } from "@/features/pedidos/hora-entrega";

const CACHE_MS = 60_000;
let lidaEm = 0;

export async function carregarHorasDeCorte(client?: SupabaseClient | null): Promise<void> {
  if (Date.now() - lidaEm < CACHE_MS) return;
  const c = client ?? getSupabaseClient();
  if (!c) return;
  try {
    const { data, error } = await c.from("fretes_config_hora_corte").select("categoria, hora");
    if (error || !Array.isArray(data) || data.length === 0) return;
    const tabela: Record<string, string> = {};
    for (const l of data as Array<{ categoria: string | null; hora: string | null }>) {
      const hora = horaDoBanco(l.hora);
      if (l.categoria && hora) tabela[String(l.categoria).trim().toUpperCase()] = hora;
    }
    definirHorasDeCorte(tabela);
    lidaEm = Date.now();
  } catch {
    // Mantém a tabela vigente.
  }
}

/** Depois de gravar na tela de configuração: a próxima leitura vai ao banco. */
export function esquecerHorasDeCorte(): void {
  lidaEm = 0;
}
