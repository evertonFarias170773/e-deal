/**
 * Relatório Notas fiscais, escolha NFS-e (30/11/2026).
 *
 *   - ISS e "retido" só do XML; nota que não informa fica nula ("—").
 *   - Dia de São Paulo; canceladas fora da lista e citadas.
 *   - Números que faltam na sequência (caso real: 138 em 14/10 e 149 em 04/11).
 *   - XML ausente, ilegível ou de outra nota nunca vira ISS zero.
 *   - A escolha: sem valor é a NF-e; valor desconhecido é recusado.
 *
 *   node --experimental-strip-types --import ./scripts/testes/_alias-hook.mjs \
 *        scripts/testes/relatorio-nfse.test.mts
 */
import {
  diaDaEmissao, formatarDocumento, lerXmlNfse, sequenciaDoPeriodo, situacaoNfse, textoDasFaixas, type NotaServicoApi
} from "../../src/features/relatorios/lib/nfse.ts";
import { resolverVariante } from "../../src/features/relatorios/lib/variantes.ts";
import { notasFiscais } from "../../src/features/relatorios/definicoes/notas-fiscais.ts";
import { notasServico } from "../../src/features/relatorios/definicoes/notas-servico.ts";
import { vendasPagas } from "../../src/features/relatorios/definicoes/vendas-pagas.ts";

let falhas = 0;
function checar(nome: string, real: unknown, esperado: unknown) {
  const ok = JSON.stringify(real) === JSON.stringify(esperado);
  if (!ok) falhas += 1;
  console.log(ok ? `ok      ${nome}` : `FALHOU  ${nome}\n  esperado: ${JSON.stringify(esperado)}\n  real:     ${JSON.stringify(real)}`);
}

const xml = (numero: string, { iss = "", ret = "1", simples = "3", serv = "100.00", liq = "100.00" } = {}) =>
  `<NFSe><infNFSe Id="NFS${numero}ABC"><nNFSe>${numero}</nNFSe><valores>${iss ? `<vISSQN>${iss}</vISSQN>` : ""}<vLiq>${liq}</vLiq></valores>` +
  `<DPS><infDPS><prest><regTrib><opSimpNac>${simples}</opSimpNac></regTrib></prest><valores><vServPrest><vServ>${serv}</vServ></vServPrest>` +
  `<trib><tribMun><tribISSQN>1</tribISSQN><tpRetISSQN>${ret}</tpRetISSQN></tribMun></trib></valores></infDPS></DPS></infNFSe></NFSe>`;

console.log("— XML —");
checar("sem valor de ISS: nulo, não retido", [lerXmlNfse(xml("138"))?.iss, lerXmlNfse(xml("138"))?.retido], [null, "Não"]);
checar("com ISS e retido", [lerXmlNfse(xml("1", { iss: "5.00", ret: "2" }))?.iss, lerXmlNfse(xml("1", { iss: "5.00", ret: "2" }))?.retido], [5, "Sim"]);
checar("ISS 0.00 informado é zero, não nulo", lerXmlNfse(xml("1", { iss: "0.00" }))?.iss, 0);
checar("retenção desconhecida não vira não", lerXmlNfse(xml("1", { ret: "9" }))?.retido, null);
checar("com prefixo de namespace", lerXmlNfse('<n:NFSe><n:infNFSe Id="X"><n:nNFSe>7</n:nNFSe><n:vISSQN>1.50</n:vISSQN></n:infNFSe></n:NFSe>')?.iss, 1.5);
checar("texto que não é NFS-e", lerXmlNfse("<erro/>"), null);

console.log("— Data, situação e documento —");
checar("23h30 de 31/10 em SP é outubro", diaDaEmissao({ data_emissao: "2026-11-01T02:30:00Z" }), "2026-10-31");
checar("sem data", diaDaEmissao({ data_emissao: null }), null);
checar("autorizada", situacaoNfse({ status: "AUTORIZADA", data_cancelamento: null }), "AUTORIZADA");
checar("cancelada pela data", situacaoNfse({ status: "AUTORIZADA", data_cancelamento: "2026-10-20" }), "CANCELADA");
checar("em análise não é autorizada", situacaoNfse({ status: "PROCESSANDO", data_cancelamento: null }), "OUTRA");
checar("CPF e CNPJ", [formatarDocumento("12345678901"), formatarDocumento("33413131000150")], ["123.456.789-01", "33.413.131/0001-50"]);

console.log("— Sequência —");
const nota = (numero: string, dia: string, extra: Partial<NotaServicoApi> = {}): NotaServicoApi => ({
  id: numero, ref: `R-${numero}`, numero_nfse: numero, status: "AUTORIZADA", data_cancelamento: null,
  valor_servicos: 100, valor_liquido: 100, data_emissao: `${dia}T12:00:00-03:00`,
  tomador: "TOMADOR", cnpj_tomador: "33413131000150", cpf_tomador: null, ...extra
});
const reais = [nota("138", "2026-10-14"), nota("149", "2026-11-04"), nota("150", "2026-11-05")];
const faixas = (l: NotaServicoApi[], i: string, f: string) => textoDasFaixas(sequenciaDoPeriodo(l, i, f).faixas);
checar("outubro: 139 a 148", faixas(reais, "2026-10-01", "2026-10-31"), "139 a 148");
checar("outubro: dez números", sequenciaDoPeriodo(reais, "2026-10-01", "2026-10-31").quantidade, 10);
checar("novembro: a mesma lacuna", faixas(reais, "2026-11-01", "2026-11-30"), "139 a 148");
checar("período sem nota dentro da lacuna", faixas(reais, "2026-10-20", "2026-10-31"), "139 a 148");
checar("antes da primeira nota: nada a apontar", faixas(reais, "2026-09-01", "2026-09-30"), "");
checar("depois da última: nada a apontar", faixas(reais, "2026-12-01", "2026-12-31"), "");
checar("cancelada conta como existente", faixas([nota("1", "2026-10-01"), nota("2", "2026-10-02", { status: "CANCELADA" }), nota("3", "2026-10-03")], "2026-10-01", "2026-10-31"), "");
checar("primeira nota do ERP avisada em outubro", sequenciaDoPeriodo(reais, "2026-10-01", "2026-10-31").primeiraNoErp?.numero, 138);
checar("e não em novembro", sequenciaDoPeriodo(reais, "2026-11-01", "2026-11-30").primeiraNoErp, null);
checar("sem nota nenhuma", sequenciaDoPeriodo([], "2026-10-01", "2026-10-31").faixas, []);

console.log("— Relatório de ponta a ponta, com banco e arquivos de mentira —");
const consulta = { inicio: "2026-10-01", fim: "2026-10-31", filtros: { empresa: "2" } };
const filtrosUsados: unknown[] = [];
function banco(notas: NotaServicoApi[]) {
  const q: Record<string, unknown> = {};
  const devolve = (data: unknown) => ({ then: (r: (v: unknown) => unknown) => Promise.resolve({ data, error: null }).then(r) });
  for (const m of ["select", "gt", "lt", "order", "limit"]) q[m] = () => q;
  q.eq = (c: string, v: unknown) => { filtrosUsados.push([c, v]); return q; };
  q.not = (c: string, o: string, v: unknown) => { filtrosUsados.push([c, o, v]); return q; };
  Object.assign(q, devolve(notas));
  const e: Record<string, unknown> = { select: () => e, eq: () => e, maybeSingle: async () => ({ data: { razao_social: "IDEAL BIRO", cnpj: "33413131000150" }, error: null }) };
  return { from: (t: string) => (t === "empresas" ? e : q) } as never;
}
function arquivos(mapa: Record<string, string | null>) {
  return { storage: { from: () => ({
    createSignedUrls: async (c: string[]) => ({ data: c.map((x) => (x in mapa ? { signedUrl: "u", error: null } : { signedUrl: "", error: "nf" })), error: null }),
    download: async (c: string) => (mapa[c] ? { data: new Blob([mapa[c] as string]), error: null } : { data: null, error: { message: "x" } })
  }) } } as never;
}
async function rodar(notas: NotaServicoApi[], mapa: Record<string, string | null> | null) {
  const { data, error } = await notasServico.consultar!(banco(notas), consulta);
  if (error) throw error;
  return notasServico.complementar!(notasServico.normalizar(data), mapa ? arquivos(mapa) : null);
}
const semIss = await rodar(reais, { "R-138/nfe.xml": xml("138") });
checar("só a 138", semIss.linhas.map((l) => [l.numero_nfse, l.servicos, l.iss, l.iss_retido, l.total]), [["138", 100, null, "Não", 100]]);
checar("card do ISS", semIss.cards[2].valor, "não informado na nota");
checar("aviso do DAS", semIss.avisos?.some((a) => a.includes("Simples Nacional: ISS recolhido no DAS")), true);
checar("aviso da sequência", semIss.avisos?.some((a) => a.includes("139 a 148")), true);
checar("total do ISS vazio, nunca zero", semIss.total.iss, "");
checar("só produção, com número, da empresa", filtrosUsados.slice(0, 3), [["id_empresa", 2], ["ambiente", "producao"], ["numero_nfse", "is", null]]);

const varias = [nota("1", "2026-10-01"), nota("2", "2026-10-02"), nota("3", "2026-10-03"), nota("4", "2026-10-04"), nota("5", "2026-10-05", { status: "CANCELADA" })];
const misto = await rodar(varias, { "R-1/nfe.xml": xml("1", { iss: "5.00", ret: "2", liq: "95.00" }), "R-3/nfe.xml": null, "R-4/nfe.xml": xml("99", { iss: "7.00" }), "R-5/nfe.xml": xml("5") });
checar("ISS: informado, ausente, falha, outra nota", misto.linhas.map((l) => [l.iss, l.iss_retido]), [[5, "Sim"], [null, null], [null, null], [null, null]]);
checar("total da nota vem do XML", misto.linhas[0].total, 95);
checar("card: informado em 1 de 4", misto.cards[2].descricao, "Informado em 1 de 4 notas.");
checar("cancelada citada", misto.avisos?.[0], "Ficam de fora desta lista as notas canceladas (NFS-e 5).");
checar("XML ausente no aviso", misto.avisos?.some((a) => a.startsWith("XML de NFS-e que não estão no ERP: 2.")), true);
checar("XML ilegível no aviso", misto.avisos?.some((a) => a.includes("não puderam ser lidos agora: 3.")), true);
checar("XML de outra nota no aviso", misto.avisos?.some((a) => a.includes("número diferente do da nota: NFS-e 4.")), true);
checar("valor diferente no aviso", misto.avisos?.some((a) => a.includes("Valor do XML diferente do ERP (vale o do XML): NFS-e 1.")), true);
const semServico = await rodar(reais, null);
checar("sem acesso aos arquivos: ISS '—', nunca 'não informado'", semServico.cards[2].valor, "—");
const simplesNao = await rodar([nota("138", "2026-10-14")], { "R-138/nfe.xml": xml("138", { simples: "1" }) });
checar("fora do Simples não fala em DAS", simplesNao.avisos?.some((a) => a.includes("DAS")), false);
const zip = await notasServico.zip!.montar(semIss, arquivos({ "R-138/nfe.xml": xml("138") }));
checar("zip: XML e LEIAME", zip.arquivos.map((a) => a.nome), ["NFS138ABC-nfse.xml", "LEIAME.txt"]);

console.log("— Escolha NF-e | NFS-e —");
checar("sem valor: NF-e", resolverVariante(notasFiscais, "") === notasFiscais, true);
checar("nfse", resolverVariante(notasFiscais, "nfse") === notasServico, true);
checar("valor desconhecido: recusado", resolverVariante(notasFiscais, "x"), null);
checar("relatório sem escolha não muda", resolverVariante(vendasPagas, "nfse") === vendasPagas, true);
checar("mesma permissão e endereço", [notasServico.permissao, notasServico.slug], [notasFiscais.permissao, notasFiscais.slug]);
checar("NFS-e sem filtro de série", notasServico.filtros.map((f) => f.chave), ["empresa"]);

console.log(falhas === 0 ? "\nTUDO OK" : `\n${falhas} FALHA(S)`);
process.exit(falhas === 0 ? 0 : 1);
