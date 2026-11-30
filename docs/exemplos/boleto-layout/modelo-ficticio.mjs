// Gera um modelo de fundo NEUTRO (A4) so para o exemplo funcionar sem arquivos
// externos: molduras e rotulos nos mesmos lugares que desenhar-boleto.mjs usa.
// Nao e o modelo de nenhuma empresa. Em uso real, o fundo e um PDF feito pelo
// designer da empresa (com marca, banco e dados do beneficiario) e as
// coordenadas de desenhar-boleto.mjs sao ajustadas a ele.

import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export async function gerarModeloFicticio(beneficiario) {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595.2756, 841.8898]); // A4 em pontos
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const cinza = rgb(0.35, 0.35, 0.35);
  const linha = rgb(0.6, 0.6, 0.6);
  const rot = (t, x, y, s = 7) => page.drawText(t, { x, y, size: s, font, color: cinza });
  const hr = (y, x1 = 30, x2 = 540) => page.drawLine({ start: { x: x1, y }, end: { x: x2, y }, thickness: 0.6, color: linha });
  const vr = (x, y1, y2) => page.drawLine({ start: { x, y: y1 }, end: { x, y: y2 }, thickness: 0.6, color: linha });

  // ---- Recibo do pagador ----
  page.drawText("EMPRESA EXEMPLO", { x: 40, y: 790, size: 16, font: bold });
  rot("Valor", 105, 735, 9);
  rot("Vencimento", 350, 735, 9);
  rot("Beneficiario", 40, 685);
  page.drawText(beneficiario.nome, { x: 40, y: 673, size: 8, font });
  page.drawText(`CNPJ ${beneficiario.documento}`, { x: 40, y: 663, size: 8, font });
  rot("Codigo de pagamento para copiar:", 310, 668);
  rot("Descricao", 40, 607);
  rot("Pagador:", 40, 549);
  rot("Apos o vencimento", 40, 482);
  rot("juros", 40, 470);
  rot("multa", 115, 470);
  rot(`Banco ${beneficiario.banco} (ficticio)`, 40, 420);

  // Linha de corte
  page.drawLine({ start: { x: 30, y: 375 }, end: { x: 540, y: 375 }, thickness: 0.6, color: linha, dashArray: [3, 3] });

  // ---- Ficha de compensacao ----
  page.drawText(beneficiario.banco, { x: 160, y: 338, size: 12, font: bold });
  vr(150, 332, 352);
  vr(225, 332, 352);
  hr(330);
  rot("Local de Pagamento", 40, 322);
  page.drawText("PAGAVEL EM CANAIS ELETRONICOS, AGENCIAS OU CORRESPONDENTES", { x: 40, y: 310, size: 8, font });
  rot("Data de Vencimento", 455, 322);
  hr(304);
  rot("Beneficiario / CNPJ / Endereco", 40, 296);
  page.drawText(`${beneficiario.nome}  ${beneficiario.documento}`, { x: 40, y: 286, size: 8, font });
  page.drawText(beneficiario.endereco, { x: 40, y: 278, size: 7, font });
  rot("Agencia/Codigo do Beneficiario", 455, 296);
  page.drawText(beneficiario.agencia_codigo, { x: 455, y: 286, size: 8, font });
  hr(274);
  rot("Data do Documento", 38, 268);
  rot("Nr do Documento", 145, 268);
  rot("Especie Doc.", 250, 268);
  rot("Aceite", 320, 268);
  rot("Nosso Numero", 455, 268);
  hr(252);
  rot("Carteira", 40, 246);
  page.drawText(beneficiario.carteira, { x: 40, y: 236, size: 8, font });
  rot("Especie", 110, 246);
  page.drawText("R$", { x: 110, y: 236, size: 8, font });
  rot("(=) Valor do Documento", 455, 246);
  hr(230);
  rot("Informacoes de Responsabilidade do Beneficiario", 40, 220);
  rot("(-) Desconto/Abatimento", 455, 220);
  rot("(+) Juros/Multa", 455, 196);
  rot("(=) Valor Pago", 455, 172);
  vr(450, 140, 330);
  hr(140);
  rot("Pagador", 40, 123);
  hr(112);
  rot("Autenticacao Mecanica - Ficha de Compensacao", 380, 104);

  return doc.save();
}
