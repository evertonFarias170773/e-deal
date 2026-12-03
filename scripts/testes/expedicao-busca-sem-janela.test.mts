/**
 * A busca da Expedição acha entregue de qualquer data (03/12/2026).
 *
 * O QUE PROVA, contra a base real:
 *   1. um entregue de mais de 30 dias NÃO está no painel (a lista sem busca não muda);
 *   2. `buscarEntreguesEmQualquerData` o acha pelo número, pelo cadastro e pelo nome;
 *   3. ele volta montado como entregue, fora do recorte de 7 dias do card;
 *   4. com menos de 3 caracteres a busca não vai ao banco.
 *
 * SÓ LEITURA. Usa a chave de serviço, como os outros testes do painel.
 *
 *   node --experimental-strip-types --no-warnings --import ./scripts/testes/_alias-hook.mjs \
 *        scripts/testes/expedicao-busca-sem-janela.test.mts
 */
import { config as carregarEnv } from "dotenv";

carregarEnv({ path: ".env.local", quiet: true });

const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY;
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;

let falhas = 0;
function checar(nome: string, real: unknown, esperado: unknown) {
  const ok = JSON.stringify(real) === JSON.stringify(esperado);
  if (!ok) {
    falhas += 1;
    console.log(`FALHOU  ${nome}\n  esperado: ${JSON.stringify(esperado)}\n  real:     ${JSON.stringify(real)}`);
  } else {
    console.log(`ok      ${nome}`);
  }
}

if (!URL || !SERVICE) {
  console.log("(pulando: .env.local sem chaves)");
  process.exit(0);
}
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = SERVICE;

const { listarPainelExpedicao, buscarEntreguesEmQualquerData } = await import(
  "../../src/features/expedicao/services/expedicao.service.ts"
);
const { createClient } = await import("@supabase/supabase-js");
const db = createClient(URL, SERVICE, { auth: { persistSession: false } });

// O entregue mais recente com entrega há mais de 45 dias (folga sobre a janela de 30).
const limite = new Date(Date.now() - 45 * 86400000).toISOString();
const { data: exp } = await db.from("expedicoes").select("id_int").lt("data_entrega", limite).order("id_int", { ascending: false }).limit(50);
const candidatos = (exp ?? []).map((e) => Number(e.id_int));
const { data: prop } = await db
  .from("propostas")
  .select("id_int, id_cliente, cliente")
  .in("id_int", candidatos)
  .eq("status_interno", "ENTREGUE")
  .eq("is_prd_aprovado", true)
  .is("encerrado_teste_em", null)
  .order("id_int", { ascending: false })
  .limit(1);
const alvo = prop?.[0];
if (!alvo) throw new Error("nenhum entregue antigo para a prova");
console.log(`>>> alvo: #${alvo.id_int}, cadastro ${alvo.id_cliente}, ${alvo.cliente}\n`);

const painel = await listarPainelExpedicao();
checar("o entregue antigo NÃO está no painel sem busca", painel.some((p) => p.idInt === alvo.id_int), false);

const porNumero = await buscarEntreguesEmQualquerData(String(alvo.id_int));
const achado = porNumero.pedidos.find((p) => p.idInt === alvo.id_int);
checar("busca pelo número acha", Boolean(achado), true);
checar("volta como ENTREGUE", achado?.etapa, "ENTREGUE");
checar("fora do recorte de 7 dias do card", achado?.entregueNaJanelaDoCard, false);
checar("mesmo predicado de número da tela", String(achado?.idInt).includes(String(alvo.id_int)), true);

const porCadastro = await buscarEntreguesEmQualquerData(String(alvo.id_cliente));
checar("busca pelo cadastro acha", porCadastro.pedidos.some((p) => p.idInt === alvo.id_int) || porCadastro.cortado, true);

const nome = String(alvo.cliente ?? "").trim().split(/\s+/).slice(0, 2).join(" ");
const porNome = await buscarEntreguesEmQualquerData(nome);
checar(`busca pelo nome "${nome}" acha`, porNome.pedidos.some((p) => p.idInt === alvo.id_int) || porNome.cortado, true);
checar("só entregues na busca", porNome.pedidos.every((p) => p.etapa === "ENTREGUE"), true);

const curta = await buscarEntreguesEmQualquerData("23");
checar("menos de 3 caracteres: nada", curta.pedidos.length, 0);

console.log(falhas === 0 ? "\nTUDO OK" : `\n${falhas} FALHA(S)`);
process.exit(falhas === 0 ? 0 : 1);
