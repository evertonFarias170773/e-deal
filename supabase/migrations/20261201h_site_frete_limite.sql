-- Contador do limite da cotacao de frete do site (autorizacao nominal do dono, 01/12/2026).
--   * Uma linha por chave: "global" e um balde por IP (hash, nunca o IP; teto de 1.048.576 baldes).
--     A janela recomeca na propria linha, entao a tabela nao precisa de limpeza.
--   * So service_role le e grava. Nao toca em nenhuma outra tabela.
-- ROLLBACK: DROP FUNCTION public.site_frete_consumir(text, integer, integer); DROP TABLE public.site_frete_limite;

SET LOCAL lock_timeout = '5s';

CREATE TABLE public.site_frete_limite (
    chave text PRIMARY KEY CHECK (length(chave) BETWEEN 1 AND 40),
    janela_inicio timestamptz NOT NULL DEFAULT now(),
    contagem integer NOT NULL DEFAULT 1
);

ALTER TABLE public.site_frete_limite ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.site_frete_limite FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.site_frete_limite TO service_role;

-- true = dentro do limite. Janela fixa; o contador para em limite + 1.
CREATE FUNCTION public.site_frete_consumir(p_chave text, p_limite integer, p_janela_segundos integer)
RETURNS boolean
LANGUAGE sql VOLATILE SECURITY INVOKER SET search_path TO '' AS $consumir$
    INSERT INTO public.site_frete_limite AS l (chave) VALUES (p_chave)
    ON CONFLICT (chave) DO UPDATE SET
        janela_inicio = CASE WHEN l.janela_inicio <= now() - make_interval(secs => p_janela_segundos)
                             THEN now() ELSE l.janela_inicio END,
        contagem = CASE WHEN l.janela_inicio <= now() - make_interval(secs => p_janela_segundos)
                        THEN 1 ELSE least(l.contagem, p_limite) + 1 END
    RETURNING contagem <= p_limite;
$consumir$;

REVOKE ALL ON FUNCTION public.site_frete_consumir(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.site_frete_consumir(text, integer, integer) TO service_role;
