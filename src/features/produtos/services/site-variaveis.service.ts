/**
 * Leitura e gravacao das variaveis do site (01/12/2026): `site_produtos.tem_variaveis`,
 * `site_produtos_variaveis` (opcao do Vibe, foto e ordem) e as fotos em
 * `e-deal/produtos/<id_produto>/site/variaveis/`.
 *
 * Das Variacoes so muda o vinculo do produto (Obrigatorio e Multipla escolha), pelo
 * mesmo `saveProdutoVariacoes` do cadastro. Leitura com erro LANCA.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseClient } from "@/lib/supabase/client";
import {
  aplicarRegras,
  caminhoDaFotoDaVariavel,
  fotosDasVariaveis,
  type GrupoDoVibe,
  type OpcaoNoSite,
  type RegraDoGrupo,
  type VariaveisDoSite
} from "@/features/produtos/lib/site-variaveis";
import { saveProdutoVariacoes } from "@/features/produtos/services/produto-variacoes.service";
import { TAMANHO_MAXIMO_FOTO_MB, TIPOS_DE_IMAGEM } from "@/features/produtos/services/produto-site.service";

const BUCKET = "e-deal";
const SEM_CLIENTE = "Sem conexão com o banco.";

type LinhaOpcao = { id: number; variacao: string | null; v_extra: number | null; peso: number | string | null; is_ativo: boolean | null };
type LinhaGrupo = {
  id_variacao: number;
  nome: string | null;
  is_obrigatorio: boolean | null;
  is_multiplo: boolean | null;
  opcoes_desligadas: (number | string)[] | null;
  variacoes: { nome: string | null; tipos_variacoes: LinhaOpcao[] | null } | null;
};
type LinhaNoSite = { id_tipo_variacao: number; foto: string | null };

/**
 * As opcoes marcadas e os grupos do produto, com a regra do orcamento: opcao inativa
 * ou desligada neste produto (`opcoes_desligadas`) fica fora.
 */
export async function carregarVariaveisDoSite(
  idProduto: number,
  client?: SupabaseClient
): Promise<{ variaveis: VariaveisDoSite; grupos: GrupoDoVibe[] }> {
  const banco = client ?? getSupabaseClient();
  if (!banco) throw new Error(SEM_CLIENTE);
  const [site, marcadas, grupos] = await Promise.all([
    banco.from("site_produtos").select("tem_variaveis").eq("id_produto", idProduto).maybeSingle(),
    banco.from("site_produtos_variaveis").select("id_tipo_variacao, foto").eq("id_produto", idProduto).order("ordem").order("id_tipo_variacao"),
    banco
      .from("produto_variacoes")
      .select("id_variacao, nome, is_obrigatorio, is_multiplo, opcoes_desligadas, variacoes(nome, tipos_variacoes(id, variacao, v_extra, peso, is_ativo))")
      .eq("id_produto", idProduto)
      .order("id")
  ]);
  const erro = site.error ?? marcadas.error ?? grupos.error;
  if (erro) throw new Error(erro.message || "Não foi possível ler as variáveis do site.");
  return {
    variaveis: {
      tem: Boolean((site.data as { tem_variaveis: boolean } | null)?.tem_variaveis),
      lista: ((marcadas.data ?? []) as LinhaNoSite[]).map((linha) => ({ idOpcao: Number(linha.id_tipo_variacao), foto: linha.foto, arquivo: null }))
    },
    grupos: ((grupos.data ?? []) as unknown as LinhaGrupo[]).map((linha) => ({
      idVariacao: Number(linha.id_variacao),
      nome: linha.nome?.trim() || linha.variacoes?.nome?.trim() || "",
      obrigatorio: Boolean(linha.is_obrigatorio),
      multiplo: Boolean(linha.is_multiplo),
      opcoes: (linha.variacoes?.tipos_variacoes ?? [])
        .filter((opcao) => opcao.is_ativo !== false && !(linha.opcoes_desligadas ?? []).map(Number).includes(Number(opcao.id)))
        .map((opcao) => ({ id: Number(opcao.id), nome: (opcao.variacao ?? "").trim(), extra: Number(opcao.v_extra ?? 0), pesoG: Number(opcao.peso ?? 0) }))
        .sort((a, b) => a.id - b.id)
    }))
  };
}

/**
 * Grava Obrigatorio e Multipla escolha dos grupos que mudaram. `saveProdutoVariacoes`
 * apaga o vinculo que nao vier na lista: por isso parte dos vinculos relidos do banco
 * agora, e leitura com erro para tudo. Confere depois, porque o RLS recusa UPDATE sem
 * dar erro.
 */
export async function salvarRegrasDosGrupos(
  idProduto: number,
  regras: readonly RegraDoGrupo[],
  client?: SupabaseClient,
  salvar: typeof saveProdutoVariacoes = saveProdutoVariacoes
): Promise<{ ok: true } | { ok: false; mensagem: string }> {
  if (!regras.length) return { ok: true };
  const banco = client ?? getSupabaseClient();
  if (!banco) return { ok: false, mensagem: SEM_CLIENTE };
  const ler = async () => {
    const { data, error } = await banco.from("produto_variacoes").select("id_variacao, is_obrigatorio, is_multiplo").eq("id_produto", idProduto);
    const vinculos = ((data ?? []) as { id_variacao: number; is_obrigatorio: boolean | null; is_multiplo: boolean | null }[]).map((linha) => ({
      id_variacao: Number(linha.id_variacao),
      is_obrigatorio: Boolean(linha.is_obrigatorio),
      is_multiplo: Boolean(linha.is_multiplo)
    }));
    return { vinculos, erro: error?.message };
  };
  const antes = await ler();
  if (antes.erro) return { ok: false, mensagem: antes.erro };
  if (regras.some((regra) => !antes.vinculos.some((vinculo) => vinculo.id_variacao === regra.id_variacao))) {
    return { ok: false, mensagem: "Um grupo foi tirado deste produto. Recarregue a página." };
  }
  const resultado = await salvar(idProduto, aplicarRegras(antes.vinculos, regras));
  if (!resultado.success) return { ok: false, mensagem: resultado.message };

  const depois = await ler();
  const gravou = regras.every((regra) =>
    depois.vinculos.some(
      (vinculo) =>
        vinculo.id_variacao === regra.id_variacao &&
        vinculo.is_obrigatorio === regra.is_obrigatorio &&
        vinculo.is_multiplo === regra.is_multiplo
    )
  );
  return gravou ? { ok: true } : { ok: false, mensagem: "O banco não confirmou a gravação. Confira se o seu perfil pode editar produtos." };
}

type Resultado = { ok: true; gravadas: VariaveisDoSite; aviso?: string } | { ok: false; mensagem: string };

/**
 * Grava o Sim/Não e, com "Sim", as opcoes marcadas. Com "Não" as marcadas ficam
 * como estao no banco. As fotos novas sobem antes; se o banco recusar, voltam
 * atras. As que sairam da lista so sao apagadas depois de gravar.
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

  const finais: OpcaoNoSite[] = [];
  if (tem) {
    const enviadas: string[] = [];
    const desfazer = async () => {
      if (enviadas.length) await arquivos.remove(enviadas);
    };
    for (const item of lista) {
      const { arquivo } = item;
      if (!arquivo) {
        finais.push(item);
        continue;
      }
      const recusa = !TIPOS_DE_IMAGEM.includes(arquivo.type)
        ? "use JPG, PNG ou WEBP."
        : arquivo.size > TAMANHO_MAXIMO_FOTO_MB * 1024 * 1024
          ? `passa de ${TAMANHO_MAXIMO_FOTO_MB} MB.`
          : null;
      const caminho = caminhoDaFotoDaVariavel(idProduto, item.idOpcao, arquivo.type, Date.now());
      const erro = recusa ?? (await arquivos.upload(caminho, arquivo, { cacheControl: "3600", contentType: arquivo.type })).error?.message;
      if (erro) {
        await desfazer();
        return { ok: false, mensagem: `${arquivo.name}: ${erro}` };
      }
      enviadas.push(caminho);
      finais.push({ ...item, foto: caminho, arquivo: null });
    }

    const { error } = await banco.from("site_produtos_variaveis").upsert(
      finais.map((item, indice) => ({ id_produto: idProduto, id_tipo_variacao: item.idOpcao, foto: item.foto, ordem: indice + 1 })),
      { onConflict: "id_produto,id_tipo_variacao" }
    );
    if (error) {
      await desfazer();
      return { ok: false, mensagem: error.message };
    }

    const ficaram = new Set(finais.map((item) => item.idOpcao));
    const desmarcadas = anteriores.lista.map((item) => item.idOpcao).filter((id) => !ficaram.has(id));
    if (desmarcadas.length) {
      const saida = await banco.from("site_produtos_variaveis").delete().eq("id_produto", idProduto).in("id_tipo_variacao", desmarcadas);
      if (saida.error) return { ok: false, mensagem: saida.error.message };
    }
  }

  const marca = await banco.from("site_produtos").update({ tem_variaveis: tem }).eq("id_produto", idProduto).select("id_produto");
  if (marca.error) return { ok: false, mensagem: marca.error.message };
  if (!marca.data?.length) return { ok: false, mensagem: "O banco não confirmou a gravação. Confira se o seu perfil pode editar produtos." };
  if (!tem) return { ok: true, gravadas: { tem, lista: anteriores.lista } };

  const fotosQueFicaram = new Set(fotosDasVariaveis(finais));
  const sairam = fotosDasVariaveis(anteriores.lista).filter((caminho) => !fotosQueFicaram.has(caminho));
  const gravadas = { tem, lista: finais };
  if (sairam.length && (await arquivos.remove(sairam)).error) {
    return { ok: true, gravadas, aviso: "As variáveis foram salvas, mas uma foto retirada continua guardada." };
  }
  return { ok: true, gravadas };
}
