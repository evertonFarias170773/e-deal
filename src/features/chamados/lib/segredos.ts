/**
 * Nada de senha, chave ou token no relato (regra do Everton, 22/12/2026). O prompt
 * já proíbe; aqui o servidor tira o que tem cara de segredo, inclusive do texto
 * original da pessoa. Chave de nota fiscal (só dígitos) não é segredo e fica.
 */
const TIRADO = "[removido: parece senha ou chave]";
const NOME = "(?:senha|password|passwd|token|secret|api[ _-]?key|chave (?:da|de) api|chave secreta)";

const PADROES: [RegExp, string][] = [
  [/\beyJ[\w-]{10,}\.[\w-]+(?:\.[\w-]+)?/g, TIRADO],
  [/\b(?:sk|sb|ghp|xox[a-z])[-_][\w-]{12,}/g, TIRADO],
  [/\bBearer\s+\S{8,}/gi, TIRADO],
  [new RegExp(`(\\b${NOME}\\b[^\\n:=]{0,20}[:=]\\s*)\\S{4,}`, "gi"), `$1${TIRADO}`],
  [new RegExp(`(\\b${NOME}\\s+(?:é|eh)\\s+)(?=\\S*\\d)\\S{4,}`, "gi"), `$1${TIRADO}`],
  [/(?<![\w-])(?=[\w-]*[A-Za-z])(?=[\w-]*\d)[\w-]{40,}(?![\w-])/g, TIRADO]
];

/** Limpa todo texto que houver no valor, em qualquer profundidade. */
export function semSegredo<T>(valor: T): T {
  if (typeof valor === "string") return PADROES.reduce((t, [padrao, troca]) => t.replace(padrao, troca), valor as string) as T;
  if (Array.isArray(valor)) return valor.map(semSegredo) as T;
  if (valor && typeof valor === "object") return Object.fromEntries(Object.entries(valor).map(([k, v]) => [k, semSegredo(v)])) as T;
  return valor;
}

const CONTATOS: [RegExp, string][] = [
  [/\bhttps?:\/\/\S+/gi, "[link retirado]"],
  [/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, "[e-mail retirado]"],
  [/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b|\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b/g, "[documento retirado]"],
  [/(?:\+?55\s?)?\(\d{2}\)\s?\d{4,5}[-\s]?\d{4}\b|\b\d{2}\s\d{4,5}-\d{4}\b/g, "[telefone retirado]"],
  [/\S{60,}/g, "[código retirado]"],
  [/(?<![\d.,])\d{10,}(?![\d.,]*\d)/g, "[número retirado]"]
];

/** Texto livre do Histórico antes de ir para a IA: sem segredo, contato, documento nem link. Valor, data e número de pedido ficam. */
export const semContato = (texto: unknown): string =>
  CONTATOS.reduce((t, [padrao, troca]) => t.replace(padrao, troca), semSegredo(String(texto ?? "")));
