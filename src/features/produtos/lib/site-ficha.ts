/**
 * FICHA TECNICA DO SITE (01/12/2026). Regras puras, sem banco.
 *
 * `site_produtos` guarda so o que foi editado na aba Site; vazio e o valor do
 * cadastro. Quem monta a ficha que o site mostra e `site_produto`, no banco.
 */

export type LinhaDaFicha = { nome: string; valor: string };

/** Textos da tela. */
export type FichaDoSite = {
  medida: string;
  material: string;
  producao: string;
  unidadeVenda: string;
  quantidadeMinima: string;
  linhas: LinhaDaFicha[];
};

/** O que vale com o campo vazio. Material nao existe no cadastro: vazio, a linha some. */
export type FichaPadrao = Omit<FichaDoSite, "linhas">;

export const LINHAS_MAXIMAS = 30;
const NOMES_FIXOS = ["Medida", "Material", "Produção", "Venda por", "Quantidade mínima"];

export const fichaVazia = (): FichaDoSite => ({ medida: "", material: "", producao: "", unidadeVenda: "", quantidadeMinima: "", linhas: [] });

/** Os mesmos padroes de `site_produto`. A medida ja vem formatada pelo banco. */
export function padraoDaFicha(cadastro: { medida: string | null; prazo: string | null; quantidadeMinima: number | null }): FichaPadrao {
  return {
    medida: cadastro.medida?.trim() ?? "",
    material: "",
    producao: cadastro.prazo?.trim() || "Confirmada no fechamento do pedido",
    unidadeVenda: "unidade",
    quantidadeMinima: String(Math.max(1, cadastro.quantidadeMinima ?? 1))
  };
}

/** O que a tela mostra: o valor do site, senao o do cadastro. */
export function fichaPreenchida(gravada: FichaDoSite, padrao: FichaPadrao): FichaDoSite {
  return {
    medida: gravada.medida.trim() || padrao.medida,
    material: gravada.material.trim() || padrao.material,
    producao: gravada.producao.trim() || padrao.producao,
    unidadeVenda: gravada.unidadeVenda.trim() || padrao.unidadeVenda,
    // Se o cadastro subiu depois, vale a maior, como no banco.
    quantidadeMinima: String(Math.max(Number(gravada.quantidadeMinima) || 0, Number(padrao.quantidadeMinima))),
    linhas: gravada.linhas
  };
}

/** O que se grava: campo vazio ou igual ao do cadastro fica vazio. */
export function fichaEditada(tela: FichaDoSite, padrao: FichaPadrao): FichaDoSite {
  const editado = (valor: string, doCadastro: string) => (valor.trim() === doCadastro ? "" : valor.trim());
  return {
    medida: editado(tela.medida, padrao.medida),
    material: editado(tela.material, padrao.material),
    producao: editado(tela.producao, padrao.producao),
    unidadeVenda: editado(tela.unidadeVenda, padrao.unidadeVenda),
    quantidadeMinima: editado(tela.quantidadeMinima, padrao.quantidadeMinima),
    linhas: tela.linhas.map((linha) => ({ nome: linha.nome.trim(), valor: linha.valor.trim() }))
  };
}

const chave = (texto: string) => texto.trim().normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function errosDaFicha(tela: FichaDoSite, padrao: FichaPadrao): string[] {
  const erros: string[] = [];
  const minima = tela.quantidadeMinima.trim();
  if (minima && !(/^\d{1,9}$/.test(minima) && Number(minima) >= 1)) {
    erros.push("Quantidade mínima: use um número inteiro a partir de 1.");
  } else if (minima && Number(minima) < Number(padrao.quantidadeMinima)) {
    erros.push(`A quantidade mínima do site não pode ser menor que a do cadastro (${padrao.quantidadeMinima}).`);
  }
  if (tela.linhas.some((linha) => !linha.nome.trim() || !linha.valor.trim())) {
    erros.push("Ficha técnica: preencha nome e valor de cada linha, ou remova a linha.");
  }
  const nomes = [...NOMES_FIXOS, ...tela.linhas.map((linha) => linha.nome)].map(chave).filter(Boolean);
  const repetido = tela.linhas.find((linha) => linha.nome.trim() && nomes.filter((nome) => nome === chave(linha.nome)).length > 1);
  if (repetido) erros.push(`Ficha técnica: a linha "${repetido.nome.trim()}" está repetida.`);
  if (tela.linhas.length > LINHAS_MAXIMAS) erros.push(`Ficha técnica: até ${LINHAS_MAXIMAS} linhas acrescentadas.`);
  return erros;
}

/** Le `ficha_linhas`; o que nao for nome e valor em texto fica fora. */
export function linhasDoBanco(valor: unknown): LinhaDaFicha[] {
  if (!Array.isArray(valor)) return [];
  return valor.flatMap((linha) => {
    const { nome, valor: texto } = (linha ?? {}) as { nome?: unknown; valor?: unknown };
    return typeof nome === "string" && typeof texto === "string" ? [{ nome, valor: texto }] : [];
  });
}
