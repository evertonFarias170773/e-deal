/**
 * REGRAS DA TELA "CATEGORIAS" (30/11/2026). Puras, sem banco.
 *
 * Desde 01/12/2026 e a lista unica: `produtos.categoria` aponta para o NOME, que
 * pode mudar. Regra no codigo usa o SLUG, nunca o nome.
 * As categorias vivem em `site_categorias`; o site le como anon por
 * `site_categorias()`. O slug e a chave: nao muda depois de criado, porque e o
 * endereco da pagina e a pasta da capa.
 */
import { gerarSlug, slugValido, type Enquadramento } from "@/features/produtos/lib/site-produto";

/** So no Vibe: o banco nao deixa renomear, mostrar no site nem excluir. */
export const CATEGORIA_INTERNA = "adm";
export const NOME_MAXIMO = 60;
export const FRASE_MAXIMA = 120;
/** Quadro da capa na pagina inicial do site (largura / altura). */
export const PROPORCAO_DA_CAPA = 4 / 3;

export type ImagemDaCapa = Enquadramento & { caminho: string };

export type CategoriaDoSite = {
  slug: string;
  nome: string;
  frase: string;
  ordem: number;
  visivel: boolean;
  /** Foto propria. `null` = usa a sugerida. */
  capa: ImagemDaCapa | null;
  /** O que o site mostra sem capa propria; `null` = nenhum produto com foto. */
  capaSugerida: ImagemDaCapa | null;
  /** Todos os produtos da categoria, inclusive inativos. */
  noVibe: number;
  /** Os que o site mostra hoje: zero com a categoria oculta. */
  noSite: number;
};

export type ProdutoNaCategoria = {
  idProduto: number;
  /** Nome da categoria, como em `produtos.categoria`. */
  categoria: string | null;
  destaque: boolean;
  ordem: number;
  /** Visivel no site e ativo no cadastro. */
  noAr: boolean;
  /** Ja na ordem do site. */
  fotos: ImagemDaCapa[];
};

/** Mesma escolha de `site_categorias()`: primeiro destaque no ar com foto; sem destaque, o primeiro produto. */
export function capaSugerida(nome: string, produtos: readonly ProdutoNaCategoria[]): ImagemDaCapa | null {
  const candidatos = produtos
    .filter((produto) => produto.categoria === nome && produto.noAr && produto.fotos.length)
    .sort((a, b) => Number(b.destaque) - Number(a.destaque) || a.ordem - b.ordem || a.idProduto - b.idProduto);
  return candidatos[0]?.fotos[0] ?? null;
}

/** Nome como vai ser gravado: sem espaco sobrando. */
export const limparNome = (nome: string) => nome.trim().replace(/\s+/g, " ");

/** Mesma comparacao do indice `site_categorias_nome_unico`. */
const chaveDoNome = (nome: string) => limparNome(nome).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Outra categoria com o mesmo nome, sem diferenciar maiuscula, acento e espaco. */
export function nomeRepetido<T extends { slug: string; nome: string }>(nome: string, slug: string | null, categorias: readonly T[]): T | undefined {
  return categorias.find((categoria) => categoria.slug !== slug && chaveDoNome(categoria.nome) === chaveDoNome(nome));
}

/** Nome atual da categoria do slug. Sem a lista, o nome de quando a regra foi escrita. */
export function nomeDaCategoria(slug: string, categorias: readonly { slug: string; nome: string }[], reserva: string): string {
  return categorias.find((categoria) => categoria.slug === slug)?.nome ?? reserva;
}

export function errosDaCategoria({ slug, nome, frase }: { slug: string; nome: string; frase: string }): string[] {
  const erros: string[] = [];
  if (!nome.trim()) erros.push("Informe o nome da categoria.");
  if (nome.trim().length > NOME_MAXIMO) erros.push(`O nome aceita até ${NOME_MAXIMO} caracteres.`);
  if (!frase.trim()) erros.push("Informe a frase curta.");
  if (frase.trim().length > FRASE_MAXIMA) erros.push(`A frase aceita até ${FRASE_MAXIMA} caracteres.`);
  if (!slugValido(slug)) erros.push("O endereço (slug) aceita só letras minúsculas sem acento, números e hífen.");
  return erros;
}

/** Ordem 1, 2, 3... na sequencia da lista; devolve so quem mudou. */
export function ordensAlteradas(lista: readonly { slug: string; ordem: number }[]): { slug: string; ordem: number }[] {
  return lista.flatMap((categoria, indice) => (categoria.ordem === indice + 1 ? [] : [{ slug: categoria.slug, ordem: indice + 1 }]));
}

/** `site/categorias/ingressos/1796048272985-capa.jpg` */
export function caminhoDaCapa(slug: string, nomeArquivo: string, instante: number): string {
  const ponto = nomeArquivo.lastIndexOf(".");
  const base = gerarSlug(ponto > 0 ? nomeArquivo.slice(0, ponto) : nomeArquivo) || "capa";
  const extensao = ponto > 0 ? nomeArquivo.slice(ponto + 1).toLowerCase().replace(/[^a-z0-9]/g, "") : "";
  return `site/categorias/${slug}/${instante}-${base}${extensao ? `.${extensao}` : ""}`;
}
