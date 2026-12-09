import { NextResponse } from "next/server";
import {
  autenticarEmissorDeNfse,
  clienteDeServico,
  lerContextoNfseDoPedido,
  lerIdInt,
  lerServicosNfse,
  respostaDeErro
} from "@/features/nfse/services/nfse-pedido.server";
import { conferirTotalDaDescricao, limparInformacoesComplementares } from "@/features/nfse/lib/composicao-nfse";
import {
  SERVICO_NFSE,
  VERSAO_DA_JANELA_NFSE,
  conferirDescricao,
  conferirServico,
  conferirValor,
  conferirNbsDigitado,
  decisaoPermiteRascunhoNovo,
  mensagemDaRecusaDoNbs,
  nbsEditavelNaNota
} from "@/features/nfse/lib/regras-emissao";
import { ehAdministradorServerSide } from "@/lib/auth/verificar-permissao";

/**
 * Rascunho de NFS-e a partir de um pedido da Fila.
 *
 *   GET  ?id_int=N  o que a janela "Gerar NFS-e" mostra, relido no servidor:
 *                   tomador, empresa e ambiente, endereços (com o aviso de
 *                   município não reconhecido), descrição sugerida, as notas de
 *                   serviço que o pedido já tem e o que pode ser feito com ele.
 *   POST            cria o rascunho — ou devolve o que já existe.
 *
 * POR QUE PELO SERVIDOR
 *   `fn_criar_rascunho_nfse` só executa como servidor (migration
 *   20261005_nfse_funcoes_escrita_so_servidor): ela é SECURITY DEFINER, escreve
 *   em `notas_servico` e não confere quem chama. Quem confere é esta rota —
 *   sessão e `fiscal.emit_nfse` — ANTES de usar a chave de serviço.
 *
 * O QUE VEM DO NAVEGADOR
 *   Só o pedido, o endereço escolhido, o serviço escolhido, a descrição, o
 *   valor e o texto das informações complementares. Cliente, empresa e autor
 *   saem do banco e da sessão. O serviço é relido de `nfse_servicos_padrao`: tem
 *   de existir, estar ativo e ter código de tributação e NBS válidos
 *   (`conferirServico`).
 *
 * INFORMAÇÕES COMPLEMENTARES (07/10/2026)
 *   O texto sai escrito na NFS-e (`xInfComp`). A janela propõe a condição de
 *   pagamento e quem emite pode editar. Aqui ele só é limpo (bordas, caracteres
 *   de controle, corte em 2.000): o servidor NÃO recalcula o pagamento. Vazio
 *   vai nulo, e a nota nasce sem texto.
 *
 * EMPRESA
 *   Lista fechada no código (`EMPRESAS_NFSE_LIBERADAS`, hoje a Ideal Gráfica e a Ideal Birô).
 *   O cadastro da empresa não libera ninguém.
 *
 * NÃO EMITE. Quem transmite é `/api/fiscal/emitir-nfse`, com a `ref` devolvida.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SEM_CACHE = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  try {
    const sessao = await autenticarEmissorDeNfse(request);
    if (sessao instanceof NextResponse) return sessao;

    const idInt = lerIdInt(new URL(request.url).searchParams.get("id_int"));
    if (!idInt) return respostaDeErro(400, "Número do pedido ausente.");

    const lido = await lerContextoNfseDoPedido(sessao.supabase, clienteDeServico(), idInt);
    if (!lido.ok) return respostaDeErro(lido.status, lido.message);

    return NextResponse.json({ success: true, ...lido.contexto }, { headers: SEM_CACHE });
  } catch (err) {
    console.error("[API][RascunhoNfse] Erro inesperado na leitura:", err);
    return respostaDeErro(500, "Erro inesperado ao ler os dados da NFS-e.");
  }
}

export async function POST(request: Request) {
  try {
    const sessao = await autenticarEmissorDeNfse(request);
    if (sessao instanceof NextResponse) return sessao;

    let corpo: Record<string, unknown>;
    try {
      corpo = (await request.json()) as Record<string, unknown>;
    } catch {
      return respostaDeErro(400, "Corpo da requisição inválido.");
    }

    const idInt = lerIdInt(corpo?.id_int);
    if (!idInt) return respostaDeErro(400, "Número do pedido ausente.");

    // Aba aberta antes da última publicação: compõe a nota com a regra antiga
    // (ex.: frase do pagamento nas informações complementares). Recarregar resolve.
    if (corpo?.versao_janela !== VERSAO_DA_JANELA_NFSE) {
      return respostaDeErro(409, "Esta janela é de uma versão anterior do Vibe. Atualize a página (F5) e abra a NFS-e de novo.", {
        code: "JANELA_DESATUALIZADA"
      });
    }

    const servico = clienteDeServico();
    if (!servico) {
      console.error("[API][RascunhoNfse] SUPABASE_SERVICE_ROLE_KEY ausente.");
      return respostaDeErro(503, "A criação de NFS-e está indisponível neste servidor.");
    }

    const lido = await lerContextoNfseDoPedido(sessao.supabase, servico, idInt);
    if (!lido.ok) return respostaDeErro(lido.status, lido.message);
    const { empresa, tomador, enderecoDoTomador, motivoSemEndereco, decisao } = lido.contexto;

    if (!empresa.liberada) {
      return respostaDeErro(422, `A emissão de NFS-e pelo Vibe não está liberada para ${empresa.nome}.`, {
        code: "EMPRESA_NAO_LIBERADA"
      });
    }

    // O que o pedido já tem decide ANTES de qualquer dado digitado.
    if (decisao.acao === "MOSTRAR_AUTORIZADA") {
      return respostaDeErro(409, `Este pedido já tem NFS-e autorizada${decisao.nota.numero_nfse ? ` (nº ${decisao.nota.numero_nfse})` : ""}.`, {
        code: "NFSE_JA_AUTORIZADA",
        ref: decisao.nota.ref
      });
    }
    if (decisao.acao === "EM_ANALISE") {
      return respostaDeErro(409, `A NFS-e ${decisao.nota.ref} deste pedido está em análise. Aguarde o desfecho antes de criar outra.`, {
        code: "NFSE_EM_ANALISE",
        ref: decisao.nota.ref
      });
    }

    // Rascunho ou envio com erro: devolve a MESMA nota, a não ser que quem emite
    // peça outra (rascunho não se edita; errou, cria outro).
    const pediuNovo = corpo?.novo === true;
    if (decisao.acao !== "CRIAR" && !(pediuNovo && decisaoPermiteRascunhoNovo(decisao.acao))) {
      return NextResponse.json(
        {
          success: true,
          criado: false,
          acao: decisao.acao,
          ref: decisao.nota.ref,
          status: decisao.nota.status
        },
        { headers: SEM_CACHE }
      );
    }

    if (!tomador.idCliente) {
      return respostaDeErro(422, "O pedido não tem cliente cadastrado. Vincule o cliente ao pedido antes de gerar a NFS-e.", {
        code: "TOMADOR_NAO_INFORMADO"
      });
    }
    if (!tomador.documentoOk) {
      return respostaDeErro(422, "O cliente não tem CPF (11 dígitos) ou CNPJ (14 dígitos) no cadastro. Corrija o cadastro antes de gerar a NFS-e.", {
        code: "DOCUMENTO_TOMADOR_INVALIDO"
      });
    }

    // O endereço não vem do navegador (04/11/2026): é o PRINCIPAL do tomador,
    // pela regra do destinatário da NF-e. Sem endereço utilizável, não há rascunho.
    if (motivoSemEndereco || !enderecoDoTomador) {
      return respostaDeErro(422, motivoSemEndereco ?? "O tomador não tem endereço utilizável.", { code: "ENDERECO_TOMADOR_INDISPONIVEL" });
    }

    const descricao = conferirDescricao(corpo?.descricao);
    if (!descricao.ok) return respostaDeErro(422, descricao.motivo, { code: "DESCRICAO_INVALIDA" });

    const valor = conferirValor(corpo?.valor);
    if (!valor.ok) return respostaDeErro(422, valor.motivo, { code: "VALOR_INVALIDO" });

    // A linha "Total:" da descrição tem de ser o Valor da nota (12/11/2026).
    const total = conferirTotalDaDescricao(descricao.texto, valor.valor);
    if (!total.ok) return respostaDeErro(422, total.motivo, { code: "TOTAL_DIFERENTE_DO_VALOR" });

    // O serviço escolhido, relido do cadastro (inativos inclusive, para a recusa
    // dizer o motivo certo). Sem escolha, vale o padrão.
    const idServico = lerIdInt(corpo?.id_servico ?? SERVICO_NFSE.id);
    if (!idServico) return respostaDeErro(422, "Serviço da NFS-e inválido.", { code: "SERVICO_INVALIDO" });
    const servicoEscolhido = (await lerServicosNfse(servico, { soAtivos: false })).find((s) => s.id === idServico) ?? null;
    const servicoConferido = conferirServico(servicoEscolhido);
    if (!servicoConferido.ok) return respostaDeErro(422, servicoConferido.motivo, { code: "SERVICO_INVALIDO" });

    const { data, error } = await servico.rpc("fn_criar_rascunho_nfse", {
      p_id_int: idInt,
      p_id_empresa: empresa.id,
      p_id_cliente: tomador.idCliente,
      p_id_servico_padrao: idServico,
      p_valor_servicos: valor.valor,
      p_discriminacao: descricao.texto,
      p_criado_por_nome: sessao.nomeDoUsuario,
      p_id_endereco_tomador: enderecoDoTomador.id,
      p_informacoes_complementares: limparInformacoesComplementares(corpo?.informacoes_complementares)
    });

    if (error) {
      console.error("[API][RascunhoNfse] fn_criar_rascunho_nfse falhou:", error.message);
      return respostaDeErro(500, "Não foi possível criar o rascunho da NFS-e no banco.");
    }

    const retorno = (data ?? null) as { ok?: boolean; ref?: string; id?: string; erro?: string; mensagem?: string } | null;
    if (!retorno || retorno.ok !== true || !retorno.ref) {
      return respostaDeErro(422, retorno?.mensagem || "O banco recusou a criação do rascunho da NFS-e.", {
        code: retorno?.erro ?? "RASCUNHO_RECUSADO"
      });
    }

    console.info(`[API][RascunhoNfse] Rascunho ${retorno.ref} criado para o pedido ${idInt} por ${sessao.userId}.`);
    return NextResponse.json(
      { success: true, criado: true, acao: "REABRIR_RASCUNHO", ref: retorno.ref, status: "PENDENTE" },
      { headers: SEM_CACHE }
    );
  } catch (err) {
    console.error("[API][RascunhoNfse] Erro inesperado:", err);
    return respostaDeErro(500, "Erro inesperado ao criar o rascunho da NFS-e.");
  }
}

/**
 * PATCH — o administrador corrige o NBS de um rascunho (16/10/2026).
 *
 * Corpo: { id_int, ref, codigo_nbs }. Três portas, nesta ordem:
 *   1. sessão e `fiscal.emit_nfse` (as mesmas do resto da rota);
 *   2. super administrador ou administrador, conferido AQUI no servidor;
 *   3. a nota relida do pedido: tem de ser rascunho, sem número de NFS-e.
 * A escrita é `fn_definir_nbs_rascunho_nfse`, chamada com o token DO USUÁRIO:
 * o banco confere administrador de novo, faz compare-and-swap pelo status lido
 * e a auditoria de `notas_servico` registra quem mudou.
 */
export async function PATCH(request: Request) {
  try {
    const sessao = await autenticarEmissorDeNfse(request);
    if (sessao instanceof NextResponse) return sessao;

    const administrador = await ehAdministradorServerSide(sessao.supabase, sessao.userId);
    if (!administrador) {
      return respostaDeErro(403, "Só administrador altera o NBS da NFS-e.", { code: "SEM_PERMISSAO_NBS" });
    }

    let corpo: Record<string, unknown>;
    try {
      corpo = (await request.json()) as Record<string, unknown>;
    } catch {
      return respostaDeErro(400, "Corpo da requisição inválido.");
    }

    const idInt = lerIdInt(corpo?.id_int);
    const ref = String(corpo?.ref ?? "").trim().toUpperCase();
    if (!idInt || !ref) return respostaDeErro(400, "Pedido ou referência da nota ausente.");

    const nbs = conferirNbsDigitado(String(corpo?.codigo_nbs ?? ""));
    if (!nbs.ok) return respostaDeErro(422, nbs.motivo, { code: "NBS_INVALIDO" });

    // A nota relida do pedido, com o JWT do usuário: nunca o que a tela mandou.
    const { data: lida, error: erroLeitura } = await sessao.supabase
      .from("notas_servico")
      .select("id, ref, id_int, status, numero_nfse")
      .eq("ref", ref)
      .eq("id_int", idInt)
      .maybeSingle();
    if (erroLeitura) {
      console.error("[API][RascunhoNfse] Falha ao reler a nota para o NBS:", erroLeitura.message);
      return respostaDeErro(500, "Não foi possível ler a nota de serviço.");
    }
    const nota = lida as { id: string; status: string | null; numero_nfse: string | null } | null;
    if (!nota) return respostaDeErro(404, "Nota de serviço não encontrada neste pedido.");
    if (!nbsEditavelNaNota(nota)) {
      return respostaDeErro(409, mensagemDaRecusaDoNbs("STATUS_NAO_EDITAVEL"), { code: "STATUS_NAO_EDITAVEL" });
    }

    const { data: resultado, error } = await sessao.supabase.rpc("fn_definir_nbs_rascunho_nfse", {
      p_id: nota.id,
      p_codigo_nbs: nbs.nbs,
      p_status_lido: String(nota.status ?? "").trim().toUpperCase()
    });
    if (error) {
      // Função ainda não criada no banco (migration 20261016 não aplicada).
      if (error.code === "PGRST202" || /fn_definir_nbs_rascunho_nfse/.test(error.message ?? "")) {
        console.error("[API][RascunhoNfse] fn_definir_nbs_rascunho_nfse indisponível:", error.message);
        return respostaDeErro(503, "A edição do NBS ainda não está disponível no banco.", { code: "NBS_INDISPONIVEL" });
      }
      if (error.code === "42501") return respostaDeErro(403, "Só administrador altera o NBS da NFS-e.", { code: "SEM_PERMISSAO_NBS" });
      console.error("[API][RascunhoNfse] Falha ao gravar o NBS:", error.message);
      return respostaDeErro(500, "Não foi possível gravar o NBS.");
    }

    const saida = (resultado ?? {}) as { alterada?: boolean; motivo?: string; codigo_nbs?: string };
    if (saida.alterada !== true) {
      return respostaDeErro(409, mensagemDaRecusaDoNbs(saida.motivo), { code: saida.motivo || "NBS_NAO_GRAVADO" });
    }
    return NextResponse.json({ success: true, ref, codigo_nbs: saida.codigo_nbs ?? nbs.nbs }, { headers: SEM_CACHE });
  } catch (err) {
    console.error("[API][RascunhoNfse] Erro inesperado ao gravar o NBS:", err);
    return respostaDeErro(500, "Erro inesperado ao gravar o NBS.");
  }
}
