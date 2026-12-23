/**
 * Inscricao estadual da consulta do CNPJ: so a ativa do estado do endereco
 * (23/12/2026, caso Azul 70362 / nota NFE-26790-002, rejeicao 544).
 *
 *   node --experimental-strip-types --import ./scripts/testes/_alias-hook.mjs \
 *        scripts/testes/ie-do-estado-do-endereco.test.mts
 *
 * Nenhuma consulta externa e nenhuma escrita: a resposta da Azul abaixo e a da
 * publica.cnpj.ws de 23/12/2026, reduzida aos campos lidos.
 */
let falhas = 0;
function checar(nome: string, real: unknown, esperado: unknown) {
  const ok = JSON.stringify(real) === JSON.stringify(esperado);
  if (!ok) falhas += 1;
  console.log(`${ok ? "ok    " : "FALHOU"}  ${nome}${ok ? "" : `\n  esperado: ${JSON.stringify(esperado)}\n  real:     ${JSON.stringify(real)}`}`);
}

const { findInscricaoEstadualAtiva } = await import("../../src/lib/documentos/cnpj-ws.ts");
const { consultarReceitaCnpj } = await import("../../src/features/cadastros/services/receita-cnpj.server.ts");
const { montarPreviaReconsulta } = await import("../../src/features/cadastros/lib/reconsulta-cnpj.ts");

const IES_AZUL = [
  { inscricao_estadual: "126643377", ativo: true, estado: { sigla: "MA" } },
  { inscricao_estadual: "091657113", ativo: false, estado: { sigla: "PE" } },
  { inscricao_estadual: "0963276328", ativo: true, estado: { sigla: "RS" } },
  { inscricao_estadual: "206265026118", ativo: true, estado: { sigla: "SP" } }
];

console.log("\nEscolha da IE");
checar("Azul em SP: a de SP, nao a primeira da lista", findInscricaoEstadualAtiva(IES_AZUL, "SP"), "206265026118");
checar("UF em minuscula vale igual", findInscricaoEstadualAtiva(IES_AZUL, " sp "), "206265026118");
checar("sem IE do estado: vazio", findInscricaoEstadualAtiva(IES_AZUL, "SC"), "");
checar("IE do estado inativa: vazio", findInscricaoEstadualAtiva(IES_AZUL, "PE"), "");
checar("endereco sem UF: vazio", findInscricaoEstadualAtiva(IES_AZUL, ""), "");
checar("IE sem estado informado nao e adivinhada", findInscricaoEstadualAtiva([{ inscricao_estadual: "1", ativo: true }], "SP"), "");
checar("so do proprio estado: como antes", findInscricaoEstadualAtiva([{ inscricao_estadual: "252936787", ativo: true, estado: { sigla: "SC" } }], "SC"), "252936787");
checar("situacao 'Ativa' continua valendo", findInscricaoEstadualAtiva([{ inscricao_estadual: "252936787", situacao: "Ativa", estado: { sigla: "SC" } }], "SC"), "252936787");
checar("sem lista: vazio", findInscricaoEstadualAtiva(undefined, "SP"), "");

console.log("\nCadastro online, site e Contas a Pagar (mesma escolha)");
async function receitaCom(digitos: string, inscricoes: unknown, sigla: string) {
  const fetchReal = globalThis.fetch;
  globalThis.fetch = (async () => new Response(JSON.stringify({
    razao_social: "EMPRESA", estabelecimento: { cidade: { nome: "Cidade" }, estado: { sigla }, inscricoes_estaduais: inscricoes }
  }), { status: 200, headers: { "content-type": "application/json" } })) as typeof fetch;
  try {
    const r = await consultarReceitaCnpj(digitos, 1000);
    return r.estado === "OK" ? [r.dados.insEstadual, r.dados.tipoContribuinte] : r.estado;
  } finally {
    globalThis.fetch = fetchReal;
  }
}
checar("Azul em SP", await receitaCom("00000000000001", IES_AZUL, "SP"), ["206265026118", "1"]);
checar("so IE de outro estado: sem IE, nao contribuinte", await receitaCom("00000000000002", IES_AZUL, "SC"), ["", "9"]);

console.log("\nPrevia da reconsulta");
type Form = Parameters<typeof montarPreviaReconsulta>[0];
type Payload = Parameters<typeof montarPreviaReconsulta>[1];
const form = (inscricaoEstadual: string, tipoContribuinte = "1"): Form => ({
  nome: "AZUL", fantasia: "AZUL", dataFundacao: "", email: "", telefoneFixo: "", cidadeUf: "Barueri - SP",
  inscricaoEstadual, tipoContribuinte, enderecos: []
} as unknown as Form);
const payload = (insEstadual: string): Payload => ({
  nome: "AZUL", fantasia: "AZUL", documento: "", tipoPessoa: "JURIDICA", dataFundacao: "", emailContato: "", telefoneFixo: "",
  cidadeUf: "Barueri - SP", insEstadual, tipoContribuinte: insEstadual ? "1" : "9", enderecoPreparado: null
});
const linhaIe = (p: ReturnType<typeof montarPreviaReconsulta>) => p.campos.find((l) => l.rotulo === "Inscrição estadual");

let p = montarPreviaReconsulta(form("206265026118"), payload(findInscricaoEstadualAtiva(IES_AZUL, "SP")));
checar("Azul mantem 206265026118: nada a gravar", p.camposParaGravar, {});
checar("  e a linha nao tem destaque", [linhaIe(p)?.mudou, Boolean(linhaIe(p)?.destaque)], [false, false]);

p = montarPreviaReconsulta(form("126643377"), payload("206265026118"));
checar("IE errada e corrigida pela do estado", p.camposParaGravar, { ins_estadual: "206265026118" });
checar("  com antes, depois e destaque", [linhaIe(p)?.atual, linhaIe(p)?.novo, linhaIe(p)?.destaque], ["126643377", "206265026118", true]);

p = montarPreviaReconsulta(form("206265026118"), payload(""));
checar("consulta sem IE do estado: IE e tipo de contribuinte ficam", p.camposParaGravar, {});

p = montarPreviaReconsulta(form("ISENTO", "2"), payload(""));
checar("cadastro sem numero de IE: tipo segue como hoje", p.camposParaGravar, { tipo_contribuinte: "9" });

p = montarPreviaReconsulta(form("", "9"), payload("252936787"));
checar("cadastro sem IE recebe a do estado, como hoje", p.camposParaGravar, { ins_estadual: "252936787", tipo_contribuinte: "1" });

p = montarPreviaReconsulta(form("206.265.026.118"), payload("206265026118"));
checar("mesmo numero so com pontuacao: grava os digitos, como hoje", p.camposParaGravar, { ins_estadual: "206265026118" });
checar("  sem destaque, porque a IE e a mesma", Boolean(linhaIe(p)?.destaque), false);

console.log(falhas === 0 ? "\nTUDO OK" : `\n${falhas} FALHA(S)`);
process.exitCode = falhas === 0 ? 0 : 1;
