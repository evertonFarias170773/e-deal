"use client";

/**
 * AWB da Azul DENTRO do Despachar (09/12/2026, decisao do Everton) — no modelo da
 * prepostagem dos Correios. Antes era um item solto do card ("Emitir AWB Azul").
 *
 * QUANDO APARECE: o Despachar mostra esta secao quando o despacho e CIF, por
 * transportadora, com a transportadora do cadastro 808 (`ID_TRANSPORTADORA_AZUL`).
 * Como a prepostagem dos Correios, NAO e obrigatoria para despachar: o 808 tambem
 * leva envio que nao e da Azul.
 *
 * SEM COLETA E SEM ENTREGA: a Ideal leva a carga a base de origem e o cliente retira
 * na base da Azul do destino. A EXPEDICAO ESCOLHE a base (decisao do Everton, 21/12/2026,
 * caso 26869): lista das unidades elegiveis da UF do destino, com a base que a Azul
 * localiza para o CEP como sugestao, e busca por cidade. Depois da AWB emitida a base
 * nao muda (so cancelando a AWB).
 *
 * GRAVA ANTES (como a prepostagem): "Preparar" e "Emitir" salvam o formulario do
 * Despachar primeiro, porque o servidor le o pedido PERSISTIDO (endereco, volumes,
 * destinatario). A emissao cria contrato e cobranca reais e nao tem desfazer.
 *
 * A ETIQUETA da Azul sai pelo botao grande de etiqueta do Despachar, que vira
 * "Etiqueta Azul" depois da AWB emitida (lib/etiqueta-do-pedido).
 */

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Loader2, MapPin, Plus, Search, Trash2 } from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase/client";
import { formatCurrency } from "@/lib/formatters/currency";
import {
  avisoFreteDaBaseAzul,
  filtrarRetiradaAzul,
  NATUREZA_PADRAO_AZUL,
  retiradaAtendeServico,
  servicoAzulDaProposta,
  SOMA_MINIMA_DIMENSOES_CM,
  validarNaturezaProduto,
  validarPesoDoServico,
  validarVolumes,
  type VolumeAzul
} from "../lib/azul-awb";
import { emitirAwbAzul, prepararAwbAzul, type PreparoAzul, type RastreioDaAwb } from "../services/azul.client";

const inputClass =
  "w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100";
const labelClass = "mb-1 block text-xs font-bold uppercase tracking-wide text-slate-500";

type LinhaVolume = { altura: string; largura: string; comprimento: string; peso: string; quantidade: string };

const numero = (texto: string): number => Number(String(texto).trim().replace(",", "."));

function linhasIniciais(preparo: PreparoAzul): LinhaVolume[] {
  const peso = preparo.pesoPorVolumeKg !== null ? String(preparo.pesoPorVolumeKg).replace(".", ",") : "";
  const agrupar = preparo.qtdVolumes > 10;
  const quantidadeLinhas = agrupar ? 1 : preparo.qtdVolumes;
  return Array.from({ length: quantidadeLinhas }, () => ({
    altura: "",
    largura: "",
    comprimento: "",
    peso,
    quantidade: agrupar ? String(preparo.qtdVolumes) : "1"
  }));
}


export function AzulSecaoDespacho({
  idInt,
  awb,
  status,
  awbCancelada,
  motivoCancelamento,
  motivoBloqueioExterno,
  freteServico,
  ocupado,
  salvarAntes,
  onEmitida
}: {
  idInt: number;
  /** AWB ja gravada (lista) ou emitida nesta sessao. */
  awb: string | null;
  /** `expedicoes.azul_status`. */
  status: string | null;
  /** AWB cancelada na Azul que fica registrada no pedido (azul_status CANCELADA, 15/12/2026). */
  awbCancelada?: string | null;
  /** `expedicoes.azul_cancelada_motivo`. */
  motivoCancelamento?: string | null;
  /** O que barra preparar/emitir do lado do Despachar (faltantes, trava de frete, NF, permissao). Nulo = livre. */
  motivoBloqueioExterno: string | null;
  /** Servico da cotacao escolhida, para pre-selecionar. */
  freteServico?: string | null;
  /** O Despachar esta gravando outra coisa. */
  ocupado: boolean;
  /** Grava o formulario do Despachar. `false` = nao gravou (o toast ja saiu). */
  salvarAntes: () => Promise<boolean>;
  onEmitida: (awb: string, ambiente: "sandbox" | "producao", rastreio: RastreioDaAwb | undefined) => void;
}) {
  const [preparo, setPreparo] = useState<PreparoAzul | null>(null);
  const [preparando, setPreparando] = useState(false);
  const [erroPreparo, setErroPreparo] = useState<string | null>(null);
  // Servico = o do frete escolhido na proposta (decisao do Everton, 21/12/2026): so informacao.
  const servicoProposta = servicoAzulDaProposta(freteServico);
  const servico = servicoProposta.ok ? servicoProposta.servico : null;
  const avisoServico = servicoProposta.ok ? null : servicoProposta.mensagem;
  const [natureza, setNatureza] = useState(NATUREZA_PADRAO_AZUL);
  const [unidadeDestino, setUnidadeDestino] = useState("");
  const [buscaBase, setBuscaBase] = useState("");
  // Base gravada com a AWB (azul_base_destino): da emissao desta sessao ou lida do banco.
  const [baseDaAwb, setBaseDaAwb] = useState<{ base: string; nome: string; cidade: string; uf: string } | null>(null);
  const [linhas, setLinhas] = useState<LinhaVolume[]>([]);
  const [ie, setIe] = useState("");
  const [isento, setIsento] = useState(false);
  const [email, setEmail] = useState("");
  const [telefone, setTelefone] = useState("");
  const [emitindo, setEmitindo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  // AWB ja existente no pedido ou no mesmo despacho (rota responde JA_TEM_AWB, 15/12/2026):
  // a emissao so sai com a confirmacao marcada.
  const [awbExistente, setAwbExistente] = useState<string | null>(null);
  const [confirmouOutraAwb, setConfirmouOutraAwb] = useState(false);

  const volumes: VolumeAzul[] = useMemo(
    () =>
      linhas.map((l) => ({
        altura: numero(l.altura),
        largura: numero(l.largura),
        comprimento: numero(l.comprimento),
        pesoKg: numero(l.peso),
        quantidade: numero(l.quantidade)
      })),
    [linhas]
  );

  // AWB emitida: le a base gravada (migration 20261221a). Sem a coluna ou sem valor, o
  // quadro so nao mostra a base; a etiqueta e a minuta trazem a base que a Azul devolve.
  useEffect(() => {
    if (!awb || baseDaAwb) return;
    let vivo = true;
    void (async () => {
      const client = getSupabaseClient();
      if (!client) return;
      const { data, error } = await client.from("expedicoes").select("azul_base_destino").eq("id_int", idInt).maybeSingle();
      const base = error ? "" : String((data as { azul_base_destino?: string | null } | null)?.azul_base_destino ?? "").trim();
      if (!base || !vivo) return;
      const { data: u } = await client.from("azul_unidades").select("nome, cidade, uf").eq("base", base).maybeSingle();
      if (vivo) setBaseDaAwb({ base, nome: String(u?.nome ?? ""), cidade: String(u?.cidade ?? ""), uf: String(u?.uf ?? "") });
    })();
    return () => {
      vivo = false;
    };
  }, [awb, baseDaAwb, idInt]);

  if (awb) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200">
        <p className="font-bold">AWB Azul {awb}</p>
        {baseDaAwb ? (
          <p className="mt-1">
            O cliente retira em <strong>{baseDaAwb.base}</strong>
            {baseDaAwb.nome ? ` · ${baseDaAwb.nome}` : ""}
            {baseDaAwb.cidade ? ` · ${baseDaAwb.cidade}/${baseDaAwb.uf}` : ""}. A base não muda mais: só cancelando a AWB.
          </p>
        ) : null}
        <p className="mt-1">A etiqueta da Azul sai pelo botão de etiqueta, abaixo. Uma AWB por pedido.</p>
      </div>
    );
  }
  // AWB cancelada COM motivo libera outra (decisao do Everton, 21/12/2026, caso 26869):
  // vira aviso acima da secao. Sem motivo, segue o bloqueio de antes.
  const canceladaComMotivo = status === "CANCELADA" && Boolean(String(motivoCancelamento ?? "").trim());
  const avisoCancelada = canceladaComMotivo ? (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-2 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-300">
      <p className="font-bold">AWB Azul {awbCancelada ?? ""} cancelada</p>
      <p className="mt-1">Motivo: {motivoCancelamento}</p>
      <p className="mt-1">Não imprima a etiqueta nem a minuta dessa AWB. Prepare e emita a nova AWB abaixo, escolhendo a base de retirada.</p>
    </div>
  ) : null;
  if (status === "CANCELADA" && !canceladaComMotivo) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-300">
        <p className="font-bold">AWB Azul {awbCancelada ?? ""} cancelada</p>
        {motivoCancelamento ? <p className="mt-1">Motivo: {motivoCancelamento}</p> : null}
        <p className="mt-1">Não imprima a etiqueta desta AWB. Sem o motivo do cancelamento registrado, o sistema não emite outra AWB para este pedido: fale com o ADM.</p>
      </div>
    );
  }
  if (status === "INCERTA") {
    return (
      <p className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        A última emissão da AWB Azul ficou incerta (a Azul não respondeu). Confira no portal da Azul se ela foi criada antes de qualquer nova tentativa.
      </p>
    );
  }
  if (status === "EMITINDO") {
    return (
      <p className="rounded-2xl border border-sky-200 bg-sky-50 p-3 text-xs text-sky-900 dark:border-sky-900 dark:bg-sky-950/30 dark:text-sky-200">
        Emissão da AWB Azul em andamento. Aguarde alguns segundos e reabra a janela.
      </p>
    );
  }

  const motivoBloqueio =
    motivoBloqueioExterno ||
    avisoServico ||
    validarNaturezaProduto(natureza) ||
    validarVolumes(volumes) ||
    validarPesoDoServico(servico, volumes) ||
    (!unidadeDestino.trim() && "Escolha a base de retirada da Azul.") ||
    (!isento && !ie.trim() && "Informe a inscrição estadual do destinatário ou marque Isento.") ||
    (!email.trim() && "Informe o e-mail do destinatário.") ||
    (!telefone.trim() && "Informe o telefone do destinatário.") ||
    null;

  async function preparar() {
    if (preparando || ocupado || motivoBloqueioExterno || avisoServico) return;
    setPreparando(true);
    setErroPreparo(null);
    const salvo = await salvarAntes();
    if (!salvo) {
      setPreparando(false);
      return;
    }
    const r = await prepararAwbAzul(idInt);
    setPreparando(false);
    if (!r.success) {
      setErroPreparo(r.errorMessage);
      return;
    }
    setPreparo(r);
    // Operador ainda nao mexeu: vale o padrao do servidor ("Papelaria" ou AZUL_PRODUTO_NATUREZA).
    setNatureza((atual) => (!atual.trim() || atual === NATUREZA_PADRAO_AZUL ? r.naturezaPadrao || NATUREZA_PADRAO_AZUL : atual));
    setUnidadeDestino(r.unidadesRetirada.find((u) => u.sugerida)?.base ?? r.baseDestino?.base ?? "");
    setBuscaBase("");
    setLinhas(linhasIniciais(r));
    setIe(r.destinatario.ie);
    setEmail(r.destinatario.email);
    setTelefone(r.destinatario.telefone);
  }

  function atualizar(i: number, campo: keyof LinhaVolume, valor: string) {
    setLinhas((atual) => atual.map((l, j) => (j === i ? { ...l, [campo]: valor } : l)));
    setErro(null);
  }

  async function emitir() {
    if (motivoBloqueio || !servico || emitindo || ocupado) return;
    if (awbExistente && !confirmouOutraAwb) return;
    setEmitindo(true);
    setErro(null);
    const salvo = await salvarAntes();
    if (!salvo) {
      setEmitindo(false);
      return;
    }
    const r = await emitirAwbAzul({
      idInt,
      servico,
      natureza: natureza.trim(),
      unidadeDestino: unidadeDestino.trim(),
      volumes,
      destinatario: { ie: ie.trim(), isento, email: email.trim(), telefone: telefone.trim() },
      confirmarAwbExistente: Boolean(awbExistente) && confirmouOutraAwb
    });
    setEmitindo(false);
    if (r.success) {
      const u = preparo?.unidadesRetirada.find((x) => x.base === (r.baseDestino ?? unidadeDestino.trim()));
      setBaseDaAwb(u ? { base: u.base, nome: u.nome, cidade: u.cidade, uf: u.uf } : { base: r.baseDestino ?? unidadeDestino.trim(), nome: "", cidade: "", uf: "" });
      onEmitida(r.awb, r.ambiente, r.rastreio);
    }
    else if (r.code === "JA_TEM_AWB") {
      setAwbExistente(r.errorMessage);
      setConfirmouOutraAwb(false);
    } else setErro(r.errorMessage);
  }

  if (!preparo) {
    return (
      <div className="space-y-2 rounded-2xl border border-sky-200 p-3 dark:border-sky-900">
        <p className={labelClass}>AWB Azul</p>
        {avisoCancelada}
        <p className="text-xs text-slate-600 dark:text-slate-300">
          Sem coleta e sem entrega: a Ideal leva a carga à base de origem e o cliente retira na base da Azul do destino.
        </p>
        <button
          type="button"
          disabled={preparando || ocupado || Boolean(motivoBloqueioExterno) || Boolean(avisoServico)}
          onClick={() => void preparar()}
          className="rounded-2xl bg-[#0b2f4a] px-4 py-2 text-xs font-bold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {preparando ? "Salvando e conferindo..." : "Preparar AWB Azul"}
        </button>
        {avisoServico ? (
          <p className="flex items-start gap-2 rounded-xl bg-amber-50 p-2 text-xs font-semibold text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            {avisoServico}
          </p>
        ) : servico ? (
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Serviço: <strong>{servico}</strong> (frete escolhido na proposta)
          </p>
        ) : null}
        {motivoBloqueioExterno ? (
          <p className="text-xs font-medium text-amber-700 dark:text-amber-400">{motivoBloqueioExterno}</p>
        ) : null}
        {erroPreparo ? (
          <p className="rounded-xl bg-amber-50 p-2 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">{erroPreparo}</p>
        ) : null}
      </div>
    );
  }

  const escolhidaBase = preparo.unidadesRetirada.find((u) => u.base === unidadeDestino) ?? null;
  const basesFiltradas = filtrarRetiradaAzul(preparo.unidadesRetirada, buscaBase);
  // So aviso, sem travar (teste de 21/12/2026: base de outra cidade pode mudar o STANDARD e o prazo).
  const avisoFreteBase = avisoFreteDaBaseAzul(escolhidaBase, { cidade: preparo.destinatario.cidade, uf: preparo.destinatario.uf });

  return (
    <div className="space-y-3 rounded-2xl border border-sky-200 p-3 dark:border-sky-900">
      <p className={labelClass}>AWB Azul</p>
      {avisoCancelada}
      {preparo.ambiente === "sandbox" ? (
        <p className="rounded-xl bg-sky-50 p-2 text-xs text-sky-900 dark:bg-sky-950/40 dark:text-sky-200">
          Ambiente de TESTE da Azul (sandbox). A AWB emitida aqui não é uma remessa real.
        </p>
      ) : (
        <p className="flex items-start gap-2 rounded-xl bg-amber-50 p-2 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          PRODUÇÃO: a emissão cria contrato e cobrança reais na Azul. É uma AWB por pedido.
        </p>
      )}

      <div className="rounded-xl border border-slate-200 p-2 text-xs text-slate-600 dark:border-slate-700 dark:text-slate-300">
        <p>
          <strong>NF-e</strong> {formatCurrency(preparo.nfe.valorTotal)} · emitida em {new Date(preparo.nfe.dataEmissao).toLocaleDateString("pt-BR")}
          {preparo.nfe.origemData === "autorizacao" ? " (data da autorização)" : ""}
        </p>
        <p className="mt-1">
          <strong>Destino</strong> {preparo.destinatario.nome} · {preparo.destinatario.cidade}/{preparo.destinatario.uf} · CEP {preparo.destinatario.cep}
        </p>
      </div>

      <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-2 text-xs text-slate-700 dark:border-sky-900 dark:bg-sky-950/30 dark:text-slate-200">
        <p className={labelClass}>Retirada na Azul</p>
        <p>Sem coleta e sem entrega: a Ideal leva a carga à base de origem e o cliente retira na base da Azul do destino.</p>
        {escolhidaBase ? (
          <p className="mt-2 flex items-start gap-1.5 text-sm text-slate-900 dark:text-slate-100">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-sky-700 dark:text-sky-300" />
            <span>
              O cliente retira em <strong>{escolhidaBase.base}</strong>
              {escolhidaBase.nome ? ` · ${escolhidaBase.nome}` : ""}
              {escolhidaBase.cidade ? ` · ${escolhidaBase.cidade}/${escolhidaBase.uf}` : ""}
            </span>
          </p>
        ) : (
          <p className="mt-2 text-sm font-semibold text-amber-800 dark:text-amber-300">Escolha abaixo a base onde o cliente vai retirar.</p>
        )}
        <div className="mt-2">
          <label className={labelClass} htmlFor={`busca-base-azul-${idInt}`}>
            Base de retirada ({preparo.destinatario.uf})
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              id={`busca-base-azul-${idInt}`}
              className={`${inputClass} pl-8`}
              value={buscaBase}
              onChange={(e) => setBuscaBase(e.target.value)}
              placeholder="Buscar por cidade, sigla ou nome"
            />
          </div>
          <div role="radiogroup" aria-label="Base de retirada da Azul" className="mt-2 max-h-56 space-y-1 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900">
            {basesFiltradas.length === 0 ? (
              <p className="p-2 text-slate-500">Nenhuma base da Azul encontrada{buscaBase ? ` para "${buscaBase}"` : ""}.</p>
            ) : (
              basesFiltradas.map((u) => {
                const atende = retiradaAtendeServico(u, servico);
                const marcada = u.base === unidadeDestino;
                return (
                  <label
                    key={u.base}
                    className={`flex cursor-pointer items-start gap-2 rounded-lg p-2 ${marcada ? "bg-sky-100 dark:bg-sky-900/50" : "hover:bg-slate-50 dark:hover:bg-slate-800"} ${atende ? "" : "cursor-not-allowed opacity-50"}`}
                  >
                    <input
                      type="radio"
                      name={`base-azul-${idInt}`}
                      className="mt-0.5"
                      checked={marcada}
                      disabled={!atende}
                      onChange={() => {
                        setUnidadeDestino(u.base);
                        setErro(null);
                      }}
                    />
                    <span>
                      <strong>{u.base}</strong> · {u.nome || "—"} · {u.cidade}/{u.uf}
                      {u.sugerida ? <span className="ml-1 rounded bg-sky-200 px-1 text-[10px] font-bold uppercase text-sky-900 dark:bg-sky-800 dark:text-sky-100">Sugerida pela Azul</span> : null}
                      {!atende && servico ? <span className="ml-1 text-[11px]">(não atende {servico})</span> : null}
                    </span>
                  </label>
                );
              })
            )}
          </div>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {preparo.unidadesRetirada.length} base(s) da Azul em {preparo.destinatario.uf}. A sugestão é a base que a Azul indica para o CEP do destino.
          </p>
        </div>
        {avisoFreteBase ? (
          <p className="mt-2 flex items-start gap-1.5 font-semibold text-amber-800 dark:text-amber-300">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {avisoFreteBase}
          </p>
        ) : null}
        {(escolhidaBase?.sugerida || !escolhidaBase ? preparo.avisosBase : []).map((aviso) => (
          <p key={aviso} className="mt-2 flex items-start gap-1.5 text-amber-800 dark:text-amber-300">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {aviso}
          </p>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className={labelClass}>Serviço</label>
          {/* So leitura: quem define e o comercial, no frete escolhido da proposta. */}
          <p className={`${inputClass} cursor-not-allowed bg-slate-50 font-semibold dark:bg-slate-900`} title="Definido pelo frete escolhido na proposta">
            {servico ?? "—"}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Do frete escolhido na proposta</p>
        </div>
        <div className="col-span-2">
          <label className={labelClass}>Natureza do produto</label>
          <input className={inputClass} value={natureza} onChange={(e) => setNatureza(e.target.value)} maxLength={100} />
        </div>
      </div>

      <div>
        <p className={labelClass}>Volumes (cm e kg)</p>
        <div className="space-y-2">
          {linhas.map((l, i) => {
            const soma = volumes[i].altura + volumes[i].largura + volumes[i].comprimento;
            const curta = Number.isFinite(soma) && soma > 0 && soma < SOMA_MINIMA_DIMENSOES_CM;
            return (
              <div key={i} className="grid grid-cols-[repeat(5,minmax(0,1fr))_auto] items-end gap-2">
                {(
                  [
                    ["comprimento", "Compr. cm"],
                    ["largura", "Largura cm"],
                    ["altura", "Altura cm"],
                    ["peso", "Peso kg"],
                    ["quantidade", "Qtd"]
                  ] as const
                ).map(([campo, rotulo]) => (
                  <div key={campo}>
                    {i === 0 && <span className="mb-1 block text-[10px] font-bold uppercase text-slate-500">{rotulo}</span>}
                    <input
                      className={`${inputClass} ${curta && campo !== "peso" && campo !== "quantidade" ? "border-amber-400" : ""}`}
                      inputMode="decimal"
                      value={l[campo]}
                      onChange={(e) => atualizar(i, campo, e.target.value)}
                      aria-label={`${rotulo} do volume ${i + 1}`}
                    />
                  </div>
                ))}
                <button
                  type="button"
                  disabled={linhas.length === 1}
                  onClick={() => setLinhas((atual) => atual.filter((_, j) => j !== i))}
                  aria-label={`Remover volume ${i + 1}`}
                  className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
                {curta && (
                  <p className="col-span-6 -mt-1 text-xs text-amber-700 dark:text-amber-300">
                    Soma {soma.toLocaleString("pt-BR")} cm — a Azul exige no mínimo {SOMA_MINIMA_DIMENSOES_CM} cm.
                  </p>
                )}
              </div>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => setLinhas((atual) => [...atual, { altura: "", largura: "", comprimento: "", peso: atual[0]?.peso ?? "", quantidade: "1" }])}
          className="mt-2 inline-flex items-center gap-1 rounded-xl px-2 py-1 text-xs font-semibold text-sky-700 hover:bg-sky-50 dark:text-sky-300 dark:hover:bg-sky-950/40"
        >
          <Plus className="h-3.5 w-3.5" /> Adicionar volume
        </button>
        <p className="mt-1 text-xs text-slate-500">
          Pedido com {preparo.qtdVolumes} volume(s). Comprimento, largura e altura são obrigatórios em todo volume e ficam gravados no pedido com a
          AWB. O peso abre com o peso da expedição dividido pelos volumes; confira e ajuste. Medidas iguais podem ser agrupadas na coluna Qtd.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelClass}>Inscrição estadual do destinatário</label>
          <input className={inputClass} value={isento ? "ISENTO" : ie} disabled={isento} onChange={(e) => setIe(e.target.value)} />
          <label className="mt-1 flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <input type="checkbox" checked={isento} onChange={(e) => setIsento(e.target.checked)} /> Isento
          </label>
          {!preparo.destinatario.ie && <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">O cadastro do cliente não tem inscrição estadual.</p>}
        </div>
        {(!preparo.destinatario.email || !preparo.destinatario.telefone) && (
          <div className="space-y-2">
            {!preparo.destinatario.email && (
              <div>
                <label className={labelClass}>E-mail do destinatário</label>
                <input className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
            )}
            {!preparo.destinatario.telefone && (
              <div>
                <label className={labelClass}>Telefone do destinatário</label>
                <input className={inputClass} value={telefone} onChange={(e) => setTelefone(e.target.value)} />
              </div>
            )}
          </div>
        )}
      </div>

      {erro && <p className="rounded-xl bg-rose-50 p-2 text-sm text-rose-800 dark:bg-rose-950/40 dark:text-rose-200">{erro}</p>}

      {awbExistente && (
        <div className="space-y-2 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
          <p className="flex items-start gap-2 font-semibold">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            {awbExistente}
          </p>
          <label className="flex items-center gap-2 font-semibold">
            <input type="checkbox" checked={confirmouOutraAwb} onChange={(e) => setConfirmouOutraAwb(e.target.checked)} />
            Confirmo: emitir outra AWB para este pedido
          </label>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => void emitir()}
          disabled={Boolean(motivoBloqueio) || emitindo || ocupado || (Boolean(awbExistente) && !confirmouOutraAwb)}
          className="inline-flex items-center gap-2 rounded-2xl bg-[#0b2f4a] px-4 py-2 text-xs font-bold text-white hover:bg-[#0a2740] disabled:cursor-not-allowed disabled:opacity-40"
        >
          {emitindo && <Loader2 className="h-4 w-4 animate-spin" />}
          {emitindo ? "Salvando e emitindo..." : awbExistente ? "Emitir outra AWB Azul" : "Emitir AWB Azul"}
        </button>
        {motivoBloqueio ? <p className="text-xs text-amber-700 dark:text-amber-400">{motivoBloqueio}</p> : null}
      </div>
    </div>
  );
}
