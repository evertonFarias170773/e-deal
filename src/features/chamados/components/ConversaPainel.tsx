"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ImagePlus, Loader2, Mic, Plus, RotateCcw, Send, Square, X } from "lucide-react";
import { useAppToast } from "@/components/common/AppToast";
import {
  imagemDaAreaDeTransferencia,
  prepararImagemParaEnvio,
  tipoDeImagemAceito,
  type ImagemPreparada
} from "@/features/maestro/core/simple/maestro-imagem.client";
import { ChamadoCartao } from "@/features/chamados/components/ChamadoCartao";
import { PrintDaMensagem } from "@/features/chamados/components/PrintDaMensagem";
import { useDitado } from "@/features/chamados/hooks/useDitado";
import {
  enviarMensagem,
  lerMensagens,
  listarChamados,
  listarConversas,
  type ChamadoComUso
} from "@/features/chamados/services/chamados.service";
import { MAX_PRINTS_POR_MENSAGEM, MAX_TEXTO, type Conversa, type MensagemDaTela } from "@/features/chamados/types";

type Props = {
  userId: string;
  /** Gestor vê o texto pronto e o custo dos chamados. */
  gestor: boolean;
  conversaId: number | null;
  onTrocarConversa: (id: number | null) => void;
};

type Pendente = { texto: string; previews: string[] };

const cartao = { background: "var(--card)", borderColor: "var(--border)", color: "var(--foreground)" };

export function ConversaPainel({ userId, gestor, conversaId, onTrocarConversa }: Props) {
  const { showToast } = useAppToast();
  const [conversas, setConversas] = useState<Conversa[]>([]);
  const [mensagens, setMensagens] = useState<MensagemDaTela[]>([]);
  const [chamados, setChamados] = useState<ChamadoComUso[]>([]);
  const [aguardando, setAguardando] = useState(false);
  const [texto, setTexto] = useState("");
  const [prints, setPrints] = useState<ImagemPreparada[]>([]);
  const [pendente, setPendente] = useState<Pendente | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const arquivo = useRef<HTMLInputElement>(null);
  const fim = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLTextAreaElement>(null);
  const conversaAtual = useRef(conversaId);

  // O ditado só preenche o campo. Enquanto ouve, o campo e o envio ficam travados.
  const { disponivel: temDitado, ouvindo, alternar: alternarDitado, desligar: desligarDitado } = useDitado({
    maximo: MAX_TEXTO,
    aoTexto: setTexto,
    aoFim: (aviso) => {
      // O aviso é uma janela: focar o campo atrás dela deixaria um Enter enviar sem revisão.
      if (aviso) showToast({ type: "error", title: "Ditado", description: aviso });
      else campo.current?.focus();
    }
  });
  useEffect(() => desligarDitado, [conversaId, desligarDitado]);

  // Conversa de outra pessoa (aberta pela lista do gestor) é só leitura.
  const minha = conversaId === null || conversas.some((c) => c.id === conversaId);

  const carregar = useCallback(async (id: number | null) => {
    const [lista, conversa, doChat] = await Promise.all([
      listarConversas(userId),
      id ? lerMensagens(id) : Promise.resolve({ mensagens: [], aguardando: false }),
      id ? listarChamados({ gestor, conversaId: id }) : Promise.resolve([])
    ]);
    if (conversaAtual.current !== id) return;
    setConversas(lista);
    setMensagens(conversa.mensagens);
    setAguardando(conversa.aguardando);
    setChamados([...doChat].reverse());
  }, [userId, gestor]);

  useEffect(() => {
    conversaAtual.current = conversaId;
    let vivo = true;
    carregar(conversaId).catch((e: unknown) => vivo && setErro(e instanceof Error ? e.message : "Não foi possível abrir a conversa."));
    return () => {
      vivo = false;
    };
  }, [conversaId, carregar]);

  useEffect(() => {
    fim.current?.scrollIntoView({ block: "nearest" });
  }, [mensagens, pendente, chamados]);

  const juntarPrint = async (blob: Blob) => {
    if (!tipoDeImagemAceito(blob.type)) {
      showToast({ type: "error", title: "Arquivo não aceito", description: "O print precisa ser PNG, JPEG ou WebP." });
      return;
    }
    try {
      const pronta = await prepararImagemParaEnvio(blob);
      setPrints((atual) => (atual.length >= MAX_PRINTS_POR_MENSAGEM ? atual : [...atual, pronta]));
    } catch (e) {
      showToast({ type: "error", title: "Print não anexado", description: e instanceof Error ? e.message : "Tente de novo." });
    }
  };

  const enviar = async (repetir: boolean) => {
    const digitado = texto.trim();
    if (enviando || ouvindo || (!repetir && !digitado && prints.length === 0)) return;
    const enviados = prints;
    setEnviando(true);
    setErro(null);
    if (!repetir) {
      setPendente({ texto: digitado, previews: enviados.map((p) => p.preview) });
      setTexto("");
      setPrints([]);
    }

    const r = await enviarMensagem(
      repetir ? { conversaId, repetir: true } : { conversaId, texto: digitado, imagens: enviados.map((p) => p.imagem) }
    );
    const id = r.conversaId;
    let gravou = r.ok;
    if (id) {
      conversaAtual.current = id;
      if (id !== conversaId) onTrocarConversa(id);
      try {
        await carregar(id);
        gravou = gravou || (await lerMensagens(id)).aguardando;
      } catch {
        // a mensagem de erro abaixo já orienta
      }
    }
    if (!r.ok) {
      setErro(r.mensagem);
      // Não chegou ao banco: devolve o que foi digitado, para não perder.
      if (!repetir && !gravou) {
        setTexto(digitado);
        setPrints(enviados);
      }
    }
    setPendente(null);
    setEnviando(false);
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside className="min-w-0 space-y-2">
        <button
          type="button"
          disabled={enviando}
          onClick={() => {
            setErro(null);
            onTrocarConversa(null);
          }}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-bold disabled:opacity-60"
          style={cartao}
        >
          <Plus className="h-4 w-4" />
          Nova conversa
        </button>
        <ul className="flex gap-2 overflow-x-auto lg:max-h-[60vh] lg:flex-col lg:overflow-y-auto" aria-label="Conversas anteriores">
          {conversas.map((c) => (
            <li key={c.id} className="shrink-0">
              <button
                type="button"
                disabled={enviando}
                aria-current={c.id === conversaId}
                onClick={() => {
                  setErro(null);
                  onTrocarConversa(c.id);
                }}
                className="w-56 truncate rounded-xl border px-3 py-2 text-left text-sm disabled:opacity-60 lg:w-full"
                style={c.id === conversaId ? { ...cartao, borderColor: "var(--primary)", fontWeight: 600 } : cartao}
              >
                {c.titulo}
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <section className="min-w-0 space-y-4">
        <div className="rounded-2xl border" style={cartao}>
          <div className="max-h-[55vh] min-h-64 space-y-3 overflow-y-auto p-4" aria-live="polite">
            {mensagens.length === 0 && !pendente ? (
              <p className="mx-auto max-w-lg py-14 text-center text-sm leading-6" style={{ color: "var(--muted)" }}>
                Conte o que está errado do jeito que você falaria. Cole o print com Ctrl+V e diga o número do pedido, da cobrança ou da nota, se
                souber.
              </p>
            ) : null}
            {mensagens.map((m) => (
              <Balao key={m.id} daPessoa={m.origem === "PESSOA"} texto={m.texto}>
                {m.anexos.map((id) => (
                  <PrintDaMensagem key={id} id={id} />
                ))}
              </Balao>
            ))}
            {pendente ? (
              <Balao daPessoa texto={pendente.texto}>
                {pendente.previews.map((p, i) => (
                  // eslint-disable-next-line @next/next/no-img-element -- miniatura local (data:)
                  <img key={i} src={p} alt="Print enviado" className="max-h-40 rounded-lg" />
                ))}
              </Balao>
            ) : null}
            {enviando ? (
              <p className="flex items-center gap-2 text-sm" style={{ color: "var(--muted)" }}>
                <Loader2 className="h-4 w-4 animate-spin" />
                Consultando os dados. Pode levar até um minuto.
              </p>
            ) : null}
            <div ref={fim} />
          </div>

          {erro || (aguardando && !enviando && minha) ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-900/30 dark:text-amber-200"
            >
              <span>{erro ?? "A última mensagem ficou sem resposta."}</span>
              {aguardando && !enviando && minha ? (
                <button
                  type="button"
                  disabled={ouvindo}
                  onClick={() => void enviar(true)}
                  className="inline-flex items-center gap-1.5 font-bold disabled:opacity-50"
                >
                  <RotateCcw className="h-4 w-4" />
                  Tentar de novo
                </button>
              ) : null}
            </div>
          ) : null}

          {minha ? (
            <form
              className="border-t p-3"
              style={{ borderColor: "var(--border)" }}
              onSubmit={(e) => {
                e.preventDefault();
                void enviar(false);
              }}
            >
              {prints.length > 0 ? (
                <div className="mb-2 flex flex-wrap gap-2">
                  {prints.map((p, i) => (
                    <span key={i} className="relative">
                      {/* eslint-disable-next-line @next/next/no-img-element -- miniatura local (data:) */}
                      <img src={p.preview} alt={`Print ${i + 1}`} className="h-16 rounded-lg border" style={{ borderColor: "var(--border)" }} />
                      <button
                        type="button"
                        aria-label={`Tirar print ${i + 1}`}
                        onClick={() => setPrints((atual) => atual.filter((_, j) => j !== i))}
                        className="absolute -right-2 -top-2 rounded-full bg-slate-800 p-1 text-white"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              ) : null}
              {ouvindo ? (
                <p role="status" className="mb-2 flex items-center gap-2 text-sm font-semibold text-red-700 dark:text-red-300">
                  <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-600" />
                  Ouvindo... Clique no botão vermelho para parar e revisar.
                </p>
              ) : null}
              <div className="flex items-end gap-2">
                <button
                  type="button"
                  aria-label="Anexar print"
                  title="Anexar print"
                  disabled={enviando || prints.length >= MAX_PRINTS_POR_MENSAGEM}
                  onClick={() => arquivo.current?.click()}
                  className="rounded-xl border p-2.5 disabled:opacity-50"
                  style={{ borderColor: "var(--border)" }}
                >
                  <ImagePlus className="h-5 w-5" />
                </button>
                {temDitado ? (
                  <button
                    type="button"
                    aria-label={ouvindo ? "Parar de ouvir" : "Falar"}
                    title={ouvindo ? "Parar de ouvir" : "Falar"}
                    disabled={enviando}
                    onClick={() => alternarDitado(texto)}
                    className={`rounded-xl border p-2.5 disabled:opacity-50 ${ouvindo ? "border-red-600 bg-red-600 text-white" : ""}`}
                    style={ouvindo ? undefined : { borderColor: "var(--border)" }}
                  >
                    {ouvindo ? <Square className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                  </button>
                ) : null}
                <input
                  ref={arquivo}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const escolhido = e.target.files?.[0];
                    e.target.value = "";
                    if (escolhido) void juntarPrint(escolhido);
                  }}
                />
                <textarea
                  ref={campo}
                  readOnly={ouvindo}
                  aria-label="Descreva o problema"
                  placeholder="Descreva o problema"
                  rows={2}
                  maxLength={MAX_TEXTO}
                  value={texto}
                  disabled={enviando}
                  onChange={(e) => setTexto(e.target.value)}
                  onPaste={(e) => {
                    const colada = imagemDaAreaDeTransferencia(e.clipboardData?.items ?? null);
                    if (!colada) return;
                    e.preventDefault();
                    void juntarPrint(colada);
                  }}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
                    e.preventDefault();
                    void enviar(false);
                  }}
                  className="min-h-11 min-w-0 flex-1 resize-y rounded-xl border px-3 py-2 text-sm"
                  style={{ background: "var(--background)", borderColor: "var(--border)", color: "var(--foreground)" }}
                />
                <button
                  type="submit"
                  disabled={enviando || ouvindo || (!texto.trim() && prints.length === 0)}
                  className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold disabled:opacity-50"
                  style={{ background: "var(--primary)", color: "var(--primary-foreground)" }}
                >
                  <Send className="h-4 w-4" />
                  Enviar
                </button>
              </div>
            </form>
          ) : (
            <p className="border-t px-4 py-3 text-sm" style={{ borderColor: "var(--border)", color: "var(--muted)" }}>
              Conversa de outra pessoa, só para leitura.
            </p>
          )}
        </div>

        {chamados.length > 0 ? (
          <div className="space-y-2.5">
            <h2 className="text-sm font-semibold" style={{ color: "var(--foreground)" }}>
              Chamados desta conversa
            </h2>
            {chamados.map((c) => (
              <ChamadoCartao key={c.id} chamado={c} />
            ))}
          </div>
        ) : null}
      </section>
    </div>
  );
}

function Balao({ daPessoa, texto, children }: { daPessoa: boolean; texto: string; children?: React.ReactNode }) {
  return (
    <div className={daPessoa ? "flex justify-end" : "flex justify-start"}>
      <div
        className="max-w-[85%] space-y-2 whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 text-sm leading-6"
        style={
          daPessoa
            ? { background: "var(--primary)", color: "var(--primary-foreground)" }
            : { background: "var(--background)", color: "var(--foreground)" }
        }
      >
        {children}
        {texto ? <p>{texto}</p> : null}
      </div>
    </div>
  );
}
