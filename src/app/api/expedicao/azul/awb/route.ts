import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { autenticarOperadorExpedicao } from "@/features/expedicao/services/azul-auth.server";
import { carregarContextoAzul, type ParticipanteAzul } from "@/features/expedicao/services/azul-awb.server";
import {
  awbsExistentes,
  decidirRastreioAwb,
  textoConhecimentoAzul,
  mensagemAwbExistente,
  extrairAwb,
  mesmaAwbAzul,
  motivoComAwbCancelada,
  numeroPedidoDaEmissaoAzul,
  opcoesDeRetiradaAzul,
  retiradaAtendeServico,
  servicoAzulDaProposta,
  TAXA_COLETA_AZUL,
  TIPO_ENTREGA_AZUL,
  validarNaturezaProduto,
  validarPesoDoServico,
  validarVolumes,
  volumesParaGravar,
  type ServicoAzul,
  type VolumeAzul
} from "@/features/expedicao/lib/azul-awb";
import { chamarAzul, lerConfigAzul, localizarBaseDestino } from "@/lib/azul/edi";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Teto da funcao: a emissao encadeia autenticacao (ate 30 s) e Enviar (ate 30 s).
// Sem isto a Vercel pode cortar a rota no meio do Enviar, deixando o pedido em
// EMITINDO com a AWB possivelmente criada na Azul. 60 s e o teto ja usado pelas
// rotas fiscais deste projeto.
export const maxDuration = 60;

/**
 * Emite a AWB da Azul Logistica para uma expedicao.
 *
 * A EMISSAO CRIA CONTRATO E COBRANCA REAIS e a API nao tem chave de
 * idempotencia: UMA AWB POR EXPEDICAO, sem excecao. Por isso a ordem e fixa:
 *
 *   1. valida tudo (permissao, regras, corpo) — nada escrito ainda;
 *   2. RESERVA no banco com UPDATE condicional (azul_awb nula e azul_status
 *      nulo -> EMITINDO), decidindo pela linha que o proprio UPDATE devolve (RETURNING), nao por contagem.
 *      Duplo clique ou segunda aba perdem aqui, antes de falar com a Azul;
 *   3. chama a Azul;
 *   4. HasErrors=true -> libera a reserva e devolve o ErrorText, sem AWB;
 *      timeout/queda/5xx -> marca INCERTA e NAO libera (alguem confere na Azul);
 *      sucesso -> grava a AWB com UPDATE condicional (status EMITINDO e AWB nula).
 *
 * Nunca loga senha, token nem o payload; so o numero do pedido e o desfecho.
 */

type CorpoEmissao = {
  id_int?: number;
  servico?: string;
  /** Ignorado: a entrega e sempre "Aeroporto" (retira na base). */
  tipo_entrega?: string;
  natureza?: string;
  unidade_destino?: string;
  volumes?: Array<Partial<VolumeAzul>>;
  destinatario?: { ie?: string; isento?: boolean; email?: string; telefone?: string };
  /** O operador viu o aviso de AWB ja existente e confirmou emitir outra (15/12/2026). */
  confirmar_awb_existente?: boolean;
};

const erro = (message: string, status: number, extra?: Record<string, unknown>) =>
  NextResponse.json({ success: false, message, ...extra }, { status });

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as CorpoEmissao | null;
  const idInt = Number(body?.id_int);
  if (!body || !Number.isInteger(idInt) || idInt <= 0) return erro("id_int inválido.", 400);

  const auth = await autenticarOperadorExpedicao(request);
  if ("resposta" in auth) return auth.resposta;
  const { supabase, nome } = auth.ator;

  const cfg = lerConfigAzul();
  if (!cfg.ok) return erro(cfg.mensagem, 503);
  const config = cfg.config;

  // SERVICO = o do frete escolhido na proposta (decisao do Everton, 21/12/2026). A tela
  // nao escolhe: `body.servico` e ignorado e o servidor le `cotacao_frete` (escolhido).
  const { data: freteEscolhido, error: erroFrete } = await supabase
    .from("cotacao_frete")
    .select("servico")
    .eq("id_int", idInt)
    .eq("escolhido", true)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (erroFrete) return erro("Não consegui ler o frete escolhido na proposta. Nada foi enviado à Azul.", 500);
  const servicoProposta = servicoAzulDaProposta(freteEscolhido?.servico as string | null | undefined);
  if (!servicoProposta.ok) return erro(servicoProposta.mensagem, 422, { code: servicoProposta.codigo });
  const servico: ServicoAzul = servicoProposta.servico;
  // Natureza e volumes (com medidas): o operador informa, sem valor padrao.
  // Sem coleta e sem entrega (regra da Ideal, 09/12/2026): sempre retira na base.
  // `body.tipo_entrega` e ignorado de proposito.
  const tipoEntrega = TIPO_ENTREGA_AZUL;

  const natureza = String(body.natureza ?? "").trim();
  const erroNatureza = validarNaturezaProduto(natureza);
  if (erroNatureza) return erro(erroNatureza, 422);

  const volumes: VolumeAzul[] = (Array.isArray(body.volumes) ? body.volumes : []).map((v) => ({
    altura: Number(v.altura),
    largura: Number(v.largura),
    comprimento: Number(v.comprimento),
    pesoKg: Number(v.pesoKg),
    quantidade: Number(v.quantidade)
  }));
  const erroVolumes = validarVolumes(volumes);
  if (erroVolumes) return erro(erroVolumes, 422);
  const erroPeso = validarPesoDoServico(servico, volumes);
  if (erroPeso) return erro(erroPeso, 422, { code: "ECOMM_ACIMA_DO_LIMITE" });

  // Regras do pedido (CIF, NF-e, sem AWB, cadastros completos).
  const r = await carregarContextoAzul(supabase, idInt);
  if (!r.ok) return erro(r.message, r.status, { code: r.code });
  const { ctx } = r;

  // Completa so o que o cadastro nao tem, e so com o que o operador digitou.
  const ieInformada = body.destinatario?.isento ? "ISENTO" : String(body.destinatario?.ie ?? "").trim();
  const destinatario: ParticipanteAzul = {
    ...ctx.destinatario,
    IENumero: ctx.destinatario.IENumero || ieInformada,
    Contato: {
      ...ctx.destinatario.Contato,
      Email: ctx.destinatario.Contato.Email || String(body.destinatario?.email ?? "").trim(),
      Telefone: ctx.destinatario.Contato.Telefone || String(body.destinatario?.telefone ?? "").trim()
    }
  };
  // O operador pode corrigir a IE do cadastro no modal.
  if (ieInformada) destinatario.IENumero = ieInformada;
  if (!destinatario.IENumero) return erro("Informe a inscrição estadual do destinatário ou marque Isento.", 422, { code: "SEM_IE" });
  if (!destinatario.Contato.Email) return erro("Informe o e-mail do destinatário.", 422, { code: "SEM_EMAIL" });
  if (!destinatario.Contato.Telefone) return erro("Informe o telefone do destinatário.", 422, { code: "SEM_TELEFONE" });

  // BASE DE RETIRADA = a escolhida pela Expedicao (decisao do Everton, 21/12/2026, caso
  // 26869). So vale base elegivel de `azul_unidades` na UF do destino ou a que a Azul
  // localiza para o CEP (a sugestao, mesmo fora da tabela). Sem escolha, vale a sugestao.
  // A Azul (LocalizarUnidades, leitura) so e consultada quando a base nao esta na tabela:
  // cada chamada a mais encurta o tempo que sobra para o Enviar (maxDuration 60 s).
  let unidadeDestino = String(body.unidade_destino ?? "").trim().toUpperCase();
  const ufDestino = String(ctx.destinatario.Estado ?? "").trim().toUpperCase();
  const { data: unidadesUf, error: erroUnidades } = await supabase
    .from("azul_unidades")
    .select("base, nome, cidade, uf, servicos")
    .eq("elegivel", true)
    .eq("uf", ufDestino);
  if (erroUnidades) return erro("Não consegui conferir a base de retirada. Nada foi enviado à Azul.", 500);
  const naTabela = Boolean(unidadeDestino) && (unidadesUf ?? []).some((u) => String(u.base).trim().toUpperCase() === unidadeDestino);
  const localizada = naTabela ? null : await localizarBaseDestino(config, ctx.cepDestino);
  if (!unidadeDestino) unidadeDestino = localizada?.base ?? "";
  if (!unidadeDestino) {
    return erro("Não localizei a base de destino da Azul para este CEP. Escolha a base de retirada no Despachar.", 422, { code: "SEM_BASE" });
  }
  const escolhida = opcoesDeRetiradaAzul(unidadesUf ?? [], localizada, { cidade: ctx.destinatario.Endereco.Cidade, uf: ufDestino }).find(
    (u) => u.base === unidadeDestino
  );
  if (!escolhida) {
    return erro(`A base ${unidadeDestino} não é uma base de retirada da Azul em ${ufDestino}. Escolha outra na lista.`, 422, { code: "BASE_INVALIDA" });
  }
  if (!retiradaAtendeServico(escolhida, servico)) {
    return erro(`A base ${unidadeDestino} não atende o serviço ${servico} da Azul. Escolha outra na lista.`, 422, { code: "BASE_SEM_SERVICO" });
  }

  // 1b. AWB JA EXISTENTE no pedido ou no mesmo despacho (principal e complementos):
  // so emite com confirmacao explicita (caso 26228/26582, 15/12/2026).
  const { data: vinculo } = await supabase.from("propostas").select("id_int_pedido_principal").eq("id_int", idInt).maybeSingle();
  const principal = Number(vinculo?.id_int_pedido_principal) || idInt;
  const { data: complementos } = await supabase.from("propostas").select("id_int").eq("id_int_pedido_principal", principal);
  const doDespacho = [...new Set([idInt, principal, ...(complementos ?? []).map((c) => Number(c.id_int))])];
  const { data: expsDoDespacho, error: erroDespacho } = await supabase
    .from("expedicoes")
    .select("id_int, azul_awb, azul_status, codigo_rastreamento")
    .in("id_int", doDespacho);
  if (erroDespacho) return erro("Não consegui conferir se o pedido já tem AWB. Nada foi enviado à Azul.", 500);
  const existentes = awbsExistentes(
    (expsDoDespacho ?? []).map((e) => ({
      idInt: Number(e.id_int),
      // AWB do Vibe cancelada na Azul nao conta; o conhecimento do pedido continua contando.
      azulAwb: e.azul_status === "CANCELADA" ? null : ((e.azul_awb as string | null) ?? null),
      codigoRastreamento: (e.codigo_rastreamento as string | null) ?? null
    }))
  );
  if (existentes.length > 0 && body.confirmar_awb_existente !== true) {
    return erro(mensagemAwbExistente(idInt, existentes), 409, { code: "JA_TEM_AWB", existentes });
  }
  if (existentes.length > 0) console.warn(`[azul-awb] #${idInt}: emissao confirmada com AWB ja existente no despacho.`);

  // 2. RESERVA. Condicional: so passa quem ve a AWB nula e nenhuma emissao em curso.
  // Depois de AWB cancelada com motivo (21/12/2026, caso 26869): passa quem ve a MESMA
  // AWB ainda CANCELADA. O banco exige azul_awb nulo em EMITINDO, entao o numero da
  // AWB cancelada vai para o motivo ("AWB 28143345: ..."); emitido_em/por e cancelada_* ficam.
  const anterior = ctx.awbCancelada;
  const reserva = anterior
    ? supabase
        .from("expedicoes")
        .update({ azul_status: "EMITINDO", azul_awb: null, azul_cancelada_motivo: motivoComAwbCancelada(anterior.awb, anterior.motivo) })
        .eq("id_int", idInt)
        .eq("azul_status", "CANCELADA")
        .eq("azul_awb", anterior.awb)
    : supabase.from("expedicoes").update({ azul_status: "EMITINDO" }).eq("id_int", idInt).is("azul_awb", null).is("azul_status", null);
  const { data: reservada, error: erroReserva } = await reserva.select("id_int").maybeSingle();
  if (anterior && reservada) console.info(`[azul-awb] #${idInt}: nova emissao depois da AWB ${anterior.awb} cancelada.`);
  if (erroReserva) return erro("Não foi possível reservar a emissão. Nada foi enviado à Azul.", 500);
  if (!reservada) {
    return erro("Já existe emissão em andamento, incerta ou concluída para este pedido. Recarregue a tela.", 409, { code: "RESERVA_NEGADA" });
  }

  const tomador: ParticipanteAzul = { ...ctx.emitente, Tipo: "Tomador" };
  const payload: Record<string, unknown> = {
    FormaPagamento: "PX",
    // Conta corrente da empresa do pedido (= emitente da NF-e, conferido no contexto), 17/12/2026.
    ContaCorrente: ctx.emitente.CnpjCpf,
    TipoEntrega: tipoEntrega,
    TaxaColeta: TAXA_COLETA_AZUL,
    SiglaServico: servico,
    UnidadeOrigemSigla: config.unidadeOrigem,
    UnidadeDestinoSigla: unidadeDestino,
    ProdutoNatureza: natureza,
    SeguroProprio: config.seguroProprio,
    ...(config.seguroApolice ? { SeguroApolice: config.seguroApolice } : {}),
    ListaDocumentos: [
      {
        TipoDocumento: "NFe",
        DataEmissao: ctx.nota.dataEmissao,
        ValorTotal: ctx.nota.valorTotal,
        ChaveAcesso: ctx.nota.chave
      }
    ],
    ListaEmbalagens: volumes.map((v, i) => ({
      ItemNumero: i + 1,
      Altura: v.altura,
      Largura: v.largura,
      Comprimento: v.comprimento,
      PesoRealUnitario: v.pesoKg,
      Quantidade: v.quantidade
    })),
    ListaParticipantes: [ctx.emitente, destinatario, tomador],
    // Numero do pedido: a etiqueta (ImpressaoEtiqueta) e o rastreio aceitam busca por ele.
    // Depois de AWB cancelada vai "26869-28143345": com o mesmo numero a Azul devolveu a cancelada.
    NumeroPedido: numeroPedidoDaEmissaoAzul(idInt, ctx.awbCancelada?.awb)
  };

  // Recusa da Azul: volta ao estado de antes (sem AWB, ou a AWB cancelada com o motivo original).
  const liberarReserva = async () => {
    const { error } = await supabase
      .from("expedicoes")
      .update(anterior ? { azul_status: "CANCELADA", azul_awb: anterior.awb, azul_cancelada_motivo: anterior.motivo } : { azul_status: null })
      .eq("id_int", idInt)
      .eq("azul_status", "EMITINDO")
      .is("azul_awb", null);
    if (error) console.error(`[azul-awb] #${idInt}: reserva NAO liberada apos recusa da Azul (azul_status segue EMITINDO).`);
  };
  const marcarIncerta = async () => {
    const { error } = await supabase
      .from("expedicoes")
      .update({ azul_status: "INCERTA" })
      .eq("id_int", idInt)
      .eq("azul_status", "EMITINDO")
      .is("azul_awb", null);
    if (error) console.error(`[azul-awb] #${idInt}: nao consegui marcar INCERTA (azul_status segue EMITINDO).`);
  };

  // 3. Chamada a Azul.
  const resposta = await chamarAzul(config, "/api/EmissaoAWB/Enviar", payload);

  // 4a. Recusa: nada foi criado la. Libera e mostra o texto da Azul.
  if (resposta.desfecho === "erro") {
    await liberarReserva();
    console.warn(`[azul-awb] #${idInt}: recusada pela Azul (${config.ambiente}).`);
    return erro(resposta.texto, 422, { code: "AZUL_RECUSOU" });
  }

  // 4b. Sem resposta: a Azul pode ter criado a AWB. NAO libera sozinho.
  // Formato do Value ainda nao visto: so aceita um numero reconhecivel; o resto vira INCERTA.
  const awb = resposta.desfecho === "ok" ? (extrairAwb(resposta.value) ?? "") : "";
  if (resposta.desfecho === "incerto" || !awb) {
    await marcarIncerta();
    console.warn(`[azul-awb] #${idInt}: emissao INCERTA (${config.ambiente}).`);
    return erro(
      "Emissão incerta: a Azul não respondeu com a AWB. Confira no portal da Azul se ela foi criada antes de tentar de novo. " +
        "O pedido fica travado até essa conferência.",
      502,
      { code: "INCERTA" }
    );
  }

  // 4b2. A Azul devolveu a AWB JA CANCELADA (caso 26869, 21/12/2026): nada novo foi criado.
  // Volta o pedido a CANCELADA e recusa, para nao gravar AWB morta como ativa.
  if (ctx.awbCancelada && mesmaAwbAzul(awb, ctx.awbCancelada.awb)) {
    await liberarReserva();
    console.warn(`[azul-awb] #${idInt}: a Azul devolveu a AWB cancelada ${ctx.awbCancelada.awb}; nada gravado.`);
    return erro(
      `A Azul devolveu a AWB ${ctx.awbCancelada.awb}, que está cancelada, em vez de criar uma nova. Nenhuma AWB nova foi criada e o pedido continua com a AWB cancelada. Não imprima etiqueta nem minuta: fale com o ADM.`,
      409,
      { code: "AZUL_DEVOLVEU_CANCELADA" }
    );
  }

  // 4c. Sucesso: grava com UPDATE condicional.
  const { data: gravada, error: erroGravar } = await supabase
    .from("expedicoes")
    .update({ azul_awb: awb, azul_status: "EMITIDA", azul_emitida_em: new Date().toISOString(), azul_emitida_por: nome })
    .eq("id_int", idInt)
    .eq("azul_status", "EMITINDO")
    .is("azul_awb", null)
    .select("id_int")
    .maybeSingle();
  if (erroGravar || !gravada) {
    await marcarIncerta();
    console.error(`[azul-awb] #${idInt}: AWB ${awb} emitida na Azul mas NAO gravada.`);
    return erro(
      `A Azul emitiu a AWB ${awb}, mas não consegui gravá-la no pedido. Anote o número e avise o suporte; o pedido ficou travado.`,
      500,
      { code: "AWB_NAO_GRAVADA", awb }
    );
  }

  console.info(`[azul-awb] #${idInt}: AWB emitida (${config.ambiente}).`);

  // 5. Depois da AWB gravada, e sem desfazer nada se falhar: medidas e rastreio.
  // Medidas em `azul_volumes` (migration 20261209b). Escrita separada de proposito:
  // sem a coluna, a emissao continua valendo e so as medidas ficam sem registro.
  const { error: erroGravarVolumes } = await supabase
    .from("expedicoes")
    .update({ azul_volumes: volumesParaGravar(volumes) })
    .eq("id_int", idInt);
  if (erroGravarVolumes) console.warn(`[azul-awb] #${idInt}: medidas dos volumes NAO gravadas (${erroGravarVolumes.code ?? "erro"}).`);

  // Base de retirada em `azul_base_destino` (migration 20261221a). Escrita separada, como as
  // medidas: sem a coluna, a AWB continua valendo (a base tambem fica na Azul e volta na
  // etiqueta e na minuta).
  const { error: erroGravarBase } = await supabase.from("expedicoes").update({ azul_base_destino: unidadeDestino }).eq("id_int", idInt);
  if (erroGravarBase) console.warn(`[azul-awb] #${idInt}: base de retirada NAO gravada (${erroGravarBase.code ?? "erro"}).`);

  const rastreio = await gravarAwbComoRastreio(supabase, idInt, awb, servico);

  return NextResponse.json({ success: true, awb, ambiente: config.ambiente, rastreio, medidasGravadas: !erroGravarVolumes, baseDestino: unidadeDestino });
}

/**
 * A AWB vira o Conhecimento da expedicao e da OS (as telas antigas leem a OS), no
 * formato que a Expedicao digita ("AWB: <numero> AZUL LOGÍSTICA <SERVICO>"), mas so
 * onde o campo esta vazio: conhecimento digitado pela Expedicao nao e apagado.
 * A OS e espelhada mesmo quando a expedicao ja tinha a mesma AWB (caso 26790, 21/12/2026).
 */
async function gravarAwbComoRastreio(
  supabase: SupabaseClient,
  idInt: number,
  awb: string,
  servico: string
): Promise<{ decisao: "gravar" | "igual" | "manter" | "falhou"; atual: string | null; texto: string }> {
  const texto = textoConhecimentoAzul(awb, servico);
  const { data: exp, error } = await supabase.from("expedicoes").select("codigo_rastreamento").eq("id_int", idInt).maybeSingle();
  if (error || !exp) {
    console.warn(`[azul-awb] #${idInt}: nao li o conhecimento para gravar a AWB (${error?.code ?? "sem linha"}).`);
    return { decisao: "falhou", atual: null, texto };
  }
  const atual = (exp.codigo_rastreamento as string | null) ?? null;
  const decisao = decidirRastreioAwb(atual, awb);
  if (decisao === "manter") return { decisao, atual, texto };

  if (decisao === "gravar") {
    const { data: gravou, error: erroExp } = await supabase
      .from("expedicoes")
      .update({ codigo_rastreamento: texto })
      .eq("id_int", idInt)
      .or("codigo_rastreamento.is.null,codigo_rastreamento.eq.")
      .select("id_int")
      .maybeSingle();
    if (erroExp || !gravou) {
      console.warn(`[azul-awb] #${idInt}: AWB nao gravada como conhecimento da expedicao (${erroExp?.code ?? "nenhuma linha"}).`);
      return { decisao: "falhou", atual, texto };
    }
  }
  const { error: erroOs } = await supabase
    .from("propostas_os")
    .update({ codigo_rastreamento: decisao === "gravar" ? texto : atual })
    .eq("id_int", idInt)
    .or("codigo_rastreamento.is.null,codigo_rastreamento.eq.");
  if (erroOs) console.warn(`[azul-awb] #${idInt}: falha ao espelhar a AWB na OS (${erroOs.code ?? "erro"}).`);
  return { decisao, atual, texto: decisao === "gravar" ? texto : (atual ?? texto) };
}
