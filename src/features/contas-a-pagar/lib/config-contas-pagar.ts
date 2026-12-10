/**
 * Contas a Pagar, P2 (10/12/2026): regras puras da tela Configurações → Contas a Pagar
 * (contas bancárias de pagamento e categorias). Quem grava e decide é o banco
 * (cp_conta_bancaria_salvar e cp_categoria_salvar, migration 20261210c); aqui só rótulos,
 * validação do formulário e a montagem da árvore de categorias.
 */

export const USOS_CONTA: Array<{ valor: string; rotulo: string }> = [
  { valor: "BOLETOS_DDA", rotulo: "Boletos / DDA" },
  { valor: "FOLHA", rotulo: "Folha" },
  { valor: "CONTRATOS_SERVICOS", rotulo: "Contratos e serviços" },
  { valor: "IMPOSTOS", rotulo: "Impostos" },
  { valor: "TRANSFERENCIAS", rotulo: "Transferências" },
  { valor: "OUTROS", rotulo: "Outros" }
];

export const TIPOS_CATEGORIA: Array<{ valor: string; rotulo: string }> = [
  { valor: "OPERACIONAL", rotulo: "Despesa operacional" },
  { valor: "IMPOSTOS_ENCARGOS", rotulo: "Impostos e encargos" },
  { valor: "PESSOAL", rotulo: "Pessoal" },
  { valor: "INVESTIMENTO_IMOBILIZADO", rotulo: "Investimento e imobilizado" },
  { valor: "FINANCEIRA", rotulo: "Financeira" },
  { valor: "OUTRA", rotulo: "Outra" }
];

export function rotuloUso(valor: string): string {
  return USOS_CONTA.find((u) => u.valor === valor)?.rotulo ?? valor;
}

export function rotuloTipoCategoria(valor: string): string {
  return TIPOS_CATEGORIA.find((t) => t.valor === valor)?.rotulo ?? valor;
}

export type ContaBancaria = {
  id: number;
  empresa_id: number;
  banco_codigo: string | null;
  banco_nome: string;
  agencia: string | null;
  conta: string | null;
  apelido: string;
  usos: string[];
  ativa: boolean;
  saldo_inicial: number | null;
  saldo_inicial_data: string | null;
  observacoes: string | null;
};

export type ContaBancariaForm = {
  empresa_id: string;
  banco_codigo: string;
  banco_nome: string;
  agencia: string;
  conta: string;
  apelido: string;
  usos: string[];
  ativa: boolean;
  /** Texto como digitado ("1.234,56"); vai ao banco como "1234.56". */
  saldo_inicial: string;
  saldo_inicial_data: string;
  observacoes: string;
};

export function contaVazia(): ContaBancariaForm {
  return {
    empresa_id: "",
    banco_codigo: "",
    banco_nome: "",
    agencia: "",
    conta: "",
    apelido: "",
    usos: [],
    ativa: true,
    saldo_inicial: "",
    saldo_inicial_data: "",
    observacoes: ""
  };
}

export function contaParaForm(c: ContaBancaria): ContaBancariaForm {
  return {
    empresa_id: String(c.empresa_id),
    banco_codigo: c.banco_codigo ?? "",
    banco_nome: c.banco_nome,
    agencia: c.agencia ?? "",
    conta: c.conta ?? "",
    apelido: c.apelido,
    usos: [...c.usos],
    ativa: c.ativa,
    saldo_inicial: c.saldo_inicial === null ? "" : String(c.saldo_inicial).replace(".", ","),
    saldo_inicial_data: c.saldo_inicial_data ?? "",
    observacoes: c.observacoes ?? ""
  };
}

/** "1.234,56" -> "1234.56"; vazio -> ""; texto que não é número -> null. */
export function saldoParaBanco(texto: string): string | null {
  const limpo = texto.trim().replace(/\s/g, "");
  if (limpo === "") return "";
  const normal = limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo;
  return /^-?\d+(\.\d{1,2})?$/.test(normal) ? normal : null;
}

export function validarConta(f: ContaBancariaForm): string | null {
  if (!f.empresa_id) return "Escolha a empresa da conta.";
  if (!f.banco_nome.trim()) return "Informe o banco.";
  if (!f.apelido.trim()) return "Informe o apelido da conta.";
  const saldo = saldoParaBanco(f.saldo_inicial);
  if (saldo === null) return "Saldo inicial inválido. Use números, por exemplo 1.234,56.";
  if ((saldo === "") !== (f.saldo_inicial_data.trim() === "")) {
    return "Informe o saldo inicial e a data do saldo juntos (ou deixe os dois em branco).";
  }
  return null;
}

export function contaParaBanco(f: ContaBancariaForm) {
  return {
    empresa_id: Number(f.empresa_id),
    banco_codigo: f.banco_codigo,
    banco_nome: f.banco_nome,
    agencia: f.agencia,
    conta: f.conta,
    apelido: f.apelido,
    usos: f.usos,
    ativa: f.ativa,
    saldo_inicial: saldoParaBanco(f.saldo_inicial) ?? "",
    saldo_inicial_data: f.saldo_inicial_data,
    observacoes: f.observacoes
  };
}

export type Categoria = {
  id: number;
  pai_id: number | null;
  codigo: string | null;
  nome: string;
  tipo: string;
  ativa: boolean;
  observacoes: string | null;
};

export type CategoriaNaArvore = Categoria & { nivel: number; caminho: string };

/**
 * Lista em ordem de árvore (mãe e logo abaixo as filhas), com nível e caminho
 * ("Despesas > Energia > Luz"). Ordena irmãs por código e nome. Categoria cuja mãe
 * não veio na lista entra na raiz, para nunca sumir da tela.
 */
export function montarArvore(categorias: Categoria[]): CategoriaNaArvore[] {
  const ids = new Set(categorias.map((c) => c.id));
  const filhos = new Map<number | null, Categoria[]>();
  for (const c of categorias) {
    const pai = c.pai_id !== null && ids.has(c.pai_id) ? c.pai_id : null;
    filhos.set(pai, [...(filhos.get(pai) ?? []), c]);
  }
  const ordenar = (lista: Categoria[]) =>
    [...lista].sort(
      (a, b) =>
        (a.codigo ?? "").localeCompare(b.codigo ?? "", "pt-BR", { numeric: true }) ||
        a.nome.localeCompare(b.nome, "pt-BR")
    );
  const saida: CategoriaNaArvore[] = [];
  const visitados = new Set<number>();
  const descer = (pai: number | null, nivel: number, caminho: string) => {
    for (const c of ordenar(filhos.get(pai) ?? [])) {
      if (visitados.has(c.id)) continue;
      visitados.add(c.id);
      const meu = caminho ? `${caminho} > ${c.nome}` : c.nome;
      saida.push({ ...c, nivel, caminho: meu });
      descer(c.id, nivel + 1, meu);
    }
  };
  descer(null, 0, "");
  return saida;
}

/** Ids que não podem ser escolhidos como mãe de `id`: ela mesma e as descendentes. */
export function idsProibidosComoMae(categorias: Categoria[], id: number | null): Set<number> {
  const proibidos = new Set<number>();
  if (id === null) return proibidos;
  proibidos.add(id);
  let mudou = true;
  while (mudou) {
    mudou = false;
    for (const c of categorias) {
      if (c.pai_id !== null && proibidos.has(c.pai_id) && !proibidos.has(c.id)) {
        proibidos.add(c.id);
        mudou = true;
      }
    }
  }
  return proibidos;
}

export function mensagemErroConfig(erro: { code?: string; message?: string } | null | undefined): string {
  const msg = erro?.message ?? "";
  if (erro?.code === "42501" || msg.startsWith("PERM:")) return "Sem permissão: só o ADM do Contas a Pagar altera esta tela.";
  if (msg.startsWith("AUTH:")) return "Sessão expirada. Entre de novo no sistema.";
  if (erro?.code === "23514") return "Valor fora da lista permitida. Confira os campos.";
  return msg || "Não foi possível salvar. Tente de novo.";
}
