"use client";

/**
 * Ficha tecnica do site: as linhas que o site mostra, ja com o valor atual, e as
 * linhas acrescentadas (nome, valor e ordem). Vale so para o site.
 */
import type { ReactNode } from "react";
import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { LINHAS_MAXIMAS, type FichaDoSite, type FichaPadrao, type LinhaDaFicha } from "@/features/produtos/lib/site-ficha";
import { moverItem } from "@/features/produtos/lib/site-produto";

const campo =
  "w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-[#0f9f9a] focus:ring-4 focus:ring-[#dff8f6]";

const LINHAS: { chave: keyof FichaPadrao; rotulo: string; fonte: string }[] = [
  { chave: "medida", rotulo: "Medida", fonte: "do cadastro" },
  { chave: "material", rotulo: "Material", fonte: "só do site" },
  { chave: "producao", rotulo: "Produção", fonte: "do cadastro" },
  { chave: "unidadeVenda", rotulo: "Venda por", fonte: "só do site" },
  { chave: "quantidadeMinima", rotulo: "Quantidade mínima", fonte: "do cadastro" }
];

export function ProdutoSiteFicha({ ficha, padrao, onMudar }: { ficha: FichaDoSite; padrao: FichaPadrao; onMudar: (ficha: FichaDoSite) => void }) {
  const mudarLinhas = (linhas: LinhaDaFicha[]) => onMudar({ ...ficha, linhas });
  const mudarLinha = (indice: number, mudanca: Partial<LinhaDaFicha>) =>
    mudarLinhas(ficha.linhas.map((linha, atual) => (atual === indice ? { ...linha, ...mudanca } : linha)));

  return (
    <div className="space-y-6" data-ficha-site>
      <div className="grid gap-4 md:grid-cols-2">
        {LINHAS.map(({ chave, rotulo, fonte }) => {
          const valor = ficha[chave].trim();
          const doPadrao = !valor || valor === padrao[chave];
          const ajuda =
            fonte === "só do site"
              ? padrao[chave]
                ? `Só do site. Vazio: "${padrao[chave]}".`
                : "Só do site. Vazio: a linha não aparece."
              : doPadrao
                ? padrao[chave]
                  ? `Valor do cadastro${chave === "quantidadeMinima" ? "; pode ser maior, nunca menor" : ""}.`
                  : "Sem valor no cadastro: a linha não aparece."
                : `Editado só para o site. Vazio: volta a "${padrao[chave]}"${chave === "quantidadeMinima" ? ", a menor aceita" : ""}.`;
          return (
            <label key={chave} className="block space-y-2" data-linha-fixa={chave}>
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{rotulo}</span>
              <input
                value={ficha[chave]}
                placeholder={padrao[chave]}
                inputMode={chave === "quantidadeMinima" ? "numeric" : undefined}
                onChange={(evento) => onMudar({ ...ficha, [chave]: evento.target.value })}
                className={campo}
              />
              <span className="block text-[11px] text-slate-500">{ajuda}</span>
            </label>
          );
        })}
      </div>

      <div className="space-y-3 border-t border-slate-200 pt-5">
        <p className="text-sm font-semibold text-slate-950">Linhas acrescentadas</p>
        <ol className="space-y-2" data-linhas-livres>
          {ficha.linhas.map((linha, indice) => (
            <li key={indice} className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-3">
              <input
                aria-label={`Nome da linha ${indice + 1}`}
                placeholder="Nome (ex.: Impressão)"
                value={linha.nome}
                maxLength={60}
                onChange={(evento) => mudarLinha(indice, { nome: evento.target.value })}
                className={`${campo} min-w-40 flex-1`}
              />
              <input
                aria-label={`Valor da linha ${indice + 1}`}
                placeholder="Valor (ex.: frente e verso)"
                value={linha.valor}
                maxLength={200}
                onChange={(evento) => mudarLinha(indice, { valor: evento.target.value })}
                className={`${campo} min-w-40 flex-[2]`}
              />
              <span className="ml-auto flex shrink-0 gap-2">
                <Icone rotulo="Subir linha" desabilitado={indice === 0} onClick={() => mudarLinhas(moverItem(ficha.linhas, indice, indice - 1))}>
                  <ArrowUp className="h-4 w-4" />
                </Icone>
                <Icone
                  rotulo="Descer linha"
                  desabilitado={indice === ficha.linhas.length - 1}
                  onClick={() => mudarLinhas(moverItem(ficha.linhas, indice, indice + 1))}
                >
                  <ArrowDown className="h-4 w-4" />
                </Icone>
                <Icone rotulo="Remover linha" onClick={() => mudarLinhas(ficha.linhas.filter((_, atual) => atual !== indice))}>
                  <X className="h-4 w-4 text-red-600" />
                </Icone>
              </span>
            </li>
          ))}
          {!ficha.linhas.length ? <li className="text-sm text-slate-500">Nenhuma linha acrescentada.</li> : null}
        </ol>
        <button
          type="button"
          disabled={ficha.linhas.length >= LINHAS_MAXIMAS}
          onClick={() => mudarLinhas([...ficha.linhas, { nome: "", valor: "" }])}
          className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
        >
          <Plus className="h-4 w-4 text-[#0f9f9a]" />
          Acrescentar linha
        </button>
      </div>
    </div>
  );
}

function Icone({ rotulo, desabilitado, onClick, children }: { rotulo: string; desabilitado?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      title={rotulo}
      aria-label={rotulo}
      disabled={desabilitado}
      onClick={onClick}
      className="rounded-xl border border-slate-200 bg-white p-2 text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
    >
      {children}
    </button>
  );
}
