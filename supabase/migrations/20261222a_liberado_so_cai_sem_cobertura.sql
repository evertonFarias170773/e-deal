-- LIBERADO só cai se a cobertura conferida se perder (22/12/2026, casos 26331 e 26333).
-- Autorizada pelo Everton e aplicada em 22/12/2026, depois da 20261222b.
--
-- Causa: atualizar_status_financeiro_proposta roda em TODA escrita de pagamentos_v2,
-- produtos_proposta e cotacao_frete e, com a cobertura íntegra, grava APROVADO, o
-- nome antigo de LIBERADO. Em pedido já LIBERADO isso é um rebaixamento.
--
-- Regra (decisão do Everton): LIBERADO só perde a liberação se as cobranças
-- CONFERIDAS deixarem de cobrir o total ao centavo.
--
-- Por que não basta `cobre`: cobertura_integral_conferida conta PAID mesmo com
-- confirmado = false. "Voltar para a fila" numa cobrança paga deixaria o pedido em
-- LIBERADO. A guarda parte da mesma conta e desconta o PAID não conferido.
--
-- Não muda: cobertura_integral_conferida, check_and_promote_proposta, a lista
-- protegida, os gatilhos, as permissões. Nenhuma linha de dado é alterada.
-- Travas: md5 do corpo vivo; trecho único; corpo final conferido; ACL,
-- security definer e search_path iguais. Qualquer falha desfaz tudo.
DO $mig$
DECLARE
  c_guarda constant text := $g$  -- LIBERADO SO CAI SE A COBERTURA CONFERIDA SE PERDER (decisao do dono,
  -- 22/12/2026). Gerar titulo, trocar pagador ou mudar vencimento nao rebaixa.
  -- cobertura_integral_conferida conta PAID nao conferido; aqui ele e
  -- descontado, para que desfazer a conferencia continue rebaixando.
  if v_status_atual = 'LIBERADO' and exists (
       select 1
         from public.cobertura_integral_conferida(p_id_int) c
        where c.cobre
          and c.conferido_centavos - (
                select coalesce(sum(round(coalesce(g.valor, 0)::numeric * 100)), 0)
                  from public.pagamentos_v2 g
                 where g.id_int = p_id_int
                   and upper(coalesce(g.status, '')) = 'PAID'
                   and not coalesce(g.confirmado, false)
                   and g.chave_reenvio is null
                   and g.id_troca_frete is null
              ) >= c.total_centavos
     ) then
    return;
  end if;

$g$;
  alvo record;
  v_oid regprocedure;
  v_antes pg_proc%rowtype;
  v_depois pg_proc%rowtype;
BEGIN
  FOR alvo IN
    SELECT * FROM (VALUES
      ('public.atualizar_status_financeiro_proposta(integer)',
       'f233a8bf9b5f4ad6806b9a06a90783c0',
       E'  select count(*)\n    into v_total_pagamentos\n'),
      ('public.atualizar_status_financeiro_proposta(bigint)',
       'a2a34eae6afbde87c88949fd4d05d949',
       E'  -- total de pagamentos da proposta\n')
    ) AS x(assinatura, md5_vivo, ancora)
  LOOP
    v_oid := alvo.assinatura::regprocedure;
    SELECT * INTO v_antes FROM pg_proc WHERE oid = v_oid;

    IF md5(v_antes.prosrc) IS DISTINCT FROM alvo.md5_vivo THEN
      RAISE EXCEPTION '% mudou desde a leitura: md5 vivo %', alvo.assinatura, md5(v_antes.prosrc);
    END IF;
    IF (length(v_antes.prosrc) - length(replace(v_antes.prosrc, alvo.ancora, ''))) / length(alvo.ancora) <> 1 THEN
      RAISE EXCEPTION '%: a âncora não aparece exatamente uma vez', alvo.assinatura;
    END IF;

    EXECUTE replace(pg_get_functiondef(v_oid), alvo.ancora, c_guarda || alvo.ancora);

    SELECT * INTO v_depois FROM pg_proc WHERE oid = v_oid;
    IF v_depois.prosrc IS DISTINCT FROM replace(v_antes.prosrc, alvo.ancora, c_guarda || alvo.ancora) THEN
      RAISE EXCEPTION '%: o corpo gravado não é o vivo com a guarda', alvo.assinatura;
    END IF;
    IF v_depois.proacl::text IS DISTINCT FROM v_antes.proacl::text
       OR v_depois.prosecdef IS DISTINCT FROM v_antes.prosecdef
       OR v_depois.proconfig IS DISTINCT FROM v_antes.proconfig
       OR v_depois.proowner IS DISTINCT FROM v_antes.proowner THEN
      RAISE EXCEPTION '%: dono, ACL, security definer ou search_path mudou', alvo.assinatura;
    END IF;
  END LOOP;
END
$mig$;
