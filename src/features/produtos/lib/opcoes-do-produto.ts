/**
 * Opcoes do grupo neste produto (02/12 e 04/12/2026), regras puras sobre o vinculo
 * produto x grupo (`produto_variacoes`):
 *   - "Ativa neste produto" -> `opcoesDesligadas` (desmarcada = desligada);
 *   - "Trazer selecionado"  -> `opcoesPadrao` (ja vem escolhida no site e ao adicionar
 *     o produto no orcamento). So opcao ativa; sem Multipla escolha, no maximo uma.
 * O banco confere as mesmas regras no gatilho `produto_variacoes_opcoes`.
 */
import type { ProdutoVariacaoDetalhada } from "@/features/produtos/types";

type Vinculo = Pick<ProdutoVariacaoDetalhada, "tipos" | "is_multiplo" | "opcoesDesligadas" | "opcoesPadrao">;

/** Desligar a opcao tira tambem a marca de "Trazer selecionado". */
export function alternarAtivaNoProduto<T extends Vinculo>(vinculo: T, idOpcao: string, ativa: boolean): T {
  const desligadas = new Set(vinculo.opcoesDesligadas ?? []);
  if (ativa) desligadas.delete(idOpcao);
  else desligadas.add(idOpcao);
  return {
    ...vinculo,
    opcoesDesligadas: [...desligadas],
    opcoesPadrao: ativa ? vinculo.opcoesPadrao ?? [] : (vinculo.opcoesPadrao ?? []).filter((id) => id !== idOpcao)
  };
}

/** Sem Multipla escolha, marcar outra troca a marcada. Opcao desligada nao pode ser marcada. */
export function alternarTrazerSelecionado<T extends Vinculo>(vinculo: T, idOpcao: string, marcar: boolean): T {
  const atuais = vinculo.opcoesPadrao ?? [];
  if (!marcar) return { ...vinculo, opcoesPadrao: atuais.filter((id) => id !== idOpcao) };
  if ((vinculo.opcoesDesligadas ?? []).includes(idOpcao)) return vinculo;
  return { ...vinculo, opcoesPadrao: vinculo.is_multiplo ? [...new Set([...atuais, idOpcao])] : [idOpcao] };
}

/** Desligar Multipla escolha deixa so a primeira marcada, na ordem das opcoes. */
export function ajustarAoMultiplo<T extends Vinculo>(vinculo: T): T {
  const atuais = vinculo.opcoesPadrao ?? [];
  if (vinculo.is_multiplo || atuais.length <= 1) return vinculo;
  const primeira = vinculo.tipos.find((tipo) => atuais.includes(tipo.id))?.id ?? atuais[0];
  return { ...vinculo, opcoesPadrao: [primeira] };
}
