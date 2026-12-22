"use client";

/**
 * Configurações → Dias sem expediente (22/12/2026): as datas em que a empresa não
 * trabalha e que o prazo de entrega pula, como pula o feriado nacional.
 *
 * Só o Super Administrador entra (a rota confere; o banco confere de novo nas
 * funções dias_sem_expediente_*, a única porta de escrita, e só aceita data
 * futura). As linhas são public.feriados com abrangência SEM_ATIVIDADE, lidas por
 * soma_dias_uteis quando a OS nasce: OS já aberta não muda.
 *
 * A conferência automática de cobranças só para em feriado nacional (NACIONAL),
 * de propósito: dia sem expediente não a interrompe.
 */
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2 } from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase/client";
import { PageHeader } from "@/components/common/PageHeader";
import { formatDataCivil, hojeEmSaoPaulo } from "@/lib/formatters/date";

type Dia = { id: number; data: string; descricao: string; abrangencia: "NACIONAL" | "SEM_ATIVIDADE" };
type LinhaDoHistorico = { data?: string; descricao?: string; abrangencia?: string };
type Historico = {
  id: number;
  operacao: "INSERT" | "UPDATE" | "DELETE";
  antes: LinhaDoHistorico | null;
  depois: LinhaDoHistorico | null;
  alterado_por_nome: string | null;
  alterado_em: string;
};

const ROTULO_OPERACAO = { INSERT: "Incluído", UPDATE: "Editado", DELETE: "Removido" } as const;
const DIAS_DA_SEMANA = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];

/** Data civil (AAAA-MM-DD): conta em UTC para o fuso não trocar o dia. */
function diaDaSemana(data: string): string {
  const [ano, mes, dia] = data.split("-").map(Number);
  return DIAS_DA_SEMANA[new Date(Date.UTC(ano, mes - 1, dia)).getUTCDay()] ?? "";
}

function textoDaLinha(l: LinhaDoHistorico | null): string {
  return l?.data ? `${formatDataCivil(l.data)} · ${l.descricao ?? ""}` : "—";
}

function Secao({ titulo, descricao, children }: { titulo: string; descricao?: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <h2 className="text-base font-bold text-slate-800 dark:text-slate-100">{titulo}</h2>
      {descricao ? <p className="mt-1 text-sm text-slate-500">{descricao}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}

const inputClass =
  "rounded-xl border border-slate-300 bg-transparent px-3 py-1.5 text-sm outline-none focus:border-[#0f9f9a] focus:ring-2 focus:ring-[#dff8f6]";
const botao =
  "rounded-xl bg-[#0f9f9a] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0c8682] disabled:cursor-not-allowed disabled:opacity-50";
const botaoSecundario =
  "rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:text-slate-300 dark:hover:bg-slate-800";
const botaoPerigo =
  "rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50";
const rotuloCampo = "flex flex-col gap-1 text-xs font-semibold text-slate-500";
const th = "px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500";
const td = "px-3 py-2 text-sm text-slate-700 dark:text-slate-200";

async function lerDados(): Promise<{ dias: Dia[]; historico: Historico[] }> {
  const client = getSupabaseClient();
  if (!client) throw new Error("Sem conexão com o banco.");
  const [dias, historico] = await Promise.all([
    client.from("feriados").select("id, data, descricao, abrangencia").in("abrangencia", ["NACIONAL", "SEM_ATIVIDADE"]).order("data"),
    client
      .from("feriados_historico")
      .select("id, operacao, antes, depois, alterado_por_nome, alterado_em")
      .order("alterado_em", { ascending: false })
      .order("id", { ascending: false })
      .limit(300)
  ]);
  const erro = dias.error ?? historico.error;
  if (erro) throw new Error(erro.message);
  return { dias: (dias.data ?? []) as Dia[], historico: (historico.data ?? []) as Historico[] };
}

export function DiasSemExpedientePage() {
  const hoje = hojeEmSaoPaulo();
  const [dados, setDados] = useState<{ dias: Dia[]; historico: Historico[] } | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [gravando, setGravando] = useState(false);
  const [ano, setAno] = useState(hoje.slice(0, 4));
  const [novo, setNovo] = useState({ de: "", ate: "", motivo: "" });
  const [edicao, setEdicao] = useState<{ id: number; data: string; motivo: string } | null>(null);
  const [removendo, setRemovendo] = useState<number | null>(null);

  /** Lê a lista e o histórico de novo; com erro, mantém o que está na tela e mostra o motivo. */
  function recarregar(): Promise<void> {
    return lerDados().then(
      (d) => {
        setDados(d);
        setErro(null);
      },
      (e: unknown) => setErro(e instanceof Error ? e.message : "Erro ao ler os dias sem expediente.")
    );
  }

  useEffect(() => {
    let montada = true;
    lerDados().then(
      (d) => montada && setDados(d),
      (e: unknown) => montada && setErro(e instanceof Error ? e.message : "Erro ao ler os dias sem expediente.")
    );
    return () => {
      montada = false;
    };
  }, []);

  const anos = useMemo(() => {
    const atual = Number(hoje.slice(0, 4));
    return Array.from(new Set([String(atual), String(atual + 1), ano, ...(dados?.dias ?? []).map((d) => d.data.slice(0, 4))])).sort();
  }, [dados, hoje, ano]);
  const doAno = useMemo(() => (dados?.dias ?? []).filter((d) => d.data.startsWith(`${ano}-`)), [dados, ano]);

  /** Chama a função do banco; devolve o retorno, ou null quando ela recusou (com o motivo na tela). */
  async function gravar(funcao: string, parametros: Record<string, unknown>): Promise<{ incluidos?: string[]; fora?: number } | null> {
    const client = getSupabaseClient();
    if (!client) return null;
    setGravando(true);
    setAviso(null);
    const { data, error } = await client.rpc(funcao, parametros);
    if (error) {
      setGravando(false);
      setAviso(`Não gravou: ${error.message}`);
      return null;
    }
    await recarregar();
    setGravando(false);
    return (data ?? {}) as { incluidos?: string[]; fora?: number };
  }

  async function incluir(e: FormEvent) {
    e.preventDefault();
    const r = await gravar("dias_sem_expediente_incluir", { p_de: novo.de, p_ate: novo.ate || null, p_motivo: novo.motivo });
    if (!r) return;
    const incluidos = r.incluidos ?? [];
    const fora = r.fora ?? 0;
    setAviso(
      `Gravado: ${incluidos.map(formatDataCivil).join(", ")}.` +
        (fora > 0 ? ` ${fora} ${fora === 1 ? "dia do período já não contava" : "dias do período já não contavam"} (fim de semana, feriado ou já na lista).` : "")
    );
    if (incluidos[0]) setAno(incluidos[0].slice(0, 4));
    setNovo({ de: "", ate: "", motivo: "" });
  }

  async function salvarEdicao() {
    if (!edicao) return;
    const r = await gravar("dias_sem_expediente_editar", { p_id: edicao.id, p_data: edicao.data || null, p_motivo: edicao.motivo });
    if (!r) return;
    setAviso(`Gravado: ${formatDataCivil(edicao.data)}, ${edicao.motivo.trim()}.`);
    setAno(edicao.data.slice(0, 4));
    setEdicao(null);
  }

  async function remover(dia: Dia) {
    const r = await gravar("dias_sem_expediente_remover", { p_id: dia.id });
    setRemovendo(null);
    if (r) setAviso(`Removido: ${formatDataCivil(dia.data)}. O dia volta a contar no prazo das próximas OS.`);
  }

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-6">
      <Link href="/configuracoes" className="flex items-center gap-1.5 self-start text-sm font-semibold text-slate-500 hover:text-slate-800">
        <ArrowLeft className="h-4 w-4" /> Configurações
      </Link>
      <PageHeader
        title="Dias sem expediente"
        subtitle="Datas em que a empresa não trabalha. Não contam como dia útil no prazo de entrega, como os feriados nacionais."
        context="Configurações"
      />

      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-sm font-semibold text-amber-800">
        Vale para as próximas OS. As já abertas não mudam de data.
      </div>
      {erro ? <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{erro}</div> : null}
      {aviso ? (
        <div role="status" className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
          {aviso}
        </div>
      ) : null}

      {!dados && !erro ? (
        <div className="flex h-40 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
        </div>
      ) : null}

      {dados ? (
        <>
          <Secao
            titulo="Incluir dia ou período"
            descricao="Para um dia só, deixe “Até” em branco. No período, sábado, domingo e feriado nacional ficam de fora, porque já não contam."
          >
            <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => void incluir(e)}>
              <label className={rotuloCampo}>
                De
                <input type="date" required className={inputClass} value={novo.de} onChange={(e) => setNovo((n) => ({ ...n, de: e.target.value }))} />
              </label>
              <label className={rotuloCampo}>
                Até (opcional)
                <input type="date" min={novo.de || undefined} className={inputClass} value={novo.ate} onChange={(e) => setNovo((n) => ({ ...n, ate: e.target.value }))} />
              </label>
              <label className={`${rotuloCampo} min-w-64 flex-1`}>
                Motivo
                <input
                  type="text"
                  required
                  maxLength={120}
                  placeholder="Ex.: Férias coletivas"
                  className={inputClass}
                  value={novo.motivo}
                  onChange={(e) => setNovo((n) => ({ ...n, motivo: e.target.value }))}
                />
              </label>
              <button type="submit" className={`${botao} py-2`} disabled={gravando || !novo.de || novo.motivo.trim().length < 3}>
                Incluir
              </button>
            </form>
          </Secao>

          <Secao titulo={`Dias de ${ano} fora do prazo de entrega`} descricao="Só dá para editar e remover dia sem expediente em data futura. Feriado nacional aparece para consulta.">
            <label className={`${rotuloCampo} mb-3 w-32`}>
              Ano
              <select
                className={inputClass}
                value={ano}
                onChange={(e) => {
                  setAno(e.target.value);
                  setEdicao(null);
                  setRemovendo(null);
                }}
              >
                {anos.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </label>
            {doAno.some((d) => d.abrangencia === "NACIONAL") ? null : (
              <p className="mb-3 text-sm font-semibold text-amber-700">Os feriados nacionais de {ano} ainda não estão cadastrados no sistema.</p>
            )}
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr>
                    <th className={th}>Data</th>
                    <th className={th}>Dia da semana</th>
                    <th className={th}>Motivo</th>
                    <th className={th}>Tipo</th>
                    <th className={th}>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {doAno.map((d) => {
                    const nacional = d.abrangencia === "NACIONAL";
                    const editando = edicao?.id === d.id ? edicao : null;
                    return (
                      <tr key={d.id} className="border-t border-slate-100 dark:border-slate-800">
                        <td className={`${td} whitespace-nowrap`}>
                          {editando ? (
                            <input
                              type="date"
                              aria-label="Nova data"
                              className={inputClass}
                              value={editando.data}
                              onChange={(e) => setEdicao({ ...editando, data: e.target.value })}
                            />
                          ) : (
                            formatDataCivil(d.data)
                          )}
                        </td>
                        <td className={td}>{editando ? (editando.data ? diaDaSemana(editando.data) : "—") : diaDaSemana(d.data)}</td>
                        <td className={td}>
                          {editando ? (
                            <input
                              type="text"
                              aria-label="Novo motivo"
                              maxLength={120}
                              className={`${inputClass} w-full`}
                              value={editando.motivo}
                              onChange={(e) => setEdicao({ ...editando, motivo: e.target.value })}
                            />
                          ) : (
                            d.descricao
                          )}
                        </td>
                        <td className={td}>
                          <span
                            className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              nacional ? "bg-slate-100 text-slate-600" : "bg-[#dff8f6] text-[#0c8682]"
                            }`}
                          >
                            {nacional ? "Feriado nacional" : "Sem expediente"}
                          </span>
                        </td>
                        <td className={td}>
                          {nacional || d.data <= hoje ? (
                            <span className="text-slate-400">—</span>
                          ) : editando ? (
                            <div className="flex gap-2">
                              <button type="button" className={botao} disabled={gravando || !editando.data || editando.motivo.trim().length < 3} onClick={() => void salvarEdicao()}>
                                Salvar
                              </button>
                              <button type="button" className={botaoSecundario} disabled={gravando} onClick={() => setEdicao(null)}>
                                Cancelar
                              </button>
                            </div>
                          ) : removendo === d.id ? (
                            <div className="flex gap-2">
                              <button type="button" className={botaoPerigo} disabled={gravando} onClick={() => void remover(d)}>
                                Confirmar remoção
                              </button>
                              <button type="button" className={botaoSecundario} disabled={gravando} onClick={() => setRemovendo(null)}>
                                Cancelar
                              </button>
                            </div>
                          ) : (
                            <div className="flex gap-2">
                              <button
                                type="button"
                                className={botaoSecundario}
                                disabled={gravando}
                                aria-label={`Editar ${formatDataCivil(d.data)}`}
                                onClick={() => {
                                  setRemovendo(null);
                                  setEdicao({ id: d.id, data: d.data, motivo: d.descricao });
                                }}
                              >
                                Editar
                              </button>
                              <button
                                type="button"
                                className={botaoSecundario}
                                disabled={gravando}
                                aria-label={`Remover ${formatDataCivil(d.data)}`}
                                onClick={() => {
                                  setEdicao(null);
                                  setRemovendo(d.id);
                                }}
                              >
                                Remover
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Secao>

          <Secao titulo="Histórico" descricao="Toda mudança no calendário: quem, quando, antes e depois. Últimas 300.">
            {dados.historico.length === 0 ? (
              <p className="text-sm text-slate-500">Nenhuma mudança ainda.</p>
            ) : (
              <div className="max-h-[32rem] overflow-auto">
                <table className="w-full">
                  <thead>
                    <tr>
                      <th className={th}>Quando</th>
                      <th className={th}>Quem</th>
                      <th className={th}>O quê</th>
                      <th className={th}>Antes</th>
                      <th className={th}>Depois</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dados.historico.map((h) => (
                      <tr key={h.id} className="border-t border-slate-100 dark:border-slate-800">
                        <td className={`${td} whitespace-nowrap`}>{new Date(h.alterado_em).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}</td>
                        <td className={td}>{h.alterado_por_nome ?? "Usuário sem nome"}</td>
                        <td className={td}>{ROTULO_OPERACAO[h.operacao]}</td>
                        <td className={td}>{textoDaLinha(h.antes)}</td>
                        <td className={td}>{textoDaLinha(h.depois)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Secao>
        </>
      ) : null}
    </div>
  );
}
