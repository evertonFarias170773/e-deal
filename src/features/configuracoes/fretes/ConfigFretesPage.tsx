"use client";

/**
 * Configurações → Fretes (20/12/2026, Fase 1): margem por transportadora e
 * serviço, ligar e desligar fontes, cidades da VEPPO, unidades da Azul, hora de
 * corte, clientes com "Pode editar valor do frete" e o histórico.
 *
 * Só quem tem "fretes.configurar" entra (a rota confere; o banco confere de novo
 * em fretes_config_alterar, a única porta de escrita). O histórico sai dos
 * gatilhos do banco, inclusive para mudanças feitas no Cadastro.
 *
 * Fica de fora (decisão do Everton): tolerância de 1 g, CIF nunca zero,
 * recotação só barateia, trava de R$ 4,00 do despacho, tarifas da São Miguel e
 * do Motoboy, limites físicos das transportadoras.
 */
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2 } from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase/client";
import { PageHeader } from "@/components/common/PageHeader";
import { CHAVE_AZUL_VIA_N8N, CHAVE_SEDEX_VIA_N8N } from "@/features/orcamentos/lib/config-frete";
import { esquecerConfigFrete } from "@/features/orcamentos/services/config-frete.service";
import { esquecerHorasDeCorte } from "@/features/pedidos/hora-corte.service";
import { horaDoBanco } from "@/features/pedidos/hora-entrega";

type Servico = { chave: string; fonte: string; rotulo: string; ativo: boolean; margem_percentual: number | string | null; ordem: number };
type HoraCorte = { categoria: string; rotulo: string; hora: string; ordem: number };
type CidadeVeppo = { cidade: string; is_ativa: boolean };
type UnidadeAzul = { base: string; nome: string | null; cidade: string | null; uf: string | null; classe: string | null; elegivel: boolean; motivo: string | null };
type ClienteFrete = { id_cliente: number; nome: string | null };
type Historico = {
  id: number;
  area: string;
  chave: string;
  descricao: string | null;
  campo: string;
  valor_antes: unknown;
  valor_depois: unknown;
  alterado_por_nome: string | null;
  alterado_em: string;
};

type Dados = {
  servicos: Servico[];
  horas: HoraCorte[];
  cidades: CidadeVeppo[];
  unidades: UnidadeAzul[];
  clientes: ClienteFrete[];
  historico: Historico[];
};

const ROTULO_AREA: Record<string, string> = {
  servico: "Serviço",
  hora_corte: "Hora de corte",
  cidade_veppo: "Cidade VEPPO",
  azul_unidade: "Unidade Azul",
  cliente: "Cliente"
};

const ROTULO_CAMPO: Record<string, string> = {
  ativo: "Ligado",
  margem_percentual: "Margem (%)",
  hora: "Hora",
  is_ativa: "Atendida",
  elegivel: "Elegível",
  pode_editar_frete: "Pode editar valor do frete"
};

function textoDoValor(v: unknown): string {
  if (v === null || v === undefined) return "—";
  if (v === true) return "Sim";
  if (v === false) return "Não";
  if (typeof v === "string") return horaDoBanco(v) ?? v;
  return String(v);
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

function Interruptor({ ligado, rotulo, desabilitado, aoTrocar }: { ligado: boolean; rotulo: string; desabilitado?: boolean; aoTrocar: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={ligado}
      aria-label={rotulo}
      disabled={desabilitado}
      onClick={aoTrocar}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition disabled:opacity-50 ${ligado ? "bg-[#0f9f9a]" : "bg-slate-300"}`}
    >
      <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${ligado ? "translate-x-5" : "translate-x-0.5"}`} />
    </button>
  );
}

const inputClass =
  "rounded-xl border border-slate-300 bg-transparent px-3 py-1.5 text-sm outline-none focus:border-[#0f9f9a] focus:ring-2 focus:ring-[#dff8f6]";
const botao =
  "rounded-xl bg-[#0f9f9a] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0c8682] disabled:cursor-not-allowed disabled:opacity-50";
const th = "px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500";
const td = "px-3 py-2 text-sm text-slate-700 dark:text-slate-200";

async function lerDados(): Promise<Dados> {
  const client = getSupabaseClient();
  if (!client) throw new Error("Sem conexão com o banco.");
  const [servicos, horas, cidades, unidades, clientes, historico] = await Promise.all([
    client.from("fretes_config_servicos").select("chave, fonte, rotulo, ativo, margem_percentual, ordem").order("ordem"),
    client.from("fretes_config_hora_corte").select("categoria, rotulo, hora, ordem").order("ordem"),
    client.from("cidades_veppo").select("cidade, is_ativa").order("cidade"),
    client.from("azul_unidades").select("base, nome, cidade, uf, classe, elegivel, motivo").order("uf").order("cidade"),
    client.from("clientes").select("id_cliente, nome").eq("pode_editar_frete", true).order("nome"),
    client
      .from("fretes_config_historico")
      .select("id, area, chave, descricao, campo, valor_antes, valor_depois, alterado_por_nome, alterado_em")
      .order("alterado_em", { ascending: false })
      .limit(300)
  ]);
  const erro = [servicos, horas, cidades, unidades, clientes, historico].find((r) => r.error)?.error;
  if (erro) throw new Error(erro.message);
  return {
    servicos: (servicos.data ?? []) as Servico[],
    horas: ((horas.data ?? []) as HoraCorte[]).map((h) => ({ ...h, hora: horaDoBanco(h.hora) ?? "" })),
    cidades: (cidades.data ?? []) as CidadeVeppo[],
    unidades: (unidades.data ?? []) as UnidadeAzul[],
    clientes: (clientes.data ?? []) as ClienteFrete[],
    historico: (historico.data ?? []) as Historico[]
  };
}

export function ConfigFretesPage() {
  const [dados, setDados] = useState<Dados | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [gravando, setGravando] = useState<string | null>(null);
  const [margens, setMargens] = useState<Record<string, string>>({});
  const [horas, setHoras] = useState<Record<string, string>>({});
  const [buscaCidade, setBuscaCidade] = useState("");
  const [buscaUnidade, setBuscaUnidade] = useState("");

  const recarregar = useCallback(async () => {
    try {
      const d = await lerDados();
      setDados(d);
      setMargens(Object.fromEntries(d.servicos.filter((s) => s.margem_percentual !== null).map((s) => [s.chave, String(Number(s.margem_percentual))])));
      setHoras(Object.fromEntries(d.horas.map((h) => [h.categoria, h.hora])));
      setErro(null);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Erro ao ler a configuração.");
    }
  }, []);

  useEffect(() => {
    void recarregar();
  }, [recarregar]);

  const alterar = useCallback(
    async (area: string, chave: string, campo: string, valor: unknown, descricao: string) => {
      const client = getSupabaseClient();
      if (!client) return;
      setGravando(`${area}:${chave}:${campo}`);
      setAviso(null);
      const { error } = await client.rpc("fretes_config_alterar", { p_area: area, p_chave: chave, p_campo: campo, p_valor: valor });
      setGravando(null);
      if (error) {
        setAviso(`Não gravou (${descricao}): ${error.message}`);
        return;
      }
      esquecerConfigFrete();
      esquecerHorasDeCorte();
      setAviso(`Gravado: ${descricao}. Vale para a próxima cotação em até 1 minuto.`);
      await recarregar();
    },
    [recarregar]
  );

  // Chaves de reserva da Azul e do SEDEX (23/12/2026): não são serviço, têm quadro próprio.
  const azulViaN8n = dados?.servicos.find((s) => s.chave === CHAVE_AZUL_VIA_N8N);
  const sedexViaN8n = dados?.servicos.find((s) => s.chave === CHAVE_SEDEX_VIA_N8N);

  const cidadesFiltradas = useMemo(() => {
    const q = buscaCidade.trim().toLowerCase();
    return (dados?.cidades ?? []).filter((c) => !q || c.cidade.toLowerCase().includes(q));
  }, [dados, buscaCidade]);

  const unidadesFiltradas = useMemo(() => {
    const q = buscaUnidade.trim().toLowerCase();
    return (dados?.unidades ?? []).filter(
      (u) => !q || [u.base, u.nome, u.cidade, u.uf].some((t) => String(t ?? "").toLowerCase().includes(q))
    );
  }, [dados, buscaUnidade]);

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-6">
      <Link href="/configuracoes" className="flex items-center gap-1.5 self-start text-sm font-semibold text-slate-500 hover:text-slate-800">
        <ArrowLeft className="h-4 w-4" /> Configurações
      </Link>
      <PageHeader
        title="Fretes"
        subtitle="Margem, fontes ligadas, cidades da VEPPO, unidades da Azul, hora de corte e quem pode editar o valor do frete."
        context="Configurações"
      />

      {erro ? <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{erro}</div> : null}
      {aviso ? <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">{aviso}</div> : null}

      {!dados && !erro ? (
        <div className="flex h-40 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
        </div>
      ) : null}

      {dados ? (
        <>
          <Secao
            titulo="Fontes, serviços e margem"
            descricao="Desligado some da aba Fretes, do site, do Maestro, do portal de parceiros e da recotação. A margem vale só para cotação nova: o pedido já cotado recota com a margem gravada na cotação dele."
          >
            <table className="w-full">
              <thead>
                <tr>
                  <th className={th}>Serviço</th>
                  <th className={th}>Ligado</th>
                  <th className={th}>Margem</th>
                </tr>
              </thead>
              <tbody>
                {dados.servicos.filter((s) => s.chave !== CHAVE_AZUL_VIA_N8N && s.chave !== CHAVE_SEDEX_VIA_N8N).map((s) => (
                  <tr key={s.chave} className="border-t border-slate-100 dark:border-slate-800">
                    <td className={td}>{s.rotulo}</td>
                    <td className={td}>
                      <Interruptor
                        ligado={s.ativo}
                        rotulo={`${s.rotulo}: ligar ou desligar`}
                        desabilitado={gravando !== null}
                        aoTrocar={() => void alterar("servico", s.chave, "ativo", !s.ativo, `${s.rotulo} ${s.ativo ? "desligado" : "ligado"}`)}
                      />
                    </td>
                    <td className={td}>
                      {s.margem_percentual === null ? (
                        <span className="text-slate-400">sem margem</span>
                      ) : (
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step={0.01}
                            aria-label={`Margem de ${s.rotulo} (%)`}
                            className={`${inputClass} w-24`}
                            value={margens[s.chave] ?? ""}
                            onChange={(e) => setMargens((m) => ({ ...m, [s.chave]: e.target.value }))}
                          />
                          <span className="text-sm text-slate-500">%</span>
                          <button
                            type="button"
                            className={botao}
                            disabled={gravando !== null || Number(margens[s.chave]) === Number(s.margem_percentual) || margens[s.chave] === ""}
                            onClick={() => {
                              const n = Number(String(margens[s.chave]).replace(",", "."));
                              if (!Number.isFinite(n) || n < 0 || n > 100) {
                                setAviso("A margem vai de 0% a 100%.");
                                return;
                              }
                              void alterar("servico", s.chave, "margem_percentual", n, `margem de ${s.rotulo} em ${n}%`);
                            }}
                          >
                            Salvar
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Secao>

          {azulViaN8n ? (
            <Secao
              titulo="Caminho da cotação da Azul"
              descricao="Desligado (o normal): o Vibe cota direto na Azul, pela loja que despacha (POA04). Ligado: volta a cotar pelo n8n, pela base antiga (QNS02), com o EXPRESSO mais barato do que a Azul cobra. Use só se a cotação direta parar."
            >
              <div className="flex items-center gap-3">
                <Interruptor
                  ligado={azulViaN8n.ativo}
                  rotulo="Cotar a Azul pelo n8n (reserva)"
                  desabilitado={gravando !== null}
                  aoTrocar={() =>
                    void alterar(
                      "servico",
                      azulViaN8n.chave,
                      "ativo",
                      !azulViaN8n.ativo,
                      azulViaN8n.ativo ? "Azul cotada direto pelo Vibe" : "Azul cotada pelo n8n (reserva)"
                    )
                  }
                />
                <span className="text-sm text-slate-700 dark:text-slate-200">Cotar a Azul pelo n8n (reserva)</span>
              </div>
            </Secao>
          ) : null}

          {sedexViaN8n ? (
            <Secao
              titulo="Caminho da cotação do SEDEX"
              descricao="Desligado (o normal): o Vibe cota direto nos Correios. Ligado: volta a cotar pelo n8n. Use só se a cotação direta parar."
            >
              <div className="flex items-center gap-3">
                <Interruptor
                  ligado={sedexViaN8n.ativo}
                  rotulo="Cotar o SEDEX pelo n8n (reserva)"
                  desabilitado={gravando !== null}
                  aoTrocar={() =>
                    void alterar(
                      "servico",
                      sedexViaN8n.chave,
                      "ativo",
                      !sedexViaN8n.ativo,
                      sedexViaN8n.ativo ? "SEDEX cotado direto pelo Vibe" : "SEDEX cotado pelo n8n (reserva)"
                    )
                  }
                />
                <span className="text-sm text-slate-700 dark:text-slate-200">Cotar o SEDEX pelo n8n (reserva)</span>
              </div>
            </Secao>
          ) : null}

          <Secao titulo="Hora de corte por tipo de transporte" descricao="A hora que o boletim e a OS preenchem sozinhos, pela categoria de frete do pedido.">
            <table className="w-full">
              <thead>
                <tr>
                  <th className={th}>Tipo de transporte</th>
                  <th className={th}>Hora de corte</th>
                </tr>
              </thead>
              <tbody>
                {dados.horas.map((h) => (
                  <tr key={h.categoria} className="border-t border-slate-100 dark:border-slate-800">
                    <td className={td}>{h.rotulo}</td>
                    <td className={td}>
                      <div className="flex items-center gap-2">
                        <input
                          type="time"
                          aria-label={`Hora de corte de ${h.rotulo}`}
                          className={inputClass}
                          value={horas[h.categoria] ?? ""}
                          onChange={(e) => setHoras((m) => ({ ...m, [h.categoria]: e.target.value }))}
                        />
                        <button
                          type="button"
                          className={botao}
                          disabled={gravando !== null || !horas[h.categoria] || horas[h.categoria] === h.hora}
                          onClick={() => void alterar("hora_corte", h.categoria, "hora", horas[h.categoria], `hora de corte de ${h.rotulo} às ${horas[h.categoria]}`)}
                        >
                          Salvar
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Secao>

          <Secao
            titulo={`Cidades atendidas pela VEPPO (${dados.cidades.filter((c) => c.is_ativa).length} de ${dados.cidades.length})`}
            descricao="Cidade desligada não cota a VEPPO (a regra de sempre continua: só RS, fora de Porto Alegre)."
          >
            <input className={`${inputClass} mb-3 w-full max-w-sm`} placeholder="Buscar cidade" value={buscaCidade} onChange={(e) => setBuscaCidade(e.target.value)} />
            <div className="grid max-h-96 grid-cols-1 gap-x-6 gap-y-1 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
              {cidadesFiltradas.map((c) => (
                <div key={c.cidade} className="flex items-center justify-between gap-3 border-b border-slate-100 py-1.5 dark:border-slate-800">
                  <span className={`text-sm ${c.is_ativa ? "text-slate-700 dark:text-slate-200" : "text-slate-400 line-through"}`}>{c.cidade}</span>
                  <Interruptor
                    ligado={c.is_ativa}
                    rotulo={`${c.cidade}: atendida pela VEPPO`}
                    desabilitado={gravando !== null}
                    aoTrocar={() => void alterar("cidade_veppo", c.cidade, "is_ativa", !c.is_ativa, `${c.cidade} ${c.is_ativa ? "fora" : "dentro"} da VEPPO`)}
                  />
                </div>
              ))}
            </div>
          </Secao>

          <Secao
            titulo={`Unidades elegíveis da Azul (${dados.unidades.filter((u) => u.elegivel).length} de ${dados.unidades.length})`}
            descricao="A Azul só cota para cidade com unidade elegível (aba Fretes, site, Maestro e parceiros)."
          >
            <input className={`${inputClass} mb-3 w-full max-w-sm`} placeholder="Buscar base, nome, cidade ou UF" value={buscaUnidade} onChange={(e) => setBuscaUnidade(e.target.value)} />
            <div className="max-h-96 overflow-y-auto">
              <table className="w-full">
                <thead>
                  <tr>
                    <th className={th}>Base</th>
                    <th className={th}>Unidade</th>
                    <th className={th}>Cidade</th>
                    <th className={th}>Classe</th>
                    <th className={th}>Elegível</th>
                  </tr>
                </thead>
                <tbody>
                  {unidadesFiltradas.map((u) => (
                    <tr key={u.base} className="border-t border-slate-100 dark:border-slate-800">
                      <td className={td}>{u.base}</td>
                      <td className={td}>{u.nome ?? "—"}</td>
                      <td className={td}>{[u.cidade, u.uf].filter(Boolean).join(" / ")}</td>
                      <td className={td} title={u.motivo ?? undefined}>{u.classe ?? "—"}</td>
                      <td className={td}>
                        <Interruptor
                          ligado={u.elegivel}
                          rotulo={`Unidade ${u.base}: elegível`}
                          desabilitado={gravando !== null}
                          aoTrocar={() => void alterar("azul_unidade", u.base, "elegivel", !u.elegivel, `unidade Azul ${u.base} ${u.elegivel ? "inelegível" : "elegível"}`)}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Secao>

          <Secao
            titulo={`Clientes com "Pode editar valor do frete" (${dados.clientes.length})`}
            descricao="A troca é feita no cadastro do cliente (só o Super Administrador liga ou desliga). Toda troca aparece no histórico abaixo."
          >
            {dados.clientes.length === 0 ? (
              <p className="text-sm text-slate-500">Nenhum cliente.</p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {dados.clientes.map((c) => (
                  <li key={c.id_cliente} className="flex items-center justify-between py-2 text-sm">
                    <span className="text-slate-700 dark:text-slate-200">
                      {c.nome ?? "(sem nome)"} <span className="text-slate-400">#{c.id_cliente}</span>
                    </span>
                    <Link href={`/cadastros/${c.id_cliente}`} className="text-xs font-semibold text-[#0f9f9a] hover:underline">
                      Abrir cadastro
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Secao>

          <Secao titulo="Histórico" descricao="Toda mudança desta tela, das cidades da VEPPO, das unidades da Azul e do “Pode editar valor do frete” (inclusive pelo Cadastro). Últimas 300.">
            {dados.historico.length === 0 ? (
              <p className="text-sm text-slate-500">Nenhuma mudança ainda.</p>
            ) : (
              <div className="max-h-[32rem] overflow-y-auto">
                <table className="w-full">
                  <thead>
                    <tr>
                      <th className={th}>Quando</th>
                      <th className={th}>Quem</th>
                      <th className={th}>O quê</th>
                      <th className={th}>Campo</th>
                      <th className={th}>Antes</th>
                      <th className={th}>Depois</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dados.historico.map((h) => (
                      <tr key={h.id} className="border-t border-slate-100 dark:border-slate-800">
                        <td className={`${td} whitespace-nowrap`}>{new Date(h.alterado_em).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}</td>
                        <td className={td}>{h.alterado_por_nome ?? "Sistema"}</td>
                        <td className={td}>
                          <span className="text-slate-400">{ROTULO_AREA[h.area] ?? h.area}:</span> {h.descricao ?? h.chave}
                        </td>
                        <td className={td}>{ROTULO_CAMPO[h.campo] ?? h.campo}</td>
                        <td className={td}>{textoDoValor(h.valor_antes)}</td>
                        <td className={td}>{textoDoValor(h.valor_depois)}</td>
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
