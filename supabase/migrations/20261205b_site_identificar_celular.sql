-- Area do cliente do site: identificar o cliente pelo celular/telefone (05/12/2026). Autorizacao do dono valida so para esta migration.
--   * Duas funcoes novas, EXECUTE so para service_role. Nao toca em tabela, politica ou funcao existente.
--   * Chave do telefone = DDD + 8 ultimos digitos (a mesma regra dos avisos do ChatGuru): casa numero com e sem o 9,
--     com e sem 55, com ou sem formatacao. Fixo tambem casa (o cadastro mistura os campos).
--   * Numero de quem trabalha no Vibe (usuarios.telefone, auth.users.phone) nunca liga a cliente.
--   * SECURITY DEFINER so para ler auth.users; search_path vazio.
-- ROLLBACK:
--   DROP FUNCTION public.site_cliente_ids_do_celular(text); DROP FUNCTION public.site_cliente_chave_telefone(text);

BEGIN;

SET LOCAL lock_timeout = '5s';

CREATE FUNCTION public.site_cliente_chave_telefone(p text)
RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path TO '' AS $chave$
    SELECT CASE WHEN length(d) BETWEEN 10 AND 11 THEN left(d, 2) || right(d, 8) END
      FROM (SELECT CASE WHEN length(x) IN (12, 13) AND x LIKE '55%' THEN substr(x, 3) ELSE x END AS d
              FROM (SELECT regexp_replace(coalesce(p, ''), '\D', '', 'g') AS x) a) b;
$chave$;

-- Clientes ATIVOS em que o numero aparece: whatsapp_1, whatsapp_2, telefone_fixo ou contato ativo.
-- O LIKE nos 4 ultimos digitos so corta a varredura; quem decide e a chave.
CREATE FUNCTION public.site_cliente_ids_do_celular(p_telefone text)
RETURNS integer[]
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $ids$
    WITH k AS (
        SELECT public.site_cliente_chave_telefone(p_telefone) AS chave,
               '%' || right(public.site_cliente_chave_telefone(p_telefone), 4) AS fim
    )
    SELECT coalesce(array_agg(DISTINCT x.id_cliente ORDER BY x.id_cliente), '{}'::integer[])
      FROM k, (
            SELECT c.id_cliente
              FROM public.clientes c, k
             WHERE c.ativo IS TRUE
               AND (c.whatsapp_1 LIKE k.fim OR c.whatsapp_2 LIKE k.fim OR c.telefone_fixo LIKE k.fim)
               AND k.chave IN (public.site_cliente_chave_telefone(c.whatsapp_1),
                               public.site_cliente_chave_telefone(c.whatsapp_2),
                               public.site_cliente_chave_telefone(c.telefone_fixo))
            UNION
            SELECT c.id_cliente
              FROM public.contatos ct
              JOIN public.clientes c ON c.id_cliente = ct.id_cliente, k
             WHERE c.ativo IS TRUE
               AND ct.ativo IS DISTINCT FROM false
               AND ct.whats LIKE k.fim
               AND public.site_cliente_chave_telefone(ct.whats) = k.chave
           ) x
     WHERE k.chave IS NOT NULL
       AND NOT EXISTS (SELECT 1 FROM public.usuarios u WHERE public.site_cliente_chave_telefone(u.telefone) = k.chave)
       AND NOT EXISTS (SELECT 1 FROM auth.users au WHERE public.site_cliente_chave_telefone(au.phone) = k.chave);
$ids$;

REVOKE ALL ON FUNCTION public.site_cliente_chave_telefone(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.site_cliente_ids_do_celular(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.site_cliente_chave_telefone(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.site_cliente_ids_do_celular(text) TO service_role;

COMMIT;
