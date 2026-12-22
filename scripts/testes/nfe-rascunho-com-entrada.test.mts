/**
 * NF-e de pedido com "Faturado com entrada" (22/12/2026, caso 26836 / NF 49288).
 *
 *   node --experimental-strip-types --no-warnings --import ./scripts/testes/_alias-hook.mjs \
 *        scripts/testes/nfe-rascunho-com-entrada.test.mts
 *
 * SEM banco e sem rede. Regras puras:
 *   A. a entrada com que o rascunho nasce (só à vista, menor que o total);
 *   B. a frase das Informações Complementares, e quando ela diz "paga";
 *   C. incluir e atualizar a frase não apaga o que a pessoa escreveu;
 *   D. o texto das Observações Internas que não sai na nota;
 *   E. reler a nota não apaga texto ainda não salvo;
 *   F. a tela e o serviço usam as regras.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  atualizarFraseDaEntrada,
  entradaDoRascunho,
  fraseDaEntrada,
  sugestaoPeloFaturadoComEntrada,
  temFraseDaEntrada
} from "@/features/nfe/lib/pagamento-entrada-boleto";
import {
  complementaresComObservacao,
  internaForaDaNota,
  textoDepoisDeReler
} from "@/features/fiscal/lib/observacao-nota-fiscal";
import type { LinhaDoPedido } from "@/features/cobrancas/lib/revisao-faturado-com-entrada";

let ok = 0;
function caso(nome: string, fn: () => void) {
  fn();
  ok += 1;
  console.log(`ok - ${nome}`);
}

// As cobranças do 26836 como estavam em 22/12/2026.
const CRIADAS = "2026-12-17 12:26:58.539798+00";
const base = { paid_at: null, confirmado: false, created_at: CRIADAS };
const PIX: LinhaDoPedido = {
  ...base, id: "a", id_pagamento: "26836-A", tipo_cobranca: "PIX", status: "PAID", valor: "5500.00",
  paid_at: "2026-12-17 15:11:09.651+00", confirmado: true, vencimento: "2026-12-20",
  descricao: "Entrada (PIX) do Faturado com entrada da proposta #26836"
};
const FATURADO: LinhaDoPedido = {
  ...base, id: "b", id_pagamento: "26836-B", tipo_cobranca: "E-FATURADO", status: "A_VENCER", valor: "8250.00",
  confirmado: true, vencimento: "2027-01-07", descricao: "Restante (Faturado) do Faturado com entrada da proposta #26836",
  p_qtd_parcelas: 1, p_dias_pra_inicio: 21, p_intervalo: 0
};
const sugestao = (pix: Partial<LinhaDoPedido> = {}) => {
  const s = sugestaoPeloFaturadoComEntrada([{ ...PIX, ...pix }, FATURADO], "2026-12-22");
  assert.ok(s);
  return s;
};
const entrada = { numero_parcela: 1, tipo_registro: "ENTRADA", forma_pagamento: "17", valor: "5500.00", data_vencimento: "2026-12-17", ativo: true };
const boleto = { numero_parcela: 2, tipo_registro: "PARCELA", forma_pagamento: "15", valor: "8250.00", data_vencimento: "2027-01-12", ativo: true };
const FRASE = "Entrada de R$ 5.500,00 paga via PIX. Saldo de R$ 8.250,00 em boleto, vencimento 12/01/2027.";

caso("A. rascunho nasce com a entrada em PIX; em boleto ou maior que a nota, nasce como sempre", () => {
  assert.deepEqual(entradaDoRascunho(sugestao(), 13750), { forma: "17", valor: 5500, data: "2026-12-17" });
  assert.equal(entradaDoRascunho(null, 13750), null);
  assert.equal(entradaDoRascunho(sugestao({ tipo_cobranca: "BOLETO" }), 13750), null);
  assert.equal(entradaDoRascunho(sugestao(), 5500), null);
});

caso("B. a frase do 26836, com espaço comum no valor", () => {
  assert.equal(fraseDaEntrada([entrada, boleto], sugestao()), FRASE);
  assert.ok(!FRASE.includes("\u00a0"));
});

caso("B. 'paga' só com a cobrança paga E confirmada, no valor e na forma da parcela", () => {
  const semPaga = FRASE.replace(" paga", "");
  assert.equal(fraseDaEntrada([entrada, boleto], sugestao({ confirmado: false })), semPaga);
  assert.equal(fraseDaEntrada([entrada, boleto], sugestao({ confirmado: null, status: "A_RECEBER", paid_at: null })), semPaga);
  assert.ok(!fraseDaEntrada([{ ...entrada, valor: "5000.00" }, { ...boleto, valor: "8750.00" }], sugestao())?.includes("paga"));
  assert.match(String(fraseDaEntrada([{ ...entrada, forma_pagamento: "01" }, boleto], sugestao())), /^Entrada de R\$ 5\.500,00 em dinheiro\. /);
});

caso("B. várias parcelas: soma e datas na ordem", () => {
  const b1 = { ...boleto, valor: "4125.00" };
  const b2 = { ...boleto, numero_parcela: 3, valor: "4125.00", data_vencimento: "2027-02-11" };
  const b3 = { ...boleto, numero_parcela: 4, valor: "0.01", data_vencimento: "2027-03-13" };
  assert.match(String(fraseDaEntrada([entrada, b2, b1], sugestao())), /Saldo de R\$ 8\.250,00 em 2 boletos, vencimentos 12\/01\/2027 e 11\/02\/2027\.$/);
  const tres = String(fraseDaEntrada([entrada, b1, b2, b3], sugestao()));
  assert.match(tres, /em 3 boletos, vencimentos 12\/01\/2027, 11\/02\/2027 e 13\/03\/2027\.$/);
  assert.ok(temFraseDaEntrada(tres));
});

caso("B. nota comum de boleto, à vista ou só entrada: sem frase", () => {
  assert.equal(fraseDaEntrada([{ ...boleto, numero_parcela: 1, valor: "13750.00" }], sugestao()), null);
  assert.equal(fraseDaEntrada([entrada, boleto], null), null);
  assert.equal(fraseDaEntrada([entrada], sugestao()), null);
  assert.equal(fraseDaEntrada([{ ...entrada, forma_pagamento: "15" }, boleto], sugestao()), null);
  assert.equal(fraseDaEntrada([entrada, { ...boleto, ativo: false }], sugestao()), null);
  assert.equal(fraseDaEntrada([entrada, { ...boleto, data_vencimento: null }], sugestao()), null);
});

caso("C. incluir: entra na linha de baixo e não repete", () => {
  const texto = complementaresComObservacao("Pedido 26836\nOrdem de compra 55", FRASE);
  assert.equal(texto, `Pedido 26836\nOrdem de compra 55\n${FRASE}`);
  assert.equal(complementaresComObservacao(texto, FRASE), texto);
});

caso("C. atualizar: troca só a frase automática; texto da pessoa e texto sem frase ficam iguais", () => {
  const nova = String(fraseDaEntrada([entrada, { ...boleto, data_vencimento: "2027-01-20" }], sugestao()));
  const antes = `Pedido 26836\n${FRASE} Falar com a Ana.\nObrigado`;
  assert.equal(atualizarFraseDaEntrada(antes, nova), antes.replace("12/01/2027", "20/01/2027"));
  assert.equal(atualizarFraseDaEntrada(antes, null), antes);
  for (const texto of ["Pedido 26836", "", "Entrada de R$ 5.500,00 quitada no PIX, saldo em boleto."]) {
    assert.equal(atualizarFraseDaEntrada(texto, nova), texto);
  }
});

caso("D. Observações Internas: o texto da NF 49288 é acusado; aviso automático não", () => {
  const edina = "Entrada quitada via Pix em 17/12/2026 - saldo no boleto";
  const auto = "Status voltou para PENDENTE automaticamente porque dados do rascunho foram alterados.";
  assert.equal(internaForaDaNota(edina, ""), edina);
  assert.equal(internaForaDaNota(edina, `Pedido 26836\n${edina}`), "");
  assert.equal(internaForaDaNota(auto, "Pedido 1"), "");
  assert.equal(internaForaDaNota(`${auto} | ${auto}`, "Pedido 1"), "");
  assert.equal(internaForaDaNota(`${edina} | ${auto}`, "Pedido 1"), edina);
  assert.equal(internaForaDaNota(null, null), "");
});

caso("E. reler a nota: guarda o que não foi salvo; sem mudança, vale o banco", () => {
  assert.equal(textoDepoisDeReler("Pedido 1\ndigitado", "Pedido 1", "Pedido 1"), "Pedido 1\ndigitado");
  assert.equal(textoDepoisDeReler("Pedido 1", "Pedido 1", "Pedido 1\ncita a remessa"), "Pedido 1\ncita a remessa");
  assert.equal(textoDepoisDeReler("qualquer", null, "do banco"), "do banco");
});

caso("F. tela e serviço usam as regras", () => {
  const tela = readFileSync("src/features/nfe/components/NfeDetailPage.tsx", "utf8");
  const servico = readFileSync("src/features/nfe/services/nfe.service.ts", "utf8");
  assert.match(servico, /gerarParcelasComEntradaNoRascunho\(newNfe, faturadoComEntrada, totalDaNota\)/);
  assert.match(tela, /informacoes_complementares: complementaresParaSalvar/);
  assert.match(tela, /internaQueNaoSai && !internaConferida/);
  assert.match(tela, /textoDepoisDeReler\(atual, lidosAntes\?\.info/);
});

console.log(`\n${ok} casos passaram.`);
