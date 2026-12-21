import { createElement } from "react";
import type { ReactElement } from "react";
import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { DocumentProps } from "@react-pdf/renderer";
import type { DadosMinutaAzul, ParticipanteMinuta } from "../lib/azul-awb";
import { codificarCode128B } from "./code128";

/**
 * MINUTA DA AWB AZUL, montada pelo Vibe (21/12/2026). Folha A4 que acompanha a carga
 * na entrega na base de origem: AWB com codigo de barras, servico, bases, remetente
 * (tomador, conta corrente PX), destinatario, NF-e, volumes, pesos e o quadro de
 * recebimento da base. O Toolkit nao imprime minuta e o DACTE (DownloadCte) responde
 * erro; os dados vem da propria Azul (etiqueta e rastreio) e do pedido. Em preto.
 */
const A4_LARGURA = 595.28;
const MARGEM = 28;

const styles = StyleSheet.create({
  // paddingBottom reserva o rodape (absoluto, `fixed`): a tabela longa quebra antes dele.
  page: { padding: MARGEM, paddingBottom: 64, fontSize: 8.5, fontFamily: "Helvetica", color: "#000" },
  topo: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", borderBottomWidth: 2, borderColor: "#000", paddingBottom: 6 },
  titulo: { fontSize: 15, fontFamily: "Helvetica-Bold" },
  subtitulo: { fontSize: 8, marginTop: 2 },
  servico: { fontSize: 12, fontFamily: "Helvetica-Bold", color: "#fff", backgroundColor: "#000", paddingVertical: 3, paddingHorizontal: 8, borderRadius: 3 },
  legenda: { fontSize: 6.5, fontFamily: "Helvetica-Bold", letterSpacing: 0.4, marginBottom: 1 },
  awb: { fontSize: 22, fontFamily: "Helvetica-Bold", letterSpacing: 0.6 },
  linha: { flexDirection: "row", gap: 6, marginTop: 6 },
  caixa: { flex: 1, borderWidth: 1, borderColor: "#000", borderRadius: 3, padding: 5 },
  base: { fontSize: 18, fontFamily: "Helvetica-Bold", textAlign: "center" },
  valor: { fontSize: 9.5, fontFamily: "Helvetica-Bold" },
  texto: { fontSize: 8.5, lineHeight: 1.3 },
  barras: { flexDirection: "row", height: 40, alignSelf: "center", marginTop: 6 },
  barrasTexto: { fontSize: 9, fontFamily: "Helvetica-Bold", letterSpacing: 1.2, textAlign: "center", marginTop: 2 },
  tabela: { marginTop: 6, borderWidth: 1, borderColor: "#000", borderRadius: 3 },
  th: { flexDirection: "row", backgroundColor: "#000", color: "#fff", fontFamily: "Helvetica-Bold", fontSize: 7.5, paddingVertical: 3 },
  tr: { flexDirection: "row", borderTopWidth: 0.5, borderColor: "#000", paddingVertical: 3, fontSize: 8.5 },
  c1: { width: "10%", paddingHorizontal: 4 },
  c2: { width: "30%", paddingHorizontal: 4 },
  c3: { width: "20%", paddingHorizontal: 4 },
  c4: { width: "20%", paddingHorizontal: 4 },
  c5: { width: "20%", paddingHorizontal: 4 },
  // Quadro de recebimento (21/12/2026): sem `flex`, para ter a altura do conteudo. Com
  // `flex: 0` o react-pdf zerava a altura e o texto, as assinaturas e o rodape se
  // desenhavam uns por cima dos outros.
  quadro: { marginTop: 8, borderWidth: 1, borderColor: "#000", borderRadius: 3, padding: 8 },
  quadroTexto: { fontSize: 8.5, lineHeight: 1.3, marginTop: 3 },
  colunas: { flexDirection: "row", marginTop: 6 },
  coluna: { width: "50%" },
  colunaEsquerda: { paddingRight: 10, borderRightWidth: 0.5, borderColor: "#000" },
  colunaDireita: { paddingLeft: 10 },
  colunaTitulo: { fontSize: 7.5, fontFamily: "Helvetica-Bold", marginBottom: 2 },
  campoAssinatura: { height: 30, justifyContent: "flex-end" },
  linhaAssinatura: { borderBottomWidth: 1, borderColor: "#000" },
  rotuloAssinatura: { fontSize: 7, marginTop: 2, color: "#333" },
  rodape: { position: "absolute", left: MARGEM, right: MARGEM, bottom: 18, fontSize: 7, color: "#333", lineHeight: 1.3, borderTopWidth: 0.5, borderColor: "#999", paddingTop: 4 }
});

const kg = (n: number | null | undefined) =>
  n === null || n === undefined ? "—" : `${n.toLocaleString("pt-BR", { maximumFractionDigits: 3 })} kg`;
const cep = (c: string) => (c.length === 8 ? `${c.slice(0, 5)}-${c.slice(5)}` : c || "—");
const doc = (d: string) =>
  d.length === 14
    ? `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`
    : d.length === 11
      ? `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`
      : d || "—";
const dataHora = (iso: string) => {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso || "—";
  return new Date(ms).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });
};
const dinheiro = (n: number | null) =>
  n === null ? "—" : n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function CodigoDeBarras({ valor }: { valor: string }) {
  const simbolo = codificarCode128B(valor);
  if (!simbolo) return null;
  const util = Math.min(300, A4_LARGURA - 2 * MARGEM);
  const modulo = util / (simbolo.totalModulos + 20);
  return (
    <View style={[styles.barras, { width: modulo * (simbolo.totalModulos + 20), paddingHorizontal: modulo * 10 }]}>
      {simbolo.modulos.map((largura, i) => (
        <View key={i} style={{ width: largura * modulo, backgroundColor: i % 2 === 0 ? "#000" : "#fff" }} />
      ))}
    </View>
  );
}

/** Uma linha de assinatura com o rotulo embaixo: cada uma tem a sua altura. */
function CampoAssinatura({ rotulo }: { rotulo: string }) {
  return (
    <View style={styles.campoAssinatura}>
      <View style={styles.linhaAssinatura} />
      <Text style={styles.rotuloAssinatura}>{rotulo}</Text>
    </View>
  );
}

function Participante({ titulo, p }: { titulo: string; p: ParticipanteMinuta }) {
  return (
    <View style={styles.caixa}>
      <Text style={styles.legenda}>{titulo}</Text>
      <Text style={styles.valor}>{p.nome || "—"}</Text>
      <Text style={styles.texto}>
        CNPJ/CPF {doc(p.documento)}
        {p.ie ? ` · IE ${p.ie}` : ""}
      </Text>
      <Text style={styles.texto}>{p.endereco || "—"}</Text>
      <Text style={styles.texto}>
        {p.cidadeUf || "—"} · CEP {cep(p.cep)}
      </Text>
      {p.telefone ? <Text style={styles.texto}>Tel. {p.telefone}</Text> : null}
    </View>
  );
}

export function MinutaAzulPdfDocument({ dados }: { dados: DadosMinutaAzul }) {
  const e = dados.etiqueta;
  const r = dados.rastreio;
  const d = e.destinatario;
  const awbNumero = e.awb.replace(/\D/g, "");
  const destinatario: ParticipanteMinuta = {
    nome: d.nome,
    documento: d.documento.replace(/\D/g, ""),
    ie: "",
    endereco: [[d.logradouro, d.numero].filter(Boolean).join(", "), d.complemento, d.bairro].filter(Boolean).join(" - "),
    cidadeUf: [d.cidade, d.uf].filter(Boolean).join("/"),
    cep: d.cep.replace(/\D/g, ""),
    telefone: d.telefone
  };
  return (
    <Document title={`Minuta Azul ${e.awb}`}>
      <Page size="A4" style={styles.page}>
        <View style={styles.topo}>
          <View>
            <Text style={styles.titulo}>MINUTA DA AWB · AZUL CARGO</Text>
            <Text style={styles.subtitulo}>Acompanha a carga na entrega na base de origem</Text>
          </View>
          {e.servico ? <Text style={styles.servico}>{e.servico}</Text> : null}
        </View>

        <View style={styles.linha}>
          <View style={[styles.caixa, { flex: 2 }]}>
            <Text style={styles.legenda}>AWB</Text>
            <Text style={styles.awb}>{e.awb}</Text>
            <CodigoDeBarras valor={awbNumero || e.awb} />
            <Text style={styles.barrasTexto}>{awbNumero || e.awb}</Text>
          </View>
          <View style={styles.caixa}>
            <Text style={styles.legenda}>EMISSÃO</Text>
            <Text style={styles.valor}>{dataHora(r?.emitidaEm ?? "")}</Text>
            <Text style={[styles.legenda, { marginTop: 5 }]}>PREVISÃO DE ENTREGA</Text>
            <Text style={styles.valor}>{e.previsaoEntrega || dataHora(r?.previsaoEntrega ?? "")}</Text>
            <Text style={[styles.legenda, { marginTop: 5 }]}>ENTREGA</Text>
            <Text style={styles.valor}>{e.tipoEntrega || "—"}</Text>
            <Text style={[styles.legenda, { marginTop: 5 }]}>PEDIDO</Text>
            <Text style={styles.valor}>{e.pedido || "—"}</Text>
          </View>
        </View>

        <View style={styles.linha}>
          <View style={styles.caixa}>
            <Text style={styles.legenda}>BASE DE ORIGEM</Text>
            <Text style={styles.base}>{e.unidadeOrigem || r?.origemUnidade || "—"}</Text>
          </View>
          <View style={styles.caixa}>
            <Text style={styles.legenda}>BASE DE DESTINO</Text>
            <Text style={styles.base}>{e.unidadeDestino || r?.destinoUnidade || e.aeroporto || "—"}</Text>
          </View>
          <View style={[styles.caixa, { flex: 2 }]}>
            <Text style={styles.legenda}>ROTA</Text>
            <Text style={styles.valor}>{e.rota || "—"}</Text>
            <Text style={[styles.legenda, { marginTop: 4 }]}>PAGAMENTO</Text>
            <Text style={styles.texto}>Conta corrente (PX) · CNPJ {doc(dados.contaCorrente)}</Text>
          </View>
        </View>

        <View style={styles.linha}>
          <Participante titulo="REMETENTE / TOMADOR" p={dados.remetente} />
          <Participante titulo="DESTINATÁRIO" p={destinatario} />
        </View>

        <View style={styles.linha}>
          <View style={[styles.caixa, { flex: 3 }]}>
            <Text style={styles.legenda}>DOCUMENTO FISCAL</Text>
            <Text style={styles.valor}>
              NF-e {dados.nota.numero || "—"}
              {dados.nota.serie ? ` · série ${dados.nota.serie}` : ""} · {dinheiro(dados.nota.valorTotal)}
              {dados.nota.emitidaEm ? ` · ${dataHora(dados.nota.emitidaEm)}` : ""}
            </Text>
            <Text style={styles.texto}>Chave {dados.nota.chave.replace(/(\d{4})(?=\d)/g, "$1 ")}</Text>
          </View>
          <View style={[styles.caixa, { flex: 2 }]}>
            <Text style={styles.legenda}>CARGA</Text>
            <Text style={styles.texto}>
              Natureza: {e.natureza || "—"} · Volumes: {e.totalVolumes}
            </Text>
            <Text style={styles.texto}>
              Peso real {kg(r?.pesoRealKg ?? e.pesoBrutoKg)} · Cubado {kg(e.pesoCubadoKg)} · Taxado {kg(r?.pesoTaxadoKg)}
            </Text>
          </View>
        </View>

        <View style={styles.tabela}>
          <View style={styles.th}>
            <Text style={styles.c1}>VOL.</Text>
            <Text style={styles.c2}>CÓDIGO DO VOLUME</Text>
            <Text style={styles.c3}>MEDIDAS (A x L x C)</Text>
            <Text style={styles.c4}>PESO</Text>
            <Text style={styles.c5}>MANUSEIO</Text>
          </View>
          {e.volumes.map((v) => (
            <View key={v.codigoBarras} style={styles.tr}>
              <Text style={styles.c1}>
                {v.volume}/{e.totalVolumes}
              </Text>
              <Text style={styles.c2}>{v.codigoBarras}</Text>
              <Text style={styles.c3}>
                {v.alturaCm !== null && v.larguraCm !== null && v.comprimentoCm !== null
                  ? `${v.alturaCm} x ${v.larguraCm} x ${v.comprimentoCm} cm`
                  : "—"}
              </Text>
              <Text style={styles.c4}>{kg(v.pesoKg)}</Text>
              <Text style={styles.c5}>{e.codigosManuseio[v.volume - 1] || e.codigosManuseio[0] || "—"}</Text>
            </View>
          ))}
        </View>

        <View style={styles.quadro} wrap={false}>
          <Text style={styles.legenda}>RECEBIMENTO NA BASE DE ORIGEM</Text>
          <Text style={styles.quadroTexto}>
            Recebi a carga acima, com {e.totalVolumes} volume(s), em ____/____/______ às ____:____.
          </Text>
          <View style={styles.colunas}>
            <View style={[styles.coluna, styles.colunaEsquerda]}>
              <Text style={styles.colunaTitulo}>AZUL (quem recebeu)</Text>
              <CampoAssinatura rotulo="Nome" />
              <CampoAssinatura rotulo="Documento" />
              <CampoAssinatura rotulo="Assinatura" />
            </View>
            <View style={[styles.coluna, styles.colunaDireita]}>
              <Text style={styles.colunaTitulo}>EXPEDIÇÃO (quem entregou)</Text>
              <CampoAssinatura rotulo="Nome" />
              <CampoAssinatura rotulo="Documento" />
              <CampoAssinatura rotulo="Assinatura" />
            </View>
          </View>
        </View>

        <Text style={styles.rodape} fixed>
          Minuta montada pelo Vibe com os dados da AWB devolvidos pela Azul (etiqueta e rastreio) e da NF-e do pedido. AWB emitida por{" "}
          {dados.emitidaPor || "—"}
          {r?.status ? ` · situação na Azul: ${r.status}` : ""} · gerada em {dataHora(dados.geradaEm)}.
        </Text>
      </Page>
    </Document>
  );
}

/** Fábrica usada pela rota — mesmo padrão (e mesmo cast) de `criarEtiquetaAzulElement`. */
export function criarMinutaAzulElement(dados: DadosMinutaAzul) {
  return createElement(MinutaAzulPdfDocument, { dados }) as unknown as ReactElement<DocumentProps>;
}
