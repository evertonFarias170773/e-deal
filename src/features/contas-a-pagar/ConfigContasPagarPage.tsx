"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, Landmark, Loader2, Plus, Tags } from "lucide-react";
import { formatCurrency } from "@/lib/formatters/currency";
import { formatDataCivil } from "@/lib/formatters/date";
import { AutomacaoNfeCard } from "./components/AutomacaoNfeCard";
import {
  TIPOS_CATEGORIA,
  USOS_CONTA,
  contaParaForm,
  contaVazia,
  idsProibidosComoMae,
  montarArvore,
  rotuloTipoCategoria,
  rotuloUso,
  validarConta,
  type Categoria,
  type ContaBancaria,
  type ContaBancariaForm
} from "./lib/config-contas-pagar";
import {
  lerConfigContasPagar,
  salvarCategoria,
  salvarContaBancaria,
  type EmpresaOpcao
} from "./services/config-contas-pagar.service";

import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import {
  BOTAO_PRIMARIO,
  BOTAO_SECUNDARIO,
  CABECALHO_LINHA_ESTILO,
  LINHA_ESTILO,
  LINHA_SECUNDARIO,
  TABELA,
  TABELA_CAIXA,
  TABELA_CAIXA_ESTILO,
  TD_COMPACTO,
  TH_COMPACTO,
  TH_ESTILO
} from "./lib/estilo";

/**
 * Configurações → Contas a Pagar (10/12/2026, P2): contas bancárias de onde as empresas pagam
 * e o plano de categorias. Só o ADM (contas_pagar.admin) entra; a rota confere antes e o banco
 * confere de novo nas RPCs. Não mexe na conta de recebimento do cadastro da empresa.
 */

const inputClass =
  "w-full rounded-2xl border border-slate-300 bg-transparent px-4 py-2.5 text-sm outline-none focus:border-[#0f9f9a] focus:ring-4 focus:ring-[#dff8f6]";
const botaoPrimario = BOTAO_PRIMARIO;
const botaoSecundario = BOTAO_SECUNDARIO;

type CategoriaForm = { pai_id: string; codigo: string; nome: string; tipo: string; ativa: boolean; observacoes: string };
const categoriaVazia = (): CategoriaForm => ({ pai_id: "", codigo: "", nome: "", tipo: "", ativa: true, observacoes: "" });

function Campo({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{rotulo}</span>
      {children}
    </label>
  );
}

function Secao({ icone, titulo, descricao, acao, children }: {
  icone: ReactNode; titulo: string; descricao: string; acao?: ReactNode; children: ReactNode;
}) {
  return (
    <section className="rounded-3xl border border-[#d7e5e8] bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="rounded-2xl bg-teal-50 p-2.5 text-teal-700 ring-1 ring-teal-200 dark:bg-teal-900/30 dark:text-teal-300 dark:ring-teal-800">{icone}</span>
          <div>
            <h2 className="text-lg font-semibold text-slate-950">{titulo}</h2>
            <p className="mt-0.5 text-sm text-slate-500">{descricao}</p>
          </div>
        </div>
        {acao}
      </div>
      {children}
    </section>
  );
}

export function ConfigContasPagarPage() {
  const [carregado, setCarregado] = useState(false);
  const [erroLeitura, setErroLeitura] = useState("");
  const [contas, setContas] = useState<ContaBancaria[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [empresas, setEmpresas] = useState<EmpresaOpcao[]>([]);
  const [recarga, setRecarga] = useState(0);

  const [contaEditando, setContaEditando] = useState<number | "nova" | null>(null);
  const [contaForm, setContaForm] = useState<ContaBancariaForm>(contaVazia());
  const [categoriaEditando, setCategoriaEditando] = useState<number | "nova" | null>(null);
  const [categoriaForm, setCategoriaForm] = useState<CategoriaForm>(categoriaVazia());
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");

  useEffect(() => {
    let ativo = true;
    lerConfigContasPagar().then((r) => {
      if (!ativo) return;
      if (r.ok) {
        setContas(r.dado.contas);
        setCategorias(r.dado.categorias);
        setEmpresas(r.dado.empresas);
        setErroLeitura("");
      } else {
        setErroLeitura(r.erro);
      }
      setCarregado(true);
    });
    return () => {
      ativo = false;
    };
  }, [recarga]);

  const arvore = useMemo(() => montarArvore(categorias), [categorias]);
  const nomeEmpresa = useCallback(
    (id: number) => empresas.find((e) => e.id === id)?.nome ?? `Empresa ${id}`,
    [empresas]
  );

  function abrirConta(conta: ContaBancaria | null) {
    setErro("");
    setAviso("");
    setCategoriaEditando(null);
    setContaEditando(conta ? conta.id : "nova");
    setContaForm(conta ? contaParaForm(conta) : contaVazia());
  }

  function abrirCategoria(cat: Categoria | null) {
    setErro("");
    setAviso("");
    setContaEditando(null);
    setCategoriaEditando(cat ? cat.id : "nova");
    setCategoriaForm(
      cat
        ? {
            pai_id: cat.pai_id === null ? "" : String(cat.pai_id),
            codigo: cat.codigo ?? "",
            nome: cat.nome,
            tipo: cat.tipo,
            ativa: cat.ativa,
            observacoes: cat.observacoes ?? ""
          }
        : categoriaVazia()
    );
  }

  async function gravarConta() {
    const problema = validarConta(contaForm);
    if (problema) {
      setErro(problema);
      return;
    }
    setGravando(true);
    const r = await salvarContaBancaria(contaEditando === "nova" ? null : contaEditando, contaForm);
    setGravando(false);
    if (!r.ok) {
      setErro(r.erro);
      return;
    }
    setContaEditando(null);
    setErro("");
    setAviso("Conta salva.");
    setRecarga((n) => n + 1);
  }

  async function gravarCategoria() {
    if (!categoriaForm.nome.trim()) return setErro("Informe o nome da categoria.");
    if (!categoriaForm.tipo) return setErro("Escolha o tipo da categoria.");
    setGravando(true);
    const r = await salvarCategoria(categoriaEditando === "nova" ? null : categoriaEditando, {
      pai_id: categoriaForm.pai_id ? Number(categoriaForm.pai_id) : null,
      codigo: categoriaForm.codigo,
      nome: categoriaForm.nome,
      tipo: categoriaForm.tipo,
      ativa: categoriaForm.ativa,
      observacoes: categoriaForm.observacoes
    });
    setGravando(false);
    if (!r.ok) {
      setErro(r.erro);
      return;
    }
    setCategoriaEditando(null);
    setErro("");
    setAviso("Categoria salva.");
    setRecarga((n) => n + 1);
  }

  const proibidas = idsProibidosComoMae(categorias, typeof categoriaEditando === "number" ? categoriaEditando : null);
  const mensagens = (
    <>
      {erro && <p className="mt-3 text-sm font-medium text-red-600">{erro}</p>}
      {aviso && <p className="mt-3 text-sm font-medium text-emerald-700">{aviso}</p>}
    </>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3">
        <Link href="/configuracoes" className="flex items-center gap-1.5 self-start text-sm font-semibold text-slate-500 hover:text-slate-800">
          <ArrowLeft className="h-4 w-4" /> Configurações
        </Link>
        <PageHeader
          context="Configurações / Contas a Pagar"
          title="Contas a Pagar"
          subtitle="Contas bancárias de onde as empresas pagam e as categorias das despesas. A conta de recebimento de cada empresa continua no cadastro da empresa e não muda aqui."
        />
      </div>

      {!carregado ? (
        <p className="flex items-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" /> Carregando...
        </p>
      ) : erroLeitura ? (
        <p className="text-sm font-medium text-red-600">{erroLeitura}</p>
      ) : (
        <>
          <Secao
            icone={<Landmark className="h-5 w-5" />}
            titulo="Contas bancárias"
            descricao="Banco, agência, conta, para que a conta é usada e o saldo inicial informado à mão."
            acao={
              <button type="button" onClick={() => abrirConta(null)} className={`${botaoPrimario} flex items-center gap-1.5`}>
                <Plus className="h-4 w-4" /> Nova conta
              </button>
            }
          >
            {contas.length === 0 ? (
              <p className="text-sm text-slate-500">Nenhuma conta cadastrada.</p>
            ) : (
              <div className={TABELA_CAIXA} style={TABELA_CAIXA_ESTILO}>
                <table className={`${TABELA} min-w-[760px]`}>
                  <thead>
                    <tr style={CABECALHO_LINHA_ESTILO}>
                      <th className={TH_COMPACTO} style={TH_ESTILO}>Empresa</th>
                      <th className={TH_COMPACTO} style={TH_ESTILO}>Apelido</th>
                      <th className={TH_COMPACTO} style={TH_ESTILO}>Banco</th>
                      <th className={TH_COMPACTO} style={TH_ESTILO}>Agência / conta</th>
                      <th className={TH_COMPACTO} style={TH_ESTILO}>Uso</th>
                      <th className={TH_COMPACTO} style={TH_ESTILO}>Saldo inicial</th>
                      <th className={TH_COMPACTO} style={TH_ESTILO}>Situação</th>
                      <th className={`${TH_COMPACTO}`} style={TH_ESTILO} />
                    </tr>
                  </thead>
                  <tbody>
                    {contas.map((c) => (
                      <tr key={c.id} style={LINHA_ESTILO}>
                        <td className={TD_COMPACTO}>{nomeEmpresa(c.empresa_id)}</td>
                        <td className={`${TD_COMPACTO} font-semibold`}>{c.apelido}</td>
                        <td className={TD_COMPACTO}>{[c.banco_codigo, c.banco_nome].filter(Boolean).join(" · ")}</td>
                        <td className={TD_COMPACTO}>{[c.agencia, c.conta].filter(Boolean).join(" / ") || "—"}</td>
                        <td className={TD_COMPACTO}>{c.usos.map(rotuloUso).join(", ") || "—"}</td>
                        <td className={TD_COMPACTO}>
                          {c.saldo_inicial === null
                            ? "Não informado"
                            : `${formatCurrency(c.saldo_inicial)} em ${formatDataCivil(c.saldo_inicial_data ?? "")}`}
                        </td>
                        <td className={TD_COMPACTO}><StatusBadge status={c.ativa ? "ATIVO" : "INATIVO"} label={c.ativa ? "Ativa" : "Inativa"} /></td>
                        <td className={`${TD_COMPACTO} text-right`}>
                          <button type="button" onClick={() => abrirConta(c)} className={LINHA_SECUNDARIO}>
                            Editar
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {contaEditando !== null && (
              <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <p className="mb-3 text-sm font-semibold text-slate-800">
                  {contaEditando === "nova" ? "Nova conta" : "Editar conta"}
                </p>
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                  <Campo rotulo="Empresa">
                    <select value={contaForm.empresa_id} onChange={(e) => setContaForm({ ...contaForm, empresa_id: e.target.value })} className={inputClass}>
                      <option value="">Selecione...</option>
                      {empresas.map((e) => (
                        <option key={e.id} value={e.id}>{e.nome}</option>
                      ))}
                    </select>
                  </Campo>
                  <Campo rotulo="Apelido">
                    <input value={contaForm.apelido} onChange={(e) => setContaForm({ ...contaForm, apelido: e.target.value })} className={inputClass} />
                  </Campo>
                  <Campo rotulo="Código do banco">
                    <input value={contaForm.banco_codigo} onChange={(e) => setContaForm({ ...contaForm, banco_codigo: e.target.value })} className={inputClass} />
                  </Campo>
                  <Campo rotulo="Banco">
                    <input value={contaForm.banco_nome} onChange={(e) => setContaForm({ ...contaForm, banco_nome: e.target.value })} className={inputClass} />
                  </Campo>
                  <Campo rotulo="Agência">
                    <input value={contaForm.agencia} onChange={(e) => setContaForm({ ...contaForm, agencia: e.target.value })} className={inputClass} />
                  </Campo>
                  <Campo rotulo="Conta">
                    <input value={contaForm.conta} onChange={(e) => setContaForm({ ...contaForm, conta: e.target.value })} className={inputClass} />
                  </Campo>
                  <Campo rotulo="Saldo inicial">
                    <input value={contaForm.saldo_inicial} placeholder="0,00" onChange={(e) => setContaForm({ ...contaForm, saldo_inicial: e.target.value })} className={inputClass} />
                  </Campo>
                  <Campo rotulo="Data do saldo inicial">
                    <input type="date" value={contaForm.saldo_inicial_data} onChange={(e) => setContaForm({ ...contaForm, saldo_inicial_data: e.target.value })} className={inputClass} />
                  </Campo>
                </div>
                <div className="mt-3">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Uso da conta</span>
                  <div className="mt-1.5 flex flex-wrap gap-3">
                    {USOS_CONTA.map((u) => (
                      <label key={u.valor} className="flex items-center gap-2 text-sm text-slate-700">
                        <input
                          type="checkbox"
                          checked={contaForm.usos.includes(u.valor)}
                          onChange={(e) =>
                            setContaForm({
                              ...contaForm,
                              usos: e.target.checked ? [...contaForm.usos, u.valor] : contaForm.usos.filter((x) => x !== u.valor)
                            })
                          }
                        />
                        {u.rotulo}
                      </label>
                    ))}
                  </div>
                </div>
                <div className="mt-3 grid gap-3 md:grid-cols-[1fr_auto]">
                  <Campo rotulo="Observações">
                    <input value={contaForm.observacoes} onChange={(e) => setContaForm({ ...contaForm, observacoes: e.target.value })} className={inputClass} />
                  </Campo>
                  <label className="flex items-center gap-2 self-end pb-2.5 text-sm text-slate-700">
                    <input type="checkbox" checked={contaForm.ativa} onChange={(e) => setContaForm({ ...contaForm, ativa: e.target.checked })} />
                    Conta ativa
                  </label>
                </div>
                <div className="mt-4 flex gap-2">
                  <button type="button" onClick={gravarConta} disabled={gravando} className={botaoPrimario}>
                    {gravando ? "Salvando..." : "Salvar conta"}
                  </button>
                  <button type="button" onClick={() => setContaEditando(null)} className={botaoSecundario}>Cancelar</button>
                </div>
              </div>
            )}
            {contaEditando !== null && mensagens}
          </Secao>

          <Secao
            icone={<Tags className="h-5 w-5" />}
            titulo="Categorias"
            descricao="Plano de contas simples, em árvore: categoria principal e categorias dentro dela."
            acao={
              <button type="button" onClick={() => abrirCategoria(null)} className={`${botaoPrimario} flex items-center gap-1.5`}>
                <Plus className="h-4 w-4" /> Nova categoria
              </button>
            }
          >
            {arvore.length === 0 ? (
              <p className="text-sm text-slate-500">Nenhuma categoria cadastrada.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {arvore.map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-3 py-2">
                    <div style={{ paddingLeft: `${c.nivel * 1.5}rem` }} className={c.ativa ? "" : "opacity-50"}>
                      <span className="font-semibold text-slate-900">
                        {c.codigo ? `${c.codigo} ` : ""}
                        {c.nome}
                      </span>
                      <span className="ml-2 text-xs text-slate-500">
                        {rotuloTipoCategoria(c.tipo)}
                        {c.ativa ? "" : " · Inativa"}
                      </span>
                    </div>
                    <button type="button" onClick={() => abrirCategoria(c)} className={LINHA_SECUNDARIO}>
                      Editar
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {categoriaEditando !== null && (
              <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <p className="mb-3 text-sm font-semibold text-slate-800">
                  {categoriaEditando === "nova" ? "Nova categoria" : "Editar categoria"}
                </p>
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                  <Campo rotulo="Nome">
                    <input value={categoriaForm.nome} onChange={(e) => setCategoriaForm({ ...categoriaForm, nome: e.target.value })} className={inputClass} />
                  </Campo>
                  <Campo rotulo="Código">
                    <input value={categoriaForm.codigo} onChange={(e) => setCategoriaForm({ ...categoriaForm, codigo: e.target.value })} className={inputClass} />
                  </Campo>
                  <Campo rotulo="Dentro de">
                    <select value={categoriaForm.pai_id} onChange={(e) => setCategoriaForm({ ...categoriaForm, pai_id: e.target.value })} className={inputClass}>
                      <option value="">Nenhuma (categoria principal)</option>
                      {arvore
                        .filter((c) => !proibidas.has(c.id))
                        .map((c) => (
                          <option key={c.id} value={c.id}>{c.caminho}</option>
                        ))}
                    </select>
                  </Campo>
                  <Campo rotulo="Tipo">
                    <select value={categoriaForm.tipo} onChange={(e) => setCategoriaForm({ ...categoriaForm, tipo: e.target.value })} className={inputClass}>
                      <option value="">Selecione...</option>
                      {TIPOS_CATEGORIA.map((t) => (
                        <option key={t.valor} value={t.valor}>{t.rotulo}</option>
                      ))}
                    </select>
                  </Campo>
                </div>
                <div className="mt-3 grid gap-3 md:grid-cols-[1fr_auto]">
                  <Campo rotulo="Observações">
                    <input value={categoriaForm.observacoes} onChange={(e) => setCategoriaForm({ ...categoriaForm, observacoes: e.target.value })} className={inputClass} />
                  </Campo>
                  <label className="flex items-center gap-2 self-end pb-2.5 text-sm text-slate-700">
                    <input type="checkbox" checked={categoriaForm.ativa} onChange={(e) => setCategoriaForm({ ...categoriaForm, ativa: e.target.checked })} />
                    Categoria ativa
                  </label>
                </div>
                <div className="mt-4 flex gap-2">
                  <button type="button" onClick={gravarCategoria} disabled={gravando} className={botaoPrimario}>
                    {gravando ? "Salvando..." : "Salvar categoria"}
                  </button>
                  <button type="button" onClick={() => setCategoriaEditando(null)} className={botaoSecundario}>Cancelar</button>
                </div>
              </div>
            )}
            {categoriaEditando !== null && mensagens}
          </Secao>
          {contaEditando === null && categoriaEditando === null && aviso && (
            <p className="text-sm font-medium text-emerald-700">{aviso}</p>
          )}
          <AutomacaoNfeCard />
        </>
      )}
    </div>
  );
}
