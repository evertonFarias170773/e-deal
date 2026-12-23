import { getSupabaseClient } from "@/lib/supabase/client";
import { lerChaveNfe, lerNfeXml, parcelasDaNfe, type ChaveLida, type NfeLida } from "../lib/nfe-xml";
import { mensagemErroTitulo } from "../lib/titulos";

/**
 * Contas a Pagar, P5 (10/12/2026): importar o XML da NF-e no "Novo título".
 *
 * 1. Lê o XML (lib/nfe-xml, módulo puro também usado pela captura da Focus depois).
 * 2. Confere o destinatário contra o CNPJ da empresa escolhida no título.
 * 3. Confere se a chave já está lançada nesta empresa (a RPC e o índice único repetem).
 * 4. Garante o fornecedor (RPC cp_fornecedor_garantir: usa, cria a linha de pagamento ou cria o
 *    cadastro FORNECEDOR com os dados do XML).
 * Não grava o título: a tela pré-preenche o formulário e a pessoa salva como rascunho.
 */
export type Importacao = {
  nfe: NfeLida;
  fornecedorId: string;
  fornecedorAcao: "EXISTENTE" | "DADOS_DE_PAGAMENTO_CRIADOS" | "CADASTRO_CRIADO";
  fornecedorCodigo: number | null;
  total: number;
  parcelas: Array<{ vencimento: string; valor: number }>;
  aviso: string;
};

export type ResultadoImportacao = { ok: true; dado: Importacao } | { ok: false; erro: string };

const formatarCnpj = (d: string) =>
  d.length === 14 ? d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5") : d;

/** Destinatário x empresa do título. Exportado para o teste. */
export function conferirDestinatario(nfe: NfeLida, empresa: { nome: string; cnpj: string }): string | null {
  const cnpjEmpresa = empresa.cnpj.replace(/\D/g, "");
  if (!nfe.destinatario.documento) return "O XML não traz o CNPJ do destinatário.";
  if (nfe.destinatario.documento !== cnpjEmpresa) {
    return `Esta NF-e foi emitida para o CNPJ ${formatarCnpj(nfe.destinatario.documento)}${nfe.destinatario.nome ? ` (${nfe.destinatario.nome})` : ""}, não para ${empresa.nome} (CNPJ ${formatarCnpj(cnpjEmpresa)}). Troque a empresa do título ou use o XML certo.`;
  }
  return null;
}

/** Mensagem se a chave já está num título não cancelado da empresa; null se está livre. */
async function chaveJaLancada(chave: string, empresaId: number): Promise<string | null> {
  const client = getSupabaseClient();
  if (!client) return "Supabase não inicializado.";
  const { data, error } = await client
    .from("cp_titulos")
    .select("id")
    .eq("empresa_id", empresaId)
    .eq("chave_acesso", chave)
    .neq("situacao", "CANCELADO")
    .limit(1)
    .maybeSingle();
  if (error) return mensagemErroTitulo(error);
  // Etapa 2: mesma frase para a importação por XML, por chave e pela nota recebida; a tela põe o link.
  return data ? `Esta nota já está lançada no título ${data.id}.` : null;
}

export type LeituraChave = {
  chave: ChaveLida;
  fornecedorId: string;
  fornecedorAcao: Importacao["fornecedorAcao"];
  fornecedorCodigo: number | null;
  fornecedorNome: string;
};

/**
 * Chave de acesso da DANFE (digitada ou lida por leitor de código de barras). Mesma regra de
 * fornecedor da importação do XML (cp_fornecedor_garantir: usa o existente, cria a linha de
 * pagamento de Fornecedor/Transportadora, recusa Cliente e CNPJ duplicado), MAS sem cadastro não
 * cria nada: a chave não traz razão social nem endereço, e a resposta pede o XML (`semCadastro`).
 * Não chama Focus nem SEFAZ.
 */
export async function lerChaveDanfe(
  digitada: string,
  empresa: { id: number }
): Promise<{ ok: true; dado: LeituraChave } | { ok: false; erro: string; semCadastro?: boolean }> {
  const lida = lerChaveNfe(digitada);
  if (!lida.ok) return lida;
  const chave = lida.chave;

  const jaLancada = await chaveJaLancada(chave.chave, empresa.id);
  if (jaLancada) return { ok: false, erro: jaLancada };

  const client = getSupabaseClient();
  if (!client) return { ok: false, erro: "Supabase não inicializado." };
  const { data: cadastros, error: errCad } = await client
    .from("vw_cadastros_lista_completa")
    .select("id")
    .eq("documento_numeros", chave.cnpjEmitente)
    .limit(2);
  if (errCad) return { ok: false, erro: mensagemErroTitulo(errCad) };
  if (!cadastros || cadastros.length === 0) {
    return {
      ok: false,
      semCadastro: true,
      erro: `O emitente desta nota (CNPJ ${formatarCnpj(chave.cnpjEmitente)}) ainda não tem cadastro. A chave não traz razão social nem endereço: use Escolher XML para importar a nota e cadastrar o fornecedor.`
    };
  }

  const { data, error } = await client.rpc("cp_fornecedor_garantir", { p_dados: { documento: chave.cnpjEmitente, chave: chave.chave } });
  if (error) return { ok: false, erro: mensagemErroTitulo(error) };
  const f = data as { cliente_id: string; id_cliente: number | null; nome: string; acao: Importacao["fornecedorAcao"] };
  return {
    ok: true,
    dado: { chave, fornecedorId: f.cliente_id, fornecedorAcao: f.acao, fornecedorCodigo: f.id_cliente, fornecedorNome: f.nome }
  };
}

export async function importarXmlNfe(
  conteudoXml: string,
  empresa: { id: number; nome: string; cnpj: string },
  chaveEsperada = ""
): Promise<ResultadoImportacao> {
  const lido = lerNfeXml(conteudoXml);
  if (!lido.ok) return lido;
  const nfe = lido.nfe;
  // Atalho "Importar XML" do quadro: o arquivo tem que ser o da nota escolhida (antes de tocar no fornecedor).
  if (chaveEsperada && nfe.chave !== chaveEsperada) {
    return { ok: false, erro: `Este XML é da NF-e ${nfe.numero} (chave ${nfe.chave}), não da nota escolhida no quadro (chave ${chaveEsperada}).` };
  }

  const destino = conferirDestinatario(nfe, empresa);
  if (destino) return { ok: false, erro: destino };

  const client = getSupabaseClient();
  if (!client) return { ok: false, erro: "Supabase não inicializado." };

  const jaLancada = await chaveJaLancada(nfe.chave, empresa.id);
  if (jaLancada) return { ok: false, erro: jaLancada };

  const e = nfe.emitente;
  const { data, error } = await client.rpc("cp_fornecedor_garantir", {
    p_dados: {
      documento: e.documento,
      nome: e.nome,
      fantasia: e.fantasia,
      ie: e.ie,
      telefone: e.telefone,
      logradouro: e.endereco.logradouro,
      numero: e.endereco.numero,
      complemento: e.endereco.complemento,
      bairro: e.endereco.bairro,
      cidade: e.endereco.cidade,
      uf: e.endereco.uf,
      cep: e.endereco.cep,
      chave: nfe.chave
    }
  });
  if (error) return { ok: false, erro: mensagemErroTitulo(error) };
  const f = data as { cliente_id: string; id_cliente: number | null; acao: Importacao["fornecedorAcao"] };

  const { total, parcelas, aviso } = parcelasDaNfe(nfe);
  return {
    ok: true,
    dado: { nfe, fornecedorId: f.cliente_id, fornecedorAcao: f.acao, fornecedorCodigo: f.id_cliente, total, parcelas, aviso }
  };
}
