/**
 * Regras puras da emissao de AWB da Azul Logistica (sem rede, sem banco).
 *
 * Vivem aqui porque a MESMA regra roda em dois lugares: o modal recusa antes de
 * enviar, e a rota recusa de novo no servidor — a tela nunca e a unica trava.
 *
 * A emissao cria contrato e cobranca reais na Azul e a API nao tem chave de
 * idempotencia. Por isso nada aqui "completa" valor que o operador nao digitou.
 */

import { empresaEmitenteDoTexto } from "@/features/nfse/lib/regras-emissao";
import { grupoAzulLevaPeso, LIMITE_CARGA_ECOMM_KG } from "@/features/orcamentos/lib/cotacao-azul";
import { TRANSPORTADORAS_PARCEIRAS, ehCadastroAzul } from "@/features/orcamentos/lib/transportadoras-parceiras";

/**
 * Numero da AWB no `Value` da resposta de `EmissaoAWB/Enviar`.
 *
 * O Swagger da Azul declara `Value` como objeto e nenhuma emissao deu certo ainda
 * (09/12/2026), entao o formato nao foi visto. Aceita texto ou numero, ou um objeto
 * com campo de nome conhecido. Qualquer outra coisa devolve null e a rota marca a
 * emissao como INCERTA, em vez de gravar "[object Object]" como AWB.
 */
export function extrairAwb(value: unknown): string | null {
  const limpar = (v: unknown): string | null => {
    if (typeof v === "number" && Number.isFinite(v)) return String(v);
    if (typeof v !== "string") return null;
    const t = v.trim();
    return /^[A-Za-z0-9.\-/]{4,40}$/.test(t) ? t : null;
  };
  const direto = limpar(value);
  if (direto) return direto;
  if (value && typeof value === "object" && !Array.isArray(value)) {
    for (const [chave, v] of Object.entries(value as Record<string, unknown>)) {
      if (/^(awb|numeroawb|numero_awb|awbnumero|nrawb|minuta|numerominuta)$/i.test(chave)) {
        const achado = limpar(v);
        if (achado) return achado;
      }
    }
  }
  return null;
}

/**
 * AWB JA EXISTENTE (15/12/2026, caso 26228/26582). A 577-50925173 foi emitida no
 * portal da Azul e digitada no conhecimento; depois o Despachar emitiu a
 * 577-02916351 para o mesmo envio, cancelada no mesmo dia. Antes de emitir, a rota
 * olha o pedido, o principal e os complementos (o "mesmo despacho" que o Vibe
 * conhece): AWB do Vibe gravada ou conhecimento preenchido pedem confirmacao.
 */
export type AwbExistente = { idInt: number; awb: string; origem: "AWB_DO_VIBE" | "CONHECIMENTO" };

/**
 * Rastreio/Consultar diz que a AWB foi cancelada: `CTEStatus` "AWB Voided" ou a
 * ocorrencia 107 (visto na 577-02916351, 15/12/2026). Resposta em outro formato = nao.
 */
export function awbCanceladaNoRastreio(value: unknown): boolean {
  const itens = Array.isArray(value) ? value : value && typeof value === "object" ? [value] : [];
  return itens.some((i) => {
    if (!i || typeof i !== "object") return false;
    const r = i as Record<string, unknown>;
    if (/void|cancel/i.test(String(r.CTEStatus ?? ""))) return true;
    const ocorrencias = Array.isArray(r.Ocorrencias) ? r.Ocorrencias : [];
    return ocorrencias.some(
      (o) => o && typeof o === "object" && (String((o as Record<string, unknown>).Codigo) === "107" || /void|cancel/i.test(String((o as Record<string, unknown>).Descricao ?? "")))
    );
  });
}

/** Numero da AWB dentro do conhecimento digitado ("AWB: 50925173 AZUL ..."), ou o texto. */
export function awbDoConhecimento(texto: string | null | undefined): string {
  const t = String(texto ?? "").trim();
  const m = t.match(/(?:\b577-?)?(\d{8})\b/);
  return m ? m[1] : t;
}

/**
 * AWBs válidas num texto (22/12/2026), só os 8 dígitos, com ou sem o prefixo 577. Válida
 * = o último dígito é o resto por 7 dos sete primeiros. É a regra do aviso de pedido
 * pronto; a Edge expedicao-pedido-pronto tem uma cópia (logica.ts): mudou aqui, muda lá.
 */
export function awbsValidas(texto: unknown): string[] {
  const achadas: string[] = [];
  for (const m of String(texto ?? "").matchAll(/(?<!\d)(?:577[\s.-]*(\d{4})\s?(\d{4})|(\d{8}))(?!\d)/g)) {
    const n = m[3] ?? `${m[1]}${m[2]}`;
    if (Number(n.slice(0, 7)) % 7 === Number(n[7]) && !achadas.includes(n)) achadas.push(n);
  }
  return achadas;
}

/** O salvar trouxe AWB que o pedido não tinha? É quando a tela oferece "Avisar cliente". */
export function salvouAwbNova(antes: unknown, depois: unknown): boolean {
  const tinha = awbsValidas(antes);
  return awbsValidas(depois).some((n) => !tinha.includes(n));
}

export function awbsExistentes(
  linhas: ReadonlyArray<{ idInt: number; azulAwb: string | null; codigoRastreamento: string | null }>
): AwbExistente[] {
  const saida: AwbExistente[] = [];
  for (const l of linhas) {
    const doVibe = String(l.azulAwb ?? "").trim();
    if (doVibe) saida.push({ idInt: l.idInt, awb: doVibe, origem: "AWB_DO_VIBE" });
    const conhecimento = String(l.codigoRastreamento ?? "").trim();
    if (conhecimento && awbDoConhecimento(conhecimento) !== doVibe) {
      saida.push({ idInt: l.idInt, awb: awbDoConhecimento(conhecimento), origem: "CONHECIMENTO" });
    }
  }
  return saida;
}

export function mensagemAwbExistente(idAtual: number, existentes: readonly AwbExistente[]): string {
  const partes = existentes.map((e) =>
    e.idInt === idAtual ? `Este pedido já tem a AWB ${e.awb}.` : `O pedido #${e.idInt}, do mesmo despacho, já tem a AWB ${e.awb}.`
  );
  return `${[...new Set(partes)].join(" ")} Emitir outra AWB cria um segundo envio e uma segunda cobrança na Azul. Só confirme se a AWB anterior não vai ser usada.`;
}

/** Soma minima (cm) de altura + largura + comprimento por volume, exigida pela Azul. */
export const SOMA_MINIMA_DIMENSOES_CM = 45;

/** Descricoes que a Azul recusa em ProdutoNatureza (comparadas sem acento e caixa). */
const NATUREZAS_GENERICAS = ["PECAS", "AMOSTRAS", "BRINDES"];

/**
 * Siglas de servico que a API da Azul emite para a conta da Ideal (21/12/2026): a
 * cotacao do Toolkit (`Cotacao/Enviar`, mesmo usuario, POA -> SLZ, entrega no
 * aeroporto) devolveu ECOMM, EXPRESSO e STANDARD; PREMIUM e ECOMMERCE voltaram vazios.
 * A EmissaoAWB recebe a mesma `SiglaServico` (texto livre no Swagger).
 */
export type ServicoAzul = "ECOMM" | "EXPRESSO" | "STANDARD";
export type TipoEntregaAzul = "Domicilio" | "Aeroporto";

export const SERVICOS_AZUL: readonly ServicoAzul[] = ["ECOMM", "EXPRESSO", "STANDARD"];

/**
 * O servico da AWB e o do FRETE ESCOLHIDO NA PROPOSTA (decisao do Everton, 21/12/2026):
 * quem define e o comercial, a Expedicao nao escolhe. Le o texto de
 * `cotacao_frete.servico` (escolhido): "ECOMM" (como a cotacao do orcamento grava,
 * sem "AZUL"), "AZUL ECOMM"/"AZUL ECOM" -> ECOMM,
 * "AZUL EXPRESSO" -> EXPRESSO, "AZUL STANDARD" -> STANDARD. Outro servico da Azul
 * (PREMIUM, CONGONHAS...) nao sai pela API; sem frete da Azul, nao emite.
 */
export type ServicoAzulDaProposta =
  | { ok: true; servico: ServicoAzul; nome: string }
  | { ok: false; codigo: "SEM_FRETE_AZUL" | "SERVICO_FORA_DA_API"; nome: string; mensagem: string };

export function servicoAzulDaProposta(freteServico: string | null | undefined): ServicoAzulDaProposta {
  const nome = String(freteServico ?? "").trim();
  const t = nome.toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (!t.includes("AZUL") && !/\bECOMM?\b/.test(t)) {
    return {
      ok: false,
      codigo: "SEM_FRETE_AZUL",
      nome,
      mensagem:
        "A proposta deste pedido não tem frete da Azul escolhido. O serviço da AWB vem do frete escolhido pelo comercial: peça para escolher o frete da Azul na proposta."
    };
  }
  const servico: ServicoAzul | null = /\bECOMM?\b/.test(t)
    ? "ECOMM"
    : /\bEXPRESSO\b/.test(t)
      ? "EXPRESSO"
      : /\bSTANDARD\b/.test(t)
        ? "STANDARD"
        : null;
  if (!servico) {
    return {
      ok: false,
      codigo: "SERVICO_FORA_DA_API",
      nome,
      mensagem: `O serviço deste pedido (${nome}) não é emitido pela API da Azul. Emita pelo portal da Azul e registre a AWB no Conhecimento.`
    };
  }
  return { ok: true, servico, nome };
}

/**
 * Regra da Ideal (Everton, 09/12/2026): toda AWB e SEM coleta e SEM entrega. A Ideal
 * leva a carga a base de origem e o cliente retira na base da Azul da cidade de
 * destino. Na API isso e TipoEntrega "Aeroporto" e TaxaColeta false. Nao ha escolha
 * na tela; a rota ignora qualquer outro valor vindo do corpo.
 */
/**
 * Natureza do produto que a secao da AWB traz preenchida (Everton, 09/12/2026: a
 * Ideal sempre usa "Papelaria"). Continua editavel. AZUL_PRODUTO_NATUREZA no
 * servidor, quando preenchida, troca este padrao.
 */
export const NATUREZA_PADRAO_AZUL = "Papelaria";

export const TIPO_ENTREGA_AZUL: TipoEntregaAzul = "Aeroporto";
export const TAXA_COLETA_AZUL = false;

/**
 * Empresas com a AWB Azul liberada. LISTA FECHADA NO CODIGO, no modelo de
 * `EMPRESAS_NFSE_LIBERADAS` (decisao do Everton, 09/12/2026).
 * 1 = Ideal Grafica, 2 = Ideal Biro, 3 = E3 Brindes. DSEG (4) fica fora.
 *
 * Historico: ate 17/12/2026 so a Ideal (o usuario de API da Azul recusava Biro e
 * E3 com 403). A Azul vinculou os dois CNPJs ao mesmo usuario em 17/12/2026, e o
 * BuscarFaturas passou a aceitar os tres. Cada empresa emite pela propria conta
 * corrente: a ContaCorrente da AWB e o CNPJ da empresa do pedido (que tem de ser a
 * mesma da NF-e), nao mais um CNPJ fixo de variavel de ambiente.
 *
 * Vale na tela (a secao do Despachar nao oferece emitir e a etiqueta fica na
 * 10x15) e no servidor (preparar, emitir e etiqueta recusam antes de chamar a Azul).
 */
export const EMPRESAS_AZUL_LIBERADAS: readonly number[] = [1, 2, 3];

const NOMES_EMPRESA_AZUL: Record<number, string> = { 1: "Ideal Gráfica", 2: "Ideal Birô", 3: "E3 Brindes", 4: "DSEG Impressos" };

/** Empresa do pedido pelo texto de `propostas.empresa` — a mesma regra da Fila e da NFS-e. */
export function empresaDoPedidoAzul(empresaTexto: string | null | undefined): number {
  return empresaEmitenteDoTexto(empresaTexto);
}

export function empresaLiberadaParaAzul(idEmpresa: number | null | undefined): boolean {
  return typeof idEmpresa === "number" && EMPRESAS_AZUL_LIBERADAS.includes(idEmpresa);
}

/** Texto da tela e da recusa das rotas para empresa fora da lista. */
export function avisoAzulNaoLiberada(idEmpresa: number | null | undefined): string {
  const nome = (typeof idEmpresa === "number" && NOMES_EMPRESA_AZUL[idEmpresa]) || "esta empresa";
  return `AWB Azul ainda não liberada para ${nome}; use a etiqueta 10x15 do Vibe.`;
}

/**
 * O que a secao AWB Azul do Despachar mostra: "emitir" (empresa liberada), "aviso"
 * (despacho Azul de empresa fora da lista: so o texto, e a etiqueta fica na 10x15)
 * ou "nenhuma" (o despacho nao e Azul).
 */
export function secaoAzulDoDespacho(e: { despachoAzul: boolean; empresaTexto: string | null | undefined }): {
  secao: "emitir" | "aviso" | "nenhuma";
  idEmpresa: number;
  aviso: string | null;
} {
  const idEmpresa = empresaDoPedidoAzul(e.empresaTexto);
  if (!e.despachoAzul) return { secao: "nenhuma", idEmpresa, aviso: null };
  if (!empresaLiberadaParaAzul(idEmpresa)) return { secao: "aviso", idEmpresa, aviso: avisoAzulNaoLiberada(idEmpresa) };
  return { secao: "emitir", idEmpresa, aviso: null };
}

/**
 * Transportadora do despacho que e a Azul: cadastro 70362, AZUL LINHAS AEREAS
 * BRASILEIRAS S.A. (decisao da Edina e do Everton, 09/12/2026). O 808 (SVT), que
 * era a Azul ate ali, continua reconhecido nos despachos ja gravados
 * (`ehCadastroAzul`). A secao da Azul no Despachar segue opcional, como a
 * prepostagem dos Correios: nada aqui trava o despacho.
 */
export const ID_TRANSPORTADORA_AZUL = TRANSPORTADORAS_PARCEIRAS.AZUL;

/** O Despachar mostra a secao da Azul? CIF, por transportadora, cadastro da Azul (70362 ou o 808 antigo), sem retirada no balcao. */
export function despachoEhAzul(d: {
  modalidade: string | null | undefined;
  tipoFrete: string | null | undefined;
  idTransportadoraCliente: number | null | undefined;
  retiradaNoBalcao: boolean;
}): boolean {
  return (
    !d.retiradaNoBalcao &&
    d.modalidade === "CIF" &&
    String(d.tipoFrete ?? "").toUpperCase() === "TRANSPORTADORA" &&
    ehCadastroAzul(d.idTransportadoraCliente)
  );
}

/** Uma linha do modal: volumes de medidas e peso iguais agrupam por `quantidade`. */
export type VolumeAzul = {
  altura: number;
  largura: number;
  comprimento: number;
  /** Peso de UM volume, em kg. */
  pesoKg: number;
  quantidade: number;
};

function semAcento(texto: string): string {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().trim();
}

/** `null` quando a natureza serve; senao o motivo, pronto para o operador. */
export function validarNaturezaProduto(texto: string | null | undefined): string | null {
  const natureza = String(texto ?? "").trim();
  if (natureza.length < 3) return "Informe a natureza do produto (descrição específica da mercadoria).";
  if (natureza.length > 100) return "Natureza do produto longa demais (máximo 100 caracteres).";
  if (NATUREZAS_GENERICAS.includes(semAcento(natureza))) {
    return `A Azul recusa "${natureza}" como natureza do produto. Descreva a mercadoria (ex.: "Etiquetas adesivas impressas").`;
  }
  return null;
}

/** `null` quando todos os volumes servem; senao o motivo do primeiro que falha. */
export function validarVolumes(volumes: readonly VolumeAzul[]): string | null {
  if (volumes.length === 0) return "Informe ao menos um volume.";
  for (let i = 0; i < volumes.length; i += 1) {
    const v = volumes[i];
    const rotulo = `Volume ${i + 1}`;
    for (const [nome, valor] of [
      ["altura", v.altura],
      ["largura", v.largura],
      ["comprimento", v.comprimento],
      ["peso", v.pesoKg]
    ] as const) {
      if (!Number.isFinite(valor) || valor <= 0) return `${rotulo}: informe ${nome} maior que zero.`;
    }
    if (!Number.isInteger(v.quantidade) || v.quantidade <= 0) {
      return `${rotulo}: a quantidade deve ser um número inteiro maior que zero.`;
    }
    const soma = v.altura + v.largura + v.comprimento;
    if (soma < SOMA_MINIMA_DIMENSOES_CM) {
      return `${rotulo}: altura + largura + comprimento = ${soma.toLocaleString("pt-BR")} cm; a Azul exige no mínimo ${SOMA_MINIMA_DIMENSOES_CM} cm.`;
    }
  }
  return null;
}

/**
 * ECOMM so leva carga de ate 30 kg (regra da Azul, confirmada pelo Everton em
 * 23/12/2026). Vale a soma de todos os volumes, arredondada para cima como a Azul
 * taxa: 30 kg passa, 30,1 nao. STANDARD e EXPRESSO nao tem esse limite.
 */
export function validarPesoDoServico(servico: ServicoAzul | null, volumes: readonly VolumeAzul[]): string | null {
  if (servico !== "ECOMM") return null;
  const total = volumes.reduce((soma, v) => soma + v.pesoKg * v.quantidade, 0);
  if (grupoAzulLevaPeso(total, "ECOMM")) return null;
  const peso = total.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
  return `O ECOMM da Azul só leva carga de até ${LIMITE_CARGA_ECOMM_KG} kg, e esta tem ${peso} kg. Peça ao comercial para recotar o frete na proposta em outro serviço, como AZUL STANDARD ou AZUL EXPRESSO.`;
}

/** Peso inicial por volume do modal: `peso_kg / qtd_volumes`, so um ponto de partida editavel. */
/**
 * Medidas como ficam gravadas em `expedicoes.azul_volumes` (migration 20261209b):
 * uma entrada por linha da janela, cm e kg, na ordem enviada a Azul.
 */
export type VolumeAzulGravado = {
  item: number;
  comprimento_cm: number;
  largura_cm: number;
  altura_cm: number;
  peso_kg: number;
  quantidade: number;
};

export function volumesParaGravar(volumes: readonly VolumeAzul[]): VolumeAzulGravado[] {
  return volumes.map((v, i) => ({
    item: i + 1,
    comprimento_cm: v.comprimento,
    largura_cm: v.largura,
    altura_cm: v.altura,
    peso_kg: v.pesoKg,
    quantidade: v.quantidade
  }));
}

/**
 * A AWB vira o rastreio da expedicao (`codigo_rastreamento`, que para transportadora
 * e o "Conhecimento"). So grava quando o campo esta vazio: em 09/12/2026, 32 de 51
 * pedidos Azul CIF ja tinham um conhecimento digitado a mao, e a emissao nao apaga
 * o que a Expedicao escreveu.
 */
export type DecisaoRastreioAwb = "gravar" | "igual" | "manter";

export function decidirRastreioAwb(atual: string | null | undefined, awb: string): DecisaoRastreioAwb {
  const a = String(atual ?? "").trim();
  if (!a) return "gravar";
  return awbDoConhecimento(a) === awbDoConhecimento(awb) ? "igual" : "manter";
}

/**
 * Texto do Conhecimento para a AWB da Azul, no formato que a Expedicao ja digitava
 * (21/12/2026): "AWB: 50925173 AZUL LOGÍSTICA EXPRESSO". Sem servico conhecido,
 * termina em "AZUL LOGÍSTICA".
 */
export function textoConhecimentoAzul(awb: string, servico?: string | null): string {
  const s = String(servico ?? "").trim().toUpperCase();
  return `AWB: ${awbDoConhecimento(awb)} AZUL LOGÍSTICA${s ? ` ${s}` : ""}`;
}

/**
 * Conhecimento que vale no salvar do Despachar (caso 26790, 21/12/2026): campo vazio
 * nao apaga a AWB do Vibe EMITIDA; ela volta como conhecimento. Digitado, vale o digitado.
 */
export function conhecimentoNoSalvar(
  digitado: string | null | undefined,
  azul: { azulAwb: string | null | undefined; azulStatus: string | null | undefined }
): string | null {
  const d = String(digitado ?? "").trim();
  if (d) return d;
  const awb = String(azul.azulAwb ?? "").trim();
  return awb && azul.azulStatus === "EMITIDA" ? textoConhecimentoAzul(awb) : null;
}

/**
 * Arquivo da etiqueta no `Value` de `ImpressaoEtiqueta/EmitirEtiqueta`.
 *
 * O formato so aparece na primeira emissao de producao (o Swagger nao diz). Aceita:
 * PDF em base64 (com ou sem prefixo data:), ZPL em texto ou em base64, um link, ou
 * um objeto/lista com um desses dentro. Varios PDFs (um por volume) voltam todos.
 */
export type EtiquetaAzul =
  | { formato: "pdf"; base64: string[] }
  | { formato: "zpl"; texto: string }
  | { formato: "url"; url: string }
  | { formato: "dados"; dados: DadosEtiquetaAzul }
  | { formato: "desconhecido"; amostra: string };

/**
 * FORMATO REAL DA PRODUCAO (15/12/2026, AWB 577-02916351, pedido 26228): a Azul
 * NAO devolve arquivo. `Value` e um objeto com os DADOS da etiqueta (AWB, rota,
 * servico, destinatario e, por volume, `CodigoBarras` e `QrCode`), e quem
 * desenha a etiqueta e o Vibe (pdf/EtiquetaAzulPdfDocument). So vira "dados"
 * quando tem AWB e pelo menos um volume com codigo de barras; o resto continua
 * "desconhecido".
 */
export type VolumeEtiquetaAzul = {
  volume: number;
  alturaCm: number | null;
  larguraCm: number | null;
  comprimentoCm: number | null;
  pesoKg: number | null;
  codigoBarras: string;
  qrCode: string;
};

export type DadosEtiquetaAzul = {
  awb: string;
  totalVolumes: number;
  pesoBrutoKg: number | null;
  pesoCubadoKg: number | null;
  pedido: string;
  previsaoEntrega: string;
  tipoEntrega: string;
  natureza: string;
  /** Um codigo por volume, na ordem ("NOR,NOR"). */
  codigosManuseio: string[];
  unidadeOrigem: string;
  unidadeDestino: string;
  aeroporto: string;
  rota: string;
  servico: string;
  destinatario: {
    nome: string;
    documento: string;
    logradouro: string;
    numero: string;
    complemento: string;
    bairro: string;
    /** Sem o codigo IBGE que a Azul poe na frente ("3304557-Rio de Janeiro"). */
    cidade: string;
    uf: string;
    cep: string;
    telefone: string;
  };
  volumes: VolumeEtiquetaAzul[];
};

const texto = (v: unknown) => (typeof v === "string" ? v.trim() : typeof v === "number" && Number.isFinite(v) ? String(v) : "");
const numero = (v: unknown) => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v.replace(",", ".")) : NaN;
  return Number.isFinite(n) ? n : null;
};

export function dadosDaEtiquetaAzul(value: unknown): DadosEtiquetaAzul | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  const awb = texto(v.Awb);
  if (!awb || !Array.isArray(v.Volumes)) return null;
  const volumes: VolumeEtiquetaAzul[] = [];
  for (const [i, bruto] of v.Volumes.entries()) {
    if (!bruto || typeof bruto !== "object") continue;
    const vol = bruto as Record<string, unknown>;
    const codigoBarras = texto(vol.CodigoBarras);
    if (!codigoBarras) continue;
    volumes.push({
      volume: numero(vol.Volume) ?? i + 1,
      alturaCm: numero(vol.Altura),
      larguraCm: numero(vol.Largura),
      comprimentoCm: numero(vol.Comprimento),
      pesoKg: numero(vol.PesoUnitario),
      codigoBarras,
      qrCode: texto(vol.QrCode) || codigoBarras
    });
  }
  if (volumes.length === 0) return null;
  const d = (v.Destinatario && typeof v.Destinatario === "object" ? v.Destinatario : {}) as Record<string, unknown>;
  return {
    awb,
    totalVolumes: numero(v.TotalVolumes) ?? volumes.length,
    pesoBrutoKg: numero(v.PesoBruto),
    pesoCubadoKg: numero(v.PesoCubado),
    pedido: texto(v.Pedido),
    previsaoEntrega: texto(v.PrevisaoEntrega),
    tipoEntrega: texto(v.TipoEntrega),
    natureza: texto(v.Natureza),
    codigosManuseio: texto(v.CodigoManuseio).split(",").map((c) => c.trim()),
    unidadeOrigem: texto(v.UnidadeOrigem),
    unidadeDestino: texto(v.UnidadeDestino),
    aeroporto: texto(v.Aeroporto),
    rota: texto(v.AWBAirlineRoute) || texto(v.Rota),
    servico: texto(v.Servico),
    destinatario: {
      nome: texto(d.Razao),
      documento: texto(d.CNPJ),
      logradouro: texto(d.Logradouro),
      numero: texto(d.Numero),
      complemento: texto(d.Complemento),
      bairro: texto(d.Bairro),
      cidade: texto(d.Cidade).replace(/^\d{7}\s*-\s*/, ""),
      uf: texto(d.Estado),
      cep: texto(d.CEP).replace(/\D/g, ""),
      telefone: texto(d.Telefone)
    },
    volumes
  };
}

const CAMPOS_ETIQUETA = /^(etiqueta|etiquetas|arquivo|arquivos|base64|pdf|zpl|conteudo|label|labels|file|documento|value)$/i;

function decodificarBase64(texto: string): string {
  try {
    return typeof atob === "function" ? atob(texto) : Buffer.from(texto, "base64").toString("latin1");
  } catch {
    return "";
  }
}

function etiquetaDeTexto(bruto: string): EtiquetaAzul | null {
  const t = bruto.trim();
  if (!t) return null;
  const semPrefixo = t.replace(/^data:[^;,]+;base64,/i, "").replace(/\s+/g, "");
  if (/^https?:\/\//i.test(t)) return { formato: "url", url: t };
  if (/^\^XA/i.test(t) || /\^XA[\s\S]*\^XZ/i.test(t)) return { formato: "zpl", texto: t };
  if (semPrefixo.startsWith("JVBER")) return { formato: "pdf", base64: [semPrefixo] };
  if (/^[A-Za-z0-9+/]+=*$/.test(semPrefixo) && semPrefixo.length >= 8) {
    const decodificado = decodificarBase64(semPrefixo);
    if (/^\s*\^XA/i.test(decodificado)) return { formato: "zpl", texto: decodificado };
  }
  return null;
}

export function lerEtiquetaAzul(value: unknown, profundidade = 0): EtiquetaAzul {
  const desconhecido = (): EtiquetaAzul => {
    let amostra = "";
    try {
      amostra = typeof value === "string" ? value.slice(0, 40) : JSON.stringify(value)?.slice(0, 80) ?? "";
    } catch {
      amostra = "";
    }
    return { formato: "desconhecido", amostra };
  };
  if (typeof value === "string") return etiquetaDeTexto(value) ?? desconhecido();
  if (profundidade > 2 || value === null || typeof value !== "object") return desconhecido();
  // Formato da producao: os dados da etiqueta, sem arquivo (ver DadosEtiquetaAzul).
  if (profundidade === 0) {
    const dados = dadosDaEtiquetaAzul(value);
    if (dados) return { formato: "dados", dados };
  }

  const candidatos: unknown[] = Array.isArray(value)
    ? value
    : Object.entries(value as Record<string, unknown>)
        .filter(([chave]) => CAMPOS_ETIQUETA.test(chave))
        .map(([, v]) => v);
  const lidos = candidatos.map((c) => lerEtiquetaAzul(c, profundidade + 1)).filter((e) => e.formato !== "desconhecido");
  if (lidos.length === 0) return desconhecido();
  const pdfs = lidos.filter((e): e is Extract<EtiquetaAzul, { formato: "pdf" }> => e.formato === "pdf");
  if (pdfs.length === lidos.length) return { formato: "pdf", base64: pdfs.flatMap((p) => p.base64) };
  const zpls = lidos.filter((e): e is Extract<EtiquetaAzul, { formato: "zpl" }> => e.formato === "zpl");
  if (zpls.length === lidos.length) return { formato: "zpl", texto: zpls.map((z) => z.texto).join("\n") };
  return lidos[0];
}

/**
 * Base onde o cliente retira, para a Expedicao conferir antes de emitir. Avisa quando
 * a base localizada pelo CEP fica em outra cidade ou nao e base de retirada
 * (`azul_unidades.elegivel`). `elegivel` null = a tabela nao tem a base (nao avisa).
 */
export type BaseRetiradaAzul = { base: string; nome: string; cidade: string; uf: string; elegivel: boolean | null };

const chaveCidade = (cidade: string, uf: string) =>
  `${uf}|${cidade}`
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9|]/g, "");

export function avisosBaseRetirada(base: BaseRetiradaAzul | null, destino: { cidade: string; uf: string }): string[] {
  if (!base) return ["A Azul não localizou a base de destino para este CEP. Informe a sigla da base onde o cliente vai retirar."];
  const avisos: string[] = [];
  if (base.cidade && base.uf && chaveCidade(base.cidade, base.uf) !== chaveCidade(destino.cidade, destino.uf)) {
    avisos.push(
      `A base ${base.base} fica em ${base.cidade}/${base.uf}, não em ${destino.cidade}/${destino.uf}. O cliente vai retirar em outra cidade: confirme com ele antes de emitir.`
    );
  }
  if (base.elegivel === false) {
    avisos.push(`A base ${base.base} não está marcada como ponto de retirada da Azul. Confirme com a Azul antes de emitir.`);
  }
  return avisos;
}

/**
 * BASE DE RETIRADA ESCOLHIDA PELA EXPEDICAO (decisao do Everton, 21/12/2026, caso 26869).
 * Antes o Vibe usava a base que o LocalizarUnidades da Azul devolve para o CEP e a
 * Expedicao nao mudava. Agora a base e uma escolha: unidades elegiveis de
 * `azul_unidades` da UF do destino, com a base da Azul (a de hoje) como sugestao,
 * mesmo quando ela nao esta na tabela (GRU06 em 21/12/2026).
 */
export type UnidadeRetiradaAzul = {
  base: string;
  nome: string;
  cidade: string;
  uf: string;
  /** Servicos canonicos da tabela; vazio = a tabela nao sabe. */
  servicos: string[];
  /** A base que a Azul localizou para o CEP do destino. */
  sugerida: boolean;
  /** Esta em `azul_unidades` (elegivel). A sugerida pode estar fora. */
  naTabela: boolean;
};

const chaveTexto = (texto: string) =>
  String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");

/** Lista da escolha: sugerida primeiro, depois as da cidade do destino, depois por cidade e sigla. */
export function opcoesDeRetiradaAzul(
  unidades: { base: string; nome: string; cidade: string; uf: string; servicos?: string[] | null }[],
  sugerida: { base: string; nome: string; cidade: string; uf: string } | null,
  destino: { cidade: string; uf: string }
): UnidadeRetiradaAzul[] {
  const porBase = new Map<string, UnidadeRetiradaAzul>();
  for (const u of unidades) {
    const base = String(u.base ?? "").trim().toUpperCase();
    if (!base || chaveTexto(u.uf) !== chaveTexto(destino.uf)) continue;
    porBase.set(base, { base, nome: String(u.nome ?? "").trim(), cidade: String(u.cidade ?? "").trim(), uf: String(u.uf ?? "").trim().toUpperCase(), servicos: (u.servicos ?? []).map((s) => String(s).toUpperCase()), sugerida: false, naTabela: true });
  }
  if (sugerida?.base) {
    const base = sugerida.base.trim().toUpperCase();
    const existente = porBase.get(base);
    porBase.set(base, existente ? { ...existente, sugerida: true } : { base, nome: sugerida.nome, cidade: sugerida.cidade, uf: sugerida.uf, servicos: [], sugerida: true, naTabela: false });
  }
  const cidadeDestino = chaveTexto(destino.cidade);
  const peso = (u: UnidadeRetiradaAzul) => (u.sugerida ? 0 : chaveTexto(u.cidade) === cidadeDestino ? 1 : 2);
  return [...porBase.values()].sort((a, b) => peso(a) - peso(b) || a.cidade.localeCompare(b.cidade, "pt-BR") || a.base.localeCompare(b.base));
}

/** Busca por cidade, sigla ou nome, sem acento e sem caixa. */
export function filtrarRetiradaAzul(lista: UnidadeRetiradaAzul[], busca: string): UnidadeRetiradaAzul[] {
  const q = chaveTexto(busca);
  if (!q) return lista;
  return lista.filter((u) => chaveTexto(u.cidade).includes(q) || chaveTexto(u.base).includes(q) || chaveTexto(u.nome).includes(q));
}

/** A unidade atende o servico da AWB? Servicos vazios (tabela nao sabe, ou base fora da tabela) nao barram. */
export function retiradaAtendeServico(u: UnidadeRetiradaAzul, servico: string | null): boolean {
  if (!servico || u.servicos.length === 0) return true;
  return u.servicos.includes(servico.toUpperCase());
}

/**
 * Aviso, sem travar, quando a base pode mudar o frete. Teste de 21/12/2026 (26869,
 * Guarulhos, 3 kg): a cotacao da Azul ignora BaseDestino e cota pelo CEP; na mesma
 * cidade o preco e igual em qualquer base, mas em outra cidade o STANDARD muda
 * (231,78 a 249,78 em SP) e o prazo tambem (Sao Jose do Rio Preto +1 dia).
 */
export function avisoFreteDaBaseAzul(escolhida: UnidadeRetiradaAzul | null, destino: { cidade: string; uf: string }): string | null {
  if (!escolhida || !escolhida.cidade) return null;
  if (chaveTexto(escolhida.cidade) === chaveTexto(destino.cidade) && chaveTexto(escolhida.uf) === chaveTexto(destino.uf)) return null;
  return `O frete pode mudar com esta base: ${escolhida.base} fica em ${escolhida.cidade}/${escolhida.uf}, e o frete da proposta foi cotado para ${destino.cidade}/${destino.uf}.`;
}

/**
 * NOVA AWB DEPOIS DE CANCELAMENTO REGISTRADO (decisao do Everton, 21/12/2026, caso 26869).
 * AWB cancelada com motivo gravado libera a emissao de outra; sem motivo, segue travada.
 * A trava de AWB em dobro (AWB ativa ou conhecimento no despacho) nao muda.
 */
export function cancelamentoLiberaNovaAwb(azul: { azulAwb: string | null | undefined; azulStatus: string | null | undefined; motivo: string | null | undefined }): boolean {
  return azul.azulStatus === "CANCELADA" && Boolean(String(azul.azulAwb ?? "").trim()) && Boolean(String(azul.motivo ?? "").trim());
}

/**
 * A reserva da nova emissao precisa de `azul_awb` nulo (check do banco); o numero da AWB
 * cancelada fica no motivo: "AWB 28143345: Base de retirada errada ...". Idempotente.
 */
export function motivoComAwbCancelada(awb: string, motivo: string): string {
  const m = String(motivo ?? "").trim();
  const prefixo = `AWB ${String(awb ?? "").trim()}:`;
  return m.startsWith(prefixo) ? m : `${prefixo} ${m}`;
}

/** Mesma AWB, com ou sem o prefixo 577 e o traco ("577-28143345" = "28143345"). */
export function mesmaAwbAzul(a: string | null | undefined, b: string | null | undefined): boolean {
  const n = (v: string | null | undefined) => {
    const d = String(v ?? "").replace(/\D/g, "");
    return d.length === 11 && d.startsWith("577") ? d.slice(3) : d;
  };
  const x = n(a);
  return Boolean(x) && x === n(b);
}

/**
 * NumeroPedido da emissao. A Azul indexa a AWB pelo NumeroPedido (Rastreio por Pedido) e,
 * no 26869 (21/12/2026), devolveu a AWB ja cancelada quando o Vibe emitiu de novo com o
 * mesmo numero. Depois de cancelamento, vai o pedido com a AWB cancelada: "26869-28143345".
 */
export function numeroPedidoDaEmissaoAzul(idInt: number, awbCancelada: string | null | undefined): string {
  const anterior = String(awbCancelada ?? "").replace(/\D/g, "");
  return anterior ? `${idInt}-${anterior}` : String(idInt);
}

export function pesoInicialPorVolume(pesoKg: number | null, qtdVolumes: number | null): number | null {
  if (!pesoKg || pesoKg <= 0) return null;
  const qtd = qtdVolumes && qtdVolumes > 0 ? qtdVolumes : 1;
  return Math.round((pesoKg / qtd) * 1000) / 1000;
}

export type EstadoBotaoAzul = {
  /** Algum motivo para o botao existir neste card. */
  visivel: boolean;
  habilitado: boolean;
  /** Dica do item desligado, ou o numero da AWB quando ja emitida. */
  motivo: string | null;
  /** AWB ja gravada: o menu mostra o numero no lugar do botao. */
  awb: string | null;
};

/**
 * Quando o botao "Emitir AWB Azul" aparece e quando habilita.
 *
 * So aparece para quem a Azul atende de fato (transportadora Azul no cadastro
 * ou frete cotado como Azul); os outros cards nao ganham item morto. Habilita
 * so com CIF + NF-e autorizada + sem AWB e sem emissao em andamento.
 */
export function estadoBotaoAzul(p: {
  transportadoraAzul: boolean;
  modalidade: string | null | undefined;
  nfAutorizada: boolean;
  podeOperar: boolean;
  azulAwb: string | null | undefined;
  azulStatus: string | null | undefined;
  temExpedicao: boolean;
}): EstadoBotaoAzul {
  if (p.azulAwb && p.azulStatus === "CANCELADA") {
    return { visivel: true, habilitado: false, motivo: `AWB Azul ${p.azulAwb} cancelada`, awb: null };
  }
  if (p.azulAwb) return { visivel: true, habilitado: false, motivo: `AWB Azul ${p.azulAwb}`, awb: p.azulAwb };
  if (!p.transportadoraAzul) return { visivel: false, habilitado: false, motivo: null, awb: null };
  const recusa = (motivo: string): EstadoBotaoAzul => ({ visivel: true, habilitado: false, motivo, awb: null });
  if (!p.podeOperar) return recusa("Sem permissão para operar a Expedição.");
  if (p.modalidade !== "CIF") {
    return recusa("A AWB da Azul só é emitida em frete CIF (por conta da empresa). Em FOB o cliente contrata a Azul.");
  }
  if (!p.temExpedicao) return recusa("Salve os dados de expedição do pedido antes de emitir a AWB.");
  if (!p.nfAutorizada) return recusa("A AWB exige NF-e autorizada: a Azul recebe a chave de acesso, a data e o valor da nota.");
  if (p.azulStatus === "EMITINDO") return recusa("Emissão em andamento. Aguarde alguns segundos e recarregue.");
  if (p.azulStatus === "INCERTA") {
    return recusa("Emissão incerta: a Azul não respondeu. Confira no portal da Azul se a AWB foi criada antes de qualquer nova tentativa.");
  }
  return { visivel: true, habilitado: true, motivo: null, awb: null };
}

/**
 * MINUTA AZUL (21/12/2026). O Toolkit da Azul nao imprime a minuta: o unico documento
 * pronto e o DACTE (`DownloadCte/DownloadPDF`), que respondeu HTTP 500 ("Object
 * reference not set...") para a 26831210 (Booked) e para a 50925173 (entregue). A
 * minuta e montada pelo Vibe com os dados da etiqueta (`DadosEtiquetaAzul`), do
 * rastreio (abaixo), da NF-e e da empresa do pedido (pdf/MinutaAzulPdfDocument).
 */
export type DadosRastreioMinuta = {
  emitidaEm: string;
  previsaoEntrega: string;
  status: string;
  pesoRealKg: number | null;
  pesoTaxadoKg: number | null;
  origemUnidade: string;
  destinoUnidade: string;
  destinoCidade: string;
};

/** Primeiro item de `Rastreio/Consultar`; nulo quando a resposta nao tem o formato conhecido. */
export function dadosDoRastreioAzul(value: unknown): DadosRastreioMinuta | null {
  const item = Array.isArray(value) ? value[0] : value;
  if (!item || typeof item !== "object") return null;
  const v = item as Record<string, unknown>;
  return {
    emitidaEm: texto(v.DataHoraEmissao),
    previsaoEntrega: texto(v.DataEntregaPrevisao),
    status: texto(v.CTEStatus),
    pesoRealKg: numero(v.PesoReal),
    pesoTaxadoKg: numero(v.PesoTaxado),
    origemUnidade: texto(v.OrigemUnidade),
    destinoUnidade: texto(v.DestinoUnidade),
    destinoCidade: texto(v.DestinoCidade)
  };
}

/** Participante como a minuta oficial imprime (21/12/2026): endereco em partes. */
export type ParticipanteMinuta = {
  nome: string;
  documento: string;
  logradouro: string;
  numero: string;
  bairro: string;
  complemento: string;
  cep: string;
};

/** "SN", "S/N", "S N", "SEM NUMERO": marca de numero vazio, nao e numero nem complemento. */
export function ehSemNumero(valor: string | null | undefined): boolean {
  const v = String(valor ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  return v === "" || v === "SN" || v === "SEMNUMERO" || v === "SEMNUM";
}

/**
 * Endereco da minuta (21/12/2026, caso 26790): rua e numero na mesma linha, com o
 * complemento se houver; o bairro na linha de baixo. "SN" so quando nao ha numero.
 * A Azul devolve "SN" no Complemento quando a NF-e nao tem complemento: ignorado.
 */
export function linhasDoEnderecoMinuta(p: Pick<ParticipanteMinuta, "logradouro" | "numero" | "complemento" | "bairro">): string[] {
  const numero = ehSemNumero(p.numero) ? "SN" : p.numero.trim();
  const complemento = ehSemNumero(p.complemento) ? "" : p.complemento.trim();
  const rua = [p.logradouro.trim(), numero].filter(Boolean).join(", ") + (complemento ? ` - ${complemento}` : "");
  return [rua, p.bairro.trim()].filter(Boolean);
}

/** Endereco do destinatario gravado no envio da NF-e (payload Focus), se houver. */
export function enderecoDestinatarioDaNota(
  payload: unknown
): Pick<ParticipanteMinuta, "logradouro" | "numero" | "complemento" | "bairro" | "cep"> | null {
  if (!payload || typeof payload !== "object") return null;
  const p = payload as Record<string, unknown>;
  const s = (k: string) => (p[k] === null || p[k] === undefined ? "" : String(p[k]).trim());
  const logradouro = s("logradouro_destinatario");
  if (!logradouro) return null;
  return {
    logradouro,
    numero: s("numero_destinatario"),
    complemento: s("complemento_destinatario"),
    bairro: s("bairro_destinatario"),
    cep: s("cep_destinatario").replace(/\D/g, "")
  };
}

/** AWB como a Azul imprime: "577-" e os 8 digitos ("26831210" -> "577-26831210"). */
export function awbComPrefixo(awb: string): string {
  const d = String(awb ?? "").replace(/\D/g, "");
  if (d.length === 11 && d.startsWith("577")) return `577-${d.slice(3)}`;
  if (d.length === 8) return `577-${d}`;
  return String(awb ?? "").trim();
}

/** Nome do arquivo (abrir e baixar): "Minuta Azul - AWB 577-26831210 - Pedido 26790.pdf". */
export function nomeArquivoAzul(tipo: "Minuta" | "Etiqueta", awb: string, idInt: number, extensao = "pdf"): string {
  return `${tipo} Azul - AWB ${awbComPrefixo(awb)} - Pedido ${idInt}.${extensao}`;
}

export type DadosMinutaAzul = {
  /** Numero do pedido (id_int), no titulo e no nome do arquivo. */
  idInt: number;
  etiqueta: DadosEtiquetaAzul;
  rastreio: DadosRastreioMinuta | null;
  /** Remetente = tomador (Service Taker): a empresa da NF-e, que paga pela conta corrente. */
  remetente: ParticipanteMinuta;
  /** Destinatario: nome e documento da Azul; endereco da NF-e (a Azul tira os tracos e poe "SN" no complemento vazio). */
  destinatario: ParticipanteMinuta;
  /** Base onde o cliente retira: sigla da Azul (etiqueta) e nome/cidade de `azul_unidades` (21/12/2026). */
  retirada: { base: string; nome: string; cidade: string; uf: string } | null;
  nota: { numero: string; serie: string; chave: string; valorTotal: number | null; emitidaEm: string };
  /** Forma de pagamento enviada na emissao: "PX" (conta corrente). O modelo do portal mostra "PP". */
  formaPagamento: string;
  /** AZUL_EDI_SEGURO_PROPRIO = "1". */
  seguroProprio: boolean;
  geradaEm: string;
};
