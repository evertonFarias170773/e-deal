"use client";

/**
 * Categorias (30/11/2026): unico lugar para criar e editar categoria, no Vibe e
 * no site. Ordem, ocultar, mostrar e excluir valem na hora; o resto, no "Salvar
 * categoria". So exclui categoria sem produto.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { AlertTriangle, ArrowDown, ArrowUp, Eye, EyeOff, GripVertical, ImagePlus, Plus, Trash2 } from "lucide-react";
import { useAppToast } from "@/components/common/AppToast";
import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import { ConfirmarAcaoModal } from "@/features/expedicao/components/ConfirmarAcaoModal";
import { EnquadramentoDaFoto } from "@/features/produtos/components/EnquadramentoDaFoto";
import {
  CATEGORIA_INTERNA,
  errosDaCategoria,
  FRASE_MAXIMA,
  limparNome,
  nomeRepetido,
  NOME_MAXIMO,
  PROPORCAO_DA_CAPA,
  type CategoriaDoSite,
  type ImagemDaCapa
} from "@/features/produtos/lib/site-categoria";
import { estiloDoEnquadramento, gerarSlug, moverItem, type Enquadramento } from "@/features/produtos/lib/site-produto";
import { TAMANHO_MAXIMO_FOTO_MB, TIPOS_DE_IMAGEM, urlDaFotoDoSite } from "@/features/produtos/services/produto-site.service";
import {
  carregarCategoriasDoSite,
  excluirCategoria,
  mudarVisibilidadeDaCategoria,
  salvarCategoriaDoSite,
  salvarOrdemDasCategorias
} from "@/features/produtos/services/site-categorias.service";

const campo =
  "w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-[#0f9f9a] focus:ring-4 focus:ring-[#dff8f6] disabled:bg-slate-100 disabled:text-slate-500";
const botaoIcone =
  "rounded-xl border border-slate-200 bg-white p-2 text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40";
const CENTRO: Enquadramento = { focoX: 50, focoY: 50, zoom: 1 };

type Rascunho = {
  nova: boolean;
  slug: string;
  nome: string;
  frase: string;
  arquivo: File | null;
  previa: string | null;
  retirarCapa: boolean;
  enquadramento: Enquadramento;
};

function rascunhoDe(categoria: CategoriaDoSite | null): Rascunho {
  const { focoX, focoY, zoom } = categoria?.capa ?? CENTRO;
  return {
    nova: !categoria,
    slug: categoria?.slug ?? "",
    nome: categoria?.nome ?? "",
    frase: categoria?.frase ?? "",
    arquivo: null,
    previa: null,
    retirarCapa: false,
    enquadramento: { focoX, focoY, zoom }
  };
}

const contarProdutos = (total: number) => (total === 1 ? "1 produto" : `${total} produtos`);
const ehInterna = (categoria: { slug: string }) => categoria.slug === CATEGORIA_INTERNA;

export function SiteCategoriasPage() {
  const { showToast } = useAppToast();
  const [categorias, setCategorias] = useState<CategoriaDoSite[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erroCarga, setErroCarga] = useState<string | null>(null);
  const [rascunho, setRascunho] = useState<Rascunho | null>(null);
  const [pendente, setPendente] = useState(false);
  const [gravando, setGravando] = useState(false);
  const [erros, setErros] = useState<string[]>([]);
  const [arrastada, setArrastada] = useState<number | null>(null);
  const [alvo, setAlvo] = useState<number | null>(null);
  /** Quem a pessoa quis abrir com alteracao pendente; `categoria: null` = nova. */
  const [trocaPedida, setTrocaPedida] = useState<{ categoria: CategoriaDoSite | null } | null>(null);
  const [exclusaoPedida, setExclusaoPedida] = useState<CategoriaDoSite | null>(null);
  const entrada = useRef<HTMLInputElement>(null);

  const carregar = useCallback(async () => {
    try {
      const lidas = await carregarCategoriasDoSite();
      setCategorias(lidas);
      setErroCarga(null);
      return lidas;
    } catch (erro) {
      setErroCarga(erro instanceof Error ? erro.message : "Não foi possível ler as categorias.");
      return null;
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void carregar();
  }, [carregar]);

  const previa = rascunho?.previa ?? null;
  useEffect(() => {
    if (!previa) return;
    return () => URL.revokeObjectURL(previa);
  }, [previa]);

  const atual = rascunho && !rascunho.nova ? (categorias.find((categoria) => categoria.slug === rascunho.slug) ?? null) : null;
  const capaGravada = rascunho?.retirarCapa ? null : (atual?.capa ?? null);
  const urlDaCapa = previa ?? (capaGravada ? urlDaFotoDoSite(capaGravada.caminho) : null);

  function abrir(categoria: CategoriaDoSite | null) {
    setRascunho(rascunhoDe(categoria));
    setPendente(false);
    setErros([]);
  }

  function pedirAbertura(categoria: CategoriaDoSite | null) {
    if (gravando) return;
    if (pendente) setTrocaPedida({ categoria });
    else abrir(categoria);
  }

  function mudar(mudanca: Partial<Rascunho>) {
    setRascunho((valor) => (valor ? { ...valor, ...mudanca } : valor));
    setPendente(true);
    setErros([]);
  }

  async function ordenar(de: number, para: number) {
    if (gravando || de === para || para < 0 || para >= categorias.length) return;
    const nova = moverItem(categorias, de, para);
    setCategorias(nova);
    setGravando(true);
    const resultado = await salvarOrdemDasCategorias(nova);
    if (!resultado.ok) showToast({ type: "error", title: "Ordem não salva", description: resultado.mensagem });
    await carregar();
    setGravando(false);
  }

  async function alternarVisivel(categoria: CategoriaDoSite) {
    if (gravando) return;
    setGravando(true);
    const visivel = !categoria.visivel;
    const resultado = await mudarVisibilidadeDaCategoria(categoria.slug, visivel);
    if (resultado.ok) {
      showToast({ type: "success", title: visivel ? "Categoria visível no site" : "Categoria oculta no site", description: visivel ? categoria.nome : `${categoria.nome}: os produtos dela saem do site. No Vibe nada muda.` });
      await carregar();
    } else {
      showToast({ type: "error", title: "Não foi possível mudar a categoria", description: resultado.mensagem });
    }
    setGravando(false);
  }

  async function confirmarExclusao() {
    if (!exclusaoPedida || gravando) return;
    const categoria = exclusaoPedida;
    if (categoria.noVibe) {
      setExclusaoPedida(null);
      await alternarVisivel(categoria);
      return;
    }
    setGravando(true);
    const resultado = await excluirCategoria(categoria);
    setExclusaoPedida(null);
    if (resultado.ok) {
      if (rascunho?.slug === categoria.slug && !rascunho.nova) {
        setRascunho(null);
        setPendente(false);
      }
      showToast({ type: resultado.aviso ? "warning" : "success", title: "Categoria excluída", description: resultado.aviso ?? categoria.nome });
    } else {
      showToast({ type: "error", title: "Categoria não excluída", description: resultado.mensagem });
    }
    await carregar();
    setGravando(false);
  }

  function pedirExclusao(categoria: CategoriaDoSite) {
    if (gravando) return;
    if (categoria.noVibe && !categoria.visivel) {
      showToast({
        type: "warning",
        title: "Categoria com produtos não é excluída",
        description: `${categoria.nome} tem ${contarProdutos(categoria.noVibe)} no Vibe e já está oculta no site.`
      });
      return;
    }
    setExclusaoPedida(categoria);
  }

  function escolherCapa(arquivo: File) {
    if (!TIPOS_DE_IMAGEM.includes(arquivo.type) || arquivo.size > TAMANHO_MAXIMO_FOTO_MB * 1024 * 1024) {
      showToast({ type: "error", title: "Capa não aceita", description: `Use JPG, PNG ou WEBP de até ${TAMANHO_MAXIMO_FOTO_MB} MB.` });
      return;
    }
    mudar({ arquivo, previa: URL.createObjectURL(arquivo), retirarCapa: false, enquadramento: CENTRO });
  }

  async function salvar() {
    if (!rascunho || gravando) return;
    const igual = nomeRepetido(rascunho.nome, rascunho.nova ? null : rascunho.slug, categorias);
    const encontrados = [...errosDaCategoria(rascunho), ...(igual ? [`Já existe a categoria ${igual.nome}.`] : [])];
    setErros(encontrados);
    if (encontrados.length) {
      showToast({ type: "error", title: "Não foi possível salvar a categoria", description: encontrados[0] });
      return;
    }
    setGravando(true);
    const resultado = await salvarCategoriaDoSite(
      {
        slug: rascunho.slug,
        nome: limparNome(rascunho.nome),
        frase: rascunho.frase,
        capaGravada: atual?.capa ?? null,
        arquivo: rascunho.arquivo,
        retirarCapa: rascunho.retirarCapa,
        enquadramento: rascunho.enquadramento,
        ordem: Math.max(0, ...categorias.filter((categoria) => !ehInterna(categoria)).map((categoria) => categoria.ordem)) + 1
      },
      rascunho.nova
    );
    if (!resultado.ok) {
      setGravando(false);
      setErros([resultado.mensagem]);
      showToast({ type: "error", title: "Não foi possível salvar a categoria", description: resultado.mensagem });
      return;
    }
    const lidas = await carregar();
    abrir(lidas?.find((categoria) => categoria.slug === rascunho.slug) ?? null);
    if (!lidas) setRascunho(null);
    setGravando(false);
    showToast({
      type: resultado.aviso ? "warning" : "success",
      title: "Categoria salva",
      description: resultado.aviso ?? (rascunho.nova ? "Ela já vale no Vibe e nasce oculta no site: clique em Mostrar no site quando estiver pronta." : rascunho.nome)
    });
  }

  return (
    <div className="space-y-6 pb-20" data-categorias-site>
      <PageHeader
        title="Categorias"
        subtitle="Categorias dos produtos, no Vibe e no site. Ocultar no site não tira a categoria do Vibe."
        context="Produtos / Categorias"
        action={
          <button
            type="button"
            onClick={() => pedirAbertura(null)}
            disabled={carregando || Boolean(erroCarga)}
            className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-60"
          >
            <Plus className="h-4 w-4" />
            Nova categoria
          </button>
        }
      />

      {carregando ? (
        <div className="h-72 animate-pulse rounded-3xl border border-slate-200 bg-white" />
      ) : erroCarga ? (
        <section className="rounded-3xl border border-red-200 bg-red-50 p-6 text-red-800">
          <h2 className="text-lg font-semibold">Categorias não carregadas</h2>
          <p className="mt-2 text-sm">{erroCarga}</p>
          <button
            type="button"
            onClick={() => {
              setCarregando(true);
              void carregar();
            }}
            className="mt-4 rounded-2xl bg-[#0b2f4a] px-4 py-2.5 text-sm font-semibold text-white"
          >
            Tentar de novo
          </button>
        </section>
      ) : (
        <div className="grid items-start gap-6 xl:grid-cols-[1fr_400px]">
          <section className="rounded-3xl border border-[#d7e5e8] bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-950">Categorias, na ordem</h2>
            <p className="mb-5 mt-1 text-sm text-slate-500">Arraste para ordenar e clique para editar. Ordem, ocultar, mostrar e excluir valem na hora.</p>
            <ol className="space-y-3" data-lista-categorias>
              {categorias.map((categoria, indice) => (
                <li
                  key={categoria.slug}
                  draggable={!gravando}
                  onDragStart={(evento) => {
                    evento.dataTransfer.effectAllowed = "move";
                    evento.dataTransfer.setData("text/plain", categoria.slug);
                    setArrastada(indice);
                  }}
                  onDragOver={(evento) => {
                    if (arrastada === null) return;
                    evento.preventDefault();
                    setAlvo(indice);
                  }}
                  onDrop={(evento) => {
                    evento.preventDefault();
                    if (arrastada !== null) void ordenar(arrastada, indice);
                    setArrastada(null);
                    setAlvo(null);
                  }}
                  onDragEnd={() => {
                    setArrastada(null);
                    setAlvo(null);
                  }}
                  className={`flex flex-wrap items-center gap-3 rounded-2xl border bg-white p-3 transition sm:flex-nowrap ${
                    alvo === indice && arrastada !== indice
                      ? "border-[#0f9f9a] ring-4 ring-[#dff8f6]"
                      : atual?.slug === categoria.slug
                        ? "border-[#0f9f9a]"
                        : "border-slate-200"
                  } ${arrastada === indice ? "opacity-50" : ""}`}
                >
                  <GripVertical className="h-5 w-5 shrink-0 cursor-grab text-slate-400" />
                  <QuadroDaCapa capa={categoria.capa ?? categoria.capaSugerida} className="w-20 shrink-0 rounded-xl" />
                  <button type="button" onClick={() => pedirAbertura(categoria)} className="min-w-0 flex-1 text-left">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-950">{categoria.nome}</span>
                      <StatusBadge
                        status={ehInterna(categoria) ? "SÓ NO VIBE" : categoria.visivel ? "VISÍVEL NO SITE" : "OCULTA NO SITE"}
                        tone={ehInterna(categoria) ? "info" : categoria.visivel ? "success" : "neutral"}
                      />
                    </span>
                    <span className="block truncate text-sm text-slate-600">{categoria.frase}</span>
                    <span className="block text-xs text-slate-500">
                      {categoria.noVibe} no Vibe · {categoria.noSite} no site
                      {ehInterna(categoria)
                        ? ""
                        : ` · /${categoria.slug} · ${categoria.capa ? "capa própria" : categoria.capaSugerida ? "capa do produto" : "sem capa"}`}
                    </span>
                  </button>
                  <span className="flex w-full shrink-0 justify-end gap-2 sm:w-auto">
                    <button type="button" title="Subir" aria-label={`Subir ${categoria.nome}`} disabled={gravando || indice === 0} onClick={() => void ordenar(indice, indice - 1)} className={botaoIcone}>
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      title="Descer"
                      aria-label={`Descer ${categoria.nome}`}
                      disabled={gravando || indice === categorias.length - 1}
                      onClick={() => void ordenar(indice, indice + 1)}
                      className={botaoIcone}
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    {ehInterna(categoria) ? null : (
                      <>
                        <button
                          type="button"
                          title={categoria.visivel ? "Ocultar no site" : "Mostrar no site"}
                          aria-label={`${categoria.visivel ? "Ocultar no site" : "Mostrar no site"}: ${categoria.nome}`}
                          disabled={gravando}
                          onClick={() => void alternarVisivel(categoria)}
                          className={botaoIcone}
                        >
                          {categoria.visivel ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                        <button type="button" title="Excluir" aria-label={`Excluir ${categoria.nome}`} disabled={gravando} onClick={() => pedirExclusao(categoria)} className={botaoIcone}>
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </>
                    )}
                  </span>
                </li>
              ))}
              {!categorias.length ? <li className="text-sm text-slate-500">Nenhuma categoria cadastrada.</li> : null}
            </ol>
          </section>

          <section className="space-y-5 rounded-3xl border border-[#d7e5e8] bg-white p-5 shadow-sm" data-editor-categoria>
            {!rascunho ? (
              <p className="text-sm text-slate-500">Clique numa categoria para editar, ou em Nova categoria.</p>
            ) : (
              <>
                <h2 className="text-lg font-semibold text-slate-950">{rascunho.nova ? "Nova categoria" : `Editar ${atual?.nome ?? rascunho.nome}`}</h2>
                {erros.length ? (
                  <div className="flex gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800" role="alert">
                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
                    <ul className="space-y-1 text-sm">
                      {erros.map((erro) => (
                        <li key={erro}>{erro}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                <Campo rotulo="Nome *">
                  <input
                    value={rascunho.nome}
                    maxLength={NOME_MAXIMO}
                    disabled={gravando || ehInterna(rascunho)}
                    onChange={(evento) => {
                      const nome = evento.target.value;
                      const acompanha = rascunho.nova && rascunho.slug === gerarSlug(rascunho.nome);
                      mudar({ nome, ...(acompanha ? { slug: gerarSlug(nome) } : {}) });
                    }}
                    className={campo}
                  />
                  <Ajuda>
                    {ehInterna(rascunho) ? "O nome desta categoria não muda: ela é de uso interno." : "É a categoria do cadastro: mudar aqui muda em todos os produtos dela."}
                  </Ajuda>
                </Campo>
                <Campo rotulo="Frase curta *">
                  <input value={rascunho.frase} maxLength={FRASE_MAXIMA} disabled={gravando} onChange={(evento) => mudar({ frase: evento.target.value })} className={campo} />
                  <Ajuda>{ehInterna(rascunho) ? "Só no Vibe: não aparece no site." : "Aparece no menu e na Loja do site."}</Ajuda>
                </Campo>
                <Campo rotulo="Endereço (slug) *">
                  <input value={rascunho.slug} disabled={!rascunho.nova || gravando} onChange={(evento) => mudar({ slug: evento.target.value })} className={campo} />
                  <Ajuda>
                    {rascunho.nova ? "Só letras minúsculas sem acento, números e hífen. Não muda depois de salvar." : "Não muda: é o endereço da página no site."}
                  </Ajuda>
                </Campo>

                {ehInterna(rascunho) ? null : (
                <div className="space-y-4 rounded-3xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-sm font-semibold text-slate-950">Capa</p>
                  <input
                    ref={entrada}
                    type="file"
                    accept={TIPOS_DE_IMAGEM.join(",")}
                    className="hidden"
                    onChange={(evento) => {
                      const arquivo = evento.target.files?.[0];
                      evento.target.value = "";
                      if (arquivo) escolherCapa(arquivo);
                    }}
                  />
                  {urlDaCapa ? (
                    <EnquadramentoDaFoto
                      url={urlDaCapa}
                      enquadramento={rascunho.enquadramento}
                      proporcao={PROPORCAO_DA_CAPA}
                      ajuda="Clique no ponto que deve ficar no centro. É assim que a capa aparece na página inicial do site."
                      onMudar={(enquadramento) => mudar({ enquadramento })}
                    />
                  ) : (
                    <>
                      <QuadroDaCapa capa={atual?.capaSugerida ?? null} className="w-full rounded-2xl" />
                      <p className="text-xs text-slate-500">
                        {atual?.capaSugerida
                          ? "Sem capa própria: o site usa a primeira foto do primeiro destaque."
                          : "Sem capa própria e sem produto visível com foto: o site fica sem capa."}
                      </p>
                    </>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={gravando}
                      onClick={() => entrada.current?.click()}
                      className="inline-flex items-center gap-2 rounded-2xl border border-[#d7e5e8] bg-white px-4 py-2 text-sm font-semibold text-[#0b2f4a] hover:bg-[#f3f7f8] disabled:opacity-60"
                    >
                      <ImagePlus className="h-4 w-4" />
                      {urlDaCapa ? "Trocar capa" : "Enviar capa"}
                    </button>
                    {urlDaCapa ? (
                      <button
                        type="button"
                        disabled={gravando}
                        onClick={() => mudar({ arquivo: null, previa: null, retirarCapa: true, enquadramento: CENTRO })}
                        className="rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                      >
                        Usar foto do produto
                      </button>
                    ) : null}
                  </div>
                  <p className="text-xs text-slate-500">JPG, PNG ou WEBP, até {TAMANHO_MAXIMO_FOTO_MB} MB. A capa só vai para o site ao salvar.</p>
                </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-slate-700">{pendente ? "Alterações não salvas" : rascunho.nova ? "Ainda não cadastrada" : "Salvo"}</p>
                  <button type="button" onClick={() => void salvar()} disabled={gravando} className="rounded-2xl bg-[#0b2f4a] px-5 py-3 text-sm font-semibold text-white disabled:opacity-60">
                    {gravando ? "Salvando..." : "Salvar categoria"}
                  </button>
                </div>
              </>
            )}
          </section>
        </div>
      )}

      {exclusaoPedida ? (
        <ConfirmarAcaoModal
          titulo={exclusaoPedida.noVibe ? "Categoria com produtos não é excluída" : "Excluir categoria"}
          descricao={
            exclusaoPedida.noVibe
              ? `${exclusaoPedida.nome} tem ${contarProdutos(exclusaoPedida.noVibe)} no Vibe. Você pode ocultá-la no site: no Vibe nada muda.`
              : `${exclusaoPedida.nome} não tem produtos. Excluir não pode ser desfeito.`
          }
          rotuloConfirmar={exclusaoPedida.noVibe ? "Ocultar no site" : "Excluir"}
          salvando={gravando}
          onConfirmar={() => void confirmarExclusao()}
          onClose={() => setExclusaoPedida(null)}
        />
      ) : null}

      {trocaPedida ? (
        <ConfirmarAcaoModal
          titulo="Descartar alterações"
          descricao="A categoria aberta tem alterações não salvas. Elas serão perdidas."
          rotuloConfirmar="Descartar"
          salvando={false}
          onConfirmar={() => {
            abrir(trocaPedida.categoria);
            setTrocaPedida(null);
          }}
          onClose={() => setTrocaPedida(null)}
        />
      ) : null}
    </div>
  );
}

function QuadroDaCapa({ capa, className }: { capa: ImagemDaCapa | null; className: string }) {
  return (
    <span className={`relative block overflow-hidden bg-slate-200 ${className}`} style={{ aspectRatio: PROPORCAO_DA_CAPA }}>
      {capa ? (
        <img src={urlDaFotoDoSite(capa.caminho)} alt="" draggable={false} className="absolute inset-0 h-full w-full" style={estiloDoEnquadramento(capa)} />
      ) : null}
    </span>
  );
}

function Campo({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <label className="block space-y-2">
      <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{rotulo}</span>
      {children}
    </label>
  );
}

function Ajuda({ children }: { children: ReactNode }) {
  return <span className="block text-[11px] text-slate-500">{children}</span>;
}
