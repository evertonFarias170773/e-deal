/**
 * Aviso "pedido pronto" v23 (10/11/2026): o aviso sai no "Confirmar despacho".
 * Regras puras da versão no ar, supabase/edge-no-ar/expedicao-pedido-pronto/logica.ts.
 *
 *   node --experimental-strip-types --import ./scripts/testes/_alias-hook.mjs scripts/testes/expedicao-aviso-pronto-v23.test.mts
 *
 * SEM rede e SEM banco.
 *   A. status: EXPEDICAO, A RETIRAR e EM TRANSITO aceitam; o resto recusa;
 *   B. despacho da tela ("preparar"): só texto curto, id inteiro, endereço uuid;
 *   C. o modelo da janela pela forma de envio da tela: SEDEX sem rastreio fica
 *      "Gere a etiqueta dos Correios antes."; com rastreio, Sedex; PAC sem modelo;
 *      retirada, motoboy e transportadora pelo que está na tela;
 *   D. v24: conversa escolhida na aba Artes vale só se ainda é do cliente;
 *   E. v25: Azul pelo cadastro 808 (SVT, sem AZUL no nome), no despacho e no
 *      orçamento; outra transportadora continua Transportadora;
 *   F. v26: campo Transportadora (nome curto pela lista, despacho vence orçamento,
 *      só no diálogo Transportadora) e #arte só no link do Colocando em Produção;
 *   G. v27: texto do Orçamento Whatsapp e os 120 s;
 *   H. v28: com conversa principal o contato da tabela contatos não é exigido;
 *   I. v29: orçamento para todas as conversas de Contatos do pedido;
 *   J. v31: AWB_AZUL no diálogo Azul, e a cópia da regra na tela.
 */
import assert from "node:assert/strict";
import {
  SEM_AWB,
  SEM_ETIQUETA,
  SEM_TRANSPORTADORA,
  awbParaODialogo,
  awbsValidas,
  SEM_TEXTO_ORCAMENTO,
  LIMITE_ORCAMENTO,
  camposDoDialogo,
  segundosParaLiberar,
  textoDoOrcamento,
  conversaDaProposta,
  contatoDoAviso,
  temPrincipal,
  conversasDoOrcamento,
  SEM_CONVERSA_ORCAMENTO,
  linkDoAvisoProducao,
  linkDoCliente,
  nomeCurtoTransportadora,
  transportadoraDoAviso,
  SEM_MODELO,
  STATUS_AVISO_PRONTO,
  despachoDaTela,
  escolherDialogo,
  rastreioCorreiosValido,
  statusPermiteAvisoPronto
} from "../../supabase/edge-no-ar/expedicao-pedido-pronto/logica.ts";
import { awbsValidas as awbsDaTela, salvouAwbNova } from "../../src/features/expedicao/lib/azul-awb.ts";

let n = 0;
function caso(nome: string, fn: () => void) {
  fn();
  n++;
  console.log(`ok - ${nome}`);
}

caso("A. status do aviso de pedido pronto", () => {
  assert.deepEqual([...STATUS_AVISO_PRONTO], ["EXPEDICAO", "A RETIRAR", "EM TRANSITO"]);
  for (const s of ["EXPEDICAO", "A RETIRAR", "EM TRANSITO", " em transito ", "a retirar"]) assert.equal(statusPermiteAvisoPronto(s), true, s);
  for (const s of ["ENTREGUE", "CANCELADO", "EM ACABAMENTO", "APROVADO", "", null, undefined]) assert.equal(statusPermiteAvisoPronto(s), false, String(s));
});

caso("B. despacho da tela", () => {
  assert.equal(despachoDaTela(null), null);
  assert.equal(despachoDaTela("x"), null);
  const t = despachoDaTela({
    tipo_frete: " CORREIOS ",
    modalidade_frete: "CIF",
    transportadora_nome: "Correios SEDEX",
    id_transportadora_cliente: "12",
    rastreio: " AB123456789BR ",
    id_endereco_entrega: "0f8fad5b-d9cb-469f-a165-70867728950e"
  });
  assert.deepEqual(t, {
    despacho: {
      tipo_frete: "CORREIOS",
      modalidade_frete: "CIF",
      categoria_frete: null,
      transportadora_nome: "Correios SEDEX",
      id_transportadora_cliente: 12
    },
    rastreio: "AB123456789BR",
    conhecimento: "AB123456789BR",
    idEnderecoEntrega: "0f8fad5b-d9cb-469f-a165-70867728950e"
  });
  const lixo = despachoDaTela({ tipo_frete: 5, id_transportadora_cliente: -3, id_endereco_entrega: "1; drop" });
  assert.equal(lixo?.despacho.tipo_frete, null);
  assert.equal(lixo?.despacho.id_transportadora_cliente, null);
  assert.equal(lixo?.idEnderecoEntrega, null);
});

caso("C. modelo pela forma de envio da tela", () => {
  const orcamento = { modalidade_frete: "CIF", servicoCotacao: "SEDEX" };
  const sedex = { tipo_frete: "CORREIOS", modalidade_frete: "CIF", transportadora_nome: "Correios SEDEX" };
  // Sem prepostagem nem rastreio digitado: o despacho passa, o aviso não.
  assert.deepEqual(escolherDialogo({ despacho: sedex, orcamento, rastreioCorreios: rastreioCorreiosValido(null, "") }), {
    dialogo: "Sedex",
    bloqueio: SEM_ETIQUETA,
    origem: "despacho"
  });
  // Número de transportadora no campo não é rastreio dos Correios.
  assert.equal(rastreioCorreiosValido(null, "123456"), null);
  assert.deepEqual(escolherDialogo({ despacho: sedex, orcamento, rastreioCorreios: rastreioCorreiosValido(null, "AB123456789BR") }), {
    dialogo: "Sedex",
    bloqueio: null,
    origem: "despacho"
  });
  assert.equal(
    escolherDialogo({ despacho: { ...sedex, transportadora_nome: "Correios PAC" }, orcamento, rastreioCorreios: "AB123456789BR" }).bloqueio,
    SEM_MODELO
  );
  assert.equal(escolherDialogo({ despacho: { tipo_frete: "RETIRA_BALCAO" }, orcamento, rastreioCorreios: null }).dialogo, "Retira");
  assert.equal(escolherDialogo({ despacho: { tipo_frete: "MOTOBOY" }, orcamento, rastreioCorreios: null }).dialogo, "Motoboy");
  assert.equal(
    escolherDialogo({ despacho: { tipo_frete: "TRANSPORTADORA", transportadora_nome: "Rodonaves" }, orcamento, rastreioCorreios: null }).dialogo,
    "Transportadora"
  );
});

caso("D. v24: conversa escolhida na aba Artes", () => {
  const lista = [
    { chat_id: "a1", nome: "Cliente - 25847", numero: "5551991010423" },
    { chat_id: "b2", nome: "Financeiro - 25847", numero: "5551984608848" }
  ];
  assert.equal(conversaDaProposta("b2", lista)?.chat_id, "b2");
  assert.equal(conversaDaProposta(" a1 ", lista)?.chat_id, "a1");
  assert.equal(conversaDaProposta("zz", lista), null);
  assert.equal(conversaDaProposta(null, lista), null);
  assert.equal(conversaDaProposta("", lista), null);
});

caso("E. v25: Azul pelo cadastro 808", () => {
  // Entradas reais de expedicoes (11/11/2026): 25011 pela 808, 24952 pela São Miguel.
  const orcamentoVazio = {};
  const azul = {
    tipo_frete: "TRANSPORTADORA",
    modalidade_frete: "CIF",
    categoria_frete: "AEREO",
    transportadora_nome: "SVT TRANSPORTES",
    id_transportadora_cliente: 808
  };
  assert.deepEqual(escolherDialogo({ despacho: azul, orcamento: orcamentoVazio, rastreioCorreios: null, awbAzul: "57731193875" }), {
    dialogo: "Azul",
    bloqueio: null,
    origem: "despacho"
  });
  assert.equal(
    escolherDialogo({ despacho: { ...azul, id_transportadora_cliente: "808" }, orcamento: orcamentoVazio, rastreioCorreios: null }).dialogo,
    "Azul"
  );
  const saoMiguel = {
    ...azul,
    categoria_frete: "RODOVIARIO",
    transportadora_nome: "EXPRESSO SAO MIGUEL S/A",
    id_transportadora_cliente: 120026
  };
  assert.equal(escolherDialogo({ despacho: saoMiguel, orcamento: orcamentoVazio, rastreioCorreios: null }).dialogo, "Transportadora");
  assert.equal(
    escolherDialogo({ despacho: { ...azul, id_transportadora_cliente: 4321 }, orcamento: orcamentoVazio, rastreioCorreios: null }).dialogo,
    "Transportadora"
  );
  // Orçamento (expedidor ainda não declarou): o mesmo pelo cadastro da proposta.
  const orc808 = {
    modalidade_frete: "CIF",
    categoria_frete: "AEREO",
    id_transportadora_cliente: 808,
    nomeTransportadora: "SVT PROVEDOR LOGISTICO LTDA",
    servicoCotacao: null
  };
  assert.equal(escolherDialogo({ despacho: null, orcamento: orc808, rastreioCorreios: null }).dialogo, "Azul");
  // 09/12/2026: a Azul passa a ser o 70362 (AZUL LINHAS AEREAS); o 808 acima segue Azul.
  assert.equal(
    escolherDialogo({
      despacho: { ...azul, transportadora_nome: "AZUL LINHAS AEREAS BRASILEIRAS S.A.", id_transportadora_cliente: 70362 },
      orcamento: orcamentoVazio,
      rastreioCorreios: null
    }).dialogo,
    "Azul"
  );
  assert.equal(
    escolherDialogo({
      despacho: { ...azul, transportadora_nome: "", id_transportadora_cliente: 70362 },
      orcamento: orcamentoVazio,
      rastreioCorreios: null
    }).dialogo,
    "Azul"
  );
  assert.equal(
    escolherDialogo({ despacho: null, orcamento: { ...orc808, id_transportadora_cliente: 70362, nomeTransportadora: null }, rastreioCorreios: null }).dialogo,
    "Azul"
  );
  assert.equal(
    escolherDialogo({
      despacho: null,
      orcamento: { ...orc808, id_transportadora_cliente: 120026, nomeTransportadora: "EXPRESSO SAO MIGUEL S/A" },
      rastreioCorreios: null
    }).dialogo,
    "Transportadora"
  );
});

caso("F. v26: campo Transportadora e #arte", () => {
  // Lista aprovada (13/11/2026).
  assert.equal(nomeCurtoTransportadora(120026, "EXPRESSO SAO MIGUEL S/A"), "São Miguel");
  assert.equal(nomeCurtoTransportadora("120027", "EXPRESSO SAO MIGUEL S/A"), "São Miguel");
  assert.equal(nomeCurtoTransportadora(796, "TROCA TRANSPORTES LTDA"), "Troca");
  assert.equal(nomeCurtoTransportadora(120011, "BTU - BRASPRESS - CSJ"), "Braspress");
  assert.equal(nomeCurtoTransportadora(120006, "ECCOM"), "Avi Azul");
  // Fora da lista: a fantasia gravada.
  assert.equal(nomeCurtoTransportadora(4321, "  RODONAVES  "), "RODONAVES");
  assert.equal(nomeCurtoTransportadora(null, ""), null);

  // Despacho vence orçamento.
  const orcamento = {
    modalidade_frete: "CIF",
    categoria_frete: "RODOVIARIO",
    id_transportadora_cliente: 796,
    nomeTransportadora: "TROCA TRANSPORTES LTDA"
  };
  const despacho = {
    tipo_frete: "TRANSPORTADORA",
    modalidade_frete: "CIF",
    transportadora_nome: "EXPRESSO SAO MIGUEL S/A",
    id_transportadora_cliente: 120026
  };
  const e1 = { despacho, orcamento, rastreioCorreios: null };
  const c1 = escolherDialogo(e1);
  assert.equal(c1.dialogo, "Transportadora");
  assert.equal(transportadoraDoAviso(e1, c1), "São Miguel");
  const e2 = { despacho: null, orcamento, rastreioCorreios: null };
  assert.equal(transportadoraDoAviso(e2, escolherDialogo(e2)), "Troca");
  // Despacho sem nome nem id: cai no orçamento.
  const e3 = { despacho: { tipo_frete: "TRANSPORTADORA", transportadora_nome: "" }, orcamento, rastreioCorreios: null };
  assert.equal(transportadoraDoAviso(e3, escolherDialogo(e3)), "Troca");

  // Campo só no diálogo Transportadora; Veppo sem mudança; Azul com a AWB (v31).
  const v = { idInt: 24880, notaFiscal: "123", cidadeDestino: "Porto Alegre/RS", rastreio: null, transportadora: "São Miguel" };
  assert.deepEqual(camposDoDialogo("Transportadora", v), {
    field__Cidade_Destino: "Porto Alegre/RS",
    field__Pedido_Atual: "24880",
    field__Nota_Fiscal: "123",
    field__Transportadora: "São Miguel"
  });
  assert.deepEqual(Object.keys(camposDoDialogo("Azul", { ...v, awbAzul: "57731193875" })), ["field__Pedido_Atual", "field__Nota_Fiscal", "field__Cidade_Destino", "field__AWB_AZUL"]);
  assert.deepEqual(Object.keys(camposDoDialogo("Veppo", v)), ["field__Cidade_Destino", "field__Pedido_Atual", "field__Nota_Fiscal"]);
  assert.throws(() => camposDoDialogo("Transportadora", { ...v, transportadora: null }), { message: SEM_TRANSPORTADORA });

  // #arte só no aviso de produção; o final do link continua igual.
  const final = linkDoCliente(25220, [{ numero_pedido: 25220, token: "h42mny" }]);
  assert.equal(final, "25220-h42mny");
  assert.equal(linkDoAvisoProducao(final), "25220-h42mny#arte");
});

caso("G. v27: texto do Orçamento Whatsapp e os 120 s", () => {
  // Texto do 25197 (box 9) como está gravado: as quebras de linha ficam.
  const box9 = "Olá, 😀\n\nOrçamento para:\n*Edison Jr*\n\n📄 Proposta *25197*\n\n✅ *300* Ingresso MOBI: *R$ 98,10* (1 dia útil)\n\nTabela especial do cliente aplicada (-10%)  -R$ 10,90";
  assert.equal(textoDoOrcamento(box9), box9);
  assert.equal(textoDoOrcamento("a\r\nb\rc\n\n"), "a\nb\nc");
  assert.equal(textoDoOrcamento("a\tb\u0007c"), "abc");
  assert.throws(() => textoDoOrcamento("   \n "), { message: SEM_TEXTO_ORCAMENTO });
  assert.throws(() => textoDoOrcamento(null), { message: SEM_TEXTO_ORCAMENTO });
  assert.equal(textoDoOrcamento("x".repeat(LIMITE_ORCAMENTO)).length, LIMITE_ORCAMENTO);
  assert.throws(() => textoDoOrcamento("x".repeat(LIMITE_ORCAMENTO + 1)), /limite da mensagem do WhatsApp/);

  const agora = Date.parse("2026-11-13T19:00:00Z");
  assert.equal(segundosParaLiberar(null, agora), 0);
  assert.equal(segundosParaLiberar("2026-11-13T18:58:00Z", agora), 0);
  assert.equal(segundosParaLiberar("2026-11-13T18:59:30Z", agora), 90);
  assert.equal(segundosParaLiberar("lixo", agora), 0);
});

caso("H. v28: contato não exigido com conversa principal", () => {
  const semC = "O pedido não tem contato. Escolha o contato na proposta.";
  const ok = { id_cliente: 14, nome_contato: "Edison", whats: "51984608848", ativo: true };
  const donos = [14];
  // Sem principal: a regra de antes.
  assert.throws(() => contatoDoAviso(null, null, donos, null, semC), { message: semC });
  assert.throws(() => contatoDoAviso("", null, donos, "  ", semC), { message: semC });
  assert.throws(() => contatoDoAviso(7, null, donos, null, semC), /não existe mais/);
  assert.throws(() => contatoDoAviso(7, { ...ok, ativo: false }, donos, null, semC), /inativo/);
  assert.throws(() => contatoDoAviso(7, { ...ok, id_cliente: 99 }, donos, null, semC), /não pertence/);
  assert.deepEqual(contatoDoAviso("7", ok, donos, null, semC), { idContato: 7, contato: ok });
  // Com principal: segue sem contato; contato válido continua usado.
  const chat = "6900aa11bb22cc33dd44ee55";
  for (const lido of [null, { ...ok, ativo: false }, { ...ok, id_cliente: 99 }]) {
    assert.deepEqual(contatoDoAviso(7, lido, donos, chat, semC), { idContato: null, contato: null });
  }
  assert.deepEqual(contatoDoAviso(null, null, donos, chat, semC), { idContato: null, contato: null });
  assert.deepEqual(contatoDoAviso(7, ok, donos, chat, semC), { idContato: 7, contato: ok });
  assert.equal(temPrincipal(chat), true);
  assert.equal(temPrincipal(" "), false);
  assert.equal(temPrincipal(null), false);
});

caso("I. v29: orçamento para as conversas de Contatos do pedido", () => {
  const edison = { chat_id: "6071ddf6861416b62a289286", nome: "Edison Junior - 14", numero: "5551984608848" };
  const outra = { chat_id: "aaaabbbbccccddddeeeeffff", nome: "Lisiane - 14", numero: "5551999990000" };
  const doCliente = [edison, outra];
  // Principal primeiro, sem repetir; conversa que saiu do cliente vai para `fora`.
  const r = conversasDoOrcamento(
    [
      { chat_id: outra.chat_id, nome: "Lisiane - 14", principal: false },
      { chat_id: edison.chat_id, nome: "Edison", principal: true },
      { chat_id: edison.chat_id, nome: "Edison", principal: false },
      { chat_id: "ffff0000ffff0000ffff0000", nome: "Antiga", principal: false }
    ],
    doCliente
  );
  assert.deepEqual(r.validas.map((c) => c.chat_id), [edison.chat_id, outra.chat_id]);
  assert.deepEqual(r.fora, [{ chat_id: "ffff0000ffff0000ffff0000", nome: "Antiga" }]);
  // Nenhuma escolhida: recusa e pede para escolher na aba Geral.
  assert.throws(() => conversasDoOrcamento([], doCliente), { message: SEM_CONVERSA_ORCAMENTO });
  assert.throws(() => conversasDoOrcamento([{ chat_id: "  " }], doCliente), { message: SEM_CONVERSA_ORCAMENTO });
  // Todas fora do cliente: nada válido, todas em `fora`.
  assert.deepEqual(conversasDoOrcamento([{ chat_id: edison.chat_id, nome: "Edison" }], []).validas, []);
});

caso("J. v31: AWB_AZUL no diálogo Azul", () => {
  const awb = (conhecimento: unknown, azulAwb: unknown = null, azulStatus: unknown = null) => awbParaODialogo({ azulAwb, azulStatus, conhecimento });
  // Só o número, com 577; digitado já com 577 não repete.
  assert.equal(awb("AWB: 54281850 AZUL LOGÍSTICA EXPRESSO"), "57754281850");
  for (const t of ["57754281850", "577-54281850", "577 54281850", "577-5428 1850", "AWB: 577-54281850 AZUL"]) assert.equal(awb(t), "57754281850", t);
  // AWB que começa por 577 e tem só 8 dígitos leva o prefixo.
  assert.equal(awb("57700005"), "57757700005");
  // Texto real do 25427: três AWBs; "3 AWBs 11 VOLUMES" não vira número.
  assert.equal(
    awb("AWBs: 06567282  /  06565716 /  06565403 AZUL LOGÍSTICA ECOMM - São 3 AWBs 11 VOLUMES"),
    "57706567282, 57706565716, 57706565403"
  );
  assert.equal(awb("54281850 / 577-54281850"), "57754281850");
  // Sem número válido = sem AWB: vazio, texto, dígito trocado, tamanho errado, rastreio dos Correios.
  for (const t of [null, "", "AZUL LOGÍSTICA", "AWB: 54281851", "5428185", "542818500", "123456789012", "AD808643484BR"]) assert.equal(awb(t), null, String(t));
  // Vibe: a emitida vale; a cancelada nunca vai, nem escrita no Conhecimento (26869).
  assert.equal(awb(null, "31193875", "EMITIDA"), "57731193875");
  assert.equal(awb("AWB: 50925173 AZUL", "02916351", "EMITIDA"), "57702916351");
  assert.equal(awb("AWB: 28143345 AZUL LOGÍSTICA", "28143345", "CANCELADA"), null);
  assert.equal(awb("AWB: 57504241 AZUL LOGÍSTICA ECOMMERCE", "28143345", "CANCELADA"), "57757504241");
  assert.equal(awb(null, null, "INCERTA"), null);

  // Azul sem AWB: não avisa, com o motivo. Outra forma de envio não olha a AWB.
  const azul = { tipo_frete: "TRANSPORTADORA", modalidade_frete: "CIF", transportadora_nome: "AZUL", id_transportadora_cliente: 70362 };
  assert.deepEqual(escolherDialogo({ despacho: azul, orcamento: {}, rastreioCorreios: null, awbAzul: null }), { dialogo: "Azul", bloqueio: SEM_AWB, origem: "despacho" });
  assert.equal(SEM_AWB, "Preencha a AWB antes de avisar o cliente.");
  assert.equal(escolherDialogo({ despacho: { ...azul, transportadora_nome: "VEPPO", id_transportadora_cliente: null }, orcamento: {}, rastreioCorreios: null }).bloqueio, null);
  const v = { idInt: 1, notaFiscal: "2", cidadeDestino: "Recife/PE", rastreio: null };
  assert.throws(() => camposDoDialogo("Azul", v), { message: SEM_AWB });
  assert.equal(camposDoDialogo("Azul", { ...v, awbAzul: "57754281850" }).field__AWB_AZUL, "57754281850");
  // Janela do despacho: o Conhecimento digitado chega inteiro (o 25427 passa de 40 letras).
  const longo = "AWBs: 06567282  /  06565716 /  06565403 AZUL LOGÍSTICA ECOMM - São 3 AWBs 11 VOLUMES";
  assert.equal(despachoDaTela({ rastreio: longo })?.conhecimento, longo);

  // A cópia da tela dá o mesmo resultado, e o lembrete só vale para AWB nova.
  for (const t of [longo, "577-5428 1850", "54281851", "", null, "57700005"]) assert.deepEqual(awbsDaTela(t), awbsValidas(t), String(t));
  assert.equal(salvouAwbNova(null, "AWB: 54281850"), true);
  assert.equal(salvouAwbNova("AWB: 54281850", "AWB: 54281850 AZUL"), false);
  assert.equal(salvouAwbNova("AWB: 54281850", ""), false);
  assert.equal(salvouAwbNova("", "aguardando AWB"), false);
});

console.log(`\n${n} casos ok`);
