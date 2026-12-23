/**
 * Contas a Pagar, etapa 2 - notas de fornecedor recebidas pela Focus, automação de hora em hora
 * (11/12/2026).
 *
 *   node --experimental-strip-types --import ./scripts/testes/_alias-hook.mjs \
 *        scripts/testes/cp-nfe-recebidas.test.mts
 *
 * O QUE PROVA: CFOP de compra x devolução/remessa/conserto/bonificação; nota completa só vira título com
 * duplicata e CFOP de compra; título automático com os campos da P5; XML resumo x completo; leitor da
 * P5 lê os CFOPs; e, pela fonte: tabelas com RLS só leitura e auditoria, marca da automação só com
 * service_role, RPCs da rodada só para service_role, ciência só "ciencia" e só em dois lugares (rodada e
 * aceite), simulação e "Ler chave" sem POST, rota da rodada com segredo, tudo nasce desligado.
 * Sem rede e sem banco.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { lerNfeXml, type NfeLida } from "../../src/features/contas-a-pagar/lib/nfe-xml.ts";
import {
  analisarNotaParaTitulo,
  autorizacaoDoXml,
  cfopEhCompra,
  decisaoVisivel,
  empresaNaAutomacao,
  descricaoCfop,
  MOTIVO_ANTERIOR_AUTOMACAO,
  montarTituloAutomatico,
  prazoDaCiencia,
  precisaDaAutorizacao,
  textoDiasRestantes,
  TOKEN_FOCUS_POR_CNPJ,
  xmlCompleto
} from "../../src/features/contas-a-pagar/lib/nfe-recebidas.ts";

let falhas = 0;
function checar(nome: string, real: unknown, esperado: unknown) {
  const ok = JSON.stringify(real) === JSON.stringify(esperado);
  if (!ok) {
    falhas += 1;
    console.log(`FALHOU  ${nome}\n  esperado: ${JSON.stringify(esperado)}\n  real:     ${JSON.stringify(real)}`);
  } else console.log(`ok      ${nome}`);
}

checar("5102 e 6102 são compra", [cfopEhCompra("5102"), cfopEhCompra("6102")], [true, true]);
checar("5405 (ST) e 5933 (com serviço) são compra", [cfopEhCompra("5405"), cfopEhCompra("5933")], [true, true]);
checar("devolução, remessa, conserto e bonificação não são", ["5202", "6202", "5915", "5916", "5910", "5949", "5152"].map(cfopEhCompra), [false, false, false, false, false, false, false]);
checar("CFOP de entrada (1xxx) não é", cfopEhCompra("1102"), false);
checar("descrição: bonificação", descricaoCfop("5910").startsWith("bonificação"), true);
checar("descrição: conserto", descricaoCfop("6915"), "remessa ou retorno de conserto");

const base: NfeLida = {
  chave: "33261204187580000803550010000360901593129669", modelo: "55", numero: "36090", serie: "1", emissao: "2026-12-10",
  emitente: { documento: "04187580000803", nome: "VS SUPRIMENTOS", fantasia: "", ie: "", telefone: "",
    endereco: { logradouro: "", numero: "", complemento: "", bairro: "", cidade: "", uf: "RJ", cep: "" } },
  destinatario: { documento: "14152597000102", nome: "IDEAL" }, valorNota: 553.89,
  duplicatas: [{ numero: "001", vencimento: "2027-01-07", valor: 276.94 }, { numero: "002", vencimento: "2027-01-21", valor: 276.95 }],
  protocoloStatus: "100", cfops: ["6102"]
};
checar("compra com duplicata vira título", analisarNotaParaTitulo(base), { ok: true });
checar("sem duplicata vai para o quadro", analisarNotaParaTitulo({ ...base, duplicatas: [] }).ok, false);
const remessa = analisarNotaParaTitulo({ ...base, cfops: ["6102", "6915"] });
checar("item de conserto vai para o quadro, com o CFOP no motivo", !remessa.ok && remessa.motivo.includes("6915"), true);
const t = montarTituloAutomatico(base, null);
checar("título automático: total, parcelas e forma", [t.dados.valor_total, t.parcelas, t.dados.forma_pagamento, t.dados.tipo_documento],
  ["553.89", [{ vencimento: "2027-01-07", valor: "276.94" }, { vencimento: "2027-01-21", valor: "276.95" }], "BOLETO", "NFE"]);
checar("título automático: competência e descrição", [t.dados.competencia, t.dados.descricao], ["2026-12", "NF-e 36090/1 de VS SUPRIMENTOS"]);

const resumo = '<?xml version="1.0"?><resNFe versao="1.01"><chNFe>1</chNFe></resNFe>';
const completo = '<nfeProc><NFe><infNFe Id="NFe1"><det nItem="1"><prod><cProd>F9470</cProd><xProd>SUPORTE GUIA DA MIDIA F9470</xProd><CFOP>6102</CFOP><uCom>UN</uCom><qCom>3.0000</qCom><vUnCom>184.6300000000</vUnCom><vProd>553.89</vProd></prod></det></infNFe></NFe></nfeProc>';
checar("resNFe não é completo", xmlCompleto(resumo), false);
checar("nfeProc é completo", xmlCompleto(completo), true);

// Leitor da P5 lê os CFOPs (sem confundir det com detPag).
const xmlTeste = `<nfeProc><NFe><infNFe Id="NFe${base.chave}" versao="4.00"><ide><mod>55</mod><serie>1</serie><nNF>36090</nNF><dhEmi>2026-12-10T15:57:29-03:00</dhEmi></ide>
<emit><CNPJ>04187580000803</CNPJ><xNome>VS</xNome><enderEmit><UF>RJ</UF></enderEmit></emit><dest><CNPJ>14152597000102</CNPJ></dest>
<det nItem="1"><prod><cProd>F9470</cProd><xProd>SUPORTE GUIA DA MIDIA F9470</xProd><CFOP>6102</CFOP><uCom>UN</uCom><qCom>3.0000</qCom><vUnCom>184.6300000000</vUnCom><vProd>553.89</vProd></prod></det><det nItem="2"><prod><CFOP>6910</CFOP></prod></det>
<total><ICMSTot><vNF>553.89</vNF></ICMSTot></total><pag><detPag><tPag>15</tPag></detPag></pag></infNFe></NFe></nfeProc>`;
const lido = lerNfeXml(xmlTeste);
checar("lerNfeXml devolve os CFOPs dos itens", lido.ok ? lido.nfe.cfops : null, ["6102", "6910"]);
checar("lerNfeXml devolve os produtos (descrição, quantidade, valor)", lido.ok ? [lido.nfe.itens.length, lido.nfe.itens[0].descricao, lido.nfe.itens[0].quantidade, lido.nfe.itens[0].unidade, lido.nfe.itens[0].valorUnitario, lido.nfe.itens[0].valorTotal] : null,
  [2, "SUPORTE GUIA DA MIDIA F9470", 3, "UN", 184.63, 553.89]);

const RAIZ = path.resolve(import.meta.dirname, "../..");
const ler = (p: string) => readFileSync(path.join(RAIZ, p), "utf8").replace(/\r\n/g, "\n");
const semComentario = (s: string) => s.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
const sql = semComentario(ler("supabase/migrations/20261211b_cp_nfe_recebidas.sql"));

for (const tab of ["cp_nfe_automacao", "cp_nfe_recebidas"]) {
  checar(`${tab} com RLS`, sql.includes(`ALTER TABLE public.${tab} ENABLE ROW LEVEL SECURITY;`), true);
  checar(`${tab}: só política de leitura`, (sql.match(new RegExp(`CREATE POLICY[^;]*ON public\\.${tab}\\s[^;]*;`, "g")) ?? []).map((p) => /FOR SELECT/.test(p)), [true]);
  checar(`${tab} auditada`, sql.includes(`trg_audit_${tab}`), true);
}
checar("nasce desligada (sem INSERT de linha ligada)", /INSERT INTO public\.cp_nfe_automacao[^;]*true/.test(sql), false);
checar("marca da automação exige service_role e nenhum usuário", /auth\.uid\(\) is null\s+and coalesce\(auth\.role\(\), ''\) = 'service_role'\s+and coalesce\(current_setting\('cp\.automacao_nfe', true\), ''\) = 'on'/.test(sql), true);
checar("origem AUTOMATICA só com a marca", sql.includes("= 'AUTOMATICA' AND public.cp__automacao_nfe() THEN 'AUTOMATICA'"), true);
for (const f of ["cp_nfe_rodada_iniciar(bigint)", "cp_nfe_rodada_registrar(bigint, jsonb, bigint)", "cp_nfe_pendentes(bigint)",
  "cp_nfe_ciencia_resultado(bigint, boolean, text, text)", "cp_nfe_titulo_automatico(bigint, jsonb, jsonb, jsonb)", "cp_nfe_anexo_automatico(bigint, text, text, bigint)"]) {
  checar(`${f} só service_role`, sql.includes(`REVOKE ALL ON FUNCTION public.${f} FROM PUBLIC, anon, authenticated;`) && sql.includes(`GRANT EXECUTE ON FUNCTION public.${f} TO service_role;`), true);
}
checar("ligar/desligar exige admin", /cp_nfe_automacao_definir[\s\S]*?cp__exigir_permissao\('contas_pagar\.admin'\)/.test(sql), true);
checar("aceitar e ignorar exigem lançar", /cp_nfe_recebida_aceitar[\s\S]*?'contas_pagar\.lancar'/.test(sql) && /cp_nfe_recebida_ignorar[\s\S]*?'contas_pagar\.lancar'/.test(sql), true);
checar("ciência automática só para fornecedor conhecido e emitida depois da ligação", sql.includes("'decisao', 'CIENCIA'") && sql.includes("Emitida antes de a automação ser ligada"), true);
checar("já lançada vira IMPORTADA sem erro", sql.includes("'decisao', 'JA_LANCADA'") && sql.includes("Lançada à mão no título nº"), true);
checar("título automático nasce aguardando aprovação", sql.includes("'situacao', 'AGUARDANDO_APROVACAO', 'origem', 'AUTOMATICA'"), true);
checar("banco não chama a Focus", /net\.http_|http_post|focusnfe/.test(sql), false);

const focus = ler("src/features/contas-a-pagar/lib/focus-recebidas.server.ts");
checar("ciência: só tipo ciencia", focus.includes('JSON.stringify({ tipo: "ciencia" })') && !/confirmacao|desconhecimento|nao_realizada/.test(focus.replace(/\/\*\*[\s\S]*?\*\//g, "")), true);
checar("um único POST na Focus (o da ciência)", (focus.match(/method: "POST"/g) ?? []).length, 1);
const usos = ["src/features/contas-a-pagar/lib/nfe-rodada.server.ts", "src/app/api/contas-a-pagar/nfe-recebidas/[id]/aceitar/route.ts",
  "src/app/api/contas-a-pagar/nfe-recebidas/simular/route.ts", "src/app/api/contas-a-pagar/nfe-recebidas/chave/route.ts",
  "src/app/api/contas-a-pagar/nfe-recebidas/[id]/xml/route.ts", "src/app/api/contas-a-pagar/nfe-recebidas/status/route.ts",
  "src/app/api/contas-a-pagar/nfe-recebidas/[id]/ciencia/route.ts", "src/app/api/contas-a-pagar/nfe-recebidas/[id]/detalhe/route.ts",
  "src/app/api/contas-a-pagar/nfe-recebidas/[id]/danfe/route.ts", "src/app/api/contas-a-pagar/nfe-recebidas/prazos/route.ts"].map((p) => ler(p).includes("registrarCiencia("));
checar("ciência só na rodada, no aceite e no Ver nota completa (não na simulação, chave, XML, status, detalhe, DANFE, prazos)", usos, [true, true, false, false, false, false, true, false, false, false]);
// 14/12: Ver nota completa = ciência de UMA nota do quadro, sem gravar no banco e sem importar.
const rotaCiencia = ler("src/app/api/contas-a-pagar/nfe-recebidas/[id]/ciencia/route.ts");
checar("Ver nota completa: só nota do quadro, não repete ciência, não importa; no banco só o motivo da recusa",
  rotaCiencia.includes('nota.estado !== "NO_QUADRO"') && rotaCiencia.includes("if (completa || atual.nota.manifestacao_destinatario)") && JSON.stringify(rotaCiencia.match(/rpc\("[a-z_]+"/g)) === '["rpc(\\"cp_nfe_registrar_erro\\""]' && !/cp_nfe_titulo_automatico|importar/i.test(rotaCiencia.replace(/\/\*\*[\s\S]*?\*\//g, "")), true);
const rotaDetalhe = ler("src/app/api/contas-a-pagar/nfe-recebidas/[id]/detalhe/route.ts");
checar("detalhe só lê (Focus GET e a consulta da Receita do cadastro)", rotaDetalhe.includes("consultarReceitaCnpj(") && !/\.rpc\(|method: "POST"/.test(rotaDetalhe), true);
const quadroNovo = ler("src/features/contas-a-pagar/components/NotasRecebidasQuadro.tsx");
checar("quadro: Lançar esta nota, etapas 1 e 2, Importar e DANFE; sem Aceitar nem Ver nota completa",
  ["Lançar esta nota", "1. Ciência registrada, aguardando a nota completa (cerca de 1 hora)", "2. Nota completa: confira e clique em Importar", ">Importar<", "Abrir o DANFE"].every((t) => quadroNovo.includes(t))
    && !quadroNovo.includes("aceitarNota(") && !quadroNovo.includes("> Ver nota completa"), true);
// 14/12: o botão Lançar esta nota continua chamando a mesma ciência de uma nota só.
checar("Lançar esta nota chama verNotaCompleta(n.id), uma nota", /onClick=\{\(\) => verCompleta\(n\)\}[\s\S]{0,300}Lançar esta nota/.test(quadroNovo) && quadroNovo.includes("await verNotaCompleta(n.id)"), true);
const listaPagina = ler("src/features/contas-a-pagar/ContasPagarListaPage.tsx");
checar("lista: Aprovar na linha pela mesma RPC (cp_titulo_decidir) e faixa que filtra",
  listaPagina.includes('decidirTitulo(tituloId, "APROVADO", "")') && listaPagina.includes("Mostrar só esses"), true);
const servicoTitulos = ler("src/features/contas-a-pagar/services/titulos.service.ts");
checar("card Aguardando aprovação conta títulos", servicoTitulos.includes('from("cp_titulos").select("id", { count: "exact", head: true }).eq("situacao", "AGUARDANDO_APROVACAO")'), true);
const rodadaLib = ler("src/features/contas-a-pagar/lib/nfe-rodada.server.ts");
const simulacao = rodadaLib.slice(rodadaLib.indexOf("export async function simularRodada"));
checar("simulação não registra ciência nem cria título", /registrarCiencia|cp_nfe_titulo_automatico|cp_nfe_rodada_registrar/.test(simulacao), false);
const rotaRodada = ler("src/app/api/contas-a-pagar/nfe-recebidas/rodada/route.ts");
checar("rota da rodada exige o segredo (503 sem, 401 errado)", rotaRodada.includes("CP_NFE_RODADA_SEGREDO") && rotaRodada.includes("status: 503") && rotaRodada.includes("status: 401"), true);
checar("rodada só para empresas ligadas", rodadaLib.includes('.eq("ativo", true)'), true);
checar("token nunca logado", /console\.(log|error)\([^)]*token/i.test(rodadaLib + focus + rotaRodada), false);

// Revisão de 11/12/2026: emitidas antes da ligação ficam no filtro "Anteriores à automação".
checar("motivo do banco começa com a constante do filtro", sql.includes(`'motivo', '${MOTIVO_ANTERIOR_AUTOMACAO} ('`), true);
checar("simulação mostra anterior como filtro", [decisaoVisivel("QUADRO", `${MOTIVO_ANTERIOR_AUTOMACAO} (11/12/2026).`), decisaoVisivel("QUADRO", "Fornecedor sem cadastro no Vibe.")], ["ANTERIOR", "QUADRO"]);
const servicoTela = ler("src/features/contas-a-pagar/services/nfe-recebidas.service.ts");
checar("quadro principal exclui as anteriores e elas têm consulta própria", servicoTela.includes('.not("motivo", "like", padrao)') && servicoTela.includes('.like("motivo", padrao)'), true);
const quadroTela = ler("src/features/contas-a-pagar/components/NotasRecebidasQuadro.tsx");
checar("contagem do quadro sem as anteriores e botão do filtro", quadroTela.includes("Notas recebidas ({qtdPrincipal})") && quadroTela.includes("Anteriores à automação ({qtdAnteriores})"), true);

// DSEG IMPRESSOS (Lisiton) fora da automação: só Ideal Gráfica, Ideal Birô e E3 Brindes (11/12/2026).
checar("empresas da automação", ["14152597000102", "33413131000150", "28699310000165", "41944974000100", "41.944.974/0001-00"].map(empresaNaAutomacao), [true, true, true, false, false]);
checar("nenhum token da DSEG", /DSEG|41944974000100/i.test(JSON.stringify(TOKEN_FOCUS_POR_CNPJ)), false);
checar("rodada filtra pelas empresas da automação", rodadaLib.includes("filter((x) => empresaNaAutomacao("), true);
checar("simulação recusa empresa fora", rodadaLib.includes("if (!empresaNaAutomacao(empresa.cnpj))"), true);
checar("Configurações e status mostram só as da automação",
  ler("src/features/contas-a-pagar/components/AutomacaoNfeCard.tsx").includes("e.filter((x) => empresaNaAutomacao(x.cnpj))") &&
  ler("src/app/api/contas-a-pagar/nfe-recebidas/status/route.ts").includes("filter((e) => empresaNaAutomacao("), true);
checar("Ler chave não consulta a Focus para empresa fora", ler("src/app/api/contas-a-pagar/nfe-recebidas/chave/route.ts").includes("FORA_DA_AUTOMACAO"), true);

const form = ler("src/features/contas-a-pagar/TituloFormPage.tsx");
checar("Ler chave procura na Focus", form.includes("procurarChaveNaFocus("), true);
checar("nota já lançada mostra o link do título", form.includes("Abrir o título"), true);
checar("mensagem de duplicidade da P5", ler("src/features/contas-a-pagar/services/importar-xml.service.ts").includes("Esta nota já está lançada no título ${data.id}."), true);

// 23/12/2026 (relato 12): prazo de 10 dias da ciência, contado da autorização.
const tecnia = "2026-11-30T14:00:56-03:00";
const em = (iso: string) => Date.parse(iso);
checar("NF 16298: prazo acabou em 10/12 às 14:00", [prazoDaCiencia(tecnia, em("2026-12-10T14:00:55-03:00"))?.encerrado, prazoDaCiencia(tecnia, em("2026-12-10T14:00:56-03:00"))?.encerrado], [false, true]);
checar("limite do prazo", prazoDaCiencia(tecnia, em("2026-12-01T00:00:00-03:00"))?.limite, "2026-12-10T17:00:56.000Z");
checar("dias restantes", ["2026-12-01T14:00:56-03:00", "2026-12-09T10:00:00-03:00", "2026-12-10T10:00:00-03:00"].map((d) => textoDiasRestantes(prazoDaCiencia(tecnia, em(d))!)), ["faltam 9 dias", "falta 1 dia", "falta menos de 1 dia"]);
checar("sem data não encerra", [prazoDaCiencia(null), prazoDaCiencia("x")], [null, null]);
checar("autorização do resumo e do XML completo", [autorizacaoDoXml(`<resNFe><dhRecbto>${tecnia}</dhRecbto></resNFe>`), autorizacaoDoXml(`<n:nfeProc><n:dhRecbto>${tecnia}</n:dhRecbto></n:nfeProc>`), autorizacaoDoXml("<resNFe/>")], [tecnia, tecnia, null]);
checar("autorização só é lida quando pode mudar o prazo", [precisaDaAutorizacao("2026-12-12T00:00:00-03:00", em("2026-12-23T12:00:00-03:00")), precisaDaAutorizacao(tecnia, em("2026-12-23T12:00:00-03:00"))], [true, false]);

// Resposta da Focus para a ciência, com fetch falso: recusa nunca vira sucesso.
const { registrarCiencia } = await import("../../src/features/contas-a-pagar/lib/focus-recebidas.server.ts");
const fetchReal = globalThis.fetch;
const responder = async (status: number, corpo: unknown) => {
  globalThis.fetch = (async () => new Response(JSON.stringify(corpo), { status })) as typeof fetch;
  try {
    const c = await registrarCiencia("x", "1".repeat(44));
    return [c.ok, c.ok ? undefined : Boolean(c.foraDoPrazo)];
  } finally {
    globalThis.fetch = fetchReal;
  }
};
checar("Sefaz 135 registra", await responder(200, { status: "evento_registrado", status_sefaz: "135", protocolo: "1" }), [true, null].map((x) => x ?? undefined));
checar("Sefaz 573 (já existia) conta como feita", (await responder(200, { status_sefaz: "573" }))[0], true);
checar("Sefaz 596 é recusa fora do prazo, mesmo com HTTP 200", await responder(200, { status: "evento_registrado", status_sefaz: "596", mensagem_sefaz: "Rejeicao: Evento apresentado fora do prazo" }), [false, true]);
checar("outra recusa não é prazo", await responder(422, { status_sefaz: "999", mensagem_sefaz: "Erro" }), [false, false]);

checar("rota da ciência confere o prazo antes do evento", rotaCiencia.indexOf("if (prazo?.encerrado)") > 0 && rotaCiencia.indexOf("if (prazo?.encerrado)") < rotaCiencia.indexOf("c = await registrarCiencia("), true);
checar("prazos só lê", /\.rpc\(|registrarCiencia|method: "POST"|\.update\(|\.insert\(/.test(ler("src/app/api/contas-a-pagar/nfe-recebidas/prazos/route.ts")), false);
checar("quadro: prazo encerrado troca o botão por Copiar chave e Importar XML", quadroNovo.includes("{MENSAGEM_PRAZO_ENCERRADO}") && quadroNovo.indexOf(") : encerrado ? (") > 0 && quadroNovo.indexOf(") : encerrado ? (") < quadroNovo.indexOf("onClick={() => verCompleta(n)}") && [">Importar XML<", "Copiar chave", "/contas-a-pagar/novo?xml="].every((t) => quadroNovo.includes(t)), true);
checar("recusa vai para a linha", quadroNovo.includes("setRecusas((x) => ({ ...x, [n.id]:") && quadroNovo.includes("const erroDaNota = recusa?.erro ?? n.ultimo_erro"), true);
checar("Importar XML confere a chave antes do fornecedor", (() => { const s = ler("src/features/contas-a-pagar/services/importar-xml.service.ts"); const f = s.slice(s.indexOf("export async function importarXmlNfe")); return f.indexOf("nfe.chave !== chaveEsperada") > 0 && f.indexOf("nfe.chave !== chaveEsperada") < f.indexOf("cp_fornecedor_garantir"); })(), true);

if (falhas) {
  console.log(`\n${falhas} falha(s)`);
  process.exit(1);
}
console.log("\nTudo certo.");
