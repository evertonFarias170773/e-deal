"use client";

/**
 * Variaveis do site que mudam o preco: Sim/Nao, as opcoes que o produto ja tem
 * no Vibe (so leitura) e, para cada opcao marcada, a foto e a ordem.
 */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ChevronDown, ImagePlus, X } from "lucide-react";
import { TAMANHO_MAXIMO_FOTO_MB, TIPOS_DE_IMAGEM, urlDaFotoDoSite } from "@/features/produtos/services/produto-site.service";
import {
  alternarOpcao,
  moverOpcao,
  opcoesDoGrupoNoSite,
  type GrupoDoVibe,
  type OpcaoDoVibe,
  type OpcaoNoSite,
  type VariaveisDoSite
} from "@/features/produtos/lib/site-variaveis";
import { formatWeightFromGrams } from "@/lib/formatters/weight";

const regraDoGrupo = (grupo: GrupoDoVibe) =>
  `${grupo.obrigatorio ? "Obrigatório" : "Opcional"} · ${grupo.multiplo ? "marca mais de um" : "escolha única"}`;

export function ProdutoSiteVariaveis({
  variaveis: { tem, lista },
  grupos,
  preco,
  formatarPreco,
  onMudar,
  onFotoRecusada
}: {
  variaveis: VariaveisDoSite;
  grupos: GrupoDoVibe[];
  /** Unitario do site, para mostrar o preco com a opcao. */
  preco: number;
  formatarPreco: (valor: number) => string;
  onMudar: (novas: VariaveisDoSite) => void;
  onFotoRecusada: (mensagem: string) => void;
}) {
  const [aberto, setAberto] = useState(false);
  const mudarLista = (nova: OpcaoNoSite[]) => onMudar({ tem, lista: nova });
  const mudarOpcao = (idOpcao: number, mudanca: Partial<OpcaoNoSite>) =>
    mudarLista(lista.map((item) => (item.idOpcao === idOpcao ? { ...item, ...mudanca } : item)));
  const total = grupos.reduce((soma, grupo) => soma + grupo.opcoes.length, 0);
  const marcadas = grupos.reduce((soma, grupo) => soma + opcoesDoGrupoNoSite(lista, grupo).length, 0);
  const foraDoOrcamento = lista.length - marcadas;
  const precoEPeso = (opcao: OpcaoDoVibe) => `+${formatarPreco(opcao.extra)} / ${formatWeightFromGrams(opcao.pesoG, { mode: "g" })}`;

  function escolherFoto(idOpcao: number, arquivo: File) {
    if (!TIPOS_DE_IMAGEM.includes(arquivo.type) || arquivo.size > TAMANHO_MAXIMO_FOTO_MB * 1024 * 1024) {
      onFotoRecusada(`${arquivo.name}: use JPG, PNG ou WEBP de até ${TAMANHO_MAXIMO_FOTO_MB} MB.`);
      return;
    }
    mudarOpcao(idOpcao, { arquivo });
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
              onClick={() => onMudar({ tem: opcao, lista })}
              className={`rounded-xl px-5 py-2 text-sm font-semibold transition ${tem === opcao ? "bg-[#0b2f4a] text-white" : "text-slate-600 hover:bg-slate-50"}`}
            >
              {opcao ? "Sim" : "Não"}
            </button>
          ))}
        </div>
      </div>

      {!tem ? (
        <p className="text-sm text-slate-500">
          {lista.length ? "Sem variáveis no site. As opções já salvas ficam guardadas." : "Sem variáveis no site."}
        </p>
      ) : !total ? (
        <p className="text-sm text-slate-500">Este produto não tem opções. Vincule uma variação ao produto, ou marque Não.</p>
      ) : (
        <>
          <div className="rounded-2xl border border-slate-200 bg-white">
            <button
              type="button"
              aria-expanded={aberto}
              onClick={() => setAberto(!aberto)}
              className="flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left text-sm text-slate-900 outline-none transition hover:bg-slate-50 focus-visible:ring-4 focus-visible:ring-[#dff8f6]"
            >
              <span>
                <span className="font-semibold">Opções do produto</span>
                <span className="text-slate-500">{` · ${marcadas} de ${total} no site`}</span>
              </span>
              <ChevronDown className={`h-4 w-4 shrink-0 text-slate-500 transition ${aberto ? "rotate-180" : ""}`} />
            </button>
            {aberto ? (
              <div className="max-h-[36rem] space-y-4 overflow-y-auto border-t border-slate-200 p-4" data-opcoes-do-vibe>
                {grupos.map((grupo) => (
                  <fieldset key={grupo.idVariacao}>
                    <legend className="text-sm font-semibold text-slate-950">
                      {grupo.nome} <span className="text-xs font-normal text-slate-500">{regraDoGrupo(grupo)}</span>
                    </legend>
                    <div className="mt-1 grid gap-x-6 md:grid-cols-2">
                      {grupo.opcoes.map((opcao) => (
                        <label key={opcao.id} className="flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2 text-sm hover:bg-slate-50">
                          <input
                            type="checkbox"
                            checked={lista.some((item) => item.idOpcao === opcao.id)}
                            onChange={() => mudarLista(alternarOpcao(lista, opcao.id))}
                            className="h-4 w-4 shrink-0 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                          />
                          <span className="min-w-0 flex-1 text-slate-900">{opcao.nome}</span>
                          <span className="shrink-0 whitespace-nowrap text-slate-500">{precoEPeso(opcao)}</span>
                        </label>
                      ))}
                    </div>
                    {!grupo.opcoes.length ? <p className="text-xs text-slate-500">Nenhuma opção ativa neste grupo.</p> : null}
                  </fieldset>
                ))}
              </div>
            ) : null}
          </div>

          {grupos.map((grupo) => {
            const doGrupo = opcoesDoGrupoNoSite(lista, grupo);
            if (!doGrupo.length) return null;
            return (
              <div key={grupo.idVariacao} className="space-y-3" data-grupo-no-site>
                <p className="text-sm font-semibold text-slate-950">
                  {grupo.nome} <span className="text-xs font-normal text-slate-500">{regraDoGrupo(grupo)}</span>
                </p>
                <ul className="space-y-2">
                  {doGrupo.map(({ opcao, noSite }, posicao) => (
                    <li key={opcao.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3" data-opcao-no-site>
                      <FotoDaOpcao
                        item={noSite}
                        onEscolher={(arquivo) => escolherFoto(opcao.id, arquivo)}
                        onRetirar={() => mudarOpcao(opcao.id, { foto: null, arquivo: null })}
                      />
                      <span className="min-w-40 flex-1">
                        <span className="block text-sm font-semibold text-slate-900">{opcao.nome}</span>
                        <span className="block text-xs text-slate-500">{`${precoEPeso(opcao)} · Unitário no site: ${formatarPreco(preco + opcao.extra)}`}</span>
                      </span>
                      <span className="ml-auto flex shrink-0 gap-2">
                        <Icone rotulo="Subir opção" desabilitado={posicao === 0} onClick={() => mudarLista(moverOpcao(lista, grupo, opcao.id, -1))}>
                          <ArrowUp className="h-4 w-4" />
                        </Icone>
                        <Icone
                          rotulo="Descer opção"
                          desabilitado={posicao === doGrupo.length - 1}
                          onClick={() => mudarLista(moverOpcao(lista, grupo, opcao.id, 1))}
                        >
                          <ArrowDown className="h-4 w-4" />
                        </Icone>
                        <Icone rotulo="Tirar do site" perigo onClick={() => mudarLista(alternarOpcao(lista, opcao.id))}>
                          <X className="h-4 w-4" />
                        </Icone>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
          {foraDoOrcamento > 0 ? (
            <p className="text-sm text-slate-500">
              {foraDoOrcamento === 1
                ? "1 opção marcada está inativa ou desligada do produto e não vai para o site."
                : `${foraDoOrcamento} opções marcadas estão inativas ou desligadas do produto e não vão para o site.`}
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}

function FotoDaOpcao({ item, onEscolher, onRetirar }: { item: OpcaoNoSite; onEscolher: (arquivo: File) => void; onRetirar: () => void }) {
  const { arquivo } = item;
  const previa = useMemo(() => (arquivo ? URL.createObjectURL(arquivo) : null), [arquivo]);
  useEffect(() => {
    if (!previa) return;
    return () => URL.revokeObjectURL(previa);
  }, [previa]);
  const url = previa ?? (item.foto ? urlDaFotoDoSite(item.foto) : null);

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
