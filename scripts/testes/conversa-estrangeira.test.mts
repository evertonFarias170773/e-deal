/**
 * Conversa do ChatGuru com número de fora do Brasil (16/11/2026, pedido 25289,
 * cliente 58011, Olga Lencina, 598 95038797). A aba Geral descartava qualquer
 * número sem o 55; a função do 9 devolvia vazio.
 *
 *   node --experimental-strip-types --import ./scripts/testes/_alias-hook.mjs scripts/testes/conversa-estrangeira.test.mts
 */
import { numeroEstrangeiro, telefoneParaApi } from "../../src/lib/telefone/telefone-br.ts";
import { telefoneDaCobranca } from "../../src/features/cobrancas/lib/contato-da-cobranca.ts";
import { numeroDaConversa, numeroParaExibir, situacaoDaConversa } from "../../src/features/orcamentos/lib/conversa-whatsapp.ts";

let falhas = 0;
function checar(nome: string, real: unknown, esperado: unknown) {
  const ok = JSON.stringify(real) === JSON.stringify(esperado);
  if (!ok) {
    falhas += 1;
    console.log(`FALHOU  ${nome}\n  esperado: ${JSON.stringify(esperado)}\n  real:     ${JSON.stringify(real)}`);
  } else {
    console.log(`ok      ${nome}`);
  }
}

const OLGA = "59895038797";
const IVELONE = "41795932643"; // Suíça, +41 79 593 26 43 (pedido 26914, 22/12/2026)

// ── Lista da aba Geral ──
checar("conversa da Olga (Uruguai) entra na lista", numeroDaConversa(OLGA), OLGA);
checar("Paraguai (595, 12 dígitos), Portugal (351) e Argentina (549, 13) entram",
  ["595981234567", "351912345678", "5491123456789"].map(numeroDaConversa), ["595981234567", "351912345678", "5491123456789"]);
checar("brasileiros continuam iguais (com e sem o 9)", ["5551991010423", "555184608848", "5516996256252"].map(numeroDaConversa), ["5551991010423", "555184608848", "5516996256252"]);
checar("brasileiro sem o 55 continua fora (10 dígitos, e 11 com DDD e o 9)", ["5184608848", "51984608848", "41912345678", "51997062006"].map(numeroDaConversa), [null, null, null, null]);
checar("26914: Suíça (41 79...), EUA, França e Austrália, com começo igual a DDD do Brasil e sem o 9, entram",
  [IVELONE, "13109366393", "33749443925", "61405644975"].map(numeroDaConversa), [IVELONE, "13109366393", "33749443925", "61405644975"]);
checar("26914: a conversa única da Suíça já vem escolhida e libera",
  (() => { const s = situacaoDaConversa([{ chat_id: "66a01cf98afe487bc4de39cc", nome: "Ivelone - 61555", numero: IVELONE }], null); return [s.escolhida?.numero, s.liberado, s.semConversa]; })(),
  [IVELONE, true, false]);
checar("ids de 14/15 dígitos e lixo continuam fora", ["193123456789012", "98512345678901", "", "abc", "0598950387970"].map(numeroDaConversa), [null, null, null, null, null]);
checar("situação: a conversa da Olga é a única, já vem escolhida e libera",
  (() => { const s = situacaoDaConversa([{ chat_id: "648f8482656d3b4a963b63dc", nome: "Olga Lencina - 58011", numero: OLGA }], null); return [s.conversas.length, s.escolhida?.numero, s.liberado, s.semConversa]; })(),
  [1, OLGA, true, false]);
checar("exibição", [numeroParaExibir(OLGA), numeroParaExibir("5551991010423"), numeroParaExibir("555184608848")], ["+598 95038797", "(51) 99101-0423", "(51) 8460-8848"]);
checar("exibição: código do país de 1, 2 e 3 dígitos", [IVELONE, "13109366393", "351912345678", "5491123456789"].map(numeroParaExibir), ["+41 795932643", "+1 3109366393", "+351 912345678", "+54 91123456789"]);

// ── Função do 9 (PIX, boleto à vista): estrangeiro nunca vai para banco (16/11/2026) ──
checar("função do 9: a conversa da Olga devolve vazio", telefoneParaApi(OLGA), "");
checar("função do 9: a conversa da Suíça continua devolvendo vazio", telefoneParaApi(IVELONE), "");
checar("estrangeiro de 12 e 13 dígitos devolve vazio", ["595981234567", "5491123456789"].map(telefoneParaApi), ["", ""]);
checar("cadastro da Olga (5989503879, DDD 59 não existe) não ganha o 9", telefoneParaApi("5989503879"), "");
checar("DDD que não existe devolve vazio (antes 52982800286 passava)", ["52982800286", "5559982800286"].map(telefoneParaApi), ["", ""]);
checar("brasileiro: celular sem o 9 ganha o 9, com o 9 e fixo não mudam",
  ["555199101042", "5551991010423", "555130932840", "5199101042"].map(telefoneParaApi), ["51999101042", "51991010423", "5130932840", "51999101042"]);
checar("brasileiro sem o 55 de 11 dígitos continua pela regra nacional", [telefoneParaApi("51984608848"), telefoneParaApi("51884608848")], ["51984608848", ""]);
checar("cobrança: principal estrangeira cai no telefone do cadastro", telefoneDaCobranca(OLGA, "51999101042"), { telefone: "51999101042", origemTelefone: "ANTIGO" });
checar("cobrança da Olga (conversa e cadastro de fora): sem telefone", telefoneDaCobranca(OLGA, "5989503879"), { telefone: "", origemTelefone: null });
checar("cobrança: cadastro estrangeiro não vai cru", [telefoneDaCobranca(null, "59 895038797"), telefoneDaCobranca(null, "595981234567")].map((r) => r.telefone), ["", ""]);
checar("cobrança: brasileiro fora do padrão continua indo cru (como antes)", telefoneDaCobranca(null, "51884608848"), { telefone: "51884608848", origemTelefone: "ANTIGO" });
checar("numeroEstrangeiro recusa número com 55", [numeroEstrangeiro("5551991010423"), numeroEstrangeiro("55123456789")], [null, null]);

if (falhas) {
  console.log(`\n${falhas} falha(s)`);
  process.exit(1);
}
console.log("\ntodos passaram");
