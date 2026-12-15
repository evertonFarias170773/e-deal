import { StatusBadge } from "@/components/common/StatusBadge";
import type { StatusTone } from "@/lib/types";
import { rotuloSituacaoParcela, rotuloSituacaoTitulo } from "../lib/titulos";

/**
 * Situação do título e da parcela como etiqueta colorida (15/12/2026), com o
 * mesmo componente do status da Carteira. Os textos são os rótulos de sempre do
 * módulo; só a aparência mudou.
 */
const TOM_TITULO: Record<string, StatusTone> = {
  RASCUNHO: "neutral",
  AGUARDANDO_APROVACAO: "special",
  APROVADO: "info",
  REPROVADO: "danger",
  QUITADO: "success",
  CANCELADO: "neutral"
};

const TOM_PARCELA: Record<string, StatusTone> = {
  ABERTA: "info",
  PAGA: "success",
  PENDENTE_CONFERENCIA: "warning",
  CANCELADA: "neutral"
};

export function SituacaoTituloBadge({ situacao }: { situacao: string | null | undefined }) {
  const valor = situacao ?? "";
  return <StatusBadge status={valor} tone={TOM_TITULO[valor] ?? "neutral"} label={rotuloSituacaoTitulo(valor)} />;
}

/** `prefixo` repete o texto que a tela já mostrava (ex.: "Parcela paga"). */
export function SituacaoParcelaBadge({ situacao, prefixo }: { situacao: string | null | undefined; prefixo?: string }) {
  const valor = situacao ?? "";
  const rotulo = rotuloSituacaoParcela(valor);
  return (
    <StatusBadge
      status={valor}
      tone={TOM_PARCELA[valor] ?? "neutral"}
      label={prefixo ? `${prefixo} ${rotulo.toLowerCase()}` : rotulo}
    />
  );
}

/** Parcela aberta com vencimento passado (o vermelho que a data já tinha). */
export function VencidoBadge() {
  return <StatusBadge status="VENCIDO" tone="danger" label="Vencido" />;
}
