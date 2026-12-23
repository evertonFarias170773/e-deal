/**
 * SEDEX e PAC: um objeto com o peso total, só até 30 kg (23/12/2026).
 *
 *   node --experimental-strip-types --no-warnings --import ./scripts/testes/_alias-hook.mjs scripts/testes/cotacao-sedex.test.mts
 *
 * SEM banco e SEM rede (o fetch é trocado aqui). Prova:
 *   1. o que vai ao n8n: até 30 kg, peso inteiro e um volume, em todas as faixas;
 *   2. acima de 30 kg nem chama o n8n, não devolve card e não vira aviso;
 *   3. o card padrão (R$ 80,00 e R$ 45,00) some acima de 30 kg, menos o já gravado;
 *   4. ninguém mais calcula volumes para os Correios.
 */
import { readFileSync } from "node:fs";
import { semCorreiosAcimaDoLimite } from "../../src/features/orcamentos/lib/cotacao-sedex.ts";
import { fontesQueNaoCotaram } from "../../src/features/orcamentos/lib/cotacao-sem-valor.ts";
import { solicitarCotacaoSedex } from "../../src/features/orcamentos/services/frete.service.ts";

let falhas = 0;
function checar(nome: string, real: unknown, esperado: unknown) {
  const ok = JSON.stringify(real) === JSON.stringify(esperado);
  if (ok) console.log(`ok      ${nome}`);
  else {
    falhas += 1;
    console.log(`FALHOU  ${nome}\n  esperado: ${JSON.stringify(esperado)}\n  real:     ${JSON.stringify(real)}`);
  }
}

const enviados: Array<Record<string, unknown>> = [];
globalThis.fetch = (async (_url: unknown, init: { body: string }) => {
  const corpo = JSON.parse(init.body) as Record<string, unknown>;
  enviados.push(corpo);
  // O n8n devolve o preço de um volume vezes `vol`.
  return new Response(JSON.stringify([{ servico: "SEDEX", valor: 100 * Number(corpo.vol), prazo: 2 }]), { status: 200 });
}) as never;

const configLigada = {
  from: () => ({
    select: async () => ({
      data: [
        { chave: "correios.sedex", ativo: true, margem_percentual: null },
        { chave: "correios.pac", ativo: true, margem_percentual: null },
        // Reserva ligada: aqui se confere o que vai ao n8n. O caminho direto é de cotacao-sedex-direta.test.mts.
        { chave: "sedex.via_n8n", ativo: true, margem_percentual: null }
      ],
      error: null
    })
  })
} as never;

async function cotar(peso: number) {
  enviados.length = 0;
  const cards = await solicitarCotacaoSedex({ peso, cep: "90010-000" }, { supabase: configLigada });
  return { enviados: [...enviados], cards };
}

// ── 1. Até 30 kg ──
for (const peso of [250, 2713.5, 14500, 14501, 18000, 20000, 24000, 25001, 30000]) {
  const r = await cotar(peso);
  checar(`${peso} g: um volume com o peso inteiro`, r.enviados, [{ peso: String(peso), cep: "90010000", vol: 1 }]);
  checar(`${peso} g: card pelo preco de um volume`, r.cards.map((c) => [c.valor, c.volumes, c.pesoUsado]), [[100, 1, peso]]);
}

// ── 2. Acima de 30 kg ──
for (const peso of [30001, 31000, 52000]) {
  const r = await cotar(peso);
  checar(`${peso} g: nao chama o n8n e nao tem card`, [r.enviados.length, r.cards.length], [0, 0]);
}
checar("acima do limite nao vira aviso de transportadora que nao cotou", fontesQueNaoCotaram([{ fonte: "SEDEX" }]), []);
checar("soma com ruido de ponto flutuante continua sendo 30 kg", (await cotar(30000.000000004)).cards.length, 1);

// ── 3. Card padrão ──
const padrao = (escolhido: string) =>
  ["frete_retirada", "frete_sedex", "frete_pac", "frete_transportadora"].map((id) => ({ id, escolhido: id === escolhido }));
const ids = (lista: Array<{ id: string }>) => lista.map((f) => f.id);
checar("30 kg: os quatro cards padrao", ids(semCorreiosAcimaDoLimite(padrao("frete_retirada"), 30000)), ids(padrao("")));
checar("31 kg: some SEDEX e PAC, ficam os outros", ids(semCorreiosAcimaDoLimite(padrao("frete_retirada"), 31000)), ["frete_retirada", "frete_transportadora"]);
checar("31 kg com SEDEX ja gravado na proposta: ele fica, o PAC some", ids(semCorreiosAcimaDoLimite(padrao("frete_sedex"), 31000)), ["frete_retirada", "frete_sedex", "frete_transportadora"]);

// ── 4. Texto do código ──
const ler = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
checar("a leitura da proposta filtra o card padrao pelo peso", /fretes = semCorreiosAcimaDoLimite\(/.test(ler("src/features/orcamentos/services/orcamentos.service.ts")), true);
for (const p of [
  "src/features/orcamentos/OrcamentoFormPage.tsx",
  "src/features/maestro/core/agent/maestro-agent-frete.server.ts",
  "src/features/maestro/core/simple/maestro-simple-engine.ts"
]) {
  const chamadas = ler(p).match(/solicitarCotacaoSedex\(\s*\{[^}]*\}/g) ?? [];
  checar(`${p.split("/").pop()}: cota sem informar volumes`, [chamadas.length > 0, chamadas.some((c) => /\bvol\b/.test(c))], [true, false]);
}

console.log(falhas === 0 ? "\nTudo ok." : `\n${falhas} falha(s).`);
process.exit(falhas === 0 ? 0 : 1);
