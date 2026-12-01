/**
 * Leitura e gravacao das variaveis do site (01/12/2026): `site_produtos.tem_variaveis`,
 * `site_produtos_variaveis`, `site_produtos_variaveis_valores` e as fotos em
 * `e-deal/produtos/<id_produto>/site/variaveis/`.
 *
 * A gravacao e uma so (`site_salvar_variaveis`), para o site nunca ler preco
 * pela metade. Leitura com erro LANCA.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseClient } from "@/lib/supabase/client";
import {
  caminhoDaFotoDaVariavel,
  fotosDasVariaveis,
  lerAcrescimo,
  type VariaveisDoSite,
  type VariavelDoSite
} from "@/features/produtos/lib/site-variaveis";
import { TAMANHO_MAXIMO_FOTO_MB, TIPOS_DE_IMAGEM } from "@/features/produtos/services/produto-site.service";

const BUCKET = "e-deal";
const SEM_CLIENTE = "Sem conexão com o banco.";

type LinhaValor = { id: string; nome: string; acrescimo: number | string; foto: string | null; ordem: number; created_at: string };
type LinhaVariavel = { id: string; nome: string; ordem: number; created_at: string; site_produtos_variaveis_valores: LinhaValor[] | null };

type Ordenavel = { id: string; ordem: number; created_at: string };
const comparar = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
/** Mesma ordem de `site_produto()`. */
const naOrdem = <T extends Ordenavel>(linhas: T[]) =>
  [...linhas].sort((a, b) => a.ordem - b.ordem || comparar(a.created_at, b.created_at) || comparar(a.id, b.id));

/** Duas a quatro casas: 0,60 e 0,1234. */
const numeroParaTexto = (valor: number) =>
  valor.toLocaleString("pt-BR", { useGrouping: false, minimumFractionDigits: 2, maximumFractionDigits: 4 });

export async function carregarVariaveisDoSite(idProduto: number, client?: SupabaseClient): Promise<VariaveisDoSite> {
  const banco = client ?? getSupabaseClient();
  if (!banco) throw new Error(SEM_CLIENTE);
  const [site, variaveis] = await Promise.all([
    banco.from("site_produtos").select("tem_variaveis").eq("id_produto", idProduto).maybeSingle(),
    banco
      .from("site_produtos_variaveis")
      .select("id, nome, ordem, created_at, site_produtos_variaveis_valores(id, nome, acrescimo, foto, ordem, created_at)")
      .eq("id_produto", idProduto)
  ]);
  const erro = site.error ?? variaveis.error;
  if (erro) throw new Error(erro.message || "Não foi possível ler as variáveis do site.");
  return {
    tem: Boolean((site.data as { tem_variaveis: boolean } | null)?.tem_variaveis),
    lista: naOrdem((variaveis.data ?? []) as LinhaVariavel[]).map((linha) => ({
      id: linha.id,
      nome: linha.nome,
      valores: naOrdem(linha.site_produtos_variaveis_valores ?? []).map((valor) => ({
        id: valor.id,
        nome: valor.nome,
        acrescimo: numeroParaTexto(Number(valor.acrescimo)),
        foto: valor.foto,
        arquivo: null
      }))
    }))
  };
}

type Resultado = { ok: true; gravadas: VariaveisDoSite; aviso?: string } | { ok: false; mensagem: string };

/**
 * Grava o Sim/Não e, com "Sim", a lista inteira. Com "Não" a lista gravada fica
 * como esta. As fotos novas sobem antes; se o banco recusar, voltam atras. As
 * que sairam da lista so sao apagadas depois de gravar.
 */
export async function salvarVariaveisDoSite(
  idProduto: number,
  { tem, lista }: VariaveisDoSite,
  anteriores: VariaveisDoSite,
  client?: SupabaseClient
): Promise<Resultado> {
  const banco = client ?? getSupabaseClient();
  if (!banco) return { ok: false, mensagem: SEM_CLIENTE };
  const arquivos = banco.storage.from(BUCKET);
  const enviadas: string[] = [];
  const desfazer = async () => {
    if (enviadas.length) await arquivos.remove(enviadas);
  };

  const finais: VariavelDoSite[] = [];
  if (tem) {
    for (const variavel of lista) {
      const valores: VariavelDoSite["valores"] = [];
      for (const valor of variavel.valores) {
        let foto = valor.foto;
        if (valor.arquivo) {
          const { arquivo } = valor;
          const recusa = !TIPOS_DE_IMAGEM.includes(arquivo.type)
            ? "use JPG, PNG ou WEBP."
            : arquivo.size > TAMANHO_MAXIMO_FOTO_MB * 1024 * 1024
              ? `passa de ${TAMANHO_MAXIMO_FOTO_MB} MB.`
              : null;
          const caminho = caminhoDaFotoDaVariavel(idProduto, valor.id, arquivo.type, Date.now());
          const erro = recusa ?? (await arquivos.upload(caminho, arquivo, { cacheControl: "3600", contentType: arquivo.type })).error?.message;
          if (erro) {
            await desfazer();
            return { ok: false, mensagem: `${arquivo.name}: ${erro}` };
          }
          enviadas.push(caminho);
          foto = caminho;
        }
        valores.push({ ...valor, nome: valor.nome.trim(), acrescimo: numeroParaTexto(lerAcrescimo(valor.acrescimo) ?? 0), foto, arquivo: null });
      }
      finais.push({ ...variavel, nome: variavel.nome.trim(), valores });
    }
  }

  const { error } = await banco.rpc("site_salvar_variaveis", {
    p_id_produto: idProduto,
    p_tem_variaveis: tem,
    p_variaveis: tem
      ? finais.map((variavel) => ({
          id: variavel.id,
          nome: variavel.nome,
          valores: variavel.valores.map((valor) => ({ id: valor.id, nome: valor.nome, acrescimo: lerAcrescimo(valor.acrescimo), foto: valor.foto }))
        }))
      : null
  });
  if (error) {
    await desfazer();
    return { ok: false, mensagem: error.message };
  }
  if (!tem) return { ok: true, gravadas: { tem, lista: anteriores.lista } };

  const ficaram = new Set(fotosDasVariaveis(finais));
  const sairam = fotosDasVariaveis(anteriores.lista).filter((caminho) => !ficaram.has(caminho));
  const gravadas = { tem, lista: finais };
  if (sairam.length && (await arquivos.remove(sairam)).error) {
    return { ok: true, gravadas, aviso: "As variáveis foram salvas, mas uma foto retirada continua guardada." };
  }
  return { ok: true, gravadas };
}
