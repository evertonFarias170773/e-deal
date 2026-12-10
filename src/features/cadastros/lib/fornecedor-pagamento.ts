/**
 * Contas a Pagar, P1 (10/12/2026): dados de pagamento do cadastro com categoria Fornecedor.
 *
 * Regras puras do quadro "Dados de pagamento do fornecedor" (cadastro e ficha). Quem grava e
 * decide a situacao dos dados bancarios e o banco (RPCs cp_fornecedor_*, migration
 * 20261209d_cp_fornecedores); aqui so se le a resposta, valida o formulario e monta o
 * "antes e depois" que o ADM confere.
 */

export type StatusDadosBancarios = "SEM_DADOS" | "PENDENTE" | "CONFIRMADO";

/**
 * Decisao do Everton (10/12/2026): no Contas a Pagar, fornecedor e qualquer cadastro com dados de
 * pagamento. O quadro aparece em Fornecedor e em Transportadora; a transportadora NAO troca de
 * categoria (frete, Despachar e NF-e dependem dela). Cliente comum, nao. O banco aplica a mesma
 * lista (cp_fornecedor_salvar e cp_fornecedor_bloquear, migration 20261210a).
 */
export const CATEGORIAS_COM_DADOS_DE_PAGAMENTO = ["FORNECEDOR", "TRANSPORTADORA"] as const;

export function categoriaRecebePagamento(categoria: string | null | undefined): boolean {
  return (CATEGORIAS_COM_DADOS_DE_PAGAMENTO as readonly string[]).includes(categoria ?? "");
}

export const CAMPOS_BANCARIOS = [
  "banco_codigo",
  "banco_nome",
  "agencia",
  "conta",
  "conta_tipo",
  "titular_nome",
  "titular_documento",
  "pix_tipo",
  "pix_chave"
] as const;

export type CampoBancario = (typeof CAMPOS_BANCARIOS)[number];

export type FornecedorPagamentoForm = Record<CampoBancario, string> & {
  forma_pagamento_padrao: string;
  condicoes_comerciais: string;
  produtos_fornecidos: string;
  observacoes: string;
};

export type FornecedorPagamentoEstado = {
  /** Categoria GRAVADA no banco (nao a do formulario ainda nao salvo). */
  categoria: string;
  existe: boolean;
  form: FornecedorPagamentoForm;
  status: StatusDadosBancarios;
  /** Ultimos dados confirmados, presentes so enquanto a troca esta pendente. */
  anteriores: Record<CampoBancario, string> | null;
  alteradoPorNome: string;
  alteradoEm: string;
  confirmadoPorNome: string;
  confirmadoEm: string;
  recusadoPorNome: string;
  recusadoEm: string;
  recusaMotivo: string;
  bloqueado: boolean;
  bloqueioMotivo: string;
  bloqueadoPorNome: string;
  bloqueadoEm: string;
};

export const FORMAS_PAGAMENTO: Array<{ valor: string; rotulo: string }> = [
  { valor: "BOLETO", rotulo: "Boleto" },
  { valor: "PIX", rotulo: "PIX" },
  { valor: "TRANSFERENCIA", rotulo: "Transferência" },
  { valor: "DEBITO_AUTOMATICO", rotulo: "Débito automático" },
  { valor: "CARTAO_CREDITO", rotulo: "Cartão de crédito" },
  { valor: "DINHEIRO", rotulo: "Dinheiro" }
];

export const TIPOS_CONTA: Array<{ valor: string; rotulo: string }> = [
  { valor: "CORRENTE", rotulo: "Corrente" },
  { valor: "POUPANCA", rotulo: "Poupança" },
  { valor: "PAGAMENTO", rotulo: "Pagamento" }
];

export const TIPOS_PIX: Array<{ valor: string; rotulo: string }> = [
  { valor: "CNPJ", rotulo: "CNPJ" },
  { valor: "CPF", rotulo: "CPF" },
  { valor: "EMAIL", rotulo: "E-mail" },
  { valor: "TELEFONE", rotulo: "Telefone" },
  { valor: "ALEATORIA", rotulo: "Chave aleatória" }
];

export const ROTULO_CAMPO_BANCARIO: Record<CampoBancario, string> = {
  banco_codigo: "Código do banco",
  banco_nome: "Banco",
  agencia: "Agência",
  conta: "Conta",
  conta_tipo: "Tipo de conta",
  titular_nome: "Titular",
  titular_documento: "CPF/CNPJ do titular",
  pix_tipo: "Tipo de chave PIX",
  pix_chave: "Chave PIX"
};

export function formularioVazio(): FornecedorPagamentoForm {
  return {
    forma_pagamento_padrao: "",
    condicoes_comerciais: "",
    produtos_fornecidos: "",
    observacoes: "",
    banco_codigo: "",
    banco_nome: "",
    agencia: "",
    conta: "",
    conta_tipo: "",
    titular_nome: "",
    titular_documento: "",
    pix_tipo: "",
    pix_chave: ""
  };
}

function texto(valor: unknown): string {
  return typeof valor === "string" ? valor : valor === null || valor === undefined ? "" : String(valor);
}

function lerStatus(valor: unknown): StatusDadosBancarios {
  return valor === "PENDENTE" || valor === "CONFIRMADO" ? valor : "SEM_DADOS";
}

/** Le o jsonb devolvido por cp_fornecedor_obter / salvar / confirmar / recusar / bloquear. */
export function lerRespostaFornecedor(resposta: unknown): FornecedorPagamentoEstado {
  const raiz = (resposta && typeof resposta === "object" ? resposta : {}) as Record<string, unknown>;
  const f = (raiz.fornecedor && typeof raiz.fornecedor === "object" ? raiz.fornecedor : null) as
    | Record<string, unknown>
    | null;

  const form = formularioVazio();
  if (f) {
    for (const chave of Object.keys(form) as Array<keyof FornecedorPagamentoForm>) {
      form[chave] = texto(f[chave]);
    }
  }

  let anteriores: Record<CampoBancario, string> | null = null;
  const brutoAnteriores = f?.dados_bancarios_anteriores;
  if (brutoAnteriores && typeof brutoAnteriores === "object") {
    const origem = brutoAnteriores as Record<string, unknown>;
    anteriores = Object.fromEntries(CAMPOS_BANCARIOS.map((c) => [c, texto(origem[c])])) as Record<
      CampoBancario,
      string
    >;
  }

  return {
    categoria: texto(raiz.categoria),
    existe: f !== null,
    form,
    status: lerStatus(f?.dados_bancarios_status),
    anteriores,
    alteradoPorNome: texto(raiz.alterado_por_nome),
    alteradoEm: texto(f?.dados_bancarios_alterado_em),
    confirmadoPorNome: texto(raiz.confirmado_por_nome),
    confirmadoEm: texto(f?.dados_bancarios_confirmado_em),
    recusadoPorNome: texto(raiz.recusado_por_nome),
    recusadoEm: texto(f?.dados_bancarios_recusado_em),
    recusaMotivo: texto(f?.dados_bancarios_recusa_motivo),
    bloqueado: f?.bloqueado === true,
    bloqueioMotivo: texto(f?.bloqueio_motivo),
    bloqueadoPorNome: texto(raiz.bloqueado_por_nome),
    bloqueadoEm: texto(f?.bloqueado_em)
  };
}

/** Mesma normalizacao do banco, para comparar o que a tela vai mandar com o que esta gravado. */
export function normalizarCampoBancario(campo: CampoBancario, valor: string): string {
  const limpo = valor.trim();
  if (campo === "titular_documento") return limpo.replace(/\D/g, "");
  if (campo === "conta_tipo" || campo === "pix_tipo") return limpo.toUpperCase();
  return limpo;
}

export function dadosBancariosMudaram(
  gravado: Record<CampoBancario, string>,
  formulario: Record<CampoBancario, string>
): boolean {
  return CAMPOS_BANCARIOS.some(
    (c) => normalizarCampoBancario(c, gravado[c] ?? "") !== normalizarCampoBancario(c, formulario[c] ?? "")
  );
}

/** Erro de validacao do formulario, ou null. O banco repete a regra do PIX. */
export function validarFornecedorPagamento(form: FornecedorPagamentoForm): string | null {
  const temTipo = form.pix_tipo.trim() !== "";
  const temChave = form.pix_chave.trim() !== "";
  if (temTipo !== temChave) {
    return "Informe o tipo e a chave PIX juntos (ou deixe os dois em branco).";
  }
  const doc = form.titular_documento.replace(/\D/g, "");
  if (doc !== "" && doc.length !== 11 && doc.length !== 14) {
    return "O CPF/CNPJ do titular precisa ter 11 ou 14 dígitos.";
  }
  return null;
}

/** Linhas "antes e depois" que o ADM confere antes de confirmar a troca. So os campos que mudaram. */
export function diferencasDadosBancarios(
  anteriores: Record<CampoBancario, string> | null,
  atuais: Record<CampoBancario, string>
): Array<{ campo: CampoBancario; rotulo: string; antes: string; depois: string }> {
  return CAMPOS_BANCARIOS.filter(
    (c) => normalizarCampoBancario(c, anteriores?.[c] ?? "") !== normalizarCampoBancario(c, atuais[c] ?? "")
  ).map((c) => ({
    campo: c,
    rotulo: ROTULO_CAMPO_BANCARIO[c],
    antes: anteriores?.[c] ?? "",
    depois: atuais[c] ?? ""
  }));
}

export function rotuloStatusDadosBancarios(status: StatusDadosBancarios): string {
  switch (status) {
    case "PENDENTE":
      return "Troca pendente: aguardando o ADM";
    case "CONFIRMADO":
      return "Dados bancários confirmados";
    default:
      return "Sem dados bancários";
  }
}

/** Texto para a tela a partir do erro do PostgREST/RPC. */
export function mensagemErroFornecedor(erro: { code?: string; message?: string } | null | undefined): string {
  const msg = erro?.message ?? "";
  if (erro?.code === "42501" || msg.startsWith("PERM:")) {
    return "Sem permissão para esta ação em Contas a Pagar.";
  }
  if (msg.startsWith("AUTH:")) {
    return "Sessão expirada. Entre de novo no sistema.";
  }
  return msg || "Não foi possível concluir a ação. Tente de novo.";
}
