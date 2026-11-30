/**
 * Pagamento de comissão, "Data usada" = Emissão da nota fiscal (30/11/2026).
 *
 *   - O pedido cai no dia de São Paulo da PRIMEIRA nota autorizada, NF-e ou NFS-e; cancelada não conta.
 *   - Sem nota: quem nunca terá segue o fechamento; quem ainda vai ter fica fora, e é contado.
 *   - O padrão (Fechamento do pedido) não lê nota nenhuma e faz as mesmas chamadas de antes.
 *
 *   node --experimental-strip-types --import ./scripts/testes/_alias-hook.mjs \
 *        scripts/testes/comissao-data-da-nota.test.mts
 */
import { readFileSync } from "node:fs";
import { nuncaTeraNota, primeiraNotaPorPedido, selecionarPorNota, usaNotaFiscal, type NotaParaData } from "../../src/features/relatorios/lib/comissao-data.ts";
import { pagamentoComissao as rel } from "../../src/features/relatorios/definicoes/pagamento-comissao.ts";

let falhas = 0;
function checar(nome: string, real: unknown, esperado: unknown) {
  const ok = JSON.stringify(real) === JSON.stringify(esperado);
  if (!ok) falhas += 1;
  console.log(ok ? `ok      ${nome}` : `FALHOU  ${nome}\n  esperado: ${JSON.stringify(esperado)}\n  real:     ${JSON.stringify(real)}`);
}
const nota = (id: number, ...datas: (string | null)[]): NotaParaData => ({ id_int: id, status: "AUTORIZADA", data_cancelamento: null, datas });
const dias = (l: NotaParaData[]) => [...primeiraNotaPorPedido(l).dias];

console.log("— Primeira nota autorizada —");
checar("a mais antiga, NF-e ou NFS-e", dias([nota(1, "2026-11-02T10:00:00-03:00"), nota(1, "2026-10-30T10:00:00-03:00")]), [[1, "2026-10-30"]]);
checar("dia de São Paulo: 31/10 23h30", dias([nota(1, "2026-11-01T02:30:00Z")]), [[1, "2026-10-31"]]);
checar("cancelada não conta", dias([{ ...nota(1, "2026-09-10T10:00:00Z"), status: "CANCELADA" }, nota(1, "2026-10-02T10:00:00Z")]), [[1, "2026-10-02"]]);
checar("autorizada com data de cancelamento não conta", dias([{ ...nota(1, "2026-09-10T10:00:00Z"), data_cancelamento: "2026-09-11" }]), []);
checar("sem emissão usa a autorização", dias([nota(1, null, "2026-10-07T20:05:00Z")]), [[1, "2026-10-07"]]);
checar("sem data nenhuma é contada à parte", primeiraNotaPorPedido([nota(1, null)]).semData, 1);
checar("sem pedido é ignorada", dias([{ ...nota(1, "2026-10-07T20:05:00Z"), id_int: null }]), []);

console.log("— Escolha dos pedidos —");
const v = (n: number, vendedor = "ANA", com = 100, sem = 90) => ({ numero_proposta: n, vendedor, com_frete: com, sem_frete: sem });
const d = new Map([[1, "2026-10-05"], [2, "2026-11-03"], [4, "2026-10-01"], [5, "2026-10-31"], [6, "2026-09-30"]]);
// 1: fechou em set, nota em out · 2: fechou em out, nota em nov · 3: fechou em out, nunca terá nota
// 8: fechou em out, ainda vai ter nota
const nunca = new Set([3, 7]);
// 4 e 5: extremos do mês · 6: véspera · 7: fechou em set, sem nota
const sel = selecionarPorNota([1, 2, 3, 4, 5, 6, 7, 8].map((n) => v(n)), [v(2), v(3), v(4), v(5), v(6), v(8)], d, nunca, "2026-10-01", "2026-10-31");
checar("entram 1, 4 e 5 pela nota e 3 pelo fechamento", sel.vendas.map((x) => x.numero_proposta), [1, 4, 5, 3]);
checar("o 8 fica fora, contado e somado", sel.aguardando, { pedidos: 1, com_frete: 100, sem_frete: 90 });
checar("contagens", [sel.pelaNota, sel.peloFechamento, sel.vieramDeOutroPeriodo, sel.foramParaOutroPeriodo], [3, 1, 1, 2]);
const porMes = (i: string, f: string, p: number[]) => selecionarPorNota([1, 2, 3].map((n) => v(n)), p.map((n) => v(n)), d, nunca, i, f).vendas.map((x) => x.numero_proposta);
checar("set + out + nov: cada pedido uma vez só", [porMes("2026-09-01", "2026-09-30", [1]), porMes("2026-10-01", "2026-10-31", [2, 3]), porMes("2026-11-01", "2026-11-30", [])], [[], [1, 3], [2]]);
const parcial = selecionarPorNota([v(1, "ANA", 300, 280)], [v(1, "ANA", 100, 80)], d, nunca, "2026-10-01", "2026-10-31");
checar("pela nota entra a venda inteira", parcial.vendas[0].com_frete, 300);

console.log("— Quem nunca terá nota —");
const prop = (id_int: number, extra = {}) => ({ id_int, id_cliente: 10, faturado_fora_em: null, is_avulso: false, ...extra });
checar("cliente sem nota, faturado por fora e avulso; o resto espera",
  [...nuncaTeraNota([prop(1, { id_cliente: 8469 }), prop(2, { faturado_fora_em: "2026-10-01" }), prop(3, { is_avulso: true }), prop(4), prop(5, { is_avulso: null, id_cliente: null })], new Set([8469]))], [1, 2, 3]);

console.log("— Relatório, com banco de mentira —");
const chamadas: string[] = [];
const api = (n: number, vendedor: string, com: number, sem: number) => ({ numero_proposta: n, vendedor, valor_com_frete: com, valor_sem_frete: sem });
const TODAS = [api(1, "ANA", 100, 90), api(2, "ANA", 50, 50), api(3, "BIA", 30, 25)];
let clienteDo3 = 8469;
function banco(falhaNfe = false) {
  return {
    rpc: async (nome: string, a: { p_data_inicio: string; p_vendedores: string[] | null }) => {
      chamadas.push(`${nome}|${a.p_data_inicio}|${a.p_vendedores ?? ""}`);
      const base = a.p_data_inicio === "2000-01-01" ? TODAS : TODAS.slice(1);
      const vendas = a.p_vendedores ? base.filter((x) => x.vendedor === a.p_vendedores?.[0]) : base;
      const soma = (k: "valor_com_frete" | "valor_sem_frete") => vendas.reduce((s, x) => s + x[k], 0);
      return { data: { vendas, totais: { quantidade_vendas: vendas.length, total_com_frete: soma("valor_com_frete"), total_sem_frete: soma("valor_sem_frete") } }, error: null };
    },
    from: (tabela: string) => {
      chamadas.push(tabela);
      const linhas = tabela === "propostas" ? [prop(3, { id_cliente: clienteDo3 })] : tabela === "clientes" ? [{ id_cliente: 8469 }] : tabela === "notas_fiscais"
        ? [{ id: "a", id_int: 1, status: "AUTORIZADA", data_cancelamento: null, emissao: "2026-10-05T10:00:00-03:00", data_autorizacao: null }]
        : [{ id: "b", id_int: 2, status: "AUTORIZADA", data_cancelamento: null, emissao: "2026-11-04T10:00:00-03:00" }];
      const q: Record<string, unknown> = {};
      for (const m of ["select", "eq", "in", "gt", "lt", "order", "limit"]) q[m] = (...a: unknown[]) => { if (m === "eq") chamadas.push(`${tabela}.${a[0]}=${a[1]}`); return q; };
      const r = falhaNfe && tabela === "notas_fiscais" ? { data: null, error: { message: "x" } } : { data: linhas, error: null };
      q.then = (ok: (x: unknown) => unknown) => Promise.resolve(r).then(ok);
      return q;
    }
  } as never;
}
const consulta = (data_usada: string) => ({ inicio: "2026-10-01", fim: "2026-10-31", filtros: { base: "COM_FRETE", data_usada } });
const rodar = async (data_usada: string) => {
  const { data, error } = await rel.consultar!(banco(), consulta(data_usada));
  if (error) throw error;
  return rel.normalizar(data);
};
const fech = await rodar("");
checar("padrão: mesmas chamadas de antes, nenhuma nota", chamadas, ["rpc_relatorio_vendas_json|2026-10-01|", "rpc_relatorio_vendas_json|2026-10-01|ANA", "rpc_relatorio_vendas_json|2026-10-01|BIA"]);
checar("padrão: linhas", fech.linhas.map((l) => [l.vendedor, l.com_frete, l.periodo]), [["ANA", 50, "01/10/2026 a 31/10/2026"], ["BIA", 30, "01/10/2026 a 31/10/2026"]]);
checar("padrão: sem aviso novo", fech.avisos, []);
chamadas.length = 0;
const nf = await rodar("NOTA_FISCAL");
checar("nota: 1 pela nota, 3 pelo fechamento, 2 fora", nf.linhas.map((l) => [l.vendedor, l.com_frete, l.sem_frete, l.qtd_pedidos]), [["ANA", 100, 90, 1], ["BIA", 30, 25, 1]]);
checar("nota: faixa e comissão pela mesma conta", [nf.linhas[0].percentual, nf.linhas[0].comissao], [5, 5]);
checar("nota: total é a soma das linhas", [nf.total.com_frete, nf.cards[1].valor.replace(/\s/g, " ")], [130, "R$ 130,00"]);
checar("nota: aviso diz a data e que não bate com o Vendas", /emissão da nota fiscal\. O total não bate com o relatório Vendas/.test(nf.avisos?.[0] ?? ""), true);
checar("nota: período da linha diz a data usada", nf.linhas[0].periodo, "01/10/2026 a 31/10/2026 (emissão da nota fiscal)");
checar("nota: só produção e autorizada, nas duas tabelas", ["notas_fiscais", "notas_servico"].flatMap((t) => ["ambiente=producao", "status=AUTORIZADA"].map((f) => chamadas.includes(`${t}.${f}`))), [true, true, true, true]);
clienteDo3 = 10;
const espera = await rodar("NOTA_FISCAL");
checar("3 de cliente que tira nota: fora da lista", espera.linhas.map((l) => [l.vendedor, l.com_frete]), [["ANA", 100]]);
checar("3 de cliente que tira nota: no aviso, com valor", espera.avisos?.[1].replace(/\u00a0/g, " "), "Fora da lista, esperando nota: 1 pedido fechado neste período, R$ 30,00 com frete (R$ 25,00 sem frete). Cada um conta só no mês da primeira nota autorizada.");
checar("nota ilegível: erro, nunca mês errado", (await rel.consultar!(banco(true), consulta("NOTA_FISCAL"))).error?.message, "x");
checar("só o valor exato liga a nota", [usaNotaFiscal({ data_usada: "x" }), usaNotaFiscal({}), usaNotaFiscal({ data_usada: "NOTA_FISCAL" })], [false, false, true]);
checar("cabeçalho segue o filtro", [rel.dataReferenciaDe!({}).rotulo, rel.dataReferenciaDe!({ data_usada: "NOTA_FISCAL" }).rotulo], ["Data de fechamento do pedido", "Data de emissão da nota fiscal"]);
const recibo = readFileSync("src/app/api/relatorios/[slug]/recibo/route.ts", "utf8") + readFileSync("src/features/relatorios/pdf/ReciboComissaoPdf.tsx", "utf8");
checar("recibo diz a data usada", /dataUsada: rotuloDataUsada\(usaNotaFiscal\(consulta\.filtros\)\)/.test(recibo) && /rotulo="Data usada" valor=\{m\.dataUsada\}/.test(recibo), true);

console.log(falhas === 0 ? "\nTUDO OK" : `\n${falhas} FALHA(S)`);
process.exit(falhas === 0 ? 0 : 1);
