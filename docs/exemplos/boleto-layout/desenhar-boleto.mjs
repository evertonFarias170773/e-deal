// Desenho do boleto sobre um modelo de fundo em PDF (A4, 1 pagina).
//
// Adaptado da Edge Function gerar-boleto-pdf do Vibe: as mesmas coordenadas,
// fontes, tamanhos e o mesmo codigo de barras. Sem banco de dados e sem rede:
// recebe os bytes do modelo e um objeto com os dados, devolve os bytes do PDF.
//
// O modelo de fundo traz o que e fixo (molduras, rotulos, beneficiario, banco,
// agencia/codigo do beneficiario, carteira). Este arquivo escreve so o que muda
// de boleto para boleto. As coordenadas estao em pontos, origem no canto
// inferior esquerdo da pagina (padrao PDF), e valem para o modelo usado aqui;
// outro modelo de fundo exige reposicionar.

import { PDFDocument, StandardFonts, rgb, degrees } from "pdf-lib";
import bwipjs from "bwip-js";

export function somenteNumeros(valor) {
  return String(valor ?? "").replace(/\D/g, "");
}

export function formatarMoedaBR(valor) {
  const numero = typeof valor === "string" ? Number(valor.replace(",", ".")) : Number(valor ?? 0);
  if (!Number.isFinite(numero)) return "R$ 0,00";
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(numero);
}

/** Le YYYY-MM-DD direto do texto, para a data nao recuar um dia pelo fuso. */
export function formatarDataBR(data) {
  if (!data) return "";
  const match = String(data).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return "";
  const [, ano, mes, dia] = match;
  return `${dia}-${mes}-${ano}`;
}

/** Remove caracteres que as fontes padrao do PDF (WinAnsi) nao desenham. */
export function textoSeguroPdf(valor) {
  return String(valor ?? "")
    .replace(/ /g, " ")
    .replace(/​/g, "")
    .replace(/️/g, "")
    .replace(/‍/g, "")
    .replace(/×/g, "x")
    .replace(/\s+/g, " ")
    .trim();
}

export function quebrarTextoPorLargura(texto, font, fontSize, maxWidth) {
  const normalizado = textoSeguroPdf(texto);
  if (!normalizado) return [""];
  const linhas = [];
  let atual = "";
  for (const palavra of normalizado.split(" ")) {
    const teste = atual ? `${atual} ${palavra}` : palavra;
    if (font.widthOfTextAtSize(teste, fontSize) <= maxWidth) {
      atual = teste;
      continue;
    }
    if (atual) linhas.push(atual);
    // Palavra maior que a largura: quebra por caractere.
    if (font.widthOfTextAtSize(palavra, fontSize) > maxWidth) {
      let parte = "";
      for (const ch of palavra) {
        if (font.widthOfTextAtSize(parte + ch, fontSize) <= maxWidth) parte += ch;
        else {
          if (parte) linhas.push(parte);
          parte = ch;
        }
      }
      atual = parte;
    } else {
      atual = palavra;
    }
  }
  if (atual) linhas.push(atual);
  return linhas;
}

/** Linha digitavel (47 digitos) -> codigo de barras (44 digitos), padrao FEBRABAN. */
export function codigoBarrasDaLinhaDigitavel(linhaOriginal) {
  const linha = somenteNumeros(linhaOriginal);
  if (linha.length !== 47) throw new Error(`Linha digitavel invalida: esperado 47 digitos, recebido ${linha.length}`);
  return (
    linha.substring(0, 4) +
    linha.substring(32, 33) +
    linha.substring(33, 47) +
    linha.substring(4, 9) +
    linha.substring(10, 20) +
    linha.substring(21, 31)
  );
}

/** Encaixa a imagem nos limites sem distorcer as barras. */
export function dimensoesProporcionais(larguraOriginal, alturaOriginal, larguraMaxima, alturaMaxima) {
  if (larguraOriginal <= 0 || alturaOriginal <= 0) throw new Error("Dimensoes invalidas da imagem do codigo de barras");
  const escala = Math.min(larguraMaxima / larguraOriginal, alturaMaxima / alturaOriginal);
  return { width: larguraOriginal * escala, height: alturaOriginal * escala };
}

/**
 * @param {Uint8Array|ArrayBuffer} modeloBytes PDF de fundo (A4, a pagina 1 e usada)
 * @param {object} boleto dados do boleto (ver exemplo-dados.mjs)
 * @returns {Promise<Uint8Array>} bytes do PDF final
 */
export async function desenharBoleto(modeloBytes, boleto) {
  const pdfDoc = await PDFDocument.load(modeloBytes);
  const page = pdfDoc.getPages()[0];
  if (!page) throw new Error("O modelo PDF nao possui nenhuma pagina");

  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const corLinha = rgb(0.09, 0.64, 0.66);

  const linhaExibicao = textoSeguroPdf(boleto.linha_digitavel);
  const linhaNumerica = somenteNumeros(boleto.linha_digitavel);
  let codigoBarras = somenteNumeros(boleto.codigo_barras);

  // Sem codigo de barras: calcula a partir da linha digitavel.
  if (!codigoBarras && linhaNumerica.length === 47) codigoBarras = codigoBarrasDaLinhaDigitavel(linhaNumerica);
  if (codigoBarras.length !== 44) throw new Error(`Codigo de barras invalido: esperado 44 digitos, recebido ${codigoBarras.length}`);

  // Linha digitavel e codigo de barras precisam ser do mesmo boleto.
  if (linhaNumerica) {
    if (linhaNumerica.length !== 47) throw new Error(`Linha digitavel invalida: esperado 47 digitos, recebido ${linhaNumerica.length}`);
    if (codigoBarrasDaLinhaDigitavel(linhaNumerica) !== codigoBarras) {
      throw new Error("O codigo de barras nao corresponde a linha digitavel do boleto");
    }
  }

  const vencimento = formatarDataBR(boleto.vencimento);
  const emissao = formatarDataBR(boleto.emissao);
  const descricao = textoSeguroPdf(boleto.descricao);

  // ---- Cabecalho (recibo do pagador, parte de cima) ----
  page.drawText(linhaExibicao.substring(0, 23), { x: 310, y: 653, size: 10, font, color: corLinha });
  page.drawText(linhaExibicao.substring(23), { x: 310, y: 640, size: 10, font, color: corLinha });
  page.drawText(formatarMoedaBR(boleto.valor), { x: 105, y: 718, size: 16, font: bold });
  page.drawText(vencimento, { x: 350, y: 718, size: 14, font });
  page.drawText(textoSeguroPdf(boleto.nome_pagador), { x: 40, y: 537, size: 8, font });
  page.drawText(textoSeguroPdf(boleto.documento_pagador), { x: 40, y: 525, size: 8, font });
  quebrarTextoPorLargura(descricao, font, 9, 440).forEach((l, i) =>
    page.drawText(l, { x: 40, y: 594 - i * 11, size: 9, font }),
  );
  if (boleto.juros_dia !== null && boleto.juros_dia !== undefined && boleto.juros_dia !== "") {
    page.drawText(`${boleto.juros_dia}% ao dia`, { x: 40, y: 458, size: 9, font });
  }
  if (boleto.multa !== null && boleto.multa !== undefined && boleto.multa !== "") {
    page.drawText(`${boleto.multa}% fixo`, { x: 115, y: 458, size: 9, font });
  }

  // ---- Ficha de compensacao (parte de baixo) ----
  page.drawText(linhaExibicao, { x: 240, y: 338, size: 10, font });
  page.drawText(vencimento, { x: 460, y: 313, size: 10, font });
  page.drawText(formatarMoedaBR(boleto.valor), { x: 460, y: 235, size: 10, font });
  page.drawText(textoSeguroPdf(boleto.numero_documento), { x: 145, y: 260, size: 9, font });
  page.drawText(emissao, { x: 38, y: 259, size: 9, font });
  quebrarTextoPorLargura(descricao, font, 9, 380).forEach((l, i) =>
    page.drawText(l, { x: 40, y: 205 - i * 11, size: 9, font }),
  );
  page.drawText(textoSeguroPdf(boleto.nome_pagador), { x: 80, y: 123, size: 8, font: bold });
  page.drawText(textoSeguroPdf(boleto.documento_pagador), { x: 400, y: 123, size: 8, font });

  // ---- Codigo de barras: Interleaved 2 of 5, 44 digitos, sem texto ----
  const barcodePng = await bwipjs.toBuffer({
    bcid: "interleaved2of5",
    text: codigoBarras,
    scale: 4,
    height: 13,
    includetext: false,
    backgroundcolor: "FFFFFF",
    barcolor: "000000",
  });
  const barcodeImg = await pdfDoc.embedPng(barcodePng);
  // Proporcao original: nao estica nem comprime as barras.
  const dim = dimensoesProporcionais(barcodeImg.width, barcodeImg.height, 350, 45);
  const bx = 70;
  const by = 57;
  const margemBranca = 7;
  // Fundo branco e margem de seguranca para a leitura pelo aplicativo do banco.
  page.drawRectangle({
    x: bx - margemBranca,
    y: by - margemBranca,
    width: dim.width + margemBranca * 2,
    height: dim.height + margemBranca * 2,
    color: rgb(1, 1, 1),
  });
  page.drawImage(barcodeImg, { x: bx, y: by, width: dim.width, height: dim.height });

  // Copia vertical do codigo de barras e data de emissao na lateral direita.
  page.drawImage(barcodeImg, { x: 555, y: 400, width: dim.width, height: dim.height, rotate: degrees(90) });
  page.drawText(`Data de emissao: ${emissao}`, { x: 570, y: 400, size: 9, font, color: corLinha, rotate: degrees(90) });

  return pdfDoc.save();
}
