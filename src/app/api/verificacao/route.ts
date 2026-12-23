import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";

import {
  findInscricaoEstadualAtiva,
  mapearEnderecoDoEstabelecimento,
  registrarConsultaCnpjWs,
  requisicaoCnpjWs,
  textoDaReceita,
  tipoContribuintePelaInscricao
} from "@/lib/documentos/cnpj-ws";

function toText(value: unknown) {
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

async function fetchJsonWithTimeout<T>(url: string, headers?: HeadersInit): Promise<{ ok: true; data: T } | { ok: false; status?: number }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const response = await fetch(url, {
      method: "GET",
      headers,
      signal: controller.signal,
      cache: "no-store"
    });

    if (!response.ok) {
      return { ok: false, status: response.status };
    }

    const data = (await response.json()) as T;
    return { ok: true, data };
  } catch {
    return { ok: false };
  } finally {
    clearTimeout(timeout);
  }
}

export async function POST(request: Request) {
  // Autenticação JWT — o MESMO bloco de gerar-boleto, gerar-pix e gerar-cartao-asas.
  //
  // Esta rota consome credencial ou cota da empresa (OpenAI, cnpj.ws, CPFHub) e
  // respondia sem sessão nenhuma: qualquer pessoa com a URL queimava dinheiro e
  // cota do fornecedor. Só sessão, sem permissão nova — mesmo nível das rotas de
  // cobrança. A checagem vem ANTES de qualquer chamada externa.
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey) {
    console.error("[API][Verificacao] ENV AUSENTE");
    return NextResponse.json(
      { success: false, message: "Erro interno no servidor de banco de dados." },
      { status: 500 }
    );
  }

  const authHeader = request.headers.get("authorization") ?? "";
  const tokenSessao = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!tokenSessao) {
    return NextResponse.json({ success: false, message: "Sessão não encontrada." }, { status: 401 });
  }

  const supabaseSessao = createSupabaseClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: `Bearer ${tokenSessao}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: authData, error: authError } = await supabaseSessao.auth.getUser();
  if (authError || !authData.user) {
    return NextResponse.json({ success: false, message: "Sessão inválida." }, { status: 401 });
  }

  try {
    const { tipo, documento } = await request.json();

    if (!tipo || !documento) {
      return NextResponse.json(
        { success: false, errorMessage: "Tipo de documento e número são obrigatórios." },
        { status: 400 }
      );
    }

    const cleanDoc = documento.replace(/\D/g, "");

    if (tipo === "CPF") {
      return NextResponse.json(
        { success: false, errorMessage: "Use a rota exclusiva /api/verificacao/cpf para consultas de CPF." },
        { status: 400 }
      );
    } else if (tipo === "CNPJ") {
      if (cleanDoc.length !== 14) {
        return NextResponse.json(
          { success: false, errorMessage: "CNPJ deve conter 14 dígitos." },
          { status: 400 }
        );
      }

      const inicio = Date.now();
      const requisicao = requisicaoCnpjWs(cleanDoc, "Verificacao");
      const result = await fetchJsonWithTimeout<any>(requisicao.url, requisicao.headers);
      registrarConsultaCnpjWs("Verificacao", requisicao, result, inicio);
      if (!result.ok) {
        return NextResponse.json(
          { success: false, errorMessage: "Não foi possível consultar o CNPJ no serviço externo." },
          { status: 502 }
        );
      }

      const data = result.data;
      const estabelecimento = data.estabelecimento || {};
      const cidade = textoDaReceita(estabelecimento.cidade?.nome);
      const uf = toText(estabelecimento.estado?.sigla).toUpperCase();
      
      const tipoLogradouro = textoDaReceita(estabelecimento.tipo_logradouro);
      const logradouro = textoDaReceita(estabelecimento.logradouro);
      const enderecoCompleto = [
        tipoLogradouro ? `${tipoLogradouro} ${logradouro}` : logradouro,
        textoDaReceita(estabelecimento.numero),
        textoDaReceita(estabelecimento.complemento),
        textoDaReceita(estabelecimento.bairro),
        cidade && uf ? `${cidade}/${uf}` : ""
      ].filter(Boolean).join(", ");

      const ddd1 = toText(estabelecimento.ddd1);
      const tel1 = toText(estabelecimento.telefone1);
      const telefone = ddd1 && tel1 ? `(${ddd1}) ${tel1}` : "";

      const socioPrincipal = data.socios && data.socios.length > 0 ? toText(data.socios[0].nome) : "";
      
      const atividadePrincipal = data.estabelecimento?.atividade_principal
        ? `${data.estabelecimento.atividade_principal.id} - ${data.estabelecimento.atividade_principal.descricao}`
        : "";

      /*
        ACRESCIMO DE 17/09/2026 — o que a rota já tinha em mãos e não expunha.

        A consulta sempre devolveu as inscrições estaduais e o endereço campo a
        campo dentro de `rawPayload`, mas aqui em cima só saía o endereço
        CONCATENADO numa string, que nenhum formulário consegue reaproveitar, e
        a IE não saía de jeito nenhum. Quem precisava disso (o bloco "Adicionar
        novo endereço") não tinha rota: a outra, `/api/cadastros/consultar-
        documento`, recusa com 409 documento já cadastrado — e um recebedor pode
        perfeitamente ser cliente da casa.

        É ACRÉSCIMO: nenhum campo existente muda de nome, de tipo ou de valor, e
        a tela de Verificação segue lendo exatamente o que lia. O mapeamento e a
        escolha da IE ativa são os MESMOS de consultar-documento, agora
        importados de `@/lib/documentos/cnpj-ws` em vez de copiados.
      */
      const insEstadual = findInscricaoEstadualAtiva(estabelecimento.inscricoes_estaduais, uf);

      return NextResponse.json({
        success: true,
        data: {
          documento,
          tipo: "CNPJ",
          razaoSocial: textoDaReceita(data.razao_social),
          nomeFantasia: textoDaReceita(estabelecimento.nome_fantasia),
          contato: toText(estabelecimento.email) || socioPrincipal,
          telefone: telefone,
          email: toText(estabelecimento.email),
          endereco: enderecoCompleto,
          cep: toText(estabelecimento.cep),
          insEstadual,
          tipoContribuinte: tipoContribuintePelaInscricao(insEstadual),
          enderecoCampos: mapearEnderecoDoEstabelecimento(estabelecimento),
          capitalSocial: data.capital_social ? Number(data.capital_social) : undefined,
          naturezaJuridica: data.natureza_juridica ? `${data.natureza_juridica.id} - ${data.natureza_juridica.descricao}` : "",
          qualificacaoResponsavel: data.qualificacao_do_responsavel ? `${data.qualificacao_do_responsavel.id} - ${data.qualificacao_do_responsavel.descricao}` : "",
          situacaoCadastral: toText(estabelecimento.situacao_cadastral),
          dataAbertura: toText(estabelecimento.data_inicio_atividade),
          socioPrincipal: socioPrincipal,
          atividadePrincipal: atividadePrincipal,
          simplesNacional: data.simples ? (data.simples.simples === "Sim" ? "Optante" : "Não optante") : "",
          mei: data.simples ? (data.simples.mei === "Sim" ? "Sim" : "Não") : "",
          consultaData: new Date().toISOString(),
          rawPayload: data
        }
      });
    }

    return NextResponse.json(
      { success: false, errorMessage: "Tipo de documento inválido. Escolha CPF ou CNPJ." },
      { status: 400 }
    );
  } catch (err) {
    console.error("Erro na rota de verificação de documento:", err);
    return NextResponse.json(
      { success: false, errorMessage: "Falha interna ao processar consulta." },
      { status: 500 }
    );
  }
}
