/**
 * Ditado do chat de "Reportar problema": junção do texto, limite, erros e fim.
 *
 * node --experimental-strip-types --import ./scripts/testes/_alias-hook.mjs scripts/testes/chamados-ditado.test.mts
 */
import assert from "node:assert/strict";
import { iniciarDitado, juntarDitado, type Reconhecimento } from "../../src/features/chamados/hooks/useDitado.ts";

let falhas = 0;
function teste(nome: string, fn: () => void) {
  try {
    fn();
    console.log(`ok   ${nome}`);
  } catch (e) {
    falhas++;
    console.error(`FALHOU ${nome}\n`, e);
  }
}

function ligar(antes = "", maximo = 100, falhaAoLigar = false) {
  const chamadas: string[] = [];
  const textos: string[] = [];
  const fins: (string | null)[] = [];
  let r!: Reconhecimento;
  class Falso {
    lang = ""; continuous = false; interimResults = false;
    onresult = null; onerror = null; onend = null;
    constructor() { r = this as unknown as Reconhecimento; }
    start() { if (falhaAoLigar) throw new Error("InvalidStateError"); chamadas.push("start"); }
    stop() { chamadas.push("stop"); }
    abort() { chamadas.push("abort"); }
  }
  const escuta = iniciarDitado({ Classe: Falso as never, antes, maximo, aoTexto: (t) => textos.push(t), aoFim: (a) => fins.push(a) });
  const falar = (...trechos: string[]) => r.onresult?.({ results: trechos.map((transcript) => [{ transcript }]) });
  return { r, escuta, chamadas, textos, fins, falar };
}

teste("junta ao que já estava digitado, sem grudar nem duplicar espaço", () => {
  assert.equal(juntarDitado("", " a nota  saiu "), "a nota saiu");
  assert.equal(juntarDitado("Oi.", "a nota"), "Oi. a nota");
  assert.equal(juntarDitado("Oi.\n", "a nota"), "Oi.\na nota");
  assert.equal(juntarDitado("Oi. ", "  "), "Oi. ");
});
teste("ouve em pt-BR e troca o trecho provisório pelo final, sem repetir", () => {
  const d = ligar("Pedido:");
  assert.deepEqual([d.r.lang, d.r.continuous, d.r.interimResults, d.chamadas], ["pt-BR", true, true, ["start"]]);
  d.falar("vinte");
  d.falar("26836");
  d.falar("26836", " sem entrada");
  assert.deepEqual(d.textos, ["Pedido: vinte", "Pedido: 26836", "Pedido: 26836 sem entrada"]);
});
teste("o trecho que chega depois do parar ainda entra, e o fim vem uma vez", () => {
  const d = ligar();
  d.escuta.parar();
  d.falar("a nota saiu errada");
  assert.deepEqual(d.fins, []);
  d.r.onend?.();
  d.r.onend?.();
  assert.deepEqual([d.textos.at(-1), d.fins, d.chamadas], ["a nota saiu errada", [null], ["start", "stop"]]);
});
teste("segundo clique em parar corta de vez", () => {
  const d = ligar();
  d.escuta.parar();
  d.escuta.parar();
  assert.deepEqual(d.chamadas, ["start", "stop", "abort"]);
});
teste("limite: corta o texto, para uma vez e avisa", () => {
  const d = ligar("12345", 10);
  d.falar("abcdefgh");
  d.falar("abcdefghij");
  d.r.onend?.();
  assert.equal(d.textos.at(-1), "12345 abcd");
  assert.deepEqual(d.chamadas, ["start", "stop"]);
  assert.match(String(d.fins[0]), /tamanho máximo/);
});
teste("cada erro tem o seu aviso; silêncio depois de falar e cancelamento não avisam", () => {
  const aviso = (error: string, fala?: string) => {
    const d = ligar();
    if (fala) d.falar(fala);
    d.r.onerror?.({ error });
    d.r.onend?.();
    return d.fins[0];
  };
  assert.match(String(aviso("not-allowed")), /bloqueou o microfone/);
  assert.match(String(aviso("audio-capture")), /Nenhum microfone/);
  assert.match(String(aviso("network", "oi")), /internet/);
  assert.match(String(aviso("no-speech")), /Não ouvi nada/);
  assert.match(String(aviso("outro")), /O ditado parou/);
  assert.equal(aviso("no-speech", "oi"), null);
  assert.equal(aviso("aborted"), null);
});
teste("erro de rede: no Edge indica o Chrome; nos outros navegadores continua o aviso de internet", () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  const aviso = (userAgent: string, error: string) => {
    Object.defineProperty(globalThis, "navigator", { value: { userAgent }, configurable: true });
    const d = ligar();
    d.r.onerror?.({ error });
    d.r.onend?.();
    return String(d.fins[0]);
  };
  const chrome = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36";
  try {
    for (const edge of [`${chrome} Edg/143.0.0.0`, `${chrome} EdgA/143.0.0.0`, `${chrome} EdgiOS/143.0.0.0`]) {
      assert.equal(aviso(edge, "network"), "O ditado funciona melhor no Google Chrome. Abra o Vibe no Chrome ou digite.");
      assert.match(aviso(edge, "not-allowed"), /bloqueou o microfone/);
    }
    assert.match(aviso(chrome, "network"), /precisa de internet/);
  } finally {
    if (original) Object.defineProperty(globalThis, "navigator", original);
  }
});
teste("desligar (trocar de conversa, sair da tela) corta e não mexe mais no campo", () => {
  const d = ligar();
  d.escuta.desligar();
  d.falar("atrasado");
  assert.deepEqual([d.textos, d.fins, d.r.onend, d.chamadas], [[], [], null, ["start", "abort"]]);
});
teste("navegador que falha ao ligar vira aviso, não erro", () => {
  assert.match(String(ligar("", 10, true).fins[0]), /O ditado parou/);
});

console.log(falhas ? `\n${falhas} FALHA(S)` : "\nTudo passou");
process.exitCode = falhas ? 1 : 0;
