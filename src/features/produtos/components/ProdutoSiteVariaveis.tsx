"use client";

/**
 * Variaveis do site que mudam o preco: Sim/Nao, lista de variaveis e os valores
 * de cada uma. Tudo vai com o "Salvar site", inclusive as fotos.
 */
import { useEffect, useMemo, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ImagePlus, Plus, Trash2, X } from "lucide-react";
import { TAMANHO_MAXIMO_FOTO_MB, TIPOS_DE_IMAGEM, urlDaFotoDoSite } from "@/features/produtos/services/produto-site.service";
import {
  lerAcrescimo,
  NOME_MAXIMO,
  novaVariavel,
  novoValor,
  type ValorDaVariavel,
  type VariaveisDoSite,
  type VariavelDoSite
} from "@/features/produtos/lib/site-variaveis";
import { moverItem } from "@/features/produtos/lib/site-produto";

const campo =
  "w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-[#0f9f9a] focus:ring-4 focus:ring-[#dff8f6]";
const botaoTexto =
  "inline-flex items-center gap-2 rounded-2xl border border-[#d7e5e8] bg-white px-4 py-2.5 text-sm font-semibold text-[#0b2f4a] transition hover:bg-[#f3f7f8]";

export function ProdutoSiteVariaveis({
  variaveis: { tem, lista },
  preco,
  formatarPreco,
  onMudar,
  onFotoRecusada
}: {
  variaveis: VariaveisDoSite;
  /** Unitario do site, para mostrar o preco com o acrescimo. */
  preco: number;
  formatarPreco: (valor: number) => string;
  onMudar: (novas: VariaveisDoSite) => void;
  onFotoRecusada: (mensagem: string) => void;
}) {
  const mudarLista = (nova: VariavelDoSite[]) => onMudar({ tem, lista: nova });
  const mudarVariavel = (id: string, mudanca: Partial<VariavelDoSite>) =>
    mudarLista(lista.map((variavel) => (variavel.id === id ? { ...variavel, ...mudanca } : variavel)));
  const mudarValor = (variavel: VariavelDoSite, id: string, mudanca: Partial<ValorDaVariavel>) =>
    mudarVariavel(variavel.id, { valores: variavel.valores.map((valor) => (valor.id === id ? { ...valor, ...mudanca } : valor)) });

  function escolherFoto(variavel: VariavelDoSite, idValor: string, arquivo: File) {
    if (!TIPOS_DE_IMAGEM.includes(arquivo.type) || arquivo.size > TAMANHO_MAXIMO_FOTO_MB * 1024 * 1024) {
      onFotoRecusada(`${arquivo.name}: use JPG, PNG ou WEBP de até ${TAMANHO_MAXIMO_FOTO_MB} MB.`);
      return;
    }
    mudarValor(variavel, idValor, { arquivo });
  }

  return (
    <div className="space-y-5" data-variaveis-site>
      <div className="flex flex-wrap items-center gap-4" role="group" aria-label="Este produto tem variáveis que mudam o preço?">
        <p className="text-sm font-semibold text-slate-950">Este produto tem variáveis que mudam o preço?</p>
        <div className="inline-flex gap-1 rounded-2xl border border-[#d7e5e8] bg-white p-1">
          {[true, false].map((opcao) => (
            <button
              key={String(opcao)}
              type="button"
              aria-pressed={tem === opcao}
              onClick={() => onMudar({ tem: opcao, lista: opcao && !lista.length ? [novaVariavel()] : lista })}
              className={`rounded-xl px-5 py-2 text-sm font-semibold transition ${tem === opcao ? "bg-[#0b2f4a] text-white" : "text-slate-600 hover:bg-slate-50"}`}
            >
              {opcao ? "Sim" : "Não"}
            </button>
          ))}
        </div>
      </div>

      {!tem ? (
        <p className="text-sm text-slate-500">
          {lista.length ? "Sem variáveis no site. As que já foram salvas ficam guardadas." : "Sem variáveis no site."}
        </p>
      ) : (
        <>
          <p className="text-sm text-slate-500">
            No site, o cliente escolhe um valor de cada variável. Preço = quantidade × (preço do site + acréscimos) + valor fixo.
          </p>
          {lista.map((variavel, indice) => (
            <div key={variavel.id} className="space-y-4 rounded-3xl border border-slate-200 bg-slate-50 p-4" data-variavel>
              <div className="flex flex-wrap items-end gap-2 sm:flex-nowrap">
                <label className="block min-w-0 flex-1 basis-full space-y-2 sm:basis-auto">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Variável {indice + 1}</span>
                  <input
                    value={variavel.nome}
                    maxLength={NOME_MAXIMO}
                    placeholder="Ex.: Mosquete"
                    onChange={(evento) => mudarVariavel(variavel.id, { nome: evento.target.value })}
                    className={campo}
                  />
                </label>
                <Icone rotulo="Subir variável" desabilitado={indice === 0} onClick={() => mudarLista(moverItem(lista, indice, indice - 1))}>
                  <ArrowUp className="h-4 w-4" />
                </Icone>
                <Icone rotulo="Descer variável" desabilitado={indice === lista.length - 1} onClick={() => mudarLista(moverItem(lista, indice, indice + 1))}>
                  <ArrowDown className="h-4 w-4" />
                </Icone>
                <Icone rotulo="Excluir variável" perigo onClick={() => mudarLista(lista.filter((outra) => outra.id !== variavel.id))}>
                  <Trash2 className="h-4 w-4" />
                </Icone>
              </div>

              <ul className="space-y-3">
                {variavel.valores.map((valor, posicao) => {
                  const acrescimo = lerAcrescimo(valor.acrescimo);
                  return (
                    <li key={valor.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 lg:flex-nowrap" data-valor>
                      <FotoDoValor
                        valor={valor}
                        onEscolher={(arquivo) => escolherFoto(variavel, valor.id, arquivo)}
                        onRetirar={() => mudarValor(variavel, valor.id, { foto: null, arquivo: null })}
                      />
                      <input
                        value={valor.nome}
                        maxLength={NOME_MAXIMO}
                        aria-label={`Nome do valor ${posicao + 1}`}
                        placeholder="Ex.: Metal"
                        onChange={(evento) => mudarValor(variavel, valor.id, { nome: evento.target.value })}
                        className={`${campo} min-w-40 flex-1`}
                      />
                      <span className="w-full shrink-0 sm:w-56">
                        <span className="flex items-center gap-2">
                          <span className="shrink-0 whitespace-nowrap text-sm text-slate-500">+ R$</span>
                          <input
                            inputMode="decimal"
                            value={valor.acrescimo}
                            aria-label={`Acréscimo por unidade do valor ${posicao + 1}`}
                            placeholder="0,00"
                            onChange={(evento) => mudarValor(variavel, valor.id, { acrescimo: evento.target.value })}
                            className={campo}
                          />
                        </span>
                        <span className={`mt-1 block text-[11px] ${acrescimo === null ? "text-red-700" : "text-slate-500"}`}>
                          {acrescimo === null ? "Número inválido." : `Unitário: ${formatarPreco(preco + acrescimo)}`}
                        </span>
                      </span>
                      <span className="ml-auto flex shrink-0 gap-2">
                        <Icone
                          rotulo="Subir valor"
                          desabilitado={posicao === 0}
                          onClick={() => mudarVariavel(variavel.id, { valores: moverItem(variavel.valores, posicao, posicao - 1) })}
                        >
                          <ArrowUp className="h-4 w-4" />
                        </Icone>
                        <Icone
                          rotulo="Descer valor"
                          desabilitado={posicao === variavel.valores.length - 1}
                          onClick={() => mudarVariavel(variavel.id, { valores: moverItem(variavel.valores, posicao, posicao + 1) })}
                        >
                          <ArrowDown className="h-4 w-4" />
                        </Icone>
                        <Icone rotulo="Excluir valor" perigo onClick={() => mudarVariavel(variavel.id, { valores: variavel.valores.filter((outro) => outro.id !== valor.id) })}>
                          <Trash2 className="h-4 w-4" />
                        </Icone>
                      </span>
                    </li>
                  );
                })}
              </ul>
              <button type="button" onClick={() => mudarVariavel(variavel.id, { valores: [...variavel.valores, novoValor()] })} className={botaoTexto}>
                <Plus className="h-4 w-4" />
                Adicionar valor
              </button>
            </div>
          ))}
          <button type="button" onClick={() => mudarLista([...lista, novaVariavel()])} className={botaoTexto}>
            <Plus className="h-4 w-4" />
            Adicionar variável
          </button>
        </>
      )}
    </div>
  );
}

function FotoDoValor({ valor, onEscolher, onRetirar }: { valor: ValorDaVariavel; onEscolher: (arquivo: File) => void; onRetirar: () => void }) {
  const { arquivo } = valor;
  const previa = useMemo(() => (arquivo ? URL.createObjectURL(arquivo) : null), [arquivo]);
  useEffect(() => {
    if (!previa) return;
    return () => URL.revokeObjectURL(previa);
  }, [previa]);
  const url = previa ?? (valor.foto ? urlDaFotoDoSite(valor.foto) : null);

  return (
    <span className="relative block h-14 w-14 shrink-0">
      <label
        title={url ? "Trocar foto" : "Enviar foto (opcional)"}
        className="flex h-14 w-14 cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-50 text-slate-400 transition focus-within:ring-4 focus-within:ring-[#dff8f6] hover:bg-slate-100"
      >
        {url ? <img src={url} alt="" className="h-full w-full object-cover" /> : <ImagePlus className="h-5 w-5" />}
        <input
          type="file"
          aria-label={url ? "Trocar foto" : "Enviar foto"}
          accept={TIPOS_DE_IMAGEM.join(",")}
          className="sr-only"
          onChange={(evento) => {
            const escolhido = evento.target.files?.[0];
            evento.target.value = "";
            if (escolhido) onEscolher(escolhido);
          }}
        />
      </label>
      {url ? (
        <button
          type="button"
          title="Retirar foto"
          aria-label="Retirar foto"
          onClick={onRetirar}
          className="absolute -right-2 -top-2 rounded-full border border-slate-200 bg-white p-1 text-red-600 shadow-sm hover:bg-slate-50"
        >
          <X className="h-3 w-3" />
        </button>
      ) : null}
    </span>
  );
}

function Icone({
  rotulo,
  desabilitado,
  perigo,
  onClick,
  children
}: {
  rotulo: string;
  desabilitado?: boolean;
  perigo?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={rotulo}
      aria-label={rotulo}
      disabled={desabilitado}
      onClick={onClick}
      className={`rounded-xl border border-slate-200 bg-white p-2 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 ${perigo ? "text-red-600" : "text-slate-700"}`}
    >
      {children}
    </button>
  );
}
