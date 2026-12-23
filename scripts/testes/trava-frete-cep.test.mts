/**
 * Frete cotado para um CEP e entrega em outro (23/12/2026, pedidos 26918 e
 * 26919). SEM BANCO.
 *
 *   node --experimental-strip-types --import ./scripts/testes/_alias-hook.mjs \
 *        scripts/testes/trava-frete-cep.test.mts
 *
 * O QUE PROVA
 *   1. a regra: CEP cotado diferente do CEP da entrega bloqueia cobrança e
 *      liberação; igual (com ou sem hífen) segue como hoje; RETIRA, FOB, frete
 *      sem custo e CEP que não se conhece ficam fora;
 *   2. a leitura do banco (`lerSituacaoFretePedido`), inclusive o pedido já
 *      recotado na Expedição para o CEP certo;
 *   3. a liberação (`liberarPropostaParaProducao`) recusa sem UPDATE;
 *   4. o Salvar grava o CEP que foi COTADO, não o do endereço de agora: antes,
 *      salvar sem recotar apagava a diferença e destravaria com o preço velho.
 */
import { registerHooks } from "node:module";
import { pathToFileURL, fileURLToPath } from "node:url";
import path from "node:path";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const FALSO = pathToFileURL(path.join(AQUI, "_supabase-falso.mts")).href;
registerHooks({
  resolve(especificador, contexto, proximo) {
    if (especificador === "@/lib/supabase/client") return { url: FALSO, shortCircuit: true };
    return proximo(especificador, contexto);
  }
});

const { falso, getSupabaseClient } = await import("./_supabase-falso.mts");
const regra = await import("../../src/features/orcamentos/services/frete-desatualizado.ts");
const { lerSituacaoFretePedido } = await import("../../src/features/orcamentos/services/situacao-frete-pedido.ts");
const { cepParaGravarNaCotacao, cepsDivergem } = await import("../../src/features/orcamentos/lib/cep-da-cotacao.ts");
const { marcarComoCotacao, recotacaoAutomaticaDoEscolhido } = await import("../../src/features/orcamentos/lib/origem-frete.ts");
const { cardDoFreteManual } = await import("../../src/features/orcamentos/lib/frete-manual.ts");
const { mapCotacaoRowToPropostaFrete } = await import("../../src/features/orcamentos/lib/frete-do-texto.ts");
const orcamentos = await import("../../src/features/orcamentos/services/orcamentos.service.ts");

let falhas = 0;
function checar(nome: string, real: unknown, esperado: unknown) {
  const ok = JSON.stringify(real) === JSON.stringify(esperado);
  if (!ok) falhas += 1;
  console.log(`${ok ? "ok    " : "FALHOU"}  ${nome}${ok ? "" : `\n  esperado: ${JSON.stringify(esperado)}\n  real:     ${JSON.stringify(real)}`}`);
}

console.log("\n══ 1. regra");
const base = { pesoCotadoGramas: 1000, pesoAtualGramas: 1000, valorFrete: 101, servico: "São Miguel", temCotacao: true, temItens: true, modalidade: "CIF" };
const avaliar = (mudanca: Record<string, unknown>) => {
  const s = regra.avaliarFreteParaCobranca({ ...base, ...mudanca } as never);
  return [s.motivo, s.bloqueia, regra.avaliarFreteParaLiberacao(s).bloqueia];
};
const DIVERGE = { cepCotado: "90430-100", cepEntrega: "88343412" };
checar("CEP diferente bloqueia cobranca e liberacao", avaliar(DIVERGE), ["CEP_DIVERGENTE", true, true]);
checar("CEP igual com e sem hifen segue", avaliar({ cepCotado: "88343-412", cepEntrega: "88343412" }), ["EM_DIA", false, false]);
checar("quem nao informa CEP segue a regra de antes", avaliar({}), ["EM_DIA", false, false]);
for (const [nome, ceps] of [["cotado vazio", { cepCotado: null, cepEntrega: "88343412" }], ["entrega vazia", { cepCotado: "90430100", cepEntrega: "" }], ["cotado incompleto", { cepCotado: "9043", cepEntrega: "88343412" }]] as const)
  checar(`CEP desconhecido nao bloqueia: ${nome}`, avaliar(ceps), ["EM_DIA", false, false]);
for (const modalidade of ["RETIRA", "FOB"]) checar(`${modalidade} fora da trava`, avaliar({ ...DIVERGE, modalidade }), ["SEM_COBRANCA_DE_FRETE", false, false]);
checar("frete sem custo fora da trava", avaliar({ ...DIVERGE, valorFrete: 0 }), ["FRETE_SEM_CUSTO", false, false]);
checar("sem cotacao fora da trava", avaliar({ ...DIVERGE, temCotacao: false }), ["SEM_COTACAO", false, false]);
checar("sem peso cotado, o CEP ainda vale", avaliar({ ...DIVERGE, pesoCotadoGramas: null }), ["CEP_DIVERGENTE", true, true]);
checar("sem item ativo nao bloqueia (nao daria para recotar)", avaliar({ ...DIVERGE, temItens: false }), ["SEM_ITENS", false, false]);
checar("CEP e peso MENOR: a liberacao tambem recusa", avaliar({ ...DIVERGE, pesoAtualGramas: 500 }), ["CEP_DIVERGENTE", true, true]);
checar("CEP igual e peso maior: como hoje", avaliar({ cepCotado: "88343412", cepEntrega: "88343412", pesoAtualGramas: 5000 }), ["PESO_DIVERGENTE", true, true]);
const s = regra.avaliarFreteParaCobranca({ ...base, ...DIVERGE });
checar("texto da cobranca", regra.mensagemFreteDesatualizado(s),
  "O frete de R$ 101,00 (São Miguel) foi cotado para o CEP 90430-100 e a entrega é no CEP 88343-412. Atualize o frete na aba Fretes e salve antes de gerar a cobrança.");
checar("texto da liberacao", regra.avaliarFreteParaLiberacao(s).mensagem,
  "O frete foi cotado para o CEP 90430-100 e a entrega é no CEP 88343-412. Atualize o frete antes de liberar.");

const cliente = getSupabaseClient() as never;
function cenario(o: { cepCotado?: string | null; cepEntrega?: string | null; modalidade?: string; recotadoPara?: string; erroEndereco?: boolean; semEndereco?: boolean } = {}) {
  falso.zerar();
  falso.responder("propostas:select", { data: { is_avulso: false, status_interno: "REVISAO ATENDENTE", is_prd_aprovado: false, id_int_pedido_principal: null, modalidade_frete: o.modalidade ?? "CIF", id_endereco_ent: o.semEndereco ? null : "end-1" }, error: null });
  falso.responder("enderecos:select", o.erroEndereco ? { data: null, error: { message: "falha simulada" } } : { data: { cep: o.cepEntrega ?? "88343412" }, error: null });
  falso.responder("expedicao_recotacoes:select", { data: o.recotadoPara ? { cep: o.recotadoPara } : null, error: null });
  falso.responder("pagamentos_v2:select", { data: [{ status: "PAID", confirmado: true }], error: null });
  falso.responder("rpc:cobertura_integral_conferida", { data: [{ total_centavos: 100, conferido_centavos: 100, falta_centavos: 0, cobre: true }], error: null });
  falso.responder("pedidos_artes:select", { data: [], error: null });
  falso.responder("propostas_contatos_chatguru:select", { data: null, count: 1, error: null } as never);
  falso.responder("produtos_proposta:select", { data: [{ id: 1, nome_produto: "Pulseira", qtd: 100, peso_total: 1000 }], error: null });
  falso.responder("pedidos_modelos:select", { data: [{ id_produto_proposta_origem: 1, quantidade: 100 }], error: null });
  falso.responder("cotacao_frete:select", { data: { peso: 1000, valor: 101, servico: "São Miguel", desatualizado: false, cep: o.cepCotado === undefined ? "90430100" : o.cepCotado }, error: null });
  falso.responder("complementos_frete:select", { data: null, error: null });
}
const ler = async () => { const r = await lerSituacaoFretePedido(cliente, 26918); return r.ok ? [r.situacao.motivo, r.situacao.bloqueia] : "erro"; };

console.log("\n══ 2. leitura do banco");
cenario(); checar("26918: cotado Porto Alegre, entrega Camboriu", await ler(), ["CEP_DIVERGENTE", true]);
cenario({ cepCotado: "88343-412" }); checar("CEP igual segue", await ler(), ["EM_DIA", false]);
cenario({ cepCotado: null }); checar("cotacao antiga sem CEP segue", await ler(), ["EM_DIA", false]);
cenario({ semEndereco: true }); checar("pedido sem endereco vinculado segue", await ler(), ["EM_DIA", false]);
cenario({ recotadoPara: "88343-412" }); checar("ja recotado na Expedicao para o CEP certo segue", await ler(), ["EM_DIA", false]);
cenario({ recotadoPara: "01001000" }); checar("recotado para um terceiro CEP bloqueia", await ler(), ["CEP_DIVERGENTE", true]);
cenario({ erroEndereco: true }); checar("falha ao ler o endereco: nao libera as cegas", await ler(), "erro");
cenario({ modalidade: "FOB" }); checar("FOB segue", await ler(), ["SEM_COBRANCA_DE_FRETE", false]);

console.log("\n══ 3. liberacao para producao");
const updates = () => falso.chamadas.filter((c) => c.tabela === "propostas" && c.op === "update").length;
cenario();
const r = await orcamentos.liberarPropostaParaProducao(26918, cliente);
checar("CEP diferente: recusada, sem UPDATE", [r.success, r.code, updates()], [false, "FRETE_DESATUALIZADO", 0]);
cenario({ cepCotado: "88343412" });
checar("CEP igual: libera", [(await orcamentos.liberarPropostaParaProducao(26918, cliente)).success, updates()], [true, 1]);
cenario({ modalidade: "RETIRA" });
checar("RETIRA: libera", (await orcamentos.liberarPropostaParaProducao(26918, cliente)).success, true);

console.log("\n══ 4. o CEP que o Salvar grava");
checar("divergem", [cepsDivergem("90430-100", "88343412"), cepsDivergem("88343-412", "88343412"), cepsDivergem(null, "88343412")], [true, false, false]);
const gravar = (cepCotado: string | null | undefined, extra: Record<string, unknown> = {}) =>
  cepParaGravarNaCotacao({ cepCotado, cepDaEntrega: "88343412", modalidade: "CIF", isAvulso: false, ...extra } as never);
checar("card cotado para outro CEP: grava o cotado", gravar("90430100"), "90430100");
checar("card sem CEP conhecido: o do endereco, como antes", [gravar(undefined), gravar(null), gravar("")], ["88343412", "88343412", "88343412"]);
checar("RETIRA, FOB e avulsa: o do endereco, como antes",
  [gravar("90430100", { modalidade: "RETIRA" }), gravar("90430100", { modalidade: "FOB" }), gravar("90430100", { isAvulso: true })], ["88343412", "88343412", "88343412"]);
checar("sem CEP nenhum: nulo", cepParaGravarNaCotacao({ cepCotado: null, cepDaEntrega: "", modalidade: "CIF", isAvulso: false }), null);
const relido = mapCotacaoRowToPropostaFrete({ id: 1, id_int: 26918, servico: "SEDEX", valor: 10, peso: 1000, cep: "90430100", origem: "COTACAO", escolhido: true });
checar("o card relido traz o CEP cotado", relido.cepCotado, "90430100");
const novo = marcarComoCotacao([{ id: "a", valor: 20 }], "88343-412")[0];
checar("cotacao nova carimba o CEP", novo.cepCotado, "88343-412");
checar("recotado: o escolhido passa ao CEP novo", (recotacaoAutomaticaDoEscolhido(relido as never, { ...relido, ...novo } as never, null) as { cepCotado?: string }).cepCotado, "88343-412");
checar("frete manual carimba o CEP em que foi lancado",
  cardDoFreteManual({ idTransportadora: 1, transportadoraNome: "X", servico: "Y", valor: 5, prazo: "1", pesoConsiderado: 1000, contato: "c", numeroCotacao: "1", semNumeroMotivo: null, anexoCaminho: null, anexoNome: null, observacao: null }, 1, 1700000000000, "88343412").cepCotado, "88343412");

console.log(falhas === 0 ? "\nTUDO OK" : `\n${falhas} FALHA(S)`);
process.exitCode = falhas === 0 ? 0 : 1;
