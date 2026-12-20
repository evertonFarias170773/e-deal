/**
 * Frete manual com rastreio (20/12/2026). SEM BANCO.
 *
 *   node --experimental-strip-types --import ./scripts/testes/_alias-hook.mjs \
 *        scripts/testes/frete-manual.test.mts
 *
 * O QUE PROVA
 *   - sem contato, ou sem número de cotação, o lançamento é recusado com o texto
 *     do formulário; "sem número" exige o motivo;
 *   - o lançamento completo vira card MANUAL com o peso considerado como peso
 *     cotado (é o peso que a trava de frete desatualizado compara);
 *   - a releitura do banco traz contato, cotação e autor de volta ao card; a
 *     linha antiga (sem lançamento) continua abrindo como antes;
 *   - a trava de frete desatualizado vale para o manual;
 *   - o relatório monta as linhas e os totais.
 */
import {
  MENSAGENS_FRETE_MANUAL,
  cardDoFreteManual,
  linhaParaGravarFreteManual,
  normalizarFreteManual,
  textoNumeroCotacao,
  tipoDoAnexo,
  validarFreteManual
} from "../../src/features/orcamentos/lib/frete-manual.ts";
import { mapCotacaoRowToPropostaFrete } from "../../src/features/orcamentos/lib/frete-do-texto.ts";
import { ehFreteManual, origemParaGravar } from "../../src/features/orcamentos/lib/origem-frete.ts";
import { avaliarFreteParaCobranca, avaliarFreteParaLiberacao } from "../../src/features/orcamentos/services/frete-desatualizado.ts";
import { normalizarFretesManuais } from "../../src/features/relatorios/definicoes/fretes-manuais.ts";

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

const COMPLETO = {
  idTransportadora: 796,
  transportadoraNome: "TROCA TRANSPORTES LTDA",
  servico: "Rodoviário",
  valor: 282,
  prazo: "3 dias úteis",
  pesoConsiderado: 30875,
  contato: "Marcos (comercial)",
  numeroCotacao: "COT-4471",
  semNumeroMotivo: null,
  anexoCaminho: null,
  anexoNome: null,
  observacao: null
};

console.log("\n══ recusas");
checar("sem contato", validarFreteManual({ ...COMPLETO, contato: "  " }), MENSAGENS_FRETE_MANUAL.contato);
checar("sem numero de cotacao", validarFreteManual({ ...COMPLETO, numeroCotacao: "" }), MENSAGENS_FRETE_MANUAL.numero);
checar("sem numero marcado, sem motivo", validarFreteManual({ ...COMPLETO, numeroCotacao: null, semNumero: true, semNumeroMotivo: "" }), MENSAGENS_FRETE_MANUAL.motivo);
checar("sem transportadora", validarFreteManual({ ...COMPLETO, idTransportadora: 0 }), MENSAGENS_FRETE_MANUAL.transportadora);
checar("sem servico", validarFreteManual({ ...COMPLETO, servico: "" }), MENSAGENS_FRETE_MANUAL.servico);
checar("valor vazio", validarFreteManual({ ...COMPLETO, valor: Number.NaN }), MENSAGENS_FRETE_MANUAL.valor);
checar("sem prazo", validarFreteManual({ ...COMPLETO, prazo: "" }), MENSAGENS_FRETE_MANUAL.prazo);
checar("peso zero", validarFreteManual({ ...COMPLETO, pesoConsiderado: 0 }), MENSAGENS_FRETE_MANUAL.peso);

console.log("\n══ aceitos");
checar("completo", validarFreteManual(COMPLETO), null);
checar("valor zero vale", validarFreteManual({ ...COMPLETO, valor: 0 }), null);
checar("sem numero com motivo", validarFreteManual({ ...COMPLETO, numeroCotacao: null, semNumero: true, semNumeroMotivo: "Cotação por telefone" }), null);
const semNumero = normalizarFreteManual({ ...COMPLETO, numeroCotacao: "123", semNumero: true, semNumeroMotivo: " Cotação por telefone " });
checar("sem numero: o numero sai, o motivo fica", [semNumero.numeroCotacao, semNumero.semNumeroMotivo], [null, "Cotação por telefone"]);
checar("texto da cotacao", [textoNumeroCotacao(COMPLETO), textoNumeroCotacao(semNumero)], ["Nº COT-4471", "Sem número: Cotação por telefone"]);

console.log("\n══ card MANUAL");
const card = cardDoFreteManual(COMPLETO, 26910, 1700000000000);
checar("id e origem", [card.id, card.origem, ehFreteManual(card)], ["manual_1700000000000", "MANUAL", true]);
checar("peso do card = peso considerado", card.pesoUsado, 30875);
checar("valor, servico e prazo", [card.valor, card.servico, card.prazo], [282, "Rodoviário", "3 dias úteis"]);
checar("Salvar grava MANUAL em CIF", origemParaGravar(card, { modalidade: "CIF", isAvulso: false }), "MANUAL");
checar("INSERT sem autor nem hora (vem do banco)", Object.keys(linhaParaGravarFreteManual(COMPLETO, 26910)).includes("lancado_por"), false);

console.log("\n══ releitura do banco");
const relido = mapCotacaoRowToPropostaFrete({
  id: 99,
  id_int: 26910,
  servico: "Rodoviário",
  valor: "282.00",
  prazo: "3 dias úteis",
  escolhido: true,
  peso: "30875.00",
  origem: "MANUAL",
  id_frete_manual: 7,
  frete_manual: {
    id: 7,
    id_transportadora: 796,
    transportadora_nome: "TROCA TRANSPORTES LTDA",
    servico: "Rodoviário",
    valor: "282.00",
    prazo: "3 dias úteis",
    peso_considerado: "30875.00",
    contato: "Marcos (comercial)",
    numero_cotacao: "COT-4471",
    sem_numero_motivo: null,
    anexo_caminho: "u/abc.pdf",
    anexo_nome: "cotacao.pdf",
    observacao: null,
    lancado_por_nome: "André Toniazzo",
    lancado_em: "2026-12-20T15:00:00Z"
  }
});
checar("contato, cotacao e autor voltam", [relido.freteManual?.id, relido.freteManual?.contato, relido.freteManual?.numeroCotacao, relido.freteManual?.lancadoPorNome], [7, "Marcos (comercial)", "COT-4471", "André Toniazzo"]);
checar("manual relido e manual", ehFreteManual(relido), true);
const antigo = mapCotacaoRowToPropostaFrete({ id: 5, id_int: 25224, servico: "TROCA TRANSPORTES LTDA", valor: "311.48", prazo: "A combinar", escolhido: true, peso: "24780", origem: "MANUAL" });
checar("manual antigo abre, sem lancamento", [antigo.valor, antigo.pesoUsado, antigo.freteManual === undefined, ehFreteManual(antigo)], [311.48, 24780, true, true]);
const automatico = mapCotacaoRowToPropostaFrete({ id: 6, id_int: 26539, servico: "SEDEX", valor: "19.41", prazo: "1 dia útil", escolhido: true, peso: "190.8", origem: "COTACAO" });
checar("card automatico sem lancamento", [automatico.freteManual === undefined, ehFreteManual(automatico)], [true, false]);

console.log("\n══ trava de frete desatualizado no manual");
const base = { valorFrete: 282, servico: "Rodoviário", temCotacao: true, temItens: true, modalidade: "CIF" };
const emDia = avaliarFreteParaCobranca({ ...base, pesoCotadoGramas: 30875, pesoAtualGramas: 30875 });
checar("peso igual ao considerado: em dia", [emDia.bloqueia, avaliarFreteParaLiberacao(emDia).bloqueia], [false, false]);
const acima = avaliarFreteParaCobranca({ ...base, pesoCotadoGramas: 30875, pesoAtualGramas: 41000 });
checar("pedido acima do considerado: trava cobranca e liberacao", [acima.bloqueia, avaliarFreteParaLiberacao(acima).bloqueia], [true, true]);
checar("texto da liberacao", avaliarFreteParaLiberacao(acima).mensagem, "O frete foi cotado para 30,875 kg e o pedido tem 41 kg. Atualize o frete antes de liberar.");

console.log("\n══ anexo");
checar("tipos", [tipoDoAnexo("a.pdf", "application/pdf"), tipoDoAnexo("email.eml", ""), tipoDoAnexo("x.msg", ""), tipoDoAnexo("p.JPEG", ""), tipoDoAnexo("v.exe", "application/x-msdownload")], ["application/pdf", "message/rfc822", "application/vnd.ms-outlook", "image/jpeg", null]);

console.log("\n══ relatorio");
const rel = normalizarFretesManuais({
  totais: { lancamentos: 2, pedidos: 1, em_uso: 1, valor: "302.00", acima_do_considerado: 1 },
  linhas: [
    { id: 8, id_int: 26910, vendedor: "Everton Dev", status: "NOVO", lancado_em: "2026-12-20T15:10:00Z", lancado_por: "Everton Farias", transportadora: "TROCA", servico: "Rodoviário", valor: "282.00", prazo: "3 dias", contato: "Marcos", numero_cotacao: "COT-4471", sem_numero_motivo: null, peso_considerado: "30875", peso_atual: "41000", em_uso: true, tem_anexo: true },
    { id: 7, id_int: 26910, vendedor: "Everton Dev", status: "NOVO", lancado_em: "2026-12-20T02:30:00Z", lancado_por: "Everton Farias", transportadora: "SVT", servico: "Azul Premium", valor: "20.00", prazo: "2 dias", contato: "Ana", numero_cotacao: null, sem_numero_motivo: "Por telefone", peso_considerado: "1000", peso_atual: "41000", em_uso: false, tem_anexo: false }
  ]
});
checar("linha 1", [rel.linhas[0].pedido, rel.linhas[0].data, rel.linhas[0].cotacao, rel.linhas[0].acima, rel.linhas[0].em_uso, rel.linhas[0].anexo], [26910, "2026-12-20", "COT-4471", "Sim", "Sim", "Sim"]);
checar("linha 2: dia de Brasilia e sem numero", [rel.linhas[1].data, rel.linhas[1].hora, rel.linhas[1].cotacao], ["2026-12-19", "23:30", "Sem número: Por telefone"]);
checar("cards", rel.cards.map((c) => c.valor), ["2", "1", "1", "R$ 302,00", "1"]);

console.log("\n══ acesso (revisao 20/12: so usuario interno)");
{
  const { readFileSync } = await import("node:fs");
  const sql = readFileSync(new URL("../../supabase/migrations/20261220a_fretes_manuais.sql", import.meta.url), "utf8").replace(/^\s*--.*$/gm, "");
  const preparar = readFileSync(new URL("../../src/app/api/fretes-manuais/anexo/preparar/route.ts", import.meta.url), "utf8");
  checar("sem politica using (true)", /using\s*\(\s*true\s*\)/i.test(sql), false);
  checar("leitura e insercao pela funcao de permissao", [/fretes_manuais__pode\(id_int, false\)/.test(sql), /fretes_manuais__pode\(id_int, true\)/.test(sql)], [true, true]);
  checar("permissao pela osqr__has_permissao, sem is_admin direto", [/osqr__has_permissao\(v_uid, .propostas\.edit.\)/.test(sql), /\bis_admin\b/.test(sql)], [true, false]);
  checar("so usuario interno", /from public\.usuarios u where u\.user_id = v_uid/.test(sql), true);
  checar("TRUNCATE/UPDATE/DELETE revogados", /revoke all on table public\.fretes_manuais from public, anon, authenticated;\s*grant select, insert on table public\.fretes_manuais to authenticated;/.test(sql), true);
  checar("relatorio sem PUBLIC e anon", /revoke all on function public\.rpc_relatorio_fretes_manuais\(date, date, text\[\]\) from public, anon;/.test(sql), true);
  checar("bucket sem politica em storage.objects", /storage\.objects/.test(sql), false);
  checar("anexo so da pasta do usuario", /anexo_caminho like auth\.uid\(\)::text \|\| .\/%./.test(sql), true);
  checar("link de envio exige Editar Propostas", /verificarPermissaoServerSide\(sessao\.supabase, sessao\.userId, "propostas\.edit"\)/.test(preparar), true);
}

console.log(falhas === 0 ? "\nTUDO OK" : `\n${falhas} FALHA(S)`);
process.exitCode = falhas === 0 ? 0 : 1;
