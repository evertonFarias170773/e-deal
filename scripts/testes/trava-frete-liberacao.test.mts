/**
 * Trava de frete na liberação para produção (19/12/2026, caso 26717). SEM BANCO.
 *
 *   node --experimental-strip-types --import ./scripts/testes/_alias-hook.mjs \
 *        scripts/testes/trava-frete-liberacao.test.mts
 *
 * O QUE PROVA
 *   `liberarPropostaParaProducao`, com o cliente falso e um pedido pronto em
 *   tudo menos no frete (pago, coberto, arte, contato e lotes certos):
 *   - o 26717 (cotado 366,7 g, itens 19.705 g) é RECUSADO com o texto pedido e
 *     `propostas` não recebe UPDATE;
 *   - frete marcado como desatualizado é recusado mesmo com o peso igual;
 *   - peso igual e sem marca libera;
 *   - RETIRA e FOB liberam mesmo com o peso acima;
 *   - leitura da cotação que falha recusa.
 *   Os botões "Liberar e enviar" e "Liberar sem enviar" chamam a mesma rota,
 *   que chama esta função; a liberação automática de prateleira também.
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

const orcamentos = await import("../../src/features/orcamentos/services/orcamentos.service.ts");
const cliente = getSupabaseClient() as unknown as Parameters<typeof orcamentos.liberarPropostaParaProducao>[1];

/** Os dois itens do 26717 como estão no banco: lotes somando a quantidade. */
const ITENS_26717 = [
  { id: 7815, nome_produto: "Pulseira TexBand", qtd: 5000, peso_total: 17650 },
  { id: 7816, nome_produto: "Pulseira Bracelete", qtd: 1500, peso_total: 2055 }
];
const LOTES_26717 = [
  { id_produto_proposta_origem: 7815, quantidade: 4400 },
  { id_produto_proposta_origem: 7815, quantidade: 600 },
  { id_produto_proposta_origem: 7816, quantidade: 1100 },
  { id_produto_proposta_origem: 7816, quantidade: 200 },
  { id_produto_proposta_origem: 7816, quantidade: 100 },
  { id_produto_proposta_origem: 7816, quantidade: 100 }
];

function cenario(cotacao: unknown, opcoes: { modalidade?: string; erroCotacao?: boolean } = {}) {
  falso.zerar();
  falso.responder("propostas:select", {
    data: {
      is_avulso: false,
      status_interno: "REVISAO ATENDENTE",
      is_prd_aprovado: false,
      id_int_pedido_principal: null,
      modalidade_frete: opcoes.modalidade ?? "CIF"
    },
    error: null
  });
  falso.responder("pagamentos_v2:select", { data: [{ status: "PAID", confirmado: true }], error: null });
  falso.responder("rpc:cobertura_integral_conferida", {
    data: [{ total_centavos: 424528, conferido_centavos: 424528, falta_centavos: 0, cobre: true }],
    error: null
  });
  falso.responder("pedidos_artes:select", { data: [], error: null });
  falso.responder("propostas_contatos_chatguru:select", { data: null, count: 1, error: null } as never);
  falso.responder("produtos_proposta:select", { data: ITENS_26717, error: null });
  falso.responder("pedidos_modelos:select", { data: LOTES_26717, error: null });
  falso.responder(
    "cotacao_frete:select",
    opcoes.erroCotacao ? { data: null, error: { message: "falha simulada" } } : { data: cotacao, error: null }
  );
  falso.responder("complementos_frete:select", { data: null, error: null });
}
const updatesEmPropostas = () => falso.chamadas.filter((c) => c.tabela === "propostas" && c.op === "update");

console.log("\n══ 26717: cotado 366,7 g, itens 19.705 g");
cenario({ peso: 366.7, valor: 140.28, servico: "AZUL EXPRESSO", desatualizado: false });
const r1 = await orcamentos.liberarPropostaParaProducao(26717, cliente);
checar("recusada", r1.success, false);
checar("code FRETE_DESATUALIZADO", r1.code, "FRETE_DESATUALIZADO");
checar("texto pedido", r1.errorMessage, "O frete foi cotado para 0,367 kg e o pedido tem 19,705 kg. Atualize o frete antes de liberar.");
checar("propostas NAO recebe UPDATE", updatesEmPropostas().length, 0);

console.log("\n══ marcado como desatualizado, peso igual");
cenario({ peso: 19705, valor: 140.28, servico: "AZUL EXPRESSO", desatualizado: true });
const r2 = await orcamentos.liberarPropostaParaProducao(26717, cliente);
checar("recusada", [r2.success, r2.code], [false, "FRETE_DESATUALIZADO"]);
checar("texto sem repetir o mesmo peso", r2.errorMessage, "O frete deste pedido está desatualizado. Atualize o frete antes de liberar.");
checar("propostas NAO recebe UPDATE", updatesEmPropostas().length, 0);

console.log("\n══ marcado como desatualizado, peso antigo (o card Preservado de verdade)");
cenario({ peso: 366.7, valor: 140.28, servico: "AZUL EXPRESSO", desatualizado: true });
const r2b = await orcamentos.liberarPropostaParaProducao(26717, cliente);
checar("texto com os dois pesos", r2b.errorMessage, "O frete foi cotado para 0,367 kg e o pedido tem 19,705 kg. Atualize o frete antes de liberar.");

console.log("\n══ recotado: peso igual, sem marca");
cenario({ peso: 19705, valor: 612.4, servico: "AZUL EXPRESSO", desatualizado: false });
const r3 = await orcamentos.liberarPropostaParaProducao(26717, cliente);
checar("libera", r3.success, true);
checar("propostas recebe o UPDATE da liberacao", updatesEmPropostas().length, 1);

console.log("\n══ RETIRA e FOB ficam fora da trava");
for (const modalidade of ["RETIRA", "FOB"]) {
  cenario({ peso: 366.7, valor: 140.28, servico: "AZUL EXPRESSO", desatualizado: true }, { modalidade });
  const r = await orcamentos.liberarPropostaParaProducao(26717, cliente);
  checar(`${modalidade}: libera`, r.success, true);
}

console.log("\n══ frete sem custo fica fora da trava");
cenario({ peso: 366.7, valor: 0, servico: "RETIRADA", desatualizado: false });
checar("libera", (await orcamentos.liberarPropostaParaProducao(26717, cliente)).success, true);

console.log("\n══ leitura da cotacao falha");
cenario(null, { erroCotacao: true });
const r5 = await orcamentos.liberarPropostaParaProducao(26717, cliente);
checar("recusada", [r5.success, r5.errorMessage], [false, "Erro ao conferir o frete do pedido."]);
checar("propostas NAO recebe UPDATE", updatesEmPropostas().length, 0);

console.log(falhas === 0 ? "\nTUDO OK" : `\n${falhas} FALHA(S)`);
process.exitCode = falhas === 0 ? 0 : 1;
