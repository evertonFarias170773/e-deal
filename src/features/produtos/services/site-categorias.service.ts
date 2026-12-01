/**
 * Leitura e gravacao das categorias do site (30/11/2026): `site_categorias` e a
 * capa em `e-deal/site/categorias/<slug>/`.
 *
 * Leitura com erro LANCA. Gravacao confere as linhas devolvidas, porque o RLS
 * recusa UPDATE e DELETE sem dar erro (0 linhas). So se exclui categoria sem
 * produto, e nunca a ADM; o banco recusa o resto.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseClient } from "@/lib/supabase/client";
import {
  caminhoDaCapa,
  capaSugerida,
  limparNome,
  ordensAlteradas,
  type CategoriaDoSite,
  type ImagemDaCapa,
  type ProdutoNaCategoria
} from "@/features/produtos/lib/site-categoria";
import type { Enquadramento } from "@/features/produtos/lib/site-produto";
import { TAMANHO_MAXIMO_FOTO_MB, TIPOS_DE_IMAGEM, type Gravacao } from "@/features/produtos/services/produto-site.service";

const BUCKET = "e-deal";
const COLUNAS = "slug, nome, frase, ordem, visivel, capa, capa_foco_x, capa_foco_y, capa_zoom";
const SEM_CLIENTE = "Sem conexão com o banco.";
const NAO_GRAVOU = "O banco não confirmou a gravação. Confira se o seu perfil pode editar produtos.";

type LinhaCategoria = {
  slug: string;
  nome: string;
  frase: string;
  ordem: number;
  visivel: boolean;
  capa: string | null;
  capa_foco_x: number | string;
  capa_foco_y: number | string;
  capa_zoom: number | string;
};

type LinhaFoto = {
  id: string;
  caminho: string;
  ordem: number;
  created_at: string;
  foco_x: number | string;
  foco_y: number | string;
  zoom: number | string;
};

type LinhaProduto = {
  id_produto: number;
  destaque: boolean;
  ordem: number;
  visivel_site: boolean;
  produtos: { ativo: boolean | null; categoria: string | null } | null;
  site_produtos_fotos: LinhaFoto[] | null;
};

const comparar = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

function produtoDaLinha(linha: LinhaProduto): ProdutoNaCategoria {
  return {
    idProduto: Number(linha.id_produto),
    categoria: linha.produtos?.categoria ?? null,
    destaque: linha.destaque,
    ordem: linha.ordem,
    noAr: linha.visivel_site && linha.produtos?.ativo === true,
    fotos: [...(linha.site_produtos_fotos ?? [])]
      .sort((a, b) => a.ordem - b.ordem || comparar(a.created_at, b.created_at) || comparar(a.id, b.id))
      .map((foto) => ({ caminho: foto.caminho, focoX: Number(foto.foco_x), focoY: Number(foto.foco_y), zoom: Number(foto.zoom) }))
  };
}

function exigirCliente(client?: SupabaseClient | null): SupabaseClient {
  const usado = client ?? getSupabaseClient();
  if (!usado) throw new Error(SEM_CLIENTE);
  return usado;
}

export async function carregarCategoriasDoSite(client?: SupabaseClient): Promise<CategoriaDoSite[]> {
  const banco = exigirCliente(client);
  const [categorias, produtos, cadastro] = await Promise.all([
    banco.from("site_categorias").select(COLUNAS).order("ordem").order("slug"),
    banco
      .from("site_produtos")
      // A chave vai pelo nome: a tabela de relacionados tambem liga as duas.
      .select(
        "id_produto, destaque, ordem, visivel_site, produtos!site_produtos_id_produto_fkey(ativo, categoria), site_produtos_fotos(id, caminho, ordem, created_at, foco_x, foco_y, zoom)"
      ),
    banco.from("produtos").select("categoria")
  ]);
  const erro = categorias.error ?? produtos.error ?? cadastro.error;
  if (erro) throw new Error(erro.message || "Não foi possível ler as categorias do site.");

  const lidos = ((produtos.data ?? []) as unknown as LinhaProduto[]).map(produtoDaLinha);
  const doVibe = (cadastro.data ?? []) as { categoria: string | null }[];
  return ((categorias.data ?? []) as LinhaCategoria[]).map((linha) => ({
    slug: linha.slug,
    nome: linha.nome,
    frase: linha.frase,
    ordem: linha.ordem,
    visivel: linha.visivel,
    capa: linha.capa
      ? { caminho: linha.capa, focoX: Number(linha.capa_foco_x), focoY: Number(linha.capa_foco_y), zoom: Number(linha.capa_zoom) }
      : null,
    capaSugerida: capaSugerida(linha.nome, lidos),
    noVibe: doVibe.filter((produto) => produto.categoria === linha.nome).length,
    noSite: linha.visivel ? lidos.filter((produto) => produto.noAr && produto.categoria === linha.nome).length : 0
  }));
}

export type OpcaoDeCategoria = Pick<CategoriaDoSite, "slug" | "nome" | "visivel">;

/** Para a caixa da aba Site: todas, inclusive as ocultas. */
export async function listarCategoriasDoSite(client?: SupabaseClient): Promise<OpcaoDeCategoria[]> {
  const { data, error } = await exigirCliente(client).from("site_categorias").select("slug, nome, visivel").order("ordem").order("slug");
  if (error) throw new Error(error.message || "Não foi possível ler as categorias do site.");
  return (data ?? []) as OpcaoDeCategoria[];
}

export type CategoriaParaSalvar = {
  slug: string;
  nome: string;
  frase: string;
  /** Capa gravada hoje no banco. */
  capaGravada: ImagemDaCapa | null;
  /** Arquivo novo, ainda nao enviado. */
  arquivo: File | null;
  /** Tira a capa propria e volta a usar a do produto. */
  retirarCapa: boolean;
  enquadramento: Enquadramento;
  /** So na criacao. */
  ordem: number;
};

/**
 * Cria (`nova`, sempre oculta) ou altera a categoria. A capa nova sobe antes; se
 * o banco recusar, ela volta atras. A antiga so e apagada depois de gravar.
 */
export async function salvarCategoriaDoSite(
  dados: CategoriaParaSalvar,
  nova: boolean,
  client?: SupabaseClient
): Promise<Gravacao & { aviso?: string }> {
  const banco = client ?? getSupabaseClient();
  if (!banco) return { ok: false, mensagem: SEM_CLIENTE };

  let capa = dados.retirarCapa ? null : (dados.capaGravada?.caminho ?? null);
  let enviada: string | null = null;
  if (dados.arquivo) {
    const { arquivo } = dados;
    if (!TIPOS_DE_IMAGEM.includes(arquivo.type)) return { ok: false, mensagem: `${arquivo.name}: use JPG, PNG ou WEBP.` };
    if (arquivo.size > TAMANHO_MAXIMO_FOTO_MB * 1024 * 1024) {
      return { ok: false, mensagem: `${arquivo.name}: passa de ${TAMANHO_MAXIMO_FOTO_MB} MB.` };
    }
    enviada = caminhoDaCapa(dados.slug, arquivo.name, Date.now());
    const envio = await banco.storage.from(BUCKET).upload(enviada, arquivo, { cacheControl: "3600", contentType: arquivo.type });
    if (envio.error) return { ok: false, mensagem: `${arquivo.name}: ${envio.error.message}` };
    capa = enviada;
  }

  const quadro = capa ? dados.enquadramento : { focoX: 50, focoY: 50, zoom: 1 };
  const campos = {
    nome: limparNome(dados.nome),
    frase: dados.frase.trim(),
    capa,
    capa_foco_x: quadro.focoX,
    capa_foco_y: quadro.focoY,
    capa_zoom: quadro.zoom
  };
  const { data, error } = nova
    ? await banco.from("site_categorias").insert({ slug: dados.slug, ordem: dados.ordem, visivel: false, ...campos }).select("slug")
    : await banco.from("site_categorias").update({ ...campos, updated_at: new Date().toISOString() }).eq("slug", dados.slug).select("slug");

  if (error || !data?.length) {
    if (enviada) await banco.storage.from(BUCKET).remove([enviada]);
    if (error?.code === "23505") {
      const campo = error.message.includes("site_categorias_nome") ? "Este nome" : "Este endereço (slug)";
      return { ok: false, mensagem: `${campo} já é de outra categoria.` };
    }
    return { ok: false, mensagem: error?.message ?? NAO_GRAVOU };
  }

  const antiga = dados.capaGravada?.caminho;
  if (antiga && antiga !== capa) {
    const { error: erroArquivo } = await banco.storage.from(BUCKET).remove([antiga]);
    if (erroArquivo) return { ok: true, aviso: "A categoria foi salva, mas o arquivo da capa antiga continua guardado." };
  }
  return { ok: true };
}

/** Exclui a categoria sem produto e a capa dela. O banco recusa com produto ligado. */
export async function excluirCategoria(
  categoria: Pick<CategoriaDoSite, "slug" | "capa">,
  client?: SupabaseClient
): Promise<Gravacao & { aviso?: string }> {
  const banco = client ?? getSupabaseClient();
  if (!banco) return { ok: false, mensagem: SEM_CLIENTE };
  const { data, error } = await banco.from("site_categorias").delete().eq("slug", categoria.slug).select("slug");
  if (error) {
    // 23503: produto ligado, ou dado antigo de anuncio (site_produtos.categoria_site) que ainda aponta para ela.
    return { ok: false, mensagem: error.code === "23503" ? "Ainda há produto ou anúncio do site ligado a esta categoria." : error.message };
  }
  if (!data?.length) return { ok: false, mensagem: "O banco não excluiu: há produto nesta categoria ou o seu perfil não pode editar." };
  if (categoria.capa) {
    const arquivo = await banco.storage.from(BUCKET).remove([categoria.capa.caminho]);
    if (arquivo.error) return { ok: true, aviso: "A categoria foi excluída, mas o arquivo da capa continua guardado." };
  }
  return { ok: true };
}

export async function mudarVisibilidadeDaCategoria(slug: string, visivel: boolean, client?: SupabaseClient): Promise<Gravacao> {
  const banco = client ?? getSupabaseClient();
  if (!banco) return { ok: false, mensagem: SEM_CLIENTE };
  const { data, error } = await banco
    .from("site_categorias")
    .update({ visivel, updated_at: new Date().toISOString() })
    .eq("slug", slug)
    .select("slug");
  return error || !data?.length ? { ok: false, mensagem: error?.message ?? NAO_GRAVOU } : { ok: true };
}

/** Grava a ordem da lista (1, 2, 3...), so de quem mudou. */
export async function salvarOrdemDasCategorias(
  lista: readonly { slug: string; ordem: number }[],
  client?: SupabaseClient
): Promise<Gravacao> {
  const banco = client ?? getSupabaseClient();
  if (!banco) return { ok: false, mensagem: SEM_CLIENTE };
  for (const { slug, ordem } of ordensAlteradas(lista)) {
    const { data, error } = await banco
      .from("site_categorias")
      .update({ ordem, updated_at: new Date().toISOString() })
      .eq("slug", slug)
      .select("slug");
    if (error || !data?.length) return { ok: false, mensagem: error?.message ?? NAO_GRAVOU };
  }
  return { ok: true };
}
