"use client";

import { useEffect, useRef, useState } from "react";
import { Download, ExternalLink, Loader2, Paperclip } from "lucide-react";
import { formatDateTime } from "@/lib/formatters/date";
import { ANEXO_CP_ACCEPT, TIPOS_ANEXO, rotuloTipoAnexo, tamanhoLegivel, tipoSugerido } from "../lib/anexos";
import { enviarAnexo, linkDoAnexo, listarAnexos, removerAnexo, type Anexo } from "../services/anexos.service";

/**
 * Quadro "Anexos" do título (Contas a Pagar, P4, 10/12/2026): nota, XML, boleto, contrato, recibo e
 * comprovante. Vários por título. Remover não apaga o arquivo: o anexo fica inativo, com motivo.
 */

const inputClass =
  "w-full rounded-2xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#0f9f9a] focus:ring-4 focus:ring-[#dff8f6]";

export function AnexosTituloCard({ tituloId, podeAnexar }: { tituloId: number; podeAnexar: boolean }) {
  const [anexos, setAnexos] = useState<Anexo[]>([]);
  const [carregado, setCarregado] = useState(false);
  const [recarga, setRecarga] = useState(0);
  const [mostrarRemovidos, setMostrarRemovidos] = useState(false);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [tipo, setTipo] = useState("");
  const [descricao, setDescricao] = useState("");
  const [removendo, setRemovendo] = useState<number | null>(null);
  const [motivo, setMotivo] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const campoArquivo = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let ativo = true;
    listarAnexos(tituloId).then((r) => {
      if (!ativo) return;
      if (r.ok) setAnexos(r.dado);
      else setErro(r.erro);
      setCarregado(true);
    });
    return () => {
      ativo = false;
    };
  }, [tituloId, recarga]);

  async function enviar() {
    if (!arquivo) return setErro("Escolha o arquivo.");
    setOcupado(true);
    setErro("");
    const r = await enviarAnexo(tituloId, arquivo, tipo, descricao);
    setOcupado(false);
    if (!r.ok) return setErro(r.erro);
    setArquivo(null);
    setTipo("");
    setDescricao("");
    if (campoArquivo.current) campoArquivo.current.value = "";
    setAviso("Anexo enviado.");
    setRecarga((n) => n + 1);
  }

  async function abrir(id: number, baixar: boolean) {
    // Abre a aba antes do await: depois dele o navegador trataria como pop-up.
    const aba = baixar ? null : window.open("", "_blank");
    const r = await linkDoAnexo(id, baixar);
    if (!r.ok) {
      aba?.close();
      return setErro(r.erro);
    }
    if (aba) aba.location.href = r.dado;
    else window.location.assign(r.dado);
  }

  async function remover(id: number) {
    if (!motivo.trim()) return setErro("Informe o motivo da remoção.");
    setOcupado(true);
    const r = await removerAnexo(id, motivo.trim());
    setOcupado(false);
    if (!r.ok) return setErro(r.erro);
    setRemovendo(null);
    setMotivo("");
    setAviso("Anexo removido. Ele continua no histórico do título.");
    setRecarga((n) => n + 1);
  }

  const visiveis = anexos.filter((a) => a.ativo || mostrarRemovidos);
  const removidos = anexos.filter((a) => !a.ativo).length;

  return (
    <section className="rounded-3xl border border-[#d7e5e8] bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-950">
          <Paperclip className="h-5 w-5 text-slate-500" /> Anexos
        </h2>
        {removidos > 0 && (
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" checked={mostrarRemovidos} onChange={(e) => setMostrarRemovidos(e.target.checked)} />
            Mostrar removidos ({removidos})
          </label>
        )}
      </div>

      {!carregado ? (
        <p className="flex items-center gap-2 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Carregando...</p>
      ) : visiveis.length === 0 ? (
        <p className="text-sm text-slate-500">Nenhum anexo.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {visiveis.map((a) => (
            <li key={a.id} className={`py-2.5 ${a.ativo ? "" : "opacity-60"}`}>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-900">
                    <span className="mr-2 rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">{rotuloTipoAnexo(a.tipo)}</span>
                    {a.nome_arquivo}
                  </p>
                  <p className="text-xs text-slate-500">
                    {tamanhoLegivel(a.tamanho_bytes)} · enviado em {formatDateTime(a.enviado_em)}
                    {a.descricao ? ` · ${a.descricao}` : ""}
                    {!a.ativo ? ` · removido em ${formatDateTime(a.removido_em ?? "")}: ${a.removido_motivo ?? ""}` : ""}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button type="button" onClick={() => abrir(a.id, false)} className="flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-sm font-semibold text-[#0f9f9a] hover:bg-teal-50">
                    <ExternalLink className="h-4 w-4" /> Abrir
                  </button>
                  <button type="button" onClick={() => abrir(a.id, true)} className="flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-sm font-semibold text-slate-600 hover:bg-slate-50">
                    <Download className="h-4 w-4" /> Baixar
                  </button>
                  {podeAnexar && a.ativo && removendo !== a.id && (
                    <button type="button" onClick={() => { setRemovendo(a.id); setMotivo(""); }} className="rounded-xl px-2.5 py-1.5 text-sm font-semibold text-red-600 hover:bg-red-50">
                      Remover
                    </button>
                  )}
                </div>
              </div>
              {removendo === a.id && (
                <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                  <input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Motivo da remoção" className={inputClass} />
                  <button type="button" disabled={ocupado} onClick={() => remover(a.id)} className="rounded-2xl border border-red-200 bg-white px-4 py-2 text-sm font-semibold text-red-700 disabled:opacity-60">
                    Confirmar remoção
                  </button>
                  <button type="button" onClick={() => setRemovendo(null)} className="rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700">
                    Voltar
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {podeAnexar && (
        <div className="mt-4 grid gap-3 rounded-2xl bg-slate-50 p-3 md:grid-cols-[1fr_12rem_1fr_auto] md:items-end">
          <label className="block space-y-1">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Arquivo</span>
            <input
              ref={campoArquivo}
              type="file"
              accept={ANEXO_CP_ACCEPT}
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null;
                setArquivo(f);
                if (f && !tipo) setTipo(tipoSugerido(f.name, f.type));
              }}
              className="block w-full text-sm"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Tipo do anexo</span>
            <select value={tipo} onChange={(e) => setTipo(e.target.value)} className={inputClass}>
              <option value="">Selecione...</option>
              {TIPOS_ANEXO.map((t) => <option key={t.valor} value={t.valor}>{t.rotulo}</option>)}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Descrição (opcional)</span>
            <input value={descricao} onChange={(e) => setDescricao(e.target.value)} className={inputClass} />
          </label>
          <button type="button" disabled={ocupado} onClick={enviar} className="rounded-2xl bg-[#0b2f4a] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
            {ocupado ? "Enviando..." : "Enviar anexo"}
          </button>
          <p className="text-xs text-slate-500 md:col-span-4">PDF, imagem (PNG, JPG, WEBP) ou XML, até 15 MB por arquivo.</p>
        </div>
      )}

      {erro && <p className="mt-3 text-sm font-medium text-red-600">{erro}</p>}
      {aviso && <p className="mt-3 text-sm font-medium text-emerald-700">{aviso}</p>}
    </section>
  );
}
