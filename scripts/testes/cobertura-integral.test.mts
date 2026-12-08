/**
 * Cobertura integral conferida para o pedido avançar (08/12/2026, caso 26226). SEM BANCO.
 *
 *   node --experimental-strip-types --import ./scripts/testes/_alias-hook.mjs \
 *        scripts/testes/cobertura-integral.test.mts
 *
 * O QUE PROVA
 *   A. A leitura da resposta de `cobertura_integral_conferida` e a mensagem com
 *      quanto falta conferir.
 *   B. O ANTIGO NÃO MUDOU: pedido com duas cobranças conferidas que cobrem o
 *      total continua liberando para a produção.
 *   C. O NOVO, PELA TELA (`liberarPropostaParaProducao`, a porta do botão e da
 *      janela de aviso): cobrança única menor que o total (os números do 26226)
 *      não libera, diz quanto falta e não grava nada em `propostas`. Falha da
 *      leitura também recusa.
 *   D. O NOVO, PELO CAMINHO AUTOMÁTICO (`liberarPrateleiraAutomaticamente`, o
 *      que liberou o 25612 sozinho depois da conferência automática): recusa,
 *      não grava a liberação e avisa no chat com quanto falta.
 *   E. A migration 20261208a: a condição de cobertura nos três gatilhos, as
 *      travas de md5 e de ACL, e a regra da função (o mesmo critério de quitação).
 *
 * Nenhum pedido real é lido ou gravado: o cliente Supabase é o falso.
 */
import { registerHooks } from "node:module";
import { pathToFileURL, fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import path from "node:path";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const FALSO = pathToFileURL(path.join(AQUI, "_supabase-falso.mts")).href;

registerHooks({
  resolve(especificador, contexto, proximo) {
    if (especificador === "@/lib/supabase/client") return { url: FALSO, shortCircuit: true };
    return proximo(especificador, contexto);
  }
});

const lib = await import("../../src/features/cobrancas/lib/cobertura-integral.ts");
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
/** O Intl usa espaço não separável entre "R$" e o número. */
const plano = (s: string | undefined) => String(s ?? "").replace(/ /g, " ");

// ══ A. leitura e mensagem ═══════════════════════════════════════════════════
console.log("══ A. leitura da cobertura e mensagem");

const linha = (t: number | string, c: number | string, cobre: boolean) => ({
  total_centavos: t,
  conferido_centavos: c,
  falta_centavos: Math.max(0, Number(t) - Number(c)),
  cobre
});

const c26226 = lib.lerCobertura([linha(104000, 100, false)]);
checar("26226: nao cobre, falta 103900 centavos", [c26226?.cobre, c26226?.faltaCentavos], [false, 103900]);
checar(
  "26226: a mensagem diz quanto falta conferir",
  plano(lib.mensagemCoberturaIncompleta(c26226!)).startsWith("Falta conferir R$ 1.039,00 de R$ 1.040,00 (conferido R$ 1,00)."),
  true
);
checar("bigint em texto e lido", lib.lerCobertura([linha("3685000", "3685000", true)])?.cobre, true);
checar("ao centavo: falta R$ 0,01 nao cobre", lib.lerCobertura([linha(10001, 10000, false)])?.cobre, false);
checar("o banco diz cobre mas os numeros nao: nao cobre", lib.lerCobertura([linha(10000, 9999, true)])?.cobre, false);
checar("total zero nunca cobre", lib.lerCobertura([linha(0, 0, true)])?.cobre, false);
checar("sem linha: null (quem chama recusa)", lib.lerCobertura([]), null);
checar("objeto unico tambem e lido", lib.lerCobertura(linha(500, 500, true))?.cobre, true);

// ══ cenario comum de liberacao ═══════════════════════════════════════════════
const orcamentos = await import("../../src/features/orcamentos/services/orcamentos.service.ts");
const cliente = getSupabaseClient() as unknown as Parameters<typeof orcamentos.liberarPropostaParaProducao>[1];

type Cobranca = { id: string; valor: number; status: string; confirmado: boolean };
function cenario(opcoes: {
  totalReais: number;
  cobrancas: Cobranca[];
  cobertura: ReturnType<typeof linha> | null;
  erroCobertura?: boolean;
  prateleira?: boolean;
}) {
  falso.zerar();
  falso.responder("propostas:select", {
    data: {
      is_avulso: false,
      status_interno: "REVISAO ATENDENTE",
      is_prd_aprovado: false,
      valor_total: opcoes.totalReais
    },
    error: null
  });
  falso.responder("pagamentos_v2:select", {
    data: opcoes.cobrancas.map((c) => ({ ...c, id_int: 1, id_cliente: 1, tipo_cobranca: "PIX" })),
    error: null
  });
  falso.responder(
    "rpc:cobertura_integral_conferida",
    opcoes.erroCobertura
      ? { data: null, error: { message: "falha simulada" } }
      : { data: opcoes.cobertura ? [opcoes.cobertura] : [], error: null }
  );
  falso.responder("pedidos_artes:select", { data: [{ status: "APROVADO" }], error: null });
  falso.responder("propostas_contatos_chatguru:select", { data: null, count: 1, error: null } as never);
  falso.responder("produtos_proposta:select", {
    data: [{ id: 1, nome_produto: "Lacre", qtd: 100, is_estoque: opcoes.prateleira === true, status_item: null }],
    error: null
  });
  falso.responder("pedidos_modelos:select", {
    data: [{ id_produto_proposta_origem: 1, quantidade: 100, status_arte: "APROVADA", status_producao: "PENDENTE" }],
    error: null
  });
  falso.responder("propostas_chat:insert", { data: { id: "chat-1" }, error: null });
}
const liberacoesGravadas = () =>
  falso.chamadas.filter(
    (c) => c.tabela === "propostas" && c.op === "update" && (c.payload as Record<string, unknown> | undefined)?.is_prd_aprovado === true
  );

// ══ B. o antigo nao mudou ════════════════════════════════════════════════════
console.log("\n══ B. o antigo: duas cobrancas que cobrem o total continuam liberando");

cenario({
  totalReais: 36850,
  cobrancas: [
    { id: "c", valor: 14750, status: "PAID", confirmado: true },
    { id: "d", valor: 22100, status: "A_VENCER", confirmado: true }
  ],
  cobertura: linha(3685000, 3685000, true)
});
const composto = await orcamentos.liberarPropostaParaProducao(26304, cliente);
checar("PIX + E-Faturado cobrindo o total: LIBERA", composto.success, true);
checar("o UPDATE liga is_prd_aprovado e vai a REVISAO PRODUCAO", liberacoesGravadas().length, 1);
const rpc = falso.chamadas.find((c) => c.tabela === "rpc:cobertura_integral_conferida");
checar("a cobertura e lida no banco, pelo id do pedido", rpc?.payload, { p_id_int: 26304 });

// ══ C. o novo, pela tela ═════════════════════════════════════════════════════
console.log("\n══ C. o novo, pela tela: cobranca unica menor que o total nao libera");

cenario({
  totalReais: 1040,
  cobrancas: [{ id: "a", valor: 1, status: "PAID", confirmado: true }],
  cobertura: linha(104000, 100, false)
});
const caso26226 = await orcamentos.liberarPropostaParaProducao(26226, cliente);
checar("26226: RECUSADA", caso26226.success, false);
checar("26226: code COBERTURA_INCOMPLETA", caso26226.code, "COBERTURA_INCOMPLETA");
checar(
  "26226: a mensagem diz quanto falta",
  plano(caso26226.errorMessage).startsWith("Falta conferir R$ 1.039,00 de R$ 1.040,00"),
  true
);
checar("26226: propostas NAO recebe UPDATE (fica em REVISAO ATENDENTE)", falso.chamadas.filter((c) => c.tabela === "propostas" && c.op === "update").length, 0);

cenario({
  totalReais: 1040,
  cobrancas: [{ id: "a", valor: 1039.99, status: "PAID", confirmado: true }],
  cobertura: linha(104000, 103999, false)
});
const umCentavo = await orcamentos.liberarPropostaParaProducao(1, cliente);
checar("falta R$ 0,01: recusa (ao centavo, sem tolerancia)", [umCentavo.success, umCentavo.code], [false, "COBERTURA_INCOMPLETA"]);

cenario({
  totalReais: 1040,
  cobrancas: [{ id: "a", valor: 1040, status: "PAID", confirmado: true }],
  cobertura: null,
  erroCobertura: true
});
const semLeitura = await orcamentos.liberarPropostaParaProducao(2, cliente);
checar("leitura da cobertura falhou: recusa sem gravar", [semLeitura.success, liberacoesGravadas().length], [false, 0]);

cenario({
  totalReais: 1040,
  cobrancas: [{ id: "a", valor: 1040, status: "PAID", confirmado: true }],
  cobertura: linha(104000, 104000, true)
});
const unicaCobrindo = await orcamentos.liberarPropostaParaProducao(3, cliente);
checar("cobranca unica que cobre o total: LIBERA (antigo)", unicaCobrindo.success, true);

cenario({
  totalReais: 1040,
  cobrancas: [
    { id: "a", valor: 1, status: "PAID", confirmado: true },
    { id: "b", valor: 1039, status: "A_VENCER", confirmado: false }
  ],
  cobertura: linha(104000, 100, false)
});
const comPendente = await orcamentos.liberarPropostaParaProducao(4, cliente);
checar(
  "parte sem conferir: recusa pela regra de antes (todas conferidas), antes da cobertura",
  [comPendente.success, comPendente.code ?? null],
  [false, null]
);

// ══ D. o novo, pelo caminho automatico ═══════════════════════════════════════
console.log("\n══ D. o novo, pelo caminho automatico (prateleira, caso 25612)");
const nucleo = await import("../../src/features/cobrancas/services/conferencia-nucleo.server.ts");

cenario({
  totalReais: 6500,
  cobrancas: [{ id: "a", valor: 4500, status: "PAID", confirmado: true }],
  cobertura: linha(650000, 450000, false),
  prateleira: true
});
await nucleo.liberarPrateleiraAutomaticamente(
  cliente as never,
  25612,
  { uid: "", email: "" }
);
checar("25612: a liberacao automatica NAO grava is_prd_aprovado", liberacoesGravadas().length, 0);
const avisos = falso.chamadas.filter((c) => c.tabela === "propostas_chat" && c.op === "insert");
const textoAviso = plano(JSON.stringify(avisos.map((c) => c.payload)));
checar("25612: avisa no chat que a liberacao foi recusada", textoAviso.includes("Liberação automática para Produção RECUSADA"), true);
checar("25612: o aviso diz quanto falta conferir", textoAviso.includes("Falta conferir R$ 2.000,00 de R$ 6.500,00"), true);

cenario({
  totalReais: 6500,
  cobrancas: [
    { id: "a", valor: 4500, status: "PAID", confirmado: true },
    { id: "b", valor: 2000, status: "PAID", confirmado: true }
  ],
  cobertura: linha(650000, 650000, true),
  prateleira: true
});
await nucleo.liberarPrateleiraAutomaticamente(cliente as never, 25612, { uid: "", email: "" });
checar("prateleira coberta: a liberacao automatica continua liberando (antigo)", liberacoesGravadas().length, 1);

// ══ E. a migration ═══════════════════════════════════════════════════════════
console.log("\n══ E. migration 20261208a");
const sql = readFileSync(path.join(AQUI, "../../supabase/migrations/20261208a_cobertura_integral_conferida.sql"), "utf8");
checar("cria a funcao como SECURITY DEFINER com search_path fixo",
  /CREATE OR REPLACE FUNCTION public\.cobertura_integral_conferida\(p_id_int bigint\)[\s\S]*?SECURITY DEFINER\s+SET search_path TO 'pg_catalog', 'public'/.test(sql), true);
checar("tira anon e PUBLIC", sql.includes("REVOKE ALL ON FUNCTION public.cobertura_integral_conferida(bigint) FROM PUBLIC, anon;"), true);
checar("conta PAID ou A_VENCER conferida, sem canceladas, reenvio e troca de frete",
  ["NOT IN ('CANCELADO', 'CANCELADA', 'EXTORNADO', 'RECUSADO')", "g.chave_reenvio IS NULL", "g.id_troca_frete IS NULL", "upper(g.status) = 'PAID'", "upper(g.status) = 'A_VENCER' AND coalesce(g.confirmado, false)"].every((t) => sql.includes(t)), true);
checar("compara em centavos, sem tolerancia", sql.includes("c.cc >= coalesce(t.tc, 0)") && !/0\.02/.test(sql), true);
for (const [assinatura, md5] of [
  ["public.check_and_promote_proposta(integer)", "f9ce1003a21f46edb19fc6405d3af480"],
  ["public.atualizar_status_financeiro_proposta(integer)", "f47ad744570b9f168f1a18fd502e083a"],
  ["public.atualizar_status_financeiro_proposta(bigint)", "4af81ea065ae5aee01e99657d8c77f40"]
]) {
  checar(`${assinatura}: md5 do corpo vivo travado`, sql.includes(`'${assinatura}',\n       '${md5}'`), true);
}
checar("check_and_promote: a condicao entra antes da arte",
  sql.includes("$t$AND (SELECT c.cobre FROM public.cobertura_integral_conferida(p_id_int) c)\n       AND (v_arte_status = 'APROVADO' OR v_arte_dispensada)$t$"), true);
checar("atualizar_status (as duas): APROVADO so com cobertura",
  sql.split("and (select c.cobre from public.cobertura_integral_conferida(p_id_int) c) then").length - 1, 2);
checar("o corpo gravado e conferido contra o vivo com o trecho trocado",
  sql.includes("IS DISTINCT FROM md5(replace(v_src, alvo.trecho, alvo.novo))"), true);
checar("ACL, security definer e search_path das antigas nao mudam", sql.includes("ACL, security definer ou search_path mudou"), true);
checar("nao altera linha nenhuma (sem UPDATE/INSERT/DELETE de dados)", /^\s*(UPDATE|INSERT|DELETE)\s/im.test(sql.replace(/\$t\$[\s\S]*?\$t\$/g, "")), false);

console.log(falhas === 0 ? "\nTUDO OK" : `\n${falhas} FALHA(S)`);
process.exit(falhas === 0 ? 0 : 1);
