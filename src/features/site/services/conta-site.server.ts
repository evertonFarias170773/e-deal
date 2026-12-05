/**
 * Conta do cliente do site (etapa 1 de 3, 02/12/2026): login por e-mail + código.
 *
 * O cliente NÃO usa Supabase Auth. Tudo roda aqui, com a chave de serviço, sobre
 * as tabelas site_cliente_* (RLS ligada, sem acesso para anon/authenticated).
 * Código e sessão ficam só como HMAC. A ligação e-mail → clientes é calculada a
 * cada chamada por `site_cliente_ids_do_email`, nunca gravada.
 *
 * Contrato em docs/api/site-conta.md.
 */
import crypto from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { areaClienteFlagAtiva, derivarTokenAreaCliente } from "@/features/area-cliente/services/area-cliente.server";
import { redeDoIp } from "@/features/site/lib/frete-site";
import {
  CODIGO_VALIDADE_SEGUNDOS,
  ORCAMENTOS_POR_PAGINA,
  SESSAO_VALIDADE_DIAS
} from "@/features/site/lib/conta-site";
import { enviarEmail } from "@/features/site/services/email-envio.server";
import { etapaDoStatus, STATUS_DO_GRUPO, type Etapa, type GrupoLista } from "@/features/site/lib/painel-site";

type Limite = { maximo: number; segundos: number };
/** Pedir código: por IP, por e-mail e no total (o total protege a cota do serviço de e-mail). */
export const LIMITE_CODIGO_IP: Limite = { maximo: 10, segundos: 600 };
export const LIMITE_CODIGO_EMAIL: Limite = { maximo: 5, segundos: 3600 };
export const LIMITE_CODIGO_GLOBAL: Limite = { maximo: 300, segundos: 3600 };
/** Confirmar código: por IP (cada código já aceita só 5 erros). */
export const LIMITE_CONFIRMAR_IP: Limite = { maximo: 30, segundos: 600 };

const URL_PAGAMENTO = (process.env.AREA_CLIENTE_URL_BASE || "https://vibe.ai-ideal.com.br").replace(/\/+$/, "");

export function segredo(): string {
  const valor = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  if (!valor) throw new Error("segredo do servidor ausente");
  return valor;
}

export function hmac(texto: string): string {
  return crypto.createHmac("sha256", segredo()).update(texto).digest("hex");
}

export function hashDoCodigo(email: string, codigo: string): string {
  return hmac(`site-conta:codigo:${email}:${codigo}`);
}

export function hashDaSessao(token: string): string {
  return hmac(`site-conta:sessao:${token}`);
}

/**
 * Reaproveita o contador do limite do frete (site_frete_consumir), com chaves
 * próprias "login-*". Sem contador não há limite: recusa em vez de abrir a porta.
 */
export async function consumir(service: SupabaseClient, chave: string, limite: Limite): Promise<boolean> {
  const { data, error } = await service.rpc("site_frete_consumir", {
    p_chave: chave,
    p_limite: limite.maximo,
    p_janela_segundos: limite.segundos
  });
  if (error) throw new Error(`contador do limite indisponivel: ${error.message}`);
  return data === true;
}

/** O IP não é gravado: só um balde de 20 bits do HMAC da rede, como no frete. */
function baldeDoIp(prefixo: string, ip: string): string {
  return hmac(`${prefixo}:${redeDoIp(ip)}`).slice(0, 5);
}

export function ipDentroDoLimiteDoCodigo(service: SupabaseClient, ip: string) {
  return consumir(service, `login-ip:${baldeDoIp("site-conta-codigo", ip)}`, LIMITE_CODIGO_IP);
}

export function ipDentroDoLimiteDoConfirmar(service: SupabaseClient, ip: string) {
  return consumir(service, `login-cf:${baldeDoIp("site-conta-confirmar", ip)}`, LIMITE_CONFIRMAR_IP);
}

function emailDoCodigo(codigo: string) {
  const minutos = CODIGO_VALIDADE_SEGUNDOS / 60;
  return {
    assunto: `Seu código de acesso: ${codigo}`,
    texto:
      `Seu código de acesso é ${codigo}.\n\n` +
      `Ele vale ${minutos} minutos. Se você não pediu este código, ignore este e-mail.`,
    html:
      `<p>Seu código de acesso é:</p>` +
      `<p style="font-size:28px;font-weight:bold;letter-spacing:6px">${codigo}</p>` +
      `<p>Ele vale ${minutos} minutos. Se você não pediu este código, ignore este e-mail.</p>`
  };
}

export type ResultadoPedirCodigo = { tipo: "ok" } | { tipo: "limite"; segundos: number } | { tipo: "falha_envio" };

/**
 * Gera o código, grava só o hash (substituindo o anterior do e-mail) e envia.
 * A resposta é a mesma para e-mail ligado ou não a cliente.
 */
export async function pedirCodigo(service: SupabaseClient, email: string): Promise<ResultadoPedirCodigo> {
  if (!(await consumir(service, `login-em:${hmac(`site-conta-email:${email}`).slice(0, 24)}`, LIMITE_CODIGO_EMAIL))) {
    return { tipo: "limite", segundos: LIMITE_CODIGO_EMAIL.segundos };
  }
  if (!(await consumir(service, "login-global", LIMITE_CODIGO_GLOBAL))) {
    return { tipo: "limite", segundos: LIMITE_CODIGO_GLOBAL.segundos };
  }

  const codigo = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
  const agora = Date.now();
  const { error } = await service.from("site_cliente_codigos").upsert(
    {
      email,
      codigo_hash: hashDoCodigo(email, codigo),
      criado_em: new Date(agora).toISOString(),
      expira_em: new Date(agora + CODIGO_VALIDADE_SEGUNDOS * 1000).toISOString(),
      tentativas: 0
    },
    { onConflict: "email" }
  );
  if (error) throw new Error(`falha ao gravar o codigo: ${error.message}`);

  const enviado = await enviarEmail({ para: email, ...emailDoCodigo(codigo) });
  if (!enviado) {
    // Código que não chegou não fica valendo.
    await service.from("site_cliente_codigos").delete().eq("email", email);
    return { tipo: "falha_envio" };
  }
  return { tipo: "ok" };
}

export type ClienteLigado = { id_cliente: number; nome: string; cnpj: string | null };

/**
 * E-mails das contas da EQUIPE (03/12/2026): Supabase Auth + `usuarios`. Um
 * desses e-mails nunca liga a cliente no login do site — a conta fica sem
 * cliente. Sem isso, quem trabalha no Vibe e tem o próprio e-mail num cadastro
 * (ex.: o 8469) entraria no site vendo e comprando em nome daquele cliente.
 * Lista guardada por 1 minuto; falha na leitura recusa (não liga a ninguém às cegas).
 */
let cacheEquipe: { ate: number; emails: Set<string> } | null = null;
const EQUIPE_CACHE_MS = 60_000;

async function emailsDaEquipe(service: SupabaseClient): Promise<Set<string>> {
  if (cacheEquipe && cacheEquipe.ate > Date.now()) return cacheEquipe.emails;
  const emails = new Set<string>();
  const normal = (v: unknown) => String(v ?? "").trim().toLowerCase();

  const { data: usuarios, error } = await service.from("usuarios").select("email").not("email", "is", null);
  if (error) throw new Error(`falha ao ler os usuarios da equipe: ${error.message}`);
  for (const u of usuarios ?? []) if (normal(u.email)) emails.add(normal(u.email));

  for (let pagina = 1; ; pagina++) {
    const { data, error: erroAuth } = await service.auth.admin.listUsers({ page: pagina, perPage: 1000 });
    if (erroAuth) throw new Error(`falha ao ler as contas da equipe: ${erroAuth.message}`);
    for (const u of data.users) if (normal(u.email)) emails.add(normal(u.email));
    if (data.users.length < 1000) break;
  }

  cacheEquipe = { ate: Date.now() + EQUIPE_CACHE_MS, emails };
  return emails;
}

export async function emailEhDaEquipe(service: SupabaseClient, email: string): Promise<boolean> {
  return (await emailsDaEquipe(service)).has(email.trim().toLowerCase());
}

/**
 * Clientes em que um e-mail da EQUIPE pode ligar mesmo assim (05/12/2026):
 * `site_cliente_excecoes_equipe`, par e-mail × cliente, só service_role. A exceção
 * não cria ligação: só deixa valer a ligação normal para aquele cliente.
 */
export async function clientesLiberadosParaEquipe(service: SupabaseClient, email: string): Promise<Set<number>> {
  const { data, error } = await service
    .from("site_cliente_excecoes_equipe")
    .select("id_cliente")
    .eq("email", email.trim().toLowerCase());
  if (error) throw new Error(`falha ao ler as excecoes da equipe: ${error.message}`);
  return new Set((data ?? []).map((r) => Number(r.id_cliente)));
}

export async function idsDosClientesDoEmail(service: SupabaseClient, email: string): Promise<number[]> {
  const { data, error } = await service.rpc("site_cliente_ids_do_email", { p_email: email });
  if (error) throw new Error(`falha ao ligar o e-mail aos clientes: ${error.message}`);
  const ids = Array.isArray(data) ? data.map(Number).filter((n) => Number.isInteger(n) && n > 0) : [];
  // E-mail de conta da equipe não liga a cliente (conta sem cliente), exceto nos pares liberados.
  if (await emailEhDaEquipe(service, email)) {
    const liberados = await clientesLiberadosParaEquipe(service, email);
    return ids.filter((id) => liberados.has(id));
  }
  return ids;
}

export async function clientesLigados(service: SupabaseClient, ids: number[]): Promise<ClienteLigado[]> {
  if (ids.length === 0) return [];
  const { data, error } = await service
    .from("clientes")
    .select("id_cliente, nome, fantasia, documento")
    .in("id_cliente", ids)
    .order("id_cliente");
  if (error) throw new Error(`falha ao ler os clientes: ${error.message}`);
  return (data ?? []).map((c) => ({
    id_cliente: Number(c.id_cliente),
    nome: String(c.nome || c.fantasia || "").trim(),
    cnpj: c.documento ? String(c.documento) : null
  }));
}

export type ResultadoConfirmar =
  | { tipo: "ok"; token: string; expira_em: string; clientes: ClienteLigado[] }
  | { tipo: "invalido"; restantes: number }
  | { tipo: "bloqueado" }
  | { tipo: "expirado" };

export async function confirmarCodigo(service: SupabaseClient, email: string, codigo: string): Promise<ResultadoConfirmar> {
  const { data, error } = await service.rpc("site_cliente_conferir_codigo", {
    p_email: email,
    p_codigo_hash: hashDoCodigo(email, codigo)
  });
  if (error) throw new Error(`falha ao conferir o codigo: ${error.message}`);
  const linha = (Array.isArray(data) ? data[0] : data) as { resultado?: string; restantes?: number } | null;
  const resultado = linha?.resultado;
  if (resultado === "invalido") return { tipo: "invalido", restantes: Math.max(0, Number(linha?.restantes ?? 0)) };
  if (resultado === "bloqueado") return { tipo: "bloqueado" };
  if (resultado !== "ok") return { tipo: "expirado" };

  // Conta nasce no primeiro login confirmado (com ou sem cliente ligado).
  const agora = new Date();
  const { data: conta, error: erroConta } = await service
    .from("site_cliente_contas")
    .upsert({ email, ultimo_acesso_em: agora.toISOString() }, { onConflict: "email" })
    .select("id")
    .single();
  if (erroConta || !conta) throw new Error(`falha ao gravar a conta: ${erroConta?.message ?? "sem retorno"}`);

  const token = crypto.randomBytes(32).toString("base64url");
  const expira = new Date(agora.getTime() + SESSAO_VALIDADE_DIAS * 86_400_000);
  const { error: erroSessao } = await service.from("site_cliente_sessoes").insert({
    id_conta: conta.id,
    token_hash: hashDaSessao(token),
    expira_em: expira.toISOString()
  });
  if (erroSessao) throw new Error(`falha ao gravar a sessao: ${erroSessao.message}`);

  const clientes = await clientesLigados(service, await idsDosClientesDoEmail(service, email));
  return { tipo: "ok", token, expira_em: expira.toISOString(), clientes };
}

export type SessaoSite = { id_sessao: number; id_conta: number; email: string };

/** Sessão válida (não revogada, não expirada) ou null. */
export async function sessaoDoToken(service: SupabaseClient, token: string): Promise<SessaoSite | null> {
  const { data, error } = await service
    .from("site_cliente_sessoes")
    .select("id, id_conta, expira_em, revogada_em, site_cliente_contas(email)")
    .eq("token_hash", hashDaSessao(token))
    .maybeSingle();
  if (error) throw new Error(`falha ao ler a sessao: ${error.message}`);
  if (!data || data.revogada_em || new Date(data.expira_em).getTime() <= Date.now()) return null;
  const conta = data.site_cliente_contas as unknown as { email?: string } | null;
  if (!conta?.email) return null;
  await service.from("site_cliente_sessoes").update({ ultimo_uso_em: new Date().toISOString() }).eq("id", data.id);
  return { id_sessao: Number(data.id), id_conta: Number(data.id_conta), email: conta.email };
}

/** Revoga a sessão do token. Idempotente. */
export async function revogarSessao(service: SupabaseClient, token: string): Promise<void> {
  const { error } = await service
    .from("site_cliente_sessoes")
    .update({ revogada_em: new Date().toISOString() })
    .eq("token_hash", hashDaSessao(token))
    .is("revogada_em", null);
  if (error) throw new Error(`falha ao revogar a sessao: ${error.message}`);
}

export type ItemResumo = { produto: string; quantidade: number; subtotal: number };
export type OrcamentoSite = {
  numero: number;
  data: string;
  status: string | null;
  id_cliente: number;
  itens: ItemResumo[];
  total: number;
  link_pagamento: string | null;
  /** Criado por esta conta pela rota de criar orçamento do site. */
  criado_no_site: boolean;
  /** Etapa em linguagem de cliente (05/12/2026; ver lib/painel-site). */
  etapa: Etapa;
};
export type ResultadoOrcamentos =
  | { tipo: "ok"; clientes: ClienteLigado[]; orcamentos: OrcamentoSite[]; pagina: number; tem_mais: boolean }
  | { tipo: "cliente_nao_ligado" };

/** Lê todas as linhas, de 1.000 em 1.000 (teto do PostgREST). */
async function itensDasPropostas(service: SupabaseClient, numeros: number[]) {
  const linhas: Array<{ id_int: number; nome_produto: string | null; qtd: number | null; valor_sub_total: number | null }> = [];
  if (numeros.length === 0) return linhas;
  for (let inicio = 0; ; inicio += 1000) {
    const { data, error } = await service
      .from("produtos_proposta")
      .select("id_int, nome_produto, qtd, valor_sub_total")
      .in("id_int", numeros)
      .order("id")
      .range(inicio, inicio + 999);
    if (error) throw new Error(`falha ao ler os itens: ${error.message}`);
    linhas.push(...(data ?? []));
    if (!data || data.length < 1000) return linhas;
  }
}

/**
 * Orçamentos dos clientes ligados ao e-mail da sessão. Com `idCliente`, só os
 * daquele cliente, e só se ele for ligado. TRAVA: toda linha cujo id_cliente
 * esteja fora dos ligados é descartada aqui, mesmo que a consulta a devolva.
 */
export async function orcamentosDaConta(
  service: SupabaseClient,
  sessao: { email: string; id_conta: number },
  opcoes: { idCliente: number | null; pagina: number; grupo?: GrupoLista | null }
): Promise<ResultadoOrcamentos> {
  const ids = await idsDosClientesDoEmail(service, sessao.email);
  const ligados = new Set(ids);

  // Orçamentos que a conta criou pelo site (etapa 2): entram mesmo em cliente não
  // ligado (documento já cadastrado), e nesse cliente só eles.
  const { data: criadasLinhas, error: erroCriadas } = await service
    .from("site_cliente_propostas")
    .select("id_int, id_cliente")
    .eq("id_conta", sessao.id_conta);
  if (erroCriadas) throw new Error(`falha ao ler os orcamentos do site: ${erroCriadas.message}`);
  const criadas = (criadasLinhas ?? [])
    .filter((c) => opcoes.idCliente === null || Number(c.id_cliente) === opcoes.idCliente)
    .map((c) => Number(c.id_int));
  const criadasSet = new Set(criadas);
  const clienteComCriadas = opcoes.idCliente !== null && criadas.length > 0;

  if (opcoes.idCliente !== null && !ligados.has(opcoes.idCliente) && !clienteComCriadas) return { tipo: "cliente_nao_ligado" };
  const clientes = await clientesLigados(service, ids);

  const filtroClientes = opcoes.idCliente !== null ? (ligados.has(opcoes.idCliente) ? [opcoes.idCliente] : []) : ids;
  if (filtroClientes.length === 0 && criadas.length === 0) {
    return { tipo: "ok", clientes, orcamentos: [], pagina: opcoes.pagina, tem_mais: false };
  }

  const condicoes = [
    ...(filtroClientes.length ? [`id_cliente.in.(${filtroClientes.join(",")})`] : []),
    ...(criadas.length ? [`id_int.in.(${criadas.join(",")})`] : [])
  ];
  const inicio = (opcoes.pagina - 1) * ORCAMENTOS_POR_PAGINA;
  let consulta = service
    .from("propostas")
    .select("id_int, created_at, status_interno, valor_total, id_cliente, is_avulso")
    .or(condicoes.join(","));
  if (opcoes.grupo) consulta = consulta.in("status_interno", [...STATUS_DO_GRUPO[opcoes.grupo]]);
  const { data, error } = await consulta
    .order("created_at", { ascending: false })
    .order("id_int", { ascending: false })
    .range(inicio, inicio + ORCAMENTOS_POR_PAGINA); // uma a mais para saber se há próxima página
  if (error) throw new Error(`falha ao ler as propostas: ${error.message}`);

  // TRAVA: só cliente ligado ao e-mail, ou orçamento criado por esta conta.
  const propostas = (data ?? []).filter(
    (p) =>
      (ligados.has(Number(p.id_cliente)) && (opcoes.idCliente === null || Number(p.id_cliente) === opcoes.idCliente)) ||
      criadasSet.has(Number(p.id_int))
  );
  const tem_mais = propostas.length > ORCAMENTOS_POR_PAGINA;
  const pagina = propostas.slice(0, ORCAMENTOS_POR_PAGINA);

  const itensPorProposta = new Map<number, ItemResumo[]>();
  for (const item of await itensDasPropostas(service, pagina.map((p) => Number(p.id_int)))) {
    const lista = itensPorProposta.get(Number(item.id_int)) ?? [];
    lista.push({
      produto: String(item.nome_produto ?? "").trim(),
      quantidade: Number(item.qtd ?? 0),
      subtotal: Number(item.valor_sub_total ?? 0)
    });
    itensPorProposta.set(Number(item.id_int), lista);
  }

  const linkLigado = areaClienteFlagAtiva();
  const orcamentos = pagina.map((p): OrcamentoSite => {
    const numero = Number(p.id_int);
    // O mesmo link do botão "Copiar link da área do cliente"; avulso é tratado com o atendente.
    const token = linkLigado && p.is_avulso !== true ? derivarTokenAreaCliente(numero) : null;
    return {
      numero,
      data: String(p.created_at),
      status: p.status_interno ?? null,
      id_cliente: Number(p.id_cliente),
      itens: itensPorProposta.get(numero) ?? [],
      total: Number(p.valor_total ?? 0),
      link_pagamento: token ? `${URL_PAGAMENTO}/p/${token}` : null,
      criado_no_site: criadasSet.has(numero),
      etapa: etapaDoStatus(p.status_interno)
    };
  });
  return { tipo: "ok", clientes, orcamentos, pagina: opcoes.pagina, tem_mais };
}
