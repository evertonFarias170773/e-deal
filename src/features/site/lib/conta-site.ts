/**
 * Conta do cliente do site (etapa 1 de 3, 02/12/2026): regras puras, sem banco.
 * Contrato em docs/api/site-conta.md.
 */

/** Mesmo formato que o banco aceita (CHECK das tabelas site_cliente_*). */
const FORMATO_EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/**
 * E-mail normalizado (minúsculo, sem espaços nas pontas) ou null quando não
 * serve para login: vazio, o texto "null" (48 mil clientes têm isso gravado),
 * sem "@", sem domínio com ponto, ou acima de 254 caracteres.
 */
export function normalizarEmail(valor: unknown): string | null {
  if (typeof valor !== "string") return null;
  const email = valor.trim().toLowerCase();
  if (!email || email === "null" || email.length > 254) return null;
  if (!FORMATO_EMAIL.test(email)) return null;
  return email;
}

/** Código de 6 dígitos, aceitando espaços que o cliente cole junto. */
export function normalizarCodigo(valor: unknown): string | null {
  if (typeof valor !== "string" && typeof valor !== "number") return null;
  const codigo = String(valor).replace(/\s+/g, "");
  return /^\d{6}$/.test(codigo) ? codigo : null;
}

/** Token de sessão: 43 caracteres base64url (32 bytes). */
export function tokenDoCabecalho(cabecalho: string | null): string | null {
  const m = /^Bearer\s+([A-Za-z0-9_-]{43})$/.exec((cabecalho ?? "").trim());
  return m ? m[1] : null;
}

export const CODIGO_VALIDADE_SEGUNDOS = 10 * 60;
export const CODIGO_TENTATIVAS = 5;
export const SESSAO_VALIDADE_DIAS = 30;
export const ORCAMENTOS_POR_PAGINA = 50;
