/**
 * A situação do frete de um pedido, lida do BANCO no instante da conferência.
 *
 * Uma leitura só para os quatro lugares que travam por frete (19/12/2026,
 * caso 26717):
 *   - a rota `/api/propostas/frete-status` (painel de cobrança do vendedor);
 *   - a área do cliente (`/p/<token>`), que gerava PIX sem conferir o frete;
 *   - a liberação para produção (`liberarPropostaParaProducao`);
 *   - quem mais precisar da mesma resposta.
 * Antes ela morava dentro da rota; o corpo é o mesmo, mais a marca de frete
 * desatualizado (`cotacao_frete.desatualizado`) e a modalidade do pedido.
 *
 * Sem I/O fora o `SupabaseClient` recebido: serve à sessão do usuário (rota,
 * liberação) e à service role (área do cliente). Somente leitura.
 *
 * Regras em `frete-desatualizado.ts`.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  avaliarFreteParaCobranca,
  mensagemFreteDesatualizado,
  type SituacaoFreteCobranca
} from "@/features/orcamentos/services/frete-desatualizado";
import { cepsDivergem } from "@/features/orcamentos/lib/cep-da-cotacao";

type CotacaoRow = { peso: number | null; valor: number | null; servico: string | null; desatualizado: boolean | null; cep: string | null };
type ItemPesoRow = { peso_total: number | null };

export type LeituraSituacaoFrete =
  | { ok: true; situacao: SituacaoFreteCobranca; mensagem: string }
  | { ok: false; erro: string };

export async function lerSituacaoFretePedido(client: SupabaseClient, idInt: number): Promise<LeituraSituacaoFrete> {
  const { data: cotacao, error: erroCotacao } = await client
    .from("cotacao_frete")
    .select("peso, valor, servico, desatualizado, cep")
    .eq("id_int", idInt)
    .eq("escolhido", true)
    .limit(1)
    .maybeSingle<CotacaoRow>();

  if (erroCotacao) return { ok: false, erro: `Nao foi possivel ler a cotacao de frete: ${erroCotacao.message}` };

  // Item cancelado continua com peso_total > 0 no banco (é coluna gerada), e
  // por isso precisa sair da soma — é o mesmo recorte que a tela faz para
  // calcular o peso da proposta.
  const { data: itens, error: erroItens } = await client
    .from("produtos_proposta")
    .select("peso_total")
    .eq("id_int", idInt)
    .or("status_item.is.null,status_item.neq.CANCELADO")
    .returns<ItemPesoRow[]>();

  if (erroItens) return { ok: false, erro: `Nao foi possivel ler o peso da proposta: ${erroItens.message}` };

  const itensAtivos = itens || [];
  const pesoAtualGramas = itensAtivos.reduce((soma, item) => soma + (Number(item.peso_total) || 0), 0);

  // PEDIDO COMPLEMENTAR: o vínculo e a linha VIGENTE do ledger (a mais recente
  // por `aplicado_em`). A linha é lida mesmo sem vínculo, porque desvincular
  // pode limpar a coluna e o carimbo de desvinculação continua valendo.
  const [{ data: vinculo, error: erroVinculo }, { data: freteComplementar, error: erroLedger }] = await Promise.all([
    client
      .from("propostas")
      .select("id_int_pedido_principal, modalidade_frete, id_endereco_ent")
      .eq("id_int", idInt)
      .maybeSingle<{ id_int_pedido_principal: number | null; modalidade_frete: string | null; id_endereco_ent: string | null }>(),
    client
      .from("complementos_frete")
      .select("id, desvinculado_em")
      .eq("id_int_complemento", idInt)
      .order("aplicado_em", { ascending: false })
      .limit(1)
      .maybeSingle<{ id: number; desvinculado_em: string | null }>()
  ]);

  if (erroVinculo || erroLedger) {
    return { ok: false, erro: `Nao foi possivel ler o frete complementar: ${(erroVinculo ?? erroLedger)?.message}` };
  }

  // CEP COTADO x CEP DA ENTREGA (23/12/2026, pedidos 26918 e 26919). O endereço é
  // o que o pedido usa agora. Quando divergem, a recotação aplicada na Expedição
  // é a referência mais nova (ela não regrava `cotacao_frete`): se foi feita para
  // o CEP da entrega, o frete está certo.
  let cepCotado = cotacao?.cep ?? null;
  let cepEntrega: string | null = null;
  if (cepCotado && vinculo?.id_endereco_ent) {
    const { data: endereco, error: erroEndereco } = await client
      .from("enderecos")
      .select("cep")
      .eq("id", vinculo.id_endereco_ent)
      .maybeSingle<{ cep: string | null }>();
    if (erroEndereco) return { ok: false, erro: `Nao foi possivel ler o endereco de entrega: ${erroEndereco.message}` };
    cepEntrega = endereco?.cep ?? null;

    if (cepsDivergem(cepCotado, cepEntrega)) {
      const { data: recotacao, error: erroRecotacao } = await client
        .from("expedicao_recotacoes")
        .select("cep")
        .eq("id_int", idInt)
        .order("aplicado_em", { ascending: false })
        .limit(1)
        .maybeSingle<{ cep: string | null }>();
      if (erroRecotacao) return { ok: false, erro: `Nao foi possivel ler a recotacao do frete: ${erroRecotacao.message}` };
      if (recotacao?.cep) cepCotado = recotacao.cep;
    }
  }

  const situacao = avaliarFreteParaCobranca({
    pesoCotadoGramas: cotacao?.peso ?? null,
    pesoAtualGramas,
    valorFrete: cotacao?.valor ?? null,
    servico: cotacao?.servico ?? null,
    temCotacao: Boolean(cotacao),
    temItens: itensAtivos.length > 0,
    marcadoDesatualizado: cotacao?.desatualizado === true,
    modalidade: vinculo?.modalidade_frete ?? null,
    cepCotado,
    cepEntrega,
    complemento: {
      vinculado: vinculo?.id_int_pedido_principal != null,
      temFreteAplicado: Boolean(freteComplementar),
      desvinculado: Boolean(freteComplementar?.desvinculado_em),
      // A modalidade do complemento, herdada do original (a da tela).
      modalidade: vinculo?.modalidade_frete ?? null
    }
  });

  return { ok: true, situacao, mensagem: mensagemFreteDesatualizado(situacao) };
}
