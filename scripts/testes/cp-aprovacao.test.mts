/**
 * Contas a Pagar, P6 - aprovacao (10/12/2026).
 *
 *   node --experimental-strip-types --import ./scripts/testes/_alias-hook.mjs \
 *        scripts/testes/cp-aprovacao.test.mts
 *
 * O QUE PROVA: regras puras da tela (motivo obrigatorio em reprovar e pedir correcao, quem lancou
 * nao aprova exceto o ADM do Contas a Pagar, aprovado aceita alteracao, reprovado cancela) e, pela
 * fonte da migration 20261210i: historico so por RPC (RLS so leitura), motivo obrigatorio no banco,
 * regra de quem lancou com excecao contas_pagar.admin, lote que nao desfaz os aprovados, carga
 * inicial com origem propria e sem a regra de quem lancou, devolucao para aguardando aprovacao
 * quando muda o que a aprovacao cobre, RPCs sem anon/PUBLIC e sem alcada por valor. Sem rede e sem
 * banco.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  avisoAlteracaoAprovado,
  bloqueioAutor,
  motivoObrigatorio,
  resumoLote,
  rotuloAcaoAprovacao,
  rotuloOrigemAprovacao,
  tituloAceitaAlteracao,
  tituloCancelavel
} from "../../src/features/contas-a-pagar/lib/aprovacao.ts";

let falhas = 0;
function checar(nome: string, real: unknown, esperado: unknown) {
  const ok = JSON.stringify(real) === JSON.stringify(esperado);
  if (!ok) {
    falhas += 1;
    console.log(`FALHOU  ${nome}\n  esperado: ${JSON.stringify(esperado)}\n  real:     ${JSON.stringify(real)}`);
  } else console.log(`ok      ${nome}`);
}

// Regras puras
checar("aprovar sem motivo pode", motivoObrigatorio("APROVADO", ""), null);
checar("reprovar sem motivo recusa", motivoObrigatorio("REPROVADO", "  "), "Informe o motivo da reprovação.");
checar("correcao sem motivo recusa", motivoObrigatorio("CORRECAO_PEDIDA", ""), "Informe o que precisa ser corrigido.");
checar("correcao com motivo pode", motivoObrigatorio("CORRECAO_PEDIDA", "falta o boleto"), null);

const t = { criado_por: "u-lancou", enviado_aprovacao_por: "u-enviou" };
checar("quem lancou nao aprova", bloqueioAutor("u-lancou", t, false) !== null, true);
checar("quem enviou nao aprova", bloqueioAutor("u-enviou", t, false) !== null, true);
checar("outra pessoa aprova", bloqueioAutor("u-outro", t, false), null);
checar("ADM do Contas a Pagar aprova o proprio", bloqueioAutor("u-lancou", t, true), null);

checar("aceita alteracao: rascunho, aguardando, aprovado",
  ["RASCUNHO", "AGUARDANDO_APROVACAO", "APROVADO", "REPROVADO", "QUITADO", "CANCELADO"].map(tituloAceitaAlteracao),
  [true, true, true, false, false, false]);
checar("cancelavel: rascunho, aguardando, reprovado",
  ["RASCUNHO", "AGUARDANDO_APROVACAO", "APROVADO", "REPROVADO", "QUITADO", "CANCELADO"].map(tituloCancelavel),
  [true, true, false, true, false, false]);
checar("aviso sem mudanca coberta", avisoAlteracaoAprovado([]).includes("continua aprovado"), true);
checar("aviso com valor total", avisoAlteracaoAprovado(["valor total"]), "Alterações salvas. Mudou valor total: o título voltou para aguardando aprovação.");
checar("resumo do lote", resumoLote({ aprovados: [1, 2], recusados: [{ titulo_id: 3, motivo: "x" }] }), "2 título(s) aprovado(s), 1 recusado(s).");
checar("rotulo origem carga", rotuloOrigemAprovacao("CARGA_INICIAL_SISTEMA_ANTIGO"), "carga inicial do sistema antigo");
checar("rotulo correcao", rotuloAcaoAprovacao("CORRECAO_PEDIDA"), "Correção pedida");

// Fonte da migration
const RAIZ = path.resolve(import.meta.dirname, "../..");
const ler = (p: string) => readFileSync(path.join(RAIZ, p), "utf8").replace(/\r\n/g, "\n");
const sql = ler("supabase/migrations/20261210i_cp_aprovacao.sql");
const semComentario = sql.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");

checar("cp_aprovacoes com RLS", /ALTER TABLE public\.cp_aprovacoes ENABLE ROW LEVEL SECURITY/.test(sql), true);
checar("cp_aprovacoes: so politica de leitura", (semComentario.match(/CREATE POLICY[^;]*ON public\.cp_aprovacoes[^;]*;/g) ?? []).map((p) => /FOR SELECT/.test(p)), [true]);
checar("cp_aprovacoes auditada", /trg_audit_cp_aprovacoes[\s\S]*audit\.log_row_changes_v2/.test(sql), true);
checar("motivo obrigatorio no banco (fora aprovado)", /CHECK \(acao = 'APROVADO' OR coalesce\(btrim\(motivo\), ''\) <> ''\)/.test(sql), true);
checar("origem carga inicial", sql.includes("'CARGA_INICIAL_SISTEMA_ANTIGO'"), true);
checar("decidir exige contas_pagar.aprovar", /cp_titulo_decidir[\s\S]*?cp__exigir_permissao\('contas_pagar\.aprovar'\)/.test(semComentario), true);
checar("lote exige contas_pagar.aprovar", /cp_titulos_aprovar_lote[\s\S]*?cp__exigir_permissao\('contas_pagar\.aprovar'\)/.test(semComentario), true);
checar("carga exige contas_pagar.admin", /cp_titulos_aprovar_carga_inicial[\s\S]*?cp__exigir_permissao\('contas_pagar\.admin'\)/.test(semComentario), true);
checar("regra de quem lancou com excecao admin",
  /v_uid IN \(v_t\.criado_por, v_t\.enviado_aprovacao_por\)\s+AND NOT public\.cp__tem_permissao\('contas_pagar\.admin'\)/.test(semComentario), true);
checar("carga passa false (sem a regra de quem lancou)", /cp__aprovar\(v_id, 'CARGA_INICIAL_SISTEMA_ANTIGO',[\s\S]*?, false\)/.test(semComentario), true);
checar("lote passa true e isola cada titulo", /cp__aprovar\(v_id, 'LOTE', null, true\);[\s\S]*?EXCEPTION WHEN OTHERS/.test(semComentario), true);
checar("aprovar marca mercadoria recebida", /mercadoria_recebida_em = coalesce\(mercadoria_recebida_em, now\(\)\)/.test(semComentario), true);
checar("salvar devolve aprovado alterado", /v_era_aprovado THEN[\s\S]*?cp__mudancas_aprovacao[\s\S]*?situacao = 'AGUARDANDO_APROVACAO'[\s\S]*?'DEVOLVIDO_POR_ALTERACAO'/.test(semComentario), true);
checar("sem alcada por valor", /alcada|limite_valor|valor_maximo/i.test(semComentario), false);
const funcoesPublicas = ["cp_titulo_decidir(bigint, text, text)", "cp_titulos_aprovar_lote(bigint[])", "cp_titulos_aprovar_carga_inicial(bigint[], text)"];
for (const f of funcoesPublicas) {
  checar(`${f} sem anon/PUBLIC`, semComentario.includes(`REVOKE ALL ON FUNCTION public.${f} FROM PUBLIC, anon;`), true);
}
checar("cp__aprovar fechado (so as RPCs chamam)", semComentario.includes("REVOKE ALL ON FUNCTION public.cp__aprovar(bigint, text, text, boolean) FROM PUBLIC, anon, authenticated;"), true);

// Correcao 20261210j: literais ::text (sem isso, "malformed array literal" ao alterar titulo aprovado)
const sqlJ = ler("supabase/migrations/20261210j_cp_mudancas_aprovacao_texto.sql")
  .split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
checar("20261210j: todo literal somado ao array com ::text", (sqlJ.match(/r := r \|\| '[^']*'(?!::text)/g) ?? []).length, 0);
checar("20261210j: os 5 literais corrigidos", (sqlJ.match(/r := r \|\| '[^']*'::text/g) ?? []).length, 5);

// Tela
const tela = ler("src/features/contas-a-pagar/components/AprovacaoTituloCard.tsx");
const lista = ler("src/features/contas-a-pagar/ContasPagarListaPage.tsx");
const form = ler("src/features/contas-a-pagar/TituloFormPage.tsx");
checar("tela: botoes Aprovar, Pedir correcao, Reprovar", ["} Aprovar", "/> Pedir correção", "/> Reprovar"].every((b) => tela.includes(b)), true);
checar("lista: aprovar selecionados so com contas_pagar.aprovar", lista.includes('hasPermissao(user, "contas_pagar.aprovar")') && lista.includes("Aprovar selecionados"), true);
checar("form: aviso de que alterar devolve", form.includes("devolve o título para aguardando aprovação"), true);
checar("telas sem atalho isAdmin", [tela, lista, form].some((s) => /isAdmin|is_admin/.test(s)), false);

if (falhas) {
  console.log(`\n${falhas} falha(s)`);
  process.exit(1);
}
console.log("\nTudo certo.");
