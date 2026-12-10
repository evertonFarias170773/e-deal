/**
 * Contas a Pagar, P1 - Fornecedor (10/12/2026).
 *
 *   node --experimental-strip-types --import ./scripts/testes/_alias-hook.mjs \
 *        scripts/testes/cp-fornecedores.test.mts
 *
 * O QUE PROVA: leitura da resposta das RPCs cp_fornecedor_*, validacao do PIX e do titular,
 * deteccao de troca de dados bancarios com a mesma normalizacao do banco, o "antes e depois"
 * do ADM, e (pela fonte) que o filtro Fornecedor existe, que as cinco chaves contas_pagar.*
 * estao no catalogo, que o indice de CPF/CNPJ vale so para FORNECEDOR e que nenhuma funcao
 * nova da EXECUTE para anon ou PUBLIC. Sem rede e sem banco: a prova no banco e o bloco
 * com RAISE no fim (retorno da tarefa de 10/12/2026).
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  categoriaRecebePagamento,
  dadosBancariosMudaram,
  diferencasDadosBancarios,
  formularioVazio,
  lerRespostaFornecedor,
  mensagemErroFornecedor,
  validarFornecedorPagamento
} from "../../src/features/cadastros/lib/fornecedor-pagamento.ts";

let falhas = 0;
function checar(nome: string, real: unknown, esperado: unknown) {
  const ok = JSON.stringify(real) === JSON.stringify(esperado);
  if (!ok) {
    falhas += 1;
    console.log(`FALHOU  ${nome}\n  esperado: ${JSON.stringify(esperado)}\n  real:     ${JSON.stringify(real)}`);
  } else console.log(`ok      ${nome}`);
}

// Leitura da resposta
const semLinha = lerRespostaFornecedor({ cliente_id: "x", categoria: "FORNECEDOR", fornecedor: null });
checar("sem linha: nao existe", semLinha.existe, false);
checar("sem linha: SEM_DADOS", semLinha.status, "SEM_DADOS");
checar("sem linha: form vazio", semLinha.form, formularioVazio());

const pendente = lerRespostaFornecedor({
  categoria: "FORNECEDOR",
  alterado_por_nome: "Auxiliar",
  fornecedor: {
    pix_tipo: "EMAIL",
    pix_chave: "novo@x.invalid",
    dados_bancarios_status: "PENDENTE",
    dados_bancarios_anteriores: { pix_tipo: "CNPJ", pix_chave: "11444777000161", banco_codigo: null },
    bloqueado: false
  }
});
checar("pendente: status", pendente.status, "PENDENTE");
checar("pendente: quem alterou", pendente.alteradoPorNome, "Auxiliar");
checar("pendente: anterior lido", pendente.anteriores?.pix_chave, "11444777000161");
checar("pendente: null vira vazio", pendente.anteriores?.banco_codigo, "");
checar(
  "antes e depois: so os campos que mudaram",
  diferencasDadosBancarios(pendente.anteriores, pendente.form).map((d) => [d.rotulo, d.antes, d.depois]),
  [
    ["Tipo de chave PIX", "CNPJ", "EMAIL"],
    ["Chave PIX", "11444777000161", "novo@x.invalid"]
  ]
);
checar("status desconhecido vira SEM_DADOS", lerRespostaFornecedor({ fornecedor: { dados_bancarios_status: "X" } }).status, "SEM_DADOS");

// Validacao
const f = formularioVazio();
checar("form vazio passa", validarFornecedorPagamento(f), null);
checar("tipo PIX sem chave recusa", validarFornecedorPagamento({ ...f, pix_tipo: "CNPJ" }) !== null, true);
checar("chave PIX sem tipo recusa", validarFornecedorPagamento({ ...f, pix_chave: "abc" }) !== null, true);
checar("PIX completo passa", validarFornecedorPagamento({ ...f, pix_tipo: "CPF", pix_chave: "12345678909" }), null);
checar("titular com 10 digitos recusa", validarFornecedorPagamento({ ...f, titular_documento: "1234567890" }) !== null, true);
checar("titular CNPJ com mascara passa", validarFornecedorPagamento({ ...f, titular_documento: "11.444.777/0001-61" }), null);

// Troca de dados bancarios (mesma normalizacao do banco)
checar("mascara no titular nao conta como troca", dadosBancariosMudaram(
  { ...f, titular_documento: "11444777000161" }, { ...f, titular_documento: "11.444.777/0001-61" }), false);
checar("espaco em volta nao conta", dadosBancariosMudaram({ ...f, conta: "123" }, { ...f, conta: " 123 " }), false);
checar("caixa do tipo de conta nao conta", dadosBancariosMudaram({ ...f, conta_tipo: "CORRENTE" }, { ...f, conta_tipo: "corrente" }), false);
checar("chave PIX diferente conta", dadosBancariosMudaram({ ...f, pix_chave: "a" }, { ...f, pix_chave: "b" }), true);
checar("forma de pagamento nao e dado bancario", dadosBancariosMudaram(f, { ...f, forma_pagamento_padrao: "PIX" }), false);

// Mensagens de erro
checar("PERM vira texto de permissao", mensagemErroFornecedor({ code: "42501", message: "PERM: sem permissão contas_pagar.admin" }),
  "Sem permissão para esta ação em Contas a Pagar.");
checar("erro de regra passa o texto do banco", mensagemErroFornecedor({ code: "22023", message: "Informe o motivo da recusa." }),
  "Informe o motivo da recusa.");

// Fonte
const RAIZ = process.cwd();
const ler = (p: string) => readFileSync(path.join(RAIZ, p), "utf8");

const leitura = ler("src/features/cadastros/services/cadastros-read.service.ts");
checar("filtro Tipo tem FORNECEDOR", /CADASTRO_TIPOS = \["CLIENTE", "TRANSPORTADORA", "FORNECEDOR"\]/.test(leitura), true);
checar("rotulo Fornecedores na lista", ler("src/features/cadastros/CadastrosListPage.tsx").includes('FORNECEDOR: "Fornecedores"'), true);

const catalogo = ler("src/features/usuarios-perfis/catalogo-permissoes.ts");
for (const chave of ["view", "lancar", "aprovar", "baixar", "admin"]) {
  checar(`catalogo tem contas_pagar.${chave}`, catalogo.includes(`key: "contas_pagar.${chave}"`), true);
}

const form = ler("src/features/cadastros/CadastroFormPage.tsx");
checar("quadro pela regra de categoria (edicao)", /categoriaRecebePagamento\(form\.categoria\) && \(\s*<FornecedorPagamentoCard/.test(form), true);
const ficha = ler("src/features/cadastros/CadastroDetailPage.tsx");
checar("quadro na ficha pela mesma regra", /categoriaRecebePagamento\(cadastro\.categoria\) && \(\s*<FornecedorPagamentoCard idCliente=\{cadastro\.idCliente\} somenteLeitura \/>/.test(ficha), true);

// Etapa 1 (10/12/2026): transportadora tambem recebe pagamento, sem trocar de categoria
checar("Fornecedor recebe pagamento", categoriaRecebePagamento("FORNECEDOR"), true);
checar("Transportadora recebe pagamento", categoriaRecebePagamento("TRANSPORTADORA"), true);
checar("Cliente nao", categoriaRecebePagamento("CLIENTE"), false);
checar("Orgao publico nao", categoriaRecebePagamento("ORGAO_PUBLICO"), false);
checar("vazio nao", categoriaRecebePagamento(undefined), false);
checar("filtro Fornecedores usa eh_fornecedor",
  /query\.tipo === "FORNECEDOR"\)\s*\{[\s\S]*?coluna: "eh_fornecedor", valor: true/.test(leitura), true);
checar("outros tipos seguem pela categoria", /else if \(query\.tipo\)\s*\{\s*filtrosDaLista\.push\(\{ op: "eq", coluna: "categoria"/.test(leitura), true);

const m10 = ler("supabase/migrations/20261210a_cp_fornecedor_transportadora.sql");
checar("RPCs aceitam FORNECEDOR ou TRANSPORTADORA", (m10.match(/NOT IN \('FORNECEDOR', 'TRANSPORTADORA'\)/g) ?? []).length, 2);
checar("eh_fornecedor = categoria FORNECEDOR ou linha em cp_fornecedores",
  /p_categoria = 'FORNECEDOR'[\s\S]*exists \(select 1 from public\.cp_fornecedores/.test(m10), true);
checar("view segue security_invoker", m10.includes("WITH (security_invoker = true)"), true);
checar("funcao nova sem anon/PUBLIC", m10.includes("REVOKE ALL ON FUNCTION public.cp__cadastro_eh_fornecedor(uuid, text) FROM PUBLIC, anon;"), true);
checar("migration nao mexe em categoria de cadastro", /UPDATE public\.clientes/i.test(m10), false);

const migration = ler("supabase/migrations/20261209d_cp_fornecedores.sql");
checar("indice unico so para FORNECEDOR", /CREATE UNIQUE INDEX clientes_fornecedor_documento_unico[\s\S]*?WHERE categoria = 'FORNECEDOR'/.test(migration), true);
checar("RLS ligado", migration.includes("ALTER TABLE public.cp_fornecedores ENABLE ROW LEVEL SECURITY;"), true);
checar("sem politica de escrita", /CREATE POLICY[^;]*FOR (INSERT|UPDATE|DELETE|ALL)/.test(migration), false);
checar("uma politica, de leitura", (migration.match(/CREATE POLICY/g) ?? []).length, 1);
checar("auditoria ligada", migration.includes("trg_audit_cp_fornecedores"), true);
const funcoes = [...migration.matchAll(/CREATE FUNCTION (public\.[a-z_]+)\(/g)].map((m) => m[1]);
for (const fn of funcoes) {
  checar(`${fn}: REVOKE de PUBLIC e anon`, new RegExp(`REVOKE ALL ON FUNCTION ${fn.replace(".", "\\.")}\\([^)]*\\) FROM PUBLIC, anon`).test(migration), true);
  checar(`${fn}: sem GRANT para anon`, new RegExp(`GRANT EXECUTE ON FUNCTION ${fn.replace(".", "\\.")}\\([^)]*\\) TO[^;]*anon`).test(migration), false);
}
checar("RPCs exigem permissao pelo cc__assert_permissao", migration.includes("PERFORM public.cc__assert_permissao(auth.uid(), p_chave);"), true);

console.log(falhas === 0 ? "\nTUDO OK (Contas a Pagar P1)" : `\n${falhas} FALHA(S)`);
process.exitCode = falhas === 0 ? 0 : 1;
