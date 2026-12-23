/**
 * FRETE MANUAL COM RASTREIO (20/12/2026, decisão do Everton).
 *
 * Em CIF, o frete que não vem de card automático entra pelo botão "Frete
 * manual" da aba Fretes, com um formulário: transportadora do cadastro,
 * serviço, valor cobrado, prazo e peso considerado; com quem falou na
 * transportadora e o número da cotação (ou "sem número" com o motivo); anexo e
 * observação opcionais. O Salvar da proposta grava o lançamento em
 * `fretes_manuais` (autor e hora saem do banco) e a linha escolhida de
 * `cotacao_frete` aponta para ele por `id_frete_manual`.
 *
 * O peso considerado é o peso COTADO do frete manual: vai para
 * `cotacao_frete.peso`, e a trava de frete desatualizado (frete-desatualizado.ts)
 * compara com ele, como num card automático.
 *
 * Funções puras: rodam no navegador, no saveProposta e no teste do Node.
 */
import type { DadosFreteManual, PropostaFrete } from "@/features/orcamentos/types";

export const MENSAGENS_FRETE_MANUAL = {
  transportadora: "Escolha a transportadora do cadastro.",
  servico: "Informe o serviço ou a descrição do frete.",
  valor: "Informe o valor cobrado (pode ser R$ 0,00).",
  prazo: "Informe o prazo.",
  peso: "Informe o peso considerado na cotação, em gramas, maior que zero.",
  contato: "Informe com quem você falou na transportadora.",
  numero: "Informe o número da cotação. Se a transportadora não deu número, marque \"Sem número\" e escreva o motivo.",
  motivo: "Escreva por que a cotação não tem número."
} as const;

const texto = (v: unknown) => String(v ?? "").trim();

/**
 * O que falta no lançamento, na ordem do formulário. `null` = pode gravar.
 * A mesma regra está nos CHECKs de `fretes_manuais`: o banco recusa o que
 * escapar daqui.
 */
export function validarFreteManual(d: Partial<DadosFreteManual> & { semNumero?: boolean }): string | null {
  if (!Number.isInteger(Number(d.idTransportadora)) || Number(d.idTransportadora) <= 0 || !texto(d.transportadoraNome)) {
    return MENSAGENS_FRETE_MANUAL.transportadora;
  }
  if (!texto(d.servico)) return MENSAGENS_FRETE_MANUAL.servico;
  const valor = Number(d.valor);
  if (d.valor === null || d.valor === undefined || !Number.isFinite(valor) || valor < 0) return MENSAGENS_FRETE_MANUAL.valor;
  if (!texto(d.prazo)) return MENSAGENS_FRETE_MANUAL.prazo;
  const peso = Number(d.pesoConsiderado);
  if (!Number.isFinite(peso) || peso <= 0) return MENSAGENS_FRETE_MANUAL.peso;
  if (!texto(d.contato)) return MENSAGENS_FRETE_MANUAL.contato;
  const semNumero = d.semNumero === true || (!texto(d.numeroCotacao) && texto(d.semNumeroMotivo) !== "");
  if (semNumero) {
    if (!texto(d.semNumeroMotivo)) return MENSAGENS_FRETE_MANUAL.motivo;
  } else if (!texto(d.numeroCotacao)) {
    return MENSAGENS_FRETE_MANUAL.numero;
  }
  return null;
}

/** Normaliza o que o formulário mandou: com "sem número", o número sai; sem, o motivo sai. */
export function normalizarFreteManual(d: DadosFreteManual & { semNumero?: boolean }): DadosFreteManual {
  const semNumero = d.semNumero === true || (!texto(d.numeroCotacao) && texto(d.semNumeroMotivo) !== "");
  return {
    ...(d.id ? { id: d.id } : {}),
    idTransportadora: Number(d.idTransportadora),
    transportadoraNome: texto(d.transportadoraNome),
    servico: texto(d.servico),
    valor: Math.round(Number(d.valor) * 100) / 100,
    prazo: texto(d.prazo),
    pesoConsiderado: Math.round(Number(d.pesoConsiderado) * 100) / 100,
    contato: texto(d.contato),
    numeroCotacao: semNumero ? null : texto(d.numeroCotacao),
    semNumeroMotivo: semNumero ? texto(d.semNumeroMotivo) : null,
    anexoCaminho: d.anexoCaminho || null,
    anexoNome: d.anexoCaminho ? d.anexoNome || "anexo" : null,
    observacao: texto(d.observacao) || null,
    ...(d.lancadoPorNome !== undefined ? { lancadoPorNome: d.lancadoPorNome } : {}),
    ...(d.lancadoEm !== undefined ? { lancadoEm: d.lancadoEm } : {})
  };
}

/**
 * O card do frete manual. Mesmo registro que o dropdown criava (`manual_<ts>`,
 * "Cadastro manual", origem MANUAL), que a recotação preserva como manual; o
 * peso do card é o peso considerado, e o CEP, o da entrega no lançamento.
 */
export function cardDoFreteManual(dados: DadosFreteManual, idInt: number, agora: number = Date.now(), cepCotado: string | null = null): PropostaFrete {
  return {
    id: `manual_${agora}`,
    id_int: Number(idInt) || 0,
    transportadora: dados.transportadoraNome,
    servico: dados.servico,
    valor: dados.valor,
    prazo: dados.prazo,
    observacao: "Cadastro manual",
    escolhido: true,
    pesoUsado: dados.pesoConsiderado,
    origem: "MANUAL",
    ...(cepCotado ? { cepCotado } : {}),
    freteManual: dados
  };
}

/** Linha de `fretes_manuais` (o que vem do banco, embutido na cotação) → dados do card. */
export type LinhaFreteManual = {
  id: number;
  id_transportadora: number;
  transportadora_nome: string;
  servico: string;
  valor: number | string;
  prazo: string;
  peso_considerado: number | string;
  contato: string;
  numero_cotacao: string | null;
  sem_numero_motivo: string | null;
  anexo_caminho: string | null;
  anexo_nome: string | null;
  observacao: string | null;
  lancado_por_nome: string | null;
  lancado_em: string | null;
};

export function dadosDaLinhaFreteManual(l: LinhaFreteManual): DadosFreteManual {
  return {
    id: Number(l.id),
    idTransportadora: Number(l.id_transportadora),
    transportadoraNome: l.transportadora_nome,
    servico: l.servico,
    valor: Number(l.valor),
    prazo: l.prazo,
    pesoConsiderado: Number(l.peso_considerado),
    contato: l.contato,
    numeroCotacao: l.numero_cotacao,
    semNumeroMotivo: l.sem_numero_motivo,
    anexoCaminho: l.anexo_caminho,
    anexoNome: l.anexo_nome,
    observacao: l.observacao,
    lancadoPorNome: l.lancado_por_nome,
    lancadoEm: l.lancado_em
  };
}

/** O INSERT em `fretes_manuais`. Autor e hora não vão: o gatilho do banco põe. */
export function linhaParaGravarFreteManual(d: DadosFreteManual, idInt: number) {
  return {
    id_int: idInt,
    id_transportadora: d.idTransportadora,
    transportadora_nome: d.transportadoraNome,
    servico: d.servico,
    valor: d.valor,
    prazo: d.prazo,
    peso_considerado: d.pesoConsiderado,
    contato: d.contato,
    numero_cotacao: d.numeroCotacao,
    sem_numero_motivo: d.semNumeroMotivo,
    anexo_caminho: d.anexoCaminho,
    anexo_nome: d.anexoNome,
    observacao: d.observacao
  };
}

/** "Nº 12345" ou "Sem número: motivo", como o card e o relatório mostram. */
export function textoNumeroCotacao(d: Pick<DadosFreteManual, "numeroCotacao" | "semNumeroMotivo">): string {
  if (texto(d.numeroCotacao)) return `Nº ${texto(d.numeroCotacao)}`;
  return `Sem número: ${texto(d.semNumeroMotivo) || "motivo não informado"}`;
}

/** Bucket privado do anexo (migration 20261220a). */
export const BUCKET_ANEXO_FRETE_MANUAL = "fretes-manuais-anexos";
export const ANEXO_FRETE_MANUAL_MAX_BYTES = 10 * 1024 * 1024;
/** Print, PDF ou e-mail. A extensão do caminho sai daqui. */
export const TIPOS_ANEXO_FRETE_MANUAL: Record<string, string> = {
  "application/pdf": "pdf",
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "message/rfc822": "eml",
  "application/vnd.ms-outlook": "msg"
};

/** Tipo do arquivo: o do navegador, ou pela extensão (.eml e .msg costumam vir sem tipo). */
export function tipoDoAnexo(nome: string, tipoDoNavegador: string): string | null {
  if (TIPOS_ANEXO_FRETE_MANUAL[tipoDoNavegador]) return tipoDoNavegador;
  const ext = nome.toLowerCase().split(".").pop() ?? "";
  const achado = Object.entries(TIPOS_ANEXO_FRETE_MANUAL).find(([, e]) => e === ext || (ext === "jpeg" && e === "jpg"));
  return achado ? achado[0] : null;
}
