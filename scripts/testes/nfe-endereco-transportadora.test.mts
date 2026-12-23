/**
 * Endereco da transportadora na NF-e em ate 60 caracteres, e o endereco da
 * Receita sem espacos repetidos (23/12/2026, caso 26790).
 *
 *   node --experimental-strip-types --import ./scripts/testes/_alias-hook.mjs \
 *        scripts/testes/nfe-endereco-transportadora.test.mts
 *
 * A funcao do banco e `immutable` e nao le nem grava tabela.
 */
import { config as carregarEnv } from "dotenv";

carregarEnv({ path: ".env.local", quiet: true });

let falhas = 0;
function checar(nome: string, real: unknown, esperado: unknown) {
  const ok = JSON.stringify(real) === JSON.stringify(esperado);
  if (!ok) falhas += 1;
  console.log(`${ok ? "ok    " : "FALHOU"}  ${nome}${ok ? "" : `\n  esperado: ${JSON.stringify(esperado)}\n  real:     ${JSON.stringify(real)}`}`);
}

const { mapearEnderecoDoEstabelecimento } = await import("../../src/lib/documentos/cnpj-ws.ts");
const COMPLEMENTO_AZUL = "ANDAR 9                   EDIF  JATOBA              COND  CASTELO BRANCO";

const azul = mapearEnderecoDoEstabelecimento({
  cep: "06.460-040", tipo_logradouro: "AVENIDA", logradouro: "MARCOS PENTEADO  DE ULHOA RODRIGUES", numero: "939",
  complemento: COMPLEMENTO_AZUL, bairro: "TAMBORE", cidade: { nome: "Barueri" }, estado: { sigla: "SP" }
});
checar("Receita: complemento sem espacos repetidos", azul.complemento, "ANDAR 9 EDIF JATOBA COND CASTELO BRANCO");
checar("Receita: logradouro sem espacos repetidos", azul.endereco, "AVENIDA MARCOS PENTEADO DE ULHOA RODRIGUES");
checar("Receita: endereco normal sai igual",
  mapearEnderecoDoEstabelecimento({ cep: "90430100", tipo_logradouro: "Rua", logradouro: "das Flores", numero: "10", complemento: "Sala 2", bairro: "Centro", cidade: { nome: "Porto Alegre" }, estado: { sigla: "rs" } }),
  { cep: "90430100", endereco: "Rua das Flores", numero: "10", complemento: "Sala 2", bairro: "Centro", cidade: "Porto Alegre", uf: "RS" });
checar("Receita: campos ausentes viram vazio", mapearEnderecoDoEstabelecimento(undefined).complemento, "");

// A leitura da Receita usada pelo cadastro online, pelo site e pelo Contas a
// Pagar, com a resposta da cnpj.ws simulada (nenhuma consulta sai daqui).
const { consultarReceitaCnpj } = await import("../../src/features/cadastros/services/receita-cnpj.server.ts");
const fetchReal = globalThis.fetch;
globalThis.fetch = (async () => new Response(JSON.stringify({
  razao_social: "  AZUL LINHAS   AEREAS BRASILEIRAS S.A. ",
  estabelecimento: {
    nome_fantasia: " AZUL   CARGO ", cep: "06460040", tipo_logradouro: "AVENIDA", logradouro: " MARCOS  PENTEADO",
    numero: "939 ", complemento: COMPLEMENTO_AZUL, bairro: " TAMBORE  NORTE", cidade: { nome: "Barueri " }, estado: { sigla: "SP" }
  }
}), { status: 200, headers: { "content-type": "application/json" } })) as typeof fetch;
const receita = await consultarReceitaCnpj("09296295000160", 1000);
globalThis.fetch = fetchReal;
const d = receita.estado === "OK" ? receita.dados : null;
checar("Receita: nome, fantasia, rua, numero, complemento, bairro e cidade limpos",
  [d?.razaoSocial, d?.fantasia, d?.endereco, d?.numero, d?.complemento, d?.bairro, d?.cidadeUf],
  ["AZUL LINHAS AEREAS BRASILEIRAS S.A.", "AZUL CARGO", "AVENIDA MARCOS PENTEADO", "939", "ANDAR 9 EDIF JATOBA COND CASTELO BRANCO", "TAMBORE NORTE", "Barueri - SP"]);

const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (process.env.NEXT_PUBLIC_SUPABASE_URL && SERVICE) {
  const { createClient } = await import("@supabase/supabase-js");
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, SERVICE, { auth: { persistSession: false } });
  const casos: Array<[string, string | null, string | null, string | null, string | null]> = [
    ["Azul: sai sem o complemento", "AVENIDA MARCOS PENTEADO DE ULHOA RODRIGUES", "939", COMPLEMENTO_AZUL, "AVENIDA MARCOS PENTEADO DE ULHOA RODRIGUES, 939"],
    ["curto sai igual", "Rua Curta", "10", "Sala 2", "Rua Curta, 10, Sala 2"],
    ["exatamente 60 sai igual", "A".repeat(60), null, null, "A".repeat(60)],
    ["cabe so de limpar os espacos: mantem o complemento", "Rua Curta", "10", "Sala 2" + " ".repeat(50) + "Fundos", "Rua Curta, 10, Sala 2 Fundos"],
    ["abrevia quando rua e numero passam", "AVENIDA PRESIDENTE DOUTOR JOAQUIM FRANCISCO DE ASSIS BRASIL", "1200", "Galpao 3", "Av Pres Dr JOAQUIM FRANCISCO DE ASSIS BRASIL, 1200"],
    ["corta sem partir palavra e mantem o numero", "Rodovia Governador Doutor Joao Batista de Albuquerque Mello Figueiredo Neto", "KM 12", "Bloco A", "Rod Gov Dr Joao Batista de Albuquerque Mello, KM 12"],
    ["sem endereco continua nulo", null, null, null, null]
  ];
  for (const [nome, p_endereco, p_numero, p_complemento, esperado] of casos) {
    const { data, error } = await sb.rpc("fn_nfe_endereco_transportador", { p_endereco, p_numero, p_complemento });
    checar(nome, error ? error.message : data, esperado);
    if (typeof data === "string") checar(`  ate 60 caracteres (${data.length})`, Array.from(data).length <= 60, true);
  }
} else {
  console.log("\n(sem .env.local: a parte do banco nao rodou)");
}

console.log(falhas === 0 ? "\nTUDO OK" : `\n${falhas} FALHA(S)`);
process.exitCode = falhas === 0 ? 0 : 1;
