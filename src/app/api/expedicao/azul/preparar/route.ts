import { NextResponse } from "next/server";
import { autenticarOperadorExpedicao } from "@/features/expedicao/services/azul-auth.server";
import { carregarContextoAzul } from "@/features/expedicao/services/azul-awb.server";
import { avisosBaseRetirada, opcoesDeRetiradaAzul, type BaseRetiradaAzul } from "@/features/expedicao/lib/azul-awb";
import { lerConfigAzul, localizarBaseDestino, naturezaProdutoPadrao } from "@/lib/azul/edi";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Autenticacao + LocalizarUnidades, cada uma com timeout de 30 s.
export const maxDuration = 60;

/**
 * Prepara o modal "Emitir AWB Azul": le o pedido, confere as regras e devolve o
 * que a tela pre-preenche. NAO emite nada e NAO grava nada.
 *
 * A unica chamada a Azul daqui e a consulta da base de destino por CEP
 * (LocalizarUnidades), que nao cria nada do lado deles.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { id_int?: number } | null;
  const idInt = Number(body?.id_int);
  if (!Number.isInteger(idInt) || idInt <= 0) {
    return NextResponse.json({ success: false, message: "id_int inválido." }, { status: 400 });
  }

  const auth = await autenticarOperadorExpedicao(request);
  if ("resposta" in auth) return auth.resposta;

  const cfg = lerConfigAzul();
  if (!cfg.ok) return NextResponse.json({ success: false, message: cfg.mensagem }, { status: 503 });

  const r = await carregarContextoAzul(auth.ator.supabase, idInt);
  if (!r.ok) return NextResponse.json({ success: false, code: r.code, message: r.message }, { status: r.status });
  const { ctx } = r;

  const d = ctx.destinatario;
  // Base onde o cliente retira (regra da Ideal: sem entrega). `elegivel` vem da
  // tabela de unidades; base fora da tabela fica null e nao gera aviso.
  const localizada = await localizarBaseDestino(cfg.config, ctx.cepDestino);
  let baseDestino: BaseRetiradaAzul | null = null;
  if (localizada) {
    const { data: unidade } = await auth.ator.supabase
      .from("azul_unidades")
      .select("elegivel")
      .eq("base", localizada.base)
      .maybeSingle();
    baseDestino = { ...localizada, elegivel: typeof unidade?.elegivel === "boolean" ? unidade.elegivel : null };
  }
  const avisosBase = avisosBaseRetirada(baseDestino, { cidade: d.Endereco.Cidade, uf: d.Estado });

  // A Expedicao escolhe a base (21/12/2026, caso 26869): unidades elegiveis da UF do
  // destino, com a da Azul como sugestao (mesmo fora da tabela). Leitura falhou = so a sugestao.
  const { data: unidades, error: erroUnidades } = await auth.ator.supabase
    .from("azul_unidades")
    .select("base, nome, cidade, uf, servicos")
    .eq("elegivel", true)
    .eq("uf", String(d.Estado ?? "").trim().toUpperCase());
  if (erroUnidades) console.warn(`[azul-preparar] #${idInt}: unidades da Azul nao lidas (${erroUnidades.code ?? "erro"}).`);
  const unidadesRetirada = opcoesDeRetiradaAzul(unidades ?? [], localizada, { cidade: d.Endereco.Cidade, uf: d.Estado });

  return NextResponse.json({
    success: true,
    ambiente: cfg.config.ambiente,
    nfe: {
      chave: ctx.nota.chave,
      valorTotal: ctx.nota.valorTotal,
      dataEmissao: ctx.nota.dataEmissao,
      origemData: ctx.nota.origemData
    },
    destinatario: {
      nome: d.Nome,
      documento: d.CnpjCpf,
      ie: d.IENumero,
      email: d.Contato.Email,
      telefone: d.Contato.Telefone,
      cidade: d.Endereco.Cidade,
      uf: d.Estado,
      cep: d.Endereco.CEP
    },
    qtdVolumes: ctx.qtdVolumes,
    pesoPorVolumeKg: ctx.pesoPorVolumeKg,
    naturezaPadrao: naturezaProdutoPadrao(),
    baseDestino,
    avisosBase,
    unidadesRetirada
  });
}
