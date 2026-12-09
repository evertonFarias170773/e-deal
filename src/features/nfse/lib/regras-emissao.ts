/**
 * NFS-e emitida pela Fila de Notas Fiscais — as regras, sem tela e sem banco.
 *
 * Módulo puro (sem imports): é lido pelo botão da Fila, pela janela "Gerar
 * NFS-e" e pelas rotas `/api/fiscal/rascunho-nfse` e `/api/fiscal/consultar-nfse`.
 * A tela e o servidor decidem pela MESMA função; se divergissem, a tela
 * ofereceria o que a rota recusa.
 *
 * O CAMINHO
 *   botão "NFS-e" na linha do pedido → janela → rota de rascunho (chama
 *   `fn_criar_rascunho_nfse` como servidor) → rota oficial de emissão
 *   (`/api/fiscal/emitir-nfse`) → acompanhamento pela rota de consulta, com o
 *   status LIDO DO BANCO. A tela nunca escreve em `notas_servico`.
 */

/**
 * O serviço que a janela traz escolhido (`nfse_servicos_padrao.id`): 13.05.01,
 * NBS 121011000. Os serviços em si vêm do cadastro, lidos pelo servidor.
 */
export const SERVICO_NFSE = { id: 1, codigo: "13.05.01", nbs: "121011000", nome: "Serviços de impressão / composição gráfica" } as const;

/** Um serviço de `nfse_servicos_padrao`, como a janela e a rota o enxergam. */
export type ServicoNfse = {
  id: number;
  nome: string;
  /** `codigo_servico`: o código de tributação (ex.: "13.05.01"). */
  codigo: string | null;
  /** `codigo_nbs`. */
  nbs: string | null;
  /** `descricao_padrao`. */
  descricao: string | null;
  ativo: boolean;
};

/**
 * O NBS que a nota recebe HOJE, seja qual for o serviço escolhido.
 *
 * `fn_criar_rascunho_nfse` copia do serviço o código de tributação, mas NÃO o
 * NBS: a nota nasce sem ele e o gatilho da tabela grava este padrão. Enquanto
 * for assim, um serviço com outro NBS geraria nota com o NBS errado sem ninguém
 * ver — por isso `conferirServico` o recusa. Quando a função do banco passar a
 * copiar o NBS do serviço, esta trava sai.
 */
export const NBS_GRAVADO_PELO_BANCO = "121011000";

export type ConferenciaDoServico = { ok: true } | { ok: false; motivo: string };

/**
 * O serviço pode ser usado num rascunho? Existe, está ativo, tem código de
 * tributação e NBS de 9 dígitos — e o NBS é o que o banco vai gravar.
 */
export function conferirServico(servico: ServicoNfse | null | undefined): ConferenciaDoServico {
  if (!servico) return { ok: false, motivo: "Serviço não encontrado no cadastro de serviços da NFS-e." };
  if (!servico.ativo) return { ok: false, motivo: `O serviço "${servico.nome}" está inativo.` };
  if (!/\d/.test(String(servico.codigo ?? ""))) {
    return { ok: false, motivo: `O serviço "${servico.nome}" está sem código de tributação no cadastro.` };
  }
  const nbs = String(servico.nbs ?? "").replace(/\D/g, "");
  if (nbs.length !== 9) {
    return { ok: false, motivo: `O serviço "${servico.nome}" está sem NBS de 9 dígitos no cadastro.` };
  }
  if (nbs !== NBS_GRAVADO_PELO_BANCO) {
    return {
      ok: false,
      motivo:
        `O serviço "${servico.nome}" tem NBS ${nbs}, mas o banco ainda grava ${NBS_GRAVADO_PELO_BANCO} em toda nota. ` +
        "A emissão com este serviço depende de um ajuste no banco."
    };
  }
  return { ok: true };
}

/**
 * Nome do arquivo baixado: "NFS-e-14-Pedido-23248.pdf". Sem o número da NFS-e
 * (não deveria acontecer em nota autorizada), vai a referência interna.
 */
export function nomeDoArquivoNfse(entrada: {
  numeroNfse: string | number | null | undefined;
  idInt: number | null | undefined;
  ref: string;
  tipo: "pdf" | "xml";
}): string {
  const limpar = (valor: unknown) => String(valor ?? "").replace(/[^0-9A-Za-z]+/g, "");
  const numero = limpar(entrada.numeroNfse);
  const pedido = Number(entrada.idInt) > 0 ? String(Math.trunc(Number(entrada.idInt))) : "";
  const partes = ["NFS-e", numero || String(entrada.ref).replace(/[^0-9A-Za-z-]+/g, "")];
  if (pedido) partes.push("Pedido", pedido);
  return `${partes.join("-")}.${entrada.tipo}`;
}

/**
 * Empresas que podem emitir NFS-e pela Fila. LISTA FECHADA NO CÓDIGO, de
 * propósito: ligar `habilita_nfse` no cadastro de outra empresa não a libera.
 * 1 = Ideal Gráfica (desde 08/12/2026), 2 = Ideal Birô. A E3 (3) e a Lisiton
 * (4) seguem fora.
 *
 * Liberar a empresa aqui não muda o ambiente: ele vem de
 * `empresas.ambiente_nfse`. O fluxo do n8n escolhe a Focus (homologação ou
 * produção) pelo ambiente gravado na nota.
 */
export const EMPRESAS_NFSE_LIBERADAS: readonly number[] = [1, 2];

/**
 * Empresa emitente a partir do texto de `propostas.empresa`.
 *
 * É a MESMA regra de `resolverEmpresaEmitente` (features/nfe/services/nfe.service)
 * e de `getFaturaveisPropostas`, que monta a Fila. Fica repetida aqui porque
 * aquele arquivo é do navegador e não pode ser importado por uma rota; o teste
 * `nfse-regras-emissao.test.mts` trava os mesmos casos.
 */
export function empresaEmitenteDoTexto(empresaTexto: string | null | undefined): number {
  const texto = (empresaTexto || "").toUpperCase();
  if (texto.includes("BIRO") || texto.includes("BIRÔ")) return 2;
  if (texto.includes("E3")) return 3;
  return 1;
}

export function empresaLiberadaParaNfse(idEmpresa: number | null | undefined): boolean {
  return typeof idEmpresa === "number" && EMPRESAS_NFSE_LIBERADAS.includes(idEmpresa);
}

/* ------------------------------------------------------------------ status */

/**
 * O que cada status de `notas_servico` significa para o pedido.
 *
 * Quem grava cada um (conferido em 06/10/2026):
 *   PENDENTE            `fn_criar_rascunho_nfse` (rascunho novo)
 *   PRONTA_PARA_ENVIO   `fn_preparar_envio_nfse`, primeiro nó da emissão
 *   ERRO_VALIDACAO      `fn_preparar_envio_nfse`, quando a conferência bloqueia
 *   PROCESSANDO         n8n, depois que a Focus aceita o envio
 *   ERRO_ENVIO          n8n, quando a Focus recusa o envio
 *   AUTORIZADA          n8n, na consulta (ou no próprio envio)
 *   ERRO_AUTORIZACAO    n8n, quando a prefeitura recusa
 *   CANCELADA           n8n, na consulta de nota cancelada
 *   RETORNO_FOCUS       n8n, quando o retorno da Focus não foi reconhecido
 *   REJEITADA, DENEGADA previstos na rota de emitir e no fluxo; nunca vistos na tabela
 */
export type SituacaoDaNfse =
  /** Documento fiscal emitido: nada mais se cria para o pedido. */
  | "AUTORIZADA"
  /** Rascunho ainda não enviado: reabre o mesmo. */
  | "RASCUNHO"
  /** Em trânsito ou em estado que o Vibe não reconhece: ninguém mexe. */
  | "EM_ANALISE"
  /** O envio falhou antes de virar nota: reenvia a MESMA nota. */
  | "REENVIAR"
  /** A nota morreu (recusada pela prefeitura ou cancelada): pode nascer outra. */
  | "ENCERRADA";

const SITUACAO_POR_STATUS: Record<string, SituacaoDaNfse> = {
  AUTORIZADA: "AUTORIZADA",
  PENDENTE: "RASCUNHO",
  PRONTA_PARA_ENVIO: "RASCUNHO",
  ERRO_ENVIO: "REENVIAR",
  // A conferência bloqueou antes do envio (dado de cadastro): corrigido o
  // cadastro, é a mesma nota que segue. A rota de emitir aceita este status.
  ERRO_VALIDACAO: "REENVIAR",
  ERRO_AUTORIZACAO: "ENCERRADA",
  CANCELADA: "ENCERRADA",
  REJEITADA: "ENCERRADA",
  DENEGADA: "ENCERRADA"
};

/**
 * Lista FECHADA: `PROCESSANDO*`, `RETORNO_FOCUS` e qualquer status que não
 * esteja no mapa caem em "em análise". Status novo no fluxo nunca vira, por
 * engano, permissão para emitir de novo.
 */
export function situacaoDoStatus(status: string | null | undefined): SituacaoDaNfse {
  const chave = String(status ?? "").trim().toUpperCase();
  return SITUACAO_POR_STATUS[chave] ?? "EM_ANALISE";
}

/** Só nota em análise é consultada na Focus; as outras já têm desfecho no banco. */
export function statusPedeConsulta(status: string | null | undefined): boolean {
  return situacaoDoStatus(status) === "EM_ANALISE";
}

export type NotaDeServicoDoPedido = {
  ref: string;
  status: string | null;
  numero_nfse?: string | number | null;
  created_at?: string | null;
};

export type DecisaoDoPedido<N extends NotaDeServicoDoPedido> =
  /** Pedido sem nota viva: cria rascunho. `encerrada` é a última que morreu, se houver. */
  | { acao: "CRIAR"; nota: null; encerrada: N | null }
  | { acao: "MOSTRAR_AUTORIZADA"; nota: N }
  | { acao: "REABRIR_RASCUNHO"; nota: N }
  | { acao: "REENVIAR"; nota: N }
  | { acao: "EM_ANALISE"; nota: N };

function maisRecentePrimeiro<N extends NotaDeServicoDoPedido>(a: N, b: N): number {
  const porData = String(b.created_at ?? "").localeCompare(String(a.created_at ?? ""));
  return porData !== 0 ? porData : String(b.ref).localeCompare(String(a.ref));
}

/**
 * O que fazer com o pedido, dadas TODAS as notas de serviço dele.
 *
 *   1. alguma AUTORIZADA      → mostra a nota (a mais recente); nada se cria;
 *   2. alguma em análise      → espera; nada se cria;
 *   3. senão, vale a nota MAIS RECENTE: rascunho reabre, erro de envio reenvia,
 *      nota encerrada (ou nenhuma) permite rascunho novo.
 *
 * O passo 3 olha só a mais recente de propósito: rascunho errado não se edita,
 * cria-se outro, e o antigo fica para trás sem voltar a mandar no pedido.
 */
export function decidirNfseDoPedido<N extends NotaDeServicoDoPedido>(notas: readonly N[]): DecisaoDoPedido<N> {
  const ordenadas = [...notas].sort(maisRecentePrimeiro);
  const autorizada = ordenadas.find((n) => situacaoDoStatus(n.status) === "AUTORIZADA");
  if (autorizada) return { acao: "MOSTRAR_AUTORIZADA", nota: autorizada };
  const emAnalise = ordenadas.find((n) => situacaoDoStatus(n.status) === "EM_ANALISE");
  if (emAnalise) return { acao: "EM_ANALISE", nota: emAnalise };

  const ultima = ordenadas[0];
  if (!ultima) return { acao: "CRIAR", nota: null, encerrada: null };
  const situacao = situacaoDoStatus(ultima.status);
  if (situacao === "RASCUNHO") return { acao: "REABRIR_RASCUNHO", nota: ultima };
  if (situacao === "REENVIAR") return { acao: "REENVIAR", nota: ultima };
  return { acao: "CRIAR", nota: null, encerrada: ultima };
}

/** Rascunho ou envio com erro podem ser trocados por um rascunho novo, a pedido de quem emite. */
export function decisaoPermiteRascunhoNovo(acao: DecisaoDoPedido<NotaDeServicoDoPedido>["acao"]): boolean {
  return acao === "CRIAR" || acao === "REABRIR_RASCUNHO" || acao === "REENVIAR";
}

/** O texto do botão da Fila, pelo estado da NFS-e do pedido. */
export function rotuloDoBotaoNfse(decisao: DecisaoDoPedido<NotaDeServicoDoPedido>): string {
  if (decisao.acao === "MOSTRAR_AUTORIZADA") {
    const numero = String(decisao.nota.numero_nfse ?? "").trim();
    return numero ? `NFS-e nº ${numero}` : "NFS-e autorizada";
  }
  if (decisao.acao === "EM_ANALISE") return "NFS-e em análise";
  if (decisao.acao === "REENVIAR") return "NFS-e (reenviar)";
  return "NFS-e";
}

/* --------------------------------------------------------------- descrição */

/** Limite da Focus para `descricao_servico`, que é onde `discriminacao` vai. */
export const LIMITE_DESCRICAO_NFSE = 1000;

/**
 * Versão da composição da janela "NFS-e · Pedido" (04/11/2026). A janela manda
 * este valor ao criar o rascunho; a rota recusa outro. Uma aba aberta antes de
 * uma publicação continua rodando o código antigo até ser recarregada: foi assim
 * que a frase do pagamento ainda caiu nas informações complementares depois do
 * 6e123a7b. Mude o valor quando a composição da nota mudar.
 */
export const VERSAO_DA_JANELA_NFSE = "2026-11-30.1";

export type ItemDoPedidoParaNfse = {
  nome: string | null;
  /** Nome na nota fiscal copiado do produto na venda (30/11/2026). */
  nomeFiscal?: string | null;
  quantidade: number | null;
  valorUnitario: number | null;
  /** Subtotal gravado do item (quantidade × unitário + fixo + acréscimo das variações). */
  subtotal?: number | null;
};

/**
 * O unitário que a nota mostra (10/11/2026, item "Tirante 120cm" do 24847).
 *
 * A MESMA regra da NF-e (`valoresDosItensDaNota`, em nfe/lib/valor-item-nfe.ts):
 * o total do item é o SUBTOTAL gravado (que já tem o valor fixo do lote e o
 * acréscimo das variações), e o unitário é esse total dividido pela quantidade,
 * em 10 casas. O valor fixo fica embutido no unitário, sem linha separada. No
 * 24847: 1.100 x R$ 3,50 + R$ 20,00 de fixo = R$ 3.870,00, unitário
 * R$ 3,5181818182, e 1.100 x 3,5181818182 arredonda no centavo para 3.870,00.
 *
 * Copiada, não importada, porque este módulo não tem imports; o teste
 * nfse-valor-fixo confere que as duas dão o mesmo número.
 *
 * Sem subtotal gravado vale quantidade × unitário, e o unitário fica o do pedido.
 */
export function valoresDoItemNaNota(item: ItemDoPedidoParaNfse): { subtotal: number; unitario: number } | null {
  const quantidade = Number(item.quantidade);
  const unitarioDoPedido = Number(item.valorUnitario);
  const gravado = Number(item.subtotal);
  const temQuantidade = Number.isFinite(quantidade) && quantidade > 0;
  if (item.subtotal != null && Number.isFinite(gravado) && gravado > 0) {
    return { subtotal: gravado, unitario: temQuantidade ? Number((gravado / quantidade).toFixed(10)) : 0 };
  }
  if (temQuantidade && Number.isFinite(unitarioDoPedido) && unitarioDoPedido > 0) {
    return { subtotal: Math.round(quantidade * unitarioDoPedido * 100) / 100, unitario: unitarioDoPedido };
  }
  return null;
}

/**
 * Unitário em reais com as casas que ele tem: no mínimo 2, no máximo 10, sem
 * zero sobrando no fim ("R$ 3,50", "R$ 0,2044444444"). Com 2 casas o unitário do
 * item com valor fixo não fecharia a conta (1.100 x 3,52 = 3.872,00).
 */
export function moedaDoUnitario(valor: number): string {
  if (!Number.isFinite(valor)) return "R$ 0,00";
  const [inteiro, casas] = valor.toFixed(10).split(".");
  const decimais = casas.replace(/0+$/, "").padEnd(2, "0");
  return `R$ ${inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, ".")},${decimais}`;
}

/** "1.100 x Tirante 120cm - R$ 3,5181818182 un. - Subtotal R$ 3.870,00". */
function linhaDoItem(item: ItemDoPedidoParaNfse): string {
  const nome = nomeNaDescricao(item);
  if (!nome) return "";
  const quantidade = Number(item.quantidade);
  const qtd = Number.isFinite(quantidade) && quantidade > 0 ? `${quantidade.toLocaleString("pt-BR")} x ` : "";
  const valores = valoresDoItemNaNota(item);
  if (!valores) return `${qtd}${nome}`;
  const unitario = valores.unitario > 0 ? ` - ${moedaDoUnitario(valores.unitario)} un.` : "";
  return `${qtd}${nome}${unitario} - Subtotal ${moeda(valores.subtotal)}`;
}

/**
 * O desconto do pedido para a descrição (16/10/2026, nota 138 do 23733).
 *
 * O desconto de TABELA ESPECIAL não é gravado por item: sobrevive só no total
 * do pedido. A janela o DERIVA: `fator` é `propostas.valor` dividido pela soma
 * dos subtotais (o mesmo `fatorDoDesconto` do valor sugerido), e o desconto é
 * a diferença entre o bruto dos itens e o total. O rótulo diz "tabela especial"
 * só quando o pedido tem SÓ esse desconto e o percentual derivado bate com o
 * cadastrado; senão sai "Desconto (x%)".
 */
export type DescontoParaDescricao = {
  fator: number;
  percentualTabelaEspecial: number | null;
  temOutroDesconto: boolean;
};

/**
 * O "Valor Unit R$ …" que alguns produtos de serviço trazem no NOME do
 * cadastro ("* Horas Tratam de Imagem - Valor Unit R$ 190,00"). É o preço de
 * tabela, não o cobrado: sai da descrição da nota.
 */
export function nomeSemValorUnitDoCadastro(nome: string | null | undefined): string {
  return String(nome ?? "")
    .replace(/\s*-?\s*Valor\s+Unit\.?\s*(R\$)?\s*[\d.]+(,\d{1,2})?\s*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * O nome do item na descrição: o nome fiscal do produto, como foi digitado (sem a
 * limpeza do nome comercial); sem ele, o nome de sempre. A mesma regra da NF-e
 * (`nomeDoItemNaNota`, em fiscal/lib/nome-fiscal.ts), repetida aqui porque este
 * módulo não tem imports.
 */
function nomeNaDescricao(item: ItemDoPedidoParaNfse): string {
  const fiscal = item.nomeFiscal ?? "";
  return fiscal.trim() ? fiscal : nomeSemValorUnitDoCadastro(item.nome);
}

function percentualFormatado(valor: number): string {
  const arredondado = Math.round(valor * 100) / 100;
  return Number.isInteger(arredondado) ? String(arredondado) : arredondado.toFixed(2).replace(".", ",");
}

function moeda(valor: number): string {
  const [inteiro, centavos] = (Math.round(valor * 100) / 100).toFixed(2).split(".");
  return `R$ ${inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, ".")},${centavos}`;
}

/**
 * Uma linha por item, que fecha a conta (quantidade x unitário = subtotal):
 *   "100 x Ingresso MOBI - R$ 1,50 un. - Subtotal R$ 150,00".
 * O unitário e o subtotal são os da nota (`valoresDoItemNaNota`). Texto de
 * partida, editável.
 *
 * Com desconto derivável (`desconto.fator` < 1 e subtotal em todos os itens),
 * o texto fecha com o desconto e o total:
 *   1 x Horas Tratam de Imagem - R$ 100,00 un. - Subtotal R$ 100,00
 *   Desconto tabela especial (10%): - R$ 10,00
 *   Total: R$ 90,00
 */
export function descricaoDosItens(idInt: number, itens: readonly ItemDoPedidoParaNfse[], desconto?: DescontoParaDescricao | null): string {
  const comDesconto = linhasComDesconto(itens, desconto);
  if (comDesconto) return [`Pedido ${idInt}`, ...comDesconto].join("\n");
  return [`Pedido ${idInt}`, ...itens.map(linhaDoItem).filter(Boolean)].join("\n");
}

/** As linhas da descrição com desconto, ou `null` quando não há desconto a mostrar. */
function linhasComDesconto(itens: readonly ItemDoPedidoParaNfse[], desconto?: DescontoParaDescricao | null): string[] | null {
  if (!desconto) return null;
  const fator = Number(desconto.fator);
  if (!(fator > 0 && fator < 1)) return null;

  const validos = itens.filter((item) => nomeNaDescricao(item) !== "");
  if (validos.length === 0) return null;
  // Sem subtotal em algum item não dá para derivar o bruto com segurança.
  if (validos.some((item) => !(Number(item.subtotal) > 0))) return null;

  const brutoCentavos = validos.reduce((soma, item) => soma + Math.round(Number(item.subtotal) * 100), 0);
  const totalCentavos = Math.round((brutoCentavos / 100) * fator * 100);
  const descontoCentavos = brutoCentavos - totalCentavos;
  if (descontoCentavos <= 0) return null;

  const percentualDerivado = (descontoCentavos / brutoCentavos) * 100;
  const tabela = Number(desconto.percentualTabelaEspecial);
  const ehTabelaEspecial =
    tabela > 0 && !desconto.temOutroDesconto && Math.abs(percentualDerivado - tabela) <= 0.05;
  const rotulo = ehTabelaEspecial
    ? `Desconto tabela especial (${percentualFormatado(tabela)}%)`
    : `Desconto (${percentualFormatado(percentualDerivado)}%)`;

  return [...validos.map(linhaDoItem),`${rotulo}: - ${moeda(descontoCentavos / 100)}`, `Total: ${moeda(totalCentavos / 100)}`];
}

export type ConferenciaDaDescricao = { ok: true; texto: string } | { ok: false; motivo: string };

/** A descrição que vai para a nota: sem espaço nas pontas, de 1 a 1000 caracteres. */
export function conferirDescricao(texto: unknown): ConferenciaDaDescricao {
  const limpo = typeof texto === "string" ? texto.replace(/\r\n/g, "\n").trim() : "";
  if (!limpo) return { ok: false, motivo: "Informe a descrição do serviço." };
  if (limpo.length > LIMITE_DESCRICAO_NFSE) {
    return {
      ok: false,
      motivo: `A descrição tem ${limpo.length} caracteres. O limite é ${LIMITE_DESCRICAO_NFSE}.`
    };
  }
  return { ok: true, texto: limpo };
}

/* ------------------------------------------------------------------- valor */

export type ConferenciaDoValor = { ok: true; valor: number } | { ok: false; motivo: string };

/** Valor do serviço: número maior que zero, com duas casas. Aceita "1.234,56". */
export function conferirValor(entrada: unknown): ConferenciaDoValor {
  let numero: number;
  if (typeof entrada === "number") numero = entrada;
  else if (typeof entrada === "string" && entrada.trim()) {
    const texto = entrada.trim().replace(/[R$\s]/g, "");
    numero = Number(texto.includes(",") ? texto.replace(/\./g, "").replace(",", ".") : texto);
  } else numero = Number.NaN;
  if (!Number.isFinite(numero) || numero <= 0) return { ok: false, motivo: "Informe um valor maior que zero." };
  const arredondado = Math.round(numero * 100) / 100;
  if (arredondado <= 0) return { ok: false, motivo: "Informe um valor maior que zero." };
  return { ok: true, valor: arredondado };
}

/** O valor informado difere do total do pedido? (centavo a centavo) */
export function valorDifereDoPedido(valor: number, totalDoPedido: number | null | undefined): boolean {
  const total = Number(totalDoPedido);
  if (!Number.isFinite(total)) return false;
  return Math.round(valor * 100) !== Math.round(total * 100);
}

/* ----------------------------------------------------------------- tomador */

/** CPF (11 dígitos) ou CNPJ (14). Sem um dos dois o rascunho não nasce. */
export function documentoDoTomador(documento: string | null | undefined): { ok: boolean; tipo: "CPF" | "CNPJ" | null } {
  const digitos = String(documento ?? "").replace(/\D/g, "");
  if (digitos.length === 11) return { ok: true, tipo: "CPF" };
  if (digitos.length === 14) return { ok: true, tipo: "CNPJ" };
  return { ok: false, tipo: null };
}

export type ConferenciaDoEndereco = { ok: true; idEndereco: string | null } | { ok: false; motivo: string };

/**
 * O endereço do tomador: escolha obrigatória quando o cliente tem algum, e tem
 * de ser um dos dele. Cliente sem endereço segue sem (a nota sai sem endereço).
 */
export function conferirEndereco(escolhido: unknown, idsDoCliente: readonly string[]): ConferenciaDoEndereco {
  const id = typeof escolhido === "string" ? escolhido.trim().toLowerCase() : "";
  if (idsDoCliente.length === 0) {
    return id
      ? { ok: false, motivo: "O endereço informado não pertence ao tomador." }
      : { ok: true, idEndereco: null };
  }
  if (!id) return { ok: false, motivo: "Escolha o endereço do tomador." };
  const doCliente = idsDoCliente.find((candidato) => candidato.toLowerCase() === id);
  if (!doCliente) return { ok: false, motivo: "O endereço informado não pertence ao tomador." };
  return { ok: true, idEndereco: doCliente };
}

/* ---------------------------------------------------------- acompanhamento */

/** A janela consulta a cada 15 s, no máximo 20 vezes (5 minutos), e então para. */
export const INTERVALO_CONSULTA_NFSE_MS = 15_000;
export const MAXIMO_DE_CONSULTAS_NFSE = 20;

export type AmbienteDaEmpresa = "producao" | "homologacao" | null;

export function ambienteDaEmpresa(valor: string | null | undefined): AmbienteDaEmpresa {
  const texto = String(valor ?? "").trim().toLowerCase();
  return texto === "producao" || texto === "homologacao" ? texto : null;
}

/* ----------------------------------------------------------- NBS editável */

/**
 * NBS EDITÁVEL PELO ADMINISTRADOR (16/10/2026).
 *
 * Só em rascunho: os status que ainda não viraram documento nem estão em
 * trânsito, e sem número de NFS-e. É a mesma lista fechada que
 * `fn_definir_nbs_rascunho_nfse` confere no banco. Quem não é administrador
 * continua com o NBS que a nota tem.
 */
export const STATUS_COM_NBS_EDITAVEL = ["PENDENTE", "PRONTA_PARA_ENVIO", "ERRO_VALIDACAO", "ERRO_ENVIO"] as const;

export function nbsEditavelNaNota(nota: { status: string | null | undefined; numero_nfse?: string | number | null }): boolean {
  const status = String(nota.status ?? "").trim().toUpperCase();
  return (
    (STATUS_COM_NBS_EDITAVEL as readonly string[]).includes(status) &&
    String(nota.numero_nfse ?? "").trim() === ""
  );
}

/** NBS digitado: exatamente 9 dígitos numéricos (espaços nas pontas ignorados). */
export function conferirNbsDigitado(valor: string | null | undefined): { ok: true; nbs: string } | { ok: false; motivo: string } {
  const nbs = String(valor ?? "").trim();
  if (!/^[0-9]{9}$/.test(nbs)) return { ok: false, motivo: "O NBS tem de ter exatamente 9 dígitos numéricos, sem pontos." };
  return { ok: true, nbs };
}

/** A recusa de `fn_definir_nbs_rascunho_nfse`, em texto para quem está na tela. */
export function mensagemDaRecusaDoNbs(motivo: string | null | undefined): string {
  switch (String(motivo ?? "")) {
    case "NBS_INVALIDO":
      return "O NBS tem de ter exatamente 9 dígitos numéricos, sem pontos.";
    case "STATUS_NAO_EDITAVEL":
      return "O NBS só muda em rascunho. Esta nota já foi enviada ou autorizada.";
    case "NOTA_NAO_ENCONTRADA":
      return "Nota de serviço não encontrada.";
    case "NOTA_MUDOU":
      return "A nota mudou desde que a janela foi aberta. Nada foi gravado; leia de novo e confira.";
    default:
      return "Não foi possível gravar o NBS.";
  }
}
