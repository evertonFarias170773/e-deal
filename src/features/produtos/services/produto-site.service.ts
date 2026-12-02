/**
 * Leitura e gravacao da aba "Site" do produto (30/11/2026): `site_produtos`,
 * `site_produtos_fotos`, `site_produtos_relacionados` e os arquivos em
 * `e-deal/produtos/<id_produto>/site/`.
 *
 * `fotosProdutos` NAO e usada: ela alimenta Maestro, orcamento, ficha e
 * Imposition, e nao guarda ordem nem enquadramento.
 *
 * Falha e ausencia sao diferentes: leitura com erro LANCA, para a tela nao
 * abrir vazia e gravar por cima do que existe. Gravacao confere as linhas
 * devolvidas, porque o RLS recusa UPDATE sem dar erro (0 linhas).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseClient } from "@/lib/supabase/client";
import { linhasDoBanco, padraoDaFicha, type FichaPadrao } from "@/features/produtos/lib/site-ficha";
import {
  caminhoDaFotoDoSite,
  type DadosDoSite,
  type FotoDoSite
} from "@/features/produtos/lib/site-produto";

const BUCKET = "e-deal";
export const TIPOS_DE_IMAGEM = ["image/jpeg", "image/png", "image/webp"];
export const TAMANHO_MAXIMO_FOTO_MB = 8;

type LinhaSite = {
  visivel_site: boolean;
  destaque: boolean;
  tem_modelo_cor: boolean;
  ordem: number;
  slug: string;
  titulo: string | null;
  subtitulo: string | null;
  descricao_curta: string | null;
  descricao: string | null;
  material: string | null;
  unidade_venda: string;
  ficha_medida: string | null;
  ficha_producao: string | null;
  quantidade_minima_site: number | null;
  ficha_linhas: unknown;
  preco_site: number | string | null;
};

type LinhaFoto = {
  id: string;
  caminho: string;
  foco_x: number | string;
  foco_y: number | string;
  zoom: number | string;
  texto_alternativo: string | null;
  id_tipo_variacao: number | string | null;
};

const COLUNAS_FOTO = "id, caminho, foco_x, foco_y, zoom, texto_alternativo, id_tipo_variacao";

export type SiteDoProduto = { dados: DadosDoSite | null; fotos: FotoDoSite[]; relacionados: number[] };
export type ProdutoParaRelacionar = { idProduto: number; nome: string; ativo: boolean };
export type Gravacao = { ok: true } | { ok: false; mensagem: string };

const SEM_CLIENTE = "Sem conexão com o banco.";
const NAO_GRAVOU = "O banco não confirmou a gravação. Confira se o seu perfil pode editar produtos.";

function exigirCliente(client?: SupabaseClient | null): SupabaseClient {
  const usado = client ?? getSupabaseClient();
  if (!usado) throw new Error(SEM_CLIENTE);
  return usado;
}

function fotoDaLinha(linha: LinhaFoto): FotoDoSite {
  return {
    id: linha.id,
    caminho: linha.caminho,
    focoX: Number(linha.foco_x),
    focoY: Number(linha.foco_y),
    zoom: Number(linha.zoom),
    textoAlternativo: linha.texto_alternativo ?? "",
    idOpcao: linha.id_tipo_variacao === null ? null : Number(linha.id_tipo_variacao)
  };
}

export async function carregarSiteDoProduto(idProduto: number, client?: SupabaseClient): Promise<SiteDoProduto> {
  const banco = exigirCliente(client);
  const [site, fotos, relacionados] = await Promise.all([
    banco
      .from("site_produtos")
      .select("visivel_site, destaque, tem_modelo_cor, ordem, slug, titulo, subtitulo, descricao_curta, descricao, material, unidade_venda, ficha_medida, ficha_producao, quantidade_minima_site, ficha_linhas, preco_site")
      .eq("id_produto", idProduto)
      .maybeSingle(),
    banco.from("site_produtos_fotos").select(COLUNAS_FOTO).eq("id_produto", idProduto).order("ordem").order("created_at").order("id"),
    banco.from("site_produtos_relacionados").select("id_relacionado").eq("id_produto", idProduto).order("ordem").order("id_relacionado")
  ]);

  const erro = site.error ?? fotos.error ?? relacionados.error;
  if (erro) throw new Error(erro.message || "Não foi possível ler os dados do site.");

  const linha = site.data as LinhaSite | null;
  return {
    dados: linha
      ? {
          visivel: linha.visivel_site,
          destaque: linha.destaque,
          temModeloCor: linha.tem_modelo_cor,
          ordem: linha.ordem,
          slug: linha.slug,
          titulo: linha.titulo ?? "",
          subtitulo: linha.subtitulo ?? "",
          descricaoCurta: linha.descricao_curta ?? "",
          descricao: linha.descricao ?? "",
          ficha: {
            medida: linha.ficha_medida ?? "",
            material: linha.material ?? "",
            producao: linha.ficha_producao ?? "",
            unidadeVenda: linha.unidade_venda,
            quantidadeMinima: linha.quantidade_minima_site === null ? "" : String(linha.quantidade_minima_site),
            linhas: linhasDoBanco(linha.ficha_linhas)
          },
          precoSite: linha.preco_site === null ? null : Number(linha.preco_site)
        }
      : null,
    fotos: ((fotos.data ?? []) as LinhaFoto[]).map(fotoDaLinha),
    relacionados: ((relacionados.data ?? []) as { id_relacionado: number }[]).map((r) => Number(r.id_relacionado))
  };
}

/** O que a ficha do site mostra com os campos vazios. A medida e formatada pelo banco, como em `site_produto`. */
export async function carregarPadraoDaFicha(idProduto: number, client?: SupabaseClient): Promise<FichaPadrao> {
  const banco = exigirCliente(client);
  const { data, error } = await banco.from("produtos").select("formato, prazo, quantidade_minima_venda").eq("id_produto", idProduto).single();
  if (error) throw new Error(error.message);
  const produto = data as { formato: string | null; prazo: string | null; quantidade_minima_venda: number | null };
  const formato = produto.formato?.trim() || null;
  const medida = formato ? await banco.rpc("site_formatar_medida", { p_texto: formato }) : { data: null, error: null };
  if (medida.error) throw new Error(medida.error.message);
  return padraoDaFicha({ medida: medida.data as string | null, prazo: produto.prazo, quantidadeMinima: produto.quantidade_minima_venda });
}

export type CorDoFormato = { id: string; nome: string; cor: string | null };

/** Modelos/cores do formato do produto: os mesmos que `site_produto` envia com "Sim". */
export async function listarCoresDoFormato(idProduto: number, client?: SupabaseClient): Promise<CorDoFormato[]> {
  const banco = exigirCliente(client);
  const produto = await banco.from("produtos").select("id_formato").eq("id_produto", idProduto).maybeSingle();
  if (produto.error) throw new Error(produto.error.message);
  const idFormato = (produto.data as { id_formato: number | null } | null)?.id_formato;
  if (!idFormato) return [];
  const formato = await banco.from("producao_formatos").select("id").eq("id_formato_num", idFormato).maybeSingle();
  if (formato.error) throw new Error(formato.error.message);
  if (!formato.data) return [];
  const { data, error } = await banco
    .from("producao_cores")
    .select("id, name, cor_referencia")
    .eq("formato_id", (formato.data as { id: string }).id)
    .order("id_modelo_cor_num")
    .order("name");
  if (error) throw new Error(error.message);
  return ((data ?? []) as { id: string; name: string | null; cor_referencia: string | null }[])
    .map((linha) => ({ id: linha.id, nome: (linha.name ?? "").trim(), cor: linha.cor_referencia?.trim() || null }))
    .filter((linha) => linha.nome);
}

export async function listarProdutosParaRelacionar(client?: SupabaseClient): Promise<ProdutoParaRelacionar[]> {
  const { data, error } = await exigirCliente(client).from("produtos").select("id_produto, nomeReal, ativo").order("id_produto");
  if (error) throw new Error(error.message || "Não foi possível ler os produtos.");
  return ((data ?? []) as { id_produto: number; nomeReal: string | null; ativo: boolean | null }[]).map((p) => ({
    idProduto: Number(p.id_produto),
    nome: (p.nomeReal ?? "").trim() || `Produto ${p.id_produto}`,
    ativo: Boolean(p.ativo)
  }));
}

const textoOuNulo = (texto: string) => texto.trim() || null;

/** Grava os campos, a ordem, o enquadramento e a opcao das fotos e os relacionados. */
export async function salvarSiteDoProduto(
  idProduto: number,
  { dados, fotos, relacionados }: { dados: DadosDoSite; fotos: FotoDoSite[]; relacionados: number[] },
  client?: SupabaseClient
): Promise<Gravacao> {
  const banco = client ?? getSupabaseClient();
  if (!banco) return { ok: false, mensagem: SEM_CLIENTE };

  const site = await banco
    .from("site_produtos")
    .upsert(
      {
        id_produto: idProduto,
        visivel_site: dados.visivel,
        destaque: dados.destaque,
        tem_modelo_cor: dados.temModeloCor,
        ordem: dados.ordem,
        slug: dados.slug,
        titulo: textoOuNulo(dados.titulo),
        subtitulo: textoOuNulo(dados.subtitulo),
        descricao_curta: textoOuNulo(dados.descricaoCurta),
        descricao: textoOuNulo(dados.descricao),
        material: textoOuNulo(dados.ficha.material),
        unidade_venda: dados.ficha.unidadeVenda.trim() || "unidade",
        ficha_medida: textoOuNulo(dados.ficha.medida),
        ficha_producao: textoOuNulo(dados.ficha.producao),
        quantidade_minima_site: dados.ficha.quantidadeMinima.trim() ? Number(dados.ficha.quantidadeMinima) : null,
        ficha_linhas: dados.ficha.linhas,
        preco_site: dados.precoSite,
        updated_at: new Date().toISOString()
      },
      { onConflict: "id_produto" }
    )
    .select("id_produto");
  if (site.error) {
    return {
      ok: false,
      mensagem: site.error.code === "23505" ? "Este endereço (slug) já é de outro produto." : site.error.message || NAO_GRAVOU
    };
  }
  if (!site.data?.length) return { ok: false, mensagem: NAO_GRAVOU };

  for (const [ordem, foto] of fotos.entries()) {
    const { data, error } = await banco
      .from("site_produtos_fotos")
      .update({
        ordem,
        foco_x: foto.focoX,
        foco_y: foto.focoY,
        zoom: foto.zoom,
        texto_alternativo: textoOuNulo(foto.textoAlternativo),
        id_tipo_variacao: foto.idOpcao
      })
      .eq("id", foto.id)
      .eq("id_produto", idProduto)
      .select("id");
    if (error || !data?.length) {
      return { ok: false, mensagem: `Os dados foram salvos, mas a foto ${ordem + 1} não: ${error?.message ?? NAO_GRAVOU}` };
    }
  }

  // Grava os escolhidos antes de tirar os outros: se falhar no meio, nada some.
  if (relacionados.length) {
    const { error } = await banco
      .from("site_produtos_relacionados")
      .upsert(relacionados.map((id, ordem) => ({ id_produto: idProduto, id_relacionado: id, ordem })), { onConflict: "id_produto,id_relacionado" });
    if (error) return { ok: false, mensagem: `Os dados foram salvos, mas os relacionados não: ${error.message}` };
  }
  let retirada = banco.from("site_produtos_relacionados").delete().eq("id_produto", idProduto);
  if (relacionados.length) retirada = retirada.not("id_relacionado", "in", `(${relacionados.join(",")})`);
  const { error: erroRetirada } = await retirada;
  if (erroRetirada) return { ok: false, mensagem: `Os dados foram salvos, mas um relacionado não foi retirado: ${erroRetirada.message}` };

  return { ok: true };
}

/** Envia o arquivo e registra a foto no fim da lista. Sem registro, o arquivo volta atras. */
export async function enviarFotoDoSite(
  idProduto: number,
  arquivo: File,
  ordem: number,
  client?: SupabaseClient
): Promise<{ ok: true; foto: FotoDoSite } | { ok: false; mensagem: string }> {
  const banco = client ?? getSupabaseClient();
  if (!banco) return { ok: false, mensagem: SEM_CLIENTE };
  if (!TIPOS_DE_IMAGEM.includes(arquivo.type)) return { ok: false, mensagem: `${arquivo.name}: use JPG, PNG ou WEBP.` };
  if (arquivo.size > TAMANHO_MAXIMO_FOTO_MB * 1024 * 1024) {
    return { ok: false, mensagem: `${arquivo.name}: passa de ${TAMANHO_MAXIMO_FOTO_MB} MB.` };
  }

  const caminho = caminhoDaFotoDoSite(idProduto, arquivo.name, Date.now());
  const envio = await banco.storage.from(BUCKET).upload(caminho, arquivo, { cacheControl: "3600", contentType: arquivo.type });
  if (envio.error) return { ok: false, mensagem: `${arquivo.name}: ${envio.error.message}` };

  const { data, error } = await banco
    .from("site_produtos_fotos")
    .insert({ id_produto: idProduto, caminho, ordem })
    .select(COLUNAS_FOTO)
    .single();
  if (error || !data) {
    await banco.storage.from(BUCKET).remove([caminho]);
    return { ok: false, mensagem: `${arquivo.name}: ${error?.message ?? NAO_GRAVOU}` };
  }
  return { ok: true, foto: fotoDaLinha(data as LinhaFoto) };
}

/**
 * Exclui a foto do site e o arquivo dela. O arquivo so serve a esta aba (pasta
 * `site/`), entao sai junto; se so ele falhar, a foto ja saiu do site.
 */
export async function excluirFotoDoSite(
  idProduto: number,
  foto: Pick<FotoDoSite, "id" | "caminho">,
  client?: SupabaseClient
): Promise<Gravacao & { aviso?: string }> {
  const banco = client ?? getSupabaseClient();
  if (!banco) return { ok: false, mensagem: SEM_CLIENTE };
  const { data, error } = await banco.from("site_produtos_fotos").delete().eq("id", foto.id).eq("id_produto", idProduto).select("id");
  if (error || !data?.length) return { ok: false, mensagem: error?.message ?? NAO_GRAVOU };
  const arquivo = await banco.storage.from(BUCKET).remove([foto.caminho]);
  return arquivo.error ? { ok: true, aviso: "A foto saiu do site, mas o arquivo continua guardado." } : { ok: true };
}

export function urlDaFotoDoSite(caminho: string): string {
  return getSupabaseClient()?.storage.from(BUCKET).getPublicUrl(caminho).data.publicUrl ?? "";
}
