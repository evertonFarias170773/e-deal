/**
 * O retorno da publica.cnpj.ws, traduzido UMA vez para a casa.
 *
 * POR QUE ESTE ARQUIVO EXISTE (17/09/2026)
 *   Duas rotas consultam o MESMO serviço e liam o mesmo JSON com códigos
 *   diferentes: `/api/cadastros/consultar-documento` já devolvia o endereço
 *   campo a campo e a Inscrição Estadual ativa, enquanto `/api/verificacao`
 *   (ramo CNPJ) só devolvia o endereço concatenado numa string e jogava a IE
 *   fora, embora tivesse os dois em mãos. Em vez de copiar o mapeamento uma
 *   terceira vez, ele passa a morar aqui e as duas rotas o importam.
 *
 * NADA MUDA PARA QUEM JÁ USAVA
 *   As funções abaixo são as de `consultar-documento`, movidas sem alteração
 *   de comportamento (a escolha da IE mudou depois, em 23/12/2026): mesmo `tipo_logradouro + logradouro`
 *   e mesmo CEP só com dígitos. O que a rota de verificação devolvia continua
 *   sendo devolvido; ela apenas passa a devolver TAMBÉM o que já tinha.
 */

import { normalizeDocumentDigits } from "@/features/cadastros/utils/documento";
import type { CodigoTipoContribuinte } from "@/lib/fiscal/tipo-contribuinte";

export type CnpjWsInscricaoEstadual = {
  ativo?: boolean;
  situacao?: string;
  inscricao_estadual?: string;
  /** Estado que emitiu a inscrição. Uma empresa tem uma IE por estado em que atua. */
  estado?: { sigla?: string };
};

export type CnpjWsEstabelecimento = {
  cnpj?: string;
  nome_fantasia?: string;
  data_inicio_atividade?: string;
  email?: string;
  ddd1?: string;
  telefone1?: string;
  cep?: string;
  tipo_logradouro?: string;
  logradouro?: string;
  numero?: string;
  complemento?: string;
  bairro?: string;
  cidade?: { nome?: string };
  estado?: { sigla?: string };
  inscricoes_estaduais?: CnpjWsInscricaoEstadual[];
};

export type CnpjWsResposta = {
  razao_social?: string;
  estabelecimento?: CnpjWsEstabelecimento;
};

/** Endereço do estabelecimento, campo a campo — do jeito que o formulário pede. */
export type EnderecoDoEstabelecimento = {
  cep: string;
  endereco: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidade: string;
  uf: string;
};

function toText(value: unknown) {
  if (value === null || value === undefined) {
    return "";
  }

  return String(value).trim();
}

/**
 * Texto da Receita sem espaços repetidos nem nas pontas (23/12/2026, caso
 * 26790). Vale para nome, fantasia, rua, número, complemento, bairro e cidade, em
 * toda consulta de CNPJ: se só o banco fosse arrumado, a próxima consulta traria
 * os espaços de volta. A Receita preenche o complemento com colunas de espaços
 * ("ANDAR 9            EDIF  JATOBA"), e eles contavam no limite de 60 da NF-e.
 */
export function textoDaReceita(value: unknown) {
  return toText(value).replace(/\s+/g, " ");
}

export function mountLogradouro(tipoLogradouro: string, logradouro: string) {
  const parts = [textoDaReceita(tipoLogradouro), textoDaReceita(logradouro)].filter(Boolean);
  return parts.join(" ");
}

/**
 * A IE ativa do MESMO ESTADO do endereço consultado; sem ela, vazio.
 *
 * Até 23/12/2026 valia a primeira ativa da lista, de qualquer estado: a Azul
 * (70362, Barueri/SP) recebia a do Maranhão e a NF-e caía em 544. É a única
 * escolha de IE do Vibe: cadastro novo, reconsulta, sócio pagador, recebedor,
 * cadastro online, site e Contas a Pagar passam por aqui.
 */
export function findInscricaoEstadualAtiva(
  inscricoes: CnpjWsInscricaoEstadual[] | undefined,
  ufDoEndereco: string | undefined
) {
  const uf = toText(ufDoEndereco).toUpperCase();
  if (!Array.isArray(inscricoes) || !uf) {
    return "";
  }

  const found = inscricoes.find((item) => {
    if (toText(item?.estado?.sigla).toUpperCase() !== uf) {
      return false;
    }

    if (item?.ativo === true) {
      return true;
    }

    return toText(item?.situacao).toLowerCase() === "ativa";
  });

  return toText(found?.inscricao_estadual);
}

export function mapearEnderecoDoEstabelecimento(
  estabelecimento: CnpjWsEstabelecimento | undefined
): EnderecoDoEstabelecimento {
  const dados = estabelecimento ?? {};

  return {
    cep: normalizeDocumentDigits(toText(dados.cep)),
    endereco: mountLogradouro(toText(dados.tipo_logradouro), toText(dados.logradouro)),
    numero: textoDaReceita(dados.numero),
    complemento: textoDaReceita(dados.complemento),
    bairro: textoDaReceita(dados.bairro),
    cidade: textoDaReceita(dados.cidade?.nome),
    uf: toText(dados.estado?.sigla).toUpperCase()
  };
}

/**
 * Código da SEFAZ desde 25/08/2026, o mesmo vocabulário da NF. Com inscrição
 * estadual ativa na Receita o CNPJ é contribuinte de ICMS (1); sem ela a
 * consulta não tem como distinguir isento (2) de não contribuinte (9), e o
 * padrão seguro é o 9 — declarar contribuinte quem não é custa rejeição.
 */
export function tipoContribuintePelaInscricao(insEstadual: string): CodigoTipoContribuinte {
  return insEstadual ? "1" : "9";
}

/**
 * URL e header da consulta de CNPJ, num lugar só (18/11/2026).
 *
 * A diretoria contratou a API Comercial da cnpj.ws: com o token em
 * `WS_NOVA_KEY` (variável só do servidor, nunca NEXT_PUBLIC), a consulta sai
 * por `comercial.cnpj.ws` com o header `x_api_token`. O JSON é o mesmo da
 * pública (conferido em 18/11: a comercial só acrescenta campos).
 *
 * Sem token configurado, continua na pública, como antes, e registra um aviso
 * no log. O token nunca vai para o log, para o retorno nem para o navegador.
 */
export type RequisicaoCnpjWs = {
  url: string;
  headers: Record<string, string> | undefined;
  origem: "comercial" | "publica";
};

export function requisicaoCnpjWs(digitos: string, contexto: string): RequisicaoCnpjWs {
  const token = String(process.env.WS_NOVA_KEY ?? "").trim();
  if (token) {
    return {
      url: `https://comercial.cnpj.ws/cnpj/${digitos}`,
      headers: { x_api_token: token },
      origem: "comercial"
    };
  }
  console.warn(`[cnpj-ws][${contexto}] WS_NOVA_KEY ausente: consulta pela publica.cnpj.ws (sem plano, 3 por minuto).`);
  return { url: `https://publica.cnpj.ws/cnpj/${digitos}`, headers: undefined, origem: "publica" };
}

/** Uma linha no log por consulta: por onde saiu, status e tempo. Sem CNPJ e sem token. */
export function registrarConsultaCnpjWs(
  contexto: string,
  requisicao: RequisicaoCnpjWs,
  resultado: { ok: boolean; status?: number },
  inicio: number
) {
  const status = resultado.ok ? 200 : (resultado.status ?? "sem resposta HTTP");
  const linha = `[cnpj-ws][${contexto}] ${requisicao.origem}.cnpj.ws status=${status} tempo=${Date.now() - inicio}ms`;
  if (resultado.ok) console.info(linha);
  else console.warn(linha);
}
