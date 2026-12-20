/**
 * Orçamento criado pelo cliente no site (etapa 2 de 3, 02/12/2026).
 *
 * O orçamento entra no Vibe pelo MESMO caminho do vendedor: `saveProposta`, com a
 * chave de serviço e o `user_id` do vendedor do cliente (como o Maestro faz no
 * servidor). Nasce em NOVO, com a empresa padrão do cliente ou "Ideal Grafica",
 * e o número sai do banco. O que é só do site fica em `site_cliente_propostas`
 * (origem "site", conta que criou, aviso do e-mail, orientações) e em
 * `site_cliente_anexos` + bucket privado `site-anexos`.
 *
 * Cliente:
 *   - login ligado a cliente(s): usa o ligado (o site manda qual quando há mais de um);
 *   - login sem cliente: CPF/CNPJ + nome + telefone. Documento novo cria o cliente
 *     (mesma função do cadastro online) com o vendedor do rodízio; documento já
 *     cadastrado usa esse cliente e o vendedor dele, e marca "e-mail do site não
 *     confirmado no cadastro".
 *
 * Contrato em docs/api/site-conta.md.
 */
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { areaClienteFlagAtiva, derivarTokenAreaCliente } from "@/features/area-cliente/services/area-cliente.server";
import { contatosParaEscolher } from "@/features/cadastros/lib/contatos-ativos";
import { escolherPessoaDoCodigo, RECEITA_TIMEOUT_MS, type UsuarioDoCodigo } from "@/features/cadastros/services/cadastro-online.server";
import { donoDoCodigoDividido } from "@/features/site/lib/vendedor-site";
import { criarClienteDoCadastroOnline } from "@/features/cadastros/services/cadastro-online-cliente.server";
import { getCadastroCompleto } from "@/features/cadastros/services/cadastros.service";
import { consultarReceitaCnpj } from "@/features/cadastros/services/receita-cnpj.server";
import type { Cadastro, CadastroEndereco } from "@/features/cadastros/types";
import { OPCAO_RETIRA_BALCAO, type OpcaoFrete } from "@/features/maestro/core/agent/maestro-agent-frete.server";
import { getClienteVendedorPadrao } from "@/features/orcamentos/orcamento-utils";
import { saveProposta } from "@/features/orcamentos/services/orcamentos.service";
import type { PedidoModeloState, PropostaFormState, PropostaFrete, PropostaItem } from "@/features/orcamentos/types";
import { mapSupabaseProdutoRowToProduto } from "@/features/produtos/mappers";
import type { SupabaseProdutoRow } from "@/features/produtos/types.supabase";
import { avaliarItem } from "@/features/site/lib/frete-site";
import {
  ANEXOS_BUCKET,
  mesmoEnderecoDoSite,
  modelosNaPrateleira,
  montarItemDoSite,
  validarDivisaoDoItem,
  type EntradaOrcamentoSite,
  type LoteDeCor,
  type EntregaDaEntrada,
  type LinhaTipoVariacao,
  type LinhaVariacao
} from "@/features/site/lib/orcamento-site";
import { clienteGuardadoNaConta, dadosDaConta, idDoEnderecoParaConta } from "@/features/site/services/cadastro-site.server";
import { consumir, idsDosClientesDoEmail, type SessaoSite } from "@/features/site/services/conta-site.server";
import { carregarProdutos, cotarFreteDoSite } from "@/features/site/services/frete-site.server";

export const LIMITE_ORCAMENTO_CONTA = { maximo: 10, segundos: 3600 } as const;
export const LIMITE_ORCAMENTO_GLOBAL = { maximo: 200, segundos: 3600 } as const;

const URL_PAGAMENTO = (process.env.AREA_CLIENTE_URL_BASE || "https://vibe.ai-ideal.com.br").replace(/\/+$/, "");
const EMPRESA_PADRAO = "Ideal Grafica";

export type AnexoParaEnviar = { nome: string; caminho: string; content_type: string; token: string; url_envio: string };
export type ResultadoCriarOrcamento =
  | {
      tipo: "ok";
      numero: number;
      total: number;
      status: string;
      link_pagamento: string | null;
      anexos: AnexoParaEnviar[];
    }
  | { tipo: "recusado"; status: number; codigo: string; erro: string }
  | { tipo: "limite"; segundos: number };

const recusa = (status: number, codigo: string, erro: string): ResultadoCriarOrcamento => ({ tipo: "recusado", status, codigo, erro });

type Vendedor = { userId: string; nome: string };

/**
 * Cor com que o lote novo nasce na aba Pedido (`padroesDeNovoLote` da tela): a cor do
 * formato do produto cujo número é `produtos.id_modelo_cor`. Sem ela, nenhuma.
 */
async function coresPadraoDosProdutos(
  service: SupabaseClient,
  produtos: Array<{ id_produto: number; id_formato?: number | null; id_modelo_cor?: number | null }>
): Promise<Map<number, string>> {
  const comPadrao = produtos.filter((p) => p.id_formato != null && p.id_modelo_cor != null);
  const mapa = new Map<number, string>();
  if (comPadrao.length === 0) return mapa;
  const { data, error } = await service
    .from("producao_formatos")
    .select("id_formato_num, producao_cores(name, id_modelo_cor_num)")
    .in("id_formato_num", [...new Set(comPadrao.map((p) => Number(p.id_formato)))]);
  if (error) throw new Error(`falha ao ler as cores dos formatos: ${error.message}`);
  const formatos = (data ?? []) as Array<{ id_formato_num: number; producao_cores: Array<{ name: string | null; id_modelo_cor_num: number | null }> | null }>;
  for (const p of comPadrao) {
    const cores = formatos.filter((f) => Number(f.id_formato_num) === Number(p.id_formato)).flatMap((f) => f.producao_cores ?? []);
    const nome = cores.find((c) => Number(c.id_modelo_cor_num) === Number(p.id_modelo_cor))?.name?.trim();
    if (nome) mapa.set(Number(p.id_produto), nome);
  }
  return mapa;
}

/**
 * Pessoa do código de vendedor do cliente. Código de um usuário só: a escolha do
 * cadastro online. Código DIVIDIDO (06/12/2026): o usuário cujo nome bate com
 * `clientes.nome_vendedor`, senão o dono do código (`donoDoCodigoDividido`).
 */
async function vendedorDoCodigo(service: SupabaseClient, idVendedor: string, nomeDoCadastro: string | null): Promise<Vendedor | null> {
  const [{ data: doCodigo }, { data: pendentes }] = await Promise.all([
    service.from("usuarios").select("user_id,id_vendedor,nome_usuario,meu_vendedor,is_vendedor,id_perfil").eq("id_vendedor", idVendedor),
    service.from("perfis").select("id").eq("slug", "pendente_aprovacao")
  ]);
  const idsPendentes = new Set(((pendentes ?? []) as Array<{ id: unknown }>).map((p) => String(p.id)));
  const linhas = ((doCodigo ?? []) as Array<UsuarioDoCodigo & { id_perfil?: unknown }>).map((u) => ({
    ...u,
    perfil_pendente: u.id_perfil != null && idsPendentes.has(String(u.id_perfil))
  }));
  const pessoa = linhas.length > 1 ? donoDoCodigoDividido(linhas, idVendedor, nomeDoCadastro) : escolherPessoaDoCodigo(linhas, idVendedor);
  if (!pessoa?.user_id) return null;
  const nome = String(pessoa.meu_vendedor ?? "").trim() || String(pessoa.nome_usuario ?? "").trim();
  return nome ? { userId: pessoa.user_id, nome } : null;
}

/**
 * Dono da proposta do site para um cliente que já existe (só leitura). O código e o
 * nome do vendedor lidos da TABELA: o detalhe do cadastro (`getCadastroCompleto`) não
 * traz `id_vendedor`, e sem ele todo cliente cairia no rodízio. `null` = sem vendedor
 * válido (quem chama usa o rodízio).
 */
export async function vendedorDoClienteParaOSite(service: SupabaseClient, idCliente: number): Promise<Vendedor | null> {
  const { data: linhaCliente, error } = await service
    .from("clientes")
    .select("id_vendedor, nome_vendedor")
    .eq("id_cliente", idCliente)
    .maybeSingle();
  if (error) throw new Error(`falha ao ler o vendedor do cliente: ${error.message}`);
  const idVendedor = linhaCliente?.id_vendedor ? String(linhaCliente.id_vendedor) : null;
  if (!idVendedor) return null;
  return vendedorDoCodigo(service, idVendedor, String(linhaCliente?.nome_vendedor ?? "").trim() || null);
}

/**
 * Próximo do rodízio (atômico no banco) com o código e o nome comercial dele.
 * O rodízio guarda a PESSOA (user_id), não o código: o dono da proposta é ela, e o
 * cliente novo recebe o código e o nome dela. Mesmo com código dividido, a regra
 * do nome (`donoDoCodigoDividido`) aponta para essa mesma pessoa.
 */
export async function vendedorDoRodizio(service: SupabaseClient): Promise<Vendedor & { idVendedor: string }> {
  const { data: userId, error } = await service.rpc("site_cliente_proximo_vendedor");
  if (error || !userId) throw new Error(`rodizio indisponivel: ${error?.message ?? "sem vendedor"}`);
  const { data: u, error: erroUsuario } = await service
    .from("usuarios")
    .select("user_id,id_vendedor,nome_usuario,meu_vendedor")
    .eq("user_id", String(userId))
    .maybeSingle();
  if (erroUsuario || !u) throw new Error(`vendedor do rodizio sem usuario: ${erroUsuario?.message ?? String(userId)}`);
  const nome = String(u.meu_vendedor ?? "").trim() || String(u.nome_usuario ?? "").trim();
  return { userId: String(u.user_id), idVendedor: String(u.id_vendedor ?? u.user_id), nome };
}

/** Mesma escolha da tela ao selecionar o cliente: entrega, depois principal, depois o primeiro. */
function enderecoDaTela(cadastro: Cadastro): CadastroEndereco | null {
  const lista = cadastro.enderecos ?? [];
  return lista.find((e) => e.tipo === "entrega") ?? lista.find((e) => e.tipo === "principal") ?? lista[0] ?? null;
}

const soDigitos = (v: unknown) => String(v ?? "").replace(/\D/g, "");

/** Endereço de entrega digitado, num cliente do próprio login: reaproveita o igual (CEP + número) ou cria. */
async function enderecoDeEntrega(service: SupabaseClient, idCliente: number, cadastro: Cadastro, e: EntregaDaEntrada): Promise<string> {
  // Igual = CEP + número + rua, sem caixa, acento, espaço nem pontuação (06/12/2026).
  const igual = (cadastro.enderecos ?? []).find((x) => mesmoEnderecoDoSite(e, x));
  if (igual) return igual.id;
  const { data, error } = await service
    .from("enderecos")
    .insert({
      id_cliente: idCliente,
      cep: e.cep,
      endereco: e.endereco,
      numero: e.numero,
      complemento: e.complemento,
      bairro: e.bairro,
      cidade: e.cidade,
      uf: e.uf,
      tipo_endereco: "ENTREGA",
      obs: "Criado pelo site."
    })
    .select("id")
    .single();
  if (error || !data) throw new Error(`falha ao gravar o endereco de entrega: ${error?.message ?? "sem retorno"}`);
  return String(data.id);
}

async function carregarCadastro(service: SupabaseClient, idCliente: number): Promise<Cadastro> {
  const { cadastro } = await getCadastroCompleto(String(idCliente), service);
  if (!cadastro) throw new Error(`cadastro ${idCliente} nao encontrado`);
  return cadastro as Cadastro;
}

/** O cartão de frete no formato da proposta, como o Maestro monta. */
function freteDaProposta(cartao: OpcaoFrete, pesoGramas: number): PropostaFrete {
  return {
    id: cartao.id,
    id_int: 0,
    transportadora: cartao.transportadora,
    servico: cartao.servico,
    valor: cartao.valor,
    prazo: cartao.prazo,
    observacao: "",
    escolhido: true,
    pesoUsado: pesoGramas,
    margemPercentual: typeof cartao.margemPercentual === "number" ? cartao.margemPercentual : null
  };
}

const ehRetira = (f: { transportadora: string }) =>
  f.transportadora.trim().toLowerCase() === OPCAO_RETIRA_BALCAO.transportadora.toLowerCase();

export async function criarOrcamentoDoSite(
  service: SupabaseClient,
  sessao: SessaoSite,
  entradaRecebida: EntradaOrcamentoSite
): Promise<ResultadoCriarOrcamento> {
  let entrada = entradaRecebida;
  if (!(await consumir(service, `login-orc:${sessao.id_conta}`, LIMITE_ORCAMENTO_CONTA))) {
    return { tipo: "limite", segundos: LIMITE_ORCAMENTO_CONTA.segundos };
  }
  if (!(await consumir(service, "login-orc-global", LIMITE_ORCAMENTO_GLOBAL))) {
    return { tipo: "limite", segundos: LIMITE_ORCAMENTO_GLOBAL.segundos };
  }

  // ── 1. Qual cliente (sem gravar nada) ────────────────────────────────────
  const ligados = await idsDosClientesDoEmail(service, sessao.email);
  let modo: "ligado" | "documento_existente" | "novo";
  let idCliente: number | null = null;
  if (ligados.length > 0) {
    if (entrada.cliente) return recusa(422, "CLIENTE_JA_LIGADO", "Este login já tem cadastro: escolha o cliente em id_cliente.");
    idCliente = entrada.idCliente ?? (ligados.length === 1 ? ligados[0] : null);
    if (idCliente === null) return recusa(422, "CLIENTE_OBRIGATORIO", "Escolha para qual cliente é o orçamento (id_cliente).");
    // TRAVA: só cliente ligado ao e-mail do login.
    if (!ligados.includes(idCliente)) return recusa(403, "CLIENTE_NAO_LIGADO", "Este cliente não está ligado ao seu e-mail.");
    modo = "ligado";
  } else {
    if (entrada.idCliente !== null) return recusa(403, "CLIENTE_NAO_LIGADO", "Este cliente não está ligado ao seu e-mail.");
    // Conta sem cliente ligado não recebe código de endereço do cadastro.
    if (entrada.idEndereco !== null) return recusa(403, "ENDERECO_NAO_LIGADO", "Este endereço não é de um cliente ligado ao seu e-mail.");
    // Conta que já completou o cadastro (05/12/2026) e não tem cliente ligado (documento
    // que já era de um cliente, ou e-mail da equipe): usa o documento guardado na conta.
    // O corpo com `cliente` continua valendo, como antes.
    if (!entrada.cliente) {
      const conta = await dadosDaConta(service, sessao.id_conta);
      const guardado = clienteGuardadoNaConta(conta);
      if (guardado) entrada = { ...entrada, cliente: guardado, entrega: entrada.entrega ?? conta.entrega };
    }
    if (!entrada.cliente) return recusa(422, "CLIENTE_OBRIGATORIO", "Informe CPF ou CNPJ, nome e telefone.");
    // Exigida ANTES de procurar o documento: a resposta não pode contar se ele já existe.
    if (!entrada.entrega) return recusa(422, "ENTREGA_OBRIGATORIA", "Informe o endereço de entrega.");
    const { data: existente, error } = await service
      .from("vw_cadastros_lista_completa")
      .select("id_cliente, ativo")
      .eq("documento_numeros", entrada.cliente.documentoDigitos)
      .order("ativo", { ascending: false })
      .order("id_cliente", { ascending: true })
      .limit(1)
      .maybeSingle();
    if (error) throw new Error(`busca do documento falhou: ${error.message}`);
    if (existente?.id_cliente) {
      modo = "documento_existente";
      idCliente = Number(existente.id_cliente);
    } else {
      modo = "novo";
    }
  }

  // ── 2. Itens contra o que o site publica (mesma regra da cotação de frete) ──
  const idsProduto = [...new Set(entrada.itens.map((i) => i.idProduto))];
  const doSite = await carregarProdutos(service, idsProduto);
  for (const item of entrada.itens) {
    const r = avaliarItem(item, doSite.get(item.idProduto));
    if (!r.ok) return recusa(422, "RECUSADO", r.erro);
  }
  const idsOpcao = [...new Set(entrada.itens.flatMap((i) => i.opcoes))];
  const [produtosRes, tiposRes] = await Promise.all([
    service.from("produtos").select("*").in("id_produto", idsProduto),
    idsOpcao.length > 0
      ? service.from("tipos_variacoes").select("id, id_variacao, variacao, v_extra, peso, ref, is_ativo").in("id", idsOpcao)
      : Promise.resolve({ data: [] as LinhaTipoVariacao[], error: null })
  ]);
  if (produtosRes.error) throw new Error(`falha ao ler produtos: ${produtosRes.error.message}`);
  if (tiposRes.error) throw new Error(`falha ao ler opcoes: ${tiposRes.error.message}`);
  const tipos = new Map(((tiposRes.data ?? []) as LinhaTipoVariacao[]).map((t) => [Number(t.id), t]));
  const idsVariacao = [...new Set([...tipos.values()].map((t) => Number(t.id_variacao)))];
  const variacoesRes = idsVariacao.length
    ? await service.from("variacoes").select("id_variacao, nome, descricao, is_ativo").in("id_variacao", idsVariacao)
    : { data: [] as LinhaVariacao[], error: null };
  if (variacoesRes.error) throw new Error(`falha ao ler variacoes: ${variacoesRes.error.message}`);
  const variacoes = new Map(((variacoesRes.data ?? []) as LinhaVariacao[]).map((v) => [Number(v.id_variacao), v]));
  const produtos = new Map(
    ((produtosRes.data ?? []) as SupabaseProdutoRow[]).map((row) => [Number(row.id_produto), mapSupabaseProdutoRowToProduto(row, {})])
  );

  // Divisão do item em modelos (lotes da aba Pedido), conferida aqui, antes de
  // qualquer escrita (06/12/2026). Prateleira e cor padrão vêm do cadastro do produto.
  const linhasProduto = new Map(
    ((produtosRes.data ?? []) as Array<{ id_produto: number; is_estoque?: boolean | null; id_formato?: number | null; id_modelo_cor?: number | null }>).map(
      (row) => [Number(row.id_produto), row]
    )
  );
  const coresPadrao = await coresPadraoDosProdutos(service, [...linhasProduto.values()]);
  const lotesPorItem: LoteDeCor[][] = [];
  for (const [posicao, item] of entrada.itens.entries()) {
    const linha = linhasProduto.get(item.idProduto);
    const prateleira = linha?.is_estoque === true;
    const modelos = entrada.modelos?.[posicao] ?? null;
    if (prateleira && modelos !== null) return recusa(400, "MODELOS_NAO_ACEITOS", modelosNaPrateleira(item.idProduto));
    const r = validarDivisaoDoItem(item, entrada.cores?.[posicao] ?? null, modelos, {
      publicadas: doSite.get(item.idProduto)?.modelos_cores,
      corPadrao: coresPadrao.get(item.idProduto) ?? null,
      prateleira
    });
    if (!r.ok) return recusa(422, "CORES_INVALIDAS", r.erro);
    lotesPorItem.push(r.valor);
  }

  // ── 3. Cadastro e endereço (clientes que já existem) ─────────────────────
  let cadastro: Cadastro | null = null;
  let enderecoId: string | null = null;
  let cepEntrega: string;
  if (modo === "novo") {
    cepEntrega = entrada.entrega!.cep;
  } else {
    cadastro = await carregarCadastro(service, idCliente!);
    if (modo === "ligado" && entrada.idEndereco !== null) {
      // TRAVA: o código só casa com endereço DESTE cliente e desta conta; usado como está.
      const escolhido = (cadastro.enderecos ?? []).find((e) => idDoEnderecoParaConta(sessao.id_conta, e.id) === entrada.idEndereco);
      if (!escolhido) return recusa(403, "ENDERECO_NAO_LIGADO", "Este endereço não é do cliente escolhido.");
      enderecoId = escolhido.id;
      cepEntrega = soDigitos(escolhido.cep);
    } else if (modo === "ligado" && entrada.entrega) {
      cepEntrega = entrada.entrega.cep; // o endereço é gravado no passo 5
    } else {
      const endereco = enderecoDaTela(cadastro);
      if (!endereco) {
        return modo === "ligado"
          ? recusa(422, "ENTREGA_OBRIGATORIA", "Informe o endereço de entrega.")
          : recusa(422, "ENTREGA_INDISPONIVEL", "O cadastro deste documento não tem endereço. Fale com o atendente.");
      }
      enderecoId = endereco.id;
      cepEntrega = soDigitos(endereco.cep);
    }
  }

  // ── 4. Frete refeito no servidor (nunca o valor do navegador) ─────────────
  // Sem frete escolhido, o orçamento entra como "Retira no Balcão" (a opção que
  // a cotação do site sempre traz); o vendedor troca na aba Fretes.
  let cartao: OpcaoFrete = OPCAO_RETIRA_BALCAO;
  let pesoUsado = 0;
  if (entrada.frete && !ehRetira(entrada.frete)) {
    if (cepEntrega.length !== 8) return recusa(422, "FRETE_INDISPONIVEL", "O endereço de entrega não tem CEP válido para cotar o frete.");
    const cotacao = await cotarFreteDoSite(service, { cep: cepEntrega, itens: entrada.itens });
    if (cotacao.tipo === "limite") return { tipo: "limite", segundos: 3600 };
    if (cotacao.tipo === "recusado") return recusa(422, "RECUSADO", cotacao.erro);
    const escolhido = cotacao.cartoes.find(
      (c) => c.transportadora === entrada.frete!.transportadora && c.servico === entrada.frete!.servico
    );
    if (!escolhido) {
      return recusa(422, "FRETE_INDISPONIVEL", "Esse frete não está disponível para o endereço de entrega. Cote o frete de novo.");
    }
    cartao = escolhido;
    pesoUsado = cotacao.pesoGramas;
  }
  const modalidade = cartao.id === OPCAO_RETIRA_BALCAO.id ? "RETIRA" : "CIF";

  // ── 5. Escritas: cliente novo, endereço, vendedor ─────────────────────────
  let vendedor: Vendedor;
  let vendedorDoRodizioUsado = false;
  if (modo === "novo") {
    const doRodizio = await vendedorDoRodizio(service);
    vendedorDoRodizioUsado = true;
    vendedor = doRodizio;
    const c = entrada.cliente!;
    const e = entrada.entrega!;
    const consulta = c.tipoPessoa === "JURIDICA" ? await consultarReceitaCnpj(c.documentoDigitos, RECEITA_TIMEOUT_MS) : null;
    const criacao = await criarClienteDoCadastroOnline(service, {
      tipoPessoa: c.tipoPessoa,
      documentoDigitos: c.documentoDigitos,
      nome: c.nome,
      fantasia: null,
      email: sessao.email,
      whatsapp: c.telefone,
      telefoneFixo: null,
      cep: e.cep,
      endereco: e.endereco,
      numero: e.numero,
      complemento: e.complemento,
      bairro: e.bairro,
      cidade: e.cidade,
      uf: e.uf,
      idVendedor: doRodizio.idVendedor,
      nomeVendedor: doRodizio.nome,
      receita: consulta?.estado === "OK" ? consulta.dados : null
    });
    if (!criacao.ok) throw new Error(`cliente novo nao criado: ${criacao.erro}`);
    idCliente = criacao.idCliente;
    cadastro = await carregarCadastro(service, idCliente);
    const endereco = enderecoDaTela(cadastro);
    if (!endereco) throw new Error(`cliente novo ${idCliente} sem endereco`);
    enderecoId = endereco.id;
  } else {
    if (modo === "ligado" && entrada.entrega) {
      enderecoId = await enderecoDeEntrega(service, idCliente!, cadastro!, entrada.entrega);
    }
    const doCliente = await vendedorDoClienteParaOSite(service, idCliente!);
    if (doCliente) {
      const nomeDoCadastro = String(getClienteVendedorPadrao(cadastro!) ?? "").trim();
      vendedor = { userId: doCliente.userId, nome: nomeDoCadastro && nomeDoCadastro !== "Não informado" ? nomeDoCadastro : doCliente.nome };
    } else {
      // Cliente sem vendedor válido: o rodízio decide, e fica marcado.
      vendedor = await vendedorDoRodizio(service);
      vendedorDoRodizioUsado = true;
    }
  }

  // ── 6. Itens como a tela monta ────────────────────────────────────────────
  const precosFixos = cadastro!.usaPrecoFixo ? cadastro!.precosFixos ?? [] : [];
  const itens: PropostaItem[] = entrada.itens.map((item, indice) => {
    const produto = produtos.get(item.idProduto);
    if (!produto) throw new Error(`produto ${item.idProduto} sem cadastro`);
    const fixo = precosFixos.find((p) => Number(p.id_produto) === item.idProduto);
    return montarItemDoSite({
      produto,
      quantidade: item.quantidade,
      opcoes: item.opcoes,
      tipos,
      variacoes,
      precoSite: Number(doSite.get(item.idProduto)?.preco_unitario) || 0,
      precoFixoDoCliente: fixo ? Number(fixo.preco_fixo) : null,
      indice
    });
  });

  // Um lote por cor na aba Pedido, como o vendedor registra (e a integração da
  // Lisiton): `pedidos_modelos` ligado ao item, com o nome da cor em `padrao`.
  // Gravado pelo próprio Salvar (C.2 de gravarLotesDoItem); arte e produção leem dali.
  const pedidosModelos: PedidoModeloState[] = itens.flatMap((item, posicao) =>
    lotesPorItem[posicao].map((lote, ordem) => ({
      isPersisted: false,
      tempId: `site_lote_${posicao + 1}_${ordem + 1}`,
      item_temp_id: item.id,
      nome_modelo: lote.modelo ?? item.nome,
      padrao: lote.nome,
      quantidade: lote.quantidade,
      tipo_numeracao: null,
      numeracao_inicio: null,
      numeracao_fim: null,
      verso_tipo: null,
      ordem: ordem + 1
    }))
  );

  // ── 7. A proposta, pelo Salvar do Vibe ────────────────────────────────────
  const empresaDoCliente = String(cadastro!.empresaPadrao ?? "").trim();
  const frete = freteDaProposta(cartao, pesoUsado);
  const formState: PropostaFormState = {
    id_int: "NOVO",
    status: "NOVO",
    empresa: empresaDoCliente && empresaDoCliente !== "Não informado" ? empresaDoCliente : EMPRESA_PADRAO,
    vendedor: vendedor.nome,
    clienteId: String(idCliente),
    contatoId: contatosParaEscolher(cadastro!.contatos ?? [])[0]?.id ?? "",
    enderecoId: enderecoId ?? "",
    compradorId: String(idCliente),
    itens,
    deletedProdutoPropostaIds: [],
    pedidosModelos,
    fretes: [frete],
    freteEscolhidoId: frete.id,
    modalidadeFrete: modalidade,
    transporteCategoria: null,
    idTransportadoraCliente: null,
    descontoGeralTipo: "PERCENTUAL",
    descontoGeralValor: "0",
    formaPagamento: "A definir",
    observacoes: "Orçamento criado pelo site.",
    obsTecnica: "",
    obsEntrega: "",
    obsNotaFiscal: "",
    isAvulso: false,
    clienteNaoCadastrado: false
  } as PropostaFormState;

  const salvo = await saveProposta(formState, service, vendedor.userId);
  if (!salvo.success || !salvo.id_int) {
    console.error("[site-orcamento] saveProposta recusou:", salvo.errorMessage);
    return recusa(422, "RECUSADO", salvo.errorMessage || "Não foi possível criar o orçamento.");
  }
  const numero = Number(salvo.id_int);

  // ── 8. Marca de origem "site" e ligação com a conta ───────────────────────
  const { error: erroMarca } = await service.from("site_cliente_propostas").insert({
    id_int: numero,
    id_conta: sessao.id_conta,
    id_cliente: idCliente,
    email_nao_confirmado: modo === "documento_existente",
    vendedor_do_rodizio: vendedorDoRodizioUsado,
    orientacoes_arte: entrada.orientacoes,
    entrega_informada: modo === "documento_existente" && entrada.entrega ? entrada.entrega : null
  });
  if (erroMarca) {
    // Sem a marca a conta não enxergaria o orçamento: desfaz como o próprio Salvar desfaz.
    console.error("[site-orcamento] marca de origem nao gravada:", erroMarca.message);
    await service.from("propostas").delete().eq("id_int", numero);
    throw new Error("marca de origem nao gravada");
  }

  // ── 9. Anexos: link de envio direto para o bucket privado ────────────────
  const anexos: AnexoParaEnviar[] = [];
  for (const a of entrada.anexos) {
    const caminho = `proposta/${numero}/${randomUUID()}.${a.extensao}`;
    const { data, error } = await service.storage.from(ANEXOS_BUCKET).createSignedUploadUrl(caminho);
    if (error || !data) throw new Error(`link de envio do anexo: ${error?.message ?? "sem retorno"}`);
    const { error: erroAnexo } = await service.from("site_cliente_anexos").insert({
      id_int: numero,
      caminho,
      nome_arquivo: a.nome,
      tipo: a.tipo,
      tamanho: a.tamanho
    });
    if (erroAnexo) throw new Error(`anexo nao registrado: ${erroAnexo.message}`);
    anexos.push({ nome: a.nome, caminho, content_type: a.tipo, token: data.token, url_envio: data.signedUrl });
  }

  const { data: gravada } = await service.from("propostas").select("valor_total, status_interno, is_avulso").eq("id_int", numero).single();
  const token = areaClienteFlagAtiva() && gravada?.is_avulso !== true ? derivarTokenAreaCliente(numero) : null;
  return {
    tipo: "ok",
    numero,
    total: Number(gravada?.valor_total ?? salvo.valor_total ?? 0),
    status: String(gravada?.status_interno ?? "NOVO"),
    link_pagamento: token ? `${URL_PAGAMENTO}/p/${token}` : null,
    anexos
  };
}
