// Gera o PDF de exemplo com dados ficticios.
// Uso: node gerar-exemplo.mjs [caminho-do-modelo.pdf] [saida.pdf]
// Sem modelo, usa o fundo neutro de modelo-ficticio.mjs.

import { readFileSync, writeFileSync } from "node:fs";
import { desenharBoleto } from "./desenhar-boleto.mjs";
import { gerarModeloFicticio } from "./modelo-ficticio.mjs";
import { beneficiario, boleto } from "./exemplo-dados.mjs";

const [, , modeloPath, saida = "boleto-exemplo-ficticio.pdf"] = process.argv;
const modelo = modeloPath && modeloPath !== "-" ? readFileSync(modeloPath) : await gerarModeloFicticio(beneficiario);
const pdf = await desenharBoleto(modelo, boleto);
writeFileSync(saida, pdf);
console.log(`PDF gerado: ${saida} (${pdf.length} bytes)`);
