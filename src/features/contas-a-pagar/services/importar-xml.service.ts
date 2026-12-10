import { getSupabaseClient } from "@/lib/supabase/client";
import { lerNfeXml, parcelasDaNfe, type NfeLida } from "../lib/nfe-xml";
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

export async function importarXmlNfe(
  conteudoXml: string,
  empresa: { id: number; nome: string; cnpj: string }
): Promise<ResultadoImportacao> {
  const lido = lerNfeXml(conteudoXml);
  if (!lido.ok) return lido;
  const nfe = lido.nfe;

  const destino = conferirDestinatario(nfe, empresa);
  if (destino) return { ok: false, erro: destino };

  const client = getSupabaseClient();
  if (!client) return { ok: false, erro: "Supabase não inicializado." };

  const { data: existente, error: errExiste } = await client
    .from("cp_titulos")
    .select("id")
    .eq("empresa_id", empresa.id)
    .eq("chave_acesso", nfe.chave)
    .neq("situacao", "CANCELADO")
    .limit(1)
    .maybeSingle();
  if (errExiste) return { ok: false, erro: mensagemErroTitulo(errExiste) };
  if (existente) {
    return { ok: false, erro: `Esta NF-e (chave ${nfe.chave}) já está lançada nesta empresa, no título nº ${existente.id}.` };
  }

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
