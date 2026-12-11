/**
 * Cotação de frete do site (01/12/2026). As mesmas opções do orçamento, sem
 * login: produto, preço, peso e cidade saem do servidor e a cotação é a de
 * `cotarOpcoesFretePorEndereco`. Só grava o contador do limite.
 *
 * Roda apenas no servidor (chave de serviço).
 */
import crypto from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  cotarOpcoesFretePorEndereco,
  enderecoFreteDeCep,
  type OpcaoFrete
} from "@/features/maestro/core/agent/maestro-agent-frete.server";
import {
  CotacaoFalhouError,
  CotacaoSemValorError,
  ROTULO_FONTE_DE_FRETE,
  veppoDeviaTerCotado,
  type FonteDeFrete
} from "@/features/orcamentos/lib/cotacao-sem-valor";
import { regraAtualPermiteVeppo } from "@/features/orcamentos/lib/cidade-veppo";
import { servicosAzulDaCidade, type UnidadeAzul } from "@/features/orcamentos/lib/unidades-azul";
import {
  avaliarItem,
  padraoCidadeVeppo,
  redeDoIp,
  veppoUsaDistanciaGravada,
  type EntradaFreteSite,
  type ProdutoDoSite
} from "@/features/site/lib/frete-site";

export const LIMITE_IP = { maximo: 20, segundos: 600 } as const;
export const LIMITE_GLOBAL = { maximo: 300, segundos: 3600 } as const;
const TEMPO_POR_FONTE_MS = 12_000;
const CACHE_MS = 30 * 60_000;
const CACHE_MAXIMO = 500;

export type OpcaoFreteSite = {
  transportadora: string;
  servico: string;
  valor: number;
  prazo: string;
  /** "retirada na unidade da Azul" nos cards da Azul; nulo nos demais. */
  observacao: string | null;
};
export type RespostaFreteSite = {
  opcoes: OpcaoFreteSite[];
  nao_cotaram: Array<{ fonte: string; motivo: string }>;
};
/** Cartão completo da cotação (com o `id` da opção), na mesma ordem de `resposta.opcoes`. Só o servidor usa. */
export type CartaoFreteSite = OpcaoFrete;
export type ResultadoFreteSite =
  | { tipo: "ok"; resposta: RespostaFreteSite; cartoes: CartaoFreteSite[]; pesoGramas: number }
  | { tipo: "recusado"; erro: string }
  | { tipo: "limite" };

const cache = new Map<string, { ate: number; resposta: RespostaFreteSite; cartoes: CartaoFreteSite[] }>();

async function consumir(service: SupabaseClient, chave: string, limite: { maximo: number; segundos: number }): Promise<boolean> {
  const { data, error } = await service.rpc("site_frete_consumir", {
    p_chave: chave,
    p_limite: limite.maximo,
    p_janela_segundos: limite.segundos
  });
  // Sem o contador não há limite: recusa a cotação em vez de abrir a porta.
  if (error) throw new Error(`contador do limite indisponivel: ${error.message}`);
  return data === true;
}

/** Conta a chamada do IP. O IP não é gravado: só um balde de 20 bits do HMAC da rede. */
export async function dentroDoLimiteDoIp(service: SupabaseClient, ip: string): Promise<boolean> {
  const segredo = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  const balde = crypto.createHmac("sha256", segredo).update(`site-frete:${redeDoIp(ip)}`).digest("hex").slice(0, 5);
  return consumir(service, `ip:${balde}`, LIMITE_IP);
}

export async function carregarProdutos(service: SupabaseClient, ids: number[]): Promise<Map<number, ProdutoDoSite>> {
  const { data, error } = await service.from("site_produtos").select("id_produto, slug").in("id_produto", ids);
  if (error) throw new Error(error.message);
  const mapa = new Map<number, ProdutoDoSite>();
  await Promise.all(
    ((data ?? []) as Array<{ id_produto: number; slug: string }>).map(async (linha) => {
      // `site_produto` já devolve só o publicado, com o preço do site e as opções ativas ligadas.
      const r = await service.rpc("site_produto", { p_slug: linha.slug });
      if (r.error) throw new Error(r.error.message);
      if (r.data) mapa.set(Number(linha.id_produto), r.data as ProdutoDoSite);
    })
  );
  return mapa;
}

/** Serviços da Azul que a cidade atende; `null` = não deu para conferir (a Azul não aparece). */
async function servicosAzul(service: SupabaseClient, cidade: string, uf: string): Promise<string[] | null> {
  const { data, error } = await service.from("azul_unidades").select("base, cidade, uf, servicos, elegivel").eq("elegivel", true);
  if (error) return null;
  return servicosAzulDaCidade((data ?? []) as UnidadeAzul[], cidade, uf);
}

async function veppoSemGravar(service: SupabaseClient, cidade: string): Promise<boolean> {
  const padrao = padraoCidadeVeppo(cidade);
  if (!padrao) return false;
  const ler = (ascending: boolean) =>
    service
      .from("enderecos")
      .select("cidade, distancia")
      .eq("uf", "RS")
      .ilike("cidade", padrao)
      .not("distancia", "is", null)
      .order("distancia", { ascending })
      .limit(1);
  const [menor, maior] = await Promise.all([ler(true), ler(false)]);
  if (menor.error || maior.error) return false;
  return veppoUsaDistanciaGravada(cidade, menor.data?.[0], maior.data?.[0]);
}

function comTempo<T>(promessa: Promise<T>): Promise<T> {
  let relogio: ReturnType<typeof setTimeout>;
  return Promise.race([
    promessa,
    new Promise<never>((_, recusar) => {
      relogio = setTimeout(() => recusar(new Error("tempo esgotado")), TEMPO_POR_FONTE_MS);
    })
  ]).finally(() => clearTimeout(relogio));
}

export async function cotarFreteDoSite(service: SupabaseClient, entrada: EntradaFreteSite): Promise<ResultadoFreteSite> {
  const produtos = await carregarProdutos(service, [...new Set(entrada.itens.map((i) => i.idProduto))]);
  let pesoGramas = 0;
  let valor = 0;
  for (const item of entrada.itens) {
    const r = avaliarItem(item, produtos.get(item.idProduto));
    if (!r.ok) return { tipo: "recusado", erro: r.erro };
    pesoGramas += r.valor.pesoGramas;
    valor += r.valor.subtotal;
  }

  const chave = `${entrada.cep}|${pesoGramas}|${valor}`;
  const guardada = cache.get(chave);
  if (guardada && guardada.ate > Date.now()) {
    return { tipo: "ok", resposta: guardada.resposta, cartoes: guardada.cartoes, pesoGramas };
  }

  if (!(await consumir(service, "global", LIMITE_GLOBAL))) return { tipo: "limite" };

  const r = await cotarCepSemGravar(service, { cep: entrada.cep, pesoGramas, valor });
  if (r.tipo === "recusado") return r;

  // Cotação com falha não fica guardada: a próxima tentativa cota de novo.
  if (r.completa) {
    if (cache.size >= CACHE_MAXIMO) cache.clear();
    cache.set(chave, { ate: Date.now() + CACHE_MS, resposta: r.resposta, cartoes: r.cartoes });
  }
  return { tipo: "ok", resposta: r.resposta, cartoes: r.cartoes, pesoGramas };
}

export type ResultadoCotacaoCep =
  | { tipo: "ok"; resposta: RespostaFreteSite; cartoes: CartaoFreteSite[]; /** nenhuma fonte falhou */ completa: boolean }
  | { tipo: "recusado"; erro: string };

/**
 * A cotação do site a partir do CEP, do peso e do valor, SEM GRAVAR NADA
 * (11/12/2026, extraída de `cotarFreteDoSite` para a rota do parceiro).
 *
 * Não chama o contador do limite nem guarda cache: isso fica com quem chama.
 * O resto é a cotação de sempre do site: Azul só nos serviços das unidades
 * elegíveis da cidade, VEPPO só onde o fluxo do n8n usa a distância já
 * gravada e não grava nada em `enderecos` (`veppoSemGravar`), 12 s por fonte.
 *
 * `idIntPedido` (só o parceiro): pedido com VEPPO escolhida antes de
 * 03/11/2026 cota sem os 20%, como a recotação da Expedição. Só leitura.
 */
export async function cotarCepSemGravar(
  service: SupabaseClient,
  entrada: { cep: string; pesoGramas: number; valor: number; idIntPedido?: number }
): Promise<ResultadoCotacaoCep> {
  const { pesoGramas, valor } = entrada;
  const { endereco, mensagem } = await enderecoFreteDeCep(entrada.cep);
  if (!endereco) return { tipo: "recusado", erro: mensagem ?? "CEP não localizado." };
  const temCidade = Boolean(endereco.cidade && endereco.uf);
  const foraDoRs = temCidade && endereco.uf !== "RS";

  const [azul, veppoPode] = await Promise.all([
    foraDoRs ? servicosAzul(service, endereco.cidade, endereco.uf) : Promise.resolve<string[] | null>([]),
    temCidade && regraAtualPermiteVeppo(endereco.uf, endereco.cidade) ? veppoSemGravar(service, endereco.cidade) : Promise.resolve(false)
  ]);

  const falhas = new Map<FonteDeFrete, string>();
  const anotar = (fonte: FonteDeFrete, motivo: string) => {
    if (!falhas.has(fonte)) falhas.set(fonte, motivo);
  };
  if (!temCidade) {
    for (const f of ["AZUL", "TRANSPORTADORAS", "VEPPO"] as const) anotar(f, "cidade do CEP não conferida");
  } else if (azul === null) {
    anotar("AZUL", "cidade não conferida");
  }
  const servicosDaAzul = azul ?? [];

  const cotacao = await cotarOpcoesFretePorEndereco(endereco, {
    pesoGramas,
    valorTotal: valor,
    supabase: service,
    verificarUnidadeAzul: true,
    idIntPedido: entrada.idIntPedido,
    controle: {
      pesoExato: true,
      aoDescartarSemValor: (fonte, servicos) => anotar(fonte, `${[...new Set(servicos)].join(", ")} sem valor`),
      aoStatusVeppo: (status) => {
        if (veppoDeviaTerCotado(status) && status !== "COTADA") anotar("VEPPO", "não cotou");
      },
      porFonte: async (fonte, cotar) => {
        if (fonte === "AZUL" && servicosDaAzul.length === 0) return [];
        if (fonte === "VEPPO" && !veppoPode) return [];
        try {
          const cards = await comTempo(cotar());
          // A leitura das unidades dentro da cotação é outra: confere de novo pela lista daqui.
          return fonte === "AZUL" ? cards.filter((c) => servicosDaAzul.includes(c.servico.replace(/^AZUL /, ""))) : cards;
        } catch (erro) {
          anotar(fonte, erro instanceof CotacaoFalhouError ? "falha na cotação" : erro instanceof CotacaoSemValorError ? "respondeu sem valor" : "não respondeu");
          console.warn(`[site-frete] ${fonte}:`, erro instanceof Error ? erro.message : erro);
          return [];
        }
      }
    }
  });

  const resposta: RespostaFreteSite = {
    opcoes: cotacao.opcoes.map((o) => ({
      transportadora: o.transportadora,
      servico: o.servico,
      valor: o.valor,
      prazo: o.prazo,
      observacao: o.id.startsWith("frete_azul_") ? "retirada na unidade da Azul" : null
    })),
    nao_cotaram: [...falhas].map(([fonte, motivo]) => ({ fonte: ROTULO_FONTE_DE_FRETE[fonte], motivo }))
  };
  return { tipo: "ok", resposta, cartoes: cotacao.opcoes, completa: falhas.size === 0 };
}
