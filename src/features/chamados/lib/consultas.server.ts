/**
 * A LISTA FECHADA de consultas que a IA pode pedir. Não existe SQL livre: a IA
 * escolhe um nome daqui e preenche os campos; as colunas e os filtros são fixos
 * no código. Tudo passa pelo cliente de `cliente-leitura.server.ts`.
 *
 * Nunca sai daqui: CPF/CNPJ, linha digitável, PIX, link de cobrança ou de PDF,
 * chave de NF-e, telefone e e-mail do cliente.
 *
 * Roda apenas no servidor.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AcessoUsuario } from "@/features/maestro/core/agent/maestro-agent-acesso.server";
import { consultarPedido, SECOES_DO_PEDIDO } from "@/features/maestro/core/agent/maestro-agent-pedido.server";
import { lerPaginasDoManual } from "@/features/maestro/core/agent/maestro-agent-manual.server";
import { semContato } from "@/features/chamados/lib/segredos";

type Linha = Record<string, unknown>;
type Numeros = { pedidos?: string[]; cobrancas?: string[]; notas?: string[] };
/** `conferidos`: os números que a consulta ACHOU no banco (alimenta o "não conferido" do chamado). */
export type ResultadoDaConsulta = {
  ok: boolean;
  conferidos: Numeros;
  /** Lista para a pessoa escolher: os números existem, mas nenhum está identificado como o do problema. */
  candidatos?: true;
  dados: unknown;
};
export type ContextoDaConsulta = { leitura: SupabaseClient; acesso: AcessoUsuario };

type Consulta = {
  descricao: string;
  parametros: Record<string, unknown>;
  executar: (ctx: ContextoDaConsulta, entrada: Linha) => Promise<ResultadoDaConsulta>;
};

const nada = (motivo: string): ResultadoDaConsulta => ({ ok: false, conferidos: {}, dados: { motivo } });
const textos = (valores: unknown[]) => [...new Set(valores.filter((v) => v !== null && v !== undefined && v !== "").map(String))];

function inteiro(valor: unknown): number | null {
  const n = Number(String(valor ?? "").replace(/^[#\s]+/, "").trim());
  return Number.isSafeInteger(n) && n > 0 && n <= 2_147_483_647 ? n : null;
}

async function linhas(consulta: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<Linha[]> {
  const { data, error } = await consulta;
  if (error) throw new Error(error.message);
  return (data ?? []) as Linha[];
}

/** Cobranças e notas que vieram nas partes de `consultarPedido`. */
function numerosDasPartes(partes: Partial<Record<string, unknown>>): Numeros {
  const cobrancas: unknown[] = [];
  JSON.stringify(partes, (chave, valor) => {
    if (chave === "numero_do_pagamento" || chave === "numero_do_pagamento_de_origem") cobrancas.push(valor);
    return valor;
  });
  const notas = ((partes.nota_fiscal as { notas?: { numero?: unknown }[] } | undefined)?.notas ?? []).map((n) => n.numero);
  return { cobrancas: textos(cobrancas), notas: textos(notas) };
}

const COLUNAS_COBRANCA =
  "id_pagamento, id_int, id_cliente, cliente, empresa, tipo_cobranca, forma_pgto, valor, valor_frete, status, confirmado, confirmado_por, " +
  "data_confirmacao, aprovado_por, vencimento, paid_at, created_at, motivo_cancela, erro_pagamento, boleto_enviadoo, is_parcial, is_extra, " +
  "troca_tipo_pgto, motivo_troca, saldo_pendente, p_valor_entrada, p_qtd_parcelas, p_dias_pra_inicio, p_intervalo";
const COLUNAS_TITULO =
  "id_int, id_pagamento, parcela, total_parcelas, valor, valor_atualizado, vencimento, status, paid_at, empresa, n_nf, is_prorrogado, " +
  "deposito_conta, forma_recebimento, created_at";
const COLUNAS_NFE =
  "numero_nf, serie, id_int, id_cliente, id_empresa, dest_nome, tipo_nota, status, status_sefaz, mensagem_sefaz, erro_mensagem, natureza_operacao, " +
  "valor_produtos, valor_frete, valor_desconto, valor_total_nf, data_autorizacao, data_cancelamento, created_at, criado_por_nome, cancelado_por_nome";
const COLUNAS_NFSE =
  "numero_nfse, id_int, id_cliente, id_empresa, status, status_prefeitura, mensagem_prefeitura, erro_mensagem, natureza_operacao, discriminacao, " +
  "valor_servicos, valor_desconto, valor_liquido, valor_iss, iss_retido, created_at, data_cancelamento, criado_por_nome, cancelado_por_nome";

function comNotas(nfe: Linha[], nfse: Linha[]): ResultadoDaConsulta {
  if (nfe.length + nfse.length === 0) return nada("NENHUMA_NOTA_ENCONTRADA");
  return {
    ok: true,
    conferidos: {
      notas: textos([...nfe.map((n) => n.numero_nf), ...nfse.map((n) => n.numero_nfse)]),
      pedidos: textos([...nfe, ...nfse].map((n) => n.id_int))
    },
    dados: { notas_de_produto_nfe: nfe, notas_de_servico_nfse: nfse, empresas: "1 = Ideal, 2 = Birô, 3 = E3, 4 = Lisiton" }
  };
}

const MAX_NOTAS_LIDAS = 500;
const MAX_NOTAS_DEVOLVIDAS = 40;
/** Cabe na URL e, com folga, nas 1.000 linhas que o PostgREST devolve. */
const PEDIDOS_POR_LOTE = 100;

const maiusculas = (valor: unknown) => String(valor ?? "").trim().toUpperCase();
const ehFaturado = (c: Linha) => maiusculas(c.tipo_cobranca).includes("FATURADO");

/** A entrada de um pedido faturado: a cobrança à vista (PIX, boleto ou cartão) ao lado da faturada. */
function entradaDoPedido(cobrancas: Linha[]): Linha[] {
  const ativas = cobrancas.filter((c) => !maiusculas(c.status).startsWith("CANCEL"));
  if (!ativas.some(ehFaturado)) return [];
  return ativas.filter((c) => Number(c.p_valor_entrada) > 0 || /^(PIX|BOLETO|CARD)/.test(maiusculas(c.tipo_cobranca)));
}

async function notasRecentes(leitura: SupabaseClient, dias: number, soComEntrada: boolean): Promise<ResultadoDaConsulta> {
  // Meia-noite de Brasília, `dias` dias atrás.
  const desde = `${new Date(Date.now() - 3 * 3_600_000 - dias * 86_400_000).toISOString().slice(0, 10)}T03:00:00Z`;
  const notas = await linhas(
    leitura
      .from("notas_fiscais")
      .select(
        "id, id_int, numero_nf, id_empresa, dest_nome, tipo_nota, status, valor_total_nf, data_autorizacao, created_at, informacoes_complementares"
      )
      .or(`created_at.gte.${desde},data_autorizacao.gte.${desde}`)
      .order("created_at", { ascending: false })
      .limit(MAX_NOTAS_LIDAS)
  );

  const pedidos = [...new Set(notas.map((n) => Number(n.id_int)).filter((n) => n > 0))];
  const lotes = Array.from({ length: Math.ceil(pedidos.length / PEDIDOS_POR_LOTE) }, (_, i) =>
    pedidos.slice(i * PEDIDOS_POR_LOTE, (i + 1) * PEDIDOS_POR_LOTE)
  );
  const [parcelas, cobrancas] = await Promise.all([
    Promise.all(
      lotes.map((lote) =>
        linhas(
          leitura
            .from("notas_fiscais_pagamentos")
            .select("id_nota_fiscal, numero_parcela, tipo_registro, descricao_forma_pagamento, valor, data_vencimento")
            .in("id_int", lote)
            .eq("ativo", true)
            .order("numero_parcela")
            .limit(1000)
        )
      )
    ),
    Promise.all(
      lotes.map((lote) =>
        linhas(
          leitura
            .from("pagamentos_v2")
            .select("id_int, id_pagamento, tipo_cobranca, forma_pgto, valor, status, paid_at, p_valor_entrada")
            .in("id_int", lote)
            .order("id_pagamento")
            .limit(1000)
        )
      )
    )
  ]).then((r) => r.map((grupo) => grupo.flat()));

  const candidatas = notas
    .map((n) => {
      const daNota = parcelas.filter((p) => p.id_nota_fiscal === n.id);
      const semId = (p: Linha) => ({ ...p, id_nota_fiscal: undefined });
      const entrada_na_nota = daNota.filter((p) => maiusculas(p.tipo_registro) === "ENTRADA").map(semId);
      const entrada_nas_cobrancas_do_pedido = entradaDoPedido(cobrancas.filter((c) => c.id_int === n.id_int));
      return {
        pedido: n.id_int,
        numero_nf: n.numero_nf,
        id_empresa: n.id_empresa,
        cliente: n.dest_nome,
        tipo_nota: n.tipo_nota,
        status: n.status,
        valor_total_nf: n.valor_total_nf,
        criada_em: n.created_at,
        autorizada_em: n.data_autorizacao,
        observacao_preenchida: String(n.informacoes_complementares ?? "").trim() !== "",
        entrada_na_nota,
        demais_parcelas_da_nota: daNota.filter((p) => maiusculas(p.tipo_registro) !== "ENTRADA").map(semId),
        entrada_nas_cobrancas_do_pedido
      };
    })
    .filter((n) => !soComEntrada || n.entrada_na_nota.length + n.entrada_nas_cobrancas_do_pedido.length > 0);
  if (candidatas.length === 0) return nada("NENHUMA_NOTA_NO_PERIODO");

  const devolvidas = candidatas.slice(0, MAX_NOTAS_DEVOLVIDAS);
  return {
    ok: true,
    conferidos: { pedidos: textos(devolvidas.map((n) => n.pedido)), notas: textos(devolvidas.map((n) => n.numero_nf)) },
    candidatos: true,
    dados: {
      dias,
      notas_encontradas: candidatas.length,
      lista_incompleta: candidatas.length > devolvidas.length || notas.length === MAX_NOTAS_LIDAS,
      notas: devolvidas,
      como_ler:
        "Entrada só nas cobranças do pedido e não na nota pode ser justamente o problema relatado, ou uma nota de remessa. empresas: 1 = Ideal, 2 = Birô, 3 = E3, 4 = Lisiton."
    }
  };
}

const PENDENCIA_ABERTA = ["ABERTA", "PARCIALMENTE_RESOLVIDA"];
const COLUNAS_PENDENCIA =
  "id, id_int, id_cliente, direcao, motivo, status, valor_original, valor_saldo, valor_reservado, observacao, created_at, encerrado_em, motivo_encerramento";
const COLUNAS_MOVIMENTO =
  "id_int, id_int_origem, id_int_destino, id_pagamento_destino, tipo, tipo_evento, motivo_evento, valor, origem, observacao, cancelado, created_at";
const MAX_MENSAGENS = 150;

/** O saldo da tela Conta Corrente: créditos menos débitos, sem os cancelados. O campo `credito` do cadastro não é usado. */
async function saldoDaContaCorrente(leitura: SupabaseClient, idCliente: number): Promise<number> {
  const movimentos = await linhas(leitura.from("movimento_credito").select("tipo, valor").eq("id_cliente", idCliente).eq("cancelado", false).limit(1000));
  const saldo = movimentos.reduce((s, m) => s + (Number(m.valor) || 0) * (m.tipo === "CREDITO" ? 1 : m.tipo === "DEBITO" ? -1 : 0), 0);
  return Math.round(saldo * 100) / 100;
}

/** O que a aba Histórico do pedido mostra e as pendências abertas de quem compra e de quem paga. */
async function historicoEContaCorrente(leitura: SupabaseClient, numero: number): Promise<ResultadoDaConsulta> {
  const [pedido] = await linhas(leitura.from("propostas").select("id_int, id_cliente, id_faturado, valor_total").eq("id_int", numero).limit(1));
  if (!pedido) return nada("PEDIDO_NAO_ENCONTRADO");
  const clientes = [...new Set([pedido.id_cliente, pedido.id_faturado].map(Number).filter((id) => id > 0))];

  const [mensagens, movimentos, doPedido, dosClientes, saldos] = await Promise.all([
    linhas(
      leitura
        .from("propostas_chat")
        .select("created_at, autor_nome, setor, mensagem")
        .eq("id_int", numero)
        .in("tipo", ["SISTEMA", "MENSAGEM"])
        .order("created_at", { ascending: false })
        .limit(MAX_MENSAGENS)
    ),
    linhas(
      leitura.from("movimento_credito").select(COLUNAS_MOVIMENTO).or(`id_int.eq.${numero},id_int_destino.eq.${numero}`).order("created_at").limit(100)
    ),
    linhas(leitura.from("conta_corrente_pendencias").select(COLUNAS_PENDENCIA).eq("id_int", numero).order("created_at").limit(20)),
    linhas(
      leitura
        .from("conta_corrente_pendencias")
        .select(COLUNAS_PENDENCIA)
        .in("id_cliente", clientes)
        .in("status", PENDENCIA_ABERTA)
        .neq("id_int", numero)
        .order("created_at")
        .limit(50)
    ),
    Promise.all(clientes.map(async (id) => ({ codigo_do_cliente: id, saldo: await saldoDaContaCorrente(leitura, id) })))
  ]);
  const limpas = (lista: Linha[]) => lista.map((l) => ({ ...l, observacao: l.observacao ? semContato(l.observacao) : null }));

  return {
    ok: true,
    conferidos: { pedidos: [String(numero)] },
    dados: {
      valor_atual_do_pedido: pedido.valor_total,
      pendencias_deste_pedido: limpas(doPedido),
      pendencias_abertas_em_outros_pedidos_do_cliente: limpas(dosClientes),
      movimentos_de_credito_do_pedido: limpas(movimentos),
      saldo_da_conta_corrente: saldos,
      historico: mensagens.reverse().map((m) => ({ quando: m.created_at, quem: semContato(m.autor_nome), setor: m.setor, texto: semContato(m.mensagem) })),
      historico_incompleto: mensagens.length === MAX_MENSAGENS,
      como_ler:
        "Pendência é a diferença entre o que foi pago e o valor do pedido depois que ele mudou. FAVOR_CLIENTE: o cliente pagou mais do que o pedido vale hoje. " +
        "FAVOR_EMPRESA: pagou menos. valor_saldo é o que falta resolver. motivo OUTRO é só a categoria: a explicação está em observacao dos movimentos e no historico. " +
        "Saldo positivo é crédito do cliente. Movimento com id_int_destino igual a este pedido é crédito ou débito de outro pedido usado neste. " +
        "O historico não traz a aprovação de artes. Horários em UTC: tire 3 horas."
    }
  };
}

export const CONSULTAS: Record<string, Consulta> = {
  consultar_pedido: {
    descricao:
      "Situação de um pedido ou proposta pelo número: status, cobranças, títulos da Carteira, NF-e, produção, expedição e tarefas. " +
      "Peça só as partes que o problema envolve. É o ponto de partida quando a pessoa cita um pedido.",
    parametros: {
      numero: { type: "string", description: "Número do pedido, só dígitos." },
      partes: { type: "array", items: { type: "string", enum: [...SECOES_DO_PEDIDO] } }
    },
    async executar({ leitura, acesso }, e) {
      const r = await consultarPedido(leitura, acesso, inteiro(e.numero), e.partes);
      if (!r.ok) return { ok: false, conferidos: {}, dados: r };
      const { cobrancas, notas } = numerosDasPartes(r.secoes ?? {});
      return { ok: true, conferidos: { pedidos: [String(r.numero)], cobrancas, notas }, dados: r };
    }
  },
  itens_e_fretes_do_pedido: {
    descricao: "Itens do pedido (quantidade, valor unitário, subtotal, desconto, peso) e as cotações de frete gravadas, com a escolhida.",
    parametros: { numero: { type: "string", description: "Número do pedido, só dígitos." } },
    async executar({ leitura }, e) {
      const numero = inteiro(e.numero);
      if (!numero) return nada("NUMERO_INVALIDO");
      const [itens, fretes] = await Promise.all([
        linhas(
          leitura
            .from("produtos_proposta")
            .select(
              "id, id_produto, nome_produto, nome_fiscal, modelo_descri, qtd, valor_unt, fixo, valor_base, valor_extra, valor_sub_total, desconto_tipo, desconto_valor, peso_total, status_item, is_estoque"
            )
            .eq("id_int", numero)
            .order("id")
            .limit(60)
        ),
        linhas(
          leitura
            .from("cotacao_frete")
            .select("servico, valor, prazo, cep, peso, escolhido, origem, desatualizado, margem_percentual, created_at")
            .eq("id_int", numero)
            .order("created_at", { ascending: false })
            .limit(40)
        )
      ]);
      if (itens.length + fretes.length === 0) return nada("PEDIDO_SEM_ITENS_OU_INEXISTENTE");
      return { ok: true, conferidos: { pedidos: [String(numero)] }, dados: { itens, fretes } };
    }
  },
  historico_e_conta_corrente: {
    descricao:
      "Histórico do pedido (linha do tempo e movimentos de crédito) e Conta Corrente do cliente: pendências abertas, deste e de outros pedidos, e o saldo. " +
      "Obrigatória quando os valores do pedido, da cobrança e da nota não batem, e para qualquer dúvida de crédito, débito ou pendência.",
    parametros: { numero: { type: "string", description: "Número do pedido, só dígitos." } },
    async executar({ leitura }, e) {
      const numero = inteiro(e.numero);
      return numero ? historicoEContaCorrente(leitura, numero) : nada("NUMERO_INVALIDO");
    }
  },
  consultar_cobranca: {
    descricao: "Uma cobrança pelo número dela (como 26400-D) e os títulos da Carteira que nasceram dela.",
    parametros: { numero_da_cobranca: { type: "string", description: "Número do pedido, hífen e letra, como 26400-D." } },
    async executar({ leitura }, e) {
      const numero = String(e.numero_da_cobranca ?? "").trim().toUpperCase();
      if (!/^\d{1,9}(-[A-Z0-9]{1,6})?$/.test(numero)) return nada("NUMERO_INVALIDO");
      const [cobrancas, titulos] = await Promise.all([
        linhas(leitura.from("pagamentos_v2").select(COLUNAS_COBRANCA).eq("id_pagamento", numero).limit(5)),
        linhas(leitura.from("boletos").select(COLUNAS_TITULO).eq("id_pagamento", numero).order("parcela").limit(60))
      ]);
      if (cobrancas.length === 0) return nada("COBRANCA_NAO_ENCONTRADA");
      return {
        ok: true,
        conferidos: { cobrancas: [numero], pedidos: textos(cobrancas.map((c) => c.id_int)) },
        dados: {
          cobrancas,
          titulos,
          como_ler: "status PAID com confirmado=false é pago pelo cliente e ainda não conferido pelo Financeiro. Título é o boleto ou depósito na Carteira."
        }
      };
    }
  },
  consultar_nota_pelo_numero: {
    descricao: "Nota fiscal pelo número: NF-e (produto) e NFS-e (serviço). O mesmo número pode existir em empresas diferentes.",
    parametros: { numero_da_nota: { type: "string", description: "Só dígitos." } },
    async executar({ leitura }, e) {
      const numero = String(e.numero_da_nota ?? "").trim();
      if (!/^\d{1,12}$/.test(numero)) return nada("NUMERO_INVALIDO");
      const [nfe, nfse] = await Promise.all([
        linhas(leitura.from("notas_fiscais").select(COLUNAS_NFE).eq("numero_nf", numero).limit(10)),
        linhas(leitura.from("notas_servico").select(COLUNAS_NFSE).eq("numero_nfse", numero).limit(10))
      ]);
      return comNotas(nfe, nfse);
    }
  },
  consultar_notas_do_pedido: {
    descricao: "Todas as notas de um pedido, NF-e e NFS-e, com valores, retorno da SEFAZ ou da prefeitura e erros. Use para saber se a nota já saiu.",
    parametros: { numero: { type: "string", description: "Número do pedido, só dígitos." } },
    async executar({ leitura }, e) {
      const numero = inteiro(e.numero);
      if (!numero) return nada("NUMERO_INVALIDO");
      const [nfe, nfse] = await Promise.all([
        linhas(leitura.from("notas_fiscais").select(COLUNAS_NFE).eq("id_int", numero).order("created_at").limit(20)),
        linhas(leitura.from("notas_servico").select(COLUNAS_NFSE).eq("id_int", numero).order("created_at").limit(20))
      ]);
      return comNotas(nfe, nfse);
    }
  },
  buscar_notas_recentes: {
    descricao:
      "NF-e de produto criadas ou autorizadas nos últimos dias, da mais nova para a mais antiga, com o cliente, o valor, as parcelas e a entrada " +
      "(na nota e nas cobranças do pedido). Não traz NFS-e. Use para sugerir de qual pedido a pessoa fala quando o problema é de nota e ela não sabe o número. " +
      "São candidatos: depois que a pessoa confirmar, consulte o pedido escolhido.",
    parametros: {
      dias: { type: "integer", description: "De 1 a 10. Use 3 se a pessoa não disser o prazo." },
      so_com_entrada: { type: "boolean", description: "true = só as que têm entrada, na nota ou nas cobranças do pedido." }
    },
    async executar({ leitura }, e) {
      const dias = Math.min(10, Math.max(1, Math.trunc(Number(e.dias)) || 3));
      return notasRecentes(leitura, dias, e.so_com_entrada === true);
    }
  },
  buscar_cliente: {
    descricao:
      "Acha um cliente pelo código ou por parte do nome e traz o saldo da Conta Corrente e os 8 pedidos mais recentes quando sobra um só. " +
      "Use quando a pessoa cita o cliente e não o número do pedido.",
    parametros: { busca: { type: "string", description: "Código do cliente ou parte do nome (3 letras ou mais)." } },
    async executar({ leitura }, e) {
      // Só letras, números e espaço: % e _ são curingas do ilike; vírgula e parêntese, sintaxe do filtro.
      const busca = String(e.busca ?? "").replace(/[^\p{L}\p{N}\s.&-]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 80);
      const colunas = "id_cliente, nome, fantasia, ativo, restricao, nome_vendedor, cidade_uf, empresa_padrao, padrao_pagamento";
      const codigo = /^\d+$/.test(busca) ? inteiro(busca) : null;
      if (!codigo && busca.length < 3) return nada("BUSCA_CURTA_DEMAIS");
      const base = leitura.from("clientes").select(colunas);
      const clientes = await linhas(codigo ? base.eq("id_cliente", codigo).limit(1) : base.ilike("nome", `%${busca}%`).order("nome").limit(8));
      if (clientes.length === 0) return nada("CLIENTE_NAO_ENCONTRADO");
      const pedidos =
        clientes.length === 1
          ? await linhas(
              leitura
                .from("propostas")
                .select("id_int, status_interno, valor_total, vendedor, empresa, created_at")
                .eq("id_cliente", clientes[0].id_cliente as number)
                .order("created_at", { ascending: false })
                .limit(8)
            )
          : [];
      const saldo = clientes.length === 1 ? { saldo_da_conta_corrente: await saldoDaContaCorrente(leitura, clientes[0].id_cliente as number) } : {};
      return {
        ok: true,
        conferidos: { pedidos: textos(pedidos.map((p) => p.id_int)) },
        candidatos: true,
        dados: { clientes, ...saldo, pedidos_recentes: pedidos }
      };
    }
  },
  consultar_conta_a_pagar: {
    descricao: "Título do Contas a Pagar (o que a empresa deve a fornecedor) pelo número do documento, com as parcelas.",
    parametros: { numero_do_documento: { type: "string", description: "Número da nota ou do documento do fornecedor." } },
    async executar({ leitura }, e) {
      const numero = String(e.numero_do_documento ?? "").trim().slice(0, 60);
      if (!numero) return nada("NUMERO_INVALIDO");
      const titulos = await linhas(
        leitura
          .from("cp_titulos")
          .select(
            "id, empresa_id, origem, tipo_documento, numero_documento, data_emissao, valor_total, situacao, descricao, aprovado_em, cancelado_motivo, cancelado_em, criado_em"
          )
          .eq("numero_documento", numero)
          .limit(10)
      );
      if (titulos.length === 0) return nada("TITULO_NAO_ENCONTRADO");
      const parcelas = await linhas(
        leitura
          .from("cp_parcelas")
          .select("titulo_id, numero, vencimento, valor, desconto, acrescimo, situacao")
          .in("titulo_id", titulos.map((t) => t.id as number))
          .order("numero")
          .limit(100)
      );
      return { ok: true, conferidos: {}, dados: { titulos, parcelas } };
    }
  },
  relatos_abertos: {
    descricao:
      "Relatos deste canal ainda não resolvidos, do pedido informado ou, sem número, os 10 mais recentes. Use antes de fechar um relato, " +
      "para juntar no que já existe do mesmo caso. pode_juntar=false é chamado do formato antigo: cite o número dele, mas não junte.",
    parametros: { numero: { type: "string", description: "Número do pedido, só dígitos, ou vazio." } },
    async executar({ leitura }, e) {
      const numero = inteiro(e.numero);
      const base = leitura.from("chamados").select("id, status, tipo, titulo, pedidos, cobrancas, notas, created_at, atualizado_em, relato").neq("status", "RESOLVIDO");
      const achados = await linhas((numero ? base.contains("pedidos", [String(numero)]) : base).order("created_at", { ascending: false }).limit(10));
      if (achados.length === 0) return nada("NENHUM_RELATO_ABERTO");
      return { ok: true, conferidos: {}, dados: { relatos: achados.map(({ id, tipo, ...r }) => ({ numero_do_relato: id, pode_juntar: tipo !== null, ...r })) } };
    }
  },
  ler_manual: {
    descricao:
      "Lê até 2 páginas do manual do Vibe pelo identificador do índice. Use para saber se o que a pessoa relata é erro ou é a regra do sistema.",
    parametros: { paginas: { type: "array", items: { type: "string" } } },
    async executar({ acesso }, e) {
      const pedidas = Array.isArray(e.paginas) ? e.paginas.map(String).slice(0, 2) : [];
      const lido = lerPaginasDoManual(pedidas, { podeVerRestritas: acesso.superAdmin || acesso.admin });
      const paginas = lido.encontradas.map((p) => ({ pagina: p.pagina, titulo: p.titulo, onde_fica: p.onde_fica, conteudo: p.conteudo }));
      return { ok: paginas.length > 0, conferidos: {}, dados: { paginas, nao_encontradas: lido.nao_encontradas } };
    }
  }
};

/** A lista no formato da API. Ordem fixa: ela fica congelada em cada conversa. */
export function ferramentasDaApi() {
  return Object.entries(CONSULTAS).map(([name, c]) => ({
    name,
    description: c.descricao,
    strict: true,
    input_schema: {
      type: "object" as const,
      properties: c.parametros,
      required: Object.keys(c.parametros),
      additionalProperties: false
    }
  }));
}

/** Executa uma consulta da lista. Nome desconhecido e falha viram resposta para a IA, nunca exceção. */
export async function executarConsulta(ctx: ContextoDaConsulta, nome: string, entrada: unknown): Promise<ResultadoDaConsulta> {
  if (!Object.hasOwn(CONSULTAS, nome)) return nada("CONSULTA_FORA_DA_LISTA");
  try {
    return await CONSULTAS[nome].executar(ctx, (entrada ?? {}) as Linha);
  } catch (erro) {
    console.error(`[chamados] consulta ${nome}:`, erro instanceof Error ? erro.message : "falha");
    return nada("ERRO_NA_CONSULTA");
  }
}
