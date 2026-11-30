"use client";

/**
 * Fotos do site: enviar, ordenar (arrastar ou setas), escolher a principal (a
 * primeira) e enquadrar numa previa quadrada. O envio e a exclusao valem na
 * hora; ordem, enquadramento e texto vao com o "Salvar site".
 */
import { useRef, useState, type MouseEvent } from "react";
import { ArrowLeft, ArrowRight, GripVertical, ImagePlus, Star, Trash2 } from "lucide-react";
import { StatusBadge } from "@/components/common/StatusBadge";
import { TAMANHO_MAXIMO_FOTO_MB, urlDaFotoDoSite } from "@/features/produtos/services/produto-site.service";
import {
  enquadramentoComZoom,
  estiloDoEnquadramento,
  focoDoClique,
  moverItem,
  ZOOM_MAXIMO,
  ZOOM_MINIMO,
  type FotoDoSite
} from "@/features/produtos/lib/site-produto";

const botaoIcone =
  "rounded-xl border border-slate-200 bg-white p-2 text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40";

export function ProdutoSiteFotos({
  fotos,
  podeEnviar,
  enviando,
  onFotos,
  onEnviar,
  onExcluir
}: {
  fotos: FotoDoSite[];
  /** Falso enquanto os dados do site nunca foram salvos. */
  podeEnviar: boolean;
  enviando: boolean;
  onFotos: (fotos: FotoDoSite[]) => void;
  onEnviar: (arquivos: File[]) => void;
  onExcluir: (foto: FotoDoSite) => void;
}) {
  const entrada = useRef<HTMLInputElement>(null);
  const imagemDaPrevia = useRef<HTMLImageElement>(null);
  const [arrastada, setArrastada] = useState<number | null>(null);
  const [alvo, setAlvo] = useState<number | null>(null);
  const [selecionada, setSelecionada] = useState<string | null>(null);
  const atual = fotos.find((foto) => foto.id === selecionada) ?? fotos[0] ?? null;

  function alterar(id: string, mudanca: Partial<FotoDoSite>) {
    onFotos(fotos.map((foto) => (foto.id === id ? { ...foto, ...mudanca } : foto)));
  }

  function enquadrar(evento: MouseEvent<HTMLButtonElement>) {
    if (!atual) return;
    const imagem = evento.currentTarget.querySelector("img");
    const caixa = evento.currentTarget.getBoundingClientRect();
    if (!imagem || !caixa.width || !caixa.height) return;
    // Teclado (Enter/Espaco) dispara clique sem posicao: centraliza.
    const semPosicao = evento.detail === 0;
    const clique = semPosicao
      ? { x: 0.5, y: 0.5 }
      : { x: (evento.clientX - caixa.left) / caixa.width, y: (evento.clientY - caixa.top) / caixa.height };
    alterar(
      atual.id,
      semPosicao
        ? { focoX: 50, focoY: 50 }
        : focoDoClique(clique, { largura: imagem.naturalWidth, altura: imagem.naturalHeight }, atual)
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={entrada}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(evento) => {
            const arquivos = Array.from(evento.target.files ?? []);
            evento.target.value = "";
            if (arquivos.length) onEnviar(arquivos);
          }}
        />
        <button
          type="button"
          disabled={!podeEnviar || enviando}
          onClick={() => entrada.current?.click()}
          className="inline-flex items-center gap-2 rounded-2xl border border-[#d7e5e8] bg-white px-4 py-2.5 text-sm font-semibold text-[#0b2f4a] transition hover:bg-[#f3f7f8] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <ImagePlus className="h-4 w-4" />
          {enviando ? "Enviando..." : "Enviar fotos"}
        </button>
        <p className="text-xs text-slate-500">
          {podeEnviar
            ? `JPG, PNG ou WEBP, até ${TAMANHO_MAXIMO_FOTO_MB} MB cada. Arraste para ordenar: a primeira é a principal.`
            : "Salve os dados do site antes de enviar fotos."}
        </p>
      </div>

      {fotos.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-5 text-sm text-slate-500">
          Nenhuma foto do site. As fotos do cadastro não aparecem no site.
        </div>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
          <ul className="grid content-start gap-4 sm:grid-cols-2 lg:grid-cols-3" data-fotos-site>
            {fotos.map((foto, indice) => (
              <li
                key={foto.id}
                draggable
                onDragStart={(evento) => {
                  evento.dataTransfer.effectAllowed = "move";
                  evento.dataTransfer.setData("text/plain", foto.id);
                  setArrastada(indice);
                }}
                onDragOver={(evento) => {
                  if (arrastada === null) return;
                  evento.preventDefault();
                  setAlvo(indice);
                }}
                onDrop={(evento) => {
                  evento.preventDefault();
                  if (arrastada !== null) onFotos(moverItem(fotos, arrastada, indice));
                  setArrastada(null);
                  setAlvo(null);
                }}
                onDragEnd={() => {
                  setArrastada(null);
                  setAlvo(null);
                }}
                className={`overflow-hidden rounded-3xl border bg-white transition ${
                  alvo === indice && arrastada !== indice
                    ? "border-[#0f9f9a] ring-4 ring-[#dff8f6]"
                    : atual?.id === foto.id
                      ? "border-[#0f9f9a]"
                      : "border-slate-200"
                } ${arrastada === indice ? "opacity-50" : ""}`}
              >
                <button
                  type="button"
                  onClick={() => setSelecionada(foto.id)}
                  aria-label={`Enquadrar a foto ${indice + 1}`}
                  aria-pressed={atual?.id === foto.id}
                  className="relative block aspect-square w-full cursor-grab overflow-hidden bg-slate-100"
                >
                  <img
                    src={urlDaFotoDoSite(foto.caminho)}
                    alt={foto.textoAlternativo}
                    draggable={false}
                    className="h-full w-full"
                    style={estiloDoEnquadramento(foto)}
                  />
                  <span className="absolute left-2 top-2 rounded-lg bg-white/90 p-1 text-slate-600">
                    <GripVertical className="h-4 w-4" />
                  </span>
                </button>
                <div className="flex flex-wrap items-center gap-2 p-3">
                  {indice === 0 ? (
                    <StatusBadge status="PRINCIPAL" tone="success" />
                  ) : (
                    <button type="button" title="Tornar principal" aria-label="Tornar principal" onClick={() => onFotos(moverItem(fotos, indice, 0))} className={botaoIcone}>
                      <Star className="h-4 w-4" />
                    </button>
                  )}
                  <span className="ml-auto flex gap-2">
                    <button type="button" title="Mover para trás" aria-label="Mover para trás" disabled={indice === 0} onClick={() => onFotos(moverItem(fotos, indice, indice - 1))} className={botaoIcone}>
                      <ArrowLeft className="h-4 w-4" />
                    </button>
                    <button type="button" title="Mover para a frente" aria-label="Mover para a frente" disabled={indice === fotos.length - 1} onClick={() => onFotos(moverItem(fotos, indice, indice + 1))} className={botaoIcone}>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                    <button type="button" title="Excluir foto" aria-label="Excluir foto" onClick={() => onExcluir(foto)} className={`${botaoIcone} text-red-600`}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </span>
                </div>
              </li>
            ))}
          </ul>

          {atual ? (
            <div className="space-y-4 rounded-3xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-sm font-semibold text-slate-950">Enquadramento da foto {fotos.indexOf(atual) + 1}</p>
              <button
                type="button"
                onClick={enquadrar}
                aria-label="Clique no ponto que deve ficar no centro"
                data-previa-foco
                className="relative block aspect-square w-full cursor-crosshair overflow-hidden rounded-2xl bg-slate-200"
              >
                <img ref={imagemDaPrevia} src={urlDaFotoDoSite(atual.caminho)} alt="" draggable={false} className="h-full w-full" style={estiloDoEnquadramento(atual)} />
              </button>
              <p className="text-xs text-slate-500">Clique no ponto que deve ficar no centro. É assim que a foto aparece no site.</p>
              <label className="block space-y-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Zoom: {atual.zoom.toFixed(2).replace(".", ",")}×</span>
                <input
                  type="range"
                  min={ZOOM_MINIMO}
                  max={ZOOM_MAXIMO}
                  step={0.05}
                  value={atual.zoom}
                  onChange={(evento) => {
                    const imagem = { largura: imagemDaPrevia.current?.naturalWidth ?? 0, altura: imagemDaPrevia.current?.naturalHeight ?? 0 };
                    alterar(atual.id, enquadramentoComZoom(Number(evento.target.value), imagem, atual));
                  }}
                  className="w-full accent-[#0f9f9a]"
                />
              </label>
              <button
                type="button"
                onClick={() => alterar(atual.id, { focoX: 50, focoY: 50, zoom: 1 })}
                className="rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Restaurar enquadramento
              </button>
              <label className="block space-y-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Texto alternativo</span>
                <input
                  value={atual.textoAlternativo}
                  maxLength={160}
                  onChange={(evento) => alterar(atual.id, { textoAlternativo: evento.target.value })}
                  placeholder="O que a foto mostra"
                  className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-[#0f9f9a] focus:ring-4 focus:ring-[#dff8f6]"
                />
              </label>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
