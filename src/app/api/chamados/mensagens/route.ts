/**
 * POST /api/chamados/mensagens — uma mensagem no chat de "Reportar problema".
 *
 * Corpo: { conversaId?, texto, imagens?: [{ mime, base64 }] } ou, para tentar de
 * novo depois de uma falha, { conversaId, repetir: true }.
 *
 * Grava SÓ nas tabelas chamados_* e no bucket dos prints. Os dados do negócio são
 * lidos pelo cliente com trava (`cliente-leitura.server.ts`).
 */
import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import type Anthropic from "@anthropic-ai/sdk";
import { MOTIVO_DA_RECUSA, validarImagemDoTurno, type ImagemDoTurno } from "@/features/maestro/core/simple/maestro-imagem";
import { carregarAcessoUsuario } from "@/features/maestro/core/agent/maestro-agent-acesso.server";
import { indiceDoManual } from "@/features/maestro/core/agent/maestro-agent-manual.server";
import { criarClienteDeLeitura } from "@/features/chamados/lib/cliente-leitura.server";
import { executarConsulta, ferramentasDaApi } from "@/features/chamados/lib/consultas.server";
import { custoEmDolar, USO_ZERO, type Uso } from "@/features/chamados/lib/custo";
import {
  conteudoDaPessoa,
  montarHistorico,
  numerosConferidos,
  type LinhaDeMensagem,
  type Print
} from "@/features/chamados/lib/historico.server";
import {
  criarClienteDaIa,
  ErroDaIa,
  modeloConfigurado,
  rodarTurno,
  type CodigoDoErro,
  type Congelado
} from "@/features/chamados/lib/ia.server";
import { montarPrompt } from "@/features/chamados/lib/prompt";
import { conferirRelatos } from "@/features/chamados/lib/conferencia";
import { montarRelato, type RelatoAberto } from "@/features/chamados/lib/relato";
import { ehFormatoDeRelato, ESQUEMA_DA_RESPOSTA } from "@/features/chamados/lib/resposta";
import { abrirContexto, clienteDosPrints, recusa } from "@/features/chamados/lib/rota.server";
import {
  BUCKET_CHAMADOS,
  MAX_MENSAGENS_POR_CONVERSA,
  MAX_PRINTS_POR_CONVERSA,
  MAX_PRINTS_POR_MENSAGEM,
  MAX_TEXTO
} from "@/features/chamados/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** A IA para antes do limite da função, para sobrar tempo de gravar. */
const PRAZO_MS = 52_000;

const EXTENSAO: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

const FALHA: Record<CodigoDoErro, { mensagem: string; repetir: boolean }> = {
  PRAZO: { mensagem: "A análise demorou mais que o limite. O que já foi lido ficou guardado: toque em Tentar de novo para continuar.", repetir: true },
  TETO: { mensagem: "A análise ficou longa demais. Tente de novo ou mande um problema por vez.", repetir: true },
  FORMATO: { mensagem: "A resposta da IA veio incompleta. Tente de novo.", repetir: true },
  LIMITE: { mensagem: "A IA está no limite de uso agora. Espere um minuto e tente de novo.", repetir: true },
  INDISPONIVEL: { mensagem: "A IA não respondeu. Tente de novo em instantes.", repetir: true },
  RECUSA: { mensagem: "A IA não aceitou responder a esta mensagem. Escreva de outro jeito ou comece outra conversa.", repetir: false },
  CHAVE: { mensagem: "A chave da IA foi recusada. Confira ANTHROPIC_API_KEY_VIBE.", repetir: false },
  CREDITO: { mensagem: "A conta da IA está sem crédito.", repetir: false },
  PEDIDO_INVALIDO: { mensagem: "A IA recusou esta conversa. Comece outra e confira o modelo configurado.", repetir: false }
};

const quandoBR = () =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }).format(new Date());

function idValido(valor: unknown): number | null {
  const n = Number(valor);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

export async function POST(request: NextRequest) {
  const prazo = Date.now() + PRAZO_MS;
  const aberto = await abrirContexto(request);
  if (!aberto.ok) return aberto.resposta;
  const { supabase, userId, url, anonKey, token } = aberto.ctx;

  // 1. Entrada -----------------------------------------------------------------
  let corpo: Record<string, unknown>;
  try {
    corpo = ((await request.json()) ?? {}) as Record<string, unknown>;
  } catch {
    return recusa("Dados inválidos.", 400, "PAYLOAD");
  }
  const repetir = corpo.repetir === true;
  const texto = typeof corpo.texto === "string" ? corpo.texto.replace(/\u0000/g, "").trim() : "";
  const temConversa = corpo.conversaId !== undefined && corpo.conversaId !== null;
  const idPedido = temConversa ? idValido(corpo.conversaId) : null;
  if (temConversa && !idPedido) return recusa("Conversa inválida.", 400, "CONVERSA");
  if (repetir && !idPedido) return recusa("Conversa inválida.", 400, "CONVERSA");

  const brutas = !repetir && Array.isArray(corpo.imagens) ? corpo.imagens : [];
  if (brutas.length > MAX_PRINTS_POR_MENSAGEM) return recusa(`Até ${MAX_PRINTS_POR_MENSAGEM} prints por mensagem.`, 400, "PRINTS");
  const imagens: ImagemDoTurno[] = [];
  for (const bruta of brutas) {
    const { imagem, recusa: motivo } = validarImagemDoTurno(bruta);
    if (!imagem) return recusa(MOTIVO_DA_RECUSA[motivo ?? "formato"], 400, "IMAGEM");
    imagens.push(imagem);
  }
  if (!repetir && !texto && imagens.length === 0) return recusa("Escreva o problema ou cole um print.", 400, "VAZIO");
  if (texto.length > MAX_TEXTO) return recusa(`A mensagem passou de ${MAX_TEXTO} caracteres. Divida em duas.`, 400, "TEXTO");

  // 2. Sem chave ou sem bucket, nada é gravado -----------------------------------
  const ia = criarClienteDaIa();
  if (!ia) return recusa("A IA ainda não está configurada (falta ANTHROPIC_API_KEY_VIBE).", 503, "SEM_CHAVE");
  const prints = clienteDosPrints();
  if (imagens.length > 0 && !prints) return recusa("O envio de prints está indisponível agora.", 503, "PRINTS_INDISPONIVEIS");

  const leitura = criarClienteDeLeitura(url, anonKey, token);
  const acesso = await carregarAcessoUsuario(leitura, userId);
  const quem = acesso.nome ?? "usuário do Vibe";

  // 3. Conversa: cria ou trava ---------------------------------------------------
  let conversaId: number;
  let congelado: Congelado;
  if (idPedido) {
    const { data, error } = await supabase.from("chamados_conversas").select("id, user_id, congelado").eq("id", idPedido).maybeSingle();
    if (error) return recusa("Não foi possível abrir a conversa.", 500, "ERRO_BANCO");
    // O gestor lê as conversas dos outros, mas só o dono escreve na dele.
    if (!data || data.user_id !== userId) return recusa("Conversa não encontrada.", 404, "CONVERSA");
    congelado = JSON.parse(data.congelado as string) as Congelado;
    if (!ehFormatoDeRelato(congelado.esquema)) {
      return recusa(
        "Esta conversa é do formato antigo e ficou só para consulta. Abra uma Nova conversa; se for o mesmo caso, diga o número do chamado.",
        409,
        "FORMATO_ANTIGO"
      );
    }
    const trava = await supabase.rpc("chamados_travar_conversa", { p_conversa: idPedido });
    if (trava.error) return recusa("Não foi possível abrir a conversa.", 500, "ERRO_BANCO");
    if (trava.data !== true) return recusa("A resposta anterior ainda está sendo preparada. Espere um instante.", 409, "OCUPADA", { conversaId: idPedido });
    conversaId = idPedido;
  } else {
    congelado = {
      modelo: modeloConfigurado(),
      sistema: montarPrompt(indiceDoManual()),
      ferramentas: ferramentasDaApi() as unknown as Anthropic.Tool[],
      esquema: ESQUEMA_DA_RESPOSTA
    };
    const { data, error } = await supabase
      .from("chamados_conversas")
      .insert({
        user_id: userId,
        titulo: (texto.split("\n").find((l) => l.trim()) ?? "Print sem texto").trim().slice(0, 120),
        congelado: JSON.stringify(congelado),
        modelo: congelado.modelo,
        processando_desde: new Date().toISOString()
      })
      .select("id")
      .single();
    if (error || !data) {
      console.error("[api/chamados] criar conversa:", error?.code);
      return recusa("Não foi possível abrir a conversa.", 500, "ERRO_BANCO");
    }
    conversaId = Number(data.id);
  }

  /** Grava o que houver, soma os tokens e solta a trava, tudo numa transação. */
  const fechar = async (mensagens: unknown[], chamados: unknown[], uso: Uso) => {
    const r = await supabase.rpc("chamados_fechar_turno", {
      p_conversa: conversaId,
      p_mensagens: mensagens,
      p_chamados: chamados,
      p_uso: { ...uso, custo_usd: custoEmDolar(congelado.modelo, uso) }
    });
    if (r.error) console.error("[api/chamados] fechar turno:", r.error.code);
    return r.error ? null : ((r.data ?? []) as number[]);
  };
  const desistir = async (mensagem: string, status: number, code: string, extra: Record<string, unknown> = {}) => {
    await fechar([], [], USO_ZERO);
    return recusa(mensagem, status, code, { conversaId, ...extra });
  };

  // 4. Mensagem da pessoa --------------------------------------------------------
  const lerLinhas = () =>
    supabase.from("chamados_mensagens").select("origem, papel_api, texto, conteudo").eq("conversa_id", conversaId).order("id").limit(1000);

  const antes = await lerLinhas();
  if (antes.error) return desistir("Não foi possível ler a conversa.", 500, "ERRO_BANCO");
  const linhas = (antes.data ?? []) as LinhaDeMensagem[];
  const [printsDaConversa, relatosAbertos] = await Promise.all([
    supabase.from("chamados_anexos").select("id").eq("conversa_id", conversaId).order("mensagem_id").order("created_at"),
    supabase
      .from("chamados")
      .select("id, pedidos, cobrancas, notas, nao_conferidos, relato, atualizado_em")
      .not("tipo", "is", null)
      .neq("status", "RESOLVIDO")
      .order("id", { ascending: false })
      .limit(300)
  ]);
  if (printsDaConversa.error || relatosAbertos.error) return desistir("Não foi possível ler a conversa.", 500, "ERRO_BANCO");
  const idsDosPrints = (printsDaConversa.data ?? []).map((p) => p.id as string);
  const abertos = new Map(((relatosAbertos.data ?? []) as unknown as RelatoAberto[]).map((r) => [r.id, r]));

  if (repetir) {
    if (linhas.at(-1)?.papel_api !== "user") return desistir("Não há mensagem esperando resposta.", 400, "NADA_A_REPETIR");
  } else {
    if (linhas.filter((l) => l.origem === "PESSOA").length >= MAX_MENSAGENS_POR_CONVERSA) {
      return desistir("Esta conversa ficou longa. Comece outra para o próximo problema.", 400, "CONVERSA_LONGA");
    }
    if (idsDosPrints.length + imagens.length > MAX_PRINTS_POR_CONVERSA) {
      return desistir(`Até ${MAX_PRINTS_POR_CONVERSA} prints por conversa. Comece outra para mandar mais.`, 400, "PRINTS");
    }

    const novos: (Print & { id: string; tamanho: number })[] = [];
    for (const imagem of imagens) {
      const id = randomUUID();
      const caminho = `conversa/${conversaId}/${id}.${EXTENSAO[imagem.mime]}`;
      const bytes = Buffer.from(imagem.base64, "base64");
      const envio = await prints!.storage.from(BUCKET_CHAMADOS).upload(caminho, bytes, { contentType: imagem.mime });
      if (envio.error) return desistir("Não foi possível guardar o print. Tente de novo.", 502, "PRINT");
      novos.push({ id, caminho, mime: imagem.mime, tamanho: bytes.length });
    }

    const conteudo = conteudoDaPessoa(
      `[${quem}, ${quandoBR()}]\n${texto || "(sem texto, só o print)"}`,
      novos.map(({ caminho, mime }) => ({ caminho, mime }))
    );
    const linha: LinhaDeMensagem = { origem: "PESSOA", papel_api: "user", texto, conteudo };
    const gravada = await supabase.from("chamados_mensagens").insert({ conversa_id: conversaId, ...linha }).select("id").single();
    if (gravada.error || !gravada.data) return desistir("Não foi possível gravar a mensagem.", 500, "ERRO_BANCO");
    linhas.push(linha);
    if (novos.length > 0) {
      const anexos = await supabase.from("chamados_anexos").insert(
        novos.map((n) => ({
          id: n.id,
          conversa_id: conversaId,
          mensagem_id: gravada.data.id,
          caminho: n.caminho,
          tipo_mime: n.mime,
          tamanho_bytes: n.tamanho
        }))
      );
      if (anexos.error) console.error("[api/chamados] anexos:", anexos.error.code);
      else idsDosPrints.push(...novos.map((n) => n.id));
    }
  }

  // 5. IA --------------------------------------------------------------------------
  let historico: Anthropic.MessageParam[];
  try {
    historico = await montarHistorico(conversaId, linhas, prints);
  } catch {
    return desistir("Não foi possível reabrir os prints desta conversa. Tente de novo.", 502, "PRINT", { repetir: true });
  }

  const emLinhas = (passos: Anthropic.MessageParam[], final?: string) =>
    passos.map((p, i) => {
      const ultima = final !== undefined && i === passos.length - 1;
      return { origem: ultima ? "IA" : "FERRAMENTA", papel_api: p.role, texto: ultima ? final : null, conteudo: JSON.stringify(p.content) };
    });

  const relatos = linhas.filter((l) => l.origem === "PESSOA" && l.texto).map((l) => l.texto as string);
  const ultimaDaPessoa = linhas.findLastIndex((l) => l.origem === "PESSOA");
  const jaRespondeu = linhas.slice(0, ultimaDaPessoa).some((l) => l.origem === "IA");

  try {
    const { passos, resposta, uso } = await rodarTurno({
      cliente: ia,
      congelado,
      historico,
      executar: (nome, entrada) => executarConsulta({ leitura, acesso }, nome, entrada),
      prazo,
      conferir: (r, p) =>
        conferirRelatos(r, {
          identificados: numerosConferidos([...historico, ...p]).identificados,
          relatos,
          jaRespondeu,
          abertos: new Set(abertos.keys())
        })
    });

    const contexto = {
      conversaId,
      quem,
      quando: quandoBR(),
      relatos,
      prints: idsDosPrints,
      conferidos: numerosConferidos([...historico, ...passos])
    };
    const chamados = resposta.relatos.map((c) => montarRelato(c, contexto, abertos.get(c.juntar_em) ?? null));

    const ids = await fechar(emLinhas(passos, resposta.mensagem), chamados, uso);
    if (!ids) return recusa("A resposta ficou pronta, mas não foi gravada. Tente de novo.", 500, "ERRO_BANCO", { conversaId, repetir: true });
    return NextResponse.json({ success: true, conversaId, mensagem: resposta.mensagem, chamados: ids });
  } catch (erro) {
    if (erro instanceof ErroDaIa) {
      await fechar(emLinhas(erro.passos), [], erro.uso);
      const f = FALHA[erro.codigo];
      return recusa(f.mensagem, 502, erro.codigo, { conversaId, repetir: f.repetir });
    }
    console.error("[api/chamados] turno:", erro instanceof Error ? erro.name : "falha");
    return desistir("Não foi possível responder. Tente de novo.", 500, "ERRO", { repetir: true });
  }
}
