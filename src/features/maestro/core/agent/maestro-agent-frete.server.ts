/**
 * maestro-agent-frete.server.ts
 *
 * Cotação de frete para o agent loop — MESMO padrão do fluxo de orçamentos
 * (frete.service.ts) e do motor legado do Maestro (maestro-simple-engine.ts):
 *   - SEDEX/PAC, Azul Cargo (fora do RS), transportadoras (RPC) e VEPPO
 *     (RS fora de Porto Alegre), via Promise.allSettled — falha parcial não
 *     derruba a cotação;
 *   - peso SEMPRE em gramas; SEDEX/PAC só até 30 kg (lib/cotacao-sedex);
 *   - "Retira no Balcão" R$ 0,00 sempre presente (lista nunca vazia);
 *   - valores vêm 100% dos serviços — o modelo nunca fornece número.
 *
 * ⚠️ Roda apenas no servidor.
 */

import type { SupabaseClient } from '@supabase/supabase-js';
import {
  solicitarCotacaoSedex,
  solicitarCotacaoAzulCargo,
  solicitarCotacaoTransportadoras,
} from '@/features/orcamentos/services/frete.service';
// VEPPO pela função de servidor (21/10/2026): regra de sempre + cidades_veppo
// antes do webhook. Vale também para quem usa esta função (recotação da
// Expedição e frete do pedido complementar).
import { cotarVeppoNoServidor } from '@/features/orcamentos/services/frete-veppo.server';
import { cotarAzulNoServidor } from '@/features/orcamentos/services/cotacao-azul.server';
import { cotarSedexNoServidor } from '@/features/orcamentos/services/cotacao-sedex.server';
import type { PropostaFrete } from '@/features/orcamentos/types';
import { CotacaoFalhouError, ROTULO_FONTE_DE_FRETE, type FonteDeFrete } from '@/features/orcamentos/lib/cotacao-sem-valor';
import type { StatusCotacaoVeppo } from '@/features/orcamentos/lib/cidade-veppo';
import { resolverCepViaCep } from '../simple/maestro-cep-resolver.server';

export interface EnderecoFrete {
  id: string;
  cep: string;
  bairro: string;
  cidade: string;
  uf: string;
  enderecoFull: string;
}

export interface OpcaoFrete {
  id: string;
  transportadora: string;
  servico: string;
  valor: number;
  prazo: string;
  /** Subtotal dos itens + valor desta opção (calculado no servidor) */
  totalComFrete?: number;
  /** Margem em % já aplicada no valor (Configurações → Fretes); gravada na cotação. Só o servidor usa. */
  margemPercentual?: number;
}

export interface CotacaoFreteResult {
  found: boolean;
  endereco: EnderecoFrete | null;
  pesoGramas: number;
  opcoes: OpcaoFrete[];
  avisos: string[];
  source: string;
}

export const OPCAO_RETIRA_BALCAO: OpcaoFrete = {
  id: 'retira_balcao',
  transportadora: 'Retira no Balcão',
  servico: 'Retirada no local',
  valor: 0,
  prazo: 'A combinar',
};

/**
 * Controle opcional da cotação (01/12/2026), usado só pela rota do site
 * (features/site). Ausente = a cotação de sempre: o Maestro, a recotação da
 * Expedição e o frete complementar não passam.
 */
export interface ControleCotacaoFrete {
  /** Decide se, como e por quanto tempo cada fonte é chamada. */
  porFonte?: (fonte: FonteDeFrete, cotar: () => Promise<PropostaFrete[]>) => Promise<PropostaFrete[]>;
  /** Peso sem arredondar para grama inteira, como a tela do orçamento manda. */
  pesoExato?: boolean;
  aoDescartarSemValor?: (fonte: FonteDeFrete, servicos: string[]) => void;
  aoStatusVeppo?: (status: StatusCotacaoVeppo) => void;
}

function normalizarTexto(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w\s]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Endereço UTILIZÁVEL para cotação (cep com 8 dígitos + cidade + uf),
 * preferindo o tipo PRINCIPAL — mesmo critério do motor legado.
 */
export async function resolverEnderecoFrete(
  supabase: SupabaseClient,
  idCliente: number,
): Promise<EnderecoFrete | null> {
  const { data } = await supabase.from('enderecos').select('*').eq('id_cliente', idCliente).limit(10);
  const utilizaveis = (data ?? []).filter(raw => {
    const e = raw as Record<string, unknown>;
    const cep = typeof e.cep === 'string' ? e.cep.replace(/\D/g, '') : '';
    return cep.length >= 8 && typeof e.cidade === 'string' && e.cidade.trim() && typeof e.uf === 'string' && e.uf.trim();
  });
  if (utilizaveis.length === 0) return null;
  const principal =
    utilizaveis.find(e =>
      String((e as Record<string, unknown>).tipo_endereco ?? '').toUpperCase().includes('PRINCIPAL'),
    ) ?? utilizaveis[0];
  const p = principal as Record<string, unknown>;
  const rua = [p.rua, p.logradouro, p.endereco].find(v => typeof v === 'string' && v) as string | undefined;
  const numero = p.numero != null ? String(p.numero) : '';
  return {
    id: p.id != null ? String(p.id) : '',
    cep: String(p.cep),
    bairro: typeof p.bairro === 'string' ? p.bairro.trim() : '',
    cidade: String(p.cidade).trim(),
    uf: String(p.uf).trim().toUpperCase(),
    enderecoFull: [rua, numero].filter(Boolean).join(', '),
  };
}

function mapearOpcao(f: PropostaFrete): OpcaoFrete | null {
  const valor = Number(f.valor);
  if (!Number.isFinite(valor) || valor <= 0) return null;
  return {
    id: f.id,
    transportadora: f.transportadora || 'Transportadora',
    servico: f.servico || '',
    valor: Number(valor.toFixed(2)),
    prazo: f.prazo || 'Sob consulta',
    ...(typeof f.margemPercentual === 'number' ? { margemPercentual: f.margemPercentual } : {}),
  };
}

/**
 * Cota as opções de frete para um ENDEREÇO arbitrário (do cadastro do
 * cliente OU derivado de um CEP digitado). `valorTotal` (subtotal dos itens)
 * alimenta seguro/valor declarado das cotações que o exigem.
 * Transportadoras locais e VEPPO exigem cidade+UF (endereço parcial de CEP
 * com ViaCEP indisponível cota só SEDEX/Azul — mesma política do legado).
 */
export async function cotarOpcoesFretePorEndereco(
  endereco: EnderecoFrete | null,
  params: {
    pesoGramas: number;
    valorTotal: number;
    /** Client do chamador, com o JWT do usuário — a cotação de transportadoras não roda como anon. */
    supabase: SupabaseClient;
    /**
     * Azul só onde há unidade de retirada (lib/unidades-azul, 02/11/2026). O
     * Maestro liga; a recotação da Expedição e o frete complementar NÃO ligam
     * e seguem cotando como hoje.
     */
    verificarUnidadeAzul?: boolean;
    /**
     * Pedido que está sendo recotado (Expedição, Aplicar, complemento: o principal).
     * Só a VEPPO usa: pedido com VEPPO escolhida antes de 03/11/2026 cota sem os
     * 20% (lib/cotacao-veppo). Ausente = cotação nova (Maestro).
     */
    idIntPedido?: number;
    /** Só a rota do site. */
    controle?: ControleCotacaoFrete;
  },
): Promise<CotacaoFreteResult> {
  const controle = params.controle;
  const pesoGramas = Math.max(0, controle?.pesoExato ? params.pesoGramas : Math.round(params.pesoGramas));
  const avisos: string[] = [];
  const porFonteBase = controle?.porFonte ?? ((_fonte: FonteDeFrete, cotar: () => Promise<PropostaFrete[]>) => cotar());
  // Fonte que RECUSOU (n8n com ok:false, 11/12/2026) vira aviso, em vez de sumir
  // da lista. Cotação que dá certo não muda. O site trata no próprio porFonte.
  const porFonte = (fonte: FonteDeFrete, cotar: () => Promise<PropostaFrete[]>) =>
    porFonteBase(fonte, cotar).catch((erro: unknown) => {
      if (erro instanceof CotacaoFalhouError) avisos.push(`${ROTULO_FONTE_DE_FRETE[fonte]}: falha na cotação`);
      throw erro;
    });
  const semValor = (fonte: FonteDeFrete) => (servicos: string[]) => controle?.aoDescartarSemValor?.(fonte, servicos);
  const opcoes: OpcaoFrete[] = [];

  if (!endereco || endereco.cep.replace(/\D/g, '').length !== 8) {
    avisos.push(
      'Sem endereço utilizável para cotação (CEP + cidade + UF). Apenas "Retira no Balcão" disponível — o endereço pode ser cadastrado no ERP.',
    );
  } else if (pesoGramas <= 0) {
    avisos.push('Itens sem peso cadastrado — não foi possível cotar frete por transportadora. Apenas "Retira no Balcão" disponível.');
  } else {
    const temCidadeUf = Boolean(endereco.cidade && endereco.uf);
    const cotacoes: Promise<PropostaFrete[]>[] = [
      porFonte('SEDEX', () =>
        solicitarCotacaoSedex(
          { peso: pesoGramas, cep: endereco.cep },
          { supabase: params.supabase, aoDescartarSemValor: semValor('SEDEX'), cotarSedexDireto: cotarSedexNoServidor },
        ),
      ),
    ];
    if (endereco.uf !== 'RS') {
      cotacoes.push(
        porFonte('AZUL', () =>
          solicitarCotacaoAzulCargo(
            {
              peso: pesoGramas,
              cep: endereco.cep,
              valorTotal: params.valorTotal,
              destino: { cidade: endereco.cidade, uf: endereco.uf },
              verificarUnidade: params.verificarUnidadeAzul === true,
              // Recotação: a margem da época (Configurações → Fretes, 20/12/2026).
              id_int: params.idIntPedido,
            },
            { supabase: params.supabase, aoDescartarSemValor: semValor('AZUL'), cotarAzulDireto: cotarAzulNoServidor },
          ),
        ),
      );
    }
    if (temCidadeUf) {
      cotacoes.push(
        porFonte('TRANSPORTADORAS', () =>
          solicitarCotacaoTransportadoras(
            { peso: pesoGramas, cidade: endereco.cidade, uf: endereco.uf },
            { supabase: params.supabase },
          ),
        ),
      );
      cotacoes.push(
        porFonte('VEPPO', () =>
          cotarVeppoNoServidor({ peso: pesoGramas, valor: params.valorTotal, cidade: endereco.cidade, uf: endereco.uf, id_int: params.idIntPedido }).then((r) => {
            controle?.aoStatusVeppo?.(r.status);
            return r.fretes;
          }),
        ),
      );
    } else {
      avisos.push('Cidade/UF do CEP indisponíveis no momento — transportadoras locais não foram cotadas (SEDEX/PAC seguem pelo CEP).');
    }

    const resultados = await Promise.allSettled(cotacoes);
    for (const r of resultados) {
      if (r.status !== 'fulfilled') continue;
      for (const f of r.value) {
        const opcao = mapearOpcao(f);
        if (opcao) opcoes.push(opcao);
      }
    }
    if (opcoes.length === 0) {
      avisos.push('Nenhuma transportadora retornou cotação agora — apenas "Retira no Balcão" disponível (dá para tentar de novo em instantes).');
    }
  }

  opcoes.push(OPCAO_RETIRA_BALCAO);
  // Total pronto por opção (subtotal + frete) — o modelo nunca soma
  const comTotais = opcoes.map(o => ({
    ...o,
    totalComFrete: Number((params.valorTotal + o.valor).toFixed(2)),
  }));
  return {
    found: true,
    endereco,
    pesoGramas,
    opcoes: comTotais,
    avisos,
    source: 'frete.service (SEDEX/PAC, Azul Cargo, transportadoras, VEPPO) + Retira no Balcão',
  };
}

/**
 * Cota as opções de frete para o cliente (endereço resolvido no servidor).
 */
export async function cotarOpcoesFrete(
  supabase: SupabaseClient,
  idCliente: number,
  params: { pesoGramas: number; valorTotal: number },
): Promise<CotacaoFreteResult> {
  const endereco = await resolverEnderecoFrete(supabase, idCliente);
  const result = await cotarOpcoesFretePorEndereco(endereco, { ...params, supabase, verificarUnidadeAzul: true });
  if (!endereco) {
    // Mensagem específica do fluxo por cliente (a genérica fala em "endereço")
    result.avisos = [
      'Cliente sem endereço utilizável para cotação (CEP + cidade + UF). Apenas "Retira no Balcão" disponível — o endereço pode ser cadastrado no ERP.',
    ];
  }
  return result;
}

/**
 * Constrói um EnderecoFrete a partir de um CEP digitado (ViaCEP) — política
 * de erros do motor legado: CEP inexistente/ inválido → erro explícito (nada
 * é cotado; NUNCA inventar cidade/frete); ViaCEP fora do ar → endereço
 * parcial (só CEP) com aviso, cotando apenas o que depende só do CEP.
 */
export async function enderecoFreteDeCep(
  cep: string,
): Promise<{ endereco: EnderecoFrete | null; erroCep?: 'inexistente' | 'indisponivel' | 'formato'; mensagem?: string }> {
  const res = await resolverCepViaCep(cep);
  const cepLimpo = cep.replace(/\D/g, '');
  if (res.valido) {
    const cidade = (res.cidade ?? '').trim();
    const uf = (res.uf ?? '').trim().toUpperCase();
    return {
      endereco: {
        id: '',
        cep: cepLimpo,
        bairro: (res.bairro ?? '').trim(),
        cidade,
        uf,
        enderecoFull: `CEP ${cepLimpo} - ${cidade}/${uf}`,
      },
    };
  }
  if (res.erroType === 'indisponivel') {
    return {
      endereco: { id: '', cep: cepLimpo, bairro: '', cidade: '', uf: '', enderecoFull: `CEP ${cepLimpo}` },
      erroCep: 'indisponivel',
      mensagem: res.mensagem,
    };
  }
  return { endereco: null, erroCep: res.erroType ?? 'inexistente', mensagem: res.mensagem };
}

export type EscolhaFrete =
  | { ok: true; opcao: OpcaoFrete }
  | { ok: false; motivo: string };

/**
 * Resolve DETERMINISTICAMENTE a escolha de frete do usuário contra as opções
 * cotadas: vazio/"retira" → balcão; "mais barato" → menor valor calculado;
 * senão match por id/transportadora/serviço normalizados (ambíguo → erro).
 */
export function escolherOpcaoFrete(opcoes: OpcaoFrete[], escolha?: string): EscolhaFrete {
  const termo = normalizarTexto(escolha ?? '');
  if (!termo || /\b(retira|retirada|balcao|local)\b/.test(termo)) {
    return { ok: true, opcao: OPCAO_RETIRA_BALCAO };
  }

  const calculadas = opcoes.filter(o => o.id !== OPCAO_RETIRA_BALCAO.id);
  if (/(mais barat|menor (preco|valor)|econom)/.test(termo)) {
    if (calculadas.length === 0) return { ok: true, opcao: OPCAO_RETIRA_BALCAO };
    return { ok: true, opcao: [...calculadas].sort((a, b) => a.valor - b.valor)[0] };
  }

  const porId = calculadas.find(o => normalizarTexto(o.id) === termo);
  if (porId) return { ok: true, opcao: porId };

  const matches = calculadas.filter(o =>
    `${normalizarTexto(o.transportadora)} ${normalizarTexto(o.servico)}`.includes(termo),
  );
  if (matches.length === 1) return { ok: true, opcao: matches[0] };
  if (matches.length > 1) {
    return {
      ok: false,
      motivo: `Escolha de frete ambígua ("${escolha}"): ${matches.map(m => `${m.transportadora} ${m.servico} R$ ${m.valor.toFixed(2)}`).join('; ')}. Peça ao usuário para especificar.`,
    };
  }
  return {
    ok: false,
    motivo: `Nenhuma opção de frete corresponde a "${escolha}". Opções cotadas: ${opcoes.map(o => `${o.transportadora} ${o.servico} R$ ${o.valor.toFixed(2)}`).join('; ')}.`,
  };
}
