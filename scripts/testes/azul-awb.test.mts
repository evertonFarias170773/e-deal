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
  validarPesoDoServico,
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

// ECOMM so ate 30 kg na carga inteira (23/12/2026).
const quilos = (pesoKg: number, quantidade = 1) => [{ ...ok, pesoKg, quantidade }];
checar("ECOMM 30 kg passa", validarPesoDoServico("ECOMM", quilos(30)), null);
checar("ECOMM 2 x 15 kg passa", validarPesoDoServico("ECOMM", quilos(15, 2)), null);
checar("ECOMM 10 x 3 kg quebrado em decimais passa", validarPesoDoServico("ECOMM", [...quilos(0.1, 3), ...quilos(29.7)]), null);
checar(
  "ECOMM 31 kg bloqueia com a mensagem",
  validarPesoDoServico("ECOMM", quilos(31)),
  "O ECOMM da Azul só leva carga de até 30 kg, e esta tem 31 kg. Peça ao comercial para recotar o frete na proposta em outro serviço, como AZUL STANDARD ou AZUL EXPRESSO."
);
checar("ECOMM 30,1 kg bloqueia", recusa(validarPesoDoServico("ECOMM", quilos(30.1))), true);
checar("ECOMM soma dos volumes 2 x 16 kg bloqueia", recusa(validarPesoDoServico("ECOMM", quilos(16, 2))), true);
checar("STANDARD 31 kg passa", validarPesoDoServico("STANDARD", quilos(31)), null);
checar("EXPRESSO 136 kg passa", validarPesoDoServico("EXPRESSO", quilos(136.2)), null);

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
checar(
  "AWB cancelada mostra cancelada e nao repassa a AWB",
  estadoBotaoAzul({ ...base, azulAwb: "02916351", azulStatus: "CANCELADA" }),
  { visivel: true, habilitado: false, motivo: "AWB Azul 02916351 cancelada", awb: null }
);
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
// Servico da AWB = frete escolhido na proposta (decisao do Everton, 21/12/2026).
{
  const azul = await import("../../src/features/expedicao/lib/azul-awb.ts");
  const sv = (t: string | null) => { const r = azul.servicoAzulDaProposta(t); return r.ok ? r.servico : r.codigo; };
  checar("AZUL ECOMM -> ECOMM", sv("AZUL ECOMM"), "ECOMM");
  checar("ECOMM (como a cotacao grava) -> ECOMM", sv("ECOMM"), "ECOMM");
  checar("AZUL ECOM -> ECOMM", sv("AZUL ECOM"), "ECOMM");
  checar("AZUL EXPRESSO -> EXPRESSO", sv("AZUL EXPRESSO"), "EXPRESSO");
  checar("EXPRESSO AZUL CARGO -> EXPRESSO", sv("EXPRESSO AZUL CARGO"), "EXPRESSO");
  checar("Azul Standard -> STANDARD", sv("Azul Standard"), "STANDARD");
  checar("AZUL PREMIUM fora da API", sv("AZUL PREMIUM"), "SERVICO_FORA_DA_API");
  checar("SEDEX sem frete Azul", sv("SEDEX"), "SEM_FRETE_AZUL");
  checar("sem frete", sv(null), "SEM_FRETE_AZUL");
  const premium = azul.servicoAzulDaProposta("AZUL PREMIUM");
  checar("aviso do servico fora da API", premium.ok ? "" : premium.mensagem,
    "O serviço deste pedido (AZUL PREMIUM) não é emitido pela API da Azul. Emita pelo portal da Azul e registre a AWB no Conhecimento.");
  checar("lista de servicos da API", azul.SERVICOS_AZUL, ["ECOMM", "EXPRESSO", "STANDARD"]);
}
// Conhecimento no formato da Expedicao (caso 26790, 21/12/2026).
{
  const azul = await import("../../src/features/expedicao/lib/azul-awb.ts");
  checar("texto do conhecimento com servico", azul.textoConhecimentoAzul("26831210", "expresso"), "AWB: 26831210 AZUL LOGÍSTICA EXPRESSO");
  checar("texto do conhecimento sem servico", azul.textoConhecimentoAzul("577-26831210", null), "AWB: 26831210 AZUL LOGÍSTICA");
  checar("conhecimento no formato da Expedicao conta como igual", decidirRastreioAwb("AWB: 26831210 AZUL LOGÍSTICA EXPRESSO", "26831210"), "igual");
  checar("conhecimento com outra AWB e mantido", decidirRastreioAwb("AWB: 50925173 AZUL LOGÍSTICA EXPRESSO", "02916351"), "manter");
  checar("salvar vazio com AWB EMITIDA devolve a AWB", azul.conhecimentoNoSalvar("", { azulAwb: "26831210", azulStatus: "EMITIDA" }), "AWB: 26831210 AZUL LOGÍSTICA");
  checar("salvar vazio com AWB CANCELADA fica vazio", azul.conhecimentoNoSalvar(" ", { azulAwb: "02916351", azulStatus: "CANCELADA" }), null);
  checar("salvar vazio sem AWB fica vazio", azul.conhecimentoNoSalvar(null, { azulAwb: null, azulStatus: null }), null);
  checar("salvar digitado vale o digitado", azul.conhecimentoNoSalvar(" CTE-1 ", { azulAwb: "26831210", azulStatus: "EMITIDA" }), "CTE-1");
}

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

{
  // 21/12/2026: nome do arquivo e endereco da minuta (caso 26790).
  const { nomeArquivoAzul, awbComPrefixo, linhasDoEnderecoMinuta, enderecoDestinatarioDaNota } = await import("../../src/features/expedicao/lib/azul-awb.ts");
  checar("nome da minuta", nomeArquivoAzul("Minuta", "26831210", 26790), "Minuta Azul - AWB 577-26831210 - Pedido 26790.pdf");
  checar("nome da etiqueta", nomeArquivoAzul("Etiqueta", "577-26831210", 26790), "Etiqueta Azul - AWB 577-26831210 - Pedido 26790.pdf");
  checar("AWB com 11 digitos", awbComPrefixo("57726831210"), "577-26831210");
  const nota = enderecoDestinatarioDaNota({ logradouro_destinatario: "Rua Dois - Quadra 3 - Casa", numero_destinatario: "22", complemento_destinatario: null, bairro_destinatario: "Planalto Vinhais I", cep_destinatario: "65074-850" });
  checar("26790: endereco da NF-e", nota && linhasDoEnderecoMinuta(nota), ["Rua Dois - Quadra 3 - Casa, 22", "Planalto Vinhais I"]);
  checar("26790: SN da Azul no complemento some", linhasDoEnderecoMinuta({ logradouro: "Rua Dois Quadra 3 Casa", numero: "22", complemento: "SN", bairro: "Planalto Vinhais I" }), ["Rua Dois Quadra 3 Casa, 22", "Planalto Vinhais I"]);
  checar("sem numero: SN", linhasDoEnderecoMinuta({ logradouro: "Rua A", numero: "", complemento: "", bairro: "Centro" }), ["Rua A, SN", "Centro"]);
  checar("S/N vira SN", linhasDoEnderecoMinuta({ logradouro: "Rua A", numero: "s/n", complemento: "", bairro: "Centro" }), ["Rua A, SN", "Centro"]);
  checar("complemento junto da rua", linhasDoEnderecoMinuta({ logradouro: "Rua B", numero: "10", complemento: "Sala 2", bairro: "Centro" }), ["Rua B, 10 - Sala 2", "Centro"]);
  checar("remetente", linhasDoEnderecoMinuta({ logradouro: "RUA FELIZARDO DE FARIAS", numero: "81", complemento: "", bairro: "MEDIANEIRA" }), ["RUA FELIZARDO DE FARIAS, 81", "MEDIANEIRA"]);
  checar("nota sem logradouro: usa a Azul", enderecoDestinatarioDaNota({ numero_destinatario: "1" }), null);
}

{
  // 21/12/2026: a Expedicao escolhe a base de retirada (caso 26869, Guarulhos/SP, ECOMM).
  const { opcoesDeRetiradaAzul, filtrarRetiradaAzul, retiradaAtendeServico, avisoFreteDaBaseAzul } = await import("../../src/features/expedicao/lib/azul-awb.ts");
  const tabela = [
    { base: "CPQ04", nome: "CPQ04 LOJA CAMPINAS/SP", cidade: "Campinas", uf: "SP", servicos: ["ECOMM", "EXPRESSO"] },
    { base: "GRU03", nome: "GRU03 - GUARULHOS/SP", cidade: "Guarulhos", uf: "SP", servicos: ["ECOMM", "EXPRESSO", "STANDARD"] },
    { base: "GRU", nome: "GRU - AEROPORTO GUARULHOS/SP", cidade: "Guarulhos", uf: "SP", servicos: ["ECOMM"] },
    { base: "SAO23", nome: "SAO23 - SANTANA /SP", cidade: "Sao Paulo", uf: "SP", servicos: ["EXPRESSO", "STANDARD"] },
    { base: "POA04", nome: "POA", cidade: "Porto Alegre", uf: "RS", servicos: [] }
  ];
  const destino = { cidade: "Guarulhos", uf: "SP" };
  const lista = opcoesDeRetiradaAzul(tabela, { base: "GRU06", nome: "GRU06 - GUARULHOS/SP", cidade: "Guarulhos", uf: "SP" }, destino);
  checar("26869: sugerida (fora da tabela) primeiro, depois Guarulhos, depois o resto", lista.map((u) => u.base), ["GRU06", "GRU", "GRU03", "CPQ04", "SAO23"]);
  checar("26869: sugerida marcada e fora da tabela", [lista[0].sugerida, lista[0].naTabela], [true, false]);
  checar("so a UF do destino", lista.some((u) => u.base === "POA04"), false);
  checar("busca por cidade sem acento", filtrarRetiradaAzul(lista, "guarulhos").map((u) => u.base), ["GRU06", "GRU", "GRU03"]);
  checar("busca por sigla", filtrarRetiradaAzul(lista, "gru03").map((u) => u.base), ["GRU03"]);
  checar("busca vazia devolve tudo", filtrarRetiradaAzul(lista, "  ").length, 5);
  checar("sugerida da tabela nao duplica", opcoesDeRetiradaAzul(tabela, { base: "GRU03", nome: "x", cidade: "Guarulhos", uf: "SP" }, destino).filter((u) => u.base === "GRU03").length, 1);
  const sao23 = lista.find((u) => u.base === "SAO23")!;
  checar("base sem ECOMM nao atende ECOMM", retiradaAtendeServico(sao23, "ECOMM"), false);
  checar("base sem servicos na tabela nao barra", retiradaAtendeServico(lista[0], "ECOMM"), true);
  checar("mesma cidade: sem aviso de frete", avisoFreteDaBaseAzul(lista[2], destino), null);
  checar("outra cidade: aviso de frete", String(avisoFreteDaBaseAzul(lista.find((u) => u.base === "CPQ04")!, destino)).startsWith("O frete pode mudar com esta base"), true);
}

{
  // 21/12/2026: AWB cancelada com motivo libera nova emissao (caso 26869).
  const { cancelamentoLiberaNovaAwb, motivoComAwbCancelada } = await import("../../src/features/expedicao/lib/azul-awb.ts");
  checar("cancelada com motivo libera", cancelamentoLiberaNovaAwb({ azulAwb: "28143345", azulStatus: "CANCELADA", motivo: "Base de retirada errada (GRU06); cliente retira em outra base" }), true);
  checar("cancelada sem motivo nao libera", cancelamentoLiberaNovaAwb({ azulAwb: "28143345", azulStatus: "CANCELADA", motivo: "  " }), false);
  checar("AWB ativa nao libera", cancelamentoLiberaNovaAwb({ azulAwb: "26831210", azulStatus: "EMITIDA", motivo: "x" }), false);
  checar("incerta nao libera", cancelamentoLiberaNovaAwb({ azulAwb: null, azulStatus: "INCERTA", motivo: "x" }), false);
  checar("motivo leva o numero da AWB", motivoComAwbCancelada("28143345", "Base de retirada errada (GRU06); cliente retira em outra base"), "AWB 28143345: Base de retirada errada (GRU06); cliente retira em outra base");
  checar("motivo nao repete o numero", motivoComAwbCancelada("28143345", "AWB 28143345: x"), "AWB 28143345: x");
}

{
  // 21/12/2026, 26869: a Azul devolveu a AWB cancelada ao reemitir com o mesmo NumeroPedido.
  const { mesmaAwbAzul, numeroPedidoDaEmissaoAzul } = await import("../../src/features/expedicao/lib/azul-awb.ts");
  checar("mesma AWB com prefixo", mesmaAwbAzul("577-28143345", "28143345"), true);
  checar("mesma AWB com 11 digitos", mesmaAwbAzul("57728143345", "28143345"), true);
  checar("AWB diferente", mesmaAwbAzul("577-28143346", "28143345"), false);
  checar("vazia nao e a mesma", mesmaAwbAzul("", ""), false);
  checar("NumeroPedido da primeira emissao", numeroPedidoDaEmissaoAzul(26869, null), "26869");
  checar("NumeroPedido depois de cancelada", numeroPedidoDaEmissaoAzul(26869, "28143345"), "26869-28143345");
}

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

// Empresas liberadas (17/12/2026): Ideal (1), Birô (2) e E3 (3); DSEG (4) recusada na tela e na rota.
const az = await import("../../src/features/expedicao/lib/azul-awb.ts");
checar("lista de liberadas e [1, 2, 3]", az.EMPRESAS_AZUL_LIBERADAS, [1, 2, 3]);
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
checar("empresa 2 liberada", az.empresaLiberadaParaAzul(2), true);
checar("empresa 3 liberada", az.empresaLiberadaParaAzul(3), true);
checar("empresa 4 (DSEG) recusada", az.empresaLiberadaParaAzul(4), false);
checar("aviso da DSEG", az.avisoAzulNaoLiberada(4), "AWB Azul ainda não liberada para DSEG Impressos; use a etiqueta 10x15 do Vibe.");
// Tela: as tres empresas oferecem emitir; despacho que nao e Azul nao mostra nada.
checar("tela: Ideal oferece emitir", az.secaoAzulDoDespacho({ despachoAzul: true, empresaTexto: "IDEAL GRÁFICA EXPRESSA EIRELI" }).secao, "emitir");
checar("tela: Biro oferece emitir", az.secaoAzulDoDespacho({ despachoAzul: true, empresaTexto: "IDEAL BIRÔ SERV. GRAFICOS" }), {
  secao: "emitir", idEmpresa: 2, aviso: null
});
checar("tela: E3 oferece emitir", az.secaoAzulDoDespacho({ despachoAzul: true, empresaTexto: "E3 BRINDES LTDA" }), {
  secao: "emitir", idEmpresa: 3, aviso: null
});
checar("tela: sem despacho Azul nao mostra", az.secaoAzulDoDespacho({ despachoAzul: false, empresaTexto: "E3 BRINDES LTDA" }).secao, "nenhuma");
// Tela: fora da lista (DSEG) o Despachar passa azulAwb null, e a etiqueta fica na 10x15 mesmo com AWB gravada.
checar("tela: fora da lista com AWB gravada fica na 10x15", resumo(etiquetaDoPedido({ ...ent, azulAwb: null })), ["10X15", "Gerar etiqueta 10x15", false]);

// Etiqueta no formato da PRODUCAO (15/12/2026, AWB 577-02916351): dados, nao arquivo.
// Mesmo formato da resposta real, com destinatario ficticio.
{
  const valorReal = {
    Awb: "577-02916351", TotalVolumes: "2", PesoBruto: 8.25, Pedido: "26228", PrevisaoEntrega: "17/12/2026",
    TipoEntrega: "RETIRA", Rota: "", PesoCubado: 2.45, Natureza: "Papelaria", CodigoManuseio: "NOR,NOR",
    UnidadeOrigem: "POA04", Aeroporto: "SDU", UnidadeDestino: "SDU", AWBAirlineRoute: "POA04-POA-GRU-SDU", Servico: "EXPRESSO",
    Destinatario: { Razao: "CLIENTE DE TESTE", CNPJ: "00000000000191", Logradouro: "Rua Teste", Numero: "6", Bairro: "Centro",
      Complemento: "SN", Cidade: "3304557-Rio de Janeiro", Estado: "RJ", CEP: "22021030", Telefone: "", TipoEndereco: "Endereço Comercial" },
    Volumes: [
      { Volume: 1, Altura: 32, Largura: 23, Comprimento: 20, PesoCubado: 2.45, PesoUnitario: 6.99, CodigoBarras: "577029163510001", QrCode: "577029163510001" },
      { Volume: 2, Altura: 32, Largura: 23, Comprimento: 7, PesoCubado: 0.86, PesoUnitario: 1.26, CodigoBarras: "577029163510002", QrCode: "577029163510002" }
    ]
  };
  const e = lerEtiquetaAzul(valorReal);
  checar("producao: dados da etiqueta viram formato dados", e.formato, "dados");
  if (e.formato === "dados") {
    checar("producao: um volume por pagina, com o codigo de cada um", e.dados.volumes.map((v) => v.codigoBarras), ["577029163510001", "577029163510002"]);
    checar("producao: cidade sem o codigo IBGE", e.dados.destinatario.cidade, "Rio de Janeiro");
    checar("producao: rota, servico, bases e manuseio", [e.dados.rota, e.dados.servico, e.dados.unidadeOrigem, e.dados.unidadeDestino, e.dados.codigosManuseio], ["POA04-POA-GRU-SDU", "EXPRESSO", "POA04", "SDU", ["NOR", "NOR"]]);
    checar("producao: total de volumes e peso", [e.dados.totalVolumes, e.dados.pesoBrutoKg, e.dados.volumes[1].pesoKg], [2, 8.25, 1.26]);
  }
  checar("objeto com AWB e sem volume com codigo continua desconhecido", lerEtiquetaAzul({ Awb: "577-1", Volumes: [{ Volume: 1 }] }).formato, "desconhecido");
  checar("objeto sem AWB continua desconhecido", lerEtiquetaAzul({ Volumes: [{ CodigoBarras: "1" }] }).formato, "desconhecido");
  checar("PDF continua PDF", lerEtiquetaAzul(PDF64).formato, "pdf");
  const { codificarCode128B } = await import("../../src/features/expedicao/pdf/code128.ts");
  const c = codificarCode128B("577029163510001");
  checar("codigo de barras do volume: 15 digitos em Code 128B (11 x 18 + 2 modulos)", c?.totalModulos, 200);
}

// AWB ja existente (caso 26228/26582, 15/12/2026): conhecimento digitado ou AWB do Vibe pedem confirmacao.
{
  const { awbsExistentes, awbDoConhecimento, mensagemAwbExistente } = await import("../../src/features/expedicao/lib/azul-awb.ts");
  checar("conhecimento digitado vira o numero da AWB", awbDoConhecimento("AWB: 50925173 AZUL LOGÍSTICA EXPRESSO"), "50925173");
  checar("conhecimento com prefixo 577", awbDoConhecimento("577-50925173"), "50925173");
  const ex = awbsExistentes([
    { idInt: 26228, azulAwb: null, codigoRastreamento: "AWB: 50925173 AZUL LOGÍSTICA EXPRESSO" },
    { idInt: 26582, azulAwb: "02916351", codigoRastreamento: "02916351" },
    { idInt: 1, azulAwb: null, codigoRastreamento: "  " }
  ]);
  checar("existentes: conhecimento e AWB do Vibe, sem repetir a mesma", ex, [
    { idInt: 26228, awb: "50925173", origem: "CONHECIMENTO" },
    { idInt: 26582, awb: "02916351", origem: "AWB_DO_VIBE" }
  ]);
  const msg = mensagemAwbExistente(26228, ex);
  checar("aviso do proprio pedido", msg.startsWith("Este pedido já tem a AWB 50925173."), true);
  checar("aviso do outro pedido do despacho", msg.includes("O pedido #26582, do mesmo despacho, já tem a AWB 02916351."), true);
  checar("sem AWB nem conhecimento: nada a avisar", awbsExistentes([{ idInt: 5, azulAwb: null, codigoRastreamento: null }]), []);
}

{
  const { awbCanceladaNoRastreio } = await import("../../src/features/expedicao/lib/azul-awb.ts");
  checar("rastreio: AWB Voided e cancelada", awbCanceladaNoRastreio([{ Awb: "577-02916351", CTEStatus: "AWB Voided", Ocorrencias: [{ Codigo: "107", Descricao: "AWB Voided" }] }]), true);
  checar("rastreio: ocorrencia 107 com status antigo e cancelada", awbCanceladaNoRastreio([{ CTEStatus: "Booked", Ocorrencias: [{ Codigo: "107", Descricao: "x" }] }]), true);
  checar("rastreio: Booked nao e cancelada", awbCanceladaNoRastreio([{ CTEStatus: "Booked", Ocorrencias: [{ Codigo: "BKD", Descricao: "Booked" }] }]), false);
  checar("rastreio: formato estranho nao e cancelada", awbCanceladaNoRastreio("x"), false);
}

console.log(falhas === 0 ? "\nTUDO OK (Despachar)" : `\n${falhas} FALHA(S)`);
process.exitCode = falhas === 0 ? 0 : 1;
