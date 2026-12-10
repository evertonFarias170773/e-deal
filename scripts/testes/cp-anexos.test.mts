/**
 * Contas a Pagar, P4 - anexos do titulo (10/12/2026).
 *
 *   node --experimental-strip-types --import ./scripts/testes/_alias-hook.mjs \
 *        scripts/testes/cp-anexos.test.mts
 *
 * O QUE PROVA: tipos e limites (15 MB; PDF, imagem, XML), XML sem tipo vira application/xml pela
 * extensao, tipo sugerido, e pela fonte: bucket privado sem politica em storage.objects, sem
 * exclusao fisica (remover = inativar com motivo), RPCs com contas_pagar.lancar sem anon/PUBLIC,
 * rota de download confere contas_pagar.view ANTES de ler o anexo (403) e a de envio confere
 * contas_pagar.lancar; a service role so toca o bucket. Sem rede e sem banco: o 403 real foi provado
 * com next dev na 3104 e sessao de usuario de teste sem a chave (retorno de 10/12/2026).
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { ANEXO_CP_MAX_BYTES, mimeDoArquivo, tipoSugerido, validarAnexo } from "../../src/features/contas-a-pagar/lib/anexos.ts";

let falhas = 0;
function checar(nome: string, real: unknown, esperado: unknown) {
  const ok = JSON.stringify(real) === JSON.stringify(esperado);
  if (!ok) {
    falhas += 1;
    console.log(`FALHOU  ${nome}\n  esperado: ${JSON.stringify(esperado)}\n  real:     ${JSON.stringify(real)}`);
  } else console.log(`ok      ${nome}`);
}

checar("PDF de boleto passa", validarAnexo("boleto.pdf", "application/pdf", 1000, "BOLETO"), null);
checar("XML sem tipo vira application/xml", mimeDoArquivo("nfe.xml", ""), "application/xml");
checar("XML octet-stream passa", validarAnexo("nfe.xml", "application/octet-stream", 2000, "XML"), null);
checar("XML sugere tipo XML", tipoSugerido("NFe123.XML", ""), "XML");
checar("PDF nao sugere tipo", tipoSugerido("a.pdf", "application/pdf"), "");
checar("sem tipo de anexo recusa", validarAnexo("a.pdf", "application/pdf", 10, "") !== null, true);
checar("tipo de anexo inventado recusa", validarAnexo("a.pdf", "application/pdf", 10, "FOTO") !== null, true);
checar("docx recusa", validarAnexo("a.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", 10, "CONTRATO") !== null, true);
checar("vazio recusa", validarAnexo("a.pdf", "application/pdf", 0, "BOLETO") !== null, true);
checar("15 MB passa", validarAnexo("a.pdf", "application/pdf", ANEXO_CP_MAX_BYTES, "BOLETO"), null);
checar("15 MB + 1 recusa", validarAnexo("a.pdf", "application/pdf", ANEXO_CP_MAX_BYTES + 1, "BOLETO") !== null, true);

const RAIZ = process.cwd();
const ler = (p: string) => readFileSync(path.join(RAIZ, p), "utf8");
const m = ler("supabase/migrations/20261210e_cp_anexos.sql");
checar("bucket privado", /'contas-pagar-anexos',\s*'contas-pagar-anexos',\s*false,\s*15728640/.test(m), true);
checar("sem politica em storage.objects", /CREATE POLICY[^;]*storage\.objects/i.test(m), false);
checar("so politica de leitura em cp_anexos", (m.match(/CREATE POLICY/g) ?? []).length, 1);
checar("sem DELETE em anexos nas RPCs", /DELETE FROM public\.cp_anexos/.test(m), false);
checar("remover = inativar com motivo", /SET ativo = false, removido_por = v_uid, removido_em = now\(\), removido_motivo/.test(m), true);
checar("registrar confere arquivo no bucket", m.includes("FROM storage.objects o WHERE o.bucket_id = 'contas-pagar-anexos'"), true);
checar("registrar confere pasta do titulo", m.includes("NOT LIKE 'titulo/' || p_titulo_id || '/%'"), true);
checar("RPCs exigem contas_pagar.lancar", (m.match(/cp__exigir_permissao\('contas_pagar\.lancar'\)/g) ?? []).length, 2);
checar("RPCs sem anon/PUBLIC", (m.match(/REVOKE ALL ON FUNCTION public\.cp_anexo_[a-z]+\([^)]*\) FROM PUBLIC, anon;/g) ?? []).length, 2);
checar("auditoria", m.includes("trg_audit_cp_anexos"), true);

const baixar = ler("src/app/api/contas-a-pagar/anexos/[anexoId]/route.ts");
const iPerm = baixar.indexOf('temPermissao(sessao.supabase, "contas_pagar.view")');
const iLer = baixar.indexOf('.from("cp_anexos")');
checar("download confere view antes de ler o anexo", iPerm > 0 && iPerm < iLer, true);
checar("download responde 403 sem a chave", /contas_pagar\.view"\)\)\)\s*\{\s*return recusa\([^)]*403/.test(baixar), true);
checar("link de 60 s", baixar.includes("VALIDADE_SEGUNDOS = 60"), true);
const preparar = ler("src/app/api/contas-a-pagar/titulos/[id]/anexos/preparar/route.ts");
// P7: lancar para qualquer anexo; baixar so para o comprovante de pagamento. Sem nenhuma das duas: 403.
checar("envio confere contas_pagar.lancar (ou baixar so no comprovante) com 403",
  /const podeLancar = await temPermissao\(sessao\.supabase, "contas_pagar\.lancar"\);/.test(preparar) &&
  /const podeBaixar = comprovante && !podeLancar \? await temPermissao\(sessao\.supabase, "contas_pagar\.baixar"\) : false;/.test(preparar) &&
  /if \(!podeLancar && !podeBaixar\) \{\s*return recusa\([^)]*403/.test(preparar), true);
checar("caminho na pasta do titulo", preparar.includes("`titulo/${id}/${randomUUID()}.${extensao}`"), true);
const apoio = ler("src/features/contas-a-pagar/lib/rota-cp.server.ts");
checar("service role so no bucket (sem .from( de tabela)", /servico\.from\(|clienteServicoAnexos\(\)\.from\(/.test(apoio + baixar + preparar), false);

console.log(falhas === 0 ? "\nTUDO OK (Contas a Pagar P4)" : `\n${falhas} FALHA(S)`);
process.exitCode = falhas === 0 ? 0 : 1;
