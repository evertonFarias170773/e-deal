"use client";

import { useEffect, useState } from "react";
import { FileInput, Loader2 } from "lucide-react";
import { formatCurrency } from "@/lib/formatters/currency";
import { formatDateTime, hojeEmSaoPaulo } from "@/lib/formatters/date";
import { decisaoVisivel, empresaNaAutomacao, rotuloDecisao, type LinhaSimulacao } from "../lib/nfe-recebidas";
import { lerEmpresas, type EmpresaOpcao } from "../services/titulos.service";
import {
  definirAutomacao,
  lerAutomacao,
  lerStatusServidor,
  simularAutomacao,
  type Automacao,
  type StatusServidor
} from "../services/nfe-recebidas.service";

import {
  BOTAO_PRIMARIO,
  CABECALHO_LINHA_ESTILO,
  LINHA_ESTILO,
  LINHA_PERIGO,
  LINHA_PRIMARIO,
  LINHA_SECUNDARIO,
  LINHA_SUCESSO,
  TABELA,
  TABELA_CAIXA,
  TABELA_CAIXA_ESTILO,
  TD_COMPACTO,
  TH_COMPACTO,
  TH_ESTILO
} from "../lib/estilo";

/**
 * Configurações → Contas a Pagar → "Notas recebidas pela Focus" (etapa 2, 11/12/2026): liga e desliga a
 * automação por empresa (a data de ligação é gravada ao ligar; nota emitida antes vai para o quadro),
 * mostra se o servidor tem o token da Focus e a última rodada, e simula a rodada sem gravar nada.
 */
export function AutomacaoNfeCard() {
  const [empresas, setEmpresas] = useState<EmpresaOpcao[]>([]);
  const [auto, setAuto] = useState<Automacao[]>([]);
  const [status, setStatus] = useState<StatusServidor | null>(null);
  const [recarga, setRecarga] = useState(0);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [gravando, setGravando] = useState<number | null>(null);
  const [confirmar, setConfirmar] = useState<{ id: number; ativo: boolean } | null>(null);
  const [simEmpresa, setSimEmpresa] = useState<number | null>(null);
  const [simData, setSimData] = useState(`${hojeEmSaoPaulo()}T06:00`);
  const [simulando, setSimulando] = useState(false);
  const [simLinhas, setSimLinhas] = useState<LinhaSimulacao[] | null>(null);

  useEffect(() => {
    let ativo = true;
    Promise.all([lerEmpresas(), lerAutomacao(), lerStatusServidor()]).then(([e, a, s]) => {
      if (!ativo) return;
      // Só Ideal Gráfica, Ideal Birô e E3 Brindes: a DSEG (Lisiton) não entra na automação.
      setEmpresas(e.filter((x) => empresaNaAutomacao(x.cnpj)));
      if (a.ok) setAuto(a.dado);
      else setErro(a.erro);
      if (s.ok) setStatus(s.dado);
    });
    return () => {
      ativo = false;
    };
  }, [recarga]);

  async function aplicar() {
    if (!confirmar) return;
    setGravando(confirmar.id);
    setErro("");
    const r = await definirAutomacao(confirmar.id, confirmar.ativo);
    setGravando(null);
    if (!r.ok) return setErro(r.erro);
    setAviso(confirmar.ativo ? "Automação ligada: notas emitidas a partir de hoje entram na rodada de hora em hora." : "Automação desligada.");
    setConfirmar(null);
    setRecarga((x) => x + 1);
  }

  async function simular() {
    if (!simEmpresa) return;
    setSimulando(true);
    setErro("");
    setSimLinhas(null);
    // A hora digitada é de São Paulo (-03:00).
    const r = await simularAutomacao(simEmpresa, `${simData}:00-03:00`);
    setSimulando(false);
    if (!r.ok) return setErro(r.erro);
    setSimLinhas(r.dado.linhas);
  }

  const contagem = (simLinhas ?? []).reduce<Record<string, number>>((c, l) => {
    const k = l.depoisDoXml ? (l.depoisDoXml.titulo ? "TITULO" : "QUADRO_DEPOIS_DO_XML") : decisaoVisivel(l.decisao, l.motivo);
    c[k] = (c[k] ?? 0) + 1;
    return c;
  }, {});

  return (
    <section className="rounded-3xl border border-[#d7e5e8] bg-white p-5 shadow-sm">
      <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-950">
        <FileInput className="h-5 w-5 text-[#0f9f9a]" /> Notas recebidas pela Focus (automação)
      </h2>
      <p className="mt-1 text-sm text-slate-600">
        De hora em hora, para cada empresa ligada: nota de fornecedor conhecido emitida a partir da ligação recebe a ciência da
        operação e, quando o XML completo chega, vira título aguardando aprovação com o XML anexado. O resto vai para o quadro
        Notas recebidas da lista; as emitidas antes da ligação ficam no filtro Anteriores à automação. Desligada, nada acontece.
      </p>
      {status && !status.rodadaConfigurada && (
        <p className="mt-2 rounded-2xl border border-orange-200 bg-orange-50 px-4 py-3 text-sm text-orange-800 dark:border-orange-800 dark:bg-orange-900/30 dark:text-orange-200">
          A rodada de hora em hora ainda não está configurada no servidor (segredo da rodada e agendador). Ligar aqui só marca a
          empresa; nada roda até isso ser feito.
        </p>
      )}
      {erro && <p className="mt-2 text-sm font-medium text-red-600">{erro}</p>}
      {aviso && <p className="mt-2 text-sm font-medium text-emerald-700">{aviso}</p>}

      <div className={`mt-4 ${TABELA_CAIXA}`} style={TABELA_CAIXA_ESTILO}>
        <table className={`${TABELA} min-w-[760px]`}>
          <thead>
            <tr style={CABECALHO_LINHA_ESTILO}>
              <th className={`${TH_COMPACTO}`} style={TH_ESTILO}>Empresa</th>
              <th className={`${TH_COMPACTO}`} style={TH_ESTILO}>Token da Focus</th>
              <th className={`${TH_COMPACTO}`} style={TH_ESTILO}>Situação</th>
              <th className={`${TH_COMPACTO}`} style={TH_ESTILO}>Última rodada</th>
              <th className={`${TH_COMPACTO}`} style={TH_ESTILO} />
            </tr>
          </thead>
          <tbody>
            {empresas.map((e) => {
              const a = auto.find((x) => x.empresa_id === e.id);
              const tk = status?.empresas.find((x) => x.id === e.id);
              const ligada = a?.ativo === true;
              return (
                <tr key={e.id} style={LINHA_ESTILO}>
                  <td className={`${TD_COMPACTO} font-semibold text-slate-900`}>{e.nome}</td>
                  <td className={`${TD_COMPACTO}`}>{tk ? (tk.token ? "Configurado" : <span className="text-slate-500">Não configurado</span>) : "—"}</td>
                  <td className={`${TD_COMPACTO}`}>
                    {ligada ? (
                      <span className="font-semibold text-emerald-700">Ligada desde {a?.ligado_em ? formatDateTime(a.ligado_em) : "—"}</span>
                    ) : (
                      <span className="text-slate-500">Desligada{a?.desligado_em ? ` em ${formatDateTime(a.desligado_em)}` : ""}</span>
                    )}
                  </td>
                  <td className={`${TD_COMPACTO} text-slate-600`}>{a?.ultima_rodada_em ? formatDateTime(a.ultima_rodada_em) : "—"}</td>
                  <td className={`${TD_COMPACTO}`}>
                    {confirmar?.id === e.id ? (
                      <div className="flex flex-wrap justify-end gap-2">
                        <span className="text-xs text-slate-600">{confirmar.ativo ? "Ligar a automação desta empresa?" : "Desligar?"}</span>
                        <button type="button" disabled={gravando !== null} onClick={aplicar}
                          className={LINHA_PRIMARIO}>Confirmar</button>
                        <button type="button" onClick={() => setConfirmar(null)}
                          className={LINHA_SECUNDARIO}>Voltar</button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap justify-end gap-2">
                        <button type="button" onClick={() => { setSimEmpresa(e.id); setSimLinhas(null); }}
                          className={LINHA_SECUNDARIO}>Simular</button>
                        <button type="button" onClick={() => { setAviso(""); setConfirmar({ id: e.id, ativo: !ligada }); }}
                          className={ligada ? LINHA_PERIGO : LINHA_SUCESSO}>
                          {ligada ? "Desligar" : "Ligar"}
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

      {simEmpresa !== null && (
        <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-sm font-semibold text-slate-900">
            Simular a rodada de {empresas.find((e) => e.id === simEmpresa)?.nome}: só consulta a Focus, não registra ciência nem cria título.
          </p>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
            <label className="flex items-center gap-2 text-sm text-slate-600">
              Como se tivesse sido ligada em
              <input type="datetime-local" value={simData} onChange={(ev) => setSimData(ev.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-2 py-1.5 text-sm" />
            </label>
            <button type="button" disabled={simulando} onClick={simular}
              className={BOTAO_PRIMARIO}>
              {simulando ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Simular
            </button>
            <button type="button" onClick={() => { setSimEmpresa(null); setSimLinhas(null); }} className="text-sm font-semibold text-slate-500">Fechar</button>
          </div>
          {simLinhas && (
            <>
              <p className="mt-3 text-sm text-slate-700">
                {simLinhas.length} nota(s) ·{" "}
                {Object.entries(contagem).map(([k, v]) => `${k === "TITULO" ? "criaria título" : k === "QUADRO_DEPOIS_DO_XML" ? "quadro depois do XML" : rotuloDecisao(k).toLowerCase()}: ${v}`).join(" · ")}
              </p>
              <div className="mt-2 max-h-[480px] overflow-auto rounded-xl border border-slate-200 bg-white">
                <table className="w-full min-w-[900px] text-xs">
                  <thead className="sticky top-0 bg-slate-50 text-left uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-2 py-2">Emissão</th>
                      <th className="px-2 py-2">Emitente</th>
                      <th className="px-2 py-2 text-right">Valor</th>
                      <th className="px-2 py-2">O que faria</th>
                      <th className="px-2 py-2">Motivo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {simLinhas.map((l) => (
                      <tr key={l.chave} style={LINHA_ESTILO}>
                        <td className="px-2 py-1.5 whitespace-nowrap">{l.emissao ? formatDateTime(l.emissao) : "—"}</td>
                        <td className="px-2 py-1.5">{l.emitente}</td>
                        <td className="px-2 py-1.5 text-right">{formatCurrency(l.valor)}</td>
                        <td className="px-2 py-1.5 font-semibold">{rotuloDecisao(decisaoVisivel(l.decisao, l.motivo))}</td>
                        <td className="px-2 py-1.5 text-slate-600">
                          {l.motivo}
                          {l.depoisDoXml && (
                            <span className={`block ${l.depoisDoXml.titulo ? "text-emerald-700" : "text-amber-800"}`}>
                              Depois do XML: {l.depoisDoXml.motivo}
                              {l.depoisDoXml.parcelas ? ` Parcelas: ${l.depoisDoXml.parcelas.map((p) => `${p.vencimento} R$ ${p.valor}`).join("; ")}.` : ""}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
