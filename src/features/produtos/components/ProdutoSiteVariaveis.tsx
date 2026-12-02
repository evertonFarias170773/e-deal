"use client";

/**
 * Acessorios fixos do site: cada grupo ligado ao produto, com Obrigatorio e
 * Multipla escolha (os do vinculo, que o orcamento tambem usa), as opcoes para
 * marcar (escolha unica troca a marcada) e, para cada marcada, a foto e a ordem.
 */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ChevronDown, ImagePlus, X } from "lucide-react";
import { TAMANHO_MAXIMO_FOTO_MB, TIPOS_DE_IMAGEM, urlDaFotoDoSite } from "@/features/produtos/services/produto-site.service";
import {
  alternarOpcao,
  marcarOpcao,
  moverOpcao,
  opcoesDoGrupoNoSite,
  type GrupoDoVibe,
  type OpcaoDoVibe,
  type OpcaoNoSite,
  type VariaveisDoSite
} from "@/features/produtos/lib/site-variaveis";
import { formatWeightFromGrams } from "@/lib/formatters/weight";

export function ProdutoSiteVariaveis({
  variaveis: { tem, lista },
  grupos,
  preco,
  formatarPreco,
  onMudar,
  onMudarRegra,
  onFotoRecusada
}: {
  variaveis: VariaveisDoSite;
  grupos: GrupoDoVibe[];
  /** Unitario do site, para mostrar o preco com a opcao. */
  preco: number;
  formatarPreco: (valor: number) => string;
  onMudar: (novas: VariaveisDoSite) => void;
  onMudarRegra: (idVariacao: number, mudanca: Partial<Pick<GrupoDoVibe, "obrigatorio" | "multiplo">>) => void;
  onFotoRecusada: (mensagem: string) => void;
}) {
  const [abertos, setAbertos] = useState<number[]>([]);
  const mudarLista = (nova: OpcaoNoSite[]) => onMudar({ tem, lista: nova });
  const mudarOpcao = (idOpcao: number, mudanca: Partial<OpcaoNoSite>) =>
    mudarLista(lista.map((item) => (item.idOpcao === idOpcao ? { ...item, ...mudanca } : item)));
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

  if (!tem) {
    return lista.length ? <p className="text-sm text-slate-500">As opções já marcadas ficam guardadas.</p> : null;
  }
  if (!grupos.length) {
    return <p className="text-sm text-slate-500">Este produto não tem grupos. Vincule uma variação na aba Cadastro, ou marque Não.</p>;
  }

  return (
    <div className="space-y-4" data-variaveis-site>
      <p className="rounded-2xl border border-orange-200 bg-orange-50 px-4 py-3 text-sm text-orange-800">
        Mudar Obrigatório ou Múltipla escolha: <strong>Vale também para o orçamento.</strong>
      </p>
      {grupos.map((grupo) => {
        const doGrupo = opcoesDoGrupoNoSite(lista, grupo);
        const aberto = abertos.includes(grupo.idVariacao);
        return (
          <section key={grupo.idVariacao} aria-label={grupo.nome} className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4" data-grupo-no-site>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <h3 className="min-w-40 flex-1 text-sm font-semibold text-slate-950">{grupo.nome}</h3>
              <Caixa rotulo="Obrigatório" marcada={grupo.obrigatorio} onChange={(obrigatorio) => onMudarRegra(grupo.idVariacao, { obrigatorio })} />
              <Caixa rotulo="Múltipla escolha" marcada={grupo.multiplo} onChange={(multiplo) => onMudarRegra(grupo.idVariacao, { multiplo })} />
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white">
              <button
                type="button"
                aria-expanded={aberto}
                onClick={() => setAbertos(aberto ? abertos.filter((id) => id !== grupo.idVariacao) : [...abertos, grupo.idVariacao])}
                className="flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left text-sm text-slate-900 outline-none transition hover:bg-slate-50 focus-visible:ring-4 focus-visible:ring-[#dff8f6]"
              >
                <span>
                  <span className="font-semibold">Opções</span>
                  <span className="text-slate-500">{` · ${doGrupo.length} de ${grupo.opcoes.length} no site`}</span>
                </span>
                <ChevronDown className={`h-4 w-4 shrink-0 text-slate-500 transition ${aberto ? "rotate-180" : ""}`} />
              </button>
              {aberto ? (
                <div className="grid gap-x-6 border-t border-slate-200 p-3 md:grid-cols-2" data-opcoes-do-vibe>
                  {grupo.opcoes.map((opcao) => (
                    <label key={opcao.id} className="flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2 text-sm hover:bg-slate-50">
                      <input
                        type="checkbox"
                        checked={lista.some((item) => item.idOpcao === opcao.id)}
                        onChange={() => mudarLista(marcarOpcao(lista, grupo, opcao.id))}
                        className="h-4 w-4 shrink-0 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                      />
                      <span className="min-w-0 flex-1 text-slate-900">{opcao.nome}</span>
                      <span className="shrink-0 whitespace-nowrap text-slate-500">{precoEPeso(opcao)}</span>
                    </label>
                  ))}
                  {!grupo.opcoes.length ? <p className="text-xs text-slate-500">Nenhuma opção ativa neste grupo.</p> : null}
                </div>
              ) : null}
            </div>
            {doGrupo.length ? (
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
            ) : null}
          </section>
        );
      })}
      {foraDoOrcamento > 0 ? (
        <p className="text-sm text-slate-500">
          {foraDoOrcamento === 1
            ? "1 opção marcada está inativa ou desligada do produto e não vai para o site."
            : `${foraDoOrcamento} opções marcadas estão inativas ou desligadas do produto e não vão para o site.`}
        </p>
      ) : null}
    </div>
  );
}

function Caixa({ rotulo, marcada, onChange }: { rotulo: string; marcada: boolean; onChange: (marcada: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-slate-700">
      <input
        type="checkbox"
        checked={marcada}
        onChange={(evento) => onChange(evento.target.checked)}
        className="h-4 w-4 shrink-0 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
      />
      {rotulo}
    </label>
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
