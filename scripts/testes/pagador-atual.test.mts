/**
 * Pagador atual do pedido na cobrança faturada — src/features/cobrancas/lib/pagador-atual.ts
 *
 *   node --experimental-strip-types --import ./scripts/testes/_alias-hook.mjs scripts/testes/pagador-atual.test.mts
 */
import { comPagadorAtual, lerPagadoresAtuais } from "../../src/features/cobrancas/lib/pagador-atual.ts";

let falhas = 0;
function ok(nome: string, real: unknown, esperado: unknown) {
  const passou = JSON.stringify(real) === JSON.stringify(esperado);
  if (!passou) falhas += 1;
  console.log(`${passou ? "ok  " : "FALHOU"} ${nome}${passou ? "" : `\n     esperado: ${JSON.stringify(esperado)}\n     real:     ${JSON.stringify(real)}`}`);
}

const PROPOSTAS = [
  { id_int: 1, id_cliente: 10, id_faturado: 20 },
  { id_int: 2, id_cliente: 10, id_faturado: 10 },
  { id_int: 3, id_cliente: 10, id_faturado: null },
  { id_int: 4, id_cliente: 10, id_faturado: 99 }
];
const CLIENTES = [
  { id_cliente: 10, nome: "CLIENTE", documento: "11.111.111/0001-11" },
  { id_cliente: 20, nome: "PAGADOR NOVO", documento: "22.222.222/0001-22" }
];
const falso = (falhaEm?: string) =>
  ({
    from: (tabela: string) => ({
      select: () => ({
        in: async (coluna: string, ids: number[]) =>
          tabela === falhaEm
            ? { data: null, error: { message: "falha" } }
            : {
                data: (tabela === "propostas" ? PROPOSTAS : CLIENTES).filter((l) =>
                  ids.includes((l as unknown as Record<string, number>)[coluna])
                ),
                error: null
              }
      })
    })
  }) as never;

const mapa = await lerPagadoresAtuais(falso(), [1, 2, 3, 3]);
const cobranca = { id: "a", id_cliente: 10, cliente: "NOME NA COBRANCA", documento: "11111111000111", valor: 5 };

ok("pagador trocado: nome, documento e id do novo", comPagadorAtual(cobranca, mapa?.get(1)), {
  id: "a", id_cliente: 20, cliente: "PAGADOR NOVO", documento: "22222222000122", valor: 5
});
ok("pagador igual ao cliente: cobranca intacta", comPagadorAtual(cobranca, mapa?.get(2)) === cobranca, true);
ok("sem pagador gravado: vale o cliente, cobranca intacta", comPagadorAtual(cobranca, mapa?.get(3)) === cobranca, true);
ok("voltou para o cliente do pedido: acompanha", comPagadorAtual({ ...cobranca, id_cliente: 20 }, mapa?.get(2)).id_cliente, 10);
ok("pedido desconhecido: cobranca intacta", comPagadorAtual(cobranca, undefined) === cobranca, true);
ok("falha em propostas: nulo", await lerPagadoresAtuais(falso("propostas"), [1]), null);
ok("falha em clientes: nulo", await lerPagadoresAtuais(falso("clientes"), [1]), null);
ok("pagador sem cadastro legivel: nulo", await lerPagadoresAtuais(falso(), [4]), null);

console.log(falhas ? `\n${falhas} falha(s).` : "\nTudo certo.");
process.exitCode = falhas ? 1 : 0;
