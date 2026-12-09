/**
 * Teto de volumes do despacho: 999, não mais 50 (09/12/2026, pedido 26304 com 67).
 *
 * O QUE PROVA
 *   1. o teto aceita 1, 50, 67 e 999 e recusa 0, -1, 1000, NaN e vazio;
 *   2. a etiqueta de retirada (mesmo laço de páginas da 10x15) sai com 67 páginas.
 *
 * SEM BANCO.
 *   JITI_JSX=1 npx jiti scripts/testes/volumes-despacho.test.mts   (jiti: o teste carrega o PDF .tsx)
 */
import * as React from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import {
  MAX_VOLUMES_DESPACHO,
  MENSAGEM_VOLUMES_INVALIDOS,
  volumesDentroDoTeto
} from "../../src/features/expedicao/lib/volumes-despacho";
import { criarEtiquetaRetiradaElement } from "../../src/features/expedicao/pdf/EtiquetaRetiradaPdfDocument";

// jiti compila JSX no runtime classico: o PDF precisa de React global.
(globalThis as { React?: unknown }).React = React;

let falhas = 0;
function checar(nome: string, real: unknown, esperado: unknown) {
  const ok = JSON.stringify(real) === JSON.stringify(esperado);
  if (!ok) falhas += 1;
  console.log(`${ok ? "ok     " : "FALHOU "} ${nome}${ok ? "" : `\n  esperado: ${JSON.stringify(esperado)}\n  real:     ${JSON.stringify(real)}`}`);
}

checar("teto é 999", MAX_VOLUMES_DESPACHO, 999);
checar("mensagem", MENSAGEM_VOLUMES_INVALIDOS, "Quantidade de volumes deve ser entre 1 e 999.");
for (const n of [1, 50, 67, 999]) checar(`aceita ${n}`, volumesDentroDoTeto(n), true);
for (const n of [0, -1, 1000, Number.NaN, null]) checar(`recusa ${String(n)}`, volumesDentroDoTeto(n), false);

const pdf = await renderToBuffer(
  criarEtiquetaRetiradaElement({
    idInt: 26304,
    volumes: 67,
    cliente: { nome: "TESTE", telefone: "" },
    prontoEm: "",
    remetenteRodape: "TESTE"
  })
);
const paginas = (pdf.toString("latin1").match(/\/Type\s*\/Page[^s]/g) || []).length;
checar("etiqueta com 67 volumes tem 67 páginas", paginas, 67);

console.log(falhas === 0 ? "\nTUDO OK" : `\n${falhas} FALHA(S)`);
process.exit(falhas === 0 ? 0 : 1);
