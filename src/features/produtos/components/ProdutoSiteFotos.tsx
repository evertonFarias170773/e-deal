"use client";

/**
 * Fotos do site: enviar, ordenar (arrastar ou setas), escolher a principal (a
 * primeira), enquadrar numa previa quadrada e vincular a uma opcao das
 * variacoes (o site troca a foto principal quando o cliente escolhe a opcao).
 * O envio e a exclusao valem na hora; ordem, enquadramento, texto e opcao vao
 * com o "Salvar site".
 */
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, GripVertical, ImagePlus, Pencil, Star, Trash2 } from "lucide-react";
import type { GrupoDoVibe } from "@/features/produtos/lib/site-variaveis";
import { StatusBadge } from "@/components/common/StatusBadge";
import { EnquadramentoDaFoto } from "@/features/produtos/components/EnquadramentoDaFoto";
import { TAMANHO_MAXIMO_FOTO_MB, urlDaFotoDoSite } from "@/features/produtos/services/produto-site.service";
import { estiloDoEnquadramento, moverItem, type FotoDoSite } from "@/features/produtos/lib/site-produto";

const botaoIcone =
  "rounded-xl border border-slate-200 bg-white p-2 text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40";

export function ProdutoSiteFotos({
  fotos,
  grupos,
  podeEnviar,
  enviando,
  onFotos,
  onEnviar,
  onExcluir
}: {
  fotos: FotoDoSite[];
  /** Grupos ligados ao produto (aba Cadastro), com as opcoes ativas. */
  grupos: GrupoDoVibe[];
  /** Falso enquanto os dados do site nunca foram salvos. */
  podeEnviar: boolean;
  enviando: boolean;
  onFotos: (fotos: FotoDoSite[]) => void;
  onEnviar: (arquivos: File[]) => void;
  onExcluir: (foto: FotoDoSite) => void;
}) {
  const entrada = useRef<HTMLInputElement>(null);
  const [arrastada, setArrastada] = useState<number | null>(null);
  const [alvo, setAlvo] = useState<number | null>(null);
  const [selecionada, setSelecionada] = useState<string | null>(null);
  const [editando, setEditando] = useState<string | null>(null);
  const atual = fotos.find((foto) => foto.id === selecionada) ?? fotos[0] ?? null;

  function alterar(id: string, mudanca: Partial<FotoDoSite>) {
    onFotos(fotos.map((foto) => (foto.id === id ? { ...foto, ...mudanca } : foto)));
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
                className={`rounded-3xl border bg-white transition ${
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
                  className="relative block aspect-square w-full cursor-grab overflow-hidden rounded-t-3xl bg-slate-100"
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
                <div className="relative flex flex-wrap items-center gap-2 p-3">
                  <p className="w-full truncate text-xs text-slate-500" data-opcao-da-foto>
                    {foto.idOpcao === null ? (
                      "Sem opção"
                    ) : (
                      <>
                        Opção: <span className="font-semibold text-slate-800">{nomeDaOpcao(grupos, foto.idOpcao) ?? "fora do site (inativa ou desligada)"}</span>
                      </>
                    )}
                  </p>
                  {indice === 0 ? (
                    <StatusBadge status="PRINCIPAL" tone="success" />
                  ) : (
                    <button type="button" title="Tornar principal" aria-label="Tornar principal" onClick={() => onFotos(moverItem(fotos, indice, 0))} className={botaoIcone}>
                      <Star className="h-4 w-4" />
                    </button>
                  )}
                  <span className="ml-auto flex gap-2">
                    <button
                      type="button"
                      title="Vincular a uma opção"
                      aria-label="Vincular a uma opção"
                      aria-haspopup="menu"
                      aria-expanded={editando === foto.id}
                      onClick={() => setEditando(editando === foto.id ? null : foto.id)}
                      className={botaoIcone}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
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
                  {editando === foto.id ? (
                    <MenuDaOpcao
                      grupos={grupos}
                      idOpcao={foto.idOpcao}
                      onEscolher={(idOpcao) => {
                        alterar(foto.id, { idOpcao });
                        setEditando(null);
                      }}
                      onFechar={() => setEditando(null)}
                    />
                  ) : null}
                </div>
              </li>
            ))}
          </ul>

          {atual ? (
            <div className="space-y-4 rounded-3xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-sm font-semibold text-slate-950">Enquadramento da foto {fotos.indexOf(atual) + 1}</p>
              <EnquadramentoDaFoto
                url={urlDaFotoDoSite(atual.caminho)}
                enquadramento={{ focoX: atual.focoX, focoY: atual.focoY, zoom: atual.zoom }}
                ajuda="Clique no ponto que deve ficar no centro. É assim que a foto aparece no site."
                onMudar={(enquadramento) => alterar(atual.id, enquadramento)}
              />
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

function nomeDaOpcao(grupos: readonly GrupoDoVibe[], idOpcao: number): string | null {
  for (const grupo of grupos) {
    const opcao = grupo.opcoes.find((item) => item.id === idOpcao);
    if (opcao) return opcao.nome;
  }
  return null;
}

/** Lista das opcoes dos grupos ligados ao produto, mais "Nenhuma". Fecha com Esc ou clique fora. */
function MenuDaOpcao({
  grupos,
  idOpcao,
  onEscolher,
  onFechar
}: {
  grupos: GrupoDoVibe[];
  idOpcao: number | null;
  onEscolher: (idOpcao: number | null) => void;
  onFechar: () => void;
}) {
  const caixa = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const fora = (evento: MouseEvent) => {
      if (caixa.current && !caixa.current.contains(evento.target as Node)) onFechar();
    };
    const tecla = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") onFechar();
    };
    document.addEventListener("mousedown", fora);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("mousedown", fora);
      document.removeEventListener("keydown", tecla);
    };
  }, [onFechar]);
  const guardada = idOpcao !== null && nomeDaOpcao(grupos, idOpcao) === null;

  const item = (valor: number | null, texto: string, chave: string) => (
    <button
      key={chave}
      type="button"
      role="menuitemradio"
      aria-checked={idOpcao === valor}
      onClick={() => onEscolher(valor)}
      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-slate-900 hover:bg-slate-50"
    >
      <Check className={`h-4 w-4 shrink-0 text-teal-600 ${idOpcao === valor ? "" : "invisible"}`} />
      <span className="min-w-0 flex-1">{texto}</span>
    </button>
  );

  return (
    <div
      ref={caixa}
      role="menu"
      aria-label="Opção da foto"
      className="absolute left-2 right-2 top-full z-20 mt-1 max-h-80 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-lg"
      data-menu-opcao-da-foto
    >
      {item(null, "Nenhuma", "nenhuma")}
      {guardada ? item(idOpcao, "Opção guardada, fora do site (inativa ou desligada)", "guardada") : null}
      {grupos.map((grupo) =>
        grupo.opcoes.length ? (
          <div key={grupo.idVariacao} role="group" aria-label={grupo.nome} className="mt-1 border-t border-slate-100 pt-1">
            <p className="px-3 py-1 text-xs font-semibold uppercase tracking-wide text-slate-500">{grupo.nome}</p>
            {grupo.opcoes.map((opcao) => item(opcao.id, opcao.nome, String(opcao.id)))}
          </div>
        ) : null
      )}
      {!grupos.some((grupo) => grupo.opcoes.length) ? (
        <p className="px-3 py-2 text-xs text-slate-500">Este produto não tem variações ligadas na aba Cadastro.</p>
      ) : null}
    </div>
  );
}
