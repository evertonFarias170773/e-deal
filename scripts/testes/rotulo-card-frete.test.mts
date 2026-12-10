/**
 * Rotulo do card de frete na aba Fretes (10/12/2026, caso 26262).
 *
 *   node --experimental-strip-types --no-warnings --import ./scripts/testes/_alias-hook.mjs scripts/testes/rotulo-card-frete.test.mts
 *
 * Sem banco: as linhas de `cotacao_frete` abaixo sao copias das gravadas
 * (26262, 26582, 23316, 26280), relidas pela mesma funcao da tela
 * (`mapCotacaoRowToPropostaFrete`) e carimbadas como a tela carimba o card
 * escolhido (`idTransportadoraCotada` = transportadora gravada na proposta).
 */
import { mapCotacaoRowToPropostaFrete } from "@/features/orcamentos/lib/frete-do-texto";
import { cardEhDaAzul, origemExibida, tituloDoCardFrete } from "@/features/orcamentos/lib/rotulo-card-frete";

let falhas = 0;
function checar(nome: string, real: unknown, esperado: unknown) {
  const ok = JSON.stringify(real) === JSON.stringify(esperado);
  if (!ok) falhas++;
  console.log(`${ok ? "ok" : "FALHOU"} - ${nome}${ok ? "" : `\n   esperado ${JSON.stringify(esperado)}\n   veio     ${JSON.stringify(real)}`}`);
}

function relido(id_int: number, servico: string, origem: string | null, idTransportadora: number | null, prazo = "A combinar") {
  const card = mapCotacaoRowToPropostaFrete({ id: id_int, id_int, servico, valor: 1, prazo, escolhido: true, origem });
  return { ...card, idTransportadoraCotada: origem === "COTACAO" ? idTransportadora : undefined };
}

// 26262: AZUL EXPRESSO, origem COTACAO, proposta no 808.
const c26262 = relido(26262, "AZUL EXPRESSO", "COTACAO", 808, "1 dia útil");
checar("26262: transportadora relida e o servico (a causa)", c26262.transportadora, "AZUL EXPRESSO");
checar("26262: e Azul", cardEhDaAzul(c26262), true);
checar("26262: titulo de cotacao da Azul", tituloDoCardFrete(c26262), "AZUL CARGO EXPRESSO");
checar("26262: origem COTACAO", origemExibida(c26262), "COTAÇÃO");

// Frete manual de verdade continua MANUAL, mesmo no cadastro da Azul (26582, SVT 808).
const c26582 = relido(26582, "SVT TRANSPORTES", "MANUAL", 808);
checar("26582 manual no 808: MANUAL / TRANSP.", [tituloDoCardFrete(c26582), origemExibida(c26582)], ["MANUAL / TRANSP.", "MANUAL"]);
const c23316 = relido(23316, "BRASPRESS", "MANUAL", 120009);
checar("23316 manual Braspress", [tituloDoCardFrete(c23316), origemExibida(c23316)], ["MANUAL / TRANSP.", "MANUAL"]);
checar("frete manual criado na tela (manual_, Cadastro manual)", tituloDoCardFrete({ id: "manual_1", observacao: "Cadastro manual", servico: "AZUL EXPRESSO", transportadora: "AZUL EXPRESSO" }), "MANUAL / TRANSP.");

// Azul pelos outros caminhos.
checar("card recem-cotado (Azul Cargo)", tituloDoCardFrete({ id: "frete_azul_ecomm_0", transportadora: "Azul Cargo", servico: "ECOMM", origem: "COTACAO" }), "AZUL CARGO ECOMM");
checar("servicos gravados da Azul sem carimbo", ["ECOMM", "AZUL ECOMM", "AZUL STANDARD", "AZUL PREMIUM"].map((s) => tituloDoCardFrete(relido(1, s, "COTACAO", null))), ["AZUL CARGO ECOMM", "AZUL CARGO ECOMM", "AZUL CARGO STANDARD", "AZUL CARGO PREMIUM"]);
checar("Azul pelo cadastro 70362", cardEhDaAzul({ id: "x", idTransportadoraCotada: 70362, servico: "QUALQUER", transportadora: "QUALQUER" }), true);
checar("Azul pelo cadastro 808", cardEhDaAzul({ id: "x", idTransportadoraCotada: 808, servico: "QUALQUER", transportadora: "QUALQUER" }), true);

// Os demais nao mudam.
const c26280 = relido(26280, "SEDEX", "COTACAO", 39975, "3 dias úteis");
checar("26280 SEDEX", [tituloDoCardFrete(c26280), origemExibida(c26280)], ["SEDEX EXPRESS", "COTAÇÃO"]);
checar("PAC, motoboy, VEPPO, Sao Miguel", ["PAC", "MOTOBOY", "VEPPO", "SÃO MIGUEL"].map((s) => tituloDoCardFrete(relido(1, s, "COTACAO", null))), ["PAC ECONÔMICO", "ENTREGA MOTOBOY", "VEPPO", "TRANSP. SÃO MIGUEL"]);
checar("linha antiga sem origem e sem rotulo: como antes", [tituloDoCardFrete(relido(1, "JADLOG", null, null)), origemExibida(relido(1, "JADLOG", null, null))], ["MANUAL / TRANSP.", null]);
checar("SEDEX de outra parceira nao vira Azul", cardEhDaAzul(c26280), false);

if (falhas) {
  console.log(`\n${falhas} falha(s).`);
  process.exit(1);
}
console.log("\nTodos os testes passaram.");
