/**
 * VARIAVEIS DO SITE QUE MUDAM O PRECO (01/12/2026). Regras puras, sem banco.
 *
 * So do site: nao tem relacao com as opcoes do produto (`variacoes`), que sao do
 * orcamento. No site cada variavel e escolha unica e obrigatoria:
 * preco = quantidade x (preco do site + acrescimos escolhidos) + valor fixo.
 */
import { parseDecimalInput } from "@/features/produtos/mappers";

export const NOME_MAXIMO = 60;

export type ValorDaVariavel = {
  id: string;
  nome: string;
  /** Como digitado. Vazio = 0. */
  acrescimo: string;
  /** Caminho gravado no bucket. */
  foto: string | null;
  /** Foto escolhida e ainda nao enviada. */
  arquivo: File | null;
};

export type VariavelDoSite = { id: string; nome: string; valores: ValorDaVariavel[] };

export type VariaveisDoSite = { tem: boolean; lista: VariavelDoSite[] };

export function novoValor(): ValorDaVariavel {
  return { id: crypto.randomUUID(), nome: "", acrescimo: "", foto: null, arquivo: null };
}

export function novaVariavel(): VariavelDoSite {
  return { id: crypto.randomUUID(), nome: "", valores: [novoValor(), novoValor()] };
}

/** R$ por unidade, ate 4 casas. `null` = texto invalido ou negativo. */
export function lerAcrescimo(texto: string): number | null {
  if (!texto.trim()) return 0;
  const valor = parseDecimalInput(texto);
  if (valor === null || !Number.isFinite(valor) || valor < 0) return null;
  return Math.round(valor * 10000) / 10000;
}

const chave = (texto: string) => texto.trim().toLowerCase();

function repetidos(nomes: string[]): boolean {
  const usados = nomes.map(chave).filter(Boolean);
  return new Set(usados).size !== usados.length;
}

/** O que impede de salvar. Com "Não", a lista nao e gravada nem conferida. */
export function errosDasVariaveis({ tem, lista }: VariaveisDoSite): string[] {
  if (!tem) return [];
  if (!lista.length) return ["Cadastre ao menos uma variável, ou marque Não."];
  const erros: string[] = [];
  if (lista.some((variavel) => !variavel.nome.trim())) erros.push("Toda variável precisa de nome.");
  if (repetidos(lista.map((variavel) => variavel.nome))) erros.push("Há duas variáveis com o mesmo nome.");
  for (const variavel of lista) {
    const nome = variavel.nome.trim() || "sem nome";
    if (!variavel.valores.length) erros.push(`Variável ${nome}: cadastre ao menos um valor.`);
    if (variavel.valores.some((valor) => !valor.nome.trim())) erros.push(`Variável ${nome}: todo valor precisa de nome.`);
    if (repetidos(variavel.valores.map((valor) => valor.nome))) erros.push(`Variável ${nome}: há dois valores com o mesmo nome.`);
    if (variavel.valores.some((valor) => lerAcrescimo(valor.acrescimo) === null)) {
      erros.push(`Variável ${nome}: o acréscimo precisa ser um número, zero ou maior.`);
    }
  }
  return erros;
}

export function fotosDasVariaveis(lista: readonly VariavelDoSite[]): string[] {
  return lista.flatMap((variavel) => variavel.valores.flatMap((valor) => (valor.foto ? [valor.foto] : [])));
}

const EXTENSOES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** `produtos/3011/site/variaveis/<id do valor>-<instante>.jpg` */
export function caminhoDaFotoDaVariavel(idProduto: number, idValor: string, tipo: string, instante: number): string {
  return `produtos/${idProduto}/site/variaveis/${idValor}-${instante}.${EXTENSOES[tipo] ?? "jpg"}`;
}
