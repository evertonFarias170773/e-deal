/**
 * Corte de sessões ("Desconectar todos", pedido do Everton, 17/12/2026).
 *
 * Regras puras, usadas pela rota /api/admin/usuarios/desconectar-todos e pelas
 * abas (AuthProvider). O corte mora em public.sessoes_corte_atual (uma linha):
 * `corte_em` e `sessao_preservada` (a sessão de quem clicou).
 *
 * Quando a sessão de uma aba está cortada: iniciada ANTES do corte e não é a
 * preservada. O início da sessão vem do token: o menor `amr[].timestamp`
 * (quando a pessoa entrou; não muda na renovação). Sem `amr`, vale o `iat`,
 * que é sempre igual ou posterior ao início: se o `iat` já é anterior ao corte,
 * a sessão também é.
 */

export type ClaimsDaSessao = {
  sessionId: string | null;
  /** Início da sessão, em segundos desde 1970. */
  inicioEmSegundos: number | null;
};

export type CorteDeSessoes = {
  corte_em: string | null;
  sessao_preservada: string | null;
};

function decodificarBase64Url(trecho: string): string {
  const base64 = trecho.replace(/-/g, "+").replace(/_/g, "/");
  const completo = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const binario = atob(completo);
  const bytes = Uint8Array.from(binario, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/** Lê session_id e o início da sessão do access token. Não valida a assinatura. */
export function lerClaimsDoToken(token: string | null | undefined): ClaimsDaSessao | null {
  if (!token) return null;
  const partes = token.split(".");
  if (partes.length !== 3) return null;
  try {
    const payload = JSON.parse(decodificarBase64Url(partes[1])) as {
      session_id?: unknown;
      iat?: unknown;
      amr?: unknown;
    };
    const sessionId = typeof payload.session_id === "string" && payload.session_id ? payload.session_id : null;
    const carimbos = Array.isArray(payload.amr)
      ? payload.amr
          .map((item) => (item && typeof item === "object" ? (item as { timestamp?: unknown }).timestamp : null))
          .filter((t): t is number => typeof t === "number" && Number.isFinite(t))
      : [];
    const inicio = carimbos.length > 0 ? Math.min(...carimbos) : typeof payload.iat === "number" ? payload.iat : null;
    return { sessionId, inicioEmSegundos: inicio };
  } catch {
    return null;
  }
}

/** A sessão desta aba foi cortada pelo "Desconectar todos"? */
export function sessaoCortada(claims: ClaimsDaSessao | null, corte: CorteDeSessoes | null): boolean {
  if (!claims || !corte?.corte_em) return false;
  if (claims.sessionId && corte.sessao_preservada && claims.sessionId === corte.sessao_preservada) return false;
  // O token guarda segundos inteiros: arredonda o corte para baixo, senão quem
  // entrou no mesmo segundo logo depois do corte sairia de novo.
  const corteEmSegundos = Math.floor(Date.parse(corte.corte_em) / 1000);
  if (!Number.isFinite(corteEmSegundos)) return false;
  if (claims.inicioEmSegundos == null) return false;
  return claims.inicioEmSegundos < corteEmSegundos;
}
