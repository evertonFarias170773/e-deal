import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { ANEXO_CP_BUCKET } from "./anexos";
import { lerNfeXml } from "./nfe-xml";
import { analisarNotaParaTitulo, empresaNaAutomacao, montarTituloAutomatico, type LinhaSimulacao } from "./nfe-recebidas";
import {
  baixarXmlRecebida,
  listarRecebidas,
  registrarCiencia,
  tokenDaEmpresa,
  type ResumoFocus
} from "./focus-recebidas.server";

/**
 * Rodada das NF-e recebidas (Contas a Pagar, etapa 2, 11/12/2026). SÓ NO SERVIDOR.
 *
 * Para cada empresa LIGADA em cp_nfe_automacao:
 *  1. lista na Focus as notas novas desde o cursor `versao` e grava (cp_nfe_rodada_registrar, que
 *     classifica: ciência, quadro, já lançada, ignorada);
 *  2. registra a ciência das notas NOVA (fornecedor conhecido, emitida a partir da ligação), uma a uma;
 *  3. das notas com ciência, baixa o XML quando a Focus já tem o completo e cria o título pela regra da
 *     P5 (cp_nfe_titulo_automatico: AGUARDANDO_APROVACAO, origem AUTOMATICA); sem duplicata ou sem
 *     CFOP de compra vai para o quadro;
 *  4. anexa o XML ao título (bucket + cp_nfe_anexo_automatico).
 * Falha numa nota ou numa empresa não para as outras. A simulação faz só GET e leitura.
 *
 * Service role: só as RPCs cp_nfe_* (todas conferem estado e regras no banco), a leitura de
 * cp_nfe_automacao/empresas e o bucket de anexos.
 */

export function clienteServicoAutomacao(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !chave) return null;
  return createClient(url, chave, { auth: { persistSession: false, autoRefreshToken: false } });
}

type Contagem = Record<string, number>;
const somar = (c: Contagem, k: string) => {
  c[k] = (c[k] ?? 0) + 1;
};

export type ResumoEmpresa = {
  empresa_id: number;
  empresa: string;
  situacao: "OK" | "PULADA" | "ERRO";
  mensagem?: string;
  listadas: number;
  registro: Contagem;
  ciencia: Contagem;
  importacao: Contagem;
  anexo: Contagem;
};

const erroTexto = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 300);

async function anexarXml(servico: SupabaseClient, notaId: number, tituloId: number, chave: string, xml: string): Promise<string> {
  const caminho = `titulo/${tituloId}/${randomUUID()}.xml`;
  const corpo = Buffer.from(xml, "utf8");
  const up = await servico.storage.from(ANEXO_CP_BUCKET).upload(caminho, corpo, { contentType: "application/xml", upsert: false });
  if (up.error) {
    await servico.rpc("cp_nfe_registrar_erro", { p_nota: notaId, p_erro: `XML não enviado ao armazenamento: ${up.error.message}`, p_contar: true });
    return "FALHA";
  }
  const { error } = await servico.rpc("cp_nfe_anexo_automatico", {
    p_nota: notaId,
    p_caminho: caminho,
    p_nome: `NFe${chave}.xml`,
    p_tamanho: corpo.byteLength
  });
  if (error) {
    await servico.rpc("cp_nfe_registrar_erro", { p_nota: notaId, p_erro: `XML não anexado: ${error.message}`, p_contar: true });
    return "FALHA";
  }
  return "ANEXADO";
}

async function rodadaDaEmpresa(servico: SupabaseClient, empresa: { id: number; nome: string; cnpj: string }): Promise<ResumoEmpresa> {
  const r: ResumoEmpresa = {
    empresa_id: empresa.id, empresa: empresa.nome, situacao: "OK", listadas: 0, registro: {}, ciencia: {}, importacao: {}, anexo: {}
  };
  const ini = await servico.rpc("cp_nfe_rodada_iniciar", { p_empresa: empresa.id });
  if (ini.error) return { ...r, situacao: "ERRO", mensagem: ini.error.message };
  const inicio = ini.data as { pode: boolean; versao_cursor?: number };
  if (!inicio.pode) return { ...r, situacao: "PULADA", mensagem: "Automação desligada ou outra rodada em andamento." };

  try {
    const token = tokenDaEmpresa(empresa.cnpj);
    if (!token) {
      r.situacao = "ERRO";
      r.mensagem = "Token da Focus desta empresa não configurado no servidor.";
      return r;
    }

    // 1. Notas novas desde o cursor.
    const lista = await listarRecebidas(token, empresa.cnpj, Number(inicio.versao_cursor ?? 0));
    if (!lista.ok) {
      r.situacao = "ERRO";
      r.mensagem = lista.erro;
    } else {
      r.listadas = lista.notas.length;
      const reg = await servico.rpc("cp_nfe_rodada_registrar", { p_empresa: empresa.id, p_notas: lista.notas, p_max_versao: lista.maxVersao });
      if (reg.error) {
        r.situacao = "ERRO";
        r.mensagem = `Registrar notas: ${reg.error.message}`;
      } else {
        r.registro = (reg.data ?? {}) as Contagem;
      }
    }

    const pend = await servico.rpc("cp_nfe_pendentes", { p_empresa: empresa.id });
    if (pend.error) throw new Error(`Pendentes: ${pend.error.message}`);
    const p = pend.data as {
      ciencia: Array<{ id: number; chave: string }>;
      importar: Array<{ id: number; chave: string }>;
      anexar: Array<{ id: number; chave: string; titulo_id: number }>;
    };

    // 2. Ciência, uma nota por vez.
    for (const n of p.ciencia) {
      try {
        const c = await registrarCiencia(token, n.chave);
        await servico.rpc("cp_nfe_ciencia_resultado", {
          p_nota: n.id, p_ok: c.ok, p_protocolo: c.ok ? c.protocolo : null, p_erro: c.ok ? null : c.erro
        });
        somar(r.ciencia, c.ok ? "REGISTRADA" : "FALHA");
      } catch (e) {
        await servico.rpc("cp_nfe_ciencia_resultado", { p_nota: n.id, p_ok: false, p_protocolo: null, p_erro: erroTexto(e) });
        somar(r.ciencia, "FALHA");
      }
    }

    // 3. Importação das notas com ciência cujo XML completo já chegou.
    for (const n of p.importar) {
      try {
        const x = await baixarXmlRecebida(token, n.chave);
        if (!x.ok) {
          await servico.rpc("cp_nfe_registrar_erro", { p_nota: n.id, p_erro: x.erro, p_contar: true });
          somar(r.importacao, "FALHA_FOCUS");
          continue;
        }
        if (!x.completo) {
          somar(r.importacao, "AGUARDANDO_XML");
          continue;
        }
        const lido = lerNfeXml(x.xml);
        if (!lido.ok) {
          await servico.rpc("cp_nfe_para_quadro", { p_nota: n.id, p_motivo: `XML da Focus não lido: ${lido.erro}`, p_nfe_completa: true });
          somar(r.importacao, "QUADRO");
          continue;
        }
        if (lido.nfe.destinatario.documento !== empresa.cnpj) {
          await servico.rpc("cp_nfe_para_quadro", {
            p_nota: n.id, p_motivo: `O XML traz o destinatário ${lido.nfe.destinatario.documento}, não o CNPJ da empresa.`, p_nfe_completa: true
          });
          somar(r.importacao, "QUADRO");
          continue;
        }
        const analise = analisarNotaParaTitulo(lido.nfe);
        if (!analise.ok) {
          await servico.rpc("cp_nfe_para_quadro", { p_nota: n.id, p_motivo: analise.motivo, p_nfe_completa: true });
          somar(r.importacao, "QUADRO");
          continue;
        }
        const t = montarTituloAutomatico(lido.nfe, null);
        const criado = await servico.rpc("cp_nfe_titulo_automatico", {
          p_nota: n.id, p_emitente: t.emitente, p_dados: t.dados, p_parcelas: t.parcelas
        });
        if (criado.error) {
          await servico.rpc("cp_nfe_registrar_erro", { p_nota: n.id, p_erro: criado.error.message, p_contar: true });
          somar(r.importacao, "FALHA");
          continue;
        }
        const res = criado.data as { resultado: string; titulo_id?: number };
        somar(r.importacao, res.resultado);
        if (res.resultado === "CRIADO" && res.titulo_id) {
          somar(r.anexo, await anexarXml(servico, n.id, res.titulo_id, n.chave, x.xml));
        }
      } catch (e) {
        await servico.rpc("cp_nfe_registrar_erro", { p_nota: n.id, p_erro: erroTexto(e), p_contar: true });
        somar(r.importacao, "FALHA");
      }
    }

    // 4. XML que ficou sem anexar numa rodada anterior.
    for (const n of p.anexar) {
      try {
        const x = await baixarXmlRecebida(token, n.chave);
        if (x.ok && x.completo) somar(r.anexo, await anexarXml(servico, n.id, n.titulo_id, n.chave, x.xml));
      } catch (e) {
        await servico.rpc("cp_nfe_registrar_erro", { p_nota: n.id, p_erro: erroTexto(e), p_contar: true });
        somar(r.anexo, "FALHA");
      }
    }
    return r;
  } catch (e) {
    r.situacao = "ERRO";
    r.mensagem = erroTexto(e);
    return r;
  } finally {
    await servico.rpc("cp_nfe_rodada_concluir", { p_empresa: empresa.id, p_resumo: r });
  }
}

/** Rodada de todas as empresas ligadas. Uma empresa com erro não para as outras. */
export async function executarRodada(servico: SupabaseClient): Promise<ResumoEmpresa[]> {
  const { data: ligadas, error } = await servico.from("cp_nfe_automacao").select("empresa_id").eq("ativo", true);
  if (error) throw new Error(`Ler empresas ligadas: ${error.message}`);
  const ids = (ligadas ?? []).map((l) => Number(l.empresa_id));
  if (ids.length === 0) return [];
  const { data: empresas } = await servico.from("empresas").select("id,nome_fantasia,empresa,cnpj").in("id", ids);
  const saida: ResumoEmpresa[] = [];
  // Só as empresas do grupo (empresaNaAutomacao): a DSEG fica fora mesmo que alguém a ligue.
  for (const e of (empresas ?? []).filter((x) => empresaNaAutomacao(String(x.cnpj ?? "")))) {
    const empresa = { id: Number(e.id), nome: String(e.nome_fantasia || e.empresa || `Empresa ${e.id}`), cnpj: String(e.cnpj ?? "").replace(/\D/g, "") };
    try {
      saida.push(await rodadaDaEmpresa(servico, empresa));
    } catch (err) {
      saida.push({ empresa_id: empresa.id, empresa: empresa.nome, situacao: "ERRO", mensagem: erroTexto(err), listadas: 0, registro: {}, ciencia: {}, importacao: {}, anexo: {} });
    }
  }
  return saida;
}

// ---------------------------------------------------------------------------------------------
// Simulação: só GET na Focus e leitura no banco (cp_nfe_simular). Nenhum POST, nenhum título.

export async function simularRodada(
  cliente: SupabaseClient,
  empresa: { id: number; cnpj: string },
  ligadoEm: string
): Promise<{ ok: true; linhas: LinhaSimulacao[]; listadas: number } | { ok: false; erro: string }> {
  if (!empresaNaAutomacao(empresa.cnpj)) return { ok: false, erro: "Esta empresa não faz parte da automação das notas recebidas." };
  const token = tokenDaEmpresa(empresa.cnpj);
  if (!token) return { ok: false, erro: "Token da Focus desta empresa não configurado no servidor." };
  const lista = await listarRecebidas(token, empresa.cnpj, 0, 30);
  if (!lista.ok) return { ok: false, erro: lista.erro };
  const { data, error } = await cliente.rpc("cp_nfe_simular", { p_empresa: empresa.id, p_notas: lista.notas, p_ligado_em: ligadoEm });
  if (error) return { ok: false, erro: error.message };
  const decisoes = new Map((data as Array<{ chave: string; decisao: string; motivo: string }>).map((d) => [d.chave, d]));
  const linhas: LinhaSimulacao[] = [];
  for (const n of lista.notas as ResumoFocus[]) {
    const d = decisoes.get(n.chave_nfe);
    const linha: LinhaSimulacao = {
      chave: n.chave_nfe,
      emitente: String(n.nome_emitente ?? ""),
      documento: String(n.documento_emitente ?? ""),
      valor: Number(n.valor_total ?? 0),
      emissao: String(n.data_emissao ?? ""),
      decisao: d?.decisao ?? "?",
      motivo: d?.motivo ?? ""
    };
    const completa = n.nfe_completa === true || n.nfe_completa === "true";
    if (completa && (linha.decisao === "CIENCIA" || linha.decisao === "JA_TEM_CIENCIA")) {
      const x = await baixarXmlRecebida(token, n.chave_nfe);
      if (x.ok && x.completo) {
        const lido = lerNfeXml(x.xml);
        if (!lido.ok) linha.depoisDoXml = { titulo: false, motivo: lido.erro };
        else {
          const a = analisarNotaParaTitulo(lido.nfe);
          const t = montarTituloAutomatico(lido.nfe, null);
          linha.depoisDoXml = a.ok
            ? { titulo: true, motivo: "Criaria o título AGUARDANDO_APROVACAO (origem automática) com o XML anexado.", parcelas: t.parcelas, total: t.dados.valor_total }
            : { titulo: false, motivo: `Quadro: ${a.motivo}` };
        }
      }
    }
    linhas.push(linha);
  }
  linhas.sort((a, b) => b.emissao.localeCompare(a.emissao));
  return { ok: true, linhas, listadas: lista.notas.length };
}
