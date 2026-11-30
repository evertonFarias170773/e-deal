"use client";

import { useEffect, useState } from "react";
import { getSupabaseClient } from "@/lib/supabase/client";
import { ID_CLIENTE_LISITON } from "@/features/integracoes/lisiton/catalogo";
import { emLotes } from "../lib/em-lotes";

/**
 * Link dos documentos (nota e etiqueta/minuta) dos pedidos da Integração
 * Lisiton carregados no painel (30/11/2026). Leitura à parte, só dos pedidos da
 * 8469: a consulta do painel não muda, e painel sem pedido dela não chama nada.
 * Falhou a leitura: mapa vazio, e o botão "Documentos" não aparece.
 */
const VAZIO: Map<number, string> = new Map();

export function useDocumentosLisiton(pedidos: readonly { idInt: number; idCliente: number | null }[]): Map<number, string> {
  const [links, setLinks] = useState<Map<number, string>>(VAZIO);

  useEffect(() => {
    let vivo = true;
    const ids = Array.from(new Set(pedidos.filter((p) => p.idCliente === ID_CLIENTE_LISITON).map((p) => p.idInt)));
    if (ids.length === 0) return;
    void (async () => {
      try {
        const sessao = await getSupabaseClient()?.auth.getSession();
        const token = sessao?.data?.session?.access_token;
        const mapa = new Map<number, string>();
        for (const lote of emLotes(ids, 200)) {
          const res = await fetch("/api/expedicao/documentos-lisiton", {
            method: "POST",
            headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
            body: JSON.stringify({ ids: lote })
          });
          const corpo = (await res.json().catch(() => null)) as {
            success?: boolean;
            links?: Record<string, string>;
            message?: string;
          } | null;
          if (!res.ok || !corpo?.success) throw new Error(corpo?.message ?? `HTTP ${res.status}`);
          for (const [id, url] of Object.entries(corpo.links ?? {})) mapa.set(Number(id), url);
        }
        if (vivo) setLinks(mapa);
      } catch (e) {
        console.warn("[useDocumentosLisiton] Não foi possível ler os links de documentos:", e);
        if (vivo) setLinks(VAZIO);
      }
    })();
    return () => {
      vivo = false;
    };
  }, [pedidos]);

  return links;
}
