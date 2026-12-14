"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Banknote, CalendarClock, CalendarDays, CheckCircle2, Clock, Loader2, Plus, Scale } from "lucide-react";
import { NotasRecebidasQuadro } from "./components/NotasRecebidasQuadro";
import { RegistrarBaixaPainel } from "./components/RegistrarBaixaPainel";
import { parcelaBaixavel } from "./lib/baixas";
import { resumoLote, type ResultadoLote } from "./lib/aprovacao";
import { aprovarLote, decidirTitulo } from "./services/aprovacao.service";
import { useAuth } from "@/features/auth/AuthProvider";
import { hasPermissao } from "@/features/auth/usuarios.service";
import { formatCurrency } from "@/lib/formatters/currency";
import { formatDataCivil, hojeEmSaoPaulo } from "@/lib/formatters/date";
import {
  SITUACOES_TITULO,
  janelasDosCards,
  rotuloSituacaoParcela,
  rotuloSituacaoTitulo,
  rotuloTipoDocumento
} from "./lib/titulos";
import {
  lerEmpresas,
  listarParcelas,
  type Contadores,
  type EmpresaOpcao,
  type FiltrosLista,
  type LinhaParcela
} from "./services/titulos.service";

/**
 * Contas a Pagar → lista (10/12/2026, P3): uma linha por parcela, ordenada por vencimento, com os
 * cards Vencidos, Vence hoje, Próximos 3 dias e Aguardando aprovação. Os cards de vencimento contam
 * parcela aberta de título não cancelado nem quitado. P6: aprovação em lote. P7: pagamento de várias
 * parcelas marcadas e card Pendente de conferência. Etapa 2: quadro Notas recebidas (Focus).
 */

const inputClass =
  "w-full rounded-2xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#0f9f9a] focus:ring-4 focus:ring-[#dff8f6]";

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

const filtrosVazios = (): FiltrosLista => ({ empresaId: "", situacao: "", vencimentoDe: "", vencimentoAte: "", busca: "", card: "" });

function Card({ titulo, valor, icone, ativo, tom, onClick, detalhe }: {
  titulo: string; valor: number; icone: ReactNode; ativo: boolean; tom: string; onClick: () => void; detalhe?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-3xl border bg-white p-4 text-left shadow-sm transition hover:shadow-md ${ativo ? "border-[#0f9f9a] ring-2 ring-[#dff8f6]" : "border-[#d7e5e8]"}`}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-slate-500">{titulo}</p>
        <span className={`rounded-2xl p-2 ${tom}`}>{icone}</span>
      </div>
      <strong className="mt-2 block text-2xl font-bold text-slate-950">{valor}</strong>
      {detalhe ? <span className="block text-xs text-slate-500">{detalhe}</span> : null}
    </button>
  );
}

export function ContasPagarListaPage() {
  const router = useRouter();
  const { user } = useAuth();
  const podeLancar = hasPermissao(user, "contas_pagar.lancar");
  const podeAprovar = hasPermissao(user, "contas_pagar.aprovar");
  // P6: aprovação em lote (títulos aguardando aprovação marcados na lista).
  const [selecionados, setSelecionados] = useState<Set<number>>(new Set());
  const [aprovando, setAprovando] = useState(false);
  const [resultadoLote, setResultadoLote] = useState<ResultadoLote | null>(null);
  const [erroLote, setErroLote] = useState("");
  const [recarga, setRecarga] = useState(0);
  // P7: pagamento de várias parcelas (de um ou mais títulos aprovados, da mesma empresa) de uma vez.
  const podeBaixar = hasPermissao(user, "contas_pagar.baixar");
  const [parcelasMarcadas, setParcelasMarcadas] = useState<Set<number>>(new Set());
  const [pagando, setPagando] = useState(false);
  const [avisoPagamento, setAvisoPagamento] = useState("");

  const [filtros, setFiltros] = useState<FiltrosLista>(filtrosVazios());
  const [busca, setBusca] = useState("");
  const [linhas, setLinhas] = useState<LinhaParcela[]>([]);
  const [contadores, setContadores] = useState<Contadores>({ vencidos: 0, hoje: 0, proximos3: 0, aguardando: 0, aguardandoParcelas: 0, pendencias: 0 });
  const [erro, setErro] = useState("");
  const [carregado, setCarregado] = useState(false);
  const janelas = useMemo(() => janelasDosCards(hojeEmSaoPaulo()), []);
  const [empresas, setEmpresas] = useState<EmpresaOpcao[]>([]);

  useEffect(() => {
    let ativo = true;
    lerEmpresas().then((lista) => {
      if (ativo) setEmpresas(lista);
    });
    return () => {
      ativo = false;
    };
  }, []);

  // Busca por texto espera a pessoa parar de digitar.
  useEffect(() => {
    const t = setTimeout(() => setFiltros((f) => (f.busca === busca ? f : { ...f, busca })), 400);
    return () => clearTimeout(t);
  }, [busca]);

  useEffect(() => {
    let ativo = true;
    listarParcelas(filtros, janelas).then((r) => {
      if (!ativo) return;
      if (r.ok) {
        setLinhas(r.dado.linhas);
        setContadores(r.dado.contadores);
        setErro("");
      } else {
        setErro(r.erro);
      }
      setCarregado(true);
    });
    return () => {
      ativo = false;
    };
  }, [filtros, janelas, recarga]);

  const alternarSelecao = (tituloId: number) =>
    setSelecionados((s) => {
      const n = new Set(s);
      if (n.has(tituloId)) n.delete(tituloId);
      else n.add(tituloId);
      return n;
    });
  const aguardandoNaTela = [...new Set(linhas.filter((l) => l.titulo_situacao === "AGUARDANDO_APROVACAO").map((l) => l.titulo_id))];
  const parcelasAguardandoNaTela = linhas.filter((l) => l.titulo_situacao === "AGUARDANDO_APROVACAO").length;
  const marcadosNaTela = [...selecionados].filter((t) => aguardandoNaTela.includes(t));

  async function aprovarSelecionados() {
    if (marcadosNaTela.length === 0) return;
    setAprovando(true);
    setErroLote("");
    setResultadoLote(null);
    const r = await aprovarLote(marcadosNaTela);
    setAprovando(false);
    if (!r.ok) return setErroLote(r.erro);
    setResultadoLote(r.dado);
    setSelecionados(new Set());
    setRecarga((n) => n + 1);
  }

  // 14/12: aprovar um título pela própria linha (mesma RPC e regras da tela do título).
  const [aprovandoUm, setAprovandoUm] = useState<number | null>(null);
  async function aprovarUm(tituloId: number) {
    setAprovandoUm(tituloId);
    setErroLote("");
    setResultadoLote(null);
    const r = await decidirTitulo(tituloId, "APROVADO", "");
    setAprovandoUm(null);
    if (!r.ok) return setErroLote(`Título ${tituloId}: ${r.erro}`);
    setResultadoLote({ aprovados: [tituloId], recusados: [] });
    setSelecionados((s) => {
      const n = new Set(s);
      n.delete(tituloId);
      return n;
    });
    setRecarga((n) => n + 1);
  }

  const alternarParcela = (parcelaId: number) =>
    setParcelasMarcadas((s) => {
      const n = new Set(s);
      if (n.has(parcelaId)) n.delete(parcelaId);
      else n.add(parcelaId);
      return n;
    });
  const parcelasParaPagar = linhas.filter((l) => parcelasMarcadas.has(l.parcela_id) && parcelaBaixavel(l.titulo_situacao, l.parcela_situacao));
  const empresasMarcadas = new Set(parcelasParaPagar.map((l) => l.empresa_id));

  const alternarCard = (card: string) => setFiltros((f) => ({ ...f, card: f.card === card ? "" : card }));
  const total = linhas.reduce((s, l) => s + (l.parcela_situacao === "CANCELADA" ? 0 : l.valor_a_pagar), 0);

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">Contas a Pagar</h1>
          <p className="text-sm text-slate-500">Parcelas a pagar por vencimento. Clique na linha para abrir o título.</p>
        </div>
        {podeLancar && (
          <Link href="/contas-a-pagar/novo" className="flex items-center gap-1.5 self-start rounded-2xl bg-[#0b2f4a] px-4 py-2.5 text-sm font-semibold text-white">
            <Plus className="h-4 w-4" /> Novo título
          </Link>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Card titulo="Vencidos" valor={contadores.vencidos} ativo={filtros.card === "vencidos"} onClick={() => alternarCard("vencidos")}
          tom="bg-red-50 text-red-700" icone={<AlertTriangle className="h-5 w-5" />} />
        <Card titulo="Vence hoje" valor={contadores.hoje} ativo={filtros.card === "hoje"} onClick={() => alternarCard("hoje")}
          tom="bg-amber-50 text-amber-700" icone={<CalendarClock className="h-5 w-5" />} />
        <Card titulo="Próximos 3 dias" valor={contadores.proximos3} ativo={filtros.card === "proximos3"} onClick={() => alternarCard("proximos3")}
          tom="bg-sky-50 text-sky-700" icone={<CalendarDays className="h-5 w-5" />} />
        <Card titulo="Aguardando aprovação" valor={contadores.aguardando} ativo={filtros.card === "aguardando"} onClick={() => alternarCard("aguardando")}
          detalhe={contadores.aguardando > 0 ? `${plural(contadores.aguardando, "título", "títulos")} · ${plural(contadores.aguardandoParcelas, "parcela", "parcelas")}` : "títulos"}
          tom="bg-violet-50 text-violet-700" icone={<Clock className="h-5 w-5" />} />
        <Card titulo="Pendente de conferência" valor={contadores.pendencias} ativo={filtros.card === "pendencias"} onClick={() => alternarCard("pendencias")}
          tom="bg-orange-50 text-orange-700" icone={<Scale className="h-5 w-5" />} />
      </div>

      {podeLancar && <NotasRecebidasQuadro empresas={empresas} />}

      <div className="grid gap-3 rounded-3xl border border-[#d7e5e8] bg-white p-4 shadow-sm md:grid-cols-2 xl:grid-cols-5">
        <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar fornecedor, CNPJ ou número" className={inputClass} />
        <select value={filtros.empresaId} onChange={(e) => setFiltros({ ...filtros, empresaId: e.target.value })} className={inputClass}>
          <option value="">Todas as empresas</option>
          {empresas.map((e) => (
            <option key={e.id} value={e.id}>{e.nome}</option>
          ))}
        </select>
        <select value={filtros.situacao} onChange={(e) => setFiltros({ ...filtros, situacao: e.target.value })} className={inputClass}>
          <option value="">Todas as situações</option>
          {SITUACOES_TITULO.map((s) => (
            <option key={s.valor} value={s.valor}>{s.rotulo}</option>
          ))}
        </select>
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-500">
          De <input type="date" value={filtros.vencimentoDe} onChange={(e) => setFiltros({ ...filtros, vencimentoDe: e.target.value })} className={inputClass} />
        </label>
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-500">
          Até <input type="date" value={filtros.vencimentoAte} onChange={(e) => setFiltros({ ...filtros, vencimentoAte: e.target.value })} className={inputClass} />
        </label>
        <div className="flex items-center justify-between gap-3 md:col-span-2 xl:col-span-5">
          <p className="text-sm text-slate-600">
            {linhas.length} parcela(s){linhas.length > 0 ? ` · ${formatCurrency(total)}` : ""}
            {filtros.card ? " · filtro do card ativo" : ""}
          </p>
          <button type="button" onClick={() => { setFiltros(filtrosVazios()); setBusca(""); }} className="text-sm font-semibold text-[#0f9f9a]">
            Limpar filtros
          </button>
        </div>
      </div>

      {podeAprovar && aguardandoNaTela.length > 0 && (
        <div className="flex flex-col gap-3 rounded-3xl border border-violet-200 bg-violet-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-violet-900">
            <span className="font-semibold">
              {plural(aguardandoNaTela.length, "título aguardando", "títulos aguardando")} aprovação nesta lista
              {" "}({plural(parcelasAguardandoNaTela, "parcela", "parcelas")}).
            </span>{" "}
            As linhas estão em roxo: aprove cada título pelo botão Aprovar da linha, ou marque na primeira coluna e aprove de uma vez.
            Título que você lançou ou enviou volta recusado, sem atrapalhar os outros.
          </p>
          <div className="flex flex-wrap gap-2">
            {filtros.card !== "aguardando" && (
              <button type="button" onClick={() => setFiltros((f) => ({ ...f, card: "aguardando" }))} className="rounded-2xl border border-violet-200 bg-white px-4 py-2.5 text-sm font-semibold text-violet-800">
                Mostrar só esses
              </button>
            )}
            <button type="button" onClick={() => setSelecionados(new Set(aguardandoNaTela))} className="rounded-2xl border border-violet-200 bg-white px-4 py-2.5 text-sm font-semibold text-violet-800">
              Marcar todos
            </button>
            <button type="button" disabled={aprovando || marcadosNaTela.length === 0} onClick={aprovarSelecionados}
              className="flex items-center gap-1.5 whitespace-nowrap rounded-2xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60">
              {aprovando ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              Aprovar selecionados ({marcadosNaTela.length})
            </button>
          </div>
        </div>
      )}
      {erroLote && <p className="text-sm font-medium text-red-600">{erroLote}</p>}
      {resultadoLote && (
        <div className="rounded-3xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <p className="font-semibold">{resumoLote(resultadoLote)} A mercadoria dos aprovados ficou marcada como recebida.</p>
          {resultadoLote.recusados.length > 0 && (
            <ul className="mt-2 space-y-1 text-red-700">
              {resultadoLote.recusados.map((r) => (
                <li key={r.titulo_id}>Título {r.titulo_id}: {r.motivo}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {podeBaixar && parcelasParaPagar.length > 0 && !pagando && (
        <div className="flex flex-col gap-3 rounded-3xl border border-emerald-200 bg-emerald-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-emerald-900">
            {parcelasParaPagar.length} parcela(s) marcada(s) para pagar ·{" "}
            {formatCurrency(parcelasParaPagar.reduce((s, l) => s + l.valor_a_pagar, 0))}
            {empresasMarcadas.size > 1 ? " · marque parcelas de uma empresa só" : ""}
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setParcelasMarcadas(new Set())} className="rounded-2xl border border-emerald-200 bg-white px-4 py-2.5 text-sm font-semibold text-emerald-800">
              Desmarcar
            </button>
            <button type="button" disabled={empresasMarcadas.size > 1} onClick={() => { setAvisoPagamento(""); setPagando(true); }}
              className="flex items-center gap-1.5 rounded-2xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60">
              <Banknote className="h-4 w-4" /> Registrar pagamento ({parcelasParaPagar.length})
            </button>
          </div>
        </div>
      )}
      {pagando && (
        <RegistrarBaixaPainel
          parcelas={parcelasParaPagar}
          onCancelar={() => setPagando(false)}
          onFeito={(m) => {
            setPagando(false);
            setParcelasMarcadas(new Set());
            setAvisoPagamento(m);
            setRecarga((n) => n + 1);
          }}
        />
      )}
      {avisoPagamento && <p className="text-sm font-medium text-emerald-700">{avisoPagamento}</p>}

      {!carregado ? (
        <p className="flex items-center gap-2 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Carregando...</p>
      ) : erro ? (
        <p className="text-sm font-medium text-red-600">{erro}</p>
      ) : linhas.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">Nenhuma parcela encontrada.</p>
      ) : (
        <div className="overflow-x-auto rounded-3xl border border-[#d7e5e8] bg-white shadow-sm">
          <table className="w-full min-w-[900px] text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                {(podeAprovar || podeBaixar) && <th className="w-10 px-4 py-3" aria-label="Selecionar" />}
                <th className="px-4 py-3">Vencimento</th>
                <th className="px-4 py-3">Fornecedor</th>
                <th className="px-4 py-3">Documento</th>
                <th className="px-4 py-3">Parcela</th>
                <th className="px-4 py-3 text-right">Valor</th>
                <th className="px-4 py-3">Situação</th>
                <th className="px-4 py-3">Empresa</th>
              </tr>
            </thead>
            <tbody>
              {linhas.map((l) => {
                const vencida = l.parcela_situacao === "ABERTA" && l.vencimento < janelas.hoje && l.titulo_situacao !== "CANCELADO";
                const aguardando = l.titulo_situacao === "AGUARDANDO_APROVACAO";
                return (
                  <tr key={l.parcela_id} onClick={() => router.push(`/contas-a-pagar/${l.titulo_id}`)}
                    className={`cursor-pointer border-t border-slate-100 ${aguardando && podeAprovar ? "bg-violet-50/70 hover:bg-violet-100/70" : "hover:bg-slate-50"} ${l.titulo_situacao === "CANCELADO" ? "opacity-50" : ""}`}>
                    {(podeAprovar || podeBaixar) && (
                      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                        {podeAprovar && l.titulo_situacao === "AGUARDANDO_APROVACAO" && (
                          <input type="checkbox" aria-label={`Selecionar título ${l.titulo_id}`} checked={selecionados.has(l.titulo_id)}
                            onChange={() => alternarSelecao(l.titulo_id)} className="h-4 w-4 accent-emerald-700" />
                        )}
                        {podeBaixar && parcelaBaixavel(l.titulo_situacao, l.parcela_situacao) && (
                          <input type="checkbox" aria-label={`Pagar título ${l.titulo_id} parcela ${l.parcela_numero}`} checked={parcelasMarcadas.has(l.parcela_id)}
                            onChange={() => alternarParcela(l.parcela_id)} className="h-4 w-4 accent-emerald-700" />
                        )}
                      </td>
                    )}
                    <td className={`px-4 py-3 font-semibold ${vencida ? "text-red-600" : "text-slate-900"}`}>{formatDataCivil(l.vencimento)}</td>
                    <td className="px-4 py-3">
                      <span className="font-semibold text-slate-900">{l.fornecedor_nome}</span>
                      {l.fornecedor_codigo ? <span className="ml-1 text-xs text-slate-400">#{l.fornecedor_codigo}</span> : null}
                    </td>
                    <td className="px-4 py-3">
                      {rotuloTipoDocumento(l.tipo_documento)} {l.numero_documento ?? ""}{l.serie ? `/${l.serie}` : ""}
                      <span className="ml-1 text-xs text-slate-400">título {l.titulo_id}</span>
                    </td>
                    <td className="px-4 py-3">{l.parcela_numero}/{l.parcelas_total}</td>
                    <td className="px-4 py-3 text-right font-semibold">{formatCurrency(l.valor_a_pagar)}</td>
                    <td className="px-4 py-3">
                      {rotuloSituacaoTitulo(l.titulo_situacao)}
                      {l.parcela_situacao !== "ABERTA" ? <span className="block text-xs text-slate-500">Parcela {rotuloSituacaoParcela(l.parcela_situacao).toLowerCase()}</span> : null}
                      {aguardando && podeAprovar && (
                        <button type="button" disabled={aprovandoUm !== null || aprovando}
                          onClick={(e) => { e.stopPropagation(); void aprovarUm(l.titulo_id); }}
                          className="mt-1 flex items-center gap-1 whitespace-nowrap rounded-xl bg-emerald-700 px-3 py-1 text-xs font-semibold text-white disabled:opacity-60">
                          {aprovandoUm === l.titulo_id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                          {l.parcelas_total > 1 ? "Aprovar título" : "Aprovar"}
                        </button>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{l.empresa_nome}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
