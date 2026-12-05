/**
 * Identificação no login do site (05/12/2026). Contrato em docs/api/site-conta.md.
 *
 * O identificador (e-mail, celular, ID do cliente ou CPF/CNPJ) só acha o cliente.
 * O que sai para o site são as OPÇÕES de envio do código, mascaradas e com um id
 * opaco; o e-mail completo nunca sai do servidor. A pessoa escolhe uma opção, o
 * código vai só para ela, e o "confirmar" recebe uma referência cifrada no lugar
 * do e-mail. A conta continua sendo do e-mail de destino (regra de ligação de hoje).
 *
 * Canal: só e-mail. O WhatsApp pelo ChatGuru depende de um diálogo com modelo
 * aprovado (a conta é WABA) — ver o contrato.
 */
import crypto from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizarEmail } from "@/features/site/lib/conta-site";
import { redeDoIp } from "@/features/site/lib/frete-site";
import { MAX_OPCOES, mascararEmail, type Identificador } from "@/features/site/lib/identificar-site";
import { clientesLiberadosParaEquipe, consumir, emailEhDaEquipe, hmac, segredo } from "@/features/site/services/conta-site.server";

type Limite = { maximo: number; segundos: number };
/** Qualquer identificação, por IP. */
export const LIMITE_IDENT_IP: Limite = { maximo: 20, segundos: 600 };
/** Celular, ID e documento (mais apertado: são os que permitem varrer o cadastro). */
export const LIMITE_IDENT_FORTE_IP: Limite = { maximo: 10, segundos: 3600 };
export const LIMITE_IDENT_POR_VALOR: Limite = { maximo: 5, segundos: 3600 };
export const LIMITE_IDENT_GLOBAL: Limite = { maximo: 300, segundos: 3600 };

export type OpcaoDeEnvio = { id: string; canal: "email"; destino: string };

const balde = (prefixo: string, ip: string) => hmac(`${prefixo}:${redeDoIp(ip)}`).slice(0, 5);

/** Conta a identificação. Devolve os segundos da espera, ou null quando dentro do limite. */
export async function limiteDaIdentificacao(service: SupabaseClient, ident: Identificador, ip: string): Promise<number | null> {
  if (!(await consumir(service, `ident-ip:${balde("site-ident", ip)}`, LIMITE_IDENT_IP))) return LIMITE_IDENT_IP.segundos;
  if (ident.tipo === "email") return null;
  if (!(await consumir(service, `ident-ipf:${balde("site-ident-forte", ip)}`, LIMITE_IDENT_FORTE_IP))) return LIMITE_IDENT_FORTE_IP.segundos;
  if (!(await consumir(service, `ident-v:${hmac(`site-ident-valor:${ident.tipo}:${ident.valor}`).slice(0, 24)}`, LIMITE_IDENT_POR_VALOR))) {
    return LIMITE_IDENT_POR_VALOR.segundos;
  }
  if (!(await consumir(service, "ident-global", LIMITE_IDENT_GLOBAL))) return LIMITE_IDENT_GLOBAL.segundos;
  return null;
}

async function idsDoIdentificador(service: SupabaseClient, ident: Identificador): Promise<number[]> {
  if (ident.tipo === "id") {
    const { data, error } = await service.from("clientes").select("id_cliente").eq("id_cliente", Number(ident.valor)).eq("ativo", true).maybeSingle();
    if (error) throw new Error(`busca por ID falhou: ${error.message}`);
    return data ? [Number(data.id_cliente)] : [];
  }
  if (ident.tipo === "documento") {
    // Pela visão de expressão indexada, como o cadastro online; só cliente ativo.
    const { data, error } = await service
      .from("vw_cadastros_lista_completa")
      .select("id_cliente")
      .eq("documento_numeros", ident.valor)
      .eq("ativo", true)
      .limit(10);
    if (error) throw new Error(`busca por documento falhou: ${error.message}`);
    return (data ?? []).map((r) => Number(r.id_cliente));
  }
  if (ident.tipo === "celular") {
    const { data, error } = await service.rpc("site_cliente_ids_do_celular", { p_telefone: ident.valor });
    if (error) throw new Error(`busca por celular falhou: ${error.message}`);
    return Array.isArray(data) ? data.map(Number) : [];
  }
  return [];
}

/** E-mails de envio dos clientes achados: cadastro e contatos ativos; sem "null", inválidos e e-mails da equipe. */
async function emailsDosClientes(service: SupabaseClient, ids: number[]): Promise<string[]> {
  if (ids.length === 0) return [];
  const [{ data: clientes, error: e1 }, { data: contatos, error: e2 }] = await Promise.all([
    service.from("clientes").select("id_cliente, email, email_contato, email_financeiro").in("id_cliente", ids),
    service.from("contatos").select("id_cliente, e_mail, ativo").in("id_cliente", ids)
  ]);
  if (e1 || e2) throw new Error(`falha ao ler os e-mails do cadastro: ${(e1 ?? e2)?.message}`);
  // e-mail -> clientes (achados) em cujo cadastro ele está
  const candidatos = new Map<string, Set<number>>();
  const anotar = (email: unknown, idCliente: unknown) => {
    const n = normalizarEmail(email);
    if (!n) return;
    const de = candidatos.get(n) ?? new Set<number>();
    de.add(Number(idCliente));
    candidatos.set(n, de);
  };
  for (const c of clientes ?? []) for (const e of [c.email, c.email_contato, c.email_financeiro]) anotar(e, c.id_cliente);
  for (const c of contatos ?? []) if (c.ativo !== false) anotar(c.e_mail, c.id_cliente);

  const validos: string[] = [];
  for (const [e, de] of [...candidatos].sort(([a], [b]) => a.localeCompare(b))) {
    if (!(await emailEhDaEquipe(service, e))) {
      validos.push(e);
      continue;
    }
    // E-mail da equipe: só quando um cliente achado é par liberado para ele (site_cliente_excecoes_equipe).
    const liberados = await clientesLiberadosParaEquipe(service, e);
    if ([...de].some((id) => liberados.has(id))) validos.push(e);
  }
  return validos.slice(0, MAX_OPCOES);
}

const idDaOpcao = (email: string) => hmac(`site-opcao:${email}`).slice(0, 16);

/** Os e-mails (completos, só servidor) para os quais o código pode ir. */
async function destinosDoIdentificador(service: SupabaseClient, ident: Identificador): Promise<string[]> {
  // E-mail: como antes, o código vai para o próprio e-mail informado (com ou sem cliente).
  if (ident.tipo === "email") return [ident.valor];
  return emailsDosClientes(service, await idsDoIdentificador(service, ident));
}

export async function opcoesDeEnvio(service: SupabaseClient, ident: Identificador): Promise<OpcaoDeEnvio[]> {
  return (await destinosDoIdentificador(service, ident)).map((e) => ({ id: idDaOpcao(e), canal: "email", destino: mascararEmail(e) }));
}

/** O e-mail da opção escolhida, refazendo as opções no servidor; null se a opção não é deste identificador. */
export async function emailDaOpcao(service: SupabaseClient, ident: Identificador, opcao: string): Promise<string | null> {
  return (await destinosDoIdentificador(service, ident)).find((e) => idDaOpcao(e) === opcao) ?? null;
}

/**
 * Referência do código: o e-mail de destino cifrado (AES-256-GCM, chave derivada da
 * chave de serviço), válido por 15 minutos. O site manda de volta no "confirmar".
 */
function chaveRef(): Buffer {
  return crypto.createHash("sha256").update(`site-conta-ref:${segredo()}`).digest();
}

export function refDoEmail(email: string): string {
  const iv = crypto.randomBytes(12);
  const cifra = crypto.createCipheriv("aes-256-gcm", chaveRef(), iv);
  const corpo = Buffer.concat([cifra.update(JSON.stringify({ e: email, x: Date.now() + 15 * 60_000 }), "utf8"), cifra.final()]);
  return Buffer.concat([iv, cifra.getAuthTag(), corpo]).toString("base64url");
}

export function emailDaRef(ref: unknown): string | null {
  if (typeof ref !== "string" || ref.length < 40 || ref.length > 600) return null;
  try {
    const bruto = Buffer.from(ref, "base64url");
    const decifra = crypto.createDecipheriv("aes-256-gcm", chaveRef(), bruto.subarray(0, 12));
    decifra.setAuthTag(bruto.subarray(12, 28));
    const texto = Buffer.concat([decifra.update(bruto.subarray(28)), decifra.final()]).toString("utf8");
    const dados = JSON.parse(texto) as { e?: string; x?: number };
    if (typeof dados.x !== "number" || dados.x < Date.now()) return null;
    return normalizarEmail(dados.e);
  } catch {
    return null;
  }
}
