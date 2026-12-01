"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useUrlFilters } from "@/hooks/useUrlFilters";
import { codecs } from "@/lib/url-state";
import { ProdutoFormPage } from "@/features/produtos/ProdutoFormPage";
import { ProdutoSiteTab } from "@/features/produtos/ProdutoSiteTab";
import { getProdutoByIdProduto } from "@/features/produtos/services/produtos.service";
import type { RegraDoGrupo } from "@/features/produtos/lib/site-variaveis";
import type { Produto } from "@/features/produtos/types";

type ProdutoFormRouteClientProps = {
  idProduto: number;
};

export function ProdutoFormRouteClient({ idProduto }: ProdutoFormRouteClientProps) {
  const [produto, setProduto] = useState<Produto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    let active = true;

    void (async () => {
      setIsLoading(true);
      setHasError(false);

      const loadedProduto = await getProdutoByIdProduto(idProduto, { comCusto: true });
      if (!active) {
        return;
      }

      setProduto(loadedProduto);
      setHasError(!loadedProduto);
      setIsLoading(false);
    })();

    return () => {
      active = false;
    };
  }, [idProduto]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-32 animate-pulse rounded-3xl border border-slate-200 bg-white" />
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="h-24 animate-pulse rounded-3xl border border-slate-200 bg-white" />
          ))}
        </div>
        <div className="h-72 animate-pulse rounded-3xl border border-slate-200 bg-white" />
      </div>
    );
  }

  if (hasError || !produto) {
    return (
      <section className="rounded-3xl border border-orange-200 bg-orange-50 p-6 text-orange-800">
        <h1 className="text-lg font-semibold">Produto não encontrado</h1>
        <p className="mt-2 text-sm">
          Não foi possível carregar este produto em public.produtos. A edição real exige um produto existente.
        </p>
        <Link
          href="/produtos"
          className="mt-4 inline-flex rounded-2xl bg-[#0b2f4a] px-4 py-2.5 text-sm font-semibold text-white"
        >
          Voltar para produtos
        </Link>
      </section>
    );
  }

  return (
    <Suspense fallback={null}>
      <AbasDoProduto produto={produto} />
    </Suspense>
  );
}

const ABAS = ["CADASTRO", "SITE"] as const;

/**
 * Cadastro e Site lado a lado. As duas ficam montadas depois de abertas: trocar
 * de aba nao perde o que foi digitado. Cada uma tem o seu salvar.
 */
function AbasDoProduto({ produto }: { produto: Produto }) {
  const schema = useMemo(() => ({ aba: { codec: codecs.enumOf(ABAS), default: "CADASTRO" as (typeof ABAS)[number] } }), []);
  const { filters, setFilter } = useUrlFilters(schema);
  /** Regras gravadas na aba Site: o Cadastro tem copia propria e gravaria a antiga por cima. */
  const [regrasDoSite, setRegrasDoSite] = useState<RegraDoGrupo[]>([]);
  const [siteAberto, setSiteAberto] = useState(filters.aba === "SITE");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-4">
        <div role="tablist" aria-label="Partes do cadastro do produto" className="inline-flex gap-1 rounded-2xl border border-[#d7e5e8] bg-white p-1 shadow-sm">
          {ABAS.map((aba) => (
            <button
              key={aba}
              type="button"
              role="tab"
              aria-selected={filters.aba === aba}
              onClick={() => {
                if (aba === "SITE") setSiteAberto(true);
                setFilter("aba", aba);
              }}
              className={`rounded-xl px-5 py-2 text-sm font-semibold transition ${
                filters.aba === aba ? "bg-[#0b2f4a] text-white" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              {aba === "SITE" ? "Site" : "Cadastro"}
            </button>
          ))}
        </div>
        {filters.aba === "SITE" ? (
          <h1 className="text-lg font-semibold text-slate-950">
            #{produto.id_produto} {produto.nomeReal}
          </h1>
        ) : null}
      </div>
      <div className={filters.aba === "CADASTRO" ? "" : "hidden"}>
        <ProdutoFormPage mode="edit" produto={produto} regrasDoSite={regrasDoSite} />
      </div>
      {siteAberto || filters.aba === "SITE" ? (
        <div className={filters.aba === "SITE" ? "" : "hidden"}>
          <ProdutoSiteTab produto={produto} onRegrasSalvas={setRegrasDoSite} />
        </div>
      ) : null}
    </div>
  );
}
