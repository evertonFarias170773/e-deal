/**
 * Configuração de frete pela diretoria, Fase 1 (20/12/2026).
 *
 *   node --experimental-strip-types --no-warnings --import ./scripts/testes/_alias-hook.mjs scripts/testes/config-frete.test.mts
 *
 * SEM banco e SEM rede. Prova:
 *   A. com os valores iniciais a conta é a de antes (Azul ECOMM 1,15, demais 1,00; VEPPO +20%);
 *   B. margem da época: pedido com o mesmo serviço escolhido usa a margem gravada; sem
 *      gravação, a regra antiga; serviço diferente ou cotação nova, a da configuração;
 *   C. serviço desligado sai da lista (chave de cada card conhecida);
 *   D. Azul: margem e desligado entram em mapearCotacoesAzul;
 *   E. hora de corte: reserva de antes, troca pela configuração, "14:00:00" -> "14:00";
 *   F. margem que o Salvar grava;
 *   G. quem lê: os quatro núcleos e o orquestrador leem a configuração (texto do código).
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  CONFIG_FRETE_PADRAO,
  chaveDoServicoFrete,
  configDasLinhas,
  filtrarServicosDesligados,
  margemQueVale,
  rotuloDaMargem,
  servicoFreteAtivo,
  type ConfigFrete
} from "../../src/features/orcamentos/lib/config-frete.ts";
import { aplicarMargemVeppo, rotuloMargemVeppo } from "../../src/features/orcamentos/lib/cotacao-veppo.ts";
import { lerCorpoCotacaoAzul, mapearCotacoesAzul, margemDoServicoAzul, planejarCotacaoAzul } from "../../src/features/orcamentos/lib/cotacao-azul.ts";
import { HORA_POR_CATEGORIA_FRETE, definirHorasDeCorte, horaDoBanco, horaPorCategoriaFrete } from "../../src/features/pedidos/hora-entrega.ts";
import { margemParaGravar } from "../../src/features/orcamentos/services/config-frete.service.ts";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const ler = (p: string) => readFileSync(path.join(RAIZ, p), "utf8");

let falhas = 0;
function confere(nome: string, ok: boolean, detalhe?: unknown) {
  if (ok) console.log(`ok      ${nome}`);
  else {
    falhas++;
    console.log(`FALHOU  ${nome}${detalhe === undefined ? "" : `  -> ${JSON.stringify(detalhe)}`}`);
  }
}

// ── A ───────────────────────────────────────────────────────────────────────
console.log("== A. valores iniciais = conta de antes");
const inicial = configDasLinhas([
  { chave: "correios.sedex", ativo: true, margem_percentual: null },
  { chave: "correios.pac", ativo: true, margem_percentual: null },
  { chave: "azul.ecomm", ativo: true, margem_percentual: "15.00" },
  { chave: "azul.standard", ativo: true, margem_percentual: "0.00" },
  { chave: "azul.expresso", ativo: true, margem_percentual: "0.00" },
  { chave: "azul.premium", ativo: true, margem_percentual: "0.00" },
  { chave: "veppo", ativo: true, margem_percentual: "20.00" },
  { chave: "sao_miguel", ativo: true, margem_percentual: null },
  { chave: "motoboy", ativo: true, margem_percentual: null },
  { chave: "unesul", ativo: false, margem_percentual: null }
]);
confere("linhas da migration = CONFIG_FRETE_PADRAO", JSON.stringify(inicial.servicos) === JSON.stringify(CONFIG_FRETE_PADRAO.servicos), inicial.servicos);
for (const s of ["ECOMM", "AZUL STANDARD", "AZUL EXPRESSO", "AZUL PREMIUM"]) {
  const pct = margemQueVale(inicial, chaveDoServicoFrete({ servico: s })!, null).percentual;
  confere(`${s}: (100 + ${pct}) / 100 === multiplicador de antes`, (100 + pct) / 100 === margemDoServicoAzul(s));
}
let veppoIgual = true;
for (let c = 1; c <= 200000; c += 7) {
  const v = c / 100;
  const antes = Math.round((Math.round(v * 100) * 120) / 100) / 100;
  if (aplicarMargemVeppo(v, 20).valorFinal !== antes || aplicarMargemVeppo(v).valorFinal !== antes) { veppoIgual = false; break; }
}
confere("VEPPO a 20%: o mesmo centavo de antes em 28 mil valores", veppoIgual);
confere("VEPPO 42,45 -> 50,94", aplicarMargemVeppo(42.45, 20).valorFinal === 50.94);
confere("rótulos: +20% (VEPPO de antes) e +15% / +12,5% / zero sem rótulo",
  rotuloMargemVeppo() === "+20%" && rotuloDaMargem(15) === "+15%" && rotuloDaMargem(12.5) === "+12,5%" && rotuloDaMargem(0) === null);
confere("Unesul nasce desligada; o resto ligado", !servicoFreteAtivo(inicial, "unesul") && servicoFreteAtivo(inicial, "sao_miguel") && servicoFreteAtivo(inicial, "correios.sedex"));

// ── B ───────────────────────────────────────────────────────────────────────
console.log("== B. margem da época");
const mudada: ConfigFrete = { origem: "banco", azulViaN8n: false, sedexViaN8n: false, servicos: { ...inicial.servicos, "azul.ecomm": { ativo: true, margemPercentual: 25 }, veppo: { ativo: true, margemPercentual: 30 } } };
confere("cotação nova (sem pedido): ECOMM com a configuração (25)", margemQueVale(mudada, "azul.ecomm", null).percentual === 25);
confere("pedido com ECOMM escolhido e 15 gravado: 15 (época)", margemQueVale(mudada, "azul.ecomm", { servico: "ECOMM", margem_percentual: "15.00" }).percentual === 15);
confere("pedido com ECOMM escolhido sem margem gravada (antes da tela): 15 (regra antiga)", margemQueVale(mudada, "azul.ecomm", { servico: "ECOMM", margem_percentual: null }).percentual === 15);
confere("pedido com SEDEX escolhido recotando ECOMM: a configuração (25)", margemQueVale(mudada, "azul.ecomm", { servico: "SEDEX", margem_percentual: null }).percentual === 25);
confere("pedido com VEPPO escolhida sem margem: 20 (regra antiga)", margemQueVale(mudada, "veppo", { servico: "VEPPO", margem_percentual: null }).percentual === 20);
confere("pedido com VEPPO escolhida a 0 (corte de 03/11): 0", margemQueVale(mudada, "veppo", { servico: "VEPPO", margem_percentual: 0 }).percentual === 0);

// ── C ───────────────────────────────────────────────────────────────────────
console.log("== C. desligado sai da lista");
const chaves: Array<[Parameters<typeof chaveDoServicoFrete>[0], string | null]> = [
  [{ id: "frete_sedex", transportadora: "Correios", servico: "SEDEX" }, "correios.sedex"],
  [{ id: "frete_pac", transportadora: "Correios", servico: "PAC" }, "correios.pac"],
  [{ servico: "ECOMM", transportadora: "Azul Cargo" }, "azul.ecomm"],
  [{ servico: "AZUL PREMIUM" }, "azul.premium"],
  [{ id: "frete_veppo", servico: "VEPPO" }, "veppo"],
  [{ id: "frete_transp_sm", servico: "SÃO MIGUEL" }, "sao_miguel"],
  [{ id: "frete_transp_mb", servico: "MOTOBOY" }, "motoboy"],
  [{ id: "frete_transp_un", servico: "UNESUL" }, "unesul"],
  [{ id: "frete_retirada", servico: "RETIRADA" }, null]
];
for (const [card, esperado] of chaves) confere(`chave de ${JSON.stringify(card)} = ${esperado}`, chaveDoServicoFrete(card) === esperado);
const semSedex: ConfigFrete = { origem: "banco", azulViaN8n: false, sedexViaN8n: false, servicos: { ...inicial.servicos, "correios.sedex": { ativo: false, margemPercentual: null } } };
const filtrados = filtrarServicosDesligados(semSedex, [
  { id: "frete_sedex", servico: "SEDEX" },
  { id: "frete_pac", servico: "PAC" },
  { id: "frete_retirada", servico: "RETIRADA" }
]);
confere("SEDEX desligado: some só o SEDEX (PAC e retirada ficam)", filtrados.map((c) => c.id).join(",") === "frete_pac,frete_retirada", filtrados);

// ── D ───────────────────────────────────────────────────────────────────────
console.log("== D. Azul");
const plano = planejarCotacaoAzul(1.2, "ECOMM");
const resposta = lerCorpoCotacaoAzul('{"ID_Cotacao":1,"Prazo":3,"Total":100,"Servico":"ECOMM"}');
const corpoDemais = lerCorpoCotacaoAzul('{"ID_Cotacao":2,"Prazo":2,"Total":100,"Servico":"EXPRESSO"}');
const cards = (cfg: { margem?: (s: string) => number; ativo?: (s: string) => boolean }, corpo: unknown, g: "ECOMM" | "DEMAIS") =>
  mapearCotacoesAzul(corpo, { id_int: 1, pesoGramas: 1200, plano: planejarCotacaoAzul(1.2, g)!, servicosPermitidos: null, aoDescartarSemValor: () => {}, margemPercentualDe: cfg.margem, servicoAtivo: cfg.ativo } as never);
const semConfig = cards({}, resposta, "ECOMM");
const comInicial = cards({ margem: (s) => margemQueVale(inicial, chaveDoServicoFrete({ servico: s })!, null).percentual }, resposta, "ECOMM");
confere("ECOMM sem configuração e com a inicial: o mesmo valor", plano && semConfig.length === 1 && comInicial.length === 1 && semConfig[0].valor === comInicial[0].valor, [semConfig[0]?.valor, comInicial[0]?.valor]);
const com25 = cards({ margem: () => 25 }, resposta, "ECOMM");
confere("ECOMM a 25%: 100 vira 125", Math.abs(com25[0]?.valor - 125) < 1e-9 && com25[0]?.margemPercentual === 25, com25[0]);
const desligado = cards({ ativo: (s) => s !== "AZUL EXPRESSO" }, corpoDemais, "DEMAIS");
confere("Expresso desligado: sem card", desligado.length === 0, desligado);

// ── E ───────────────────────────────────────────────────────────────────────
console.log("== E. hora de corte");
confere("reserva = horas de antes", horaPorCategoriaFrete("rodoviario") === "14:00" && horaPorCategoriaFrete("VEPPO") === "16:00");
definirHorasDeCorte({ RODOVIARIO: "13:30" });
confere("configuração troca a hora; categoria ausente fica com a reserva", horaPorCategoriaFrete("RODOVIARIO") === "13:30" && horaPorCategoriaFrete("CORREIOS") === "15:00");
definirHorasDeCorte(null);
confere("sem configuração volta à reserva", horaPorCategoriaFrete("RODOVIARIO") === HORA_POR_CATEGORIA_FRETE.RODOVIARIO);
confere("time do Postgres", horaDoBanco("14:00:00") === "14:00" && horaDoBanco("x") === null);
confere("categoria desconhecida continua nula", horaPorCategoriaFrete("FOGUETE") === null);

// ── F ───────────────────────────────────────────────────────────────────────
console.log("== F. margem que o Salvar grava");
confere("card com margem: a do card", (await margemParaGravar(null, { servico: "ECOMM", margemPercentual: 18 }, true)) === 18);
confere("card relido sem margem (null): null", (await margemParaGravar(null, { servico: "ECOMM", margemPercentual: null }, true)) === null);
confere("card do Maestro sem o campo: a configuração (sem banco, a inicial: 15)", (await margemParaGravar(null, { servico: "ECOMM" }, true)) === 15);
confere("SEDEX: null (sem margem)", (await margemParaGravar(null, { id: "frete_sedex", servico: "SEDEX" }, true)) === null);
confere("fora de cotação (manual): null", (await margemParaGravar(null, { servico: "ECOMM", margemPercentual: 15 }, false)) === null);

// ── G ───────────────────────────────────────────────────────────────────────
console.log("== G. quem lê a configuração");
const servico = ler("src/features/orcamentos/services/frete.service.ts");
confere("SEDEX, Azul e transportadoras carregam a configuração", (servico.match(/carregarConfigFrete\(/g) || []).length >= 3);
confere("Azul recota com a margem da época", servico.includes("lerCotacaoEscolhidaDoPedido(clientConfig, input.id_int)"));
confere("São Miguel, Motoboy e Unesul obedecem o liga/desliga",
  servico.includes('servicoFreteAtivo(config, "sao_miguel")') && servico.includes('servicoFreteAtivo(config, "motoboy")') && servico.includes('servicoFreteAtivo(config, "unesul")'));
const veppo = ler("src/features/orcamentos/services/frete-veppo.server.ts");
confere("VEPPO: desligada e margem da época", veppo.includes('servicoFreteAtivo(config, "veppo")') && veppo.includes('margemQueVale(config, "veppo", escolhida)'));
const orq = ler("src/features/maestro/core/agent/maestro-agent-frete.server.ts");
confere("orquestrador (Maestro, site, parceiros, Expedição, complemento) passa o client e o pedido",
  orq.includes("{ supabase: params.supabase, aoDescartarSemValor: semValor('SEDEX'), cotarSedexDireto: cotarSedexNoServidor }") && orq.includes("id_int: params.idIntPedido,"));
const salvar = ler("src/features/orcamentos/services/orcamentos.service.ts");
confere("Salvar grava a margem na cotação", salvar.includes("margem_percentual: margemPercentualParaGravar,"));
confere("Imposition grava a margem na cotação", ler("src/features/integracoes/imposition/frete-aplicar.ts").includes("margem_percentual: typeof cartao.margemPercentual"));

console.log(falhas === 0 ? "\nTudo certo." : `\n${falhas} falha(s).`);
process.exitCode = falhas === 0 ? 0 : 1;
