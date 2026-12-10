"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { FileUp, Loader2 } from "lucide-react";
import { formatCurrency } from "@/lib/formatters/currency";
import { formatDataCivil, hojeEmSaoPaulo } from "@/lib/formatters/date";
import { FORMAS_PAGAMENTO_TITULO, centavosParaTexto } from "../lib/titulos";
import {
  diferencaCentavos,
  itemInicial,
  itensParaBanco,
  somaPagoCentavos,
  textoDiferenca,
  validarBaixa,
  type DadosBaixaForm,
  type ItemBaixaForm,
  type ParcelaParaBaixa
} from "../lib/baixas";
import { complementarPendencia, enviarComprovante, lerContasAtivas, registrarBaixa, type ContaPagamento } from "../services/baixas.service";

/**
 * Contas a Pagar, P7 (10/12/2026): registrar o pagamento (baixa) de uma ou mais parcelas, com o
 * comprovante obrigatório. Também serve ao complemento de uma pendência (pagou a menos): uma parcela,
 * valor fixo no que faltou. Nada sai para o banco: registra o pagamento feito no banco.
 */

const inputClass =
  "w-full rounded-2xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#0f9f9a] focus:ring-4 focus:ring-[#dff8f6] disabled:bg-slate-100";

export function RegistrarBaixaPainel({
  parcelas,
  complemento,
  formaPadrao,
  onFeito,
  onCancelar
}: {
  parcelas: ParcelaParaBaixa[];
  /** Complemento de pendência: id e valor que faltou (positivo). */
  complemento?: { pendenciaId: number; valor: number };
  formaPadrao?: string | null;
  onFeito: (mensagem: string) => void;
  onCancelar: () => void;
}) {
  const hoje = useMemo(() => hojeEmSaoPaulo(), []);
  const [itens, setItens] = useState<ItemBaixaForm[]>(() =>
    parcelas.map((p) => (complemento ? { ...itemInicial(p), valor_pago: centavosParaTexto(Math.round(complemento.valor * 100)) } : itemInicial(p)))
  );
  const [dados, setDados] = useState<DadosBaixaForm>({ data_pagamento: hoje, conta_bancaria_id: "", forma_pagamento: formaPadrao ?? "", observacoes: "" });
  const [contas, setContas] = useState<ContaPagamento[]>([]);
  const [comprovante, setComprovante] = useState<File | null>(null);
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState("");
  const campoArquivo = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let ativo = true;
    lerContasAtivas().then((c) => {
      if (ativo) setContas(c);
    });
    return () => {
      ativo = false;
    };
  }, []);

  const empresaId = parcelas.find((p) => itens.find((i) => i.parcela_id === p.parcela_id)?.incluir)?.empresa_id ?? parcelas[0]?.empresa_id;
  const contasDaEmpresa = contas.filter((c) => c.empresa_id === empresaId);
  const mudarItem = (id: number, campo: keyof ItemBaixaForm, valor: string | boolean) =>
    setItens((xs) => xs.map((i) => (i.parcela_id === id ? { ...i, [campo]: valor } : i)));

  async function confirmar() {
    const problema = validarBaixa(parcelas, itens, dados, comprovante, hoje);
    if (problema) return setErro(problema);
    const primeiro = parcelas.find((p) => itens.find((i) => i.parcela_id === p.parcela_id)?.incluir);
    if (!primeiro || !comprovante) return;
    setGravando(true);
    setErro("");
    const envio = await enviarComprovante(primeiro.titulo_id, comprovante);
    if (!envio.ok) {
      setGravando(false);
      return setErro(envio.erro);
    }
    const base = { ...dados, comprovante: envio.dado };
    if (complemento) {
      const r = await complementarPendencia(complemento.pendenciaId, { ...base, valor_pago: itensParaBanco(itens)[0]?.valor_pago ?? "" });
      setGravando(false);
      if (!r.ok) return setErro(r.erro);
      return onFeito("Complemento registrado: a parcela ficou paga.");
    }
    const r = await registrarBaixa(itensParaBanco(itens), base);
    setGravando(false);
    if (!r.ok) return setErro(r.erro);
    onFeito(
      r.dado.pendencias > 0
        ? `Pagamento registrado (baixa nº ${r.dado.baixaId}). ${r.dado.pendencias} parcela(s) com diferença de valor ficaram pendentes de conferência.`
        : `Pagamento registrado (baixa nº ${r.dado.baixaId}).`
    );
  }

  return (
    <section className="rounded-3xl border-2 border-emerald-200 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-slate-950">{complemento ? "Registrar complemento" : "Registrar pagamento"}</h2>
      <p className="mt-1 text-sm text-slate-600">
        {complemento
          ? `Pagamento do que faltou: ${formatCurrency(complemento.valor)}. Anexe o comprovante.`
          : "Registra um pagamento já feito no banco. Valor pago diferente do valor da parcela deixa a parcela pendente de conferência."}
      </p>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              {!complemento && <th className="py-2 pr-2">Pagar</th>}
              <th className="py-2 pr-2">Parcela</th>
              <th className="py-2 pr-2">Vencimento</th>
              <th className="py-2 pr-2 text-right">A pagar</th>
              <th className="py-2 pr-2">Valor pago</th>
              <th className="py-2 pr-2">Juros</th>
              <th className="py-2 pr-2">Desconto</th>
            </tr>
          </thead>
          <tbody>
            {parcelas.map((p) => {
              const it = itens.find((i) => i.parcela_id === p.parcela_id)!;
              const devido = complemento ? complemento.valor : p.valor_a_pagar;
              const dif = it.incluir ? diferencaCentavos(devido, it.valor_pago) : null;
              return (
                <tr key={p.parcela_id} className="border-t border-slate-100 align-top">
                  {!complemento && (
                    <td className="py-2 pr-2 pt-4">
                      <input type="checkbox" aria-label={`Pagar título ${p.titulo_id} parcela ${p.parcela_numero}`} checked={it.incluir}
                        onChange={(e) => mudarItem(p.parcela_id, "incluir", e.target.checked)} className="h-4 w-4 accent-emerald-700" />
                    </td>
                  )}
                  <td className="py-2 pr-2 pt-4">
                    <span className="font-semibold">Título {p.titulo_id}</span> · {p.parcela_numero}/{p.parcelas_total}
                    <span className="block text-xs text-slate-500">{p.fornecedor_nome}</span>
                  </td>
                  <td className="py-2 pr-2 pt-4">{formatDataCivil(p.vencimento)}</td>
                  <td className="py-2 pr-2 pt-4 text-right font-semibold">{formatCurrency(devido)}</td>
                  <td className="py-2 pr-2">
                    <input disabled={!it.incluir || !!complemento} value={it.valor_pago} onChange={(e) => mudarItem(p.parcela_id, "valor_pago", e.target.value)} className={inputClass} />
                    {dif !== null && dif !== 0 && <span className="mt-1 block text-xs font-medium text-amber-800">{textoDiferenca(dif)}</span>}
                  </td>
                  <td className="py-2 pr-2"><input disabled={!it.incluir} value={it.juros} onChange={(e) => mudarItem(p.parcela_id, "juros", e.target.value)} placeholder="0,00" className={inputClass} /></td>
                  <td className="py-2 pr-2"><input disabled={!it.incluir} value={it.desconto} onChange={(e) => mudarItem(p.parcela_id, "desconto", e.target.value)} placeholder="0,00" className={inputClass} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-sm font-semibold text-slate-700">Total pago: {formatCurrency(somaPagoCentavos(itens) / 100)}</p>

      <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <label className="block space-y-1.5">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Data do pagamento</span>
          <input type="date" max={hoje} value={dados.data_pagamento} onChange={(e) => setDados({ ...dados, data_pagamento: e.target.value })} className={inputClass} />
        </label>
        <label className="block space-y-1.5">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Conta bancária</span>
          <select value={dados.conta_bancaria_id} onChange={(e) => setDados({ ...dados, conta_bancaria_id: e.target.value })} className={inputClass}>
            <option value="">{contasDaEmpresa.length ? "Selecione..." : "Nenhuma conta ativa desta empresa"}</option>
            {contasDaEmpresa.map((c) => <option key={c.id} value={c.id}>{c.apelido}</option>)}
          </select>
        </label>
        <label className="block space-y-1.5">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Forma de pagamento</span>
          <select value={dados.forma_pagamento} onChange={(e) => setDados({ ...dados, forma_pagamento: e.target.value })} className={inputClass}>
            <option value="">Selecione...</option>
            {FORMAS_PAGAMENTO_TITULO.map((f) => <option key={f.valor} value={f.valor}>{f.rotulo}</option>)}
          </select>
        </label>
        <label className="block space-y-1.5">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Observações</span>
          <input value={dados.observacoes} onChange={(e) => setDados({ ...dados, observacoes: e.target.value })} className={inputClass} />
        </label>
      </div>

      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <input ref={campoArquivo} type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/*" className="hidden"
          onChange={(e) => {
            setComprovante(e.target.files?.[0] ?? null);
            e.target.value = "";
          }} />
        <button type="button" onClick={() => campoArquivo.current?.click()}
          className="flex items-center justify-center gap-2 rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-900">
          <FileUp className="h-4 w-4" /> {comprovante ? "Trocar comprovante" : "Anexar comprovante"}
        </button>
        <span className="text-sm text-slate-600">{comprovante ? comprovante.name : "Obrigatório: PDF ou imagem do comprovante do banco."}</span>
      </div>

      {erro && <p className="mt-3 text-sm font-medium text-red-600">{erro}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" disabled={gravando} onClick={confirmar}
          className="flex items-center gap-1.5 rounded-2xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60">
          {gravando && <Loader2 className="h-4 w-4 animate-spin" />} {complemento ? "Confirmar complemento" : "Confirmar pagamento"}
        </button>
        <button type="button" disabled={gravando} onClick={onCancelar} className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700">
          Cancelar
        </button>
      </div>
    </section>
  );
}
