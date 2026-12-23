"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowLeft, FileUp, Loader2, Plus, ScanBarcode, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { SituacaoParcelaBadge, SituacaoTituloBadge } from "./components/SituacaoBadge";
import {
  BOTAO_PERIGO,
  BOTAO_PRIMARIO,
  BOTAO_SECUNDARIO,
  CABECALHO_LINHA_ESTILO,
  CONTEXTO_CP,
  LINHA_ESTILO,
  SECAO,
  TABELA,
  TABELA_CAIXA,
  TABELA_CAIXA_ESTILO,
  TD_COMPACTO,
  TH_COMPACTO,
  TH_ESTILO,
  TITULO_SECAO
} from "./lib/estilo";
import { useAuth } from "@/features/auth/AuthProvider";
import { hasPermissao } from "@/features/auth/usuarios.service";
import { formatCurrency } from "@/lib/formatters/currency";
import { formatDataCivil, formatDateTime } from "@/lib/formatters/date";
import { montarArvore } from "./lib/config-contas-pagar";
import { AnexosTituloCard } from "./components/AnexosTituloCard";
import { AprovacaoTituloCard } from "./components/AprovacaoTituloCard";
import { PagamentosTituloCard } from "./components/PagamentosTituloCard";
import { avisoAlteracaoAprovado, tituloAceitaAlteracao, tituloCancelavel } from "./lib/aprovacao";
import { importarXmlNfe, lerChaveDanfe } from "./services/importar-xml.service";
import { procurarChaveNaFocus, xmlDaNotaRecebida } from "./services/nfe-recebidas.service";
import { lerChaveNfe } from "./lib/nfe-xml";
import { enviarAnexo } from "./services/anexos.service";
import {
  FORMAS_PAGAMENTO_TITULO,
  TIPOS_DOCUMENTO,
  centavosParaTexto,
  dividirEmParcelas,
  paraCentavos,
  parcelaVazia,
  rotuloSituacaoTitulo,
  somaParcelasCentavos,
  tituloVazio,
  validarTitulo,
  type ParcelaForm,
  type TituloForm
} from "./lib/titulos";
import {
  cancelarTitulo,
  lerOpcoesDoFormulario,
  lerTitulo,
  salvarTitulo,
  type CategoriaOpcao,
  type ContaOpcao,
  type EmpresaOpcao,
  type FornecedorOpcao,
  type Semelhante
} from "./services/titulos.service";

/**
 * Contas a Pagar → título (10/12/2026, P3): lançar e editar título e parcelas antes da aprovação.
 * Grava pelo banco (cp_titulo_salvar), que confere permissão, soma das parcelas e duplicidade; o
 * semelhante (mesmo fornecedor e valor, vencimento a até 3 dias) volta sem gravar e pede motivo.
 */

const inputClass =
  "w-full rounded-2xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#0f9f9a] focus:ring-4 focus:ring-[#dff8f6] disabled:bg-slate-100 disabled:text-slate-500";
const botaoPrimario = BOTAO_PRIMARIO;
const botaoSecundario = BOTAO_SECUNDARIO;

function Campo({ rotulo, children, largo = false }: { rotulo: string; children: ReactNode; largo?: boolean }) {
  return (
    <label className={`block space-y-1.5 ${largo ? "md:col-span-2" : ""}`}>
      <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{rotulo}</span>
      {children}
    </label>
  );
}

function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className={SECAO}>
      <h2 className={`mb-4 ${TITULO_SECAO}`}>{titulo}</h2>
      {children}
    </section>
  );
}

/** Erro de nota já lançada ("... já está lançada no título N.") com o link para o título. */
function ErroComLink({ erro }: { erro: string }) {
  const m = /lançad[ao] no título (?:nº )?(\d+)/.exec(erro);
  return (
    <p className="text-sm font-medium text-red-600">
      {erro}
      {m ? (
        <>
          {" "}
          <Link href={`/contas-a-pagar/${m[1]}`} className="font-semibold underline">Abrir o título {m[1]}</Link>
        </>
      ) : null}
    </p>
  );
}

const textoValor = (v: unknown) => (v === null || v === undefined || v === "" ? "" : centavosParaTexto(Math.round(Number(v) * 100)));
const texto = (v: unknown) => (v === null || v === undefined ? "" : String(v));

export function TituloFormPage({ id }: { id: number | null }) {
  const router = useRouter();
  const { user } = useAuth();
  const podeLancar = hasPermissao(user, "contas_pagar.lancar");
  const podeAprovar = hasPermissao(user, "contas_pagar.aprovar");
  const ehAdminContasPagar = hasPermissao(user, "contas_pagar.admin");
  const podeBaixar = hasPermissao(user, "contas_pagar.baixar");

  const [carregado, setCarregado] = useState(false);
  const [erroLeitura, setErroLeitura] = useState("");
  const [fornecedores, setFornecedores] = useState<FornecedorOpcao[]>([]);
  const [contas, setContas] = useState<ContaOpcao[]>([]);
  const [categorias, setCategorias] = useState<CategoriaOpcao[]>([]);
  const [empresas, setEmpresas] = useState<EmpresaOpcao[]>([]);
  const [categoriaObrigatoria, setCategoriaObrigatoria] = useState(false);

  const [form, setForm] = useState<TituloForm>(tituloVazio());
  const [parcelas, setParcelas] = useState<ParcelaForm[]>([parcelaVazia()]);
  const [situacao, setSituacao] = useState<string>("RASCUNHO");
  const [info, setInfo] = useState<Record<string, unknown> | null>(null);
  const [situacoesParcelas, setSituacoesParcelas] = useState<string[]>([]);

  const [buscaFornecedor, setBuscaFornecedor] = useState("");
  const [dividirN, setDividirN] = useState("1");
  const [dividirPrimeiro, setDividirPrimeiro] = useState("");
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [semelhantes, setSemelhantes] = useState<Semelhante[] | null>(null);
  const [situacaoPendente, setSituacaoPendente] = useState<"RASCUNHO" | "AGUARDANDO_APROVACAO">("RASCUNHO");
  const [motivoSemelhante, setMotivoSemelhante] = useState("");
  const [motivoCancelar, setMotivoCancelar] = useState("");
  const [recarga, setRecarga] = useState(0);
  // P5: importação do XML da NF-e (só no título novo). O XML vira anexo depois do primeiro salvar.
  const [arquivoXml, setArquivoXml] = useState<File | null>(null);
  const [importando, setImportando] = useState(false);
  const [avisoImportacao, setAvisoImportacao] = useState("");
  const importado = id === null && arquivoXml !== null;
  // Chave da DANFE (sem XML): preenche chave, série, número e fornecedor; o resto a pessoa digita.
  const [campoChave, setCampoChave] = useState("");
  const [lendoChave, setLendoChave] = useState(false);
  const [chaveLida, setChaveLida] = useState(false);
  const [arrastando, setArrastando] = useState(false);
  const campoArquivoXml = useRef<HTMLInputElement>(null);
  // Atalho "Importar XML" do quadro Notas recebidas: o XML que o fornecedor mandar tem que ser desta nota.
  const [chaveEsperada, setChaveEsperada] = useState("");

  useEffect(() => {
    let ativo = true;
    Promise.all([lerOpcoesDoFormulario(), id ? lerTitulo(id) : Promise.resolve(null)]).then(([op, tit]) => {
      if (!ativo) return;
      if (!op.ok) {
        setErroLeitura(op.erro);
        setCarregado(true);
        return;
      }
      setFornecedores(op.dado.fornecedores);
      setContas(op.dado.contas);
      setCategorias(op.dado.categorias);
      setEmpresas(op.dado.empresas);
      setCategoriaObrigatoria(op.dado.categoriaObrigatoria);
      if (id === null) {
        // /contas-a-pagar/novo?xml=<chave>&empresa=<id>: prazo da ciência encerrado, o XML vem do fornecedor.
        const parametros = new URLSearchParams(window.location.search);
        const chaveXml = (parametros.get("xml") ?? "").replace(/\D/g, "");
        const empresaXml = parametros.get("empresa") ?? "";
        if (chaveXml.length === 44 && op.dado.empresas.some((e) => String(e.id) === empresaXml)) {
          setChaveEsperada(chaveXml);
          setForm((atual) => ({ ...atual, empresa_id: empresaXml }));
        }
      }
      if (tit && !tit.ok) {
        setErroLeitura(tit.erro);
      } else if (tit && tit.ok) {
        const t = tit.dado.titulo;
        setInfo(t);
        setSituacao(t.situacao);
        setForm({
          empresa_id: texto(t.empresa_id),
          fornecedor_id: texto(t.fornecedor_id),
          tipo_documento: texto(t.tipo_documento),
          numero_documento: texto(t.numero_documento),
          serie: texto(t.serie),
          chave_acesso: texto(t.chave_acesso),
          data_emissao: texto(t.data_emissao),
          competencia: texto(t.competencia).slice(0, 7),
          valor_total: textoValor(t.valor_total),
          categoria_id: texto(t.categoria_id),
          conta_prevista_id: texto(t.conta_prevista_id),
          forma_pagamento: texto(t.forma_pagamento),
          descricao: texto(t.descricao),
          observacoes: texto(t.observacoes)
        });
        setParcelas(
          tit.dado.parcelas.map((p) => ({
            vencimento: texto(p.vencimento),
            valor: textoValor(p.valor),
            desconto: Number(p.desconto) ? textoValor(p.desconto) : "",
            acrescimo: Number(p.acrescimo) ? textoValor(p.acrescimo) : "",
            codigo_barras: texto(p.linha_digitavel ?? p.codigo_barras),
            pix_copia_cola: texto(p.pix_copia_cola),
            observacoes: texto(p.observacoes)
          }))
        );
        setSituacoesParcelas(tit.dado.parcelas.map((p) => texto(p.situacao)));
      }
      setCarregado(true);
    });
    return () => {
      ativo = false;
    };
  }, [id, recarga]);

  // Etapa 2: /contas-a-pagar/novo?nfe=<id> abre a nota recebida pela Focus direto na conferência da importação.
  const notaAberta = useRef(false);
  useEffect(() => {
    if (id !== null || !carregado || empresas.length === 0 || notaAberta.current) return;
    const nfe = Number(new URLSearchParams(window.location.search).get("nfe"));
    if (!Number.isInteger(nfe) || nfe <= 0) return;
    notaAberta.current = true;
    xmlDaNotaRecebida(nfe).then((r) => {
      if (!r.ok) {
        setErro(r.erro);
        return;
      }
      importarXml(new File([r.dado.xml], `NFe${r.dado.chave}.xml`, { type: "application/xml" }), r.dado.empresaId, "Nota recebida pela Focus");
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, carregado, empresas]);

  const editavel = podeLancar && (id === null || tituloAceitaAlteracao(situacao));
  const aprovado = id !== null && situacao === "APROVADO";
  const cancelavel = podeLancar && id !== null && tituloCancelavel(situacao);
  const fornecedorAtual = fornecedores.find((f) => f.cliente_id === form.fornecedor_id) ?? null;
  const fornecedoresFiltrados = useMemo(() => {
    const q = buscaFornecedor.trim().toLowerCase();
    const digitos = q.replace(/\D/g, "");
    return fornecedores.filter(
      (f) =>
        f.cliente_id === form.fornecedor_id ||
        !q ||
        f.nome.toLowerCase().includes(q) ||
        (digitos.length >= 3 && f.documento.replace(/\D/g, "").includes(digitos)) ||
        String(f.codigo ?? "") === q
    );
  }, [fornecedores, buscaFornecedor, form.fornecedor_id]);
  const contasDaEmpresa = contas.filter((c) => String(c.empresa_id) === form.empresa_id && (c.ativa || String(c.id) === form.conta_prevista_id));
  const arvoreCategorias = useMemo(
    () => montarArvore(categorias.map((c) => ({ ...c, tipo: "", observacoes: null }))).filter((c) => c.ativa || String(c.id) === form.categoria_id),
    [categorias, form.categoria_id]
  );
  const totalCentavos = paraCentavos(form.valor_total) ?? 0;
  const somaCentavos = somaParcelasCentavos(parcelas);

  const mudar = (campo: keyof TituloForm, valor: string) => setForm((f) => ({ ...f, [campo]: valor }));
  const mudarParcela = (i: number, campo: keyof ParcelaForm, valor: string) =>
    setParcelas((ps) => ps.map((p, j) => (j === i ? { ...p, [campo]: valor } : p)));

  function escolherFornecedor(clienteId: string) {
    const f = fornecedores.find((x) => x.cliente_id === clienteId);
    setForm((atual) => ({
      ...atual,
      fornecedor_id: clienteId,
      forma_pagamento: atual.forma_pagamento || f?.forma_pagamento_padrao || ""
    }));
  }

  async function importarXml(arquivo: File | null, empresaId?: number, origemTexto = "XML lido") {
    if (!arquivo) return;
    const empresa = empresas.find((e) => (empresaId ? e.id === empresaId : String(e.id) === form.empresa_id));
    if (!empresa) return setErro("Escolha a empresa do título antes de importar o XML.");
    setImportando(true);
    setErro("");
    setAviso("");
    setAvisoImportacao("");
    const conteudo = await arquivo.text();
    const r = await importarXmlNfe(conteudo, { id: empresa.id, nome: empresa.nome, cnpj: empresa.cnpj }, chaveEsperada);
    if (!r.ok) {
      setImportando(false);
      setArquivoXml(null);
      return setErro(r.erro);
    }
    // O fornecedor pode ter acabado de nascer: relê a lista para ele aparecer no campo.
    const op = await lerOpcoesDoFormulario();
    if (op.ok) setFornecedores(op.dado.fornecedores);
    const f = op.ok ? op.dado.fornecedores.find((x) => x.cliente_id === r.dado.fornecedorId) : undefined;
    const n = r.dado.nfe;
    setForm((atual) => ({
      ...atual,
      empresa_id: String(empresa.id),
      fornecedor_id: r.dado.fornecedorId,
      tipo_documento: "NFE",
      numero_documento: n.numero,
      serie: n.serie,
      chave_acesso: n.chave,
      data_emissao: n.emissao,
      competencia: n.emissao.slice(0, 7),
      valor_total: centavosParaTexto(Math.round(r.dado.total * 100)),
      forma_pagamento: atual.forma_pagamento || f?.forma_pagamento_padrao || (n.duplicatas.length ? "BOLETO" : ""),
      descricao: atual.descricao || `NF-e ${n.numero}${n.serie ? `/${n.serie}` : ""} de ${n.emitente.nome}`
    }));
    setParcelas(
      r.dado.parcelas.map((p) => ({ ...parcelaVazia(), vencimento: p.vencimento, valor: centavosParaTexto(Math.round(p.valor * 100)) }))
    );
    setArquivoXml(arquivo);
    const quem =
      r.dado.fornecedorAcao === "CADASTRO_CRIADO"
        ? `Fornecedor novo cadastrado com os dados do XML (código ${r.dado.fornecedorCodigo}).`
        : r.dado.fornecedorAcao === "DADOS_DE_PAGAMENTO_CRIADOS"
          ? `Fornecedor já cadastrado (código ${r.dado.fornecedorCodigo}); os dados de pagamento dele foram criados em branco.`
          : `Fornecedor já cadastrado (código ${r.dado.fornecedorCodigo}).`;
    setAvisoImportacao(
      [`${origemTexto}: NF-e ${n.numero}, chave ${n.chave}.`, quem, r.dado.aviso, "Confira os dados e clique em Salvar rascunho: o XML fica anexado ao título."]
        .filter(Boolean)
        .join(" ")
    );
    setImportando(false);
  }

  async function lerChave() {
    if (!campoChave.trim()) return setErro("Digite ou leia a chave de acesso.");
    const empresa = empresas.find((e) => String(e.id) === form.empresa_id);
    if (!empresa) return setErro("Escolha a empresa do título antes de ler a chave.");
    setLendoChave(true);
    setErro("");
    setAviso("");
    setAvisoImportacao("");
    // Etapa 2: a chave é procurada entre as notas recebidas pela Focus (só consulta, sem ciência).
    const decifrada = lerChaveNfe(campoChave);
    const naFocus = decifrada.ok ? await procurarChaveNaFocus(empresa.id, decifrada.chave.chave) : null;
    if (naFocus?.ok && naFocus.dado.encontrada && naFocus.dado.xml) {
      setLendoChave(false);
      setCampoChave(decifrada.ok ? decifrada.chave.chave : campoChave);
      await importarXml(new File([naFocus.dado.xml], `NFe${decifrada.ok ? decifrada.chave.chave : ""}.xml`, { type: "application/xml" }), empresa.id, "Nota encontrada na Focus com o XML completo");
      return;
    }
    const resumoFocus = naFocus?.ok && naFocus.dado.encontrada ? naFocus.dado.resumo : null;
    const r = await lerChaveDanfe(campoChave, { id: empresa.id });
    if (!r.ok) {
      setLendoChave(false);
      return setErro(r.erro);
    }
    const op = await lerOpcoesDoFormulario();
    if (op.ok) setFornecedores(op.dado.fornecedores);
    const f = op.ok ? op.dado.fornecedores.find((x) => x.cliente_id === r.dado.fornecedorId) : undefined;
    const c = r.dado.chave;
    setForm((atual) => ({
      ...atual,
      fornecedor_id: r.dado.fornecedorId,
      tipo_documento: "NFE",
      numero_documento: c.numero,
      serie: c.serie,
      chave_acesso: c.chave,
      competencia: atual.competencia || c.anoMes,
      data_emissao: atual.data_emissao || (resumoFocus?.data_emissao ? resumoFocus.data_emissao.slice(0, 10) : ""),
      valor_total: atual.valor_total || (resumoFocus?.valor_total ? centavosParaTexto(Math.round(Number(resumoFocus.valor_total) * 100)) : ""),
      forma_pagamento: atual.forma_pagamento || f?.forma_pagamento_padrao || "",
      descricao: atual.descricao || `NF-e ${c.numero}${c.serie ? `/${c.serie}` : ""} de ${r.dado.fornecedorNome}`
    }));
    setCampoChave(c.chave);
    setChaveLida(true);
    setLendoChave(false);
    setAvisoImportacao(
      `Chave lida: NF-e ${c.numero}, série ${c.serie}, emitida em ${c.anoMes.slice(5, 7)}/${c.anoMes.slice(0, 4)} por ${r.dado.fornecedorNome} (código ${r.dado.fornecedorCodigo}).` +
        (r.dado.fornecedorAcao === "DADOS_DE_PAGAMENTO_CRIADOS" ? " Os dados de pagamento desse fornecedor foram criados em branco." : "") +
        (resumoFocus
          ? ` A nota está na Focus (R$ ${Number(resumoFocus.valor_total ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}), ainda sem o XML completo: emissão e valor vieram de lá; preencha as parcelas olhando a DANFE, ou aceite a nota no quadro Notas recebidas da lista para importar quando o XML chegar.`
          : " Preencha a emissão, o valor total e as parcelas olhando a DANFE.")
    );
  }

  function descartarImportacao() {
    setArquivoXml(null);
    setChaveLida(false);
    setCampoChave("");
    setAvisoImportacao("");
    setErro("");
    setForm((atual) => ({ ...tituloVazio(), empresa_id: atual.empresa_id }));
    setParcelas([parcelaVazia()]);
  }

  function gerarParcelas() {
    const n = Number(dividirN);
    if (!totalCentavos) return setErro("Informe o valor total antes de dividir.");
    if (!Number.isInteger(n) || n < 1 || n > 60) return setErro("Informe de 1 a 60 parcelas.");
    if (!dividirPrimeiro) return setErro("Informe o primeiro vencimento.");
    setErro("");
    setParcelas(dividirEmParcelas(totalCentavos, n, dividirPrimeiro));
  }

  async function salvar(destino: "RASCUNHO" | "AGUARDANDO_APROVACAO", motivo = "") {
    const problema = validarTitulo(form, parcelas, { categoriaObrigatoria });
    if (problema) {
      setErro(problema);
      setAviso("");
      return;
    }
    if (fornecedorAtual?.bloqueado && (id === null || info?.fornecedor_id !== form.fornecedor_id)) {
      setErro("Fornecedor bloqueado: não recebe título novo.");
      return;
    }
    setGravando(true);
    setErro("");
    const r = await salvarTitulo(id, form, parcelas, destino, motivo, importado ? "XML" : "MANUAL");
    setGravando(false);
    if (!r.ok) {
      setErro(r.erro);
      setAviso("");
      return;
    }
    if (!r.gravado) {
      setSituacaoPendente(destino);
      setSemelhantes(r.semelhantes);
      return;
    }
    setSemelhantes(null);
    setMotivoSemelhante("");
    setAviso(
      aprovado
        ? avisoAlteracaoAprovado(r.mudancas)
        : destino === "AGUARDANDO_APROVACAO"
          ? "Título enviado para aprovação."
          : "Rascunho salvo."
    );
    if (id === null && arquivoXml) {
      // O XML importado vira anexo (tipo XML) do título recém-criado, pelo caminho da P4.
      setGravando(true);
      const anexo = await enviarAnexo(r.tituloId, arquivoXml, "XML", "XML da NF-e importado");
      setGravando(false);
      if (!anexo.ok) {
        setErro(`Título ${r.tituloId} salvo, mas o XML não foi anexado: ${anexo.erro} Abra o título e anexe pelo quadro Anexos.`);
        return;
      }
    }
    if (id === null) router.push(`/contas-a-pagar/${r.tituloId}`);
    else setRecarga((n) => n + 1);
  }

  async function cancelar() {
    if (!id) return;
    if (!motivoCancelar.trim()) return setErro("Informe o motivo do cancelamento.");
    setGravando(true);
    const r = await cancelarTitulo(id, motivoCancelar.trim());
    setGravando(false);
    if (!r.ok) return setErro(r.erro);
    setMotivoCancelar("");
    setAviso("Título cancelado.");
    setRecarga((n) => n + 1);
  }

  if (!carregado) {
    return <p className="flex items-center gap-2 px-4 py-6 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Carregando...</p>;
  }
  if (erroLeitura) {
    return <p className="px-4 py-6 text-sm font-medium text-red-600">{erroLeitura}</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3">
        <Link href="/contas-a-pagar" className="flex items-center gap-1.5 self-start text-sm font-semibold text-slate-500 hover:text-slate-800">
          <ArrowLeft className="h-4 w-4" /> Contas a Pagar
        </Link>
        <PageHeader
          context={CONTEXTO_CP}
          title={id ? `Título ${id}` : "Novo título"}
          action={id ? <SituacaoTituloBadge situacao={situacao} /> : undefined}
        />
        {!podeLancar && <p className="text-sm text-slate-500">Só quem tem a permissão Lançar Contas a Pagar altera títulos. Você está vendo só para consulta.</p>}
        {podeLancar && id !== null && !tituloAceitaAlteracao(situacao) && (
          <p className="text-sm text-slate-500">Título {rotuloSituacaoTitulo(situacao).toLowerCase()}: não pode mais ser alterado aqui.</p>
        )}
        {podeLancar && aprovado && (
          <p className="rounded-2xl border border-orange-200 bg-orange-50 px-4 py-3 text-sm text-orange-800 dark:border-orange-800 dark:bg-orange-900/30 dark:text-orange-200">
            Título aprovado. Mudar empresa, fornecedor, valor, vencimento, desconto, acréscimo, parcelas, forma de pagamento,
            código de barras ou PIX devolve o título para aguardando aprovação. Descrição, observações e categoria não devolvem.
          </p>
        )}
        {info?.semelhante_motivo ? (
          <p className="text-sm text-amber-800">
            Lançado com aviso de título semelhante (títulos {texto((info.semelhante_titulos as number[] | null)?.join(", "))}). Motivo: {texto(info.semelhante_motivo)}
          </p>
        ) : null}
        {situacao === "CANCELADO" && info ? (
          <p className="text-sm text-red-700">Cancelado em {formatDateTime(texto(info.cancelado_em))}. Motivo: {texto(info.cancelado_motivo)}</p>
        ) : null}
      </div>

      {id === null && editavel && (
        <section
          onDragOver={(e) => {
            if (importado || importando) return;
            e.preventDefault();
            setArrastando(true);
          }}
          onDragLeave={() => setArrastando(false)}
          onDrop={(e) => {
            e.preventDefault();
            setArrastando(false);
            if (!importado && !importando) importarXml(e.dataTransfer.files?.[0] ?? null);
          }}
          className={`rounded-3xl border-2 border-dashed p-5 transition ${arrastando ? "border-[#0f9f9a] bg-[#dff8f6]" : "border-[#9fd3d1] bg-[#f4fbfb]"}`}
        >
          <h2 className={TITULO_SECAO}>Importar XML da NF-e</h2>
          <p className="mt-1 text-sm text-slate-600">
            Escolha a empresa do título e o XML da nota (ou arraste o arquivo para este quadro): o sistema preenche fornecedor,
            número, série, chave, emissão, valor e as duplicatas como parcelas. O título nasce como rascunho.
          </p>
          {chaveEsperada && !importado && (
            <p className="mt-2 text-sm font-medium text-orange-800 dark:text-orange-200">
              Escolha o XML que o fornecedor mandou da nota <span className="break-all font-mono">{chaveEsperada}</span>. Ao salvar o título, ela sai do quadro Notas recebidas.
            </p>
          )}
          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
            <input
              ref={campoArquivoXml}
              type="file"
              accept=".xml,application/xml,text/xml"
              className="hidden"
              onChange={(e) => {
                importarXml(e.target.files?.[0] ?? null);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              disabled={importando || importado || lendoChave}
              onClick={() => campoArquivoXml.current?.click()}
              className={`${BOTAO_PRIMARIO} px-5 py-3`}
            >
              <FileUp className="h-5 w-5" /> Escolher XML
            </button>
            <span className="text-sm text-slate-500">{arrastando ? "Solte o arquivo para importar" : "ou arraste o arquivo .xml para cá"}</span>
            {importando && <span className="flex items-center gap-2 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Lendo o XML...</span>}
          </div>

          <div className="mt-4 border-t border-[#cfe7e6] pt-4">
            <label className="block space-y-1.5">
              <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <ScanBarcode className="h-4 w-4" /> Ou leia a chave de acesso da DANFE
              </span>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  value={campoChave}
                  onChange={(e) => setCampoChave(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      lerChave();
                    }
                  }}
                  disabled={importando || importado || lendoChave || chaveLida}
                  inputMode="numeric"
                  placeholder="44 dígitos: digite ou passe o leitor de código de barras"
                  className={`${inputClass} font-mono`}
                />
                <button type="button" disabled={importando || importado || lendoChave || chaveLida} onClick={lerChave} className={`${botaoSecundario} whitespace-nowrap`}>
                  {lendoChave ? "Lendo..." : "Ler chave"}
                </button>
              </div>
            </label>
            <p className="mt-1 text-xs text-slate-500">
              A chave traz fornecedor, série e número. Valor, data de emissão e parcelas você preenche olhando a DANFE.
            </p>
          </div>

          {(importado || chaveLida) && (
            <div className="mt-3">
              <button type="button" onClick={descartarImportacao} className={botaoSecundario}>
                Descartar importação
              </button>
            </div>
          )}
          {avisoImportacao && <p className="mt-3 text-sm font-medium text-emerald-800">{avisoImportacao}</p>}
        </section>
      )}

      <Secao titulo="Documento">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <Campo rotulo="Empresa">
            {/* Importado do XML: a empresa fica presa ao destinatário conferido. */}
            <select disabled={!editavel || importado} value={form.empresa_id} onChange={(e) => setForm({ ...form, empresa_id: e.target.value, conta_prevista_id: "" })} className={inputClass}>
              <option value="">Selecione...</option>
              {empresas.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
            </select>
          </Campo>
          <Campo rotulo="Fornecedor" largo>
            <div className="space-y-1.5">
              {editavel && (
                <input value={buscaFornecedor} onChange={(e) => setBuscaFornecedor(e.target.value)} placeholder="Filtrar por nome, CNPJ ou código" className={inputClass} />
              )}
              <select disabled={!editavel} value={form.fornecedor_id} onChange={(e) => escolherFornecedor(e.target.value)} className={inputClass}>
                <option value="">Selecione...</option>
                {fornecedoresFiltrados.map((f) => (
                  <option key={f.cliente_id} value={f.cliente_id} disabled={f.bloqueado && f.cliente_id !== info?.fornecedor_id}>
                    {f.nome}{f.codigo ? ` #${f.codigo}` : ""}{f.categoria === "TRANSPORTADORA" ? " (transportadora)" : ""}{!f.ativo ? " (inativo)" : ""}{f.bloqueado ? " (bloqueado)" : ""}
                  </option>
                ))}
              </select>
            </div>
          </Campo>
          <Campo rotulo="Tipo de documento">
            <select disabled={!editavel} value={form.tipo_documento} onChange={(e) => mudar("tipo_documento", e.target.value)} className={inputClass}>
              <option value="">Selecione...</option>
              {TIPOS_DOCUMENTO.map((t) => <option key={t.valor} value={t.valor}>{t.rotulo}</option>)}
            </select>
          </Campo>
          <Campo rotulo="Número"><input disabled={!editavel} value={form.numero_documento} onChange={(e) => mudar("numero_documento", e.target.value)} className={inputClass} /></Campo>
          <Campo rotulo="Série"><input disabled={!editavel} value={form.serie} onChange={(e) => mudar("serie", e.target.value)} className={inputClass} /></Campo>
          <Campo rotulo="Chave de acesso (NF-e)" largo>
            <input disabled={!editavel} value={form.chave_acesso} onChange={(e) => mudar("chave_acesso", e.target.value)} placeholder="44 dígitos" className={inputClass} />
          </Campo>
          <Campo rotulo="Emissão"><input type="date" disabled={!editavel} value={form.data_emissao} onChange={(e) => mudar("data_emissao", e.target.value)} className={inputClass} /></Campo>
          <Campo rotulo="Competência"><input type="month" disabled={!editavel} value={form.competencia} onChange={(e) => mudar("competencia", e.target.value)} className={inputClass} /></Campo>
          <Campo rotulo="Valor total"><input disabled={!editavel} value={form.valor_total} onChange={(e) => mudar("valor_total", e.target.value)} placeholder="0,00" className={inputClass} /></Campo>
          <Campo rotulo="Forma de pagamento">
            <select disabled={!editavel} value={form.forma_pagamento} onChange={(e) => mudar("forma_pagamento", e.target.value)} className={inputClass}>
              <option value="">Selecione...</option>
              {FORMAS_PAGAMENTO_TITULO.map((f) => <option key={f.valor} value={f.valor}>{f.rotulo}</option>)}
            </select>
          </Campo>
          <Campo rotulo="Conta prevista">
            <select disabled={!editavel} value={form.conta_prevista_id} onChange={(e) => mudar("conta_prevista_id", e.target.value)} className={inputClass}>
              <option value="">Nenhuma</option>
              {contasDaEmpresa.map((c) => <option key={c.id} value={c.id}>{c.apelido}</option>)}
            </select>
          </Campo>
          <Campo rotulo={categoriaObrigatoria ? "Categoria" : "Categoria (opcional)"}>
            <select disabled={!editavel} value={form.categoria_id} onChange={(e) => mudar("categoria_id", e.target.value)} className={inputClass}>
              <option value="">{arvoreCategorias.length ? "Nenhuma" : "Nenhuma categoria cadastrada"}</option>
              {arvoreCategorias.map((c) => <option key={c.id} value={c.id}>{c.caminho}</option>)}
            </select>
          </Campo>
          <Campo rotulo="Descrição" largo><input disabled={!editavel} value={form.descricao} onChange={(e) => mudar("descricao", e.target.value)} className={inputClass} /></Campo>
          <Campo rotulo="Observações" largo><input disabled={!editavel} value={form.observacoes} onChange={(e) => mudar("observacoes", e.target.value)} className={inputClass} /></Campo>
        </div>
        {fornecedorAtual?.bloqueado && <p className="mt-3 text-sm font-medium text-red-700">Fornecedor bloqueado: não recebe título novo.</p>}
      </Secao>

      <Secao titulo="Parcelas">
        {editavel && (
          <div className="mb-4 flex flex-col gap-3 rounded-2xl bg-slate-50 p-3 sm:flex-row sm:items-end">
            <Campo rotulo="Dividir o total em"><input value={dividirN} onChange={(e) => setDividirN(e.target.value)} className={inputClass} /></Campo>
            <Campo rotulo="Primeiro vencimento"><input type="date" value={dividirPrimeiro} onChange={(e) => setDividirPrimeiro(e.target.value)} className={inputClass} /></Campo>
            <button type="button" onClick={gerarParcelas} className={botaoSecundario}>Gerar parcelas</button>
            <p className="text-xs text-slate-500 sm:max-w-xs">Uma parcela por mês. A diferença de centavos vai na última; os valores podem ser ajustados depois.</p>
          </div>
        )}
        <div className={TABELA_CAIXA} style={TABELA_CAIXA_ESTILO}>
          <table className={`${TABELA} min-w-[980px]`}>
            <thead>
              <tr style={CABECALHO_LINHA_ESTILO}>
                <th className={TH_COMPACTO} style={TH_ESTILO}>Nº</th>
                <th className={TH_COMPACTO} style={TH_ESTILO}>Vencimento</th>
                <th className={TH_COMPACTO} style={TH_ESTILO}>Valor</th>
                <th className={TH_COMPACTO} style={TH_ESTILO}>Desconto</th>
                <th className={TH_COMPACTO} style={TH_ESTILO}>Acréscimo</th>
                <th className={TH_COMPACTO} style={TH_ESTILO}>Código de barras ou linha digitável</th>
                <th className={TH_COMPACTO} style={TH_ESTILO}>PIX copia e cola</th>
                <th className={TH_COMPACTO} style={TH_ESTILO} />
              </tr>
            </thead>
            <tbody>
              {parcelas.map((p, i) => (
                <tr key={i} style={LINHA_ESTILO}>
                  <td className={`${TD_COMPACTO} font-semibold`}>
                    {i + 1}
                    {situacoesParcelas[i] && situacoesParcelas[i] !== "ABERTA" ? (
                      <span className="mt-1 block"><SituacaoParcelaBadge situacao={situacoesParcelas[i]} /></span>
                    ) : null}
                  </td>
                  <td className={TD_COMPACTO}><input type="date" disabled={!editavel} value={p.vencimento} onChange={(e) => mudarParcela(i, "vencimento", e.target.value)} className={inputClass} /></td>
                  <td className={TD_COMPACTO}><input disabled={!editavel} value={p.valor} onChange={(e) => mudarParcela(i, "valor", e.target.value)} className={inputClass} /></td>
                  <td className={TD_COMPACTO}><input disabled={!editavel} value={p.desconto} onChange={(e) => mudarParcela(i, "desconto", e.target.value)} className={inputClass} /></td>
                  <td className={TD_COMPACTO}><input disabled={!editavel} value={p.acrescimo} onChange={(e) => mudarParcela(i, "acrescimo", e.target.value)} className={inputClass} /></td>
                  <td className={TD_COMPACTO}><input disabled={!editavel} value={p.codigo_barras} onChange={(e) => mudarParcela(i, "codigo_barras", e.target.value)} className={inputClass} /></td>
                  <td className={TD_COMPACTO}><input disabled={!editavel} value={p.pix_copia_cola} onChange={(e) => mudarParcela(i, "pix_copia_cola", e.target.value)} className={inputClass} /></td>
                  <td className={`${TD_COMPACTO} text-right`}>
                    {editavel && parcelas.length > 1 && (
                      <button type="button" title="Remover parcela" onClick={() => setParcelas((ps) => ps.filter((_, j) => j !== i))} className="rounded-xl p-2 text-red-600 hover:bg-red-50">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          {editavel ? (
            <button type="button" onClick={() => setParcelas((ps) => [...ps, parcelaVazia()])} className={`${botaoSecundario} flex items-center gap-1.5 self-start`}>
              <Plus className="h-4 w-4" /> Adicionar parcela
            </button>
          ) : <span />}
          <p className={`text-sm font-semibold ${somaCentavos === totalCentavos ? "text-emerald-700" : "text-amber-700"}`}>
            Soma das parcelas {formatCurrency(somaCentavos / 100)} de {formatCurrency(totalCentavos / 100)}
            {somaCentavos !== totalCentavos ? ` (diferença ${formatCurrency((totalCentavos - somaCentavos) / 100)})` : ""}
          </p>
        </div>
      </Secao>

      {id !== null ? (
        <AnexosTituloCard tituloId={id} podeAnexar={podeLancar && situacao !== "CANCELADO"} />
      ) : (
        <p className="rounded-3xl border border-dashed border-slate-300 p-4 text-sm text-slate-500">
          Anexos (nota, XML, boleto, contrato, recibo, comprovante): salve o título para anexar.
        </p>
      )}

      {id !== null && info ? (
        <AprovacaoTituloCard
          tituloId={id}
          titulo={{ ...info, situacao }}
          usuarioId={user?.id ?? null}
          podeAprovar={podeAprovar}
          ehAdminContasPagar={ehAdminContasPagar}
          versao={recarga}
          onDecidido={(m) => {
            setErro("");
            setAviso(m);
            setRecarga((n) => n + 1);
          }}
        />
      ) : null}

      {id !== null && info && situacao !== "RASCUNHO" && situacao !== "CANCELADO" ? (
        <PagamentosTituloCard
          tituloId={id}
          tituloSituacao={situacao}
          formaPadrao={texto(info.forma_pagamento) || null}
          podeBaixar={podeBaixar}
          ehAdminContasPagar={ehAdminContasPagar}
          versao={recarga}
          onMudou={(m) => {
            setErro("");
            setAviso(m);
            setRecarga((n) => n + 1);
          }}
        />
      ) : null}

      {semelhantes && (
        <section className="rounded-3xl border border-orange-200 bg-orange-50 p-5 shadow-sm dark:border-orange-800 dark:bg-orange-900/30">
          <p className="flex items-center gap-2 font-semibold text-amber-900">
            <AlertTriangle className="h-5 w-5" /> Título parecido já lançado
          </p>
          <p className="mt-1 text-sm text-amber-900">
            Mesmo fornecedor e mesmo valor de parcela, com vencimento a até 3 dias. Nada foi gravado. Confira se não é o mesmo pagamento;
            se não for, escreva o motivo e confirme.
          </p>
          <ul className="mt-3 space-y-1 text-sm text-amber-900">
            {semelhantes.map((s) => (
              <li key={`${s.titulo_id}-${s.parcela}`}>
                <Link href={`/contas-a-pagar/${s.titulo_id}`} target="_blank" className="font-semibold underline">Título {s.titulo_id}</Link>
                {" "}parcela {s.parcela} · vence {formatDataCivil(s.vencimento)} · {formatCurrency(Number(s.valor))}
                {s.numero_documento ? ` · documento ${s.numero_documento}` : ""} · {rotuloSituacaoTitulo(s.situacao)}
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end">
            <Campo rotulo="Motivo" largo>
              <input value={motivoSemelhante} onChange={(e) => setMotivoSemelhante(e.target.value)} className={inputClass} />
            </Campo>
            <button type="button" disabled={gravando || !motivoSemelhante.trim()} onClick={() => salvar(situacaoPendente, motivoSemelhante.trim())} className={botaoPrimario}>
              Confirmar e salvar
            </button>
            <button type="button" onClick={() => { setSemelhantes(null); setMotivoSemelhante(""); }} className={botaoSecundario}>Voltar</button>
          </div>
        </section>
      )}

      {erro && <ErroComLink erro={erro} />}
      {aviso && <p className="text-sm font-medium text-emerald-700">{aviso}</p>}

      {(editavel || cancelavel) && !semelhantes && (
        <div className="sticky bottom-4 z-10 flex flex-col gap-3 rounded-3xl border border-[#d7e5e8] bg-white/95 p-4 shadow-xl backdrop-blur sm:flex-row sm:items-center sm:justify-between">
          {aprovado ? (
            <button type="button" disabled={gravando} onClick={() => salvar("AGUARDANDO_APROVACAO")} className={botaoPrimario}>
              {gravando ? "Salvando..." : "Salvar alterações"}
            </button>
          ) : !editavel ? (
            <span />
          ) : (
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={gravando} onClick={() => salvar("RASCUNHO")} className={importado ? botaoPrimario : botaoSecundario}>
              {gravando && importado ? "Salvando..." : "Salvar rascunho"}
            </button>
            {/* Título importado do XML nasce em rascunho: o envio para aprovação vem depois, já com o XML anexado. */}
            {!importado && (
              <button type="button" disabled={gravando} onClick={() => salvar("AGUARDANDO_APROVACAO")} className={botaoPrimario}>
                {gravando ? "Salvando..." : "Enviar para aprovação"}
              </button>
            )}
          </div>
          )}
          {cancelavel && (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <input value={motivoCancelar} onChange={(e) => setMotivoCancelar(e.target.value)} placeholder="Motivo do cancelamento" className={`${inputClass} sm:w-64`} />
              <button type="button" disabled={gravando} onClick={cancelar} className={BOTAO_PERIGO}>
                Cancelar título
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
