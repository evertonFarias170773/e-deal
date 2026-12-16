/**
 * Senha provisória definida pelo Super Administrador (16/12/2026, caso expedicao3).
 *
 * Regra pura, sem rede nem banco: a tela e as rotas usam a mesma.
 *   - Tamanho: o mesmo da troca normal (/atualizar-senha), mínimo de 6. Máximo de
 *     72, o teto do bcrypt no Auth (acima disso o resto seria ignorado).
 *   - A marca de "provisória" fica em app_metadata.senha_provisoria, que só a
 *     service role altera; o usuário não consegue tirá-la pelo navegador.
 */

export const SENHA_MIN = 6;
export const SENHA_MAX = 72;

/** Chave em app_metadata. true = no próximo login o Vibe exige a troca. */
export const CHAVE_SENHA_PROVISORIA = "senha_provisoria";

export function validarSenha(senha: unknown): string | null {
  if (typeof senha !== "string" || senha.length === 0) return "Informe a senha.";
  if (senha.length < SENHA_MIN) return `A senha deve ter pelo menos ${SENHA_MIN} caracteres.`;
  if (senha.length > SENHA_MAX) return `A senha pode ter no máximo ${SENHA_MAX} caracteres.`;
  if (senha.trim() !== senha) return "A senha não pode começar nem terminar com espaço.";
  return null;
}

/** true quando o app_metadata da sessão marca a senha como provisória. */
export function temSenhaProvisoria(appMetadata: unknown): boolean {
  return (
    typeof appMetadata === "object" &&
    appMetadata !== null &&
    (appMetadata as Record<string, unknown>)[CHAVE_SENHA_PROVISORIA] === true
  );
}

// Sem letras e números que se confundem ao ditar ou copiar à mão (0/O, 1/l/I).
const MAIUSCULAS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const MINUSCULAS = "abcdefghijkmnpqrstuvwxyz";
const DIGITOS = "23456789";
const TODOS = MAIUSCULAS + MINUSCULAS + DIGITOS;
export const TAMANHO_GERADA = 10;

/**
 * Gera a senha com o sorteio recebido (no servidor, crypto.randomInt), com pelo
 * menos uma maiúscula, uma minúscula e um dígito, em posições sorteadas.
 */
export function gerarSenhaProvisoria(sortear: (max: number) => number): string {
  const escolher = (alfabeto: string) => alfabeto[sortear(alfabeto.length)];
  const letras = [escolher(MAIUSCULAS), escolher(MINUSCULAS), escolher(DIGITOS)];
  while (letras.length < TAMANHO_GERADA) letras.push(escolher(TODOS));
  for (let i = letras.length - 1; i > 0; i -= 1) {
    const j = sortear(i + 1);
    [letras[i], letras[j]] = [letras[j], letras[i]];
  }
  return letras.join("");
}
