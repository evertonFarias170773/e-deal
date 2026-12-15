import { getSupabaseClient } from "@/lib/supabase/client";
import {
  contaParaBanco,
  mensagemErroConfig,
  type Categoria,
  type ContaBancaria,
  type ContaBancariaForm
} from "../lib/config-contas-pagar";
import { empresaDoContasAPagar } from "../lib/empresas-do-modulo";

/**
 * Contas a Pagar, P2 (10/12/2026). Leitura direta (RLS: contas_pagar.view); gravação só
 * pelas RPCs cp_conta_bancaria_salvar e cp_categoria_salvar (contas_pagar.admin).
 */
export type Resultado<T> = { ok: true; dado: T } | { ok: false; erro: string };

export type EmpresaOpcao = { id: number; nome: string };

export async function lerConfigContasPagar(): Promise<
  Resultado<{ contas: ContaBancaria[]; categorias: Categoria[]; empresas: EmpresaOpcao[] }>
> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, erro: "Supabase não inicializado." };
  const [contas, categorias, empresas] = await Promise.all([
    client.from("cp_contas_bancarias").select("*").order("empresa_id").order("apelido"),
    client.from("cp_categorias").select("id,pai_id,codigo,nome,tipo,ativa,observacoes"),
    client.from("empresas").select("id,nome_fantasia,empresa,cnpj").order("id")
  ]);
  const erro = contas.error ?? categorias.error ?? empresas.error;
  if (erro) return { ok: false, erro: mensagemErroConfig(erro) };
  return {
    ok: true,
    dado: {
      contas: (contas.data ?? []).map((c) => ({
        ...c,
        saldo_inicial: c.saldo_inicial === null ? null : Number(c.saldo_inicial)
      })) as ContaBancaria[],
      categorias: (categorias.data ?? []) as Categoria[],
      // Só as empresas do grupo: a DSEG (Lisiton) fica fora do módulo.
      empresas: (empresas.data ?? []).filter((e) => empresaDoContasAPagar(String(e.cnpj ?? ""))).map((e) => ({
        id: Number(e.id),
        nome: String(e.nome_fantasia || e.empresa || `Empresa ${e.id}`)
      }))
    }
  };
}

export async function salvarContaBancaria(id: number | null, form: ContaBancariaForm): Promise<Resultado<ContaBancaria>> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, erro: "Supabase não inicializado." };
  const { data, error } = await client.rpc("cp_conta_bancaria_salvar", { p_id: id, p_dados: contaParaBanco(form) });
  if (error) return { ok: false, erro: mensagemErroConfig(error) };
  return { ok: true, dado: data as ContaBancaria };
}

export async function salvarCategoria(
  id: number | null,
  dados: { pai_id: number | null; codigo: string; nome: string; tipo: string; ativa: boolean; observacoes: string }
): Promise<Resultado<Categoria>> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, erro: "Supabase não inicializado." };
  const { data, error } = await client.rpc("cp_categoria_salvar", { p_id: id, p_dados: dados });
  if (error) return { ok: false, erro: mensagemErroConfig(error) };
  return { ok: true, dado: data as Categoria };
}
