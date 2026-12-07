-- Preço unitário do item com até 4 casas (07/12/2026, pedido 26390).
-- Autorizada pelo Everton em 07/12/2026, só esta migration.
--
-- valor_base, valor_extra e valor_unt de produtos_proposta eram numeric(10,3):
-- 0,2229 virava 0,223 ao gravar. Passam para numeric(12,4), que guarda todo
-- valor de hoje sem mudar nenhum. ALTER TYPE não dispara gatilho de linha:
-- nenhum subtotal, total ou pedido antigo é recalculado.
--
-- TRAVAS, na mesma transação (qualquer falha desfaz tudo):
--   1. md5 de (id, valor_base, valor_extra, valor_unt, valor_sub_total), por id,
--      com os números em texto normalizado (trim_scale: 0,223 e 0,2230 dão o
--      mesmo texto), igual antes e depois do ALTER;
--   2. a view vw_produtos_proposta_com_descricao volta com o mesmo ACL.
--
-- Afeta todas as linhas da tabela (5.722 em 07/12/2026), com valores idênticos.

DO $$
DECLARE
  md5_antes  text;
  md5_depois text;
  acl_antes  text[];
  acl_depois text[];
  consulta   constant text :=
    $q$SELECT md5(coalesce(string_agg(concat_ws('|',
          id::text,
          coalesce(trim_scale(valor_base)::text, 'null'),
          coalesce(trim_scale(valor_extra)::text, 'null'),
          coalesce(trim_scale(valor_unt)::text, 'null'),
          coalesce(trim_scale(valor_sub_total)::text, 'null')), E'\n' ORDER BY id), ''))
        FROM public.produtos_proposta$q$;
BEGIN
  -- Ninguém grava na tabela enquanto a conta é feita.
  LOCK TABLE public.produtos_proposta IN ACCESS EXCLUSIVE MODE;

  EXECUTE consulta INTO md5_antes;
  SELECT array_agg(a::text ORDER BY a::text) INTO acl_antes
    FROM unnest((SELECT relacl FROM pg_class WHERE oid = 'public.vw_produtos_proposta_com_descricao'::regclass)) a;

  DROP VIEW public.vw_produtos_proposta_com_descricao;

  ALTER TABLE public.produtos_proposta
    ALTER COLUMN valor_base  TYPE numeric(12,4),
    ALTER COLUMN valor_extra TYPE numeric(12,4),
    ALTER COLUMN valor_unt   TYPE numeric(12,4);

  CREATE VIEW public.vw_produtos_proposta_com_descricao AS
   SELECT id,
      id_int,
      id_produto,
      nome_produto,
      modelo_descri,
      valor_unt,
      qtd,
      fixo,
      valor_sub_total,
      created_at,
      updated_at,
      peso_uni,
      peso_total,
      peso_base,
      peso_extra,
      valor_base,
      valor_extra,
      COALESCE(( SELECT string_agg(ppv.nome_variacao, ', '::text ORDER BY ppv.id) AS string_agg
             FROM produtos_proposta_variacao ppv
            WHERE ppv.id_produto_proposta = pp.id), ''::text) AS descricao_variacoes
     FROM produtos_proposta pp;

  ALTER VIEW public.vw_produtos_proposta_com_descricao OWNER TO postgres;
  -- O ACL de antes: postgres=arwdDxtm, authenticated=rxtm, service_role=arwdDxtm.
  REVOKE ALL ON public.vw_produtos_proposta_com_descricao FROM PUBLIC, anon, authenticated, service_role;
  GRANT SELECT, REFERENCES, TRIGGER, MAINTAIN ON public.vw_produtos_proposta_com_descricao TO authenticated;
  GRANT ALL ON public.vw_produtos_proposta_com_descricao TO service_role;

  EXECUTE consulta INTO md5_depois;
  SELECT array_agg(a::text ORDER BY a::text) INTO acl_depois
    FROM unnest((SELECT relacl FROM pg_class WHERE oid = 'public.vw_produtos_proposta_com_descricao'::regclass)) a;

  IF md5_antes IS DISTINCT FROM md5_depois THEN
    RAISE EXCEPTION 'md5 mudou: antes %, depois %', md5_antes, md5_depois;
  END IF;
  IF acl_antes IS DISTINCT FROM acl_depois THEN
    RAISE EXCEPTION 'ACL da view mudou: antes %, depois %', acl_antes, acl_depois;
  END IF;

  RAISE NOTICE 'ok: md5 % (antes = depois), ACL %', md5_depois, acl_depois;
END $$;
