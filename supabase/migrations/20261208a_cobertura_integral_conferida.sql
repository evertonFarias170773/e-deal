-- Cobertura integral conferida para o pedido avançar (08/12/2026, caso 26226).
-- Autorizada pelo Everton em 08/12/2026, só esta migration.
--
-- O 26226 (R$ 1.040,00) foi a REVISAO ATENDENTE e à produção com uma única
-- E-Retrabalho de R$ 1,00 conferida: check_and_promote_proposta promovia com
-- "todas as cobranças ativas conferidas", sem somar valores, e
-- atualizar_status_financeiro_proposta ia a APROVADO com UMA cobrança conferida.
--
-- Regra: o pedido só avança com as cobranças ativas conferidas cobrindo o total,
-- ao centavo, com 1 cobrança ou várias. Contam PAID, ou A_VENCER conferida;
-- fora CANCELADO/CANCELADA/EXTORNADO/RECUSADO e a cobrança de frete de reenvio
-- e de troca de frete (como check_and_promote_proposta já fazia). Conferir uma
-- cobrança parcial continua permitido; o que não anda é o pedido.
--
-- Nenhuma linha é alterada: só funções. De REVISAO PRODUCAO em diante as duas
-- funções já saíam sem fazer nada, então pedido liberado não muda.
--
-- TRAVAS, na mesma transação (qualquer falha desfaz tudo):
--   1. md5 do corpo VIVO (prosrc) de cada função igual ao lido em 08/12;
--   2. o corpo novo é GERADO do vivo por replace() de um trecho que aparece
--      exatamente uma vez, e conferido depois: prosrc novo = replace(prosrc vivo);
--   3. a função nova é SECURITY DEFINER com search_path fixo, e o ACL dela não
--      tem anon nem PUBLIC. As três antigas mantêm o ACL de antes.

-- 1. O ponto único da conta.
CREATE OR REPLACE FUNCTION public.cobertura_integral_conferida(p_id_int bigint)
RETURNS TABLE (total_centavos bigint, conferido_centavos bigint, falta_centavos bigint, cobre boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $$
  WITH t AS (
    SELECT round(coalesce(p.valor_total, 0)::numeric * 100)::bigint AS tc
      FROM public.propostas p
     WHERE p.id_int = p_id_int
  ),
  c AS (
    SELECT coalesce(sum(round(coalesce(g.valor, 0)::numeric * 100)), 0)::bigint AS cc
      FROM public.pagamentos_v2 g
     WHERE g.id_int = p_id_int
       AND upper(coalesce(g.status, '')) NOT IN ('CANCELADO', 'CANCELADA', 'EXTORNADO', 'RECUSADO')
       AND g.chave_reenvio IS NULL
       AND g.id_troca_frete IS NULL
       AND (upper(g.status) = 'PAID'
            OR (upper(g.status) = 'A_VENCER' AND coalesce(g.confirmado, false)))
  )
  SELECT coalesce(t.tc, 0),
         c.cc,
         greatest(coalesce(t.tc, 0) - c.cc, 0),
         (coalesce(t.tc, 0) > 0 AND c.cc >= coalesce(t.tc, 0))
    FROM c LEFT JOIN t ON true;
$$;

COMMENT ON FUNCTION public.cobertura_integral_conferida(bigint) IS
  'Cobertura do pedido em centavos: total, conferido (PAID ou A_VENCER conferida, sem canceladas, reenvio e troca de frete), falta e cobre. Ponto único da trava de avanço (08/12/2026, caso 26226).';

REVOKE ALL ON FUNCTION public.cobertura_integral_conferida(bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cobertura_integral_conferida(bigint) TO authenticated, service_role;

-- 2 e 3. As três funções antigas, geradas do corpo vivo.
DO $mig$
DECLARE
  alvo record;
  v_oid regprocedure;
  v_src text;
  v_def text;
  v_novo_def text;
  v_acl_antes text;
  v_acl_depois text;
  v_sec_antes boolean;
  v_cfg_antes text[];
  v_n int;
BEGIN
  FOR alvo IN
    SELECT * FROM (VALUES
      ('public.check_and_promote_proposta(integer)',
       'f9ce1003a21f46edb19fc6405d3af480',
       $t$AND (v_arte_status = 'APROVADO' OR v_arte_dispensada)$t$,
       $t$AND (SELECT c.cobre FROM public.cobertura_integral_conferida(p_id_int) c)
       AND (v_arte_status = 'APROVADO' OR v_arte_dispensada)$t$),
      ('public.atualizar_status_financeiro_proposta(integer)',
       'f47ad744570b9f168f1a18fd502e083a',
       $t$if v_tem_aprovado > 0 then$t$,
       $t$if v_tem_aprovado > 0
     and (select c.cobre from public.cobertura_integral_conferida(p_id_int) c) then$t$),
      ('public.atualizar_status_financeiro_proposta(bigint)',
       '4af81ea065ae5aee01e99657d8c77f40',
       $t$if v_tem_aprovado > 0 then$t$,
       $t$if v_tem_aprovado > 0
     and (select c.cobre from public.cobertura_integral_conferida(p_id_int) c) then$t$)
    ) AS x(assinatura, md5_vivo, trecho, novo)
  LOOP
    v_oid := alvo.assinatura::regprocedure;
    SELECT prosrc, proacl::text, prosecdef, proconfig
      INTO v_src, v_acl_antes, v_sec_antes, v_cfg_antes
      FROM pg_proc WHERE oid = v_oid;

    IF md5(v_src) IS DISTINCT FROM alvo.md5_vivo THEN
      RAISE EXCEPTION '% mudou desde a leitura: md5 vivo %, esperado %', alvo.assinatura, md5(v_src), alvo.md5_vivo;
    END IF;

    v_n := (length(v_src) - length(replace(v_src, alvo.trecho, ''))) / length(alvo.trecho);
    IF v_n <> 1 THEN
      RAISE EXCEPTION '%: o trecho aparece % vezes, esperado 1', alvo.assinatura, v_n;
    END IF;

    v_def := pg_get_functiondef(v_oid);
    v_novo_def := replace(v_def, alvo.trecho, alvo.novo);
    EXECUTE v_novo_def;

    -- O corpo gravado é exatamente o vivo com o trecho trocado.
    IF (SELECT md5(prosrc) FROM pg_proc WHERE oid = v_oid) IS DISTINCT FROM md5(replace(v_src, alvo.trecho, alvo.novo)) THEN
      RAISE EXCEPTION '%: o corpo gravado não é o vivo com o trecho trocado', alvo.assinatura;
    END IF;

    SELECT proacl::text INTO v_acl_depois FROM pg_proc WHERE oid = v_oid;
    IF v_acl_depois IS DISTINCT FROM v_acl_antes
       OR (SELECT prosecdef FROM pg_proc WHERE oid = v_oid) IS DISTINCT FROM v_sec_antes
       OR (SELECT proconfig FROM pg_proc WHERE oid = v_oid) IS DISTINCT FROM v_cfg_antes THEN
      RAISE EXCEPTION '%: ACL, security definer ou search_path mudou', alvo.assinatura;
    END IF;

    RAISE NOTICE '% : md5 antes %, depois %', alvo.assinatura, alvo.md5_vivo, (SELECT md5(prosrc) FROM pg_proc WHERE oid = v_oid);
  END LOOP;

  -- A função nova: security definer, search_path fixo, sem anon nem PUBLIC.
  IF NOT (SELECT prosecdef FROM pg_proc WHERE oid = 'public.cobertura_integral_conferida(bigint)'::regprocedure) THEN
    RAISE EXCEPTION 'cobertura_integral_conferida sem SECURITY DEFINER';
  END IF;
  IF (SELECT proconfig FROM pg_proc WHERE oid = 'public.cobertura_integral_conferida(bigint)'::regprocedure)
     IS DISTINCT FROM ARRAY['search_path=pg_catalog, public'] THEN
    RAISE EXCEPTION 'cobertura_integral_conferida sem search_path fixo';
  END IF;
  IF EXISTS (
    SELECT 1
      FROM pg_proc p, aclexplode(p.proacl) a
     WHERE p.oid = 'public.cobertura_integral_conferida(bigint)'::regprocedure
       AND (a.grantee = 0 OR a.grantee = 'anon'::regrole)
  ) THEN
    RAISE EXCEPTION 'cobertura_integral_conferida com EXECUTE para anon ou PUBLIC';
  END IF;
END
$mig$;
