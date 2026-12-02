"use client";

/**
 * Quadro "Pedido do site" (02/12/2026): aparece no topo da aba Geral só quando a
 * proposta foi criada pelo cliente no site. Mostra o e-mail do login, o aviso de
 * e-mail não confirmado no cadastro, as orientações da arte e os anexos (abertos
 * por um link de 60 segundos). Sem pedido do site, não desenha nada.
 */
import { useEffect, useState } from "react";
import { fetchComSessao } from "@/lib/supabase/sessao";
import type { PedidoDoSite } from "@/features/site/services/pedido-do-site-vibe.server";

function tamanhoLegivel(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function PedidoDoSiteQuadro({ idInt }: { idInt: number | null }) {
  // Guardado com o número da proposta: trocar de proposta não mostra o quadro da anterior.
  const [carregado, setCarregado] = useState<{ idInt: number; pedido: PedidoDoSite | null } | null>(null);
  const [abrindo, setAbrindo] = useState<number | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    if (!idInt) return;
    fetchComSessao(`/api/orcamentos/pedido-do-site/${idInt}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (vivo && j?.success) setCarregado({ idInt, pedido: (j.pedido as PedidoDoSite | null) ?? null });
      })
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [idInt]);

  const pedido = carregado && carregado.idInt === idInt ? carregado.pedido : null;
  if (!pedido) return null;

  async function abrirAnexo(id: number) {
    setErro(null);
    setAbrindo(id);
    try {
      const r = await fetchComSessao(`/api/orcamentos/pedido-do-site/anexo/${id}`);
      const j = await r.json().catch(() => null);
      if (!r.ok || !j?.url) throw new Error(j?.message || "Não foi possível abrir o anexo.");
      window.open(String(j.url), "_blank", "noopener");
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível abrir o anexo.");
    } finally {
      setAbrindo(null);
    }
  }

  return (
    <section className="rounded-3xl border border-[#d7e5e8] bg-white p-5 shadow-sm" aria-label="Pedido do site">
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-slate-950">Pedido do site</h2>
        <p className="mt-1 text-sm text-slate-500">
          Orçamento criado pelo cliente no site{pedido.email_conta ? `, com o login ${pedido.email_conta}` : ""}.
          {pedido.vendedor_do_rodizio ? " Vendedor definido pelo rodízio do site." : ""}
        </p>
      </div>

      {pedido.email_nao_confirmado && (
        <p className="mb-4 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
          E-mail do site não confirmado no cadastro. O cliente informou um CPF/CNPJ que já estava cadastrado, mas o
          e-mail do login não está no cadastro. Confirme com o cliente antes de seguir.
        </p>
      )}

      {pedido.entrega_informada && (
        <div className="mb-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Endereço informado no site</p>
          <p className="mt-1 text-sm text-slate-700">
            {[
              pedido.entrega_informada.endereco,
              pedido.entrega_informada.numero,
              pedido.entrega_informada.complemento,
              pedido.entrega_informada.bairro,
              pedido.entrega_informada.cidade && pedido.entrega_informada.uf
                ? `${pedido.entrega_informada.cidade} - ${pedido.entrega_informada.uf}`
                : null,
              pedido.entrega_informada.cep ? `CEP ${pedido.entrega_informada.cep}` : null
            ]
              .filter(Boolean)
              .map(String)
              .join(", ")}
          </p>
        </div>
      )}

      <div className="mb-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Orientações da arte</p>
        <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{pedido.orientacoes_arte || "Nenhuma orientação enviada."}</p>
      </div>

      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Anexos do cliente</p>
        {pedido.anexos.length === 0 ? (
          <p className="mt-1 text-sm text-slate-500">Nenhum anexo.</p>
        ) : (
          <ul className="mt-2 divide-y divide-slate-100">
            {pedido.anexos.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="min-w-0 break-all text-sm text-slate-800">
                  {a.nome} <span className="text-slate-500">({tamanhoLegivel(a.tamanho)})</span>
                </span>
                {a.enviado ? (
                  <button
                    type="button"
                    onClick={() => void abrirAnexo(a.id)}
                    disabled={abrindo === a.id}
                    className="rounded-xl border border-[#d7e5e8] px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                  >
                    {abrindo === a.id ? "Abrindo..." : "Abrir anexo"}
                  </button>
                ) : (
                  <span className="text-sm text-slate-500">Arquivo não chegou</span>
                )}
              </li>
            ))}
          </ul>
        )}
        {erro && <p className="mt-2 text-sm text-red-600">{erro}</p>}
      </div>
    </section>
  );
}
