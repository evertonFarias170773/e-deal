/**
 * Identificação no login do site (05/12/2026): e-mail, celular, ID do cliente ou
 * CPF/CNPJ. A identificação só ACHA o cliente e devolve por onde mandar o código,
 * mascarado; o acesso continua dependendo do código. Regras puras, sem banco.
 * Contrato em docs/api/site-conta.md.
 */
import { validateDocumentByTipo } from "@/features/cadastros/utils/documento";
import { normalizarEmail } from "@/features/site/lib/conta-site";

export type TipoIdentificador = "email" | "celular" | "id" | "documento";
export type Identificador = { tipo: TipoIdentificador; valor: string };

export const MENSAGEM_NAO_ENCONTRADO = "Não encontramos. Fale com o seu vendedor.";
export const MAX_OPCOES = 6;

type Resultado<T> = { ok: true; valor: T } | { ok: false; erro: string };

export function lerIdentificador(corpo: Record<string, unknown>): Resultado<Identificador> {
  const tipo = String(corpo.tipo ?? "").trim().toLowerCase();
  const bruto = typeof corpo.valor === "string" || typeof corpo.valor === "number" ? String(corpo.valor).trim() : "";
  if (!bruto || bruto.length > 254) return { ok: false, erro: "Informe como identificar." };
  if (tipo === "email") {
    const email = normalizarEmail(bruto);
    return email ? { ok: true, valor: { tipo, valor: email } } : { ok: false, erro: "Informe um e-mail válido." };
  }
  if (tipo === "celular") {
    const d = bruto.replace(/\D/g, "");
    return d.length >= 10 && d.length <= 13 ? { ok: true, valor: { tipo, valor: d } } : { ok: false, erro: "Informe o celular com DDD." };
  }
  if (tipo === "id") {
    return /^\d{1,9}$/.test(bruto) && Number(bruto) > 0 ? { ok: true, valor: { tipo, valor: String(Number(bruto)) } } : { ok: false, erro: "ID do cliente inválido." };
  }
  if (tipo === "documento") {
    const d = bruto.replace(/\D/g, "");
    const v = validateDocumentByTipo(d, d.length === 11 ? "CPF" : "CNPJ");
    return v.isValid ? { ok: true, valor: { tipo, valor: v.digits } } : { ok: false, erro: "CPF ou CNPJ inválido." };
  }
  return { ok: false, erro: "tipo deve ser email, celular, id ou documento." };
}

/** "everton.prd@gmail.com" -> "ev***@gmail.com". Nunca o endereço inteiro. */
export function mascararEmail(email: string): string {
  const [local, dominio] = email.split("@");
  const inicio = local.length > 2 ? local.slice(0, 2) : local.slice(0, 1);
  return `${inicio}***@${dominio}`;
}
