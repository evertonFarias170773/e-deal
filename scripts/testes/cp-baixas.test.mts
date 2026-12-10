/**
 * Contas a Pagar, P7 - baixa com comprovante e pendencia de divergencia (10/12/2026).
 *
 *   node --experimental-strip-types --import ./scripts/testes/_alias-hook.mjs \
 *        scripts/testes/cp-baixas.test.mts
 *
 * O QUE PROVA: regras puras da tela (comprovante obrigatorio, uma empresa por pagamento, data nao
 * futura, diferenca do valor pago avisada) e, pela fonte das migrations 20261210k e 20261210l: RLS so
 * leitura nas 3 tabelas, auditoria, baixa so com contas_pagar.baixar, resolucao de pendencia so com
 * contas_pagar.admin, comprovante obrigatorio no banco, diferenca vira PENDENTE_CONFERENCIA (nada e
 * cancelado), bloqueios (titulo nao aprovado, parcela nao aberta, fornecedor bloqueado ou com troca
 * bancaria pendente), QUITADO quando tudo pago, estorno com motivo devolve ABERTA/APROVADO, funcoes
 * internas fechadas, resumo VOLATILE, rota de comprovante com baixar. Sem rede e sem banco.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  diferencaCentavos,
  itemInicial,
  itensParaBanco,
  parcelaBaixavel,
  textoDiferenca,
  validarBaixa,
  type DadosBaixaForm,
  type ParcelaParaBaixa
} from "../../src/features/contas-a-pagar/lib/baixas.ts";

let falhas = 0;
function checar(nome: string, real: unknown, esperado: unknown) {
  const ok = JSON.stringify(real) === JSON.stringify(esperado);
  if (!ok) {
    falhas += 1;
    console.log(`FALHOU  ${nome}\n  esperado: ${JSON.stringify(esperado)}\n  real:     ${JSON.stringify(real)}`);
  } else console.log(`ok      ${nome}`);
}

const p1: ParcelaParaBaixa = { parcela_id: 1, titulo_id: 10, parcela_numero: 1, parcelas_total: 1, vencimento: "2027-03-10", valor_a_pagar: 100, fornecedor_nome: "F", empresa_id: 1 };
const p2: ParcelaParaBaixa = { ...p1, parcela_id: 2, titulo_id: 11 };
const p3: ParcelaParaBaixa = { ...p1, parcela_id: 3, titulo_id: 12, empresa_id: 2 };
const dados: DadosBaixaForm = { data_pagamento: "2026-12-10", conta_bancaria_id: "4", forma_pagamento: "PIX", observacoes: "" };
const arquivo = { name: "comprovante.pdf" } as unknown as File;

checar("valor pago comeca no valor da parcela", itemInicial(p1).valor_pago, "100,00");
checar("100,50 em 100,00 = 50 centavos a mais", diferencaCentavos(100, "100,50"), 50);
checar("aviso de diferenca fala em pendencia", textoDiferenca(50).includes("pendente de conferência"), true);
checar("sem diferenca, sem aviso", textoDiferenca(0), "");
checar("sem comprovante recusa", validarBaixa([p1], [itemInicial(p1)], dados, null, "2026-12-10"), "Anexe o comprovante do pagamento: sem comprovante não há baixa.");
checar("data futura recusa", validarBaixa([p1], [itemInicial(p1)], { ...dados, data_pagamento: "2026-12-11" }, arquivo, "2026-12-10"), "A data do pagamento não pode ser futura.");
checar("duas empresas recusa", validarBaixa([p1, p3], [itemInicial(p1), itemInicial(p3)], dados, arquivo, "2026-12-10")?.startsWith("Um pagamento só junta"), true);
checar("duas parcelas de titulos diferentes, mesma empresa: ok", validarBaixa([p1, p2], [itemInicial(p1), itemInicial(p2)], dados, arquivo, "2026-12-10"), null);
checar("so as marcadas vao ao banco", itensParaBanco([itemInicial(p1), { ...itemInicial(p2), incluir: false }]).map((i) => i.parcela_id), [1]);
checar("valor vai como 100.50", itensParaBanco([{ ...itemInicial(p1), valor_pago: "100,50" }])[0].valor_pago, "100.50");
checar("baixavel: aprovado + aberta", [parcelaBaixavel("APROVADO", "ABERTA"), parcelaBaixavel("APROVADO", "PAGA"), parcelaBaixavel("AGUARDANDO_APROVACAO", "ABERTA"), parcelaBaixavel("APROVADO", "PENDENTE_CONFERENCIA")], [true, false, false, false]);

const RAIZ = path.resolve(import.meta.dirname, "../..");
const ler = (p: string) => readFileSync(path.join(RAIZ, p), "utf8").replace(/\r\n/g, "\n");
const semComentario = (s: string) => s.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
const sql = semComentario(ler("supabase/migrations/20261210k_cp_baixas.sql"));
const sqlL = semComentario(ler("supabase/migrations/20261210l_cp_baixa_json_volatile.sql"));

for (const t of ["cp_baixas", "cp_baixa_parcelas", "cp_pendencias"]) {
  checar(`${t} com RLS`, sql.includes(`ALTER TABLE public.${t} ENABLE ROW LEVEL SECURITY;`), true);
  checar(`${t}: so politica de leitura`, (sql.match(new RegExp(`CREATE POLICY[^;]*ON public\\.${t}\\s[^;]*;`, "g")) ?? []).map((p) => /FOR SELECT/.test(p)), [true]);
  checar(`${t} auditada`, sql.includes(`ON public.${t}\n    FOR EACH ROW EXECUTE FUNCTION audit.log_row_changes_v2();`), true);
}
checar("registrar exige baixar", /cp_baixa_registrar[\s\S]*?cp__exigir_permissao\('contas_pagar\.baixar'\)/.test(sql), true);
checar("estornar exige baixar e motivo", /cp_baixa_estornar[\s\S]*?cp__exigir_permissao\('contas_pagar\.baixar'\)[\s\S]*?Informe o motivo do estorno/.test(sql), true);
checar("aceitar exige admin", /cp_pendencia_aceitar[\s\S]*?cp__exigir_permissao\('contas_pagar\.admin'\)/.test(sql), true);
checar("complementar exige admin e baixar", /cp_pendencia_complementar[\s\S]*?'contas_pagar\.admin'\);\s*PERFORM public\.cp__exigir_permissao\('contas_pagar\.baixar'\)/.test(sql), true);
checar("comprovante obrigatorio no banco", sql.includes("sem comprovante não há baixa") && sql.includes("comprovante_anexo_id bigint NOT NULL"), true);
checar("diferenca vira pendente, sem cancelar", /ELSE\s+UPDATE public\.cp_parcelas SET situacao = 'PENDENTE_CONFERENCIA'[\s\S]*?INSERT INTO public\.cp_pendencias/.test(sql), true);
checar("nada cancelado na baixa", /cp__registrar_baixa[\s\S]*?SET situacao = 'CANCELAD/.test(sql), false);
checar("so titulo aprovado", sql.includes("só título aprovado é baixado"), true);
checar("parcela paga recusa", sql.includes("'já está paga'"), true);
checar("fornecedor bloqueado recusa", sql.includes("está bloqueado"), true);
checar("troca bancaria pendente recusa", sql.includes("v_p.dados_bancarios_status = 'PENDENTE'"), true);
checar("quitado quando todas pagas", /bool_and\(p\.situacao = 'PAGA'\)[\s\S]*?situacao = 'QUITADO'/.test(sql), true);
checar("estorno: parcela ABERTA e titulo volta a APROVADO", /SET situacao = 'ABERTA'[\s\S]*?cp__atualizar_quitacao/.test(sql) && /v_situacao = 'QUITADO' AND NOT[\s\S]*?situacao = 'APROVADO'/.test(sql), true);
for (const f of ["cp__registrar_baixa(jsonb, jsonb, bigint)", "cp__atualizar_quitacao(bigint)", "cp__baixa_json(bigint)"]) {
  checar(`${f} fechada para authenticated`, sql.includes(`REVOKE ALL ON FUNCTION public.${f} FROM PUBLIC, anon, authenticated;`), true);
}
for (const f of ["cp_baixa_registrar(jsonb, jsonb)", "cp_baixa_estornar(bigint, text)", "cp_pendencia_aceitar(bigint, text)", "cp_pendencia_complementar(bigint, jsonb)"]) {
  checar(`${f} sem anon/PUBLIC`, sql.includes(`REVOKE ALL ON FUNCTION public.${f} FROM PUBLIC, anon;`), true);
}
checar("20261210l: resumo VOLATILE", sqlL.includes("ALTER FUNCTION public.cp__baixa_json(bigint) VOLATILE;"), true);
checar("comprovante de baixa ativa nao se remove", sql.includes("para tirá-lo, estorne a baixa"), true);

const rota = ler("src/app/api/contas-a-pagar/titulos/[id]/anexos/preparar/route.ts");
checar("rota: comprovante aceita baixar", rota.includes('body.finalidade === "COMPROVANTE"') && rota.includes('"contas_pagar.baixar"'), true);
const painel = ler("src/features/contas-a-pagar/components/RegistrarBaixaPainel.tsx");
const card = ler("src/features/contas-a-pagar/components/PagamentosTituloCard.tsx");
const lista = ler("src/features/contas-a-pagar/ContasPagarListaPage.tsx");
checar("painel: Anexar comprovante e Confirmar pagamento", painel.includes("Anexar comprovante") && painel.includes("Confirmar pagamento"), true);
checar("card: estorno e acoes do ADM", ["Estornar", "Aceitar a diferença", "Registrar complemento"].every((t) => card.includes(t)), true);
checar("lista: Registrar pagamento so com baixar", lista.includes('hasPermissao(user, "contas_pagar.baixar")') && lista.includes("Registrar pagamento ("), true);
checar("telas sem atalho isAdmin", [painel, card, lista].some((s) => /isAdmin|is_admin/.test(s)), false);
checar("nenhuma URL externa (nada sai para banco)", [painel, card, lista, ler("src/features/contas-a-pagar/services/baixas.service.ts")].some((s) => /https?:\/\//.test(s)), false);

if (falhas) {
  console.log(`\n${falhas} falha(s)`);
  process.exit(1);
}
console.log("\nTudo certo.");
