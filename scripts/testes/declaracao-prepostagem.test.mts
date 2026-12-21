/**
 * Declaração de conteúdo da PRÉ-POSTAGEM dos Correios (21/12/2026) —
 * src/lib/correios/declaracao-prepostagem.ts
 *
 *   node --experimental-strip-types --import ./scripts/testes/_alias-hook.mjs \
 *        scripts/testes/declaracao-prepostagem.test.mts
 *
 * Decisão do Everton: uma linha só, "IMPRESSOS", quantidade "1", valor = total
 * dos produtos do pedido (propostas.valor). Com o nome do produto os Correios
 * marcavam toda SEDEX interestadual com o 095 (restrição aérea).
 */
import { declaracaoDaPrepostagem } from "@/lib/correios/declaracao-prepostagem";
import { montarPayloadPrepostagem } from "@/lib/correios/cws";

let falhas = 0;
function checar(nome: string, real: unknown, esperado: unknown) {
  const ok = JSON.stringify(real) === JSON.stringify(esperado);
  if (!ok) falhas += 1;
  console.log(`${ok ? "ok  " : "FALHOU"} ${nome}${ok ? "" : `\n       real:     ${JSON.stringify(real)}\n       esperado: ${JSON.stringify(esperado)}`}`);
}

// 26552 (o caso do site): valor 360,00, um item de 360,00.
checar("26552: uma linha IMPRESSOS com o total", declaracaoDaPrepostagem("360.00", [{ valor_sub_total: 360 }]), [{ conteudo: "IMPRESSOS", quantidade: "1", valor: "360.00" }]);
// 26929: valor 136,00.
checar("26929: total dos produtos", declaracaoDaPrepostagem(136, [{ valor_sub_total: 136 }]), [{ conteudo: "IMPRESSOS", quantidade: "1", valor: "136.00" }]);
// Bônus: o banco guarda o subtotal BRUTO no item; o total dos produtos é o líquido.
checar("com bonus vale propostas.valor (liquido), nao a soma bruta", declaracaoDaPrepostagem("180.00", [{ valor_sub_total: 200 }]), [{ conteudo: "IMPRESSOS", quantidade: "1", valor: "180.00" }]);
checar("varios itens viram uma linha so", declaracaoDaPrepostagem("520.50", [{ valor_sub_total: 320 }, { valor_sub_total: 200.5 }]).length, 1);
checar("sem propostas.valor: soma dos itens ativos", declaracaoDaPrepostagem(null, [{ valor_sub_total: 100 }, { valor_sub_total: 50, status_item: "CANCELADO" }, { valor_sub_total: "25.5" }]), [{ conteudo: "IMPRESSOS", quantidade: "1", valor: "125.50" }]);
checar("proposta avulsa (sem itens) usa o valor", declaracaoDaPrepostagem(90, []), [{ conteudo: "IMPRESSOS", quantidade: "1", valor: "90.00" }]);
checar("valor zero vai 0.00", declaracaoDaPrepostagem(0, null), [{ conteudo: "IMPRESSOS", quantidade: "1", valor: "0.00" }]);
checar("nunca negativo", declaracaoDaPrepostagem(-5, null)[0].valor, "0.00");

// O corpo enviado não leva o nome do produto em lugar nenhum da declaração.
const corpo = montarPayloadPrepostagem(
  {
    servico: "SEDEX", idEmpresa: 2, pesoGramas: 575, alturaCm: 10, larguraCm: 20, comprimentoCm: 25,
    remetente: { nome: "IDEAL BIRO", cnpj: "33413131000150", cep: "90660130", logradouro: "R", numero: "81", complemento: "", bairro: "B", cidade: "Porto Alegre", uf: "RS", telefone: "" },
    destinatario: { nome: "D", cep: "69309207", logradouro: "R", numero: "1", complemento: "", bairro: "B", cidade: "Boa Vista", uf: "RR", telefone: "" },
    itensDeclaracao: declaracaoDaPrepostagem(136, [{ valor_sub_total: 136 }])
  },
  { servicoSedex: "03220", servicoPac: "03298", cartaoPostagem: "0", contrato: "" }
) as { itensDeclaracaoConteudo: unknown; listaServicoAdicional?: unknown };
checar("corpo: declaracao IMPRESSOS", corpo.itensDeclaracaoConteudo, [{ conteudo: "IMPRESSOS", quantidade: "1", valor: "136.00" }]);
checar("corpo: sem listaServicoAdicional", "listaServicoAdicional" in corpo, false);

console.log(falhas === 0 ? "\nTODOS OS TESTES PASSARAM" : `\n${falhas} TESTE(S) FALHARAM`);
process.exitCode = falhas === 0 ? 0 : 1;
