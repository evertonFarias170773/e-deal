import { getSupabaseClient } from "@/lib/supabase/client";
import { getNaturezasOperacaoNfe, proximoSufixoRefNfe } from "@/features/nfe/services/nfe.service";
import {
  FINALIDADE_DEVOLUCAO,
  FORMA_SEM_PAGAMENTO,
  MODALIDADE_SEM_FRETE,
  STATUS_DEVOLUCAO_REABRIVEL,
  TIPO_DOCUMENTO_ENTRADA,
  cfopDaDevolucao,
  conferirEscolha,
  marcaDoItemDevolvido,
  motivoParaNaoDevolver,
  saldoDevolvivel,
  soDigitos,
  valorDoItemDevolvido,
  type EscolhaDeItem,
  type ItemDaVenda,
  type NotaDeDevolucaoExistente,
  type NotaDeVendaParaDevolucao,
  type SaldoDoItem
} from "@/lib/fiscal/devolucao-venda";
import { TIPO_NOTA_DEVOLUCAO } from "@/lib/fiscal/tipo-nota";

/**
 * O rascunho da NF-e de DEVOLUÇÃO DE VENDA (21/12/2026). As regras estão em
 * `@/lib/fiscal/devolucao-venda`; aqui só se lê e se grava.
 *
 * Caminho próprio, como a remessa: não toca em `createOrReuseNfeDraft`, que
 * emite todas as notas de venda.
 */

const COLUNAS_VENDA =
  "id, ref, id_int, id_cliente, id_empresa, status, ambiente, tipo_nota, numero_nf, serie, chave_nfe, valor_desconto, " +
  "consumidor_final, presenca_comprador, tipo_contribuinte, id_endereco_destinatario, dest_nome, dest_logradouro, " +
  "dest_numero, dest_complemento, dest_bairro, payload_envio";

const COLUNAS_ITEM_VENDA =
  "numero_item, codigo_produto, id_produto, id_produtos_proposta, descricao, ncm, unidade_comercial, unidade_tributavel, " +
  "quantidade, valor_unitario, valor_unitario_tributavel, icms_origem, icms_situacao_tributaria, pis_situacao_tributaria, " +
  "cofins_situacao_tributaria, peso_unitario_gramas";

type VendaRow = NotaDeVendaParaDevolucao & Record<string, unknown>;
type ItemVendaRow = Record<string, unknown>;

export type DadosDaDevolucao =
  | {
      ok: true;
      venda: { ref: string; idInt: number; numero: string; chave: string };
      saldos: SaldoDoItem[];
      rascunhoAberto: { id: string; ref: string } | null;
    }
  | { ok: false; motivo: string };

export type DevolucaoResultado =
  | { ok: true; id: string; ref: string; reaproveitado: boolean }
  | { ok: false; motivo: string };

const paraItemDaVenda = (item: ItemVendaRow): ItemDaVenda => ({
  numero_item: Number(item.numero_item),
  descricao: (item.descricao as string | null) ?? null,
  quantidade: Number(item.quantidade) || 0,
  valor_unitario: Number(item.valor_unitario) || 0
});

/** Lê a venda, os itens dela e as devoluções que já a referenciam. */
async function lerVendaEDevolucoes(refVenda: string) {
  const client = getSupabaseClient();
  if (!client) return { ok: false as const, motivo: "Sem conexão com o banco." };

  const { data: vendaRow, error: erroVenda } = await client
    .from("notas_fiscais")
    .select(COLUNAS_VENDA)
    .eq("ref", refVenda)
    .maybeSingle();
  if (erroVenda) return { ok: false as const, motivo: `Não foi possível ler a nota de venda: ${erroVenda.message}.` };

  const venda = (vendaRow ?? null) as VendaRow | null;
  const motivo = motivoParaNaoDevolver(venda);
  if (motivo || !venda) return { ok: false as const, motivo: motivo ?? "A nota de venda não foi encontrada no Vibe." };

  const [{ data: itensRows, error: erroItens }, { data: devolucoesRows, error: erroDevolucoes }] = await Promise.all([
    client.from("notas_fiscais_itens").select(COLUNAS_ITEM_VENDA).eq("ref", refVenda).eq("ativo", true).order("numero_item", { ascending: true }),
    client
      .from("notas_fiscais")
      .select("id, ref, status")
      .eq("tipo_nota", TIPO_NOTA_DEVOLUCAO)
      .eq("chave_nfe_referenciada", soDigitos(venda.chave_nfe))
  ]);
  if (erroItens) return { ok: false as const, motivo: `Não foi possível ler os itens da venda: ${erroItens.message}.` };
  if (erroDevolucoes) return { ok: false as const, motivo: `Não foi possível ler as devoluções desta venda: ${erroDevolucoes.message}.` };

  const itens = (itensRows ?? []) as unknown as ItemVendaRow[];
  if (itens.length === 0) return { ok: false as const, motivo: `A nota de venda ${refVenda} não tem itens ativos.` };

  const notasDevolucao = (devolucoesRows ?? []) as Array<{ id: string; ref: string | null; status: string | null }>;
  const refsDevolucao = notasDevolucao.map((n) => String(n.ref ?? "")).filter(Boolean);
  const itensPorRef = new Map<string, NotaDeDevolucaoExistente["itens"]>();
  if (refsDevolucao.length > 0) {
    const { data: itensDevolucao, error: erroItensDevolucao } = await client
      .from("notas_fiscais_itens")
      .select("ref, observacao, quantidade, ativo")
      .in("ref", refsDevolucao);
    if (erroItensDevolucao) {
      return { ok: false as const, motivo: `Não foi possível ler os itens das devoluções: ${erroItensDevolucao.message}.` };
    }
    for (const linha of (itensDevolucao ?? []) as Array<{ ref: string; observacao: string | null; quantidade: number | null; ativo: boolean | null }>) {
      const lista = itensPorRef.get(linha.ref) ?? [];
      lista.push(linha);
      itensPorRef.set(linha.ref, lista);
    }
  }

  const devolucoes = notasDevolucao.map((linha) => ({
    id: String(linha.id),
    ref: String(linha.ref ?? ""),
    status: String(linha.status ?? ""),
    itens: itensPorRef.get(String(linha.ref ?? "")) ?? []
  }));

  return { ok: true as const, client, venda, itens, devolucoes };
}

/** O que a tela precisa para montar a escolha: vendido, já devolvido e saldo por item. */
export async function dadosParaDevolucao(refVenda: string): Promise<DadosDaDevolucao> {
  const lido = await lerVendaEDevolucoes(refVenda);
  if (!lido.ok) return lido;
  const rascunho = lido.devolucoes.find((d) => STATUS_DEVOLUCAO_REABRIVEL.includes(d.status.toUpperCase()));
  return {
    ok: true,
    venda: {
      ref: refVenda,
      idInt: Number(lido.venda.id_int),
      numero: String(lido.venda.numero_nf ?? ""),
      chave: soDigitos(lido.venda.chave_nfe)
    },
    // O rascunho aberto não entra na conta: se a pessoa abrir, é ele que vale.
    saldos: saldoDevolvivel(refVenda, lido.itens.map(paraItemDaVenda), lido.devolucoes, rascunho?.ref ?? null),
    rascunhoAberto: rascunho ? { id: rascunho.id, ref: rascunho.ref } : null
  };
}

/**
 * Cria o rascunho da devolução com os itens e as quantidades escolhidos.
 *
 * Se já houver um rascunho aberto desta venda, ele é devolvido (como a remessa
 * faz): duas devoluções em rascunho da mesma venda furariam a conta do saldo.
 */
export async function criarRascunhoDevolucao(refVenda: string, escolha: EscolhaDeItem[]): Promise<DevolucaoResultado> {
  const lido = await lerVendaEDevolucoes(refVenda);
  if (!lido.ok) return lido;
  const { client, venda, itens, devolucoes } = lido;

  const rascunho = devolucoes.find((d) => STATUS_DEVOLUCAO_REABRIVEL.includes(d.status.toUpperCase()));
  if (rascunho) return { ok: true, id: rascunho.id, ref: rascunho.ref, reaproveitado: true };

  if ((Number(venda.valor_desconto) || 0) > 0) {
    return {
      ok: false,
      motivo: "A nota de venda tem desconto no total. A devolução por aqui ainda não reparte desconto; fale com o Financeiro."
    };
  }

  const saldos = saldoDevolvivel(refVenda, itens.map(paraItemDaVenda), devolucoes);
  const problemas = conferirEscolha(saldos, escolha);
  if (problemas.length > 0) return { ok: false, motivo: problemas.join(" ") };

  // Natureza e CFOP pela UF: a da empresa contra a do destinatário da venda.
  const payloadVenda = (venda.payload_envio ?? {}) as Record<string, unknown>;
  const { data: empresaRow } = await client.from("empresas").select("uf").eq("id", Number(venda.id_empresa)).maybeSingle();
  const ufEmitente = String((empresaRow as { uf?: string | null } | null)?.uf ?? payloadVenda.uf_emitente ?? "");
  const cfop = cfopDaDevolucao(ufEmitente, String(payloadVenda.uf_destinatario ?? ""));
  if (!cfop) return { ok: false, motivo: "Não foi possível saber a UF da empresa ou a do cliente na nota de venda." };

  const catalogo = await getNaturezasOperacaoNfe();
  const natureza = catalogo.find((linha) => linha.cfop === cfop);
  if (!natureza) {
    return { ok: false, motivo: `O catálogo de naturezas não tem o CFOP ${cfop}. Cadastre-o em Naturezas de Operação.` };
  }

  const idInt = Number(venda.id_int);
  const porNumero = new Map(itens.map((item) => [Number(item.numero_item), item]));
  const escolhidos = escolha
    .filter((e) => Number(e.quantidade) > 0)
    .sort((a, b) => a.numero_item - b.numero_item)
    .map((e) => ({ escolha: e, item: porNumero.get(e.numero_item) as ItemVendaRow }));

  const totalProdutos = Number(
    escolhidos.reduce((soma, { escolha: e, item }) => soma + valorDoItemDevolvido(e.quantidade, Number(item.valor_unitario) || 0), 0).toFixed(2)
  );
  const pesoGramas = escolhidos.reduce(
    (soma, { escolha: e, item }) => soma + (Number(item.peso_unitario_gramas) || 0) * e.quantidade,
    0
  );

  const sufixo = await proximoSufixoRefNfe(idInt);
  const ref = `NFE-${idInt}-${String(sufixo).padStart(3, "0")}`;
  const numeroVenda = String(venda.numero_nf ?? "").trim();
  const serieVenda = String(venda.serie ?? "").trim();
  const chaveVenda = soDigitos(venda.chave_nfe);

  const { data: novaNota, error: erroNota } = await client
    .from("notas_fiscais")
    .insert({
      id_int: idInt,
      id_cliente: venda.id_cliente,
      id_empresa: venda.id_empresa,
      ref,
      // Como em todo rascunho: a emissão sincroniza o ambiente com a empresa.
      ambiente: "homologacao",
      modelo: "55",
      status: "PENDENTE",
      tipo_nota: TIPO_NOTA_DEVOLUCAO,
      chave_nfe_referenciada: chaveVenda,
      natureza_operacao: natureza.natureza,
      drop_natureza_op: natureza.descricao,
      tipo_documento: TIPO_DOCUMENTO_ENTRADA,
      finalidade_emissao: FINALIDADE_DEVOLUCAO,
      // Quem devolve é quem comprou: os mesmos dados do destinatário da venda.
      consumidor_final: venda.consumidor_final ?? null,
      presenca_comprador: venda.presenca_comprador ?? null,
      tipo_contribuinte: venda.tipo_contribuinte ?? null,
      id_endereco_destinatario: venda.id_endereco_destinatario ?? null,
      dest_nome: venda.dest_nome ?? null,
      dest_logradouro: venda.dest_logradouro ?? null,
      dest_numero: venda.dest_numero ?? null,
      dest_complemento: venda.dest_complemento ?? null,
      dest_bairro: venda.dest_bairro ?? null,
      valor_produtos: totalProdutos,
      valor_desconto: 0,
      valor_frete: 0,
      valor_total_nf: totalProdutos,
      // Sem frete por enquanto (decisão do Everton, 21/12/2026).
      modalidade_frete: MODALIDADE_SEM_FRETE,
      transportadora: null,
      id_transportadora_cliente: null,
      quantidade_volumes: 1,
      especie_volumes: "CAIXA",
      peso_liquido: Number((pesoGramas / 1000).toFixed(3)),
      peso_bruto: Number((pesoGramas / 1000).toFixed(3)),
      end_entrega: false,
      informacoes_complementares:
        `Devolução de venda referente à NF-e ${numeroVenda}${serieVenda ? ` série ${serieVenda}` : ""}, chave ${chaveVenda}. Pedido ${idInt}`,
      cond_pgto: false,
      forma_pgto: "SEM PAGAMENTO",
      pgto_is_configurado: true
    })
    .select("id, ref")
    .single();

  if (erroNota || !novaNota) {
    return { ok: false, motivo: `Não foi possível criar a nota de devolução: ${erroNota?.message ?? "erro desconhecido"}.` };
  }

  // Itens: os da venda, na quantidade escolhida, com a tributação da venda e o CFOP da devolução.
  const itensInsert = escolhidos.map(({ escolha: e, item }, idx) => ({
    id_nota_fiscal: novaNota.id,
    ref: novaNota.ref,
    id_int: idInt,
    id_produtos_proposta: item.id_produtos_proposta ?? null,
    id_produto: item.id_produto ?? null,
    numero_item: idx + 1,
    codigo_produto: item.codigo_produto,
    descricao: item.descricao,
    ncm: item.ncm,
    cfop,
    unidade_comercial: item.unidade_comercial ?? "UN",
    unidade_tributavel: item.unidade_tributavel ?? "UN",
    quantidade: e.quantidade,
    valor_unitario: item.valor_unitario,
    valor_bruto: valorDoItemDevolvido(e.quantidade, Number(item.valor_unitario) || 0),
    quantidade_tributavel: e.quantidade,
    valor_unitario_tributavel: item.valor_unitario_tributavel ?? item.valor_unitario,
    icms_origem: item.icms_origem ?? 0,
    icms_situacao_tributaria: item.icms_situacao_tributaria ?? null,
    pis_situacao_tributaria: item.pis_situacao_tributaria ?? null,
    cofins_situacao_tributaria: item.cofins_situacao_tributaria ?? null,
    ativo: true,
    observacao: marcaDoItemDevolvido(refVenda, e.numero_item),
    peso_unitario_gramas: item.peso_unitario_gramas ?? 0,
    peso_total_gramas: Math.round((Number(item.peso_unitario_gramas) || 0) * e.quantidade)
  }));

  const { error: erroItens } = await client.from("notas_fiscais_itens").insert(itensInsert);
  if (erroItens) {
    // Sem itens a nota não serve: apaga o cabeçalho recém-criado para não ficar rascunho vazio.
    await client.from("notas_fiscais").delete().eq("id", novaNota.id);
    return { ok: false, motivo: `Não foi possível gravar os itens da devolução: ${erroItens.message}.` };
  }

  try {
    await client.rpc("fn_recalcular_totais_nfe", { p_ref: novaNota.ref });
  } catch (err) {
    console.warn("[DevolucaoService] fn_recalcular_totais_nfe falhou na devolução:", err);
  }

  // Forma 90, valor 0,00: a devolução não é cobrança. O alerta do banco recusa outra forma.
  const { error: erroPagamento } = await client.from("notas_fiscais_pagamentos").insert({
    id_int: idInt,
    ref: novaNota.ref,
    id_nota_fiscal: novaNota.id,
    numero_parcela: 1,
    total_parcelas: 1,
    data_vencimento: new Date().toISOString().split("T")[0],
    valor: 0,
    forma_pagamento: FORMA_SEM_PAGAMENTO,
    descricao_forma_pagamento: "Sem pagamento",
    ativo: true
  });
  if (erroPagamento) {
    console.error("[DevolucaoService] Erro ao gravar a forma 90 da devolução:", erroPagamento);
  }

  return { ok: true, id: String(novaNota.id), ref: String(novaNota.ref), reaproveitado: false };
}
