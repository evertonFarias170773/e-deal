-- NF-e: desconto geral repartido entre os itens (caso 26355, rejeicao 537)
--
-- APLICADA em producao em 22/12/2026, com autorizacao nominal do Everton.
--
-- CAUSA
--   `fn_montar_payload_nfe` manda `valor_desconto` no total da nota e nenhum
--   desconto nos itens. A SEFAZ exige total = soma dos itens (rejeicao 537).
--
-- O QUE MUDA, so no bloco dos itens
--   Nota com desconto: cada item ganha `valor_desconto`, na proporcao do
--   valor bruto, em centavos (arredonda para baixo); a sobra vai no item de
--   maior valor. A soma e sempre igual ao desconto da nota. Item cuja parte
--   e zero nao leva a chave.
--   Nota sem desconto: nenhuma chave nova, corpo igual ao de hoje.
--   Totais, frete, impostos, pagamentos e duplicatas: nada muda.
--   Nenhum dado gravado e alterado.
--
-- TRAVAS (qualquer uma aborta tudo): md5 do corpo atual; cada marcador uma
-- vez; desfazer a troca devolve o corpo original; ACL igual; md5 do corpo novo.

do $migracao$
declare
  v_oid oid := 'public.fn_montar_payload_nfe(text)'::regprocedure;
  crlf constant text := chr(13) || chr(10);
  v_def text; v_src text; v_novo_src text; v_acl_antes text; v_acl_depois text;
  a1 text; b1 text; a2 text; b2 text; a3 text; b3 text;
begin
  select pg_get_functiondef(p.oid), p.prosrc, p.proacl::text
    into v_def, v_src, v_acl_antes from pg_proc p where p.oid = v_oid;

  if md5(v_src) <> '6065f978398a9acca2d8238d18978205' then
    raise exception 'fn_montar_payload_nfe mudou (md5 %). Abortado.', md5(v_src);
  end if;

  -- 1) a chave no item, so quando ha desconto
  a1 := '''cofins_situacao_tributaria'', item.cofins_situacao_tributaria' || crlf || '              )' || crlf;
  b1 := a1
     || '              -- 22/12/2026 (caso 26355, rejeicao 537): parte do desconto geral.' || crlf
     || '              || case when item.desconto_centavos > 0' || crlf
     || '                   then jsonb_build_object(''valor_desconto'', to_char(item.desconto_centavos / 100.0, ''FM9999999990.00''))' || crlf
     || '                   else ''{}''::jsonb end' || crlf;

  -- 2) a coluna no select dos itens
  a2 := 'nfi.cofins_situacao_tributaria' || crlf;
  b2 := 'nfi.cofins_situacao_tributaria,' || crlf || '                nfi.desconto_centavos' || crlf;

  -- 3) a reparticao: proporcao do valor, centavos para baixo, sobra no maior
  a3 := '              from public.notas_fiscais_itens nfi' || crlf;
  b3 := '              from (' || crlf
     || '                select r.*,' || crlf
     || '                       r.cota + case when r.ordem = 1 then r.total_centavos - sum(r.cota) over () else 0 end as desconto_centavos' || crlf
     || '                from (' || crlf
     || '                  select i.*,' || crlf
     || '                         round(coalesce(nf.valor_desconto, 0) * 100) as total_centavos,' || crlf
     || '                         coalesce(floor(round(coalesce(nf.valor_desconto, 0) * 100) * i.valor_bruto' || crlf
     || '                           / nullif(sum(i.valor_bruto) over (), 0)), 0) as cota,' || crlf
     || '                         row_number() over (order by i.valor_bruto desc, i.numero_item, i.id) as ordem' || crlf
     || '                  from public.notas_fiscais_itens i' || crlf
     || '                  where i.ref = nf.ref' || crlf
     || '                    and coalesce(i.ativo, true) = true' || crlf
     || '                ) r' || crlf
     || '              ) nfi' || crlf;

  if (length(v_src) - length(replace(v_src, a1, ''))) / length(a1) <> 1
     or (length(v_src) - length(replace(v_src, a2, ''))) / length(a2) <> 1
     or (length(v_src) - length(replace(v_src, a3, ''))) / length(a3) <> 1 then
    raise exception 'Marcadores nao aparecem uma vez cada. Abortado.';
  end if;

  execute replace(replace(replace(v_def, a1, b1), a2, b2), a3, b3);

  select p.prosrc, p.proacl::text into v_novo_src, v_acl_depois from pg_proc p where p.oid = v_oid;

  if md5(replace(replace(replace(v_novo_src, b3, a3), b2, a2), b1, a1)) <> md5(v_src) then
    raise exception 'O corpo novo difere alem do bloco dos itens. Abortado.';
  end if;
  if v_acl_depois is distinct from v_acl_antes then
    raise exception 'ACL mudou: % -> %. Abortado.', v_acl_antes, v_acl_depois;
  end if;
  if md5(v_novo_src) <> 'd7baf430f24d1c1e38016e33d4c4adb4' then
    raise exception 'md5 do corpo novo % diferente do esperado. Abortado.', md5(v_novo_src);
  end if;
end
$migracao$;

-- ROLLBACK: mesmo bloco ao contrario (b1->a1, b2->a2, b3->a3); o corpo volta a
-- 6065f978398a9acca2d8238d18978205.
