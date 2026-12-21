import { createElement } from "react";
import type { ReactElement } from "react";
import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { DocumentProps } from "@react-pdf/renderer";
import { linhasDoEnderecoMinuta, nomeArquivoAzul, type DadosMinutaAzul, type ParticipanteMinuta } from "../lib/azul-awb";
import { codificarCode128B } from "./code128";

/**
 * MINUTA DA AWB AZUL no layout da minuta OFICIAL do portal da Azul (21/12/2026).
 *
 * Modelo: docs/referencias/minuta-azul-oficial.pdf.pdf (AWB 57753262753, E3 Brindes,
 * 17/12/2026). As posicoes abaixo sao as do modelo, em pontos de uma A4 (595 x 842),
 * medidas no proprio PDF: moldura de x 33 a 561 e de y 28 a 766, divisao vertical em
 * x 297. Mesma ordem: remetente | marca; "Apos imprimir"; declaracao de seguranca;
 * EXPEDIDOR | RECEBEDOR; "(Dobre aqui)" e a linha tracejada; destinatario; codigo de
 * barras | dados; REF/DESC | CUSTOMER SIGN; Service Taker | TRK NUMBER.
 *
 * O texto da declaracao e copiado do modelo, inclusive o inicio "(s) volume(s)".
 * O logotipo da Azul nao e reproduzido: no lugar vai o texto "AZUL CARGO".
 * O Toolkit nao imprime minuta e o DACTE (DownloadCte) responde erro; os dados vem
 * da Azul (etiqueta e rastreio) e da NF-e/empresa do pedido.
 */
const X0 = 33;
const X1 = 561;
const XM = 297;
const LARGURA = X1 - X0;

const Y = {
  topo: 28,
  aposImprimir: 110.6,
  declaracao: 135,
  assinaturas: 315.6,
  fimAssinaturas: 395,
  tracejado: 414,
  dobreBaixo: 420,
  inicioMeio: 442,
  dados: 525.6,
  linhaEsquerda: 625,
  linhaDireita: 675,
  fim: 766
};

const DECLARACAO =
  "(s) volume(s) foi (foram) submetido(s) a controles de segurança apropriados até o momento da entrega à Azul Linhas Brasileiras S.A, " +
  "ficando protegidos contra violação durante sua preparação para embarque, armazenamento e transporte; Até o momento da entrega à " +
  "Azul Linhas Brasileiras S.A, o(s) volume(s) foi (foram) manuseado(s) por pessoas devidamente autorizadas e treinadas para identificar " +
  "artigos proibidos e/ou perigosos para o transporte aéreo e nenhum deles apresenta restrição junto às autoridades policiais/criminais; " +
  "O(s) volume(s) foi (foram) devidamente conferido(s), inspecionado(s) e estão de acordo com a descrição contida no documento fiscal " +
  "correspondente, cujas informações integrarão o Conhecimento de Transporte Eletrônico – CTE; O(s) volume(s) está(ão) " +
  "acondicionado(s) em embalagem(ns) adequada(s) para garantir a sua preservação durante o transporte até sua entrega ao " +
  "destinatário; Quaisquer irregularidades identificadas no(s) volume(s) serão imediatamente comunicadas à Azul Linhas Brasileiras S.A. " +
  "Afirmo que o(s) volume(s) apresentado(s) NÃO CONTÉM nenhum dos itens a seguir, pois estou ciente de que são PROIBIDOS PARA " +
  "TRANSPORTE PELA AZUL: Artigo Perigoso à segurança do transporte aéreo (conforme classificação da ONU); Documentos para " +
  "quaisquer modalidades de licitações e objetos sujeitos ao monopólio da União sobre os serviços postais e de telegramas; Artigo não " +
  "aceito pela Azul Linhas Brasileiras S.A; Carga valor (acima de R$ 5.000,00 por quilo) ou vulnerável, sem autorização prévia da Azul " +
  "Linhas Brasileiras S.A.";

const LINHA = 11.4;
const styles = StyleSheet.create({
  page: { fontSize: 8.8, fontFamily: "Helvetica", color: "#000" },
  abs: { position: "absolute" },
  t: { fontSize: 8.8, lineHeight: 1.3 },
  hline: { position: "absolute", height: 0, borderTopWidth: 0.8, borderColor: "#000" },
  vline: { position: "absolute", width: 0, borderLeftWidth: 0.8, borderColor: "#000" },
  tracejado: { position: "absolute", height: 0, borderTopWidth: 1.6, borderColor: "#000", borderStyle: "dashed" },
  marca: { fontSize: 22, fontFamily: "Helvetica-Bold", color: "#fff", backgroundColor: "#0b2f6b", paddingVertical: 4, paddingHorizontal: 10 }
});

const doc = (d: string) => `${d.length === 11 ? "CPF" : "CNPJ"}: ${d || "—"}`;
/** Pesos como o modelo: ponto decimal e ao menos uma casa ("1.0", "4.13"). */
const peso = (n: number | null | undefined) =>
  n === null || n === undefined ? "—" : Number.isInteger(n) ? n.toFixed(1) : String(Number(n.toFixed(3)));
const valor = (n: number | null) => (n === null ? "—" : n.toFixed(2));
const dataIso = (texto: string, reserva: string) => {
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(texto || "");
  if (m) return m[1];
  const ms = Date.parse(reserva);
  return Number.isFinite(ms) ? new Date(ms).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }) : "—";
};

/** Quebra so entre palavras, como o modelo (endereco longo nao vira "Con-dominio"). */
const semHifen = (palavra: string) => [palavra];

function Linhas({ x, y, linhas, largura }: { x: number; y: number; linhas: string[]; largura?: number }) {
  return (
    <View style={[styles.abs, { left: x, top: y, width: largura ?? XM - x - 4 }]}>
      {linhas.map((l, i) => (
        <Text key={i} style={styles.t} hyphenationCallback={semHifen}>
          {l}
        </Text>
      ))}
    </View>
  );
}

/** Rotulo, documento, nome, "rua, numero - complemento", bairro, CEP (caso 26790). */
function linhasDoParticipante(rotulo: string, p: ParticipanteMinuta): string[] {
  return [
    rotulo,
    doc(p.documento),
    p.nome,
    ...linhasDoEnderecoMinuta(p),
    `CEP: ${p.cep || "—"}`
  ];
}

function CodigoDeBarras({ valor: v, x, y, largura, altura }: { valor: string; x: number; y: number; largura: number; altura: number }) {
  const simbolo = codificarCode128B(v);
  if (!simbolo) return null;
  const modulo = largura / simbolo.totalModulos;
  return (
    <View style={[styles.abs, { left: x, top: y, width: largura, height: altura, flexDirection: "row" }]}>
      {simbolo.modulos.map((m, i) => (
        <View key={i} style={{ width: m * modulo, height: altura, backgroundColor: i % 2 === 0 ? "#000" : "#fff" }} />
      ))}
    </View>
  );
}

export function MinutaAzulPdfDocument({ dados }: { dados: DadosMinutaAzul }) {
  const e = dados.etiqueta;
  const r = dados.rastreio;
  const trk = e.awb.replace(/\D/g, "");
  const destinatario = dados.destinatario;
  const temNota = Boolean(dados.nota.chave || dados.nota.numero);
  const dadosDireita: [string, string][] = [
    ["Data", dataIso(r?.emitidaEm ?? "", dados.geradaEm)],
    ["Peso Total", peso(r?.pesoRealKg ?? e.pesoBrutoKg)],
    ["Total Volumes", String(e.totalVolumes)],
    ["Peso Taxado", peso(r?.pesoTaxadoKg ?? null)],
    ["Volume", String(e.totalVolumes)],
    ["Nota Fiscal", temNota ? "SIM" : "NAO"]
  ];
  const manuseio = [...new Set(e.codigosManuseio.filter(Boolean))].join(",") || "NOR";

  return (
    <Document title={nomeArquivoAzul("Minuta", e.awb, dados.idInt).replace(/\.pdf$/, "")}>
      <Page size="A4" style={styles.page}>
        {/* Moldura e divisoes, nas posicoes do modelo. */}
        <View style={[styles.abs, { left: X0, top: Y.topo, width: LARGURA, height: Y.fim - Y.topo, borderWidth: 0.8, borderColor: "#000" }]} />
        <View style={[styles.hline, { left: X0, top: Y.aposImprimir, width: LARGURA }]} />
        <View style={[styles.hline, { left: X0, top: Y.declaracao, width: LARGURA }]} />
        <View style={[styles.hline, { left: X0, top: Y.assinaturas, width: LARGURA }]} />
        <View style={[styles.vline, { left: XM, top: Y.topo, height: Y.aposImprimir - Y.topo }]} />
        <View style={[styles.vline, { left: XM, top: Y.assinaturas, height: Y.fimAssinaturas - Y.assinaturas }]} />
        <View style={[styles.tracejado, { left: X0, top: Y.tracejado, width: LARGURA }]} />
        <View style={[styles.vline, { left: XM, top: Y.inicioMeio, height: Y.fim - Y.inicioMeio }]} />
        <View style={[styles.hline, { left: XM, top: Y.dados, width: X1 - XM }]} />
        <View style={[styles.hline, { left: X0, top: Y.linhaEsquerda, width: XM - X0 }]} />
        <View style={[styles.hline, { left: XM, top: Y.linhaDireita, width: X1 - XM }]} />

        {/* 1. Remetente | marca */}
        <Linhas x={X0 + 1.5} y={Y.topo + 2} linhas={linhasDoParticipante("REMETENTE", dados.remetente)} />
        <View style={[styles.abs, { left: XM, top: Y.topo + 24, width: X1 - XM, alignItems: "center" }]}>
          <Text style={styles.marca}>AZUL CARGO</Text>
        </View>

        {/* 2. Orientacao */}
        <Linhas
          x={X0 + 1.5}
          y={Y.aposImprimir + 1}
          largura={LARGURA - 3}
          linhas={["Após imprimir:", "CÓPIA DO AWB AZUL CARGO - SOLICITAMOS QUE COLOQUE UMA CÓPIA DO LADO DE DENTRO DA EMBALAGEM."]}
        />

        {/* 3. Declaracao de seguranca (texto do modelo) */}
        <Linhas x={X0 + 1.5} y={Y.declaracao + 1} largura={LARGURA - 3} linhas={["Declaro que:"]} />
        <View style={[styles.abs, { left: X0 + 1.5, top: Y.declaracao + 1 + 2 * LINHA, width: LARGURA - 3 }]}>
          {/* Como no modelo: alinhado a esquerda e sem hifenizar palavra. */}
          <Text style={styles.t} hyphenationCallback={semHifen}>
            {DECLARACAO}
          </Text>
        </View>

        {/* 4. Assinaturas e dobra */}
        <Linhas x={X0 + 1.5} y={Y.assinaturas + 2} linhas={["EXPEDIDOR"]} />
        <Linhas x={XM + 1.5} y={Y.assinaturas + 2} largura={X1 - XM - 3} linhas={["RECEBEDOR"]} />
        <View style={[styles.abs, { left: X0, top: Y.fimAssinaturas, width: LARGURA, alignItems: "center" }]}>
          <Text style={styles.t}>(Dobre aqui)</Text>
        </View>
        <View style={[styles.abs, { left: X0, top: Y.dobreBaixo, width: LARGURA, alignItems: "center" }]}>
          <Text style={styles.t}>(Dobre aqui)</Text>
        </View>

        {/* 5a. Base de retirada (21/12/2026): no modelo a coluna esquerda fica vazia; aqui vai a
            base escolhida pela Expedicao, a mesma da etiqueta. */}
        {dados.retirada ? (
          <Linhas
            x={X0 + 1.5}
            y={Y.inicioMeio + 2}
            linhas={[
              "RETIRADA NA AZUL",
              dados.retirada.base,
              ...(dados.retirada.nome ? [dados.retirada.nome] : []),
              ...(dados.retirada.cidade ? [`${dados.retirada.cidade}/${dados.retirada.uf}`] : [])
            ]}
          />
        ) : null}

        {/* 5. Destinatario */}
        <Linhas x={XM + 1.5} y={Y.inicioMeio + 2} largura={X1 - XM - 3} linhas={linhasDoParticipante("DESTINATÁRIO", destinatario)} />

        {/* 6. Codigo de barras da AWB | dados */}
        <CodigoDeBarras valor={trk} x={X0 + 6} y={Y.dados + 2} largura={182} altura={91} />
        {dadosDireita.map(([rotulo, v], i) => (
          <View key={rotulo} style={[styles.abs, { left: XM + 2, top: Y.dados + 3 + i * 13.8, width: X1 - XM - 4, flexDirection: "row" }]}>
            <Text style={[styles.t, { width: 108 }]}>{rotulo}</Text>
            <Text style={styles.t}>{v}</Text>
          </View>
        ))}
        <Linhas
          x={XM + 2}
          y={Y.dados + 3 + dadosDireita.length * 13.8}
          largura={X1 - XM - 4}
          linhas={[`No of Reference Document ${temNota ? 1 : 0} Document(s)`]}
        />

        {/* 7. REF / DESC | CUSTOMER SIGN */}
        <Linhas x={X0 + 1.5} y={Y.linhaEsquerda + 13} linhas={[`REF ${manuseio}`, `DESC ${e.natureza || "Impressos"}`]} />
        <View style={[styles.abs, { left: XM + 2, top: Y.linhaEsquerda + 25, flexDirection: "row", alignItems: "flex-end" }]}>
          <Text style={styles.t}>CUSTOMER SIGN:</Text>
          <View style={{ width: 93, marginLeft: 2, marginBottom: 2, borderBottomWidth: 0.8, borderColor: "#000" }} />
        </View>

        {/* 8. Service Taker | TRK NUMBER */}
        <Linhas
          x={X0 + 1.5}
          y={Y.linhaDireita + 11}
          linhas={[
            "Service Taker",
            doc(dados.remetente.documento),
            dados.remetente.nome,
            `FORMA DE PAGAMENTO   ${dados.formaPagamento}`,
            `VALOR MERCADORIA     ${valor(dados.nota.valorTotal)}`,
            `SEGURO PRÓPRIO            ${dados.seguroProprio ? "SIM" : "NAO"}`
          ]}
        />
        <Linhas x={XM + 1.5} y={Y.linhaDireita + 1.5} largura={X1 - XM - 3} linhas={[`TRK NUMBER # ${trk}`]} />
        <Linhas x={XM + 2} y={Y.linhaDireita + 19} largura={100} linhas={["MASTER", "BR-BR"]} />
        <CodigoDeBarras valor={trk} x={XM + 2} y={Y.linhaDireita + 48} largura={72} altura={24} />
        <Linhas x={XM + 2} y={Y.linhaDireita + 76} largura={120} linhas={[trk]} />
        <Linhas
          x={XM + 102}
          y={Y.linhaDireita + 50}
          largura={X1 - XM - 104}
          linhas={[`Service Type: ${e.servico || "—"}`, "CTe Type Code: Normal"]}
        />
      </Page>
    </Document>
  );
}

/** Fábrica usada pela rota — mesmo padrão (e mesmo cast) de `criarEtiquetaAzulElement`. */
export function criarMinutaAzulElement(dados: DadosMinutaAzul) {
  return createElement(MinutaAzulPdfDocument, { dados }) as unknown as ReactElement<DocumentProps>;
}
