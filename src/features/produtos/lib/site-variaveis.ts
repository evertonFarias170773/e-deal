/**
 * ACESSORIOS FIXOS DO SITE (01/12/2026; sentido novo em 02/12). Regras puras, sem banco.
 *
 * Com Sim, as opcoes marcadas ja vem no produto do site (montagem fixa), somadas ao
 * preco e ao peso; com Nao, o cliente escolhe entre as variacoes do Cadastro.
 * O site guarda so quais opcoes do produto vao para ele, com foto e ordem. Nome,
 * grupo, preco, peso e a regra do grupo sao sempre os das Variacoes do Vibe, as
 * mesmas que o orcamento oferece.
 */

/** Opcao ativa de um grupo ligado ao produto, como o orcamento a oferece. */
export type OpcaoDoVibe = { id: number; nome: string; extra: number; pesoG: number };

export type GrupoDoVibe = { idVariacao: number; nome: string; obrigatorio: boolean; multiplo: boolean; opcoes: OpcaoDoVibe[] };

export type OpcaoNoSite = {
  idOpcao: number;
  /** Caminho gravado no bucket. */
  foto: string | null;
  /** Foto escolhida e ainda nao enviada. */
  arquivo: File | null;
};

/** Pode ter opcao que o orcamento nao oferece mais: fica guardada e nao vai para o site. */
export type VariaveisDoSite = { tem: boolean; lista: OpcaoNoSite[] };

export const semVariaveis = (): VariaveisDoSite => ({ tem: false, lista: [] });

/** As opcoes do grupo que estao no site, na ordem do site. */
export function opcoesDoGrupoNoSite(lista: readonly OpcaoNoSite[], grupo: GrupoDoVibe): { opcao: OpcaoDoVibe; noSite: OpcaoNoSite }[] {
  return lista.flatMap((noSite) => {
    const opcao = grupo.opcoes.find((item) => item.id === noSite.idOpcao);
    return opcao ? [{ opcao, noSite }] : [];
  });
}

export function alternarOpcao(lista: readonly OpcaoNoSite[], idOpcao: number): OpcaoNoSite[] {
  return lista.some((item) => item.idOpcao === idOpcao)
    ? lista.filter((item) => item.idOpcao !== idOpcao)
    : [...lista, { idOpcao, foto: null, arquivo: null }];
}

/**
 * Marcar na montagem fixa: em grupo de escolha unica, marcar outra opcao troca a
 * marcada; em multipla escolha, soma. Desmarcar e sempre so tirar.
 */
export function marcarOpcao(lista: readonly OpcaoNoSite[], grupo: GrupoDoVibe, idOpcao: number): OpcaoNoSite[] {
  if (grupo.multiplo || lista.some((item) => item.idOpcao === idOpcao)) return alternarOpcao(lista, idOpcao);
  const doGrupo = new Set(grupo.opcoes.map((opcao) => opcao.id));
  return [...lista.filter((item) => !doGrupo.has(item.idOpcao)), { idOpcao, foto: null, arquivo: null }];
}

/** Troca a opcao de lugar com a vizinha do mesmo grupo. */
export function moverOpcao(lista: readonly OpcaoNoSite[], grupo: GrupoDoVibe, idOpcao: number, passo: 1 | -1): OpcaoNoSite[] {
  const doGrupo = opcoesDoGrupoNoSite(lista, grupo).map((item) => item.noSite);
  const atual = doGrupo.find((item) => item.idOpcao === idOpcao);
  const vizinha = atual && doGrupo[doGrupo.indexOf(atual) + passo];
  if (!atual || !vizinha) return [...lista];
  return lista.map((item) => (item === atual ? vizinha : item === vizinha ? atual : item));
}

/** O que impede de salvar. Com "Não", a lista nao e gravada nem conferida. */
export function errosDasVariaveis({ tem, lista }: VariaveisDoSite, grupos: readonly GrupoDoVibe[]): string[] {
  if (!tem) return [];
  if (!grupos.some((grupo) => opcoesDoGrupoNoSite(lista, grupo).length)) {
    return ["Marque ao menos uma opção para o site, ou marque Não."];
  }
  return grupos.flatMap((grupo) => {
    const marcadas = opcoesDoGrupoNoSite(lista, grupo).length;
    if (grupo.obrigatorio && !marcadas) return [`${grupo.nome} é obrigatório: marque ao menos uma opção para o site.`];
    if (!grupo.multiplo && marcadas > 1) return [`${grupo.nome} é de escolha única: deixe só uma opção marcada.`];
    return [];
  });
}

export type RegraDoGrupo = { id_variacao: number; is_obrigatorio: boolean; is_multiplo: boolean };

/** Os grupos em que Obrigatorio ou Multipla escolha mudou na aba Site. */
export function regrasMudadas(grupos: readonly GrupoDoVibe[], gravados: readonly GrupoDoVibe[]): RegraDoGrupo[] {
  return grupos
    .filter((grupo) => {
      const antes = gravados.find((item) => item.idVariacao === grupo.idVariacao);
      return antes && (antes.obrigatorio !== grupo.obrigatorio || antes.multiplo !== grupo.multiplo);
    })
    .map((grupo) => ({ id_variacao: grupo.idVariacao, is_obrigatorio: grupo.obrigatorio, is_multiplo: grupo.multiplo }));
}

/** Poe as regras novas sobre os vinculos. Vinculo nenhum entra ou sai. */
export function aplicarRegras<T extends RegraDoGrupo>(vinculos: readonly T[], regras: readonly RegraDoGrupo[]): T[] {
  return vinculos.map((vinculo) => {
    const regra = regras.find((item) => item.id_variacao === vinculo.id_variacao);
    return regra ? { ...vinculo, is_obrigatorio: regra.is_obrigatorio, is_multiplo: regra.is_multiplo } : vinculo;
  });
}

export function fotosDasVariaveis(lista: readonly OpcaoNoSite[]): string[] {
  return lista.flatMap((item) => (item.foto ? [item.foto] : []));
}

const EXTENSOES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** `produtos/3011/site/variaveis/<id da opcao>-<instante>.jpg` */
export function caminhoDaFotoDaVariavel(idProduto: number, idOpcao: number, tipo: string, instante: number): string {
  return `produtos/${idProduto}/site/variaveis/${idOpcao}-${instante}.${EXTENSOES[tipo] ?? "jpg"}`;
}
