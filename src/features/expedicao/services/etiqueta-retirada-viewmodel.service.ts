import type { SupabaseClient } from "@supabase/supabase-js";
import { rotuloClienteComNumero } from "../lib/cliente-rotulo";
import {
  idDestinatarioEtiquetaVigente,
  resolverIdDestinatarioEtiqueta,
  telefoneComReserva
} from "../lib/destinatario-etiqueta";
import { telefoneDestinatario } from "../lib/telefone-destinatario";
import { idClienteFinalDaIntegracao } from "../lib/cliente-final-integracao.server";

/**
 * Etiqueta da RETIRA NO BALCAO — o terceiro documento da Expedicao.
 *
 * POR QUE EXISTE
 *   A 10x15 de expedicao e um documento de ENVIO: endereco de entrega,
 *   transportadora, rastreio, peso e QR. Numa retirada nada disso existe — o
 *   modal de retirada nem pede endereco —, e a etiqueta acabava imprimindo um
 *   endereco vindo de fallback, para um volume que ninguem vai despachar.
 *
 *   Esta identifica um PACOTE NA PRATELEIRA: o numero que o cliente fala ao
 *   chegar, quem e ele, como cobra-lo e ha quanto tempo o pacote esta ali.
 *
 * O QUE NAO ENTRA, DE PROPOSITO
 *   Endereco, transportadora, rastreio, peso e QR Code. Nenhum tem uso no
 *   balcao, e cada um deles e uma chance de o atendente ler a informacao errada.
 *
 * MESMO PADRAO DOS OUTROS DOIS
 *   Viewmodel proprio, componente PDF proprio, rota propria — como
 *   `etiqueta-viewmodel.service` e `declaracao-viewmodel.service`. Nada foi
 *   extraido para base comum: os tres documentos respondem a perguntas
 *   diferentes e sao livres para divergir.
 */

/** Cliente cujos volumes saem com outro nome de remetente — mesma regra da 10x15. */
const CLIENTE_REMETENTE_ALTERNATIVO = 8469;
const NOME_REMETENTE_ALTERNATIVO = "DSEG BRASIL";

export type EtiquetaRetiradaViewModel = {
  idInt: number;
  /** Quantos volumes o pedido tem — uma pagina por volume, no padrao "n/total". */
  volumes: number;
  cliente: {
    /** "8469 - LISITON DOCUMENTOS SEGUROS LTDA", mesmo rotulo das outras etiquetas. */
    nome: string;
    telefone: string;
  };
  /**
   * Quando o pedido chegou na bancada da Expedicao (`expedicoes.data_pronto`),
   * ja formatada. Escolha do dono em 24/08/2026: e o instante em que o pacote
   * foi para a prateleira, e o unico que existe em pedido de retirada ainda nao
   * despachado — `data_despacho` so nasce quando o expedidor confirma.
   */
  prontoEm: string;
  /** Remetente em uma linha, igual ao rodape da 10x15. */
  remetenteRodape: string;
};

/** dd/mm/aaaa às HH:MM em horário de São Paulo. Vazio quando não há data. */
function fmtDataHora(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(String(iso));
  if (!Number.isFinite(d.getTime())) return "";
  const data = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  }).format(d);
  const hora = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    minute: "2-digit"
  }).format(d);
  return `${data} às ${hora}`;
}

function nomeRemetenteExibido(idCliente: number | null, nomeEmpresa: string): string {
  return idCliente === CLIENTE_REMETENTE_ALTERNATIVO ? NOME_REMETENTE_ALTERNATIVO : nomeEmpresa;
}

export async function montarEtiquetaRetiradaViewModel(
  supabase: SupabaseClient,
  idInt: number
): Promise<EtiquetaRetiradaViewModel | null> {
  const { data: proposta } = await supabase
    .from("propostas")
    .select("id_int, cliente, id_cliente, id_faturado, empresa")
    .eq("id_int", idInt)
    .maybeSingle();
  if (!proposta) return null;

  const { data: exp } = await supabase
    .from("expedicoes")
    .select("qtd_volumes, data_pronto, id_cliente_destinatario_etiqueta")
    .eq("id_int", idInt)
    .maybeSingle();

  const idCliente = proposta.id_cliente !== null ? Number(proposta.id_cliente) : null;

  /**
   * Quem retira e quem comprou — e, havendo pagador distinto, quem o expedidor
   * escolheu no despacho. Mesma resolucao dos outros dois documentos, pela mesma
   * funcao: id que nao seja o cliente nem o pagador cai no cliente.
   */
  const idFaturado =
    proposta.id_faturado !== null && proposta.id_faturado !== undefined ? Number(proposta.id_faturado) : null;
  const idGravado = exp?.id_cliente_destinatario_etiqueta as number | null | undefined;

  /**
   * PEDIDO DA INTEGRACAO LISITON (10/12/2026, pedido do Everton; caso 26577):
   * mesmo destinatario da 10x15. O cliente final vence tudo, pela mesma funcao
   * (`idDestinatarioEtiquetaVigente` com `idClienteFinalIntegracao`), e o
   * telefone e o dele; sem telefone, o da 8469 (`telefoneComReserva`).
   * Os outros pedidos nao passam por aqui e seguem a regra de sempre da
   * retirada, sem mudanca.
   */
  const idClienteFinal = await idClienteFinalDaIntegracao(idInt);
  const idDestinatario =
    idClienteFinal !== null
      ? idDestinatarioEtiquetaVigente({
          despachoConfirmado: false,
          idClienteProposta: idCliente,
          idFaturado,
          idGravadoNoDespacho: idGravado,
          idClienteFinalIntegracao: idClienteFinal
        })
      : resolverIdDestinatarioEtiqueta(idCliente, idFaturado, idGravado);

  const { data: cliente } = idDestinatario !== null
    ? await supabase
        .from("clientes")
        .select("nome, fantasia, whatsapp_1, telefone_fixo")
        .eq("id_cliente", idDestinatario)
        .maybeSingle()
    : { data: null };

  /**
   * TELEFONE (10/12/2026, pedido do Everton; caso 21055): mesma escolha da
   * 10x15, `telefoneDestinatario` — o primeiro campo que E telefone, na ordem
   * whatsapp_1, telefone_fixo. Campo com texto (nome da empresa no whatsapp_1)
   * e ignorado; nenhum serve, a linha sai sem telefone. Antes era o primeiro
   * campo PREENCHIDO, e o 21055 imprimia o nome da empresa como telefone.
   */
  let telefone = telefoneDestinatario(cliente?.whatsapp_1, cliente?.telefone_fixo);
  if (idClienteFinal !== null) {
    const doFinal = telefone;
    let reserva = "";
    if (!doFinal && idCliente !== null) {
      const { data: doPedido } = await supabase
        .from("clientes")
        .select("whatsapp_1, telefone_fixo")
        .eq("id_cliente", idCliente)
        .maybeSingle();
      reserva = telefoneDestinatario(doPedido?.whatsapp_1, doPedido?.telefone_fixo);
    }
    telefone = telefoneComReserva(doFinal, reserva);
  }

  // Remetente do rodapé: empresa do pedido, casada por nome — mesma consulta da 10x15.
  const nomeEmpresa = String(proposta.empresa ?? "").trim();
  let empresaRow: { nome_fantasia: string | null; razao_social: string | null; municipio: string | null; uf: string | null } | null =
    null;
  if (nomeEmpresa) {
    const { data } = await supabase
      .from("empresas")
      .select("nome_fantasia, razao_social, municipio, uf, empresa")
      .or(`empresa.ilike."${nomeEmpresa}",nome_fantasia.ilike."${nomeEmpresa}",razao_social.ilike."${nomeEmpresa}"`)
      .limit(1);
    empresaRow = (data ?? [])[0] ?? null;
  }

  const volumes = Number(exp?.qtd_volumes ?? 0);

  return {
    idInt,
    volumes: Number.isFinite(volumes) && volumes > 0 ? volumes : 1,
    cliente: {
      // `proposta.cliente` e o nome do CLIENTE: so serve quando o destinatario e
      // ele. Escolhido o pagador, o nome vem do cadastro dele.
      nome: rotuloClienteComNumero(
        idDestinatario,
        idDestinatario === idCliente
          ? proposta.cliente || cliente?.nome || cliente?.fantasia || `Pedido #${idInt}`
          : cliente?.nome || cliente?.fantasia || `Cadastro ${idDestinatario}`
      ),
      telefone
    },
    prontoEm: fmtDataHora(exp?.data_pronto as string | null | undefined),
    remetenteRodape: [
      nomeRemetenteExibido(idCliente, empresaRow?.nome_fantasia || empresaRow?.razao_social || nomeEmpresa),
      [empresaRow?.municipio, empresaRow?.uf].filter(Boolean).join(" - ")
    ]
      .filter(Boolean)
      .join("  ·  ")
  };
}
