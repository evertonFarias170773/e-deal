/**
 * Cotação automática da Azul — src/features/orcamentos/lib/cotacao-azul.ts
 *
 *   node --experimental-strip-types --import ./scripts/testes/_alias-hook.mjs \
 *        scripts/testes/cotacao-azul.test.mts
 *
 * O QUE PROVA (27/10/2026), sem chamar a Azul
 *   1. A caixa sai do peso nos dois grupos (ECOMM e EXPRESSO/STANDARD/PREMIUM):
 *      volumes, peso enviado e altura dos casos combinados. ECOMM só para carga
 *      inteira de até 30 kg (23/12/2026): 31 kg não cota ECOMM e segue com os
 *      outros serviços, na tela, no servidor e pelo n8n de reserva.
 *   2. Respostas simuladas das duas cotações viram ECOMM, EXPRESSO e STANDARD
 *      distintos, sem ECOMM duplicado, com a margem de 1,15 no ECOMM e os ids por posição final; os _CORP ficam de
 *      fora; corpo vazio e falha de um grupo não derrubam o outro.
 *   3. Os três nomes gravados são reconhecidos como Azul por quem lê o frete.
 *   4. Margem por serviço (28/10/2026): Total 100 vira 115,00 no ECOMM e 100,00
 *      em AZUL EXPRESSO, AZUL STANDARD e AZUL PREMIUM; o rótulo "+15%" do card
 *      só existe no ECOMM.
 */
import assert from "node:assert/strict";
import {
  grupoAzulLevaPeso,
  juntarCotacoesAzul,
  lerCorpoCotacaoAzul,
  mapearCotacoesAzul,
  margemDoServicoAzul,
  itensDaRespostaEdiAzul,
  montarCorpoCotacaoAzul,
  montarCorpoEdiCotacaoAzul,
  pesoTaxadoAzul,
  planejarCotacaoAzul,
  rotuloMargemAzul
} from "../../src/features/orcamentos/lib/cotacao-azul.ts";
import { resolverTransportadoraParceira, TRANSPORTADORAS_PARCEIRAS } from "../../src/features/orcamentos/lib/transportadoras-parceiras.ts";
import { servicoDoFrete } from "../../src/features/orcamentos/lib/servicos-transportadora.ts";
import { categoriaDoServico } from "../../src/features/orcamentos/lib/categoria-frete.ts";
import { normalizarTipoFrete } from "../../src/features/expedicao/lib/tipo-frete.ts";

// 1. Plano por peso.
const casosEcomm: [number, { v: number; peso: number; a: number }][] = [
  [0.2466, { v: 1, peso: 0.25, a: 1 }],
  [0.45, { v: 1, peso: 0.5, a: 1 }],
  [2.25, { v: 1, peso: 3, a: 5 }],
  [6, { v: 1, peso: 6, a: 14 }],
  [16, { v: 1, peso: 16, a: 36 }],
  [20, { v: 2, peso: 20, a: 23 }],
  [30, { v: 2, peso: 30, a: 34 }]
];
for (const [kg, esperado] of casosEcomm) {
  const p = planejarCotacaoAzul(kg, "ECOMM");
  assert.deepEqual(
    { v: p.volumes, peso: p.pesoEnviadoKg, a: p.altura },
    esperado,
    `ECOMM ${kg} kg`
  );
  const corpo = montarCorpoCotacaoAzul(p, { cep: "01310-100", valorTotal: 100 });
  assert.equal(corpo.SiglaServico, "ECOMM");
  assert.deepEqual(corpo.Itens, [{ Volume: esperado.v, Peso: esperado.peso, Altura: esperado.a, Comprimento: 32, Largura: 23 }]);
  assert.equal(corpo.ValorTotal, 100, `ValorTotal ${kg} kg`);
}
const demais48 = planejarCotacaoAzul(48, "DEMAIS");
assert.deepEqual(
  { v: demais48.volumes, peso: demais48.pesoEnviadoKg, a: demais48.altura },
  { v: 3, peso: 48, a: 36 }
);
const corpoDemais = montarCorpoCotacaoAzul(demais48, { cep: "01310100", valorTotal: 100 });
assert.equal(corpoDemais.SiglaServico, "");
assert.equal(corpoDemais.ValorTotal, 100);
assert.equal(corpoDemais.CEPDestino, "01310100");

// O limite do ECOMM é da carga inteira, pelo peso arredondado para cima.
for (const [kg, cabe] of [[0.25, true], [29.4, true], [30, true], [30.0004, true], [30.084, false], [31, false], [48, false]] as [number, boolean][]) {
  assert.equal(grupoAzulLevaPeso(kg, "ECOMM"), cabe, `ECOMM ${kg} kg`);
  assert.equal(grupoAzulLevaPeso(kg, "DEMAIS"), true, `DEMAIS ${kg} kg`);
}

// 2. Respostas simuladas das duas cotações de um pedido de 28 kg.
const ecomm28 = planejarCotacaoAzul(28, "ECOMM");
const demais28 = planejarCotacaoAzul(28, "DEMAIS");
const respostaEcomm = JSON.stringify([{ ID_Cotacao: 906326, Prazo: 3, Total: 93.47, Servico: "ECOMM" }]);
const respostaDemais = JSON.stringify([
  { ID_Cotacao: 906326, Prazo: 3, Total: 150.1, Servico: "ECOMM" }, // descartado: o ECOMM vem da outra cotação
  { ID_Cotacao: 907568, Prazo: 1, Total: 384.89, Servico: "EXPRESSO" },
  { ID_Cotacao: 935927, Prazo: 5, Total: 231, Servico: "STANDARD" },
  { ID_Cotacao: 1, Prazo: 2, Total: 10, Servico: "ECOMM_CORP" }
]);
const cardsEcomm = mapearCotacoesAzul(lerCorpoCotacaoAzul(respostaEcomm), { id_int: 1, pesoGramas: 28000, plano: ecomm28 });
const cardsDemais = mapearCotacoesAzul(lerCorpoCotacaoAzul(respostaDemais), { id_int: 1, pesoGramas: 28000, plano: demais28 });
const { cards, erros } = juntarCotacoesAzul([
  { status: "fulfilled", value: cardsEcomm },
  { status: "fulfilled", value: cardsDemais }
]);
assert.equal(erros.length, 0);
assert.deepEqual(cards.map((c) => c.servico), ["ECOMM", "AZUL EXPRESSO", "AZUL STANDARD"]);
assert.deepEqual(cards.map((c) => c.id), ["frete_azul_ecomm_0", "frete_azul_azul_expresso_1", "frete_azul_azul_standard_2"]);
assert.equal(cards.filter((c) => c.servico === "ECOMM").length, 1, "ECOMM não duplica");
assert.equal(cards[0].valorOriginal, 93.47, "Total do ECOMM como a Azul devolve");
assert.equal(cards[0].valor, 93.47 * 1.15, "margem do ECOMM");
assert.equal(cards[0].prazo, "3 dias úteis", "prazo não muda");
assert.equal(cards[0].volumes, 2);
assert.ok(!cards[0].observacao.includes("envios"), "carga não é mais dividida em envios");
assert.equal(cards[0].pesoKg, 28);
assert.equal(cards[1].valorOriginal, 384.89, "EXPRESSO como a Azul devolve");
assert.equal(cards[1].valor, 384.89, "EXPRESSO sem margem");
assert.equal(cards[2].valor, 231, "STANDARD sem margem");
assert.ok(!cards[1].observacao.includes("Valor original"), "sem margem não repete o valor");
assert.ok(cards[0].observacao.includes("Valor original"), "ECOMM mostra o valor original");
assert.equal(cards[2].id_cotacao, 935927);
assert.ok(cards.every((c) => c.transportadora === "Azul Cargo"));

// Um grupo falha ou vem vazio: o outro segue.
const soDemais = juntarCotacoesAzul([{ status: "rejected", reason: new Error("timeout") }, { status: "fulfilled", value: cardsDemais }]);
assert.equal(soDemais.erros.length, 1);
assert.deepEqual(soDemais.cards.map((c) => c.id), ["frete_azul_azul_expresso_0", "frete_azul_azul_standard_1"]);
const vazio = mapearCotacoesAzul(lerCorpoCotacaoAzul(""), { id_int: 1, pesoGramas: 48000, plano: demais48 });
assert.deepEqual(vazio, []);
// Formato antigo (objeto único) segue aceito.
const leve = planejarCotacaoAzul(1.5, "ECOMM");
const cardLeve = mapearCotacoesAzul(lerCorpoCotacaoAzul('{"ID_Cotacao":1,"Prazo":3,"Total":40.19,"Servico":"ECOMM"}'), { id_int: 1, pesoGramas: 1500, plano: leve });
assert.equal(cardLeve.length, 1);
assert.equal(cardLeve[0].valorOriginal, 40.19);
assert.equal(cardLeve[0].valor, 40.19 * 1.15);
assert.equal(cardLeve[0].volumes, 1);

// 4. Margem por serviço: Total 100.
const plano1 = planejarCotacaoAzul(1, "ECOMM");
const planoD = planejarCotacaoAzul(1, "DEMAIS");
const cem = (servico: string) => JSON.stringify([{ ID_Cotacao: 1, Prazo: 2, Total: 100, Servico: servico }]);
const ecomm100 = mapearCotacoesAzul(lerCorpoCotacaoAzul(cem("ECOMM")), { id_int: 1, pesoGramas: 1000, plano: plano1 })[0];
assert.equal(ecomm100.valor.toFixed(2), "115.00");
for (const [api, gravado] of [["EXPRESSO", "AZUL EXPRESSO"], ["STANDARD", "AZUL STANDARD"], ["PREMIUM", "AZUL PREMIUM"]]) {
  const card = mapearCotacoesAzul(lerCorpoCotacaoAzul(cem(api)), { id_int: 1, pesoGramas: 1000, plano: planoD })[0];
  assert.equal(card.servico, gravado);
  assert.equal(card.valor.toFixed(2), "100.00", gravado);
  assert.equal(margemDoServicoAzul(gravado), 1);
  assert.equal(rotuloMargemAzul(gravado), null, `sem "+0%" em ${gravado}`);
}
assert.equal(margemDoServicoAzul("ECOMM"), 1.15);
assert.equal(rotuloMargemAzul("ECOMM"), "+15%");

// 3. Reconhecimento por texto dos três nomes gravados.
for (const c of cards) {
  const frete = { transportadora: c.transportadora, servico: c.servico };
  assert.equal(resolverTransportadoraParceira(frete), TRANSPORTADORAS_PARCEIRAS.AZUL, c.servico);
  assert.equal(normalizarTipoFrete(c.servico), "TRANSPORTADORA", c.servico);
  assert.equal(categoriaDoServico(c.transportadora, c.servico, "CIF"), "AEREO", c.servico);
  assert.ok(servicoDoFrete(TRANSPORTADORAS_PARCEIRAS.AZUL, frete) !== null, c.servico);
}

// 4. ok:false do n8n (11/12/2026): falha visível, não lista vazia. Cotação boa não muda.
{
  const { CotacaoFalhouError } = await import("../../src/features/orcamentos/lib/cotacao-sem-valor.ts");
  const falha = '{"ok":false,"erro":"401 - Token inválido.","origem":"AZUL_CARGO","codigo":"FRETE_ERRO"}';
  assert.throws(() => lerCorpoCotacaoAzul(falha), (e: unknown) => e instanceof CotacaoFalhouError && e.message === "falha na cotação");
  assert.throws(() => lerCorpoCotacaoAzul(`[${falha}]`), (e: unknown) => e instanceof CotacaoFalhouError);
  assert.equal(lerCorpoCotacaoAzul('[{"ID_Cotacao":1,"Prazo":3,"Total":90.97,"Servico":"ECOMM"}]').length, 1);
  assert.equal(lerCorpoCotacaoAzul('{"ID_Cotacao":1,"Prazo":3,"Total":90.97,"Servico":"ECOMM","ok":true}').length, 1);
  assert.deepEqual(lerCorpoCotacaoAzul(""), []);
}

// 5. Caminho direto (23/12/2026): peso arredondado como a Azul taxa, base da emissão, itens iguais aos do webhook.
{
  const taxados: [number, number, number][] = [
    [0, 0, 0], [0.095, 0.25, 1], [0.25, 0.25, 1], [0.2501, 0.25, 1], [0.53, 0.75, 1], [1, 1, 1],
    [1.001, 2, 2], [4.75, 5, 5], [15.4, 16, 16], [30, 30, 30]
  ];
  for (const [kg, ecomm, demais] of taxados) {
    assert.equal(pesoTaxadoAzul(kg, "ECOMM"), ecomm, `ECOMM ${kg}`);
    assert.equal(pesoTaxadoAzul(kg, "DEMAIS"), demais, `DEMAIS ${kg}`);
  }
  const plano = planejarCotacaoAzul(4.75, "DEMAIS");
  const entrada = { cep: "01310-100", valorTotal: 100 };
  const n8n = montarCorpoCotacaoAzul(plano, entrada);
  const direto = montarCorpoEdiCotacaoAzul(plano, entrada, "POA04");
  assert.equal(direto.BaseOrigem, "POA04");
  assert.equal(direto.CEPOrigem, "90660130");
  assert.equal(direto.Coleta, false, "sem coleta");
  assert.equal(direto.TaxaColeta, false);
  assert.equal(direto.TipoEntrega, "AEROPORTO");
  assert.deepEqual(direto.Itens, n8n.Itens, "mesmo peso e caixa nos dois caminhos");
  assert.equal(direto.ValorTotal, n8n.ValorTotal);
  assert.equal(direto.SiglaServico, n8n.SiglaServico);
  const itens = itensDaRespostaEdiAzul([{ ID_Cotacao: 7, NomeServico: "EXPRESSO", Prazo: 1, Total: 140.17, Frete: 132.52 }]);
  assert.deepEqual(itens, [{ ID_Cotacao: 7, Prazo: 1, Total: 140.17, Servico: "EXPRESSO" }]);
  assert.deepEqual(itensDaRespostaEdiAzul([]), []);
  assert.deepEqual(itensDaRespostaEdiAzul(null), []);
  assert.throws(() => itensDaRespostaEdiAzul({ Total: 1 }));

  // A chave de reserva: só ligada volta ao n8n; ausente, desligada ou sem leitura = direto.
  const { CONFIG_FRETE_PADRAO, configDasLinhas } = await import("../../src/features/orcamentos/lib/config-frete.ts");
  const chave = (ativo: boolean) => configDasLinhas([{ chave: "azul.via_n8n", ativo, margem_percentual: null }]);
  assert.equal(CONFIG_FRETE_PADRAO.azulViaN8n, false);
  assert.equal(configDasLinhas([]).azulViaN8n, false);
  assert.equal(chave(false).azulViaN8n, false);
  assert.equal(chave(true).azulViaN8n, true);
  assert.deepEqual(chave(true).servicos, CONFIG_FRETE_PADRAO.servicos, "a chave não mexe em serviço nem margem");
}

// 6. Quem cota (23/12/2026): 30 kg pede ECOMM e os demais; 31 kg só os demais; só ECOMM ligado e 31 kg = nenhuma opção, sem erro.
{
  const { solicitarCotacaoAzulCargo } = await import("../../src/features/orcamentos/services/frete.service.ts");
  const { esquecerConfigFrete } = await import("../../src/features/orcamentos/services/config-frete.service.ts");
  const cliente = (demaisLigados: boolean) =>
    ({
      from: () => ({
        select: async () => ({
          data: [
            { chave: "azul.ecomm", ativo: true, margem_percentual: 15 },
            ...["standard", "expresso", "premium"].map((s) => ({ chave: `azul.${s}`, ativo: demaisLigados, margem_percentual: 0 })),
            { chave: "azul.via_n8n", ativo: false, margem_percentual: null }
          ],
          error: null
        })
      })
    }) as never;
  const cotar = async (gramas: number, demaisLigados = true) => {
    const pedidos: string[] = [];
    esquecerConfigFrete();
    const cards = await solicitarCotacaoAzulCargo(
      { peso: gramas, cep: "01310100", valorTotal: 100 },
      {
        supabase: cliente(demaisLigados),
        cotarAzulDireto: async (e) => {
          pedidos.push(e.grupo);
          return e.grupo === "ECOMM"
            ? [{ ID_Cotacao: 1, Prazo: 3, Total: 100, Servico: "ECOMM" }]
            : [{ ID_Cotacao: 2, Prazo: 1, Total: 200, Servico: "EXPRESSO" }, { ID_Cotacao: 3, Prazo: 5, Total: 150, Servico: "STANDARD" }];
        }
      }
    );
    return { pedidos, servicos: cards.map((c) => c.servico) };
  };
  assert.deepEqual(await cotar(30000), { pedidos: ["ECOMM", "DEMAIS"], servicos: ["ECOMM", "AZUL EXPRESSO", "AZUL STANDARD"] });
  for (const g of [30084, 31000, 115000]) {
    assert.deepEqual(await cotar(g), { pedidos: ["DEMAIS"], servicos: ["AZUL EXPRESSO", "AZUL STANDARD"] }, `${g} g`);
  }
  assert.deepEqual(await cotar(31000, false), { pedidos: [], servicos: [] });
}

console.log("cotacao-azul.test.mts: ok (plano por peso nos casos combinados; duas cotações viram 3 cards sem ECOMM duplicado, ECOMM só até 30 kg na carga inteira; margem 1,15 só no ECOMM e sem rótulo nos demais; nomes reconhecidos como Azul; ok:false do n8n vira CotacaoFalhouError)");
