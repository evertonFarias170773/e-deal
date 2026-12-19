// node --experimental-strip-types scripts/testes/limpeza-arquivos.test.mts
import assert from "node:assert/strict";
import { arquivosDosManifestos, conferirPastas, decidir, emLotes } from "../../supabase/functions/limpeza-arquivos/logica.ts";

let n = 0;
const ok = (nome: string, fn: () => void) => {
  fn();
  n += 1;
  console.log("ok", nome);
};

const GIB = 1024 ** 3;
const regra = { codigo: "x", modo: "apagar" as const, limite_arquivos: 500, limite_bytes: 2 * GIB };

ok("nada a apagar", () => assert.equal(decidir(regra, { arquivos: 0, bytes: 0 }, false), "nada_a_apagar"));
ok("dentro da trava apaga", () => assert.equal(decidir(regra, { arquivos: 500, bytes: 2 * GIB }, false), "apagou"));
ok("501 arquivos para", () => assert.equal(decidir(regra, { arquivos: 501, bytes: 1 }, false), "parada_no_limite"));
ok("mais de 2 GB para", () => assert.equal(decidir(regra, { arquivos: 3, bytes: 2 * GIB + 1 }, false), "parada_no_limite"));
ok("trava vale na simulação", () =>
  assert.equal(decidir({ ...regra, modo: "simulacao" }, { arquivos: 9000, bytes: 1 }, false), "parada_no_limite"));
ok("modo simulação não apaga", () =>
  assert.equal(decidir({ ...regra, modo: "simulacao" }, { arquivos: 3, bytes: 1 }, false), "simulacao"));
ok("simulação forçada não apaga", () => assert.equal(decidir(regra, { arquivos: 3, bytes: 1 }, true), "simulacao"));

ok("manifestos: nome do arquivo da url", () =>
  assert.deepEqual(
    arquivosDosManifestos([
      { nome: "latest.json", texto: JSON.stringify({ url: "https://x/storage/v1/object/public/agent-releases/NewProdPiloto_Oficial_v1.4.33.msi" }) },
      { nome: "teste.json", texto: JSON.stringify({ url: "https://x/a/NewProdPiloto_Teste_v1.3.35.msi?t=1" }) },
      { nome: "oficial.json", texto: JSON.stringify({ url: "https://x/a/NewProdPiloto_Oficial_v1.4.33.msi" }) }
    ]).sort(),
    ["NewProdPiloto_Oficial_v1.4.33.msi", "NewProdPiloto_Teste_v1.3.35.msi"]
  ));
ok("manifesto ilegível recusa", () => assert.throws(() => arquivosDosManifestos([{ nome: "a.json", texto: "{" }]), /ilegível/));
ok("manifesto sem url recusa", () => assert.throws(() => arquivosDosManifestos([{ nome: "a.json", texto: "{}" }]), /sem url/));
ok("lotes de 100", () => assert.deepEqual(emLotes([...Array(250).keys()], 100).map((l) => l.length), [100, 100, 50]));

// Pastas do parceiro Imposition (17/12/2026): nenhuma regra toca nelas.
ok("amostras_sem_uso não roda (sem pastas liberadas)", () => assert.throws(() => conferirPastas("amostras_sem_uso"), /sem pastas liberadas/));
ok("regra desconhecida não roda", () => assert.throws(() => conferirPastas("qualquer"), /sem pastas liberadas/));
for (const pasta of ["artes", "tracedraw-backups", "amostras_renderizadas"])
  ok(`item em ${pasta} recusa, mesmo na regra dos instaladores`, () => assert.throws(() => conferirPastas("instaladores", [{ bucket: pasta }]), /pasta protegida/));
ok("item fora das pastas da regra recusa", () => assert.throws(() => conferirPastas("instaladores", [{ bucket: "boletos" }]), /fora das pastas/));
ok("instaladores nas pastas deles passa", () => conferirPastas("instaladores", [{ bucket: "agent-releases" }, { bucket: "agent-releases-historico-privado" }]));

console.log(`${n} verificações`);
