import type { SupabaseClient } from "@supabase/supabase-js";
import { formatCurrency } from "@/lib/formatters/currency";
import { formatDataCivil } from "@/lib/formatters/date";
import { addDays } from "@/lib/period";
import { lerTodas, type ConsultaPaginavel } from "@/lib/supabase/ler-todas";
import { OPCOES_EMPRESA } from "../lib/opcoes";
import {
  diaDaEmissao,
  formatarDocumento,
  lerXmlNfse,
  sequenciaDoPeriodo,
  situacaoNfse,
  textoDasFaixas,
  type NotaServicoApi,
  type SequenciaNfse,
  type XmlNfse
} from "../lib/nfse";
import type {
  ArquivosDoZip,
  ColunaPdf,
  ConsultaRelatorio,
  ContextoPdf,
  LinhaRelatorio,
  ModeloPdf,
  RelatorioDef,
  ResultadoRelatorio
} from "../types";

/**
 * Notas fiscais de serviço (NFS-e) do mês — a escolha "NFS-e" do relatório Notas fiscais
 * (30/11/2026). Só leitura, sem função no banco: lê `notas_servico` com a sessão do usuário, depois
 * que a rota conferiu a permissão `relatorios.notas_fiscais`.
 *
 * Lista: NFS-e AUTORIZADAS de PRODUÇÃO de uma empresa, pelo dia da emissão (São Paulo) que a nota
 * autorizada devolveu (`payload_retorno.data_emissao`). Tomador: o enviado na nota.
 *
 * ISS: só do XML guardado (`nfe-documentos/<ref>/nfe.xml`). As colunas `valor_iss` e `iss_retido`
 * da tabela NÃO servem: são o padrão do rascunho, não o que a nota diz. Valor dos serviços e total
 * também saem do XML; sem XML, ficam os do ERP.
 *
 * Sem filtro de série: a série é da DPS, a NFS-e só tem número.
 */

const BUCKET = "nfe-documentos";
const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const SELECT =
  "id,ref,numero_nfse,status,data_cancelamento,valor_servicos,valor_liquido," +
  "data_emissao:payload_retorno->>data_emissao,tomador:payload_envio->>razao_social_tomador," +
  "cnpj_tomador:payload_envio->>cnpj_tomador,cpf_tomador:payload_envio->>cpf_tomador";

const numero = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const n = (v: number | string | null | undefined) => Number(v ?? 0);
const somar = (valores: number[]) => Math.round(valores.reduce((s, v) => s + v, 0) * 100) / 100;
const plural = (q: number, um: string, varios: string) => `${q} ${q === 1 ? um : varios}`;
const texto = (bytes: Uint8Array) => new TextDecoder().decode(bytes);

type Nota = {
  ref: string;
  numero: string;
  dia: string;
  tomador: string;
  documento: string;
  valorServicos: number;
  total: number;
  cancelada: boolean;
};

type LeituraXml = { situacao: "OK"; xml: XmlNfse } | { situacao: "AUSENTE" | "FALHA" | "DIVERGENTE" };

type Dados = {
  emitente: { razao_social: string; cnpj: string };
  empresa: string;
  /** Autorizadas e canceladas do período, por número. */
  notas: Nota[];
  semData: string[];
  outras: string[];
  sequencia: SequenciaNfse;
  temNotaNoErp: boolean;
};

const idDaEmpresa = (consulta: ConsultaRelatorio) => consulta.filtros.empresa || OPCOES_EMPRESA[0].valor;

async function consultar(
  supabase: SupabaseClient,
  consulta: ConsultaRelatorio
): Promise<{ data: unknown; error: { code?: string; message: string } | null }> {
  const idEmpresa = idDaEmpresa(consulta);
  const [empresa, leitura] = await Promise.all([
    supabase.from("empresas").select("razao_social,cnpj").eq("id", Number(idEmpresa)).maybeSingle(),
    lerTodas<NotaServicoApi>(
      () =>
        supabase
          .from("notas_servico")
          .select(SELECT)
          .eq("id_empresa", Number(idEmpresa))
          .eq("ambiente", "producao")
          .not("numero_nfse", "is", null) as unknown as ConsultaPaginavel<NotaServicoApi>,
      { chave: "id" }
    )
  ]);
  if (empresa.error) return { data: null, error: empresa.error };
  if (!empresa.data) return { data: null, error: { message: "empresa não encontrada" } };
  if (!leitura.completo) return { data: null, error: leitura.error ?? { message: "leitura incompleta das NFS-e" } };

  const { inicio, fim } = consulta;
  const notas: Nota[] = [];
  const semData: string[] = [];
  const outras: string[] = [];
  for (const linha of leitura.data) {
    const situacao = situacaoNfse(linha);
    const dia = diaDaEmissao(linha);
    const numeroNfse = String(linha.numero_nfse ?? "").trim();
    if (!dia) {
      if (situacao === "AUTORIZADA") semData.push(numeroNfse);
      continue;
    }
    if (dia < inicio || dia > fim) continue;
    if (situacao === "OUTRA") {
      outras.push(numeroNfse);
      continue;
    }
    notas.push({
      ref: String(linha.ref ?? ""),
      numero: numeroNfse,
      dia,
      tomador: String(linha.tomador ?? "").trim(),
      documento: formatarDocumento(linha.cnpj_tomador || linha.cpf_tomador),
      valorServicos: n(linha.valor_servicos),
      total: n(linha.valor_liquido),
      cancelada: situacao === "CANCELADA"
    });
  }
  notas.sort((a, b) => Number(a.numero) - Number(b.numero));

  const dados: Dados = {
    emitente: { razao_social: String(empresa.data.razao_social ?? ""), cnpj: String(empresa.data.cnpj ?? "") },
    empresa: OPCOES_EMPRESA.find((o) => o.valor === idEmpresa)?.rotulo ?? "",
    notas,
    semData,
    outras,
    sequencia: sequenciaDoPeriodo(leitura.data, inicio, fim),
    temNotaNoErp: leitura.data.length > 0
  };
  return { data: dados, error: null };
}

function avisosDaSequencia({ faixas, quantidade, anterior, seguinte, primeiraNoErp }: SequenciaNfse) {
  const avisos: string[] = [];
  if (faixas.length > 0 && anterior && seguinte) {
    avisos.push(
      `Números que faltam na sequência e não estão no ERP: ${textoDasFaixas(faixas)} (${plural(quantidade, "número", "números")}, entre a NFS-e ${anterior.numero}, de ${formatDataCivil(anterior.dia)}, e a ${seguinte.numero}, de ${formatDataCivil(seguinte.dia)}). Podem ter sido emitidas fora do Vibe: confira antes de fechar o mês.`
    );
  }
  if (primeiraNoErp) {
    avisos.push(
      `A primeira NFS-e desta empresa no ERP é a ${primeiraNoErp.numero}, de ${formatDataCivil(primeiraNoErp.dia)}. As de número menor, se houver, não estão no ERP.`
    );
  }
  return avisos;
}

function avisosDoXml(dados: Dados, leituras: LeituraXml[] | null) {
  if (dados.notas.length === 0) return [];
  if (leituras === null) return ['Não foi possível ler os XML das NFS-e: o ISS aparece como "—".'];
  const avisos: string[] = [];
  const numeros = (situacao: LeituraXml["situacao"]) =>
    dados.notas.filter((_, i) => leituras[i].situacao === situacao).map((x) => x.numero).join(", ");

  const ausentes = numeros("AUSENTE");
  if (ausentes) avisos.push(`XML de NFS-e que não estão no ERP: ${ausentes}. O ISS aparece como "—" e eles ficam fora do zip.`);
  const falhas = numeros("FALHA");
  if (falhas) avisos.push(`XML de NFS-e que não puderam ser lidos agora: ${falhas}. O ISS aparece como "—"; tente de novo.`);
  const divergentes = numeros("DIVERGENTE");
  if (divergentes) avisos.push(`XML guardado com número diferente do da nota: NFS-e ${divergentes}. O ISS aparece como "—".`);

  const lidas: { nota: Nota; xml: XmlNfse }[] = [];
  dados.notas.forEach((nota, i) => {
    const leitura = leituras[i];
    if (!nota.cancelada && leitura.situacao === "OK") lidas.push({ nota, xml: leitura.xml });
  });
  const semIss = lidas.filter((x) => x.xml.iss === null);
  if (semIss.length > 0) {
    const quais = semIss.length === lidas.length ? "" : ` (NFS-e ${semIss.map((x) => x.nota.numero).join(", ")})`;
    const motivo = semIss.every((x) => x.xml.simplesNacional) ? " (Simples Nacional: ISS recolhido no DAS)" : "";
    avisos.push(
      `${plural(semIss.length, "nota não informa", "notas não informam")} o valor do ISS${quais}: ele aparece como "—"${motivo}.`
    );
  }
  const semRetido = lidas.filter((x) => x.xml.retido === null).map((x) => x.nota.numero);
  if (semRetido.length > 0) avisos.push(`O XML não diz se o ISS foi retido: NFS-e ${semRetido.join(", ")}.`);
  const difere = (doXml: number | null, doErp: number) => doXml !== null && Math.abs(doXml - doErp) > 0.005;
  const valorDiferente = lidas
    .filter(({ nota, xml }) => difere(xml.valorServicos, nota.valorServicos) || difere(xml.total, nota.total))
    .map((x) => x.nota.numero);
  if (valorDiferente.length > 0) avisos.push(`Valor do XML diferente do ERP (vale o do XML): NFS-e ${valorDiferente.join(", ")}.`);
  return avisos;
}

function avisosDe(dados: Dados, leituras: LeituraXml[] | null) {
  const avisos: string[] = [];
  const canceladas = dados.notas.filter((x) => x.cancelada).map((x) => x.numero);
  avisos.push(
    canceladas.length > 0
      ? `Ficam de fora desta lista as notas canceladas (NFS-e ${canceladas.join(", ")}).`
      : "Nenhuma NFS-e cancelada no período."
  );
  if (!dados.temNotaNoErp) avisos.push(`Não há NFS-e de produção da empresa ${dados.empresa} no ERP.`);
  if (dados.outras.length > 0) {
    avisos.push(`Ficam de fora as NFS-e com número que não estão autorizadas nem canceladas (${dados.outras.join(", ")}).`);
  }
  if (dados.semData.length > 0) {
    avisos.push(`NFS-e autorizadas sem data de emissão guardada, fora de qualquer período: ${dados.semData.join(", ")}.`);
  }
  return [...avisos, ...avisosDaSequencia(dados.sequencia), ...avisosDoXml(dados, leituras)];
}

function cardDoIss(linhas: LinhaRelatorio[], iss: number | null, xmlLidos: boolean) {
  const informadas = linhas.filter((l) => l.iss !== null).length;
  if (linhas.length === 0) return { valor: "—", descricao: "Nenhuma nota no período." };
  if (iss !== null) {
    return {
      valor: formatCurrency(iss),
      descricao: informadas === linhas.length ? "ISS informado nas notas." : `Informado em ${informadas} de ${linhas.length} notas.`
    };
  }
  return xmlLidos
    ? { valor: "não informado na nota", descricao: "As notas não trazem o valor do ISS. Veja o aviso." }
    : { valor: "—", descricao: "Nem todos os XML foram lidos. Veja o aviso." };
}

function montarResultado(dados: Dados, leituras: LeituraXml[] | null): ResultadoRelatorio {
  const linhas: LinhaRelatorio[] = [];
  let xmlLidos = true;
  dados.notas.forEach((nota, i) => {
    if (nota.cancelada) return;
    const leitura = leituras?.[i];
    const xml = leitura?.situacao === "OK" ? leitura.xml : null;
    if (!xml) xmlLidos = false;
    linhas.push({
      numero_nfse: nota.numero,
      data: nota.dia,
      tomador: nota.tomador,
      documento: nota.documento,
      servicos: xml?.valorServicos ?? nota.valorServicos,
      iss: xml?.iss ?? null,
      iss_retido: xml?.retido ?? null,
      total: xml?.total ?? nota.total
    });
  });

  const servicos = somar(linhas.map((l) => Number(l.servicos)));
  const total = somar(linhas.map((l) => Number(l.total)));
  const comIss = linhas.filter((l) => l.iss !== null);
  const iss = comIss.length > 0 ? somar(comIss.map((l) => Number(l.iss))) : null;
  const cardIss = cardDoIss(linhas, iss, xmlLidos);
  const lidos = (leituras ?? []).filter((l) => l.situacao === "OK").length;

  return {
    linhas,
    total: { tomador: plural(linhas.length, "nota", "notas"), servicos, iss: iss ?? "", total },
    avisos: avisosDe(dados, leituras),
    extras: { dados },
    cards: [
      { titulo: "Notas na lista", valor: String(linhas.length), descricao: "NFS-e autorizadas no período.", tom: "info" },
      { titulo: "Valor dos serviços", valor: formatCurrency(servicos), descricao: "Valor dos serviços, como na nota.", tom: "success" },
      { titulo: "ISS", valor: cardIss.valor, descricao: cardIss.descricao, tom: "neutral" },
      { titulo: "Total das notas", valor: formatCurrency(total), descricao: "Valor líquido das notas.", tom: "success" },
      {
        titulo: "XML das NFS-e",
        valor: dados.notas.length > 0 && leituras === null ? "—" : `${lidos} de ${dados.notas.length}`,
        descricao: "NFS-e do período com XML guardado, inclusive canceladas.",
        tom: lidos < dados.notas.length ? "warning" : "neutral"
      }
    ]
  };
}

const dadosDe = (resultado: ResultadoRelatorio) => (resultado.extras as { dados: Dados }).dados;

type Arquivo = { conteudo: Uint8Array | null; ausente: boolean };

/** Baixa do bucket privado só os XML das notas que a consulta do usuário devolveu. Só lê. */
async function baixarXmls(notas: Nota[], servico: SupabaseClient): Promise<Arquivo[]> {
  const saida: Arquivo[] = notas.map(() => ({ conteudo: null, ausente: false }));
  if (notas.length === 0) return saida;
  const caminhos = notas.map((x) => `${x.ref}/nfe.xml`);
  // As ausências vêm da conferência em lote; o download que falha depois dela é falha de leitura.
  const { data, error } = await servico.storage.from(BUCKET).createSignedUrls(caminhos, 60);
  if (error || !data) return saida;
  const LOTE = 8;
  for (let i = 0; i < caminhos.length; i += LOTE) {
    await Promise.all(
      caminhos.slice(i, i + LOTE).map(async (caminho, k) => {
        const item = data[i + k];
        if (!item || item.error || !item.signedUrl) {
          saida[i + k].ausente = true;
          return;
        }
        const arquivo = await servico.storage.from(BUCKET).download(caminho);
        if (!arquivo.error && arquivo.data) saida[i + k].conteudo = new Uint8Array(await arquivo.data.arrayBuffer());
      })
    );
  }
  return saida;
}

function interpretar(nota: Nota, arquivo: Arquivo): LeituraXml {
  if (arquivo.ausente) return { situacao: "AUSENTE" };
  const xml = arquivo.conteudo ? lerXmlNfse(texto(arquivo.conteudo)) : null;
  if (!xml) return { situacao: "FALHA" };
  return xml.numero === nota.numero ? { situacao: "OK", xml } : { situacao: "DIVERGENTE" };
}

async function complementar(resultado: ResultadoRelatorio, servico: SupabaseClient | null): Promise<ResultadoRelatorio> {
  const dados = dadosDe(resultado);
  if (!servico) return montarResultado(dados, null);
  const arquivos = await baixarXmls(dados.notas, servico);
  return montarResultado(dados, dados.notas.map((nota, i) => interpretar(nota, arquivos[i])));
}

async function montarZipDeXml(resultado: ResultadoRelatorio, servico: SupabaseClient): Promise<ArquivosDoZip> {
  const dados = dadosDe(resultado);
  const baixados = await baixarXmls(dados.notas, servico);
  const arquivos: ArquivosDoZip["arquivos"] = [];
  const ausentes: string[] = [];
  dados.notas.forEach((nota, i) => {
    const { conteudo, ausente } = baixados[i];
    if (!conteudo) {
      ausentes.push(`NFS-e ${nota.numero} (${ausente ? "XML não guardado no ERP" : "falha ao ler o XML"})`);
      return;
    }
    const id = lerXmlNfse(texto(conteudo))?.id ?? "";
    arquivos.push({ nome: /^[A-Za-z0-9]+$/.test(id) ? `${id}-nfse.xml` : `NFS-e-${nota.numero}.xml`, conteudo });
  });
  const quantidade = arquivos.length;
  if (quantidade === 0) return { arquivos, ausentes };

  const canceladas = dados.notas.filter((x) => x.cancelada).map((x) => x.numero);
  for (const c of canceladas) ausentes.push(`Cancelamento da NFS-e ${c} (o XML do evento não é guardado no ERP)`);
  const { faixas } = dados.sequencia;
  const linhas = [
    "Relação de XML — notas fiscais de serviço (NFS-e)",
    `Emitente: ${dados.emitente.razao_social} — CNPJ ${formatarDocumento(dados.emitente.cnpj)}`,
    "",
    `NFS-e neste arquivo: ${quantidade} de ${dados.notas.length}`,
    `Canceladas no período: ${canceladas.length > 0 ? canceladas.join(", ") : "nenhuma"}`,
    "",
    ausentes.length === 0 ? "Todos os arquivos estão neste zip." : "Não estão neste zip:",
    ...ausentes.map((a) => `  - ${a}`),
    ...(faixas.length > 0 ? ["", `Números que faltam na sequência e não estão no ERP: ${textoDasFaixas(faixas)}`] : [])
  ];
  arquivos.push({ nome: "LEIAME.txt", conteudo: new TextEncoder().encode(linhas.join("\r\n") + "\r\n") });
  return { arquivos, ausentes };
}

/** "Outubro/2026" e "2026-10" quando o período é um mês inteiro; senão, o intervalo. */
function rotuloDoPeriodo({ inicio, fim }: { inicio: string; fim: string }) {
  const [ano, mes, dia] = inicio.split("-").map(Number);
  const ultimoDia = addDays(`${mes === 12 ? ano + 1 : ano}-${String(mes === 12 ? 1 : mes + 1).padStart(2, "0")}-01`, -1);
  return dia === 1 && fim === ultimoDia
    ? { texto: `${MESES[mes - 1]}/${ano}`, arquivo: inicio.slice(0, 7) }
    : { texto: `${formatDataCivil(inicio)} a ${formatDataCivil(fim)}`, arquivo: `${inicio}_a_${fim}` };
}

const COLUNAS_PDF: ColunaPdf[] = [
  { titulo: "NFS-e", largura: 7 },
  { titulo: "Data", largura: 10 },
  { titulo: "Tomador", largura: 26 },
  { titulo: "CNPJ/CPF", largura: 18 },
  { titulo: "Serviços (R$)", largura: 12, alinhamento: "right" },
  { titulo: "ISS (R$)", largura: 9, alinhamento: "right" },
  { titulo: "ISS retido", largura: 9, alinhamento: "center" },
  { titulo: "Total (R$)", largura: 12, alinhamento: "right" }
];

function montarPdf(resultado: ResultadoRelatorio, contexto: ContextoPdf): ModeloPdf {
  const dados = dadosDe(resultado);
  const { consulta } = contexto;
  const quantidade = resultado.linhas.length;
  const valor = (v: unknown) => (v === null || v === undefined || v === "" ? "—" : numero.format(Number(v)));
  const t = resultado.total;
  return {
    titulo: `Relação das notas de serviço (NFS-e) — ${rotuloDoPeriodo(consulta).texto}`,
    empresa: `${dados.emitente.razao_social} — CNPJ ${formatarDocumento(dados.emitente.cnpj)}`,
    periodo: `Emissão de ${formatDataCivil(consulta.inicio)} a ${formatDataCivil(consulta.fim)}`,
    filtros: [],
    criterio:
      'NFS-e autorizadas, pela data de emissão (dia de São Paulo). Valor dos serviços, ISS e total como constam em cada nota; "—" quando a nota não informa.',
    secoes: [
      {
        titulo: `Notas de serviço — ${plural(quantidade, "nota", "notas")}`,
        colunas: COLUNAS_PDF,
        linhas: resultado.linhas.map((l) => [
          String(l.numero_nfse),
          formatDataCivil(String(l.data)),
          String(l.tomador || "—"),
          String(l.documento || "—"),
          valor(l.servicos),
          valor(l.iss),
          String(l.iss_retido ?? "—"),
          valor(l.total)
        ]),
        linhaTotal: ["", "", `Total ${plural(quantidade, "nota", "notas")}`, "", valor(t.servicos), valor(t.iss), "", valor(t.total)]
      }
    ],
    resumo: [],
    notas: [
      `Fonte: ERP Vibe, notas fiscais de serviço eletrônicas. Gerado em ${contexto.geradoEm.split(",")[0]}.`,
      // O primeiro aviso é o das canceladas, que sempre existe; os demais pedem atenção.
      ...(resultado.avisos ?? []).map((a, i) => (i === 0 ? a : `Atenção: ${a}`))
    ],
    geradoEm: contexto.geradoEm,
    geradoPor: contexto.geradoPor
  };
}

export const notasServico: RelatorioDef = {
  // O mesmo endereço e a mesma permissão da NF-e: é uma escolha dentro do mesmo relatório.
  slug: "notas-fiscais",
  nomeCsv: "notas-fiscais-nfse",
  area: "financeiro",
  titulo: "Notas fiscais (NFS-e)",
  descricao:
    "Relação das NFS-e autorizadas no mês, por empresa emitente, para a contabilidade. Tem PDF para baixar e imprimir e o zip com os XML.",
  permissao: "relatorios.notas_fiscais",

  dataReferencia: {
    rotulo: "Data de emissão",
    criterio:
      "Conta o dia em que a NFS-e foi emitida (dia de São Paulo), de uma empresa emitente por vez. A lista traz só as notas autorizadas; canceladas ficam fora e são citadas abaixo, e notas de teste não entram. Valor dos serviços, ISS e total são os da própria nota. Período máximo de 31 dias."
  },

  periodo: { presets: ["mes_anterior", "mes", "custom"], padrao: "mes_anterior", maxDias: 31 },

  filtros: [
    { chave: "empresa", rotulo: "Empresa emitente", todasRotulo: OPCOES_EMPRESA[0].rotulo, opcoes: OPCOES_EMPRESA.slice(1) }
  ],

  colunas: [
    { id: "numero_nfse", titulo: "NFS-e", tipo: "inteiro", alinhamento: "left" },
    { id: "data", titulo: "Data", tipo: "data", alinhamento: "left" },
    { id: "tomador", titulo: "Tomador", tipo: "texto" },
    { id: "documento", titulo: "CNPJ/CPF", tipo: "texto" },
    { id: "servicos", titulo: "Valor dos serviços (R$)", tipo: "moeda" },
    { id: "iss", titulo: "ISS (R$)", tipo: "moeda" },
    { id: "iss_retido", titulo: "ISS retido", tipo: "texto" },
    { id: "total", titulo: "Total (R$)", tipo: "moeda" }
  ],
  ordenacaoPadrao: { coluna: "numero_nfse", direcao: "asc" },

  consultar,
  normalizar: (resposta) => montarResultado(resposta as Dados, null),
  complementar,

  pdf: {
    nomeArquivo: (consulta) => `relacao-notas-servico_${rotuloDoPeriodo(consulta).arquivo}_empresa_${idDaEmpresa(consulta)}.pdf`,
    montar: montarPdf
  },
  zip: {
    rotulo: "Baixar XML (zip)",
    nomeArquivo: (consulta) => `${rotuloDoPeriodo(consulta).arquivo}_empresa_${idDaEmpresa(consulta)}_NFSe_XMLs.zip`,
    montar: montarZipDeXml
  }
};
