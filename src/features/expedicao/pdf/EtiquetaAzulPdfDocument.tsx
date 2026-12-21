import { createElement } from "react";
import type { ReactElement } from "react";
import { Document, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { DocumentProps } from "@react-pdf/renderer";
import type { DadosEtiquetaAzul, VolumeEtiquetaAzul } from "../lib/azul-awb";
import { codificarCode128B } from "./code128";

// Mesmo 100 x 150 mm das outras etiquetas (1 mm = 2.83465 pt).
const LARGURA = 283.46;
const ALTURA = 425.2;
const MARGEM = 8;

/**
 * ETIQUETA DA AZUL CARGO, desenhada pelo Vibe (15/12/2026).
 *
 * `ImpressaoEtiqueta/EmitirEtiqueta` devolve os DADOS da etiqueta, nao um arquivo
 * (lib/azul-awb, `DadosEtiquetaAzul`). Uma pagina por volume. O que a Azul le na
 * triagem vem primeiro: AWB, base de destino e servico; depois o codigo de barras
 * DO VOLUME (`CodigoBarras`, AWB + numero do volume) e o QR (`QrCode`), que sao
 * os que o leitor da Azul bipa. Tudo em preto, para impressora termica.
 */
const styles = StyleSheet.create({
  page: { width: LARGURA, height: ALTURA, padding: MARGEM, fontSize: 8, fontFamily: "Helvetica", color: "#000" },
  moldura: { flex: 1, borderWidth: 2, borderColor: "#000", borderRadius: 6, padding: 7 },

  topo: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderBottomWidth: 2, borderColor: "#000", paddingBottom: 5 },
  marca: { fontSize: 15, fontFamily: "Helvetica-Bold", letterSpacing: 0.4 },
  servico: { fontSize: 12, fontFamily: "Helvetica-Bold", color: "#fff", backgroundColor: "#000", paddingVertical: 3, paddingHorizontal: 6, borderRadius: 3 },

  legenda: { fontSize: 6.5, fontFamily: "Helvetica-Bold", letterSpacing: 0.4 },
  awb: { fontSize: 22, fontFamily: "Helvetica-Bold", letterSpacing: 0.6, marginTop: 1 },
  linha: { flexDirection: "row", gap: 6, marginTop: 5 },
  caixa: { borderWidth: 1.5, borderColor: "#000", borderRadius: 4, paddingVertical: 3, paddingHorizontal: 5 },
  meia: { flex: 1 },
  base: { fontSize: 24, fontFamily: "Helvetica-Bold", textAlign: "center", marginTop: 1 },
  valor: { fontSize: 10, fontFamily: "Helvetica-Bold", marginTop: 1 },
  valorPequeno: { fontSize: 8, marginTop: 1 },

  destinatario: { borderTopWidth: 1, borderBottomWidth: 1, borderColor: "#000", paddingVertical: 4, marginTop: 6 },
  nome: { fontSize: 11, fontFamily: "Helvetica-Bold", marginTop: 1, lineHeight: 1.2 },
  endereco: { fontSize: 8.5, lineHeight: 1.3 },
  cidade: { fontSize: 11, fontFamily: "Helvetica-Bold", marginTop: 1 },

  codigos: { marginTop: "auto", alignItems: "center" },
  barras: { flexDirection: "row", height: 46, alignSelf: "center" },
  barrasTexto: { fontSize: 9, fontFamily: "Helvetica-Bold", letterSpacing: 1.2, marginTop: 2, textAlign: "center" },
  rodape: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", marginTop: 5 },
  qr: { width: 74, height: 74 },
  rodapeTexto: { fontSize: 7, lineHeight: 1.3 }
});

const kg = (n: number | null) => (n === null ? "—" : `${n.toLocaleString("pt-BR", { maximumFractionDigits: 3 })} kg`);
const cep = (c: string) => (c.length === 8 ? `${c.slice(0, 5)}-${c.slice(5)}` : c);

function CodigoDeBarras({ valor }: { valor: string }) {
  const simbolo = codificarCode128B(valor);
  if (!simbolo) return null;
  // Zona de silencio de 10 modulos de cada lado, dentro da largura util.
  const util = LARGURA - 2 * MARGEM - 2 * 7 - 8;
  const modulo = util / (simbolo.totalModulos + 20);
  return (
    <View style={[styles.barras, { width: modulo * (simbolo.totalModulos + 20), paddingHorizontal: modulo * 10 }]}>
      {simbolo.modulos.map((largura, i) => (
        <View key={i} style={{ width: largura * modulo, backgroundColor: i % 2 === 0 ? "#000" : "#fff" }} />
      ))}
    </View>
  );
}

function PaginaVolume({ dados, volume, qr }: { dados: DadosEtiquetaAzul; volume: VolumeEtiquetaAzul; qr: string | null }) {
  const d = dados.destinatario;
  const manuseio = dados.codigosManuseio[volume.volume - 1] || dados.codigosManuseio[0] || "";
  const medidas =
    volume.alturaCm !== null && volume.larguraCm !== null && volume.comprimentoCm !== null
      ? `${volume.alturaCm} x ${volume.larguraCm} x ${volume.comprimentoCm} cm`
      : "—";
  return (
    <Page size={{ width: LARGURA, height: ALTURA }} style={styles.page}>
      <View style={styles.moldura}>
        <View style={styles.topo}>
          <Text style={styles.marca}>AZUL CARGO</Text>
          {dados.servico ? <Text style={styles.servico}>{dados.servico}</Text> : null}
        </View>

        <View style={{ marginTop: 5 }}>
          <Text style={styles.legenda}>AWB</Text>
          <Text style={styles.awb}>{dados.awb}</Text>
        </View>

        <View style={styles.linha}>
          <View style={[styles.caixa, styles.meia]}>
            <Text style={styles.legenda}>ORIGEM</Text>
            <Text style={styles.base}>{dados.unidadeOrigem || "—"}</Text>
          </View>
          <View style={[styles.caixa, styles.meia]}>
            <Text style={styles.legenda}>DESTINO</Text>
            <Text style={styles.base}>{dados.unidadeDestino || dados.aeroporto || "—"}</Text>
          </View>
          <View style={[styles.caixa, styles.meia]}>
            <Text style={styles.legenda}>VOLUME</Text>
            <Text style={styles.base}>
              {volume.volume}/{dados.totalVolumes}
            </Text>
          </View>
        </View>

        <View style={styles.linha}>
          <View style={styles.meia}>
            <Text style={styles.legenda}>ROTA</Text>
            <Text style={styles.valorPequeno}>{dados.rota || "—"}</Text>
          </View>
          <View style={styles.meia}>
            <Text style={styles.legenda}>ENTREGA</Text>
            <Text style={styles.valor}>{dados.tipoEntrega || "—"}</Text>
          </View>
          <View style={styles.meia}>
            <Text style={styles.legenda}>PREVISÃO</Text>
            <Text style={styles.valor}>{dados.previsaoEntrega || "—"}</Text>
          </View>
        </View>

        <View style={styles.destinatario}>
          <Text style={styles.legenda}>DESTINATÁRIO</Text>
          <Text style={styles.nome}>{d.nome}</Text>
          <Text style={styles.endereco}>
            {[d.logradouro, d.numero].filter(Boolean).join(", ")}
            {d.complemento ? ` - ${d.complemento}` : ""}
          </Text>
          <Text style={styles.endereco}>{d.bairro}</Text>
          <Text style={styles.cidade}>
            {d.cidade}/{d.uf} · {cep(d.cep)}
          </Text>
          {d.telefone ? <Text style={styles.endereco}>{d.telefone}</Text> : null}
        </View>

        <View style={styles.linha}>
          <View style={styles.meia}>
            <Text style={styles.legenda}>PESO DO VOLUME</Text>
            <Text style={styles.valor}>{kg(volume.pesoKg)}</Text>
          </View>
          <View style={styles.meia}>
            <Text style={styles.legenda}>MEDIDAS</Text>
            <Text style={styles.valorPequeno}>{medidas}</Text>
          </View>
          <View style={styles.meia}>
            <Text style={styles.legenda}>PESO TOTAL</Text>
            <Text style={styles.valor}>{kg(dados.pesoBrutoKg)}</Text>
          </View>
        </View>

        <View style={styles.codigos}>
          <CodigoDeBarras valor={volume.codigoBarras} />
          <Text style={styles.barrasTexto}>{volume.codigoBarras}</Text>
        </View>

        <View style={styles.rodape}>
          <View>
            <Text style={styles.legenda}>PEDIDO</Text>
            <Text style={styles.valor}>{dados.pedido || "—"}</Text>
            <Text style={styles.rodapeTexto}>
              {[dados.natureza, manuseio ? `Manuseio ${manuseio}` : ""].filter(Boolean).join(" · ")}
            </Text>
          </View>
          {/* Image do @react-pdf desenha no PDF e não aceita `alt`; a regra de a11y é do DOM. */}
          {/* eslint-disable-next-line jsx-a11y/alt-text */}
          {qr ? <Image src={qr} style={styles.qr} /> : null}
        </View>
      </View>
    </Page>
  );
}

export function EtiquetaAzulPdfDocument({ dados, qrs, titulo }: { dados: DadosEtiquetaAzul; qrs: (string | null)[]; titulo?: string }) {
  return (
    <Document title={titulo || `Etiqueta Azul ${dados.awb}`}>
      {dados.volumes.map((volume, i) => (
        <PaginaVolume key={volume.codigoBarras} dados={dados} volume={volume} qr={qrs[i] ?? null} />
      ))}
    </Document>
  );
}

/** Fábrica usada pela rota — mesmo padrão (e mesmo cast) de `criarEtiquetaElement`. */
export function criarEtiquetaAzulElement(dados: DadosEtiquetaAzul, qrs: (string | null)[], titulo?: string) {
  return createElement(EtiquetaAzulPdfDocument, { dados, qrs, titulo }) as unknown as ReactElement<DocumentProps>;
}
