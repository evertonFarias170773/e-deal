-- 20261209c_utilizado_faturado_em_aberto
--
-- fn_analise_credito_cliente: o "utilizado" passa a ser SO o que o cliente
-- ainda deve em faturado (pedido do Everton, 09/12/2026, caso Zaffari 17610).
--
-- ANTES: soma de TODAS as cobrancas A_VENCER conferidas do cliente, de qualquer
-- tipo. O faturado pago nao sai de A_VENCER (o pagamento fica no titulo, em
-- public.boletos), entao o utilizado so crescia: Zaffari com 43 faturados pagos
-- somava R$ 684.279,30. A faturada ainda nao conferida nao contava.
--
-- AGORA, por cobranca faturada (E-FATURADO, FATURADO, EFATURADO) viva
-- (status fora de PAID, CANCELADO, CANCELADA, EXTORNADO, ESTORNADO, RECUSADO),
-- conferida ou nao:
--   - com titulo ativo (boletos nao CANCELADO, do id_pagamento dela, ou sem
--     id_pagamento no mesmo pedido = legado, como no Registro de recebiveis):
--     conta a soma dos titulos ativos NAO pagos (status PAID ou paid_at = pago);
--   - sem titulo ativo: conta o valor da cobranca.
-- E-Retrabalho, E-Amostra, E-Permuta, PIX, boleto e cartao nao entram.
--
-- Nao muda: limite cadastrado, saldo da carteira, qtd_pagamentos_atrasados
-- (boletos VENCIDO em aberto), atrasos, pedidos aprovados, colunas e ACL.
--
-- Travas: md5 do corpo vivo, cada trecho uma vez so, corpo gravado igual ao
-- replace do vivo, ACL / security definer / proconfig iguais.

do $mig$
declare
  v_oid oid := 'public.fn_analise_credito_cliente(bigint)'::regprocedure;
  v_src text;
  v_def text;
  v_novo_def text;
  v_acl_antes text;
  v_sec_antes boolean;
  v_cfg_antes text;
  t1_old text := 'coalesce(sum(v2.valor), 0::numeric) as utilizado';
  t1_new text := 'coalesce(sum(
        case
          when exists (
            select 1 from public.boletos b
             where b.id_int = v2.id_int
               and upper(btrim(coalesce(b.status, ''''))) <> ''CANCELADO''
               and (b.id_pagamento = v2.id_pagamento or nullif(btrim(b.id_pagamento), '''') is null)
          ) then (
            select coalesce(sum(b.valor), 0::numeric) from public.boletos b
             where b.id_int = v2.id_int
               and upper(btrim(coalesce(b.status, ''''))) <> ''CANCELADO''
               and (b.id_pagamento = v2.id_pagamento or nullif(btrim(b.id_pagamento), '''') is null)
               and upper(btrim(coalesce(b.status, ''''))) <> ''PAID''
               and b.paid_at is null
          )
          else coalesce(v2.valor, 0::numeric)
        end
      ), 0::numeric) as utilizado';
  t2_old text := 'and upper(coalesce(v2.status, '''')) = ''A_VENCER''' || chr(13) || chr(10)
              || '      and coalesce(v2.confirmado, false) = true';
  t2_new text := 'and upper(btrim(coalesce(v2.tipo_cobranca, ''''))) in (''E-FATURADO'', ''FATURADO'', ''EFATURADO'')' || chr(13) || chr(10)
              || '      and upper(btrim(coalesce(v2.status, ''''))) not in (''PAID'', ''CANCELADO'', ''CANCELADA'', ''EXTORNADO'', ''ESTORNADO'', ''RECUSADO'')';
  v_esperado text;
begin
  select p.prosrc, p.proacl::text, p.prosecdef, p.proconfig::text
    into v_src, v_acl_antes, v_sec_antes, v_cfg_antes
    from pg_proc p where p.oid = v_oid;

  if md5(v_src) <> '5c365dc781cafbce2bc782a9f13fb20b' then
    raise exception 'fn_analise_credito_cliente mudou: md5 %', md5(v_src);
  end if;
  if (length(v_src) - length(replace(v_src, t1_old, ''))) / length(t1_old) <> 1 then
    raise exception 'trecho 1 nao aparece exatamente uma vez';
  end if;
  if (length(v_src) - length(replace(v_src, t2_old, ''))) / length(t2_old) <> 1 then
    raise exception 'trecho 2 nao aparece exatamente uma vez';
  end if;

  v_esperado := replace(replace(v_src, t1_old, t1_new), t2_old, t2_new);

  v_def := pg_get_functiondef(v_oid);
  v_novo_def := replace(v_def, v_src, v_esperado);
  if v_novo_def = v_def then
    raise exception 'corpo nao encontrado na definicao';
  end if;
  execute v_novo_def;

  if (select p.prosrc from pg_proc p where p.oid = v_oid) <> v_esperado then
    raise exception 'corpo gravado diferente do esperado';
  end if;
  if (select p.proacl::text from pg_proc p where p.oid = v_oid) is distinct from v_acl_antes
     or (select p.prosecdef from pg_proc p where p.oid = v_oid) is distinct from v_sec_antes
     or (select p.proconfig::text from pg_proc p where p.oid = v_oid) is distinct from v_cfg_antes then
    raise exception 'ACL, security definer ou proconfig mudaram';
  end if;
end
$mig$;
