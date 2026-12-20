"use client";

import { useState } from "react";
import { Paperclip, Truck } from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase/client";
import { fetchComSessao, SessaoExpiradaError } from "@/lib/supabase/sessao";
import { formatCurrencyWithoutPrefix, parseCurrencyBR } from "@/lib/formatters/currency";
import { nomeTransportadoraCadastro } from "@/features/orcamentos/lib/modalidade-frete";
import {
  ANEXO_FRETE_MANUAL_MAX_BYTES,
  BUCKET_ANEXO_FRETE_MANUAL,
  normalizarFreteManual,
  tipoDoAnexo,
  validarFreteManual
} from "@/features/orcamentos/lib/frete-manual";
import type { DadosFreteManual } from "@/features/orcamentos/types";

type Transportadora = { id_cliente: number; nome: string | null; fantasia: string | null };

const campo =
  "w-full rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-[#0b2f4a] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100";
const rotulo = "block text-xs font-bold uppercase tracking-wide text-slate-500 mb-1";

/**
 * "Frete manual" da aba Fretes, em CIF (20/12/2026, lib/frete-manual).
 *
 * Nada vai ao banco aqui, fora o anexo (que sobe para o bucket privado e só
 * vira anexo do lançamento no Salvar da proposta). "Usar este frete" devolve os
 * dados conferidos; o card MANUAL nasce na tela e o Salvar grava o lançamento.
 */
export function FreteManualModal({
  transportadoras,
  pesoAtualGramas,
  inicial,
  onConfirmar,
  onVoltar
}: {
  transportadoras: Transportadora[];
  /** Peso dos itens agora: o valor inicial do peso considerado. */
  pesoAtualGramas: number;
  inicial?: DadosFreteManual | null;
  onConfirmar: (dados: DadosFreteManual) => void;
  onVoltar: () => void;
}) {
  const [idTransportadora, setIdTransportadora] = useState<number | null>(inicial?.idTransportadora ?? null);
  const [servico, setServico] = useState(inicial?.servico ?? "");
  const [valor, setValor] = useState(inicial ? formatCurrencyWithoutPrefix(inicial.valor) : "");
  const [prazo, setPrazo] = useState(inicial?.prazo ?? "");
  const [peso, setPeso] = useState(String(Math.round(inicial?.pesoConsiderado ?? pesoAtualGramas) || ""));
  const [contato, setContato] = useState(inicial?.contato ?? "");
  const [numero, setNumero] = useState(inicial?.numeroCotacao ?? "");
  const [semNumero, setSemNumero] = useState(Boolean(inicial && !inicial.numeroCotacao && inicial.semNumeroMotivo));
  const [motivo, setMotivo] = useState(inicial?.semNumeroMotivo ?? "");
  const [observacao, setObservacao] = useState(inicial?.observacao ?? "");
  const [anexo, setAnexo] = useState<{ caminho: string; nome: string } | null>(
    inicial?.anexoCaminho ? { caminho: inicial.anexoCaminho, nome: inicial.anexoNome ?? "anexo" } : null
  );
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const transportadora = transportadoras.find((t) => t.id_cliente === idTransportadora) ?? null;
  const pesoNumero = Number(String(peso).replace(/\./g, "").replace(",", "."));

  function montar(): DadosFreteManual & { semNumero: boolean } {
    return {
      idTransportadora: idTransportadora ?? 0,
      transportadoraNome: transportadora ? nomeTransportadoraCadastro(transportadora) ?? "" : "",
      servico,
      valor: valor.trim() === "" ? (Number.NaN as number) : (parseCurrencyBR(valor) ?? Number.NaN),
      prazo,
      pesoConsiderado: pesoNumero,
      contato,
      numeroCotacao: semNumero ? null : numero,
      semNumeroMotivo: semNumero ? motivo : null,
      anexoCaminho: anexo?.caminho ?? null,
      anexoNome: anexo?.nome ?? null,
      observacao,
      semNumero
    };
  }

  async function enviarAnexo(arquivo: File) {
    setErro(null);
    const tipo = tipoDoAnexo(arquivo.name, arquivo.type);
    if (!tipo) return setErro("Anexe um print (PNG, JPG, WEBP), um PDF ou um e-mail (.eml, .msg).");
    if (arquivo.size > ANEXO_FRETE_MANUAL_MAX_BYTES) return setErro("O anexo pode ter até 10 MB.");
    setEnviando(true);
    try {
      const res = await fetchComSessao("/api/fretes-manuais/anexo/preparar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome: arquivo.name, tipo: arquivo.type, tamanho: arquivo.size })
      });
      const prep = (await res.json().catch(() => ({}))) as { success?: boolean; message?: string; caminho?: string; token?: string; tipo?: string };
      if (!res.ok || !prep.success || !prep.caminho || !prep.token) {
        setErro(prep.message || "Não foi possível enviar o anexo.");
        return;
      }
      const client = getSupabaseClient();
      if (!client) return setErro("Não foi possível enviar o anexo.");
      const { error } = await client.storage
        .from(BUCKET_ANEXO_FRETE_MANUAL)
        .uploadToSignedUrl(prep.caminho, prep.token, arquivo, { contentType: prep.tipo || tipo });
      if (error) return setErro(`Falha ao enviar "${arquivo.name}": ${error.message}`);
      setAnexo({ caminho: prep.caminho, nome: arquivo.name });
    } catch (e) {
      setErro(e instanceof SessaoExpiradaError ? e.message : "Falha de conexão ao enviar o anexo.");
    } finally {
      setEnviando(false);
    }
  }

  function confirmar() {
    const dados = montar();
    const falta = validarFreteManual(dados);
    if (falta) return setErro(falta);
    onConfirmar(normalizarFreteManual(dados));
  }

  const pesoAbaixo = Number.isFinite(pesoNumero) && pesoNumero > 0 && pesoAtualGramas - pesoNumero >= 1;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/50 p-4" role="dialog" aria-modal="true" aria-labelledby="titulo-frete-manual">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-slate-100 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-start gap-3">
          <div className="shrink-0 rounded-2xl bg-amber-50 p-3 text-amber-600">
            <Truck className="h-6 w-6" />
          </div>
          <div>
            <h3 id="titulo-frete-manual" className="text-base font-bold leading-tight text-slate-900 dark:text-slate-100">Frete manual</h3>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Para o frete que não veio de card automático. Ao salvar a proposta, o Vibe grava quem lançou e quando.
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-3 md:grid-cols-2">
          <div className="md:col-span-2">
            <label className={rotulo} htmlFor="fm-transportadora">Transportadora *</label>
            <select
              id="fm-transportadora"
              value={idTransportadora ?? ""}
              onChange={(e) => setIdTransportadora(e.target.value === "" ? null : Number(e.target.value))}
              className={campo}
            >
              <option value="">— escolha a transportadora do cadastro —</option>
              {transportadoras.map((t) => (
                <option key={t.id_cliente} value={t.id_cliente}>
                  {nomeTransportadoraCadastro(t)}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label className={rotulo} htmlFor="fm-servico">Serviço ou descrição *</label>
            <input id="fm-servico" value={servico} onChange={(e) => setServico(e.target.value)} className={campo} placeholder="Ex.: Rodoviário, Azul Premium, Coleta dedicada" />
          </div>
          <div>
            <label className={rotulo} htmlFor="fm-valor">Valor cobrado (R$) *</label>
            <input id="fm-valor" inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} className={`${campo} text-right`} placeholder="0,00" />
          </div>
          <div>
            <label className={rotulo} htmlFor="fm-prazo">Prazo *</label>
            <input id="fm-prazo" value={prazo} onChange={(e) => setPrazo(e.target.value)} className={campo} placeholder="Ex.: 3 dias úteis" />
          </div>
          <div className="md:col-span-2">
            <label className={rotulo} htmlFor="fm-peso">Peso considerado na cotação (gramas) *</label>
            <input id="fm-peso" inputMode="numeric" value={peso} onChange={(e) => setPeso(e.target.value)} className={`${campo} text-right`} />
            <p className={`mt-1 text-xs ${pesoAbaixo ? "font-semibold text-rose-700" : "text-slate-500"}`}>
              {pesoAbaixo
                ? `O pedido pesa ${Math.round(pesoAtualGramas).toLocaleString("pt-BR")} g agora. Com o peso considerado abaixo disso, a cobrança e a liberação para produção ficam travadas até o frete ser atualizado.`
                : `É o peso que a transportadora cotou. Se o pedido ficar mais pesado depois, a cobrança e a liberação travam, como no card automático. Peso dos itens agora: ${Math.round(pesoAtualGramas).toLocaleString("pt-BR")} g.`}
            </p>
          </div>
          <div className="md:col-span-2">
            <label className={rotulo} htmlFor="fm-contato">Com quem falou na transportadora *</label>
            <input id="fm-contato" value={contato} onChange={(e) => setContato(e.target.value)} className={campo} placeholder="Nome do contato" />
          </div>
          <div className="md:col-span-2">
            <label className={rotulo} htmlFor="fm-numero">Número da cotação *</label>
            <input
              id="fm-numero"
              value={semNumero ? "" : numero}
              disabled={semNumero}
              onChange={(e) => setNumero(e.target.value)}
              className={`${campo} disabled:cursor-not-allowed disabled:opacity-60`}
            />
            <label className="mt-2 flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
              <input type="checkbox" checked={semNumero} onChange={(e) => setSemNumero(e.target.checked)} />
              Sem número (a transportadora não deu número)
            </label>
            {semNumero ? (
              <textarea
                aria-label="Motivo de a cotação não ter número"
                rows={2}
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                className={`${campo} mt-2`}
                placeholder="Por que a cotação não tem número? *"
              />
            ) : null}
          </div>
          <div className="md:col-span-2">
            <span className={rotulo}>Anexo da cotação (opcional)</span>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200">
                <Paperclip className="h-4 w-4" />
                {enviando ? "Enviando..." : anexo ? "Trocar anexo" : "Anexar print, PDF ou e-mail"}
                <input
                  type="file"
                  className="hidden"
                  disabled={enviando}
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.eml,.msg,application/pdf,image/png,image/jpeg,image/webp,message/rfc822"
                  onChange={(e) => {
                    const arquivo = e.target.files?.[0];
                    e.target.value = "";
                    if (arquivo) void enviarAnexo(arquivo);
                  }}
                />
              </label>
              {anexo ? (
                <span className="text-xs text-slate-600 dark:text-slate-300">
                  {anexo.nome}{" "}
                  <button type="button" onClick={() => setAnexo(null)} className="ml-1 font-bold text-rose-700 hover:underline">
                    tirar
                  </button>
                </span>
              ) : null}
            </div>
          </div>
          <div className="md:col-span-2">
            <label className={rotulo} htmlFor="fm-observacao">Observação (opcional)</label>
            <textarea id="fm-observacao" rows={2} value={observacao} onChange={(e) => setObservacao(e.target.value)} className={campo} />
          </div>
        </div>

        {erro ? (
          <p role="alert" className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-sm font-semibold text-rose-800">
            {erro}
          </p>
        ) : null}

        <div className="mt-5 flex justify-end gap-3">
          <button type="button" onClick={onVoltar} className="rounded-xl px-4 py-2.5 text-xs font-bold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900">
            Voltar
          </button>
          <button
            type="button"
            disabled={enviando}
            onClick={confirmar}
            className="rounded-xl bg-[#0b2f4a] px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:opacity-90 disabled:opacity-50"
          >
            Usar este frete
          </button>
        </div>
      </div>
    </div>
  );
}
