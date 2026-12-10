/**
 * Contas a Pagar, P5 - leitor do XML da NF-e (10/12/2026).
 *
 *   node --experimental-strip-types --import ./scripts/testes/_alias-hook.mjs \
 *        scripts/testes/cp-nfe-xml.test.mts
 *
 * O QUE PROVA (XML ficticio): leitura de nfeProc com e sem prefixo de namespace, chave pelo Id,
 * digito verificador (o mesmo do banco; conferido em 10/12 contra 400 chaves reais emitidas pelo Vibe),
 * emitente com endereco, destinatario, valor e duplicatas -> parcelas; nota sem duplicata vira uma
 * parcela com vencimento em branco; duplicatas que nao somam a nota geram aviso; modelo 65 e DV errado
 * recusados; destinatario diferente da empresa recusado com o CNPJ que veio. Sem rede e sem banco.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { chaveNfeValida, digitoChaveNfe, lerChaveNfe, lerNfeXml, parcelasDaNfe } from "../../src/features/contas-a-pagar/lib/nfe-xml.ts";
import { conferirDestinatario } from "../../src/features/contas-a-pagar/services/importar-xml.service.ts";

let falhas = 0;
function checar(nome: string, real: unknown, esperado: unknown) {
  const ok = JSON.stringify(real) === JSON.stringify(esperado);
  if (!ok) {
    falhas += 1;
    console.log(`FALHOU  ${nome}\n  esperado: ${JSON.stringify(esperado)}\n  real:     ${JSON.stringify(real)}`);
  } else console.log(`ok      ${nome}`);
}

const IDEAL = "14152597000102";
const base43 = "43" + "2612" + "11444777000161" + "55" + "001" + "000012345" + "1" + "00000001";
const chave = base43 + digitoChaveNfe(base43);

function xmlFicticio(o: { chave?: string; mod?: string; dest?: string; dups?: string; vNF?: string; prefixo?: string } = {}) {
  const p = o.prefixo ?? "";
  const t = (tag: string, v: string) => `<${p}${tag}>${v}</${p}${tag}>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<${p}nfeProc xmlns${p ? `:${p.slice(0, -1)}` : ""}="http://www.portalfiscal.inf.br/nfe" versao="4.00">
 <${p}NFe><${p}infNFe Id="NFe${o.chave ?? chave}" versao="4.00">
  <${p}ide>${t("mod", o.mod ?? "55")}${t("serie", "1")}${t("nNF", "12345")}${t("dhEmi", "2026-12-05T10:30:00-03:00")}</${p}ide>
  <${p}emit>${t("CNPJ", "11444777000161")}${t("xNome", "PAPELARIA FICTICIA &amp; CIA LTDA")}${t("xFant", "PAPELARIA FICTICIA")}
   <${p}enderEmit>${t("xLgr", "RUA DAS PROVAS")}${t("nro", "100")}${t("xCpl", "SALA 2")}${t("xBairro", "CENTRO")}${t("xMun", "Porto Alegre")}${t("UF", "RS")}${t("CEP", "90000000")}${t("fone", "5133334444")}</${p}enderEmit>
   ${t("IE", "0961234567")}</${p}emit>
  <${p}dest>${t("CNPJ", o.dest ?? IDEAL)}${t("xNome", "IDEAL GRAFICA EXPRESSA LTDA")}</${p}dest>
  <${p}total><${p}ICMSTot>${t("vProd", "1000.00")}${t("vNF", o.vNF ?? "1000.00")}</${p}ICMSTot></${p}total>
  <${p}cobr>${o.dups ?? `<${p}fat>${t("nFat", "12345")}${t("vLiq", "1000.00")}</${p}fat><${p}dup>${t("nDup", "001")}${t("dVenc", "2027-01-05")}${t("vDup", "500.00")}</${p}dup><${p}dup>${t("nDup", "002")}${t("dVenc", "2027-02-05")}${t("vDup", "500.00")}</${p}dup>`}</${p}cobr>
 </${p}infNFe></${p}NFe>
 <${p}protNFe><${p}infProt>${t("chNFe", o.chave ?? chave)}${t("cStat", "100")}</${p}infProt></${p}protNFe>
</${p}nfeProc>`;
}

checar("chave ficticia valida", chaveNfeValida(chave), true);
checar("chave real emitida pelo Vibe valida (amostra conferida no banco)", chaveNfeValida("43261214152597000102550010000123451000000016"), true);
checar("DV trocado recusa", chaveNfeValida(base43 + ((digitoChaveNfe(base43) + 1) % 10)), false);

const r = lerNfeXml(xmlFicticio());
checar("le o XML", r.ok, true);
if (r.ok) {
  const n = r.nfe;
  checar("chave", n.chave, chave);
  checar("numero e serie", [n.numero, n.serie], ["12345", "1"]);
  checar("emissao (data civil)", n.emissao, "2026-12-05");
  checar("emitente", [n.emitente.documento, n.emitente.nome, n.emitente.fantasia, n.emitente.ie], ["11444777000161", "PAPELARIA FICTICIA & CIA LTDA", "PAPELARIA FICTICIA", "0961234567"]);
  checar("endereco do emitente", n.emitente.endereco, { logradouro: "RUA DAS PROVAS", numero: "100", complemento: "SALA 2", bairro: "CENTRO", cidade: "Porto Alegre", uf: "RS", cep: "90000000" });
  checar("destinatario", n.destinatario.documento, IDEAL);
  checar("valor da nota", n.valorNota, 1000);
  checar("duplicatas", n.duplicatas, [{ numero: "001", vencimento: "2027-01-05", valor: 500 }, { numero: "002", vencimento: "2027-02-05", valor: 500 }]);
  checar("protocolo autorizado", n.protocoloStatus, "100");
  checar("parcelas = duplicatas, sem aviso", parcelasDaNfe(n), { total: 1000, parcelas: [{ vencimento: "2027-01-05", valor: 500 }, { vencimento: "2027-02-05", valor: 500 }], aviso: "" });
  checar("destinatario = Ideal passa", conferirDestinatario(n, { nome: "IDEAL GRAFICA", cnpj: "14.152.597/0001-02" }), null);
  checar("destinatario x E3 recusa dizendo o CNPJ que veio",
    conferirDestinatario(n, { nome: "E3 BRINDES", cnpj: "28699310000165" }),
    "Esta NF-e foi emitida para o CNPJ 14.152.597/0001-02 (IDEAL GRAFICA EXPRESSA LTDA), não para E3 BRINDES (CNPJ 28.699.310/0001-65). Troque a empresa do título ou use o XML certo.");
}

const comPrefixo = lerNfeXml(xmlFicticio({ prefixo: "nfe:" }));
checar("namespace com prefixo", comPrefixo.ok && comPrefixo.nfe.numero, "12345");

const semDup = lerNfeXml(xmlFicticio({ dups: "" }));
checar("sem duplicata: uma parcela, valor da nota, vencimento em branco",
  semDup.ok && parcelasDaNfe(semDup.nfe), { total: 1000, parcelas: [{ vencimento: "", valor: 1000 }], aviso: "A nota não traz duplicatas: preencha o vencimento da parcela." });

const dupMenor = lerNfeXml(xmlFicticio({ vNF: "1050.00" }));
checar("duplicatas que nao somam a nota: aviso e total = duplicatas",
  dupMenor.ok && parcelasDaNfe(dupMenor.nfe).aviso,
  "As duplicatas somam R$ 1.000,00 e a nota vale R$ 1.050,00: o título usa a soma das duplicatas. Confira.");

const mod65 = lerNfeXml(xmlFicticio({ mod: "65" }));
checar("modelo 65 recusado", mod65.ok ? "" : mod65.erro, "Este XML é de modelo 65; a importação aceita só NF-e (modelo 55).");
const dvErrado = base43 + ((digitoChaveNfe(base43) + 1) % 10);
const ruim = lerNfeXml(xmlFicticio({ chave: dvErrado }));
checar("DV errado recusado", ruim.ok ? "" : ruim.erro, `Chave de acesso ${dvErrado} inválida: o dígito verificador não confere.`);
checar("arquivo que nao e NF-e", lerNfeXml("<html><body>oi</body></html>").ok, false);

// Chave da DANFE (10/12/2026): mesmas chaves da prova no banco.
const chavePlastrela = "50261290816133000123550010000543211123456785";
const lida = lerChaveNfe(chavePlastrela);
checar("chave valida: campos", lida.ok && lida.chave, {
  chave: chavePlastrela, uf: "50", anoMes: "2026-12", cnpjEmitente: "90816133000123", modelo: "55", serie: "1", numero: "54321"
});
checar("chave com espacos do leitor/digitacao", lerChaveNfe("5026 1290 8161 3300 0123 5500 1000 0543 2111 2345 6785").ok, true);
const dvTrocado = lerChaveNfe("50261290816133000123550010000543211123456786");
checar("chave com DV errado recusada", dvTrocado.ok ? "" : dvTrocado.erro,
  "Chave de acesso 50261290816133000123550010000543211123456786 inválida: o dígito verificador não confere. Confira a digitação ou leia de novo.");
const curta = lerChaveNfe("1234");
checar("chave curta recusada", curta.ok ? "" : curta.erro, "A chave de acesso tem 44 dígitos (veio com 4).");
const b65 = "43" + "2612" + "11444777000161" + "65" + "001" + "000000001" + "1" + "00000001";
const ch65 = lerChaveNfe(b65 + digitoChaveNfe(b65));
checar("chave de NFC-e (65) recusada", ch65.ok ? "" : ch65.erro, "Esta chave é de modelo 65; aqui entra só NF-e (modelo 55).");

const RAIZ = process.cwd();
const ler = (p: string) => readFileSync(path.join(RAIZ, p), "utf8");
const leitor = ler("src/features/contas-a-pagar/lib/nfe-xml.ts");
checar("leitor sem DOM, rede ou banco (modulo puro para a Focus)", /DOMParser|fetch\(|supabase|window\./.test(leitor), false);
const m = ler("supabase/migrations/20261210f_cp_importar_xml.sql");
checar("banco confere o DV da chave", m.includes("NOT public.cp__chave_nfe_valida(v_chave)"), true);
checar("origem XML gravada", m.includes("VALUES (v_empresa, v_forn, v_origem, v_tipo, v_uid, v_uid, v_total)"), true);
checar("cliente comum nao vira fornecedor pela importacao", m.includes("Cadastro de cliente não vira fornecedor pela importação"), true);
checar("CNPJ com mais de um cadastro recusa", m.includes("Resolva a duplicidade no cadastro antes de importar"), true);
checar("RPC nova sem anon/PUBLIC", m.includes("REVOKE ALL ON FUNCTION public.cp_fornecedor_garantir(jsonb) FROM PUBLIC, anon;"), true);
const form = ler("src/features/contas-a-pagar/TituloFormPage.tsx");
checar("importado: so Salvar rascunho (sem Enviar)", /\{!importado && \(\s*<button[\s\S]{0,120}?salvar\("AGUARDANDO_APROVACAO"\)/.test(form), true);
checar("XML vira anexo tipo XML depois de salvar", form.includes('enviarAnexo(r.tituloId, arquivoXml, "XML"'), true);
checar("botao Escolher XML (seletor do navegador escondido)", form.includes("Escolher XML") && /type="file"[\s\S]{0,80}className="hidden"/.test(form), true);
checar("arrastar e soltar no quadro", form.includes("onDrop=") && form.includes("e.dataTransfer.files"), true);
checar("campo da chave le com Enter (leitor de codigo de barras)", /e\.key === "Enter"[\s\S]{0,80}lerChave\(\)/.test(form), true);
const servico = ler("src/features/contas-a-pagar/services/importar-xml.service.ts");
checar("chave sem cadastro nao cria nada (pede o XML)", /cadastros\.length === 0\)[\s\S]{0,80}semCadastro: true/.test(servico), true);
checar("chave usa a mesma regra de fornecedor (cp_fornecedor_garantir)", (servico.match(/rpc\("cp_fornecedor_garantir"/g) ?? []).length, 2);
checar("nao chama Focus nem SEFAZ (sem fetch, URL ou rota de fiscal)", /fetch\(|https?:\/\/|focusnfe\.com|\/api\/(fiscal|nfe)/i.test(servico + leitor), false);

console.log(falhas === 0 ? "\nTUDO OK (Contas a Pagar P5)" : `\n${falhas} FALHA(S)`);
process.exitCode = falhas === 0 ? 0 : 1;
