import type { SupabaseClient } from "@supabase/supabase-js";
import {
  cfopDaDevolucao,
  conferirDevolucaoParaEmitir,
  soDigitos,
  type ItemDaVenda,
  type NotaDeDevolucaoExistente,
  type NotaDeVendaParaDevolucao
} from "@/lib/fiscal/devolucao-venda";
import { TIPO_NOTA_DEVOLUCAO } from "@/lib/fiscal/tipo-nota";

/**
 * A trava da NF-e de DEVOLUÇÃO na rota de emissão (21/12/2026).
 *
 * A tela confere o saldo na criação, mas os itens do rascunho seguem editáveis e
 * a rota pode ser chamada direto. Aqui vale o que está GRAVADO e o payload que a
 * Focus vai receber: chave referenciada, entrada, finalidade 4, CFOP pela UF,
 * sem frete e quantidade dentro do saldo da venda. Só lê; nada é gravado.
 */
export async function problemasDaDevolucaoNaEmissao(
  supabase: SupabaseClient,
  nota: {
    ref: string;
    tipo_documento?: string | null;
    finalidade_emissao?: string | null;
    chave_nfe_referenciada?: string | null;
    modalidade_frete?: string | null;
  },
  payload: Record<string, unknown>
): Promise<string[]> {
  const chave = soDigitos(nota.chave_nfe_referenciada);
  if (chave.length !== 44) return ["A devolução está sem a chave da nota de venda (44 dígitos)."];

  const [{ data: itens, error: erroItens }, { data: venda, error: erroVenda }] = await Promise.all([
    supabase.from("notas_fiscais_itens").select("numero_item, observacao, quantidade, cfop, ativo").eq("ref", nota.ref),
    supabase
      .from("notas_fiscais")
      .select("ref, status, ambiente, tipo_nota, numero_nf, chave_nfe")
      .eq("chave_nfe", chave)
      .neq("ref", nota.ref)
      .maybeSingle()
  ]);
  if (erroItens || erroVenda) return ["Não foi possível ler a devolução e a venda para conferir. Nada foi transmitido."];
  if (!venda) return ["A nota de venda desta chave não está no Vibe. A devolução só sai de venda emitida pelo Vibe."];

  const vendaRef = String((venda as { ref: string }).ref);
  const [{ data: itensVenda, error: erroItensVenda }, { data: outras, error: erroOutras }] = await Promise.all([
    supabase.from("notas_fiscais_itens").select("numero_item, descricao, quantidade, valor_unitario").eq("ref", vendaRef).eq("ativo", true),
    supabase
      .from("notas_fiscais")
      .select("ref, status")
      .eq("tipo_nota", TIPO_NOTA_DEVOLUCAO)
      .eq("chave_nfe_referenciada", chave)
      .neq("ref", nota.ref)
  ]);
  if (erroItensVenda || erroOutras) return ["Não foi possível ler os itens da venda para conferir. Nada foi transmitido."];

  const outrasNotas = (outras ?? []) as Array<{ ref: string; status: string | null }>;
  const outrasDevolucoes: NotaDeDevolucaoExistente[] = [];
  if (outrasNotas.length > 0) {
    const { data: itensOutras, error } = await supabase
      .from("notas_fiscais_itens")
      .select("ref, observacao, quantidade, ativo")
      .in("ref", outrasNotas.map((n) => n.ref));
    if (error) return ["Não foi possível ler as outras devoluções desta venda. Nada foi transmitido."];
    const linhas = (itensOutras ?? []) as Array<{ ref: string; observacao: string | null; quantidade: number | null; ativo: boolean | null }>;
    for (const n of outrasNotas) {
      outrasDevolucoes.push({ ref: n.ref, status: n.status, itens: linhas.filter((l) => l.ref === n.ref) });
    }
  }

  const problemas = conferirDevolucaoParaEmitir({
    nota,
    itens: (itens ?? []) as Array<{ numero_item: number; observacao: string | null; quantidade: number; cfop: string | null; ativo: boolean | null }>,
    venda: venda as NotaDeVendaParaDevolucao,
    itensVenda: ((itensVenda ?? []) as Array<Record<string, unknown>>).map(
      (i): ItemDaVenda => ({
        numero_item: Number(i.numero_item),
        descricao: (i.descricao as string | null) ?? null,
        quantidade: Number(i.quantidade) || 0,
        valor_unitario: Number(i.valor_unitario) || 0
      })
    ),
    outrasDevolucoes
  });

  // O que a Focus vai receber, montado pelo banco.
  const referenciadas = Array.isArray(payload.notas_referenciadas) ? (payload.notas_referenciadas as Array<Record<string, unknown>>) : [];
  if (!referenciadas.some((r) => soDigitos(r.chave_nfe) === chave)) {
    problemas.push("O payload da devolução não leva a chave da venda em notas referenciadas.");
  }
  const cfopEsperado = cfopDaDevolucao(String(payload.uf_emitente ?? ""), String(payload.uf_destinatario ?? ""));
  const itensPayload = Array.isArray(payload.items) ? (payload.items as Array<Record<string, unknown>>) : [];
  if (cfopEsperado && itensPayload.some((i) => String(i.cfop ?? "") !== cfopEsperado)) {
    problemas.push(
      `O cliente é de ${String(payload.uf_destinatario)} e a empresa de ${String(payload.uf_emitente)}: os itens têm de sair com CFOP ${cfopEsperado}.`
    );
  }
  return problemas;
}
