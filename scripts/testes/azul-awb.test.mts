/**
 * Regras puras da AWB da Azul (09/10/2026).
 *
 *   node --experimental-strip-types --import ./scripts/testes/_alias-hook.mjs \
 *        scripts/testes/azul-awb.test.mts
 *
 * O QUE PROVA: natureza generica recusada (com e sem acento/caixa), soma minima
 * de 45 cm por volume, quantidade inteira, peso inicial por volume e a tabela
 * de quando o botao habilita. Sem rede e sem banco.
 */
import {
  avisosBaseRetirada,
  decidirRastreioAwb,
  estadoBotaoAzul,
  extrairAwb,
  lerEtiquetaAzul,
  TAXA_COLETA_AZUL,
  TIPO_ENTREGA_AZUL,
  volumesParaGravar,
  pesoInicialPorVolume,
  validarNaturezaProduto,
  validarVolumes
} from "../../src/features/expedicao/lib/azul-awb.ts";

let falhas = 0;
function checar(nome: string, real: unknown, esperado: unknown) {
  const ok = JSON.stringify(real) === JSON.stringify(esperado);
  if (!ok) {
    falhas += 1;
    console.log(`FALHOU  ${nome}\n  esperado: ${JSON.stringify(esperado)}\n  real:     ${JSON.stringify(real)}`);
  } else console.log(`ok      ${nome}`);
}
const recusa = (v: string | null) => v !== null;

checar("PEÇAS recusado", recusa(validarNaturezaProduto("PEÇAS")), true);
checar("pecas minusculo recusado", recusa(validarNaturezaProduto(" pecas ")), true);
checar("Amostras recusado", recusa(validarNaturezaProduto("Amostras")), true);
checar("BRINDES recusado", recusa(validarNaturezaProduto("BRINDES")), true);
checar("vazio recusado", recusa(validarNaturezaProduto("")), true);
checar("descricao especifica passa", validarNaturezaProduto("Etiquetas adesivas impressas"), null);
checar("peças de reposição passa (nao e so PEÇAS)", validarNaturezaProduto("Peças de reposição de impressora"), null);

const ok = { altura: 15, largura: 15, comprimento: 15, pesoKg: 2, quantidade: 1 };
checar("45 cm exatos passa", validarVolumes([ok]), null);
checar("44 cm recusa", recusa(validarVolumes([{ ...ok, comprimento: 14 }])), true);
checar("segundo volume curto recusa", recusa(validarVolumes([ok, { ...ok, altura: 1, largura: 1, comprimento: 1 }])), true);
checar("dimensao vazia (NaN) recusa", recusa(validarVolumes([{ ...ok, altura: Number("") }])), true);
checar("peso zero recusa", recusa(validarVolumes([{ ...ok, pesoKg: 0 }])), true);
checar("quantidade fracionada recusa", recusa(validarVolumes([{ ...ok, quantidade: 1.5 }])), true);
checar("sem volumes recusa", recusa(validarVolumes([])), true);

checar("peso inicial 51,25 / 4", pesoInicialPorVolume(51.25, 4), 12.813);
checar("peso inicial sem peso", pesoInicialPorVolume(null, 4), null);
checar("peso inicial sem volumes = 1", pesoInicialPorVolume(3, null), 3);

const base = {
  transportadoraAzul: true,
  modalidade: "CIF",
  nfAutorizada: true,
  podeOperar: true,
  azulAwb: null,
  azulStatus: null,
  temExpedicao: true
};
checar("CIF + NF + sem AWB habilita", estadoBotaoAzul(base).habilitado, true);
checar("FOB desabilita com motivo", [estadoBotaoAzul({ ...base, modalidade: "FOB" }).habilitado, recusa(estadoBotaoAzul({ ...base, modalidade: "FOB" }).motivo)], [false, true]);
checar("sem NF-e desabilita", estadoBotaoAzul({ ...base, nfAutorizada: false }).habilitado, false);
checar("com AWB mostra o numero", estadoBotaoAzul({ ...base, azulAwb: "123" }), { visivel: true, habilitado: false, motivo: "AWB Azul 123", awb: "123" });
checar("emitindo desabilita", estadoBotaoAzul({ ...base, azulStatus: "EMITINDO" }).habilitado, false);
checar("incerta desabilita", estadoBotaoAzul({ ...base, azulStatus: "INCERTA" }).habilitado, false);
checar("outra transportadora nao mostra", estadoBotaoAzul({ ...base, transportadoraAzul: false }).visivel, false);

// Leitura do numero da AWB na resposta (09/12/2026): formato ainda nao visto.
checar("AWB em texto", extrairAwb(" 12345678 "), "12345678");
checar("AWB numerica", extrairAwb(12345678), "12345678");
checar("AWB em objeto com campo Awb", extrairAwb({ Awb: "AB-123456" }), "AB-123456");
checar("objeto sem campo conhecido vira null (INCERTA)", extrairAwb({ Id: 9, Status: "OK" }), null);
checar("lista vira null", extrairAwb(["123456"]), null);
checar("texto com espaco vira null", extrairAwb("AWB emitida"), null);
checar("vazio vira null", extrairAwb(""), null);

// Regra da Ideal (09/12/2026): sem coleta e sem entrega.
checar("entrega fixa em Aeroporto (retira na base)", TIPO_ENTREGA_AZUL, "Aeroporto");
checar("taxa de coleta desligada", TAXA_COLETA_AZUL, false);

// Medidas gravadas com a AWB.
checar(
  "medidas gravadas na ordem, em cm e kg",
  volumesParaGravar([
    { altura: 15, largura: 25, comprimento: 30, pesoKg: 4.855, quantidade: 1 },
    { altura: 10, largura: 20, comprimento: 40, pesoKg: 2, quantidade: 3 }
  ]),
  [
    { item: 1, comprimento_cm: 30, largura_cm: 25, altura_cm: 15, peso_kg: 4.855, quantidade: 1 },
    { item: 2, comprimento_cm: 40, largura_cm: 20, altura_cm: 10, peso_kg: 2, quantidade: 3 }
  ]
);
checar("volume sem comprimento recusado", recusa(validarVolumes([{ altura: 20, largura: 20, comprimento: 0, pesoKg: 1, quantidade: 1 }])), true);

// AWB como rastreio: nunca apaga conhecimento digitado.
checar("rastreio vazio grava a AWB", decidirRastreioAwb(null, "12345678"), "gravar");
checar("rastreio em branco grava a AWB", decidirRastreioAwb("   ", "12345678"), "gravar");
checar("rastreio igual a AWB nao regrava", decidirRastreioAwb(" 12345678", "12345678"), "igual");
checar("conhecimento digitado e mantido", decidirRastreioAwb("CTE-998", "12345678"), "manter");

// Etiqueta: PDF, ZPL, link ou desconhecido (formato so aparece em producao).
const PDF64 = "JVBERi0xLjQKJcfsj6IK";
const ZPL = "^XA^FO50,50^FDAWB 123^FS^XZ";
const ZPL64 = Buffer.from(ZPL, "latin1").toString("base64");
checar("PDF em base64 puro", lerEtiquetaAzul(PDF64), { formato: "pdf", base64: [PDF64] });
checar("PDF com prefixo data:", lerEtiquetaAzul(`data:application/pdf;base64,${PDF64}`), { formato: "pdf", base64: [PDF64] });
checar("PDF dentro de objeto", lerEtiquetaAzul({ Etiqueta: PDF64, Awb: "123" }), { formato: "pdf", base64: [PDF64] });
checar("varios PDFs (um por volume)", lerEtiquetaAzul([PDF64, PDF64]), { formato: "pdf", base64: [PDF64, PDF64] });
checar("ZPL em texto", lerEtiquetaAzul(ZPL), { formato: "zpl", texto: ZPL });
checar("ZPL em base64", lerEtiquetaAzul(ZPL64), { formato: "zpl", texto: ZPL });
checar("ZPL dentro de objeto", lerEtiquetaAzul({ Zpl: ZPL }), { formato: "zpl", texto: ZPL });
checar("link https", lerEtiquetaAzul("https://exemplo.azul/etiqueta/1.pdf"), { formato: "url", url: "https://exemplo.azul/etiqueta/1.pdf" });
checar("javascript: nao vira link", lerEtiquetaAzul("javascript:alert(1)").formato, "desconhecido");
checar("objeto sem arquivo e desconhecido", lerEtiquetaAzul({ Status: "OK" }).formato, "desconhecido");
checar("nulo e desconhecido", lerEtiquetaAzul(null).formato, "desconhecido");

// Base de retirada.
const rvd = { base: "RVD", nome: "RVD - RIO VERDE/GO", cidade: "Rio Verde", uf: "GO", elegivel: true };
checar("base na cidade de destino: sem aviso", avisosBaseRetirada(rvd, { cidade: "RIO VERDE", uf: "go" }), []);
checar("acento e caixa nao geram aviso", avisosBaseRetirada({ ...rvd, cidade: "São Paulo", uf: "SP" }, { cidade: "SAO PAULO", uf: "SP" }), []);
checar("base em outra cidade avisa", avisosBaseRetirada(rvd, { cidade: "Jataí", uf: "GO" }).length, 1);
checar("base nao elegivel avisa", avisosBaseRetirada({ ...rvd, elegivel: false }, { cidade: "Rio Verde", uf: "GO" }).length, 1);
checar("base fora da tabela nao avisa", avisosBaseRetirada({ ...rvd, elegivel: null }, { cidade: "Rio Verde", uf: "GO" }), []);
checar("sem base pede a sigla", avisosBaseRetirada(null, { cidade: "Rio Verde", uf: "GO" }).length, 1);

console.log(falhas === 0 ? "\nTUDO OK" : `\n${falhas} FALHA(S)`);
process.exitCode = falhas === 0 ? 0 : 1;

// ---------------------------------------------------------------------------
// AWB dentro do Despachar (09/12/2026): quando a secao aparece e qual etiqueta sai.
// ---------------------------------------------------------------------------
const { despachoEhAzul, ID_TRANSPORTADORA_AZUL } = await import("../../src/features/expedicao/lib/azul-awb.ts");
const azulBase = { modalidade: "CIF", tipoFrete: "TRANSPORTADORA", idTransportadoraCliente: 808, retiradaNoBalcao: false };
checar("cadastro da Azul e o 70362 (09/12/2026)", ID_TRANSPORTADORA_AZUL, 70362);
checar("CIF + transportadora + 70362 mostra a secao", despachoEhAzul({ ...azulBase, idTransportadoraCliente: 70362 }), true);
checar("CIF + transportadora + 808 mostra a secao", despachoEhAzul(azulBase), true);
checar("FOB nao mostra", despachoEhAzul({ ...azulBase, modalidade: "FOB" }), false);
checar("Correios nao mostra", despachoEhAzul({ ...azulBase, tipoFrete: "CORREIOS" }), false);
checar("outra transportadora nao mostra", despachoEhAzul({ ...azulBase, idTransportadoraCliente: 120006 }), false);
checar("retirada no balcao nao mostra", despachoEhAzul({ ...azulBase, retiradaNoBalcao: true }), false);
checar("sem transportadora nao mostra", despachoEhAzul({ ...azulBase, idTransportadoraCliente: null }), false);

const { etiquetaDoPedido } = await import("../../src/features/expedicao/lib/etiqueta-do-pedido.ts");
const ent = {
  idInt: 1,
  modalidadeFrete: "CIF" as const,
  tipoFrete: "TRANSPORTADORA" as const,
  volumes: 1,
  correiosIdPrepostagem: null,
  prepostagemCanceladaEm: null
};
const resumo = (a: ReturnType<typeof etiquetaDoPedido>) => [a.modelo, a.label, a.bloqueada];
checar("Azul com AWB: Etiqueta Azul", resumo(etiquetaDoPedido({ ...ent, azulAwb: "12345678" })), ["AZUL", "Etiqueta Azul", false]);
checar("Azul sem AWB: 10x15 de sempre, sem travar", resumo(etiquetaDoPedido({ ...ent, azulAwb: null })), ["10X15", "Gerar etiqueta 10x15", false]);
checar("sem o campo azulAwb: igual a antes", resumo(etiquetaDoPedido(ent)), ["10X15", "Gerar etiqueta 10x15", false]);
checar("Correios sem prepostagem: igual a antes", resumo(etiquetaDoPedido({ ...ent, tipoFrete: "CORREIOS", azulAwb: "999" })), ["CORREIOS", "Etiqueta Correios — gere a prepostagem", true]);
checar("Correios com prepostagem: igual a antes", resumo(etiquetaDoPedido({ ...ent, tipoFrete: "CORREIOS", correiosIdPrepostagem: "X1" })), ["CORREIOS", "Etiqueta Correios (oficial)", false]);
checar("retirada: igual a antes, mesmo com AWB", resumo(etiquetaDoPedido({ ...ent, modalidadeFrete: "RETIRA", azulAwb: "999" })), ["RETIRADA", "Etiqueta de retirada", false]);

// Natureza padrao (09/12/2026): Papelaria, aceita pela validacao.
const { NATUREZA_PADRAO_AZUL } = await import("../../src/features/expedicao/lib/azul-awb.ts");
checar("natureza padrao e Papelaria", NATUREZA_PADRAO_AZUL, "Papelaria");
checar("Papelaria passa na validacao", validarNaturezaProduto(NATUREZA_PADRAO_AZUL), null);

// Empresas liberadas (09/12/2026): so a Ideal (1). Birô (2) e E3 (3) recusadas na tela e na rota.
const az = await import("../../src/features/expedicao/lib/azul-awb.ts");
checar("lista de liberadas e [1]", az.EMPRESAS_AZUL_LIBERADAS, [1]);
for (const [texto, id] of [
  ["IDEAL GRÁFICA EXPRESSA EIRELI", 1],
  ["Ideal Grafica", 1],
  ["IDEAL BIRÔ SERV. GRAFICOS", 2],
  ["Ideal Biro", 2],
  ["E3 BRINDES LTDA", 3],
  ["E3 Brindes", 3]
] as const) {
  checar(`empresa do texto "${texto}" = ${id}`, az.empresaDoPedidoAzul(texto), id);
}
checar("empresa 1 liberada", az.empresaLiberadaParaAzul(1), true);
checar("empresa 2 recusada", az.empresaLiberadaParaAzul(2), false);
checar("empresa 3 recusada", az.empresaLiberadaParaAzul(3), false);
checar("aviso da Biro", az.avisoAzulNaoLiberada(2), "AWB Azul ainda não liberada para Ideal Birô; use a etiqueta 10x15 do Vibe.");
checar("aviso da E3", az.avisoAzulNaoLiberada(3), "AWB Azul ainda não liberada para E3 Brindes; use a etiqueta 10x15 do Vibe.");
// Tela: empresa 1 igual a antes; 2 e 3 so o aviso; despacho que nao e Azul nao mostra nada.
checar("tela: Ideal oferece emitir", az.secaoAzulDoDespacho({ despachoAzul: true, empresaTexto: "IDEAL GRÁFICA EXPRESSA EIRELI" }).secao, "emitir");
checar("tela: Biro so aviso", az.secaoAzulDoDespacho({ despachoAzul: true, empresaTexto: "IDEAL BIRÔ SERV. GRAFICOS" }), {
  secao: "aviso", idEmpresa: 2, aviso: "AWB Azul ainda não liberada para Ideal Birô; use a etiqueta 10x15 do Vibe."
});
checar("tela: E3 so aviso", az.secaoAzulDoDespacho({ despachoAzul: true, empresaTexto: "E3 BRINDES LTDA" }).secao, "aviso");
checar("tela: sem despacho Azul nao mostra", az.secaoAzulDoDespacho({ despachoAzul: false, empresaTexto: "E3 BRINDES LTDA" }).secao, "nenhuma");
// Tela: fora da lista o Despachar passa azulAwb null, e a etiqueta fica na 10x15 mesmo com AWB gravada.
checar("tela: Biro com AWB gravada fica na 10x15", resumo(etiquetaDoPedido({ ...ent, azulAwb: null })), ["10X15", "Gerar etiqueta 10x15", false]);

console.log(falhas === 0 ? "\nTUDO OK (Despachar)" : `\n${falhas} FALHA(S)`);
process.exitCode = falhas === 0 ? 0 : 1;
