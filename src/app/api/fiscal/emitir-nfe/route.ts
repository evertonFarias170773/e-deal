import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { verificarPermissaoServerSide } from "@/lib/auth/verificar-permissao";
import { cabecalhosWebhookN8n } from "@/lib/n8n/webhook-segredo";
import { resolverAmbienteFiscal } from "@/features/fiscal/services/ambiente-fiscal";
import { canonizarTransportadora, ehCadastroSubstituido } from "@/features/orcamentos/lib/transportadoras-parceiras";
import { estourosDeLayoutNfe } from "@/features/fiscal/lib/limites-layout-nfe";
import {
  detectarNotaJaAutorizada,
  mensagemNotaJaAutorizada
} from "@/features/fiscal/services/ja-autorizada";
import { problemasDaDevolucaoNaEmissao } from "@/features/nfe/services/devolucao-emissao.server";
import { ehTipoDevolucao } from "@/lib/fiscal/tipo-nota";

/**
 * Emissão de NF-e — porta de entrada no servidor.
 *
 * POR QUE EXISTE
 *   Até aqui a tela (`NotasFiscaisPage`, "use client") chamava o webhook do n8n
 *   direto do browser, sem cabeçalho de autenticação. Quem soubesse a URL e uma
 *   `ref` emitia nota fiscal. A permissão `fiscal.emit_nfe` era conferida só no
 *   cliente, e a única proteção contra emissão dupla era o estado de React
 *   `isSendingToFocus` — que vale para clique duplo na mesma aba e nada além.
 *
 * O QUE MUDA
 *   Muda quem chama, não o que é chamado. O webhook, a URL e o corpo enviado ao
 *   n8n continuam exatamente os mesmos. O n8n segue dono das colunas que ele já
 *   escreve (numero_nf, serie, chave_nfe, protocolo, caminhos e URLs).
 */

export const maxDuration = 60;

const WEBHOOK_EMITIR_NFE = "https://10074.hostoo.net.br/webhook/emitir-nfe-focus";

/** Único status a partir do qual emitir é legítimo. */
const STATUS_ENVIAVEL = "PRONTA_PARA_ENVIO";

type NotaParaEnvio = {
  id: string;
  ref: string;
  status: string;
  numero_nf: string | null;
  chave_nfe: string | null;
  tentativas_envio: number | null;
  id_empresa: number | null;
  /** O retorno da Focus. É aqui que mora a verdade quando as colunas mentem. */
  payload_retorno: unknown;
  tipo_nota: string | null;
  tipo_documento: string | null;
  finalidade_emissao: string | null;
  chave_nfe_referenciada: string | null;
  modalidade_frete: string | null;
};

/** Extrai a mensagem real do webhook para que a recusa chegue à tela. */
async function mensagemDoWebhook(response: Response): Promise<string> {
  const padrao = `Erro na comunicação com a integração fiscal (HTTP ${response.status}).`;
  try {
    const texto = await response.text();
    if (!texto) return padrao;
    try {
      const dados = JSON.parse(texto) as Record<string, unknown>;
      const alvo = Array.isArray(dados) ? (dados[0] as Record<string, unknown>) : dados;
      const bruto =
        alvo?.erro ?? alvo?.error ?? alvo?.mensagem ?? alvo?.message ?? alvo?.mensagem_sefaz;
      const legivel = String(bruto ?? "").trim();
      return legivel || padrao;
    } catch {
      return texto.slice(0, 500);
    }
  } catch {
    return padrao;
  }
}

export async function POST(request: Request) {
  try {
    // 1. Do corpo vem só o identificador. Todo o resto é relido do banco.
    let ref = "";
    try {
      const body = (await request.json()) as { ref?: unknown };
      ref = String(body?.ref ?? "").trim();
    } catch {
      return NextResponse.json(
        { success: false, message: "Corpo da requisição inválido." },
        { status: 400 }
      );
    }

    if (!ref) {
      return NextResponse.json(
        { success: false, message: "Referência da nota ausente." },
        { status: 400 }
      );
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !anonKey) {
      console.error("[API][EmitirNfe] ENV AUSENTE");
      return NextResponse.json(
        { success: false, message: "Erro interno no servidor de banco de dados." },
        { status: 500 }
      );
    }

    // 2. Sessão. Mesmo desenho de gerar-pix e cancelar-externo: JWT do usuário,
    //    sem service role — as políticas de RLS continuam valendo.
    const authHeader = request.headers.get("authorization") ?? "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    if (!token) {
      return NextResponse.json({ success: false, message: "Sessão não encontrada." }, { status: 401 });
    }

    const supabase = createSupabaseClient(url, anonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) {
      return NextResponse.json({ success: false, message: "Sessão inválida." }, { status: 401 });
    }

    // 3. Permissão, agora conferida no servidor.
    const temPermissao = await verificarPermissaoServerSide(
      supabase,
      authData.user.id,
      "fiscal.emit_nfe"
    );
    if (!temPermissao) {
      return NextResponse.json(
        { success: false, message: "Sem permissão para emitir NF-e (fiscal.emit_nfe)." },
        { status: 403 }
      );
    }

    // 4. Releitura da nota. Nada do corpo além da `ref` é usado.
    const { data: notaRow, error: fetchError } = await supabase
      .from("notas_fiscais")
      .select("id, ref, status, numero_nf, chave_nfe, tentativas_envio, id_empresa, payload_retorno, tipo_nota, tipo_documento, finalidade_emissao, chave_nfe_referenciada, modalidade_frete")
      .eq("ref", ref)
      .maybeSingle();

    if (fetchError) {
      console.error("[API][EmitirNfe] Falha ao reler a nota:", fetchError.message);
      return NextResponse.json(
        { success: false, message: "Não foi possível ler a nota no banco." },
        { status: 500 }
      );
    }

    if (!notaRow) {
      return NextResponse.json(
        { success: false, message: "Nota fiscal não encontrada." },
        { status: 404 }
      );
    }

    const nota = notaRow as NotaParaEnvio;

    // 5. Trava de duplicidade — a parte declarativa.
    const status = String(nota.status ?? "").toUpperCase();
    if (status !== STATUS_ENVIAVEL) {
      return NextResponse.json(
        {
          success: false,
          code: "NOTA_NAO_ENVIAVEL",
          message: `Emissão não permitida: a nota está em "${status || "SEM STATUS"}" e só pode ser enviada quando está em "${STATUS_ENVIAVEL}".`,
        },
        { status: 409 }
      );
    }

    const numero = String(nota.numero_nf ?? "").trim();
    const chave = String(nota.chave_nfe ?? "").trim();
    if (numero || chave) {
      return NextResponse.json(
        {
          success: false,
          code: "NOTA_JA_EMITIDA",
          message: `Esta nota já foi emitida${numero ? ` (número ${numero})` : ""}. Nova emissão bloqueada.`,
        },
        { status: 409 }
      );
    }

    // 5b. A MESMA trava, agora olhando o PAYLOAD.
    //
    //     A checagem acima é cega exatamente onde precisa enxergar: quando o
    //     retorno da Focus é lido errado, `numero_nf` e `chave_nfe` ficam NULOS
    //     numa nota que a SEFAZ já autorizou — e ela passa por aqui como se
    //     nunca tivesse saído. Foi assim que a NFE-20370-002 ficou autorizada
    //     como NF 1002 sem que o cadastro soubesse.
    //
    //     `payload_retorno` guarda o que as colunas perderam. Se ele disser que
    //     houve autorização, a emissão para — mesmo com as colunas vazias.
    //
    //     É RECUSA, não correção: nada é gravado aqui. Reconciliar as colunas
    //     de quem ficou para trás é outro assunto.
    const jaAutorizada = detectarNotaJaAutorizada(nota.payload_retorno);
    if (jaAutorizada.jaAutorizada) {
      console.warn(
        `[API][EmitirNfe] Emissao barrada pelo payload em ${nota.ref} ` +
          `(regra ${jaAutorizada.evidencia.regra}, chave ${jaAutorizada.evidencia.chave ?? "-"}).`
      );
      return NextResponse.json(
        {
          success: false,
          code: "NOTA_JA_AUTORIZADA_NO_PAYLOAD",
          message: mensagemNotaJaAutorizada(jaAutorizada.evidencia),
          evidencia: jaAutorizada.evidencia,
        },
        { status: 409 }
      );
    }

    // 6. Ambiente: sincronizado AQUI, na transmissão, e não na criação.
    //
    //    `notas_fiscais.ambiente` é NOT NULL DEFAULT 'homologacao' e ninguém
    //    escrevia o valor real quando o rascunho nascia. Um rascunho de 26/08
    //    emitido hoje tem que sair com o ambiente de hoje — por isso a leitura
    //    é feita neste ponto, o último antes de o webhook transmitir.
    //
    //    O n8n executa `fn_preparar_envio_nfe` logo depois, e ela remonta o
    //    `payload_envio` por `fn_montar_payload_nfe`, que lê `nf.ambiente`.
    //    Como a coluna já estará correta quando isso rodar, o payload sai
    //    correto sem precisarmos escrevê-lo aqui.
    //
    //    Sem valor padrão: empresa sem ambiente definido para a emissão em vez
    //    de gravar um palpite.
    const ambienteResolvido = await resolverAmbienteFiscal(
      supabase,
      nota.id_empresa,
      "NFE"
    );

    if (!ambienteResolvido.ok) {
      return NextResponse.json(
        {
          success: false,
          code: "AMBIENTE_NAO_DEFINIDO",
          message: ambienteResolvido.mensagem,
        },
        { status: 422 }
      );
    }

    // 6b. A conferência de tamanho, agora TAMBÉM aqui.
    //
    //     O modal já mede antes de chamar, e continua medindo: é lá que o
    //     operador vê a lista inteira e conserta. Mas aquilo é tela — quem
    //     chamasse esta rota direto passava por cima. A medida é a MESMA, do
    //     mesmo módulo, sobre o mesmo payload que a `fn_preparar_envio_nfe`
    //     vai remontar do outro lado.
    //
    //     Vem ANTES da reserva de propósito: recusa por tamanho não pode
    //     gastar tentativa nem carimbar ambiente.
    //
    //     NADA É TRUNCADO. Cortar um nome ou um logradouro em silêncio pode
    //     apagar metade de uma razão social ou o número de um endereço.
    const { data: payloadConferencia, error: payloadError } = await supabase.rpc(
      "fn_montar_payload_nfe",
      { p_ref: nota.ref }
    );

    if (payloadError || !payloadConferencia) {
      console.error(
        "[API][EmitirNfe] Nao foi possivel montar o payload para conferir:",
        payloadError?.message ?? "payload vazio"
      );
      return NextResponse.json(
        {
          success: false,
          code: "CONFERENCIA_INDISPONIVEL",
          message: "Não foi possível conferir a nota antes de emitir. Nada foi transmitido.",
        },
        { status: 500 }
      );
    }

    // 6c. Cadastro substituido como transportador (09/11/2026). O preparo do
    //     envio ja troca o 663 (Correios de Brasilia) e a franquia pelo 39975;
    //     se algum chegar ate aqui, a nota sairia com o transportador errado.
    //     Recusa sem gravar: a troca e feita no rascunho, nao aqui, porque
    //     editar nota PRONTA_PARA_ENVIO a devolve a PENDENTE (gatilho do banco).
    const idTransportadorNoPayload = (payloadConferencia as { id_transportadora_cliente?: unknown }).id_transportadora_cliente;
    if (idTransportadorNoPayload !== null && idTransportadorNoPayload !== undefined && ehCadastroSubstituido(Number(idTransportadorNoPayload))) {
      return NextResponse.json(
        {
          success: false,
          code: "TRANSPORTADORA_SUBSTITUIDA",
          message:
            `A transportadora desta nota é o cadastro #${idTransportadorNoPayload}, que foi substituído pelo #${canonizarTransportadora(Number(idTransportadorNoPayload))}. ` +
            "Volte a nota para rascunho e prepare o envio de novo. Nada foi transmitido.",
        },
        { status: 409 }
      );
    }

    // 6d. NF-e de DEVOLUÇÃO (21/12/2026): chave da venda, entrada, finalidade 4,
    //     CFOP 1201/2201 pela UF, sem frete e nada acima do saldo devolvível da
    //     venda. Vale o que está gravado, não o que a tela mostrou. Venda e
    //     remessa não passam por aqui.
    if (ehTipoDevolucao(nota.tipo_nota)) {
      const problemas = await problemasDaDevolucaoNaEmissao(
        supabase,
        nota,
        payloadConferencia as Record<string, unknown>
      );
      if (problemas.length > 0) {
        return NextResponse.json(
          {
            success: false,
            code: "DEVOLUCAO_INVALIDA",
            message: problemas.join(" ") + " Nada foi transmitido.",
          },
          { status: 422 }
        );
      }
    }

    const estouros = estourosDeLayoutNfe(payloadConferencia as Record<string, unknown>);
    if (estouros.length > 0) {
      console.warn(
        `[API][EmitirNfe] Emissao barrada por tamanho em ${nota.ref}: ` +
          estouros.map((estouro) => `${estouro.chave}=${estouro.tamanho}`).join(", ")
      );
      return NextResponse.json(
        {
          success: false,
          code: "LAYOUT_ACIMA_DO_LIMITE",
          message: estouros.map((estouro) => estouro.mensagem).join(" "),
          estouros: estouros.map(({ chave, rotulo, limite, tamanho, mensagem }) => ({
            chave,
            rotulo,
            limite,
            tamanho,
            mensagem
          })),
        },
        { status: 422 }
      );
    }

    // 7. Trava de duplicidade — a parte que vale contra corrida.
    //
    //    A checagem acima não basta: duas chamadas simultâneas leem o mesmo
    //    estado e passam as duas. Quem decide é este UPDATE condicional, que
    //    reserva a emissão comparando `tentativas_envio` com o valor lido
    //    (compare-and-swap). O Postgres serializa as duas escritas: a primeira
    //    encontra a linha e incrementa; a segunda não casa mais o valor
    //    anterior e afeta ZERO linhas. Sem coluna nova, sem migration.
    //
    //    A repetição legítima depois de uma falha continua possível: o status
    //    permanece PRONTA_PARA_ENVIO e o contador apenas avança.
    //
    //    O `ambiente` viaja junto nesta mesma escrita: quem ganha a corrida
    //    grava a reserva e o ambiente de uma vez, e quem perde não grava nada.
    //    Duas escritas separadas deixariam a janela em que o ambiente muda mas
    //    a emissão é recusada.
    const tentativasAntes = Number(nota.tentativas_envio ?? 0);
    const { data: reserva, error: reservaError } = await supabase
      .from("notas_fiscais")
      .update({
        tentativas_envio: tentativasAntes + 1,
        ambiente: ambienteResolvido.ambiente,
        updated_at: new Date().toISOString(),
      })
      .eq("id", nota.id)
      .eq("status", STATUS_ENVIAVEL)
      .eq("tentativas_envio", tentativasAntes)
      .is("numero_nf", null)
      .is("chave_nfe", null)
      .select("id, tentativas_envio");

    if (reservaError) {
      console.error("[API][EmitirNfe] Falha ao reservar a emissão:", reservaError.message);
      return NextResponse.json(
        { success: false, message: "Não foi possível reservar a emissão no banco." },
        { status: 500 }
      );
    }

    if (!reserva || reserva.length === 0) {
      return NextResponse.json(
        {
          success: false,
          code: "EMISSAO_EM_ANDAMENTO",
          message:
            "Outra emissão desta mesma nota já está em andamento. Aguarde e use \"Consultar status\".",
        },
        { status: 409 }
      );
    }

    // 8. O webhook do n8n, com o mesmo corpo de sempre.
    let response: Response;
    try {
      response = await fetch(WEBHOOK_EMITIR_NFE, {
        method: "POST",
        headers: cabecalhosWebhookN8n(),
        body: JSON.stringify({
          ref: nota.ref,
          supabase_url: url,
        }),
      });
    } catch (err) {
      console.error("[API][EmitirNfe] Webhook inacessível:", err);
      return NextResponse.json(
        {
          success: false,
          message: "Não foi possível contatar a integração fiscal. A nota segue pronta para envio.",
        },
        { status: 502 }
      );
    }

    if (!response.ok) {
      const message = await mensagemDoWebhook(response);
      return NextResponse.json({ success: false, message }, { status: 502 });
    }

    // O corpo vai junto. O 200 aqui é o sucesso da CHAMADA, não da autorização:
    // o resultado fiscal vem dentro de `retorno_focus.data` e quem julga é a
    // tela. Descartar este corpo foi o que fez a rejeição 732 da NFE-20872-001
    // passar por sucesso.
    let retorno: unknown = null;
    try {
      const texto = await response.text();
      if (texto) {
        try {
          retorno = JSON.parse(texto);
        } catch {
          retorno = texto;
        }
      }
    } catch (err) {
      console.warn("[API][EmitirNfe] Nao foi possivel ler o corpo do webhook:", err);
    }

    return NextResponse.json({
      success: true,
      ref: nota.ref,
      tentativas_envio: reserva[0]?.tentativas_envio ?? tentativasAntes + 1,
      retorno,
    });
  } catch (err) {
    console.error("[API][EmitirNfe] Erro inesperado:", err);
    return NextResponse.json(
      { success: false, message: "Erro inesperado ao enviar a nota." },
      { status: 500 }
    );
  }
}
