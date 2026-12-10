"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { AlertTriangle, BadgeCheck, Ban, Clock, Loader2 } from "lucide-react";
import { useAuth } from "@/features/auth/AuthProvider";
import { hasPermissao } from "@/features/auth/usuarios.service";
import { formatDateTime } from "@/lib/formatters/date";
import {
  categoriaRecebePagamento,
  FORMAS_PAGAMENTO,
  TIPOS_CONTA,
  TIPOS_PIX,
  dadosBancariosMudaram,
  diferencasDadosBancarios,
  formularioVazio,
  rotuloStatusDadosBancarios,
  validarFornecedorPagamento,
  type FornecedorPagamentoEstado,
  type FornecedorPagamentoForm
} from "../lib/fornecedor-pagamento";
import {
  bloquearFornecedor,
  confirmarDadosBancariosFornecedor,
  obterFornecedorPagamento,
  recusarDadosBancariosFornecedor,
  salvarFornecedorPagamento,
  type ResultadoFornecedor
} from "../services/cp-fornecedores.service";

/**
 * Contas a Pagar, P1 (10/12/2026): quadro "Dados de pagamento do fornecedor", dentro do
 * cadastro (edicao) e da ficha (so leitura). Aparece na categoria Fornecedor e na Transportadora.
 * Grava a parte por conta propria (botao do quadro), sem passar pelo Salvar do cadastro.
 */
type Props = {
  idCliente: number | string;
  /** Ficha do cadastro: mostra os dados, sem editar e sem acoes. */
  somenteLeitura?: boolean;
  /** Muda quando o cadastro termina de salvar: o quadro rele a categoria gravada. */
  recarga?: unknown;
};

const inputClass =
  "w-full rounded-2xl border border-slate-300 bg-transparent px-4 py-3 text-sm outline-none transition-shadow focus:border-[#0f9f9a] focus:ring-4 focus:ring-[#dff8f6]";
const inputBloqueado = `${inputClass} bg-slate-100 text-slate-500 cursor-not-allowed`;

function dataHora(valor: string) {
  return valor ? formatDateTime(valor) : "";
}

export function FornecedorPagamentoCard({ idCliente, somenteLeitura = false, recarga }: Props) {
  const { user } = useAuth();
  const podeVer = hasPermissao(user, "contas_pagar.view");
  const podeLancar = hasPermissao(user, "contas_pagar.lancar");
  const ehAdm = hasPermissao(user, "contas_pagar.admin");

  const id = Number(idCliente);
  const cadastroSalvo = Number.isInteger(id) && id > 0;

  const [estado, setEstado] = useState<FornecedorPagamentoEstado | null>(null);
  const [form, setForm] = useState<FornecedorPagamentoForm>(formularioVazio());
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [motivoRecusa, setMotivoRecusa] = useState("");
  const [motivoBloqueio, setMotivoBloqueio] = useState("");

  const aplicar = useCallback((resultado: ResultadoFornecedor, mensagemOk?: string) => {
    if (!resultado.ok) {
      setErro(resultado.erro);
      setAviso("");
      return false;
    }
    setEstado(resultado.estado);
    setForm(resultado.estado.form);
    setErro("");
    setAviso(mensagemOk ?? "");
    return true;
  }, []);

  useEffect(() => {
    if (!podeVer || !cadastroSalvo) return;
    let ativo = true;
    obterFornecedorPagamento(id).then((resultado) => {
      if (ativo) aplicar(resultado);
    });
    return () => {
      ativo = false;
    };
  }, [podeVer, cadastroSalvo, id, recarga, aplicar]);

  const editavel = !somenteLeitura && podeLancar && !gravando;
  const atualizar = (campo: keyof FornecedorPagamentoForm, valor: string) =>
    setForm((atual) => ({ ...atual, [campo]: valor }));

  async function salvar() {
    const problema = validarFornecedorPagamento(form);
    if (problema) {
      setErro(problema);
      return;
    }
    const trocouBanco = estado ? dadosBancariosMudaram(estado.form, form) : false;
    setGravando(true);
    const resultado = await salvarFornecedorPagamento(id, form);
    setGravando(false);
    aplicar(
      resultado,
      resultado.ok && trocouBanco && resultado.estado.status === "PENDENTE"
        ? "Dados de pagamento salvos. A troca dos dados bancários ficou pendente até o ADM confirmar."
        : "Dados de pagamento salvos."
    );
  }

  async function confirmar() {
    setGravando(true);
    const resultado = await confirmarDadosBancariosFornecedor(id);
    setGravando(false);
    aplicar(resultado, "Dados bancários confirmados.");
  }

  async function recusar() {
    if (!motivoRecusa.trim()) {
      setErro("Informe o motivo da recusa.");
      return;
    }
    setGravando(true);
    const resultado = await recusarDadosBancariosFornecedor(id, motivoRecusa.trim());
    setGravando(false);
    if (aplicar(resultado, "Troca recusada. Os dados bancários anteriores voltaram.")) setMotivoRecusa("");
  }

  async function alternarBloqueio(bloquear: boolean) {
    if (bloquear && !motivoBloqueio.trim()) {
      setErro("Informe o motivo do bloqueio.");
      return;
    }
    setGravando(true);
    const resultado = await bloquearFornecedor(id, bloquear, motivoBloqueio.trim());
    setGravando(false);
    if (aplicar(resultado, bloquear ? "Fornecedor bloqueado." : "Fornecedor desbloqueado.")) setMotivoBloqueio("");
  }

  const titulo = "Dados de pagamento do fornecedor";
  const descricao = "Forma de pagamento, dados bancários e PIX usados no Contas a Pagar.";

  function moldura(conteudo: ReactNode) {
    return (
      <section className="rounded-3xl border border-[#d7e5e8] bg-white p-5 shadow-sm">
        <div className="mb-5">
          <h2 className="text-lg font-semibold text-slate-950">{titulo}</h2>
          <p className="mt-1 text-sm text-slate-500">{descricao}</p>
        </div>
        {conteudo}
      </section>
    );
  }

  if (!podeVer) {
    return moldura(
      <p className="text-sm text-slate-500">
        Só quem tem a permissão Visualizar Contas a Pagar vê os dados de pagamento deste fornecedor.
      </p>
    );
  }

  if (!cadastroSalvo) {
    return moldura(<p className="text-sm text-slate-500">Salve o cadastro para preencher os dados de pagamento.</p>);
  }

  if (!estado && !erro) {
    return moldura(
      <p className="flex items-center gap-2 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" /> Carregando dados de pagamento...
      </p>
    );
  }

  if (estado && !categoriaRecebePagamento(estado.categoria)) {
    return moldura(
      <p className="text-sm text-slate-500">
        Salve o cadastro com a categoria Fornecedor ou Transportadora para preencher os dados de pagamento.
      </p>
    );
  }

  if (!estado) {
    return moldura(<p className="text-sm text-red-600">{erro || "Não foi possível carregar os dados de pagamento."}</p>);
  }

  const diferencas = estado.status === "PENDENTE" ? diferencasDadosBancarios(estado.anteriores, estado.form) : [];
  const classeCampo = editavel ? inputClass : inputBloqueado;

  const seletor = (campo: keyof FornecedorPagamentoForm, opcoes: Array<{ valor: string; rotulo: string }>) => (
    <select
      value={form[campo]}
      disabled={!editavel}
      onChange={(e) => atualizar(campo, e.target.value)}
      className={classeCampo}
    >
      <option value="">Selecione...</option>
      {opcoes.map((o) => (
        <option key={o.valor} value={o.valor}>
          {o.rotulo}
        </option>
      ))}
    </select>
  );

  const texto = (campo: keyof FornecedorPagamentoForm) => (
    <input
      value={form[campo]}
      readOnly={!editavel}
      onChange={(e) => atualizar(campo, e.target.value)}
      className={classeCampo}
    />
  );

  const campo = (rotulo: string, filho: ReactNode) => (
    <label className="block space-y-2">
      <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{rotulo}</span>
      {filho}
    </label>
  );

  return moldura(
    <div className="space-y-5">
      {estado.bloqueado && (
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <Ban className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold">Fornecedor bloqueado</p>
            <p>Motivo: {estado.bloqueioMotivo}</p>
            {estado.bloqueadoPorNome && (
              <p className="text-xs text-red-700">
                Por {estado.bloqueadoPorNome} em {dataHora(estado.bloqueadoEm)}
              </p>
            )}
          </div>
        </div>
      )}

      <div
        className={`flex items-start gap-3 rounded-2xl border p-4 text-sm ${
          estado.status === "PENDENTE"
            ? "border-amber-300 bg-amber-50 text-amber-900"
            : estado.status === "CONFIRMADO"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-slate-200 bg-slate-50 text-slate-700"
        }`}
      >
        {estado.status === "PENDENTE" ? (
          <Clock className="mt-0.5 h-5 w-5 shrink-0" />
        ) : estado.status === "CONFIRMADO" ? (
          <BadgeCheck className="mt-0.5 h-5 w-5 shrink-0" />
        ) : (
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
        )}
        <div className="space-y-1">
          <p className="font-semibold">{rotuloStatusDadosBancarios(estado.status)}</p>
          {estado.status === "PENDENTE" && (
            <p>
              Alterado por {estado.alteradoPorNome || "?"} em {dataHora(estado.alteradoEm)}. Enquanto a troca não for
              confirmada pelo ADM, o pagamento deste fornecedor não pode ser baixado.
            </p>
          )}
          {estado.status === "CONFIRMADO" && estado.confirmadoPorNome && (
            <p>
              Confirmado por {estado.confirmadoPorNome} em {dataHora(estado.confirmadoEm)}.
            </p>
          )}
          {estado.recusaMotivo && estado.status !== "PENDENTE" && (
            <p className="text-xs">
              Última troca recusada por {estado.recusadoPorNome || "?"} em {dataHora(estado.recusadoEm)}: {estado.recusaMotivo}
            </p>
          )}
        </div>
      </div>

      {diferencas.length > 0 && (
        <div className="overflow-x-auto rounded-2xl border border-amber-200">
          <table className="w-full text-sm">
            <thead className="bg-amber-50 text-left text-xs uppercase tracking-wide text-amber-900">
              <tr>
                <th className="px-4 py-2">Campo</th>
                <th className="px-4 py-2">Antes (confirmado)</th>
                <th className="px-4 py-2">Depois (pendente)</th>
              </tr>
            </thead>
            <tbody>
              {diferencas.map((d) => (
                <tr key={d.campo} className="border-t border-amber-100">
                  <td className="px-4 py-2 font-semibold text-slate-700">{d.rotulo}</td>
                  <td className="px-4 py-2 text-slate-600">{d.antes || "—"}</td>
                  <td className="px-4 py-2 font-semibold text-slate-900">{d.depois || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!somenteLeitura && ehAdm && estado.status === "PENDENTE" && (
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 p-4 sm:flex-row sm:items-end">
          <button
            type="button"
            onClick={confirmar}
            disabled={gravando}
            className="rounded-2xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
          >
            Confirmar dados bancários
          </button>
          <label className="flex-1 space-y-1">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Motivo da recusa</span>
            <input value={motivoRecusa} onChange={(e) => setMotivoRecusa(e.target.value)} className={inputClass} />
          </label>
          <button
            type="button"
            onClick={recusar}
            disabled={gravando}
            className="rounded-2xl border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-700 disabled:opacity-60"
          >
            Recusar troca
          </button>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {campo("Forma de pagamento padrão", seletor("forma_pagamento_padrao", FORMAS_PAGAMENTO))}
        {campo("Condições comerciais", texto("condicoes_comerciais"))}
        <div className="md:col-span-2">{campo("Produtos fornecidos", texto("produtos_fornecidos"))}</div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {campo("Código do banco", texto("banco_codigo"))}
        {campo("Banco", texto("banco_nome"))}
        {campo("Agência", texto("agencia"))}
        {campo("Conta", texto("conta"))}
        {campo("Tipo de conta", seletor("conta_tipo", TIPOS_CONTA))}
        {campo("Titular", texto("titular_nome"))}
        {campo("CPF/CNPJ do titular", texto("titular_documento"))}
        <div />
        {campo("Tipo de chave PIX", seletor("pix_tipo", TIPOS_PIX))}
        <div className="md:col-span-2 xl:col-span-3">{campo("Chave PIX", texto("pix_chave"))}</div>
      </div>

      {campo(
        "Observações do fornecedor",
        <textarea
          value={form.observacoes}
          readOnly={!editavel}
          onChange={(e) => atualizar("observacoes", e.target.value)}
          className={`${classeCampo} min-h-24 resize-y`}
        />
      )}

      {erro && <p className="text-sm font-medium text-red-600">{erro}</p>}
      {aviso && <p className="text-sm font-medium text-emerald-700">{aviso}</p>}

      {!somenteLeitura && (
        <div className="flex flex-col gap-3 border-t border-slate-100 pt-4">
          {podeLancar ? (
            <>
              {!ehAdm && (
                <p className="text-xs text-slate-500">
                  Troca de banco, agência, conta, titular ou PIX fica pendente até o ADM confirmar.
                </p>
              )}
              <div>
                <button
                  type="button"
                  onClick={salvar}
                  disabled={gravando}
                  className="rounded-2xl bg-[#0b2f4a] px-5 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {gravando ? "Salvando..." : "Salvar dados de pagamento"}
                </button>
              </div>
            </>
          ) : (
            <p className="text-xs text-slate-500">
              Só quem tem a permissão Lançar Contas a Pagar altera os dados de pagamento.
            </p>
          )}

          {ehAdm && (
            <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 p-4 sm:flex-row sm:items-end">
              {estado.bloqueado ? (
                <button
                  type="button"
                  onClick={() => alternarBloqueio(false)}
                  disabled={gravando}
                  className="rounded-2xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 disabled:opacity-60"
                >
                  Desbloquear fornecedor
                </button>
              ) : (
                <>
                  <label className="flex-1 space-y-1">
                    <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Motivo do bloqueio</span>
                    <input value={motivoBloqueio} onChange={(e) => setMotivoBloqueio(e.target.value)} className={inputClass} />
                  </label>
                  <button
                    type="button"
                    onClick={() => alternarBloqueio(true)}
                    disabled={gravando}
                    className="rounded-2xl border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-700 disabled:opacity-60"
                  >
                    Bloquear fornecedor
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
