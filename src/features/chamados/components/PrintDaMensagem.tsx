"use client";

import { useEffect, useState } from "react";
import { abrirPrint } from "@/features/chamados/services/chamados.service";

/** O print é privado: vem pela rota, com a sessão, e vira um endereço local. */
export function PrintDaMensagem({ id }: { id: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    let vivo = true;
    let criada: string | null = null;
    abrirPrint(id)
      .then((u) => {
        criada = u;
        if (vivo) setUrl(u);
        else URL.revokeObjectURL(u);
      })
      .catch(() => vivo && setFalhou(true));
    return () => {
      vivo = false;
      if (criada) URL.revokeObjectURL(criada);
    };
  }, [id]);

  if (falhou) return <span className="text-xs">Print indisponível</span>;
  if (!url) return <span className="block h-24 w-36 animate-pulse rounded-lg bg-black/10" aria-label="Carregando print" />;
  return (
    <a href={url} target="_blank" rel="noreferrer" title="Abrir o print">
      {/* eslint-disable-next-line @next/next/no-img-element -- endereço local (blob), o otimizador não alcança */}
      <img src={url} alt="Print enviado" className="max-h-40 rounded-lg border border-white/30" />
    </a>
  );
}
