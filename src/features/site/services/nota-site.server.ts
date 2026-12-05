/**
 * Arquivo (PDF/XML) de uma nota autorizada de uma proposta, para a conta do site
 * (05/12/2026). Separado do painel para ficar com dependências mínimas.
 *
 * Quem chama JÁ conferiu o escopo da sessão (painel-site.server, arquivoDaNota).
 * A nota é relida pela `ref` E pelo número da proposta, com o filtro do detalhe
 * (AUTORIZADA, produção, não cancelada); o caminho no bucket é montado aqui
 * (`<ref>/danfe.pdf` | `<ref>/nfe.xml`), nunca vem da requisição. O arquivo passa
 * pelo servidor: nenhum link do Storage nem credencial sai. Só leitura.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { nomeDoDocumentoFiscal } from "@/lib/fiscal/nome-documento";

const BUCKET_NOTAS = "nfe-documentos";
const temArquivo = (v: unknown) => String(v ?? "").trim() !== "";

export type ArquivoDaNotaLido =
  | { tipo: "ok"; conteudo: Blob; nome: string; contentType: string }
  | { tipo: "nao_encontrado"; mensagem: string };

/** Lê o arquivo da nota `ref` da proposta `numero`. */
export async function lerArquivoDaNotaDaProposta(
  service: SupabaseClient,
  numero: number,
  ref: string,
  arquivo: "pdf" | "xml"
): Promise<ArquivoDaNotaLido> {
  const naoAchou = { tipo: "nao_encontrado" as const, mensagem: "Nota fiscal não encontrada neste pedido." };
  const [nfe, nfse] = await Promise.all([
    service
      .from("notas_fiscais")
      .select("ref, numero_nf, url_danfe, url_xml")
      .eq("ref", ref)
      .eq("id_int", numero)
      .eq("status", "AUTORIZADA")
      .eq("ambiente", "producao")
      .is("data_cancelamento", null)
      .maybeSingle(),
    service
      .from("notas_servico")
      .select("ref, numero_nfse, url_pdf, url_xml")
      .eq("ref", ref)
      .eq("id_int", numero)
      .eq("status", "AUTORIZADA")
      .eq("ambiente", "producao")
      .is("data_cancelamento", null)
      .maybeSingle()
  ]);
  if (nfe.error || nfse.error) throw new Error(`falha ao ler a nota: ${(nfe.error ?? nfse.error)?.message}`);

  let numeroNota: unknown;
  let gravado: unknown;
  let modelo: "nfe" | "nfse";
  if (nfe.data) {
    modelo = "nfe";
    numeroNota = nfe.data.numero_nf;
    gravado = arquivo === "pdf" ? nfe.data.url_danfe : nfe.data.url_xml;
  } else if (nfse.data) {
    modelo = "nfse";
    numeroNota = nfse.data.numero_nfse;
    gravado = arquivo === "pdf" ? nfse.data.url_pdf : nfse.data.url_xml;
  } else {
    return naoAchou;
  }
  if (!temArquivo(gravado)) return { tipo: "nao_encontrado", mensagem: `Esta nota não tem ${arquivo === "pdf" ? "PDF" : "XML"} guardado.` };

  const caminho = `${ref}/${arquivo === "pdf" ? "danfe.pdf" : "nfe.xml"}`;
  const { data: conteudo, error: erroDownload } = await service.storage.from(BUCKET_NOTAS).download(caminho);
  if (erroDownload || !conteudo) {
    console.error(`[site-conta-nota] arquivo ausente ${caminho}:`, erroDownload?.message);
    return { tipo: "nao_encontrado", mensagem: "O arquivo desta nota não foi encontrado. Fale com o seu vendedor." };
  }
  return {
    tipo: "ok",
    conteudo,
    nome: nomeDoDocumentoFiscal({ modelo, numero: numeroNota as string | number | null, idInt: numero, ref, tipo: arquivo }),
    contentType: arquivo === "pdf" ? "application/pdf" : "application/xml; charset=utf-8"
  };
}
