import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient as createServerSupabaseClient } from "@/lib/supabase/server";
import { verificarPermissaoServerSide } from "@/lib/auth/verificar-permissao";
import { consultarGateAcompanhar } from "@/features/expedicao/lib/gate-acompanhar";
import {
  idDestinatarioEtiquetaVigente,
  nomeDestinatarioVigente,
  telefoneComReserva
} from "@/features/expedicao/lib/destinatario-etiqueta";
import { idClienteFinalDaIntegracao } from "@/features/expedicao/lib/cliente-final-integracao.server";
import { idEnderecoEntregaVigente } from "@/features/expedicao/lib/endereco-entrega";
import { criarPrepostagem, correiosConfigurado, telefoneParaCorreios } from "@/lib/correios/cws";
import { resolverEmpresaRemetente } from "@/lib/correios/empresa-remetente";
import { COLUNAS_NOTA_DA_PREPOSTAGEM, notaParaPrepostagem } from "@/lib/correios/nota-da-prepostagem";
import type { NotaCandidata } from "@/lib/fiscal/nota-do-pedido";
import { resolverPesoExpedicao } from "@/features/expedicao/lib/peso";
import {
  ORIGEM_LOG_PREPOSTAGEM,
  codigoAtualDaPrepostagem,
  decidirGeracaoPrepostagem,
  motivoDaGeracaoPrepostagem
} from "@/features/expedicao/lib/regeracao-prepostagem";
import { cifPorTransportadora, normalizarTipoFrete } from "@/features/expedicao/lib/tipo-frete";
import { nomeTransportadoraCadastro } from "@/features/orcamentos/lib/modalidade-frete";
import type { ModalidadeFrete } from "@/features/expedicao/types";
import { reenvioBloqueiaPrepostagem } from "@/features/expedicao/lib/reenvio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!correiosConfigurado()) {
    return NextResponse.json({ success: false, message: "Correios não configurados no servidor." }, { status: 503 });
  }
  const body = (await request.json().catch(() => null)) as {
    id_int?: number;
    servico?: string;
    /** Confirmacao de que o usuario quer SUBSTITUIR a prepostagem viva, e o codigo que ele viu na tela. */
    substituir?: boolean;
    codigo_visto?: string;
  } | null;
  const idInt = Number(body?.id_int);
  const servico = body?.servico === "PAC" ? "PAC" : "SEDEX";
  if (!Number.isInteger(idInt) || idInt <= 0) {
    return NextResponse.json({ success: false, message: "id_int inválido." }, { status: 400 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
  const authHeader = request.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const supabase = token
    ? createSupabaseClient(url, anonKey, {
        global: { headers: { Authorization: `Bearer ${token}` } },
        auth: { persistSession: false, autoRefreshToken: false }
      })
    : await createServerSupabaseClient();

  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    return NextResponse.json({ success: false, message: "Sessão expirada." }, { status: 401 });
  }
  // Catálogo real de permissões usa "expedicao.processar" (não "expedicao.operar").
  const temPermissao = await verificarPermissaoServerSide(supabase, authData.user.id, "expedicao.processar");
  if (!temPermissao) {
    return NextResponse.json({ success: false, message: "Sem permissão (expedicao.processar)." }, { status: 403 });
  }

  // Fase 5: pedido de grupo Acompanhar so tem prepostagem quando todos do grupo estao prontos.
  const gateAcompanhar = await consultarGateAcompanhar(supabase, idInt, "a prepostagem");
  if (gateAcompanhar.bloqueado) {
    return NextResponse.json({ success: false, code: "ACOMPANHAR_PENDENTE", message: gateAcompanhar.mensagem }, { status: 409 });
  }

  // REENVIO ABERTO DE OUTRO TIPO (19/11/2026, caso #24552): nada sai para os
  // Correios. Antes de qualquer chamada externa; mesma regra de "aberto" do
  // banco (`exp_reenvio_redespacho`). Leitura falha nao bloqueia: o despacho
  // continua recusado pelo gatilho do redespacho.
  {
    const [{ data: ultimoReenvio }, { data: despachoAtual }] = await Promise.all([
      supabase
        .from("expedicao_reenvios")
        .select("ciclo, tipo_frete_novo, criado_em")
        .eq("id_int", idInt)
        .order("ciclo", { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase.from("expedicoes").select("data_despacho").eq("id_int", idInt).maybeSingle()
    ]);
    const recusaReenvio = reenvioBloqueiaPrepostagem(ultimoReenvio, despachoAtual?.data_despacho ?? null);
    if (recusaReenvio) {
      return NextResponse.json({ success: false, code: "REENVIO_OUTRO_TIPO", message: recusaReenvio }, { status: 409 });
    }
  }

  // Dados do pedido: mesmas fontes da etiqueta interna.
  const { data: proposta } = await supabase
    .from("propostas")
    .select(
      "id_int, cliente, id_cliente, id_faturado, empresa, cep, id_endereco_ent, modalidade_frete, id_transportadora_cliente, status_interno"
    )
    .eq("id_int", idInt)
    .maybeSingle();
  if (!proposta) return NextResponse.json({ success: false, message: "Pedido não encontrado." }, { status: 404 });

  const [{ data: exp }, { data: frete }, { data: itensPedido }, { data: notasDoPedido, error: notasErr }] = await Promise.all([
    supabase
      .from("expedicoes")
      .select(
        // `data_despacho` (02/09/2026): a precedência do endereço precisa saber
        // se o despacho já foi confirmado. Mesma linha, nenhuma consulta a mais.
        "peso_kg, peso_bruto_kg, id_endereco_entrega, id_cliente_destinatario_etiqueta, correios_id_prepostagem, correios_codigo_objeto, correios_id_prepostagem_anterior, prepostagem_cancelada_em, data_despacho"
      )
      .eq("id_int", idInt)
      .maybeSingle(),
    supabase
      .from("cotacao_frete")
      .select("servico, peso, altura, largura, comprimento, cep")
      .eq("id_int", idInt)
      .eq("escolhido", true)
      .limit(1)
      .maybeSingle(),
    supabase
      .from("produtos_proposta")
      .select("nome_produto, modelo_descri, qtd, valor_unt, valor_sub_total")
      .eq("id_int", idInt),
    // NF-e para os Correios (03/11/2026): mesma escolha da Expedição; sem nota, nada muda.
    supabase
      .from("notas_fiscais")
      .select(COLUNAS_NOTA_DA_PREPOSTAGEM)
      .eq("id_int", idInt)
  ]);

  // JA TEM PREPOSTAGEM VIVA (21/10/2026): so gera outra com a confirmacao valida. A regra mora aqui, no
  // servidor, e ANTES de qualquer conversa com os Correios — cada chamada a mais e um objeto a mais no
  // contrato. Sem prepostagem, ou com ela marcada como cancelada no portal, segue como sempre.
  const decisao = decidirGeracaoPrepostagem({
    exp,
    substituir: body?.substituir === true,
    codigoVisto: typeof body?.codigo_visto === "string" ? body.codigo_visto : null
  });
  if (decisao.acao === "recusar") {
    return NextResponse.json(
      { success: false, code: decisao.code, message: decisao.message, codigoAtual: decisao.codigoAtual },
      { status: 409 }
    );
  }

  // CIF COM TRANSPORTADORA DECLARADA (07/10/2026): não é envio dos Correios.
  //
  // A tela já esconde os botões de prepostagem nesse caso, mas a proteção não
  // pode morar só nela — esta rota aceitava qualquer pedido com endereço. Mesmo
  // predicado da lista e do modal (`lib/tipo-frete.ts`), e ANTES de falar com
  // os Correios, para não deixar objeto órfão do lado deles. Com prepostagem
  // viva o predicado é falso e a regeração segue como sempre; depois do
  // despacho confirmado também.
  const idTransportadoraProposta =
    proposta.id_transportadora_cliente !== null && proposta.id_transportadora_cliente !== undefined
      ? Number(proposta.id_transportadora_cliente)
      : null;
  let nomeTransportadoraProposta = "";
  if (idTransportadoraProposta !== null) {
    const { data: transp } = await supabase
      .from("clientes")
      .select("nome, fantasia")
      .eq("id_cliente", idTransportadoraProposta)
      .maybeSingle();
    nomeTransportadoraProposta =
      nomeTransportadoraCadastro(
        transp ? { id_cliente: idTransportadoraProposta, nome: transp.nome, fantasia: transp.fantasia } : null
      ) ?? "";
  }
  if (
    cifPorTransportadora({
      modalidade: proposta.modalidade_frete as ModalidadeFrete | null | undefined,
      despachoConfirmado: Boolean(exp?.data_despacho),
      idTransportadora: idTransportadoraProposta,
      nomeTransportadora: nomeTransportadoraProposta,
      tipoFreteCotado: normalizarTipoFrete(frete?.servico as string | null | undefined),
      correiosIdPrepostagem: exp?.correios_id_prepostagem as string | null | undefined,
      prepostagemCanceladaEm: exp?.prepostagem_cancelada_em as string | null | undefined
    })
  ) {
    return NextResponse.json(
      {
        success: false,
        code: "ENVIO_POR_TRANSPORTADORA",
        message:
          `Este pedido vai por transportadora (${nomeTransportadoraProposta}), não pelos Correios. ` +
          "Para postar pelos Correios, tire a transportadora em Corrigir frete."
      },
      { status: 409 }
    );
  }

  // Endereço do destinatário (o escolhido no despacho; senão por CEP; senão o mais novo)
  const idCliente = proposta.id_cliente !== null ? Number(proposta.id_cliente) : null;
  let endereco: Record<string, unknown> | null = null;
  // 02/09/2026: mesma precedência do modal, da etiqueta e da Declaração, de
  // `lib/endereco-entrega.ts`. O palpite abaixo (CEP cotado, depois o mais
  // recente do cliente) continua, mas só depois do endereço da proposta.
  const idEnderecoVigente = idEnderecoEntregaVigente({
    despachoConfirmado: Boolean(exp?.data_despacho),
    idGravadoNoDespacho: exp?.id_endereco_entrega as string | null | undefined,
    idDefinidoNaProposta: proposta.id_endereco_ent as string | null | undefined
  });
  if (idEnderecoVigente) {
    const { data } = await supabase
      .from("enderecos")
      // `recebedor` entra em 18/09/2026: e ele o nome do destinatario quando
      // nao ha escolha gravada no despacho (`nomeDestinatarioVigente`).
      .select("endereco, numero, complemento, bairro, cidade, uf, cep, recebedor")
      .eq("id", idEnderecoVigente)
      .maybeSingle();
    endereco = data;
  }
  if (!endereco && idCliente !== null) {
    const { data: lista } = await supabase
      .from("enderecos")
      .select("endereco, numero, complemento, bairro, cidade, uf, cep, recebedor, data_criacao")
      .eq("id_cliente", idCliente)
      .order("data_criacao", { ascending: false });
    const cepAlvo = String(frete?.cep ?? proposta.cep ?? "").replace(/\D/g, "");
    endereco =
      (cepAlvo && (lista ?? []).find((e) => String(e.cep ?? "").replace(/\D/g, "") === cepAlvo)) ||
      (lista ?? [])[0] ||
      null;
  }
  // SEM LIMITE DE GERACOES. Ate 24/08/2026 a terceira era barrada aqui com 409,
  // sob a premissa de que chegar a tres significava algo errado. A operacao real
  // desmentiu: enquanto nao houver cancelamento pela API dos Correios, e normal
  // precisar de tres ou quatro tentativas — a primeira sai com endereco errado e
  // e cancelada no portal, a segunda com o destinatario errado, a terceira acerta.
  // Travar na segunda impedia o trabalho. Quem protege o operador agora e a
  // confirmacao da tela, que mostra os codigos antes de substituir.

  if (!endereco || !endereco.cep) {
    return NextResponse.json(
      { success: false, message: "Pedido sem endereço de entrega com CEP — selecione o endereço no modal Despachar." },
      { status: 422 }
    );
  }

  // TRAVA DE FRETE (24/09/2026): a mesma regra do despacho, pela mesma funcao do
  // banco, ANTES de falar com os Correios — recusar depois deixaria um objeto
  // orfao do lado deles. So antes do despacho: depois dele a trava ja foi
  // cumprida, e a recotacao nem e permitida (rota `cotar`), entao cobrar aqui
  // prenderia a reemissao de uma prepostagem cancelada sem saida.
  if (!exp?.data_despacho) {
    const { data: trava, error: erroTrava } = await supabase.rpc("exp_trava_frete_despacho", {
      p_id_int: idInt,
      p_cep_destino: String(endereco.cep),
      p_tipo_frete: "CORREIOS",
      p_modalidade: null
    });
    if (erroTrava) {
      return NextResponse.json(
        { success: false, message: "Não foi possível conferir a diferença de frete. Tente de novo." },
        { status: 500 }
      );
    }
    const veredito = trava as { bloqueia?: boolean; mensagem?: string } | null;
    if (veredito?.bloqueia) {
      return NextResponse.json(
        { success: false, message: veredito.mensagem || "Prepostagem bloqueada pela diferença de frete." },
        { status: 409 }
      );
    }
  }

  /**
   * Destinatario escolhido no despacho (24/08/2026). Mesma resolucao da etiqueta
   * 10x15, pela mesma funcao: id que nao seja o cliente nem o pagador cai no
   * cliente da proposta.
   *
   * SO VALE ANTES DA PREPOSTAGEM. Depois que o objeto e criado, o nome congela do
   * lado dos Correios — trocar a escolha aqui nao altera objeto ja emitido.
   */
  // Pedido da Integração Lisiton (27/11/2026): o cliente final é o destinatário.
  const idClienteFinal = await idClienteFinalDaIntegracao(idInt);
  const idDestinatario = idDestinatarioEtiquetaVigente({
    despachoConfirmado: Boolean(exp?.data_despacho),
    idClienteProposta: idCliente,
    idFaturado:
      proposta.id_faturado !== null && proposta.id_faturado !== undefined
        ? Number(proposta.id_faturado)
        : null,
    idGravadoNoDespacho: exp?.id_cliente_destinatario_etiqueta as number | null | undefined,
    idClienteFinalIntegracao: idClienteFinal
  });

  // O cadastro lido e o do DESTINATARIO — nome e telefone tem de sair do mesmo
  // lugar. Buscar pelo cliente e usar o nome do pagador misturaria os dois.
  const { data: cliente } = idDestinatario !== null
    ? await supabase
        .from("clientes")
        .select("nome, fantasia, whatsapp_1, telefone_fixo")
        .eq("id_cliente", idDestinatario)
        .maybeSingle()
    : { data: null };

  // Cliente final sem telefone: vale o da 8469 (só na Integração Lisiton).
  let telefoneReserva = "";
  if (idClienteFinal !== null && !telefoneParaCorreios(cliente?.whatsapp_1, cliente?.telefone_fixo) && idCliente !== null) {
    const { data: doPedido } = await supabase
      .from("clientes")
      .select("whatsapp_1, telefone_fixo")
      .eq("id_cliente", idCliente)
      .maybeSingle();
    telefoneReserva = telefoneParaCorreios(doPedido?.whatsapp_1, doPedido?.telefone_fixo);
  }

  // Remetente: empresa do pedido em public.empresas (fallback: primeira linha).
  const nomeEmpresa = String(proposta.empresa ?? "").trim();
  const empresaRow = await resolverEmpresaRemetente(supabase, nomeEmpresa);
  if (!empresaRow?.cnpj || !empresaRow?.cep) {
    return NextResponse.json(
      { success: false, message: "Cadastro da empresa remetente sem CNPJ/CEP em public.empresas." },
      { status: 422 }
    );
  }
  // Cada empresa posta no próprio contrato: sem credencial cadastrada, recusa
  // aqui em vez de emitir no cartão de outra e faturar no CNPJ errado.
  if (!correiosConfigurado(empresaRow.id)) {
    return NextResponse.json(
      {
        success: false,
        message: `Empresa "${empresaRow.nome_fantasia || empresaRow.razao_social || nomeEmpresa}" sem credencial dos Correios configurada (CORREIOS_${empresaRow.id}_*).`
      },
      { status: 503 }
    );
  }

  // Precedência única (lib/peso.ts): aferido > bruto da revisão > cotado.
  // Fallback final de 300 g preservado: os Correios recusam peso ausente.
  const { pesoKg: pesoResolvidoKg } = resolverPesoExpedicao({
    pesoAferidoKg: exp?.peso_kg,
    pesoBrutoKg: exp?.peso_bruto_kg,
    pesoCotadoGramas: frete?.peso
  });
  const pesoGramas = pesoResolvidoKg !== null ? pesoResolvidoKg * 1000 : 300;

  // Declaração de conteúdo com os itens reais do pedido. É o que substitui a
  // nota quando a remessa vai sem NF-e autorizada — caso comum aqui, o próprio
  // modal avisa e pede confirmação. Proposta avulsa não tem itens em
  // produtos_proposta; nesse caso o cws.ts cai no genérico.
  const itensDeclaracao = (itensPedido ?? [])
    .map((item) => {
      const nome = String(item.nome_produto ?? item.modelo_descri ?? "").trim();
      if (!nome) return null;
      const quantidade = Math.max(1, Number(item.qtd) || 1);
      const unitario = Number(item.valor_unt) || (Number(item.valor_sub_total) || 0) / quantidade;
      return {
        // Campo curto no rótulo dos Correios: nome longo truncado.
        conteudo: nome.slice(0, 60),
        quantidade: String(quantidade),
        valor: (Number.isFinite(unitario) ? unitario : 0).toFixed(2)
      };
    })
    .filter((item): item is { conteudo: string; quantidade: string; valor: string } => item !== null);

  // NF-e AUTORIZADA do pedido (03/11/2026): desde 01/11/2026 os Correios exigem
  // NF-e. Vão a chave (44 dígitos) e o número; a declaração continua indo. Sem
  // nota, ou com a leitura falhando, a pré-postagem sai como antes.
  if (notasErr) console.warn("[correios/prepostagem] Falha ao ler a NF-e do pedido; segue sem nota:", notasErr.message);
  const notaFiscal = notasErr ? null : notaParaPrepostagem(notasDoPedido as Array<NotaCandidata & { chave_nfe?: string | null }> | null);

  try {
    const resultado = await criarPrepostagem({
      servico,
      idEmpresa: empresaRow.id,
      pesoGramas,
      // cotacao_frete.altura/largura/comprimento estão NULL em 100% das cotações
      // reais (nenhum fluxo grava); estas dimensões-padrão de caixa são o
      // comportamento efetivo. Ajuste consciente do dono se a cubagem passar a
      // importar.
      alturaCm: Number(frete?.altura) || 10,
      larguraCm: Number(frete?.largura) || 20,
      comprimentoCm: Number(frete?.comprimento) || 25,
      remetente: {
        nome: empresaRow.nome_fantasia || empresaRow.razao_social || nomeEmpresa,
        cnpj: empresaRow.cnpj,
        cep: empresaRow.cep,
        logradouro: empresaRow.logradouro || "",
        numero: empresaRow.numero || "S/N",
        complemento: empresaRow.complemento || "",
        bairro: empresaRow.bairro || "",
        cidade: empresaRow.municipio || "",
        uf: empresaRow.uf || "",
        telefone: empresaRow.telefone_nfe || ""
      },
      destinatario: {
        // MESMA REGRA DOS OUTROS TRES DOCUMENTOS (18/09/2026): escolha gravada
        // no despacho > `enderecos.recebedor` > o nome de hoje, que e o do
        // cadastro do destinatario (o pagador quando ele existe). Sem limite de
        // caracteres nem sanitizacao novos: o payload nunca aplicou nenhum ao
        // nome, e isso nao muda aqui.
        nome: nomeDestinatarioVigente({
          idGravadoNoDespacho: exp?.id_cliente_destinatario_etiqueta as number | null | undefined,
          idDestinatarioResolvido: idDestinatario,
          recebedorDoEndereco: (endereco as { recebedor?: string | null }).recebedor,
          nomeDoCadastro: String(
            idDestinatario === idCliente
              ? proposta.cliente || cliente?.nome || cliente?.fantasia || `Pedido ${idInt}`
              : cliente?.nome || cliente?.fantasia || `Pedido ${idInt}`
          ),
          clienteFinalIntegracao: idClienteFinal !== null
        }),
        cep: String(endereco.cep),
        logradouro: String(endereco.endereco ?? ""),
        numero: String(endereco.numero ?? "S/N"),
        complemento: String(endereco.complemento ?? ""),
        bairro: String(endereco.bairro ?? ""),
        cidade: String(endereco.cidade ?? ""),
        uf: String(endereco.uf ?? ""),
        // O PRIMEIRO CANDIDATO QUE E TELEFONE (04/09/2026). Era
        // `whatsapp_1 ?? telefone_fixo`: o primeiro campo preenchido, mesmo
        // sendo um nome — e `contatoParaPayload` (cws.ts) descarta o que nao
        // tem 10 ou 11 digitos, entao a prepostagem ia SEM contato nesses
        // cadastros (4.144 tem `whatsapp_1` sem digito algum), com o fixo
        // certo ignorado ao lado. Mesma funcao da etiqueta 10x15 e do modal.
        //
        // O telefone CONGELA nos Correios junto com o nome: o rotulo oficial e
        // gerado por eles a partir da prepostagem, e `baixarRotuloPdf` so manda
        // o id. Esta regra vale para prepostagem gerada daqui em diante.
        // O PRIMEIRO QUE E TELEFONE BRASILEIRO VALIDO (21/12/2026): `telefoneDestinatario`
        // aceita qualquer coisa com 8 digitos, e no 26929 o whatsapp quebrado
        // ("5595990373") foi como DDD 55 com o fixo certo ao lado. Ver `numeroBrasileiro`.
        telefone: telefoneComReserva(telefoneParaCorreios(cliente?.whatsapp_1, cliente?.telefone_fixo), telefoneReserva)
      },
      itensDeclaracao,
      notaFiscal
    });

    // Grava na expedição e espelha o rastreio na OS (tolerante a falha no espelho).
    // REGERACAO: a prepostagem que estava viva desce para as colunas _anterior
    // no MESMO upsert que grava a nova, SOBRESCREVENDO o que estiver la.
    // `regerando` so e verdadeiro quando ja havia uma — a primeira geracao de um
    // pedido nao mexe nas colunas _anterior.
    //
    // Guardar apenas a ultima anterior e decisao consciente de 24/08/2026, nao
    // limitacao: cancelar no portal dos Correios e do usuario, e a confirmacao da
    // tela mostra o codigo que vai sumir do registro para ele copiar antes. A
    // alternativa — tabela de historico — foi explicitamente recusada.
    const regerando = Boolean(exp?.correios_id_prepostagem);
    const { error: upErr } = await supabase.from("expedicoes").upsert(
      {
        id_int: idInt,
        correios_id_prepostagem: resultado.id,
        correios_codigo_objeto: resultado.codigoObjeto,
        codigo_rastreamento: resultado.codigoObjeto,
        ...(regerando
          ? {
              correios_id_prepostagem_anterior: exp?.correios_id_prepostagem ?? null,
              correios_codigo_objeto_anterior: exp?.correios_codigo_objeto ?? null,
              // A marcacao de cancelamento era sobre a prepostagem que acabou de
              // virar "anterior"; mante-la apontaria para a nova, que esta viva.
              prepostagem_cancelada_em: null,
              prepostagem_cancelada_por: null,
              prepostagem_cancelada_por_nome: null
            }
          : {}),
        tipo_frete: "CORREIOS",
        updated_at: new Date().toISOString()
      },
      { onConflict: "id_int" }
    );
    if (upErr) {
      return NextResponse.json(
        { success: false, message: `Prepostagem criada (${resultado.codigoObjeto}), mas falhou ao gravar no pedido: ${upErr.message}` },
        { status: 500 }
      );
    }
    // AUTORIA DE CADA GERACAO (21/10/2026): quem, quando (created_at da linha) e qual codigo, na mesma trilha
    // das acoes da Expedicao (`os_status_log`). Nao muda status: repete o atual em anterior e novo, como o
    // Conhecimento. Falhar aqui NAO desfaz a prepostagem — o objeto ja existe nos Correios e esta gravado.
    const { data: usuarioLog } = await supabase
      .from("usuarios")
      .select("nome_usuario")
      .eq("user_id", authData.user.id)
      .maybeSingle();
    const statusAtual = String((proposta as { status_interno?: string | null }).status_interno ?? "");
    const { error: logErr } = await supabase.from("os_status_log").insert({
      id_int: idInt,
      status_anterior: statusAtual,
      status_novo: statusAtual,
      resultado: "sucesso",
      motivo: motivoDaGeracaoPrepostagem({
        servico,
        codigoNovo: resultado.codigoObjeto,
        codigoSubstituido: regerando ? codigoAtualDaPrepostagem(exp) || null : null
      }),
      origem: ORIGEM_LOG_PREPOSTAGEM,
      ator_tipo: "USUARIO",
      ator_uid: authData.user.id,
      ator_nome: usuarioLog?.nome_usuario || authData.user.email || null
    });
    if (logErr) console.warn("[correios/prepostagem] Falha ao registrar a autoria da geracao:", logErr.message);

    const { error: osErr } = await supabase
      .from("propostas_os")
      .update({ codigo_rastreamento: resultado.codigoObjeto })
      .eq("id_int", idInt);
    if (osErr) console.warn("[correios/prepostagem] Falha ao espelhar rastreio na OS:", osErr);

    return NextResponse.json({ success: true, codigoObjeto: resultado.codigoObjeto });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Erro desconhecido nos Correios.";
    return NextResponse.json({ success: false, message }, { status: 502 });
  }
}
