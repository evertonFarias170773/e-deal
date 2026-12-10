/**
 * Contas a Pagar, P2 - contas bancarias e categorias (10/12/2026).
 *
 *   node --experimental-strip-types --import ./scripts/testes/_alias-hook.mjs \
 *        scripts/testes/cp-config.test.mts
 *
 * O QUE PROVA: saldo inicial (texto da tela -> banco), saldo e data juntos, arvore de categorias
 * (ordem, nivel, caminho, filha orfa nao some), maes proibidas (ela mesma e descendentes), e pela
 * fonte: rota e menu so com contas_pagar.admin, migration com RLS de leitura, sem politica de
 * escrita, auditoria, RPCs sem anon/PUBLIC e sem tocar em public.empresas. Sem rede e sem banco.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  contaVazia,
  idsProibidosComoMae,
  montarArvore,
  saldoParaBanco,
  validarConta,
  type Categoria
} from "../../src/features/contas-a-pagar/lib/config-contas-pagar.ts";

let falhas = 0;
function checar(nome: string, real: unknown, esperado: unknown) {
  const ok = JSON.stringify(real) === JSON.stringify(esperado);
  if (!ok) {
    falhas += 1;
    console.log(`FALHOU  ${nome}\n  esperado: ${JSON.stringify(esperado)}\n  real:     ${JSON.stringify(real)}`);
  } else console.log(`ok      ${nome}`);
}

checar("saldo 1.234,56", saldoParaBanco("1.234,56"), "1234.56");
checar("saldo 1234.5", saldoParaBanco("1234.5"), "1234.5");
checar("saldo negativo", saldoParaBanco("-10,00"), "-10.00");
checar("saldo vazio", saldoParaBanco("  "), "");
checar("saldo texto invalido", saldoParaBanco("dez"), null);
checar("saldo com 3 casas recusa", saldoParaBanco("1,234"), null);

const base = { ...contaVazia(), empresa_id: "1", banco_nome: "Itaú", apelido: "Itaú Ideal" };
checar("conta minima passa", validarConta(base), null);
checar("sem empresa recusa", validarConta({ ...base, empresa_id: "" }) !== null, true);
checar("sem apelido recusa", validarConta({ ...base, apelido: " " }) !== null, true);
checar("saldo sem data recusa", validarConta({ ...base, saldo_inicial: "10,00" }) !== null, true);
checar("data sem saldo recusa", validarConta({ ...base, saldo_inicial_data: "2026-12-10" }) !== null, true);
checar("saldo com data passa", validarConta({ ...base, saldo_inicial: "10,00", saldo_inicial_data: "2026-12-10" }), null);

const cat = (id: number, pai: number | null, nome: string, codigo: string | null = null): Categoria =>
  ({ id, pai_id: pai, codigo, nome, tipo: "OPERACIONAL", ativa: true, observacoes: null });
const lista = [cat(3, 2, "Luz"), cat(1, null, "Despesas", "2"), cat(2, 1, "Energia"), cat(4, null, "Impostos", "1"), cat(5, 99, "Orfa")];
const arvore = montarArvore(lista);
checar("ordem da arvore (codigo, depois filhas)", arvore.map((c) => c.nome), ["Orfa", "Impostos", "Despesas", "Energia", "Luz"]);
checar("nivel", arvore.map((c) => c.nivel), [0, 0, 0, 1, 2]);
checar("caminho", arvore.find((c) => c.id === 3)?.caminho, "Despesas > Energia > Luz");
checar("maes proibidas de Despesas", [...idsProibidosComoMae(lista, 1)].sort(), [1, 2, 3]);
checar("categoria nova nao proibe nada", idsProibidosComoMae(lista, null).size, 0);

const RAIZ = process.cwd();
const ler = (p: string) => readFileSync(path.join(RAIZ, p), "utf8");
const rota = ler("src/app/(erp)/configuracoes/contas-a-pagar/page.tsx");
checar("rota exige contas_pagar.admin", rota.includes('hasPermissao(user, "contas_pagar.admin")'), true);
checar("rota sem atalho de isAdmin", /isAdmin|isSuperAdmin/.test(rota.replace(/\/\*[\s\S]*?\*\//g, "")), false);
checar("menu com a mesma chave", /href: "\/configuracoes\/contas-a-pagar"[^}]*requiresPermissao: "contas_pagar.admin"/.test(ler("src/constants/navigation.ts")), true);

const m = ler("supabase/migrations/20261210c_cp_contas_bancarias_categorias.sql");
checar("RLS nas duas tabelas", (m.match(/ENABLE ROW LEVEL SECURITY/g) ?? []).length, 2);
checar("so politicas de leitura", (m.match(/CREATE POLICY[^;]*FOR SELECT/g) ?? []).length, 2);
checar("nenhuma politica de escrita", /CREATE POLICY[^;]*FOR (INSERT|UPDATE|DELETE|ALL)/.test(m), false);
checar("auditoria nas duas", (m.match(/EXECUTE FUNCTION audit\.log_row_changes_v2\(\)/g) ?? []).length, 2);
checar("RPCs exigem contas_pagar.admin", (m.match(/cp__exigir_permissao\('contas_pagar\.admin'\)/g) ?? []).length, 2);
checar("RPCs sem anon/PUBLIC", (m.match(/REVOKE ALL ON FUNCTION public\.cp_[a-z_]+\([^)]*\) FROM PUBLIC, anon;/g) ?? []).length, 2);
checar("nao altera empresas", /(UPDATE|ALTER TABLE)\s+public\.empresas/i.test(m), false);
checar("nenhuma categoria criada na migration", /INSERT INTO public\.cp_categorias/.test(m.split("CREATE FUNCTION")[0]), false);

console.log(falhas === 0 ? "\nTUDO OK (Contas a Pagar P2)" : `\n${falhas} FALHA(S)`);
process.exitCode = falhas === 0 ? 0 : 1;
