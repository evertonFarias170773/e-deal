/**
 * Dono da proposta do site com código de vendedor dividido (06/12/2026) —
 * donoDoCodigoDividido em src/features/site/lib/vendedor-site.ts.
 *
 *   node --experimental-strip-types --import ./scripts/testes/_alias-hook.mjs \
 *        scripts/testes/vendedor-site.test.mts
 *
 * Não chama banco.
 */
import assert from "node:assert/strict";
import { escolherPessoaDoCodigo } from "../../src/features/cadastros/services/cadastro-online.server.ts";
import { donoDoCodigoDividido } from "../../src/features/site/lib/vendedor-site.ts";

const COD = "97f2cc7b-b0b7-4cda-bf43-93d7d2235d7c";
const u = (user_id: string, nome: string, extra: Record<string, unknown> = {}) => ({
  user_id,
  id_vendedor: COD,
  nome_usuario: nome,
  meu_vendedor: nome,
  is_vendedor: true,
  perfil_pendente: false,
  ...extra
});
const lisiane = u("eabb8c8d", "Lisiane Colbeich");
const dono = u(COD, "Everton Farias", { is_vendedor: false });
const dev = u("cc0299b6", "Everton Dev");
const codigo = [lisiane, dono, dev];

// O que acontecia: a ordem alfabética escolhia o Everton Dev para a Lisiton.
assert.equal(escolherPessoaDoCodigo(codigo, COD)?.user_id, "cc0299b6");

// Regra nova: o nome do cadastro decide.
assert.equal(donoDoCodigoDividido(codigo, COD, "Lisiane Colbeich")?.user_id, "eabb8c8d");
assert.equal(donoDoCodigoDividido(codigo, COD, "  lisiane  colbeich ")?.user_id, "eabb8c8d");
assert.equal(donoDoCodigoDividido(codigo, COD, "Everton Dev")?.user_id, "cc0299b6");
assert.equal(donoDoCodigoDividido(codigo, COD, "Everton Farias")?.user_id, COD);
// Nenhum nome bate (ou nome vazio): o dono do código, nunca o primeiro em ordem alfabética.
assert.equal(donoDoCodigoDividido(codigo, COD, "Fulano de Tal")?.user_id, COD);
assert.equal(donoDoCodigoDividido(codigo, COD, null)?.user_id, COD);
// Quem está em Acesso Pendente não ganha pelo nome.
assert.equal(donoDoCodigoDividido([{ ...lisiane, perfil_pendente: true }, dono, dev], COD, "Lisiane Colbeich")?.user_id, COD);
// Código dividido sem dono entre os usuários e sem nome que bata: null (quem chama usa o rodízio).
assert.equal(donoDoCodigoDividido([lisiane, dev], COD, "Fulano"), null);
// Mesmo nome duas vezes: o dono do código, se for um deles.
assert.equal(donoDoCodigoDividido([u("x1", "Ana"), u(COD, "Ana")], COD, "Ana")?.user_id, COD);

console.log("OK vendedor-site");
