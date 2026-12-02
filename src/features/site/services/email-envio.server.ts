/**
 * Ponto ÚNICO de envio de e-mail do Vibe (02/12/2026). Serviço: Resend.
 *
 * Desligado enquanto faltar EMAIL_API_KEY ou EMAIL_REMETENTE: `envioDeEmailConfigurado()`
 * devolve false e quem chama responde 503. EMAIL_API_URL é opcional e só serve
 * para teste local (aponta para um receptor falso); em produção fica vazia.
 *
 * Nada de chave, destinatário ou conteúdo no log.
 */

const URL_PADRAO = "https://api.resend.com/emails";
const TEMPO_MS = 10_000;

export type EmailParaEnviar = { para: string; assunto: string; texto: string; html: string };

export function envioDeEmailConfigurado(): boolean {
  return Boolean(process.env.EMAIL_API_KEY?.trim() && process.env.EMAIL_REMETENTE?.trim());
}

/** true = o serviço aceitou o e-mail. */
export async function enviarEmail(email: EmailParaEnviar): Promise<boolean> {
  const chave = process.env.EMAIL_API_KEY?.trim();
  const remetente = process.env.EMAIL_REMETENTE?.trim();
  if (!chave || !remetente) return false;
  const url = process.env.EMAIL_API_URL?.trim() || URL_PADRAO;
  try {
    const resposta = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${chave}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: remetente, to: [email.para], subject: email.assunto, text: email.texto, html: email.html }),
      signal: AbortSignal.timeout(TEMPO_MS)
    });
    if (!resposta.ok) console.error(`[email-envio] servico recusou: HTTP ${resposta.status}`);
    return resposta.ok;
  } catch (erro) {
    console.error("[email-envio] falha no envio:", erro instanceof Error ? erro.name : "erro");
    return false;
  }
}
