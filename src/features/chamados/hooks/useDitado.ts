"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

/**
 * Ditado do navegador (Web Speech API) para o campo do chat. Só preenche o texto:
 * nunca envia. O Vibe não recebe nem guarda áudio; no Chrome, quem transcreve
 * são os servidores do Google.
 */
type Resultados = ArrayLike<ArrayLike<{ transcript: string }>>;
export type Reconhecimento = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { results: Resultados }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type ClasseDeReconhecimento = new () => Reconhecimento;

const AVISOS: Record<string, string> = {
  "not-allowed": "O navegador bloqueou o microfone. Clique no ícone ao lado do endereço do site, permita o microfone e tente de novo.",
  "service-not-allowed": "O ditado está bloqueado neste navegador. Digite a mensagem.",
  "audio-capture": "Nenhum microfone encontrado. Confira se ele está ligado ao computador.",
  network: "O ditado precisa de internet e não conseguiu conexão. Tente de novo ou digite.",
  "no-speech": "Não ouvi nada. Clique no microfone e fale de novo.",
  limite: "A mensagem chegou ao tamanho máximo. Envie esta parte e continue em outra."
};
const AVISO_GERAL = "O ditado parou. Tente de novo ou digite.";
/** O Edge tem o ditado, mas costuma responder "network" mesmo com internet. */
const AVISO_EDGE = "O ditado funciona melhor no Google Chrome. Abra o Vibe no Chrome ou digite.";
const ehEdge = () => /\bEdg(A|iOS)?\//.test(navigator.userAgent);

export function juntarDitado(antes: string, falado: string): string {
  const fala = falado.replace(/\s+/g, " ").trim();
  if (!fala) return antes;
  return antes && !/\s$/.test(antes) ? `${antes} ${fala}` : antes + fala;
}

/**
 * Liga uma escuta. `aoTexto` recebe o campo inteiro a cada trecho; `aoFim` vem uma
 * vez, com o aviso quando houve problema. O trecho final pode chegar depois do
 * `parar`, por isso o fim é o do navegador, não o do clique.
 */
export function iniciarDitado(p: {
  Classe: ClasseDeReconhecimento;
  antes: string;
  maximo: number;
  aoTexto: (texto: string) => void;
  aoFim: (aviso: string | null) => void;
}): { parar: () => void; desligar: () => void } {
  const r = new p.Classe();
  let aviso: string | null = null;
  let ouviu = false;
  let parando = false;

  const soltar = () => {
    r.onresult = r.onerror = r.onend = null;
  };
  const parar = () => {
    // Segundo clique: o navegador não terminou sozinho, então corta.
    if (parando) return r.abort();
    parando = true;
    r.stop();
  };

  r.lang = "pt-BR";
  r.continuous = true;
  r.interimResults = true;
  r.onresult = (e) => {
    const falado = Array.from(e.results, (trecho) => trecho[0]?.transcript ?? "").join(" ");
    ouviu = ouviu || falado.trim() !== "";
    const texto = juntarDitado(p.antes, falado);
    p.aoTexto(texto.slice(0, p.maximo));
    if (texto.length > p.maximo) {
      aviso = AVISOS.limite;
      if (!parando) parar();
    }
  };
  r.onerror = (e) => {
    if (e.error === "aborted" || (e.error === "no-speech" && ouviu)) return;
    aviso = e.error === "network" && ehEdge() ? AVISO_EDGE : (AVISOS[e.error] ?? AVISO_GERAL);
  };
  r.onend = () => {
    soltar();
    p.aoFim(aviso);
  };
  try {
    r.start();
  } catch {
    soltar();
    p.aoFim(AVISO_GERAL);
  }
  return {
    parar,
    desligar: () => {
      soltar();
      r.abort();
    }
  };
}

function classeDoNavegador(): ClasseDeReconhecimento | null {
  const w = window as unknown as { SpeechRecognition?: ClasseDeReconhecimento; webkitSpeechRecognition?: ClasseDeReconhecimento };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}
const semAssinatura = () => () => {};

export function useDitado(p: { maximo: number; aoTexto: (texto: string) => void; aoFim: (aviso: string | null) => void }) {
  const disponivel = useSyncExternalStore(semAssinatura, () => classeDoNavegador() !== null, () => false);
  const [ouvindo, setOuvindo] = useState(false);
  const escuta = useRef<ReturnType<typeof iniciarDitado> | null>(null);

  const desligar = useCallback(() => {
    escuta.current?.desligar();
    escuta.current = null;
    setOuvindo(false);
  }, []);
  useEffect(() => desligar, [desligar]);

  /** Liga; se já está ouvindo, para. `antes` é o que já está no campo. */
  const alternar = (antes: string) => {
    if (escuta.current) return escuta.current.parar();
    const Classe = classeDoNavegador();
    if (!Classe) return;
    setOuvindo(true);
    let acabou = false;
    const nova = iniciarDitado({
      Classe,
      antes,
      maximo: p.maximo,
      aoTexto: p.aoTexto,
      aoFim: (aviso) => {
        acabou = true;
        escuta.current = null;
        setOuvindo(false);
        p.aoFim(aviso);
      }
    });
    if (!acabou) escuta.current = nova;
  };

  return { disponivel, ouvindo, alternar, desligar };
}
