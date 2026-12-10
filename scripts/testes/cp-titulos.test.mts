/**
 * Contas a Pagar, P3 - titulo e parcelas (10/12/2026).
 *
 *   node --experimental-strip-types --import ./scripts/testes/_alias-hook.mjs \
 *        scripts/testes/cp-titulos.test.mts
 *
 * O QUE PROVA: conversao de codigo de barras igual a do banco (44, linha digitavel 47 e
 * arrecadacao 48 -> 44; o par usado na prova do banco de 10/12 da o mesmo boleto), centavos,
 * divisao do total (diferenca na ultima parcela), soma x total, validacao do formulario, janelas
 * dos cards e, pela fonte: indices de duplicidade so em titulo/parcela nao cancelado, categoria
 * opcional por uma funcao so, RPCs com contas_pagar.lancar sem anon/PUBLIC, rotas e menu sem o
 * atalho de isAdmin. Sem rede e sem banco.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  codigoBarras44,
  dividirEmParcelas,
  janelasDosCards,
  paraCentavos,
  parcelaVazia,
  somaParcelasCentavos,
  somarMeses,
  tituloEditavel,
  tituloParaBanco,
  tituloVazio,
  validarTitulo
} from "../../src/features/contas-a-pagar/lib/titulos.ts";

let falhas = 0;
function checar(nome: string, real: unknown, esperado: unknown) {
  const ok = JSON.stringify(real) === JSON.stringify(esperado);
  if (!ok) {
    falhas += 1;
    console.log(`FALHOU  ${nome}\n  esperado: ${JSON.stringify(esperado)}\n  real:     ${JSON.stringify(real)}`);
  } else console.log(`ok      ${nome}`);
}

// Mesmo par da prova no banco (10/12/2026): cp__codigo_barras deu o mesmo boleto.
const cb44 = "3419" + "1" + "12340000012345" + "1234567890123456789012345";
const ld47 = "3419" + "12345" + "0" + "6789012345" + "0" + "6789012345" + "0" + "1" + "12340000012345";
checar("44 fica igual", codigoBarras44(cb44), cb44);
checar("linha digitavel 47 vira o mesmo 44", codigoBarras44(ld47), cb44);
checar("47 com pontos e espacos", codigoBarras44("34191.23450 67890.123450 67890.123450 1 12340000012345"), cb44);
const arrec = "8" + "1".repeat(10) + "9" + "2".repeat(11) + "9" + "3".repeat(11) + "9" + "4".repeat(11) + "9";
checar("arrecadacao 48 tira os 4 DVs", codigoBarras44(arrec), "8" + "1".repeat(10) + "2".repeat(11) + "3".repeat(11) + "4".repeat(11));
checar("vazio = null", codigoBarras44("  "), null);
checar("tamanho errado", codigoBarras44("123"), "INVALIDO");

checar("centavos 1.234,56", paraCentavos("1.234,56"), 123456);
checar("centavos 500", paraCentavos("500"), 50000);
checar("centavos R$ 10,5", paraCentavos("R$ 10,5"), 1050);
checar("centavos invalido", paraCentavos("abc"), null);

const tres = dividirEmParcelas(100000, 3, "2027-01-31");
checar("1000 em 3: diferenca na ultima", tres.map((p) => p.valor), ["333,33", "333,33", "333,34"]);
checar("vencimentos mes a mes (31/01 -> 28/02 -> 31/03)", tres.map((p) => p.vencimento), ["2027-01-31", "2027-02-28", "2027-03-31"]);
checar("soma = total", somaParcelasCentavos(tres), 100000);
checar("somar meses em ano bissexto", somarMeses("2028-01-31", 1), "2028-02-29");

const base = { ...tituloVazio(), fornecedor_id: "x", tipo_documento: "BOLETO", valor_total: "500,00" };
const p500 = [{ ...parcelaVazia(), vencimento: "2026-12-20", valor: "500,00" }];
checar("titulo minimo passa", validarTitulo(base, p500, { categoriaObrigatoria: false }), null);
checar("sem categoria passa quando opcional", validarTitulo(base, p500, { categoriaObrigatoria: false }), null);
checar("sem categoria recusa quando obrigatoria", validarTitulo(base, p500, { categoriaObrigatoria: true }) !== null, true);
checar("soma diferente recusa", validarTitulo(base, [{ ...p500[0], valor: "400,00" }], { categoriaObrigatoria: false }),
  "A soma das parcelas (R$ 400,00) é diferente do total do título (R$ 500,00).");
checar("mesmo boleto em duas parcelas recusa",
  validarTitulo({ ...base, valor_total: "1000,00" }, [
    { ...p500[0], codigo_barras: cb44 },
    { ...p500[0], vencimento: "2027-01-20", codigo_barras: ld47 }
  ], { categoriaObrigatoria: false }),
  "O mesmo código de barras foi informado em duas parcelas deste título.");
checar("codigo de barras curto recusa", validarTitulo(base, [{ ...p500[0], codigo_barras: "123" }], { categoriaObrigatoria: false }) !== null, true);
checar("chave com 43 digitos recusa", validarTitulo({ ...base, chave_acesso: "4".repeat(43) }, p500, { categoriaObrigatoria: false }) !== null, true);
checar("parcela sem vencimento recusa", validarTitulo(base, [{ ...p500[0], vencimento: "" }], { categoriaObrigatoria: false }), "Parcela 1: informe o vencimento.");

const corpo = tituloParaBanco({ ...base, competencia: "2026-12", valor_total: "1.234,50" }, "AGUARDANDO_APROVACAO");
checar("corpo: valor com ponto", corpo.valor_total, "1234.50");
checar("corpo: competencia dia 1", corpo.competencia, "2026-12-01");
checar("corpo: situacao", corpo.situacao, "AGUARDANDO_APROVACAO");

checar("editavel: rascunho e aguardando", [tituloEditavel("RASCUNHO"), tituloEditavel("AGUARDANDO_APROVACAO"), tituloEditavel("APROVADO"), tituloEditavel("CANCELADO")], [true, true, false, false]);
checar("janelas dos cards", janelasDosCards("2026-12-30"), { hoje: "2026-12-30", ate3dias: "2027-01-02", amanha: "2026-12-31" });

const RAIZ = process.cwd();
const ler = (p: string) => readFileSync(path.join(RAIZ, p), "utf8");
const m = ler("supabase/migrations/20261210d_cp_titulos_parcelas.sql");
checar("indice chave so em nao cancelado", /cp_titulos_chave_unica[\s\S]*?situacao <> 'CANCELADO'/.test(m), true);
checar("indice documento so em nao cancelado", /cp_titulos_documento_unico[\s\S]*?situacao <> 'CANCELADO'/.test(m), true);
checar("indice codigo de barras so em parcela nao cancelada", /cp_parcelas_codigo_barras_unico[\s\S]*?situacao <> 'CANCELADA'/.test(m), true);
checar("categoria opcional por uma funcao", /cp__categoria_obrigatoria\(\)\s*RETURNS boolean[\s\S]*?select false/.test(m), true);
checar("RPCs exigem contas_pagar.lancar", (m.match(/cp__exigir_permissao\('contas_pagar\.lancar'\)/g) ?? []).length, 2);
checar("funcoes sem anon/PUBLIC", (m.match(/REVOKE ALL ON FUNCTION public\.cp_[a-z_]+\([^)]*\) FROM PUBLIC, anon;/g) ?? []).length, 5);
checar("checagens previas com CPDUP (nao engolidas pelo handler)", (m.match(/USING ERRCODE = 'CPDUP'/g) ?? []).length >= 5, true);
checar("sem politica de escrita", /CREATE POLICY[^;]*FOR (INSERT|UPDATE|DELETE|ALL)/.test(m), false);
checar("view security_invoker", m.includes("CREATE VIEW public.vw_cp_parcelas\nWITH (security_invoker = true)") || m.includes("WITH (security_invoker = true)"), true);
checar("fornecedor bloqueado recusado", m.includes("Fornecedor bloqueado: não recebe título novo."), true);

const portao = ler("src/features/contas-a-pagar/components/PortaoContasPagar.tsx");
checar("portao sem atalho de isAdmin", /user\.isAdmin|user\.isSuperAdmin/.test(portao), false);
checar("rota nova exige lancar", ler("src/app/(erp)/contas-a-pagar/novo/page.tsx").includes('chave="contas_pagar.lancar"'), true);
checar("menu com contas_pagar.view", /href: "\/contas-a-pagar", icon: Landmark, requiresPermissao: "contas_pagar.view"/.test(ler("src/constants/navigation.ts")), true);

console.log(falhas === 0 ? "\nTUDO OK (Contas a Pagar P3)" : `\n${falhas} FALHA(S)`);
process.exitCode = falhas === 0 ? 0 : 1;
