/**
 * Cadastro da conta do site logo depois do login, e o nome para a saudação (05/12/2026).
 * Contrato em docs/api/site-conta.md.
 *
 * "Completar cadastro" só vale para conta SEM cliente ligado e só uma vez:
 *   - documento novo: cria o cliente agora (mesma função do cadastro online), com o
 *     vendedor do rodízio e o e-mail da conta em clientes.email — daí a ligação passa
 *     a valer pela regra normal do login;
 *   - documento já cadastrado: não cria nem altera nada no cliente; o documento fica
 *     na conta e os pedidos dela vão para esse cliente com o aviso de e-mail não
 *     confirmado (regra de criar orçamento).
 * A resposta é a mesma nos dois casos, e quem chama segura o tempo num piso fixo:
 * nem o corpo nem a demora contam se o documento já era cliente.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { RECEITA_TIMEOUT_MS } from "@/features/cadastros/services/cadastro-online.server";
import { criarClienteDoCadastroOnline } from "@/features/cadastros/services/cadastro-online-cliente.server";
import { consultarReceitaCnpj } from "@/features/cadastros/services/receita-cnpj.server";
import type { ClienteNovoDaEntrada, EntregaDaEntrada } from "@/features/site/lib/orcamento-site";
import {
  clientesLigados,
  consumir,
  hmac,
  idsDosClientesDoEmail,
  type ClienteLigado,
  type SessaoSite
} from "@/features/site/services/conta-site.server";
import { vendedorDoRodizio } from "@/features/site/services/orcamento-site.server";

export const LIMITE_CADASTRO_CONTA = { maximo: 5, segundos: 3600 } as const;
export const LIMITE_CADASTRO_GLOBAL = { maximo: 100, segundos: 3600 } as const;
/** Piso da resposta do "completar cadastro": cobre Receita (4 s) + criação do cliente. */
export const PISO_CADASTRO_MS = 6500;

export type DadosDaConta = {
  documento: string | null;
  nome: string | null;
  telefone: string | null;
  entrega: EntregaDaEntrada | null;
  cadastro_completo_em: string | null;
};

export async function dadosDaConta(service: SupabaseClient, idConta: number): Promise<DadosDaConta> {
  const { data, error } = await service
    .from("site_cliente_contas")
    .select("documento, nome, telefone, entrega, cadastro_completo_em")
    .eq("id", idConta)
    .maybeSingle();
  if (error) throw new Error(`falha ao ler a conta: ${error.message}`);
  return {
    documento: data?.documento ?? null,
    nome: data?.nome ?? null,
    telefone: data?.telefone ?? null,
    entrega: (data?.entrega as EntregaDaEntrada | null) ?? null,
    cadastro_completo_em: data?.cadastro_completo_em ?? null
  };
}

/** O cliente que a conta informou no cadastro do site, no formato de criar orçamento. */
export function clienteGuardadoNaConta(conta: DadosDaConta): ClienteNovoDaEntrada | null {
  if (!conta.documento || !conta.nome || !conta.telefone) return null;
  return {
    tipoPessoa: conta.documento.length === 11 ? "FISICA" : "JURIDICA",
    documentoDigitos: conta.documento,
    nome: conta.nome,
    telefone: conta.telefone
  };
}

const normal = (v: unknown) => String(v ?? "").trim().toLowerCase();
const texto = (v: unknown) => String(v ?? "").trim();

/**
 * Nome para a saudação. No primeiro cliente ligado (menor código): se o e-mail está
 * no próprio cadastro do cliente, nome fantasia (senão razão social); se veio só de
 * um contato ativo, o nome do contato. Conta sem cliente ligado: o nome que a pessoa
 * digitou no cadastro do site; sem ele, null.
 */
async function nomeParaSaudacao(service: SupabaseClient, email: string, ids: number[], conta: DadosDaConta): Promise<string | null> {
  if (ids.length === 0) return conta.nome;
  const primeiro = Math.min(...ids);
  const [{ data: cliente }, { data: contatos }] = await Promise.all([
    service.from("clientes").select("nome, fantasia, email, email_contato, email_financeiro").eq("id_cliente", primeiro).maybeSingle(),
    service.from("contatos").select("nome_contato, e_mail, ativo").eq("id_cliente", primeiro)
  ]);
  if (!cliente) return conta.nome;
  const doCliente = [cliente.email, cliente.email_contato, cliente.email_financeiro].some((e) => normal(e) === email);
  if (!doCliente) {
    const contato = (contatos ?? []).find((c) => c.ativo !== false && normal(c.e_mail) === email && texto(c.nome_contato));
    if (contato) return texto(contato.nome_contato);
  }
  return texto(cliente.fantasia) || texto(cliente.nome) || conta.nome;
}

/**
 * Código do endereço para o site (06/12/2026): HMAC do id interno com a conta, nunca o
 * id cru. Só vale para a conta que o recebeu; criar orçamento acha o endereço refazendo
 * o código de cada endereço do cliente escolhido.
 */
export function idDoEnderecoParaConta(idConta: number, idEndereco: string): string {
  return hmac(`site-endereco:${idConta}:${idEndereco}`).slice(0, 32);
}

/** Endereço para "meus dados": só os campos de endereço, sem obs, recebedor nem documento do recebedor. */
export type EnderecoSite = {
  id: string | null;
  id_cliente: number | null;
  tipo: "principal" | "entrega";
  rua: string;
  numero: string;
  complemento: string | null;
  bairro: string;
  cidade: string;
  uf: string;
  cep: string;
};

const TETO_ENDERECOS_POR_CLIENTE = 50;
const nulo = (v: unknown) => texto(v) || null;
function cepFormatado(v: unknown): string {
  const d = String(v ?? "").replace(/\D/g, "");
  return d.length === 8 ? `${d.slice(0, 5)}-${d.slice(5)}` : texto(v);
}

/**
 * Endereços PRINCIPAL e ENTREGA dos clientes ligados (05/12/2026), só leitura. Tipo vazio ou
 * outro fica de fora. Ordem: por cliente, principal antes de entrega, mais antigo primeiro.
 */
async function enderecosDosClientes(service: SupabaseClient, ids: number[], idConta: number): Promise<EnderecoSite[]> {
  if (ids.length === 0) return [];
  const listas = await Promise.all(
    [...ids].sort((a, b) => a - b).map(async (idCliente) => {
      const { data, error } = await service
        .from("enderecos")
        .select("id, tipo_endereco, cep, endereco, numero, complemento, bairro, cidade, uf, data_criacao")
        .eq("id_cliente", idCliente)
        .order("data_criacao", { ascending: true })
        .limit(TETO_ENDERECOS_POR_CLIENTE * 2);
      if (error) throw new Error(`falha ao ler os enderecos: ${error.message}`);
      const linhas = (data ?? []).flatMap((e): EnderecoSite[] => {
        const tipo = normal(e.tipo_endereco);
        if (tipo !== "principal" && tipo !== "entrega") return [];
        return [{
          id: idDoEnderecoParaConta(idConta, String(e.id)),
          id_cliente: idCliente,
          tipo,
          rua: texto(e.endereco),
          numero: texto(e.numero),
          complemento: nulo(e.complemento),
          bairro: texto(e.bairro),
          cidade: texto(e.cidade),
          uf: texto(e.uf).toUpperCase(),
          cep: cepFormatado(e.cep)
        }];
      });
      return [...linhas.filter((e) => e.tipo === "principal"), ...linhas.filter((e) => e.tipo === "entrega")].slice(0, TETO_ENDERECOS_POR_CLIENTE);
    })
  );
  return listas.flat();
}

/** Conta sem cliente ligado: só o endereço que a própria pessoa digitou no cadastro do site. */
function enderecoDigitadoNaConta(conta: DadosDaConta): EnderecoSite[] {
  const e = conta.entrega;
  if (!e) return [];
  return [{
    id: null,
    id_cliente: null,
    tipo: "entrega",
    rua: texto(e.endereco),
    numero: texto(e.numero),
    complemento: nulo(e.complemento),
    bairro: texto(e.bairro),
    cidade: texto(e.cidade),
    uf: texto(e.uf).toUpperCase(),
    cep: cepFormatado(e.cep)
  }];
}

export type MeusDados = {
  email: string;
  nome: string | null;
  cadastro_completo: boolean;
  clientes: ClienteLigado[];
  enderecos: EnderecoSite[];
};

export async function meusDados(service: SupabaseClient, sessao: SessaoSite): Promise<MeusDados> {
  const [ids, conta] = await Promise.all([idsDosClientesDoEmail(service, sessao.email), dadosDaConta(service, sessao.id_conta)]);
  const [clientes, nome, doCadastro] = await Promise.all([
    clientesLigados(service, ids),
    nomeParaSaudacao(service, sessao.email, ids, conta),
    enderecosDosClientes(service, ids, sessao.id_conta)
  ]);
  // Documento já cadastrado guardado na conta NÃO liga: os endereços daquele cliente não saem.
  const enderecos = ids.length > 0 ? doCadastro : enderecoDigitadoNaConta(conta);
  return { email: sessao.email, nome, cadastro_completo: ids.length > 0 || Boolean(conta.cadastro_completo_em), clientes, enderecos };
}

export type ResultadoCadastro =
  | { tipo: "ok"; nome: string }
  | { tipo: "ja_completo" }
  | { tipo: "limite"; segundos: number };

export async function completarCadastro(
  service: SupabaseClient,
  sessao: SessaoSite,
  cliente: ClienteNovoDaEntrada,
  entrega: EntregaDaEntrada
): Promise<ResultadoCadastro> {
  if (!(await consumir(service, `login-cad:${sessao.id_conta}`, LIMITE_CADASTRO_CONTA))) {
    return { tipo: "limite", segundos: LIMITE_CADASTRO_CONTA.segundos };
  }
  if (!(await consumir(service, "login-cad-global", LIMITE_CADASTRO_GLOBAL))) {
    return { tipo: "limite", segundos: LIMITE_CADASTRO_GLOBAL.segundos };
  }

  // TRAVA: só conta sem cliente ligado, e uma vez.
  if ((await idsDosClientesDoEmail(service, sessao.email)).length > 0) return { tipo: "ja_completo" };

  const { data: existente, error: erroBusca } = await service
    .from("vw_cadastros_lista_completa")
    .select("id_cliente")
    .eq("documento_numeros", cliente.documentoDigitos)
    .limit(1)
    .maybeSingle();
  if (erroBusca) throw new Error(`busca do documento falhou: ${erroBusca.message}`);

  // Reserva a conta antes de criar qualquer coisa: duas chamadas ao mesmo tempo não criam dois clientes.
  const { data: reservada, error: erroReserva } = await service
    .from("site_cliente_contas")
    .update({
      documento: cliente.documentoDigitos,
      nome: cliente.nome,
      telefone: cliente.telefone,
      entrega,
      cadastro_completo_em: new Date().toISOString()
    })
    .eq("id", sessao.id_conta)
    .is("cadastro_completo_em", null)
    .select("id");
  if (erroReserva) throw new Error(`falha ao gravar o cadastro na conta: ${erroReserva.message}`);
  if (!reservada || reservada.length === 0) return { tipo: "ja_completo" };

  // Documento já cadastrado: nada a criar nem alterar no cliente existente.
  if (existente?.id_cliente) return { tipo: "ok", nome: cliente.nome };

  try {
    const vendedor = await vendedorDoRodizio(service);
    const consulta =
      cliente.tipoPessoa === "JURIDICA" ? await consultarReceitaCnpj(cliente.documentoDigitos, RECEITA_TIMEOUT_MS) : null;
    const criacao = await criarClienteDoCadastroOnline(service, {
      tipoPessoa: cliente.tipoPessoa,
      documentoDigitos: cliente.documentoDigitos,
      nome: cliente.nome,
      fantasia: null,
      email: sessao.email,
      whatsapp: cliente.telefone,
      telefoneFixo: null,
      cep: entrega.cep,
      endereco: entrega.endereco,
      numero: entrega.numero,
      complemento: entrega.complemento,
      bairro: entrega.bairro,
      cidade: entrega.cidade,
      uf: entrega.uf,
      idVendedor: vendedor.idVendedor,
      nomeVendedor: vendedor.nome,
      receita: consulta?.estado === "OK" ? consulta.dados : null
    });
    if (!criacao.ok) throw new Error(`cliente nao criado: ${criacao.erro}`);
    return { tipo: "ok", nome: cliente.nome };
  } catch (erro) {
    // Sem cliente criado, a conta volta a poder completar o cadastro.
    await service
      .from("site_cliente_contas")
      .update({ documento: null, nome: null, telefone: null, entrega: null, cadastro_completo_em: null })
      .eq("id", sessao.id_conta);
    throw erro;
  }
}
