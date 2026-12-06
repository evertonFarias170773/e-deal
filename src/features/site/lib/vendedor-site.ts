/**
 * Dono da proposta criada pelo site (06/12/2026, decisão do Everton).
 *
 * O cliente guarda um CÓDIGO de vendedor (`clientes.id_vendedor`) e o NOME
 * (`clientes.nome_vendedor`). Quando o código é de mais de um usuário (hoje:
 * Lisiane/Everton Farias/Everton Dev e Edina/Edison Jr), o dono da proposta é o
 * usuário cujo nome comercial bate com o nome do cadastro; se nenhum bater, o
 * dono do código (user_id = id_vendedor). Nunca a ordem alfabética.
 *
 * Código de um usuário só: segue a escolha de sempre (`escolherPessoaDoCodigo`),
 * nada muda. Só o orçamento do site usa esta regra; o cadastro online não.
 */
import type { UsuarioDoCodigo } from "@/features/cadastros/services/cadastro-online.server";

/** Nome comercial: `meu_vendedor`, senão `nome_usuario` (o texto que as propostas gravam). */
export function nomeComercial(u: Pick<UsuarioDoCodigo, "meu_vendedor" | "nome_usuario">): string {
  return String(u.meu_vendedor ?? "").trim() || String(u.nome_usuario ?? "").trim();
}

const comparavel = (v: unknown) =>
  String(v ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

/**
 * Para código DIVIDIDO (mais de um usuário). Quem está em "Acesso Pendente" não
 * entra na comparação de nome. Devolve null se o nome não bate e o código não tem
 * dono entre os usuários.
 */
export function donoDoCodigoDividido<T extends UsuarioDoCodigo>(
  doCodigo: readonly T[],
  idVendedor: string,
  nomeDoCadastro: string | null | undefined
): T | null {
  const alvo = comparavel(nomeDoCadastro);
  const dono = doCodigo.find((u) => String(u.user_id) === String(idVendedor)) ?? null;
  if (alvo) {
    const batem = doCodigo.filter((u) => u.perfil_pendente !== true && comparavel(nomeComercial(u)) === alvo);
    if (batem.length === 1) return batem[0];
    // Dois usuários com o mesmo nome no mesmo código: o dono do código, se for um deles.
    if (batem.length > 1) return batem.find((u) => u === dono) ?? batem[0];
  }
  return dono;
}
