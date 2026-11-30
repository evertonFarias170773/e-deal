/**
 * REGRAS DA ABA "SITE" DO PRODUTO (30/11/2026). Puras, sem banco.
 *
 * Os dados do site de vendas vivem em `site_produtos`, `site_produtos_fotos` e
 * `site_produtos_relacionados`; `produtos` nao muda. O site le como anon por
 * `site_catalogo()` e `site_produto(slug)`.
 *
 * ENQUADRAMENTO: a foto aparece num quadrado com `object-fit: cover`.
 * `focoX`/`focoY` sao o `object-position` em %, e o zoom e um `scale` com
 * `transform-origin` no mesmo ponto. O site usa os mesmos numeros, do mesmo
 * jeito (`estiloDoEnquadramento`).
 */

export const CATEGORIAS_SITE = [
  { valor: "ingressos", rotulo: "Ingressos" },
  { valor: "fichas", rotulo: "Fichas" },
  { valor: "pulseiras", rotulo: "Pulseiras" },
  { valor: "cordoes", rotulo: "Cordões" },
  { valor: "credenciais", rotulo: "Credenciais" },
  { valor: "impressos", rotulo: "Impressos" }
] as const;

export type CategoriaSite = (typeof CATEGORIAS_SITE)[number]["valor"];

export const ZOOM_MINIMO = 1;
export const ZOOM_MAXIMO = 3;
const SLUG_MAXIMO = 80;

export type DadosDoSite = {
  visivel: boolean;
  destaque: boolean;
  ordem: number;
  categoria: CategoriaSite | "";
  slug: string;
  titulo: string;
  subtitulo: string;
  descricaoCurta: string;
  descricao: string;
  material: string;
  /** `null` = usa o valor unitario do cadastro. */
  precoSite: number | null;
};

export type Enquadramento = { focoX: number; focoY: number; zoom: number };

export type FotoDoSite = Enquadramento & {
  id: string;
  caminho: string;
  textoAlternativo: string;
};

export function dadosDoSiteVazios(): DadosDoSite {
  return {
    visivel: false,
    destaque: false,
    ordem: 0,
    categoria: "",
    slug: "",
    titulo: "",
    subtitulo: "",
    descricaoCurta: "",
    descricao: "",
    material: "",
    precoSite: null
  };
}

/** "Cordão 85cm × 20mm" → "cordao-85cm-20mm". */
export function gerarSlug(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, SLUG_MAXIMO)
    .replace(/^-+|-+$/g, "");
}

export function slugValido(slug: string): boolean {
  return slug.length <= SLUG_MAXIMO && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug);
}

/** O que impede de salvar, na lingua da tela. Vazio = pode salvar. */
export function errosDosDadosDoSite(dados: DadosDoSite): string[] {
  const erros: string[] = [];
  if (!dados.categoria) erros.push("Escolha a categoria do site.");
  if (!slugValido(dados.slug)) erros.push("O endereço (slug) aceita só letras minúsculas sem acento, números e hífen.");
  if (!Number.isInteger(dados.ordem)) erros.push("A ordem precisa ser um número inteiro.");
  if (dados.precoSite !== null && !(dados.precoSite > 0)) erros.push("O preço do site precisa ser maior que zero, ou ficar vazio.");
  return erros;
}

/** Preco unitario do site: o proprio, ou o do cadastro. */
export function precoNoSite(precoSite: number | null, valorUnitarioDoCadastro: number): number {
  return precoSite ?? valorUnitarioDoCadastro;
}

/** Move um item de lugar, sem alterar a lista recebida. */
export function moverItem<T>(lista: readonly T[], de: number, para: number): T[] {
  const copia = [...lista];
  if (de === para || de < 0 || para < 0 || de >= copia.length || para >= copia.length) return copia;
  const [item] = copia.splice(de, 1);
  copia.splice(para, 0, item);
  return copia;
}

const limitar = (valor: number, minimo: number, maximo: number) => Math.min(maximo, Math.max(minimo, valor));
const arredondar = (valor: number) => Math.round(valor * 100) / 100;

export function estiloDoEnquadramento({ focoX, focoY, zoom }: Enquadramento) {
  const ponto = `${focoX}% ${focoY}%`;
  return { objectFit: "cover", objectPosition: ponto, transform: `scale(${zoom})`, transformOrigin: ponto } as const;
}

/**
 * Novo foco de um eixo: leva o ponto clicado para o centro do quadrado, ate
 * onde a imagem alcanca.
 *
 * @param clique fracao do quadrado (0 a 1) onde a pessoa clicou
 * @param tamanho tamanho da imagem ja com cover e zoom, em "quadrados" (>= 1)
 * @param foco foco atual do eixo, em %
 */
export function focoDoEixo(clique: number, tamanho: number, foco: number): number {
  const sobra = tamanho - 1;
  // Sem sobra nao ha o que deslocar: o eixo inteiro ja aparece.
  if (sobra < 0.001) return 50;
  const inicio = -sobra * (foco / 100);
  const pontoNaImagem = limitar(clique, 0, 1) - inicio;
  return arredondar(limitar(((pontoNaImagem - 0.5) / sobra) * 100, 0, 100));
}

/** Foco novo a partir de um clique na previa quadrada. */
export function focoDoClique(
  clique: { x: number; y: number },
  imagem: { largura: number; altura: number },
  atual: Enquadramento
): { focoX: number; focoY: number } {
  if (!(imagem.largura > 0) || !(imagem.altura > 0)) return { focoX: atual.focoX, focoY: atual.focoY };
  const menor = Math.min(imagem.largura, imagem.altura);
  return {
    focoX: focoDoEixo(clique.x, (imagem.largura / menor) * atual.zoom, atual.focoX),
    focoY: focoDoEixo(clique.y, (imagem.altura / menor) * atual.zoom, atual.focoY)
  };
}

/** Zoom novo mantendo no centro do quadrado o ponto que ja estava la. */
export function enquadramentoComZoom(
  zoom: number,
  imagem: { largura: number; altura: number },
  atual: Enquadramento
): Enquadramento {
  if (!(imagem.largura > 0) || !(imagem.altura > 0)) return { ...atual, zoom };
  const menor = Math.min(imagem.largura, imagem.altura);
  const eixo = (lado: number, foco: number) => {
    const antes = (lado / menor) * atual.zoom;
    const depois = (lado / menor) * zoom;
    const centro = (0.5 + (antes - 1) * (foco / 100)) / antes;
    const sobra = depois - 1;
    return sobra < 0.001 ? 50 : arredondar(limitar(((centro * depois - 0.5) / sobra) * 100, 0, 100));
  };
  return { focoX: eixo(imagem.largura, atual.focoX), focoY: eixo(imagem.altura, atual.focoY), zoom };
}

/** `produtos/401/site/1796048272985-frente.jpg` — so dentro da pasta do produto. */
export function caminhoDaFotoDoSite(idProduto: number, nomeArquivo: string, instante: number): string {
  const ponto = nomeArquivo.lastIndexOf(".");
  const base = gerarSlug(ponto > 0 ? nomeArquivo.slice(0, ponto) : nomeArquivo) || "foto";
  const extensao = ponto > 0 ? nomeArquivo.slice(ponto + 1).toLowerCase().replace(/[^a-z0-9]/g, "") : "";
  return `produtos/${idProduto}/site/${instante}-${base}${extensao ? `.${extensao}` : ""}`;
}
