"use client";

/**
 * Previa clicavel, zoom e restaurar. Usada nas fotos do produto (quadrado) e na
 * capa da categoria (4:3). Os numeros sao os que o site aplica.
 */
import { useRef, type MouseEvent } from "react";
import {
  enquadramentoComZoom,
  estiloDoEnquadramento,
  focoDoClique,
  ZOOM_MAXIMO,
  ZOOM_MINIMO,
  type Enquadramento
} from "@/features/produtos/lib/site-produto";

export function EnquadramentoDaFoto({
  url,
  enquadramento,
  proporcao = 1,
  ajuda,
  onMudar
}: {
  url: string;
  enquadramento: Enquadramento;
  /** Largura / altura do quadro em que o site mostra a foto. */
  proporcao?: number;
  ajuda: string;
  onMudar: (novo: Enquadramento) => void;
}) {
  const imagem = useRef<HTMLImageElement>(null);

  // Medida no sistema do quadro: num quadro 4:3 a largura "vale" 3/4.
  const medida = () => ({ largura: (imagem.current?.naturalWidth ?? 0) / proporcao, altura: imagem.current?.naturalHeight ?? 0 });

  function enquadrar(evento: MouseEvent<HTMLButtonElement>) {
    const caixa = evento.currentTarget.getBoundingClientRect();
    if (!caixa.width || !caixa.height) return;
    // Teclado (Enter/Espaco) dispara clique sem posicao: centraliza.
    if (evento.detail === 0) {
      onMudar({ ...enquadramento, focoX: 50, focoY: 50 });
      return;
    }
    const clique = { x: (evento.clientX - caixa.left) / caixa.width, y: (evento.clientY - caixa.top) / caixa.height };
    onMudar({ ...enquadramento, ...focoDoClique(clique, medida(), enquadramento) });
  }

  return (
    <>
      <button
        type="button"
        onClick={enquadrar}
        aria-label="Clique no ponto que deve ficar no centro"
        data-previa-foco
        style={{ aspectRatio: proporcao }}
        className="relative block w-full cursor-crosshair overflow-hidden rounded-2xl bg-slate-200"
      >
        <img ref={imagem} src={url} alt="" draggable={false} className="absolute inset-0 h-full w-full" style={estiloDoEnquadramento(enquadramento)} />
      </button>
      <p className="text-xs text-slate-500">{ajuda}</p>
      <label className="block space-y-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Zoom: {enquadramento.zoom.toFixed(2).replace(".", ",")}×</span>
        <input
          type="range"
          min={ZOOM_MINIMO}
          max={ZOOM_MAXIMO}
          step={0.05}
          value={enquadramento.zoom}
          onChange={(evento) => onMudar(enquadramentoComZoom(Number(evento.target.value), medida(), enquadramento))}
          className="w-full accent-[#0f9f9a]"
        />
      </label>
      <button
        type="button"
        onClick={() => onMudar({ focoX: 50, focoY: 50, zoom: 1 })}
        className="rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
      >
        Restaurar enquadramento
      </button>
    </>
  );
}
