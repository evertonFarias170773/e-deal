/**
 * Remessa ANTES da venda (14/12/2026, caso 26634): regras puras.
 *
 *   node --experimental-strip-types --import ./scripts/testes/_alias-hook.mjs \
 *        scripts/testes/remessa-antecipada.test.mts
 *
 * Sem banco. Prova: quando pode nascer a remessa antecipada, qual nota acompanha
 * a mercadoria (AWB, etiqueta, Expedição), que a nota do pedido para
 * conferência e boleto continua só a venda, e que a citação na venda não repete.
 */
import assert from "node:assert/strict";
import {
  citacaoDaRemessa,
  complementaresComCitacao,
  decidirRemessaAntecipada,
  escolherNotaDeTransporteDoPedido,
  remessaAntecipadaAutorizada,
  remessasAntecipadas,
  type NotaParaRemessaAntecipada
} from "@/lib/fiscal/remessa-antecipada";
import { escolherNotaAutorizadaDoPedido } from "@/lib/fiscal/nota-do-pedido";

let falhas = 0;
function caso(nome: string, fn: () => void) {
  try {
    fn();
    console.log(`ok   ${nome}`);
  } catch (erro) {
    falhas++;
    console.log(`FALHA ${nome}\n     ${(erro as Error).message}`);
  }
}

const CHAVE = "35261212345678000199550010000012341000012345";
const nota = (extra: Partial<NotaParaRemessaAntecipada>): NotaParaRemessaAntecipada => ({
  id: "x",
  ref: "NFE-1-001",
  status: "PENDENTE",
  tipo_nota: "VENDA",
  ambiente: "producao",
  numero_nf: null,
  created_at: "2026-12-10T10:00:00Z",
  data_autorizacao: null,
  chave_nfe: null,
  ...extra
});

const vendaRascunho = nota({ id: "v", ref: "NFE-26634-001", created_at: "2026-12-01T10:00:00Z" });
const remessaAut = nota({
  id: "r", ref: "NFE-26634-002", tipo_nota: "REMESSA", status: "AUTORIZADA", numero_nf: "1234",
  created_at: "2026-12-14T10:00:00Z", data_autorizacao: "2026-12-14T10:05:00Z", chave_nfe: CHAVE
});
const vendaAut = nota({
  id: "v2", ref: "NFE-100-001", status: "AUTORIZADA", numero_nf: "999",
  created_at: "2026-11-01T10:00:00Z", data_autorizacao: "2026-11-01T10:05:00Z"
});
const remessaPosVenda = nota({
  id: "r2", ref: "NFE-100-002", tipo_nota: "REMESSA", status: "AUTORIZADA", numero_nf: "1000",
  created_at: "2026-11-02T10:00:00Z", data_autorizacao: "2026-11-02T10:05:00Z"
});

console.log("\n1. Decisão de criar");
caso("pedido só com rascunho de venda (26634): CRIA", () => {
  assert.equal(decidirRemessaAntecipada(26634, [vendaRascunho]).acao, "CRIAR");
});
caso("pedido sem nota nenhuma: CRIA", () => {
  assert.equal(decidirRemessaAntecipada(1, []).acao, "CRIAR");
});
caso("venda autorizada: RECUSA e aponta o menu da venda", () => {
  const d = decidirRemessaAntecipada(100, [vendaAut]);
  assert.equal(d.acao, "RECUSAR");
  assert.match((d as { motivo: string }).motivo, /Gerar nota de remessa/);
});
caso("remessa antecipada autorizada: RECUSA a segunda", () => {
  const d = decidirRemessaAntecipada(26634, [vendaRascunho, remessaAut]);
  assert.equal(d.acao, "RECUSAR");
  assert.match((d as { motivo: string }).motivo, /Só sai outra se essa for cancelada/);
});
caso("remessa antecipada cancelada: CRIA de novo", () => {
  const cancelada = { ...remessaAut, status: "CANCELADA" };
  assert.equal(decidirRemessaAntecipada(26634, [vendaRascunho, cancelada]).acao, "CRIAR");
});
caso("remessa em transmissão: RECUSA", () => {
  const d = decidirRemessaAntecipada(26634, [{ ...remessaAut, status: "PROCESSANDO", numero_nf: null }]);
  assert.equal(d.acao, "RECUSAR");
});
caso("rascunho de remessa: REABRE o mesmo", () => {
  const rasc = { ...remessaAut, status: "PENDENTE", numero_nf: null };
  const d = decidirRemessaAntecipada(26634, [vendaRascunho, rasc]);
  assert.equal(d.acao, "REABRIR");
  assert.equal((d as { nota: NotaParaRemessaAntecipada }).nota.id, "r");
});
caso("remessa em homologação não conta como autorizada", () => {
  const homolog = { ...remessaAut, ambiente: "homologacao" };
  assert.equal(remessaAntecipadaAutorizada([homolog]), null);
});

console.log("\n2. Remessa de depois da venda não é antecipada");
caso("remessa criada depois da venda autorizada fica de fora", () => {
  assert.deepEqual(remessasAntecipadas([vendaAut, remessaPosVenda]), []);
  assert.equal(remessaAntecipadaAutorizada([vendaAut, remessaPosVenda]), null);
});

console.log("\n3. Nota que acompanha a mercadoria x nota do pedido");
caso("sem venda: transporte usa a remessa autorizada", () => {
  assert.equal(escolherNotaDeTransporteDoPedido([vendaRascunho, remessaAut])?.id, "r");
});
caso("sem venda: nota do pedido (conferência/boleto) continua vazia", () => {
  assert.equal(escolherNotaAutorizadaDoPedido([vendaRascunho, remessaAut]), null);
});
caso("com venda: transporte volta para a venda, mesmo com remessa mais nova", () => {
  const vendaDepois = { ...vendaAut, created_at: "2026-12-15T10:00:00Z", data_autorizacao: "2026-12-15T10:05:00Z" };
  assert.equal(escolherNotaDeTransporteDoPedido([remessaAut, vendaDepois])?.id, "v2");
  assert.equal(escolherNotaDeTransporteDoPedido([vendaAut, remessaPosVenda])?.id, "v2");
});
caso("sem venda e sem remessa autorizada: nenhuma", () => {
  assert.equal(escolherNotaDeTransporteDoPedido([vendaRascunho]), null);
});

console.log("\n4. Citação na venda");
caso("texto da citação traz número e chave", () => {
  assert.equal(citacaoDaRemessa(remessaAut), `Mercadoria remetida pela NF-e de remessa nº 1234, chave ${CHAVE}.`);
});
caso("acrescenta numa linha nova", () => {
  assert.equal(complementaresComCitacao("Pedido 26634", remessaAut), `Pedido 26634\n${citacaoDaRemessa(remessaAut)}`);
});
caso("texto vazio vira só a citação", () => {
  assert.equal(complementaresComCitacao(null, remessaAut), citacaoDaRemessa(remessaAut));
});
caso("não repete: já citada devolve null", () => {
  const uma = complementaresComCitacao("Pedido 26634", remessaAut)!;
  assert.equal(complementaresComCitacao(uma, remessaAut), null);
});
caso("chave digitada com espaços também conta como citada", () => {
  const espacada = CHAVE.replace(/(\d{4})/g, "$1 ");
  assert.equal(complementaresComCitacao(`Remessa chave ${espacada}`, remessaAut), null);
});

console.log(falhas ? `\n${falhas} falha(s)` : "\ntudo ok");
process.exit(falhas ? 1 : 0);
