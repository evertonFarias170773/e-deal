import { getSupabaseClient } from "@/lib/supabase/client";
import { ehNotaDeVenda } from "@/lib/fiscal/tipo-nota";
import { idEnderecoEntregaVigente } from "@/features/expedicao/lib/endereco-entrega";
import { isValidCpf, isValidCnpj } from "@/features/cadastros/utils/documento";

/**
 * O documento de quem recebe serve para a remessa?
 *
 * CPF (11 digitos) ou CNPJ (14) — a remessa pode ir para pessoa fisica ou para
 * uma empresa. Quem decide em qual campo do payload ele entra e o TAMANHO, na
 * propria `fn_montar_payload_nfe`; aqui so se confere se o numero e valido, com
 * as mesmas funcoes do cadastro.
 */
const documentoDoRecebedorEhValido = (digitos: string) =>
  (digitos.length === 11 && isValidCpf(digitos)) || (digitos.length === 14 && isValidCnpj(digitos));
import { escolherNotaAutorizadaDoPedido, COLUNAS_NOTA_DO_PEDIDO } from "@/lib/fiscal/nota-do-pedido";
import {
  cfopDaNatureza,
  getNaturezasOperacaoNfe,
  itensDaNotaPelaProposta,
  proximoSufixoRefNfe,
  resolverEmpresaEmitente,
  resolverPagador,
  resolverTransporteDaNota,
  tributacaoDaNatureza
} from "@/features/nfe/services/nfe.service";
import { getPropostaDetailById } from "@/features/orcamentos/services/orcamentos.service";
import { bonusDaProposta } from "@/features/orcamentos/lib/bonus-da-proposta";
import { valoresDosItensDaNota } from "@/features/nfe/lib/valor-item-nfe";
import {
  complementaresComCitacao,
  decidirRemessaAntecipada,
  FORMA_REMESSA_ANTES_DA_VENDA,
  remessaAntecipadaAutorizada,
  type NotaParaRemessaAntecipada
} from "@/lib/fiscal/remessa-antecipada";

/**
 * O rascunho da NOTA DE REMESSA — a segunda nota do pedido.
 *
 * POR QUE UM CAMINHO PROPRIO
 *   `createOrReuseNfeDraft` REAPROVEITA o rascunho PENDENTE do pedido e monta a
 *   nota a partir da proposta: destinatario = pagador, itens = produtos da
 *   proposta, natureza de venda, parcela pela cobranca. Para a remessa quase
 *   tudo muda de fonte — ela nasce da NOTA DE VENDA ja autorizada, vai para quem
 *   RECEBE e nao cobra nada. Encaixar isso la dentro significaria um segundo
 *   comportamento escondido na funcao que emite todas as notas de venda do ERP.
 *   Este arquivo nao toca naquele caminho.
 *
 * O QUE A REMESSA COPIA DA VENDA
 *   Itens (descricao, NCM, unidade, quantidade, valor unitario e total, peso),
 *   volumes, pesos e transportadora. Mercadoria e transporte sao os mesmos.
 *
 * O QUE ELA NAO COPIA
 *   - a TRIBUTACAO: CSOSN da venda e 102; a remessa usa o que o catalogo tem
 *     para 5949/6949 (400, com PIS e COFINS 99). Copiar o 102 tributaria de novo
 *     o que ja foi tributado na venda;
 *   - o DESTINATARIO: vem do endereco de entrega vigente, nao do pagador;
 *   - o FRETE e o DESCONTO: a remessa nao cobra nada (valores zerados);
 *   - a COBRANCA: sem duplicata.
 *
 * PAGAMENTO 90, COM UMA LINHA DE VALOR ZERO
 *   O layout 4.00 exige o grupo de pagamento, e `fn_montar_payload_nfe` monta
 *   `formas_pagamento` a partir de `notas_fiscais_pagamentos`. Sem nenhuma linha,
 *   o payload sairia com o grupo vazio e a SEFAZ recusaria. Entao a remessa nasce
 *   com UMA linha de forma 90 (Sem pagamento) e valor 0,00 — que e o que a NT
 *   exige para tPag 90. Ela nao e cobranca e nao vira duplicata: o payload so
 *   monta duplicata para forma 15.
 */

export type RemessaResultado =
  | { ok: true; id: string; ref: string; idEndereco: string; reaproveitado: boolean }
  | { ok: false; motivo: string };

type EnderecoDaRemessa = {
  id: string;
  recebedor: string | null;
  cpf_recebedor: string | null;
  endereco: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  uf: string | null;
  cep: string | null;
};

const soDigitos = (valor: string | null | undefined) => String(valor ?? "").replace(/\D/g, "");

/** Status em que um rascunho de remessa ainda pode ser reaproveitado. */
const STATUS_REAPROVEITAVEL = ["PENDENTE", "RASCUNHO", "PRONTA_PARA_ENVIO", "ERRO_VALIDACAO", "ERRO_ENVIO"];

/**
 * O endereco que vale para a remessa, pela regra unica de
 * `idEnderecoEntregaVigente`: o do despacho confirmado, senao o da proposta.
 *
 * Devolve o motivo quando nao da para seguir — e o motivo vai inteiro para a
 * tela. NUNCA cai no endereco do pagador: uma remessa no nome de quem nao
 * recebe e pior do que remessa nenhuma.
 */
export async function enderecoDaRemessa(
  idInt: number
): Promise<{ ok: true; endereco: EnderecoDaRemessa } | { ok: false; motivo: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, motivo: "Sem conexão com o banco." };

  const [{ data: proposta }, { data: expedicao }] = await Promise.all([
    client.from("propostas").select("id_endereco_ent").eq("id_int", idInt).maybeSingle(),
    client.from("expedicoes").select("id_endereco_entrega, data_despacho").eq("id_int", idInt).maybeSingle()
  ]);

  const idEndereco = idEnderecoEntregaVigente({
    despachoConfirmado: Boolean((expedicao as { data_despacho?: string | null } | null)?.data_despacho),
    idGravadoNoDespacho: (expedicao as { id_endereco_entrega?: string | null } | null)?.id_endereco_entrega,
    idDefinidoNaProposta: (proposta as { id_endereco_ent?: string | null } | null)?.id_endereco_ent
  });

  if (!idEndereco) {
    return {
      ok: false,
      motivo: `O pedido #${idInt} não aponta endereço de entrega. Escolha o endereço no orçamento antes de gerar a remessa.`
    };
  }

  const { data: endereco } = await client
    .from("enderecos")
    .select("id, recebedor, cpf_recebedor, endereco, numero, complemento, bairro, cidade, uf, cep")
    .eq("id", idEndereco)
    .maybeSingle();

  if (!endereco) {
    return { ok: false, motivo: `O endereço de entrega do pedido #${idInt} não foi encontrado no cadastro.` };
  }

  const linha = endereco as EnderecoDaRemessa;
  const nome = String(linha.recebedor ?? "").trim();
  const cpf = soDigitos(linha.cpf_recebedor);

  if (!nome || !documentoDoRecebedorEhValido(cpf)) {
    const faltando = [
      !nome ? "o nome do recebedor" : null,
      !documentoDoRecebedorEhValido(cpf) ? "o CPF ou CNPJ do recebedor" : null
    ]
      .filter(Boolean)
      .join(" e ");
    return {
      ok: false,
      motivo: `A nota de remessa sai no nome de quem recebe, e o endereço de entrega está sem ${faltando}. Complete no cadastro do cliente, no endereço de entrega, e tente de novo.`
    };
  }

  return { ok: true, endereco: linha };
}

/**
 * Cria (ou devolve, se ja existir em rascunho) a nota de REMESSA do pedido.
 *
 * A REF SEGUE O PADRAO DO PEDIDO: `NFE-{id_int}-{seq}`, com o seq saindo de
 * `proximoSufixoRefNfe` — a MESMA sequencia da venda. Um formato proprio
 * (`...-R01`) furaria o leitor de sufixo, que le o ultimo segmento como numero,
 * e faria a venda seguinte repetir um numero ja usado. Quem distingue remessa de
 * venda e `tipo_nota`, nao a ref.
 */
export async function criarRascunhoRemessa(idInt: number): Promise<RemessaResultado> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, motivo: "Sem conexão com o banco." };

  // 1. A remessa nasce da nota de VENDA autorizada. Sem ela, nao ha o que remeter.
  const { data: notasDoPedido } = await client
    .from("notas_fiscais")
    .select(`id, ref, id_int, id_cliente, id_empresa, id_endereco_destinatario, modalidade_frete, transportadora, id_transportadora_cliente, quantidade_volumes, especie_volumes, peso_liquido, peso_bruto, ${COLUNAS_NOTA_DO_PEDIDO}`)
    .eq("id_int", idInt);

  const notas = (notasDoPedido ?? []) as Array<Record<string, unknown>>;
  const venda = escolherNotaAutorizadaDoPedido(notas as never) as Record<string, unknown> | null;
  if (!venda) {
    return {
      ok: false,
      motivo: `O pedido #${idInt} não tem nota de venda autorizada. A remessa é emitida depois da venda.`
    };
  }

  // 2. Rascunho de remessa que ja exista e reaproveitado, como a venda faz.
  const jaExiste = notas.find(
    (nota) =>
      String(nota.tipo_nota ?? "").trim().toUpperCase() === "REMESSA" &&
      STATUS_REAPROVEITAVEL.includes(String(nota.status ?? "").toUpperCase())
  );
  if (jaExiste) {
    return {
      ok: true,
      id: String(jaExiste.id),
      ref: String(jaExiste.ref),
      idEndereco: String(jaExiste.id_endereco_destinatario ?? ""),
      reaproveitado: true
    };
  }

  // 3. Destinatario: endereco vigente, com recebedor e CPF. Bloqueia sem eles.
  const destino = await enderecoDaRemessa(idInt);
  if (!destino.ok) return { ok: false, motivo: destino.motivo };
  const endereco = destino.endereco;

  // 4. Natureza: 5949 dentro do estado, 6949 fora, com a tributacao do catalogo.
  const { data: empresaRow } = await client
    .from("empresas")
    .select("uf")
    .eq("id", Number(venda.id_empresa))
    .maybeSingle();
  const ufEmitente = String((empresaRow as { uf?: string | null } | null)?.uf ?? "").trim().toUpperCase();
  const ufDestino = String(endereco.uf ?? "").trim().toUpperCase();
  if (!ufEmitente || !ufDestino) {
    return { ok: false, motivo: "Não foi possível resolver a UF da empresa ou a do endereço de entrega." };
  }

  const catalogo = await getNaturezasOperacaoNfe();
  const interna = ufDestino === ufEmitente;
  const naturezaRemessa = catalogo.find((linha) => linha.cfop === (interna ? "5949" : "6949"));
  if (!naturezaRemessa) {
    return {
      ok: false,
      motivo: `O catálogo de naturezas não tem o CFOP ${interna ? "5949" : "6949"}, usado na remessa. Cadastre-o em Naturezas de Operação.`
    };
  }
  const cfopDosItens =
    cfopDaNatureza(naturezaRemessa.descricao, ufDestino, ufEmitente, catalogo) ?? naturezaRemessa.cfop;
  const tributacao = tributacaoDaNatureza(naturezaRemessa.descricao, catalogo);

  // 5. Itens da VENDA, na mesma quantidade e no mesmo valor.
  const { data: itensVenda } = await client
    .from("notas_fiscais_itens")
    .select("numero_item, codigo_produto, id_produto, id_produtos_proposta, descricao, ncm, unidade_comercial, unidade_tributavel, quantidade, valor_unitario, valor_bruto, quantidade_tributavel, valor_unitario_tributavel, icms_origem, peso_unitario_gramas, peso_total_gramas")
    .eq("ref", String(venda.ref))
    .eq("ativo", true)
    .order("numero_item", { ascending: true });

  const itens = (itensVenda ?? []) as Array<Record<string, unknown>>;
  if (itens.length === 0) {
    return { ok: false, motivo: `A nota de venda ${String(venda.ref)} não tem itens ativos para copiar.` };
  }

  const totalProdutos = Number(
    itens.reduce((soma, item) => soma + (Number(item.valor_bruto) || 0), 0).toFixed(2)
  );

  // 6. Cabecalho.
  const sufixo = await proximoSufixoRefNfe(idInt);
  const ref = `NFE-${idInt}-${String(sufixo).padStart(3, "0")}`;

  const nfeInsert = {
    id_int: idInt,
    // O cliente da nota segue sendo o do pedido: o payload SOBREPOE o
    // destinatario pelo endereco (migration 20260915225219), e o join com
    // `clientes` continua servindo para e-mail e para as telas do ERP.
    id_cliente: venda.id_cliente,
    id_empresa: venda.id_empresa,
    ref,
    // Como no caminho da venda: a emissao sincroniza o ambiente com a empresa.
    ambiente: "homologacao",
    modelo: "55",
    status: "PENDENTE",
    tipo_nota: "REMESSA",
    id_endereco_destinatario: endereco.id,
    natureza_operacao: naturezaRemessa.natureza,
    drop_natureza_op: naturezaRemessa.descricao,
    tipo_documento: 1,
    finalidade_emissao: 1,
    // Pessoa fisica sem inscricao: consumidor final e nao contribuinte.
    consumidor_final: 1,
    presenca_comprador: 2,
    tipo_contribuinte: 9,
    valor_produtos: totalProdutos,
    valor_desconto: 0,
    valor_frete: 0,
    valor_total_nf: totalProdutos,
    // Transporte e o mesmo da venda: e a mesma carga saindo.
    modalidade_frete: venda.modalidade_frete ?? 9,
    transportadora: venda.transportadora ?? null,
    id_transportadora_cliente: venda.id_transportadora_cliente ?? null,
    quantidade_volumes: venda.quantidade_volumes ?? 1,
    especie_volumes: venda.especie_volumes ?? "CAIXA",
    peso_liquido: venda.peso_liquido ?? 0,
    peso_bruto: venda.peso_bruto ?? 0,
    end_entrega: false,
    // Mesmo texto da venda: quem receber a nota sabe de que pedido ela veio.
    informacoes_complementares: `Pedido ${idInt}`,
    cond_pgto: false,
    forma_pgto: "SEM PAGAMENTO",
    pgto_is_configurado: true
  };

  const { data: novaNota, error: erroNota } = await client
    .from("notas_fiscais")
    .insert(nfeInsert)
    .select("id, ref")
    .single();

  if (erroNota || !novaNota) {
    return { ok: false, motivo: `Não foi possível criar a nota de remessa: ${erroNota?.message ?? "erro desconhecido"}.` };
  }

  // 7. Itens: os da venda, com o CFOP e a tributacao da REMESSA.
  const itensInsert = itens.map((item, idx) => ({
    id_nota_fiscal: novaNota.id,
    ref: novaNota.ref,
    id_int: idInt,
    id_produtos_proposta: item.id_produtos_proposta ?? null,
    id_produto: item.id_produto ?? null,
    numero_item: idx + 1,
    codigo_produto: item.codigo_produto,
    descricao: item.descricao,
    ncm: item.ncm,
    cfop: cfopDosItens,
    unidade_comercial: item.unidade_comercial ?? "UN",
    unidade_tributavel: item.unidade_tributavel ?? "UN",
    quantidade: item.quantidade,
    valor_unitario: item.valor_unitario,
    valor_bruto: item.valor_bruto,
    quantidade_tributavel: item.quantidade_tributavel ?? item.quantidade,
    valor_unitario_tributavel: item.valor_unitario_tributavel ?? item.valor_unitario,
    icms_origem: item.icms_origem ?? 0,
    icms_situacao_tributaria: tributacao?.icms_situacao_tributaria ?? null,
    pis_situacao_tributaria: tributacao?.pis_situacao_tributaria ?? null,
    cofins_situacao_tributaria: tributacao?.cofins_situacao_tributaria ?? null,
    ativo: true,
    peso_unitario_gramas: item.peso_unitario_gramas ?? 0,
    peso_total_gramas: item.peso_total_gramas ?? 0
  }));

  const { error: erroItens } = await client.from("notas_fiscais_itens").insert(itensInsert);
  if (erroItens) {
    console.error("[RemessaService] Erro ao copiar itens da venda:", erroItens);
  }

  // 8. Totais pelo banco, como no caminho da venda.
  try {
    await client.rpc("fn_recalcular_totais_nfe", { p_ref: novaNota.ref });
  } catch (err) {
    console.warn("[RemessaService] fn_recalcular_totais_nfe falhou na remessa:", err);
  }

  // 9. Pagamento: forma 90 (Sem pagamento) e valor 0,00 — exigencia do layout,
  //    nao cobranca. Forma diferente de 15, entao nao vira duplicata.
  const { error: erroPagamento } = await client.from("notas_fiscais_pagamentos").insert({
    id_int: idInt,
    ref: novaNota.ref,
    id_nota_fiscal: novaNota.id,
    numero_parcela: 1,
    total_parcelas: 1,
    data_vencimento: new Date().toISOString().split("T")[0],
    valor: 0,
    forma_pagamento: "90",
    descricao_forma_pagamento: "Sem pagamento",
    ativo: true
  });
  if (erroPagamento) {
    console.error("[RemessaService] Erro ao gravar a forma de pagamento 90:", erroPagamento);
  }

  return { ok: true, id: String(novaNota.id), ref: String(novaNota.ref), idEndereco: endereco.id, reaproveitado: false };
}

/**
 * Cria (ou reabre) a nota de REMESSA ANTES DA VENDA do pedido (14/12/2026).
 *
 * POR QUE OUTRO CAMINHO, E NAO UM PARAMETRO EM `criarRascunhoRemessa`
 *   Aquela nasce da NOTA DE VENDA autorizada e copia os itens dela; esta nasce do
 *   PEDIDO, porque a venda ainda nao existe. A remessa de depois da venda nao
 *   muda uma linha.
 *
 * O QUE E IGUAL A REMESSA DE DEPOIS DA VENDA
 *   Destinatario (`enderecoDaRemessa`: quem recebe, no endereco de entrega, com
 *   nome e CPF ou CNPJ), natureza 5949/6949 do catalogo com a tributacao dele
 *   (situacao 400, PIS/COFINS 99), frete zerado, sem duplicata e `tipo_nota = 'REMESSA'` — que e o que faz `fn_montar_payload_nfe`
 *   sobrepor o destinatario pelo endereco. O payload nao muda.
 *
 * O QUE VEM DO PEDIDO
 *   O DESCONTO GERAL (23/12/2026, caso 26732): o mesmo que a nota de venda leva.
 *   `fn_montar_payload_nfe` reparte entre os itens, como na venda.
 *   O pagamento e UMA linha, forma 99 (Outros), no total ja com o desconto.
 *   Itens, quantidades, valores, peso, transportadora e volumes, pelas MESMAS
 *   funcoes que o Faturar usa (`itensDaNotaPelaProposta`, `resolverTransporteDaNota`).
 *
 * A venda continua pelo Faturar, normal, e cita esta remessa nas informacoes
 * adicionais (`citarRemessaAntecipadaNaVenda`, no preparo do envio).
 */
export async function criarRascunhoRemessaAntecipada(idInt: number): Promise<RemessaResultado> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, motivo: "Sem conexão com o banco." };

  // 1. As notas do pedido decidem se pode: sem venda autorizada, sem remessa
  //    antecipada autorizada ou sendo transmitida. Rascunho de remessa reabre.
  const { data: notasDoPedido, error: erroNotas } = await client
    .from("notas_fiscais")
    .select("id, ref, status, numero_nf, chave_nfe, ambiente, data_autorizacao, created_at, tipo_nota, id_endereco_destinatario")
    .eq("id_int", idInt);
  if (erroNotas) return { ok: false, motivo: `Não foi possível ler as notas do pedido: ${erroNotas.message}.` };

  const notas = (notasDoPedido ?? []) as Array<NotaParaRemessaAntecipada & { id_endereco_destinatario?: string | null }>;
  const decisao = decidirRemessaAntecipada(idInt, notas);
  if (decisao.acao === "RECUSAR") return { ok: false, motivo: decisao.motivo };
  if (decisao.acao === "REABRIR") {
    const nota = decisao.nota as NotaParaRemessaAntecipada & { id_endereco_destinatario?: string | null };
    return {
      ok: true,
      id: String(nota.id),
      ref: String(nota.ref),
      idEndereco: String(nota.id_endereco_destinatario ?? ""),
      reaproveitado: true
    };
  }

  // 2. Destinatario: a mesma regra da remessa de sempre. Bloqueia sem recebedor.
  const destino = await enderecoDaRemessa(idInt);
  if (!destino.ok) return { ok: false, motivo: destino.motivo };
  const endereco = destino.endereco;

  // 3. O pedido.
  const proposta = await getPropostaDetailById(idInt);
  if (!proposta) return { ok: false, motivo: `Pedido #${idInt} não encontrado.` };
  if (!proposta.itens || proposta.itens.length === 0) {
    return { ok: false, motivo: `O pedido #${idInt} não tem itens para a nota de remessa.` };
  }

  // 4. Empresa e natureza: 5949 dentro do estado, 6949 fora, com a tributacao do catalogo.
  const idEmpresa = resolverEmpresaEmitente(proposta.empresa);
  const { data: empresaRow } = await client.from("empresas").select("uf").eq("id", idEmpresa).maybeSingle();
  const ufEmitente = String((empresaRow as { uf?: string | null } | null)?.uf ?? "").trim().toUpperCase();
  const ufDestino = String(endereco.uf ?? "").trim().toUpperCase();
  if (!ufEmitente || !ufDestino) {
    return { ok: false, motivo: "Não foi possível resolver a UF da empresa ou a do endereço de entrega." };
  }

  const catalogo = await getNaturezasOperacaoNfe();
  const interna = ufDestino === ufEmitente;
  const naturezaRemessa = catalogo.find((linha) => linha.cfop === (interna ? "5949" : "6949"));
  if (!naturezaRemessa) {
    return {
      ok: false,
      motivo: `O catálogo de naturezas não tem o CFOP ${interna ? "5949" : "6949"}, usado na remessa. Cadastre-o em Naturezas de Operação.`
    };
  }
  const cfopDosItens =
    cfopDaNatureza(naturezaRemessa.descricao, ufDestino, ufEmitente, catalogo) ?? naturezaRemessa.cfop;
  const tributacao = tributacaoDaNatureza(naturezaRemessa.descricao, catalogo);

  // 5. Transporte, volumes e peso: os do pedido, pela regra do Faturar.
  const transporte = await resolverTransporteDaNota(idInt, proposta);

  // 6. Cabecalho. O cliente da nota e o pagador (como na venda); o payload
  //    sobrepoe o destinatario pelo endereco, porque a nota e REMESSA.
  const idPagador = (await resolverPagador(idInt)) ?? proposta.cliente?.idCliente ?? null;
  const sufixo = await proximoSufixoRefNfe(idInt);
  const ref = `NFE-${idInt}-${String(sufixo).padStart(3, "0")}`;

  const descontoGeral = (proposta.resumo?.semArredondar?.descontoGeral ?? proposta.resumo?.descontoGeral) || 0;

  const { data: novaNota, error: erroNota } = await client
    .from("notas_fiscais")
    .insert({
      id_int: idInt,
      id_cliente: idPagador,
      id_empresa: idEmpresa,
      ref,
      // Como em todo rascunho: a emissao sincroniza o ambiente com a empresa.
      ambiente: "homologacao",
      modelo: "55",
      status: "PENDENTE",
      tipo_nota: "REMESSA",
      id_endereco_destinatario: endereco.id,
      natureza_operacao: naturezaRemessa.natureza,
      drop_natureza_op: naturezaRemessa.descricao,
      tipo_documento: 1,
      finalidade_emissao: 1,
      // Os mesmos da remessa de depois da venda.
      consumidor_final: 1,
      presenca_comprador: 2,
      tipo_contribuinte: 9,
      valor_produtos: 0,
      // O mesmo valor que `createOrReuseNfeDraft` grava na venda.
      valor_desconto: descontoGeral,
      valor_frete: 0,
      valor_total_nf: 0,
      modalidade_frete: transporte.modalidadeFrete,
      transportadora: transporte.transportadoraNota || null,
      id_transportadora_cliente: transporte.idTransportadoraNota,
      quantidade_volumes: transporte.qtdVolumesNota,
      especie_volumes: transporte.especieVolumesNota,
      peso_liquido: transporte.pesoNotaGramas / 1000,
      peso_bruto: transporte.pesoNotaGramas / 1000,
      end_entrega: false,
      informacoes_complementares: `Pedido ${idInt}`,
      cond_pgto: false,
      forma_pgto: FORMA_REMESSA_ANTES_DA_VENDA,
      pgto_is_configurado: true
    })
    .select("id, ref")
    .single();

  if (erroNota || !novaNota) {
    return { ok: false, motivo: `Não foi possível criar a nota de remessa: ${erroNota?.message ?? "erro desconhecido"}.` };
  }

  // 7. Itens do pedido, com o CFOP e a tributacao da REMESSA.
  const valoresDosItens = valoresDosItensDaNota(proposta.itens, bonusDaProposta(proposta.bonusTabelaEspecial));
  const itensInsert = itensDaNotaPelaProposta(proposta, {
    idNota: String(novaNota.id),
    ref: String(novaNota.ref),
    idInt,
    cfop: cfopDosItens,
    tributacao,
    pesoPorItem: transporte.pesoPorItem,
    valoresDosItens
  });
  const { error: erroItens } = await client.from("notas_fiscais_itens").insert(itensInsert);
  if (erroItens) {
    console.error("[RemessaService] Erro ao gravar os itens da remessa antecipada:", erroItens);
  }

  // 8. Totais pelo banco: itens menos o desconto geral, sem frete.
  try {
    await client.rpc("fn_recalcular_totais_nfe", { p_ref: novaNota.ref });
  } catch (err) {
    console.warn("[RemessaService] fn_recalcular_totais_nfe falhou na remessa antecipada:", err);
  }

  // 9. Uma linha so, forma 99 (Outros), no total da nota: o total que o banco
  //    calculou; sem ele, a mesma conta (itens menos desconto).
  const { data: notaComTotal } = await client
    .from("notas_fiscais")
    .select("valor_total_nf")
    .eq("id", novaNota.id)
    .maybeSingle();
  const totalDaConta =
    itensInsert.reduce((soma, item) => soma + Math.round((Number(item.valor_bruto) || 0) * 100), 0) / 100 - descontoGeral;
  const totalDaNota =
    Number((notaComTotal as { valor_total_nf?: number | string | null } | null)?.valor_total_nf) ||
    Math.round(totalDaConta * 100) / 100;
  const { error: erroPagamento } = await client.from("notas_fiscais_pagamentos").insert({
    id_int: idInt,
    ref: novaNota.ref,
    id_nota_fiscal: novaNota.id,
    numero_parcela: 1,
    total_parcelas: 1,
    data_vencimento: new Date().toISOString().split("T")[0],
    valor: totalDaNota,
    forma_pagamento: FORMA_REMESSA_ANTES_DA_VENDA,
    ativo: true
  });
  if (erroPagamento) {
    console.error("[RemessaService] Erro ao gravar o pagamento da remessa antecipada:", erroPagamento);
  }

  return { ok: true, id: String(novaNota.id), ref: String(novaNota.ref), idEndereco: endereco.id, reaproveitado: false };
}

export type CitacaoResultado =
  | { citou: true; numero: string; chave: string }
  | { citou: false };

/**
 * A VENDA cita a remessa antecipada nas informacoes adicionais (14/12/2026).
 *
 * Roda no PREPARO do envio da venda, depois do Salvar e antes de a nota virar
 * PRONTA_PARA_ENVIO — nao na emissao, porque editar `informacoes_complementares`
 * de nota pronta a devolve a PENDENTE (`fn_resetar_status_nfe_ao_editar`). Nota de
 * remessa nao cita nada; venda que ja cita nao muda; pedido sem remessa antecipada
 * autorizada sai exatamente como antes.
 */
export async function citarRemessaAntecipadaNaVenda(args: {
  id: string;
  idInt: number;
  tipoNota: string | null | undefined;
}): Promise<CitacaoResultado> {
  const client = getSupabaseClient();
  if (!client || !Number.isFinite(args.idInt) || args.idInt <= 0) return { citou: false };
  // Só a VENDA cita: remessa e devolução (21/12/2026) saem como estão.
  if (!ehNotaDeVenda(args.tipoNota)) return { citou: false };

  const { data: notasDoPedido } = await client
    .from("notas_fiscais")
    .select("id, ref, status, numero_nf, chave_nfe, ambiente, data_autorizacao, created_at, tipo_nota")
    .eq("id_int", args.idInt);
  const remessa = remessaAntecipadaAutorizada((notasDoPedido ?? []) as NotaParaRemessaAntecipada[]);
  if (!remessa) return { citou: false };

  const { data: vendaRow } = await client
    .from("notas_fiscais")
    .select("informacoes_complementares")
    .eq("id", args.id)
    .maybeSingle();
  const novoTexto = complementaresComCitacao(
    (vendaRow as { informacoes_complementares?: string | null } | null)?.informacoes_complementares,
    remessa
  );
  if (novoTexto === null) return { citou: false };

  const { error } = await client.from("notas_fiscais").update({ informacoes_complementares: novoTexto }).eq("id", args.id);
  if (error) {
    console.error("[RemessaService] Nao foi possivel citar a remessa na venda:", error.message);
    return { citou: false };
  }
  return { citou: true, numero: String(remessa.numero_nf ?? ""), chave: String(remessa.chave_nfe ?? "") };
}

/** O endereco gravado como destinatario da remessa, para a tela mostrar quem recebe. */
export type ResultadoRecebedor =
  | { ok: true; recebedor: string; cpfRecebedor: string }
  | { ok: false; motivo: string };

/**
 * Corrige NOME e CPF de quem recebe, no CADASTRO do endereço de entrega.
 *
 * ONDE O DADO MORA
 *   Em `enderecos.recebedor` e `enderecos.cpf_recebedor`, e continua morando lá
 *   — a nota não guarda cópia. Quem lê é `enderecoDaRemessa`, na criação da
 *   remessa, e `buscarEnderecoDestinatario`, na tela. Gravar aqui conserta o
 *   cadastro: a próxima remessa daquele endereço já nasce certa, e é por isso
 *   que a tela avisa, em texto, que a mudança não é só desta nota.
 *
 * POR QUE VALIDAR AQUI TAMBÉM
 *   A remessa é recusada sem nome ou sem CPF de 11 dígitos, e a recusa aparece
 *   tarde, na hora de emitir. Barrar na gravação é dizer a mesma coisa no
 *   momento em que dá para consertar. `isValidCpf` é A MESMA função do cadastro
 *   (`@/features/cadastros/utils/documento`) — CPF válido tem de significar a
 *   mesma coisa nas duas telas.
 *
 * O CPF É GRAVADO SÓ COM DÍGITOS. É o formato de 31 dos 51 endereços que têm
 * CPF hoje, e o que `soDigitos` espera dos dois lados. Máscara é coisa de
 * exibição.
 *
 * NÃO MEXE NO ENDEREÇO. Logradouro, número, bairro, cidade, UF e CEP são do
 * cadastro do cliente e continuam somente leitura na nota — corrigi-los aqui
 * mudaria para onde a mercadoria vai, que é outra decisão.
 */
export async function salvarRecebedorDoEndereco(args: {
  idEndereco: string;
  recebedor: string;
  cpfRecebedor: string;
}): Promise<ResultadoRecebedor> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, motivo: "Sem conexão com o banco." };

  const idEndereco = String(args.idEndereco ?? "").trim();
  if (!idEndereco) return { ok: false, motivo: "Esta nota não aponta um endereço de destinatário." };

  const nome = String(args.recebedor ?? "").trim().replace(/\s+/g, " ");
  if (!nome) {
    return { ok: false, motivo: "O nome de quem recebe é obrigatório: a remessa sai no nome dele." };
  }

  const cpf = soDigitos(args.cpfRecebedor);
  if (!documentoDoRecebedorEhValido(cpf)) {
    return { ok: false, motivo: "Documento do recebedor inválido. Informe um CPF de 11 dígitos ou um CNPJ de 14." };
  }

  const { data, error } = await client
    .from("enderecos")
    .update({ recebedor: nome, cpf_recebedor: cpf })
    .eq("id", idEndereco)
    .select("id");

  if (error) {
    console.error("[RemessaService] Erro ao salvar o recebedor do endereco:", error.message);
    return { ok: false, motivo: error.message };
  }
  if (!data || data.length === 0) {
    return { ok: false, motivo: "O endereço não foi encontrado no cadastro." };
  }

  return { ok: true, recebedor: nome, cpfRecebedor: cpf };
}

export async function buscarEnderecoDestinatario(id: string | null | undefined): Promise<EnderecoDaRemessa | null> {
  const client = getSupabaseClient();
  const idEndereco = String(id ?? "").trim();
  if (!client || !idEndereco) return null;
  const { data } = await client
    .from("enderecos")
    .select("id, recebedor, cpf_recebedor, endereco, numero, complemento, bairro, cidade, uf, cep")
    .eq("id", idEndereco)
    .maybeSingle();
  return (data as EnderecoDaRemessa | null) ?? null;
}
