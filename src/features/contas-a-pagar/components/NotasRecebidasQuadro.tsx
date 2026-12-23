"use client";

import { Fragment, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronRight, ChevronUp, FileInput, Loader2 } from "lucide-react";
import { formatCurrency } from "@/lib/formatters/currency";
import { formatDataCivil, formatDateTime } from "@/lib/formatters/date";
import {
  contarAnteriores,
  detalheNota,
  ignorarNota,
  lerAutorizacoes,
  linkDanfe,
  listarQuadro,
  verNotaCompleta,
  type DetalheNota,
  type NotaRecebida
} from "../services/nfe-recebidas.service";
import { MENSAGEM_PRAZO_ENCERRADO, prazoDaCiencia, precisaDaAutorizacao, textoDiasRestantes } from "../lib/nfe-recebidas";
import {
  CABECALHO_LINHA_ESTILO,
  LINHA_ESTILO,
  LINHA_PRIMARIO,
  LINHA_SECUNDARIO,
  LINHA_SUCESSO,
  SECAO,
  TABELA,
  TABELA_CAIXA,
  TABELA_CAIXA_ESTILO,
  TD_COMPACTO,
  TH_COMPACTO,
  TH_ESTILO,
  aba
} from "../lib/estilo";

/**
 * Quadro "Notas recebidas" da lista do Contas a Pagar (etapa 2): notas emitidas contra a empresa que a
 * automação não lançou sozinha. 11/12: filtro "Anteriores à automação" fora da contagem.
 * 14/12 (pedido da Edina): cada linha abre um detalhe SEM ciência (CNPJ, inscrição estadual e emitente
 * na Receita); "Ver nota completa" registra a ciência só daquela nota, no clique, e a linha passa a
 * "Ciência registrada, aguardando a nota completa (cerca de 1 hora)"; com o XML completo, o detalhe
 * mostra produtos, vencimentos e o DANFE, com Importar e Ignorar. Nada é importado sozinho por aqui:
 * só no Importar (abre a conferência da P5 e quem salva é a Edina).
 * 14/12 (clareza): o botão virou "Lançar esta nota" (mesma ciência, só daquela nota) e a linha mostra a
 * etapa: "1. Ciência registrada..." e "2. Nota completa: confira e clique em Importar", com o Importar em destaque.
 * 23/12 (relato 12 da Edina): a Sefaz só aceita a ciência até 10 dias depois da autorização. A linha mostra
 * quantos dias faltam; encerrado o prazo, no lugar de "Lançar esta nota" ficam o aviso, a chave para copiar e o
 * atalho Importar XML. Ciência recusada aparece na própria linha, e a nota nunca fica como aguardando.
 */

const formatarCnpj = (d: string | null) => {
  const s = String(d ?? "").replace(/\D/g, "");
  if (s.length === 14) return s.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
  if (s.length === 11) return s.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
  return s || "—";
};
const quantidade = (q: number) => q.toLocaleString("pt-BR", { maximumFractionDigits: 4 });

type Situacao = "COMPLETA" | "AGUARDANDO" | "SEM_CIENCIA";

export function NotasRecebidasQuadro({ empresas }: { empresas: Array<{ id: number; nome: string }> }) {
  const router = useRouter();
  const [notas, setNotas] = useState<NotaRecebida[]>([]);
  const [anteriores, setAnteriores] = useState(false);
  const [qtdPrincipal, setQtdPrincipal] = useState(0);
  const [qtdAnteriores, setQtdAnteriores] = useState(0);
  const [aberto, setAberto] = useState(true);
  const [recarga, setRecarga] = useState(0);
  const [ocupado, setOcupado] = useState<number | null>(null);
  const [ignorando, setIgnorando] = useState<number | null>(null);
  const [motivo, setMotivo] = useState("");
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [expandida, setExpandida] = useState<number | null>(null);
  const [detalhes, setDetalhes] = useState<Record<number, DetalheNota | { erro: string } | "carregando">>({});
  // Ciência pedida nesta tela (antes de a rodada trazer a manifestação da Focus).
  const [cienciaLocal, setCienciaLocal] = useState<Set<number>>(new Set());
  // Autorização na Sefaz (lida da Focus) e recusas desta tela, por nota.
  const [autorizacoes, setAutorizacoes] = useState<Record<number, string>>({});
  const [recusas, setRecusas] = useState<Record<number, { erro: string; prazoEncerrado: boolean }>>({});
  const [copiada, setCopiada] = useState<number | null>(null);

  useEffect(() => {
    let ativo = true;
    Promise.all([listarQuadro(anteriores), anteriores ? listarQuadro(false) : null, contarAnteriores()]).then(([r, principal, qtd]) => {
      if (!ativo) return;
      if (r.ok) {
        setNotas(r.dado);
        const ids = r.dado
          .filter((n) => !n.nfe_completa && !n.manifestacao && n.aceita_em === null && precisaDaAutorizacao(n.data_emissao))
          .map((n) => n.id);
        void lerAutorizacoes(ids).then((a) => {
          if (ativo) setAutorizacoes((antes) => ({ ...antes, ...a }));
        });
      } else setErro(r.erro);
      setQtdPrincipal(anteriores ? (principal?.ok ? principal.dado.length : 0) : r.ok ? r.dado.length : 0);
      setQtdAnteriores(qtd);
    });
    return () => {
      ativo = false;
    };
  }, [recarga, anteriores]);

  if (qtdPrincipal === 0 && qtdAnteriores === 0 && !anteriores && !erro && !aviso) return null;
  const nomeEmpresa = (id: number) => empresas.find((e) => e.id === id)?.nome ?? `Empresa ${id}`;

  function situacao(n: NotaRecebida): Situacao {
    const d = detalhes[n.id];
    if (d && d !== "carregando" && !("erro" in d) && "focus" in d && !("erro" in d.focus)) {
      if (d.focus.completa) return "COMPLETA";
      if (d.focus.manifestacao || cienciaLocal.has(n.id)) return "AGUARDANDO";
      return "SEM_CIENCIA";
    }
    if (n.nfe_completa) return "COMPLETA";
    if (n.manifestacao || cienciaLocal.has(n.id)) return "AGUARDANDO";
    return "SEM_CIENCIA";
  }

  async function carregarDetalhe(id: number) {
    setDetalhes((d) => ({ ...d, [id]: "carregando" }));
    const r = await detalheNota(id);
    setDetalhes((d) => ({ ...d, [id]: r.ok ? r.dado : { erro: r.erro } }));
  }

  function alternar(id: number) {
    if (expandida === id) return setExpandida(null);
    setExpandida(id);
    if (!detalhes[id] || (detalhes[id] !== "carregando" && "erro" in (detalhes[id] as object))) void carregarDetalhe(id);
  }

  async function verCompleta(n: NotaRecebida) {
    setOcupado(n.id);
    setErro("");
    setAviso("");
    const r = await verNotaCompleta(n.id);
    setOcupado(null);
    if (!r.ok) {
      setRecusas((x) => ({ ...x, [n.id]: { erro: r.erro, prazoEncerrado: r.prazoEncerrado } }));
      return;
    }
    setRecusas((x) => Object.fromEntries(Object.entries(x).filter(([id]) => Number(id) !== n.id)));
    setNotas((lista) => lista.map((x) => (x.id === n.id ? { ...x, ultimo_erro: null } : x)));
    setCienciaLocal((s) => new Set(s).add(n.id));
    setAviso(
      r.dado.completa
        ? `${n.emitente_nome ?? "Nota"}: a nota completa já está disponível.`
        : `${n.emitente_nome ?? "Nota"}: ciência registrada na Sefaz (etapa 1). A nota completa costuma chegar em cerca de 1 hora; depois disso aparece o botão Importar.`
    );
    setExpandida(n.id);
    void carregarDetalhe(n.id);
  }

  async function copiarChave(n: NotaRecebida) {
    try {
      await navigator.clipboard.writeText(n.chave);
      setCopiada(n.id);
    } catch {
      setErro(`Não foi possível copiar. Chave da nota: ${n.chave}`);
    }
  }

  async function abrirDanfe(id: number) {
    setErro("");
    const r = await linkDanfe(id);
    if (!r.ok) return setErro(r.erro);
    window.open(r.dado, "_blank", "noopener");
  }

  async function ignorar(id: number) {
    setOcupado(id);
    setErro("");
    const r = await ignorarNota(id, motivo);
    setOcupado(null);
    if (!r.ok) return setErro(r.erro);
    setIgnorando(null);
    setMotivo("");
    setExpandida(null);
    setRecarga((x) => x + 1);
  }

  const botaoIgnorar = (n: NotaRecebida) => (
    <button type="button" disabled={ocupado !== null} onClick={() => setIgnorando(n.id)}
      className={LINHA_SECUNDARIO}>Ignorar</button>
  );

  return (
    <section className={SECAO}>
      <button type="button" onClick={() => setAberto((a) => !a)} className="flex w-full items-center justify-between gap-3 text-left">
        <span className="flex items-center gap-2 text-lg font-semibold text-slate-950">
          <FileInput className="h-5 w-5 text-[#0f9f9a]" /> Notas recebidas ({qtdPrincipal})
        </span>
        {aberto ? <ChevronUp className="h-5 w-5 text-slate-500" /> : <ChevronDown className="h-5 w-5 text-slate-500" />}
      </button>
      {aberto && (
        <div className="mt-3 space-y-3">
          <p className="text-sm text-slate-600">
            Notas emitidas contra a empresa que a automação não lançou sozinha. Para lançar uma nota: clique em Lançar esta nota
            (registra a ciência só dela); em cerca de 1 hora a nota completa chega e aparece o botão Importar, que abre o título para
            conferir e salvar. A Sefaz só aceita a ciência até 10 dias depois da autorização da nota; passado o prazo, peça o XML ao
            fornecedor e use Importar XML. Clique na linha para ver o emitente e os produtos; Ignorar tira a nota do quadro.
          </p>
          <div className="flex gap-2 overflow-x-auto rounded-2xl border border-[#d7e5e8] bg-white p-1.5">
            <button type="button" onClick={() => setAnteriores(false)} className={aba(!anteriores)}>
              Para decidir ({qtdPrincipal})
            </button>
            <button type="button" onClick={() => setAnteriores(true)} className={aba(anteriores)}>
              Anteriores à automação ({qtdAnteriores})
            </button>
          </div>
          {anteriores && (
            <p className="text-xs text-slate-600">
              Notas emitidas antes de a automação ser ligada. Não contam no quadro; importe por aqui as que ainda precisam ser lançadas.
            </p>
          )}
          {erro && <p className="text-sm font-medium text-red-600">{erro}</p>}
          {aviso && <p className="text-sm font-medium text-emerald-800">{aviso}</p>}
          {notas.length === 0 ? (
            <p className="text-sm text-slate-500">Nenhuma nota neste filtro.</p>
          ) : (
            <div className={TABELA_CAIXA} style={TABELA_CAIXA_ESTILO}>
              <table className={`${TABELA} min-w-[900px]`}>
                <thead>
                  <tr style={CABECALHO_LINHA_ESTILO}>
                    <th className={`${TH_COMPACTO} w-8`} style={TH_ESTILO} aria-label="Detalhe" />
                    <th className={TH_COMPACTO} style={TH_ESTILO}>Emissão</th>
                    <th className={TH_COMPACTO} style={TH_ESTILO}>Emitente</th>
                    <th className={`${TH_COMPACTO} text-right`} style={TH_ESTILO}>Valor</th>
                    <th className={TH_COMPACTO} style={TH_ESTILO}>Empresa</th>
                    <th className={TH_COMPACTO} style={TH_ESTILO}>Por que está aqui</th>
                    <th className={`${TH_COMPACTO} text-right`} style={TH_ESTILO}>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {notas.map((n) => {
                    const aceita = n.aceita_em !== null;
                    const sit = situacao(n);
                    const d = detalhes[n.id];
                    const prazo = sit === "SEM_CIENCIA" && !aceita ? prazoDaCiencia(autorizacoes[n.id] ?? n.data_emissao) : null;
                    const recusa = sit === "SEM_CIENCIA" ? recusas[n.id] : undefined;
                    const encerrado = Boolean(prazo?.encerrado || recusa?.prazoEncerrado);
                    const erroDaNota = recusa?.erro ?? n.ultimo_erro;
                    return (
                      <Fragment key={n.id}>
                        <tr className="cursor-pointer align-top transition hover:bg-[var(--row-hover)]" style={LINHA_ESTILO} onClick={() => alternar(n.id)}>
                          <td className={`${TD_COMPACTO} text-slate-400`}>{expandida === n.id ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}</td>
                          <td className={`${TD_COMPACTO} whitespace-nowrap`}>{n.data_emissao ? formatDateTime(n.data_emissao) : "—"}</td>
                          <td className={TD_COMPACTO}>
                            <span className="font-semibold">{n.emitente_nome ?? "—"}</span>
                            <span className="block text-xs text-slate-500">CNPJ {formatarCnpj(n.emitente_documento)}</span>
                            <span className="block font-mono text-xs text-slate-400">{n.chave}</span>
                          </td>
                          <td className={`${TD_COMPACTO} whitespace-nowrap text-right font-semibold`}>{n.valor_total !== null ? formatCurrency(n.valor_total) : "—"}</td>
                          <td className={`${TD_COMPACTO} text-slate-600`}>{nomeEmpresa(n.empresa_id)}</td>
                          <td className={`${TD_COMPACTO} text-slate-700`}>
                            {n.motivo}
                            {sit === "AGUARDANDO" && !aceita && (
                              <span className="mt-1 block rounded-xl border border-orange-200 bg-orange-50 px-2.5 py-1 text-xs font-semibold text-orange-700 dark:border-orange-800 dark:bg-orange-900/30 dark:text-orange-300">
                                1. Ciência registrada, aguardando a nota completa (cerca de 1 hora)
                              </span>
                            )}
                            {sit === "COMPLETA" && !aceita && (
                              <span className="mt-1 block rounded-xl border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-700 dark:border-teal-800 dark:bg-teal-900/30 dark:text-teal-300">
                                2. Nota completa: confira e clique em Importar
                              </span>
                            )}
                            {encerrado ? (
                              <span className="mt-1 block rounded-xl border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 dark:border-red-800 dark:bg-red-900/30 dark:text-red-300">
                                {MENSAGEM_PRAZO_ENCERRADO}
                              </span>
                            ) : prazo ? (
                              <span className={`mt-1 block text-xs font-semibold ${prazo.diasRestantes <= 2 ? "text-orange-700 dark:text-orange-300" : "text-slate-500"}`}>
                                Prazo da Sefaz para a ciência: {textoDiasRestantes(prazo)} (até {formatDateTime(prazo.limite)})
                              </span>
                            ) : null}
                            {erroDaNota && !(encerrado && erroDaNota.startsWith(MENSAGEM_PRAZO_ENCERRADO)) ? (
                              <span role="alert" className="mt-1 block text-xs font-semibold text-red-600">{erroDaNota}</span>
                            ) : null}
                          </td>
                          <td className={TD_COMPACTO} onClick={(e) => e.stopPropagation()}>
                            {ignorando === n.id ? (
                              <div className="flex min-w-[220px] flex-col gap-2">
                                <input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Motivo (opcional)"
                                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm outline-none focus:border-[#0f9f9a]" />
                                <div className="flex gap-2">
                                  <button type="button" disabled={ocupado === n.id} onClick={() => ignorar(n.id)}
                                    className={LINHA_PRIMARIO}>Confirmar</button>
                                  <button type="button" onClick={() => { setIgnorando(null); setMotivo(""); }}
                                    className={LINHA_SECUNDARIO}>Voltar</button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex flex-wrap justify-end gap-2">
                                {aceita ? (
                                  <button type="button" onClick={() => router.push(`/contas-a-pagar/novo?nfe=${n.id}`)}
                                    className={LINHA_PRIMARIO}>Abrir importação</button>
                                ) : sit === "COMPLETA" ? (
                                  <button type="button" onClick={() => router.push(`/contas-a-pagar/novo?nfe=${n.id}`)}
                                    className={`${LINHA_SUCESSO} px-4 py-2 text-sm ring-4 ring-emerald-200 dark:ring-emerald-900`}>Importar</button>
                                ) : encerrado ? (
                                  <>
                                    <button type="button" onClick={() => copiarChave(n)} className={LINHA_SECUNDARIO}>
                                      {copiada === n.id ? "Chave copiada" : "Copiar chave"}
                                    </button>
                                    <button type="button" onClick={() => router.push(`/contas-a-pagar/novo?xml=${n.chave}&empresa=${n.empresa_id}`)}
                                      className={LINHA_PRIMARIO}>Importar XML</button>
                                  </>
                                ) : sit === "SEM_CIENCIA" ? (
                                  <button type="button" disabled={ocupado !== null} onClick={() => verCompleta(n)}
                                    className={LINHA_PRIMARIO}>
                                    {ocupado === n.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null} Lançar esta nota
                                  </button>
                                ) : null}
                                {botaoIgnorar(n)}
                              </div>
                            )}
                          </td>
                        </tr>
                        {expandida === n.id && (
                          <tr style={{ ...LINHA_ESTILO, background: "var(--background)" }}>
                            <td />
                            <td colSpan={6} className="px-3 py-4">
                              {d === undefined || d === "carregando" ? (
                                <p className="flex items-center gap-2 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Consultando a Focus e a Receita...</p>
                              ) : "erro" in d && typeof d.erro === "string" ? (
                                <p className="text-sm text-red-600">{d.erro}</p>
                              ) : (
                                <DetalheLinha detalhe={d as DetalheNota} encerrado={encerrado} onDanfe={() => abrirDanfe(n.id)} />
                              )}
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function Dado({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div>
      <span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500">{rotulo}</span>
      <span className="text-sm text-slate-900">{valor || "—"}</span>
    </div>
  );
}

function DetalheLinha({ detalhe, encerrado, onDanfe }: { detalhe: DetalheNota; encerrado: boolean; onDanfe: () => void }) {
  const r = detalhe.receita;
  const ie = detalhe.xml?.ie || (r.estado === "OK" ? r.insEstadual : "");
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {r.estado === "OK" ? (
          <>
            <Dado rotulo="Razão social (Receita)" valor={r.razaoSocial} />
            <Dado rotulo="Fantasia" valor={r.fantasia} />
            <Dado rotulo="Cidade/UF" valor={r.cidadeUf} />
            <Dado rotulo="Atividade principal" valor={r.atividadePrincipal} />
          </>
        ) : (
          <p className="text-sm text-slate-500 sm:col-span-2 lg:col-span-4">
            {r.estado === "NAO_ENCONTRADO" ? "CNPJ não encontrado na Receita." : r.estado === "SEM_CNPJ" ? "Emitente sem CNPJ (pessoa física): sem consulta na Receita." : "Consulta à Receita indisponível agora; tente de novo."}
          </p>
        )}
        <Dado rotulo={detalhe.xml?.ie ? "Inscrição estadual (XML)" : "Inscrição estadual (Receita)"} valor={ie} />
      </div>
      {"erro" in detalhe.focus && <p className="text-sm text-red-600">Focus: {detalhe.focus.erro}</p>}
      {detalhe.xml ? (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-semibold text-slate-900">
              NF-e {detalhe.xml.numero}{detalhe.xml.serie ? `/${detalhe.xml.serie}` : ""} · {formatCurrency(detalhe.xml.valorNota)}
            </span>
            <button type="button" onClick={onDanfe} className="text-sm font-semibold text-[#0f9f9a] underline">Abrir o DANFE</button>
            {!detalhe.xml.compra.ok && <span className="text-xs font-semibold text-amber-800">{detalhe.xml.compra.motivo}</span>}
          </div>
          <table className="w-full text-xs">
            <thead className="text-left uppercase tracking-wide text-slate-500">
              <tr>
                <th className="py-1 pr-2">Produto</th>
                <th className="py-1 pr-2 text-right">Quantidade</th>
                <th className="py-1 pr-2 text-right">Valor unitário</th>
                <th className="py-1 pr-2 text-right">Valor</th>
                <th className="py-1">CFOP</th>
              </tr>
            </thead>
            <tbody>
              {detalhe.xml.itens.map((i, k) => (
                <tr key={k} className="border-t border-slate-200">
                  <td className="py-1 pr-2">{i.descricao}</td>
                  <td className="py-1 pr-2 text-right">{quantidade(i.quantidade)} {i.unidade}</td>
                  <td className="py-1 pr-2 text-right">{formatCurrency(i.valorUnitario)}</td>
                  <td className="py-1 pr-2 text-right font-semibold">{formatCurrency(i.valorTotal)}</td>
                  <td className="py-1">{i.cfop}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-xs text-slate-700">
            <span className="font-semibold">Vencimentos: </span>
            {detalhe.xml.duplicatas.length === 0
              ? "a nota não traz duplicata."
              : detalhe.xml.duplicatas.map((dup) => `${formatDataCivil(dup.vencimento)} ${formatCurrency(dup.valor)}`).join(" · ")}
          </p>
        </div>
      ) : (
        <p className="text-xs text-slate-500">
          {encerrado
            ? "A nota completa não chega mais pela Sefaz: os produtos e os vencimentos vêm do XML que o fornecedor mandar."
            : "Produtos e vencimentos aparecem quando a nota completa chegar (cerca de 1 hora depois de Lançar esta nota)."}
        </p>
      )}
    </div>
  );
}
