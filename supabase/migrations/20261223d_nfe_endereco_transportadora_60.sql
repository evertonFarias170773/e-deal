-- NF-e: endereco da transportadora nunca passa de 60 caracteres (caso 26790)
--
-- APLICADA em producao em 23/12/2026, com autorizacao nominal do Everton.
--
-- CAUSA
--   O layout da NF-e aceita 60 caracteres no endereco da transportadora
--   (`xEnder`), e `fn_montar_payload_nfe` mandava rua, numero e complemento
--   inteiros. O cadastro da Azul (70362), que vem da Receita, passou a 121 e a
--   nota parava na conferencia. Cadastro de CNPJ nao se edita.
--
-- O QUE MUDA
--   Funcao nova `fn_nfe_endereco_transportador`: limpa espacos repetidos; acima
--   de 60, tira o complemento; se ainda passar, abrevia (Avenida -> Av); so
--   entao corta a rua, sem partir palavra e mantendo o numero. O bairro nunca
--   fez parte deste campo.
--   `fn_montar_payload_nfe`: so `endereco_transportador` passa a usar a funcao.
--   Vale para venda, remessa e devolucao, na conferencia e no envio.
--   Endereco de ate 60 sai igual. Nenhum dado gravado e alterado; o cadastro e
--   os limites do destinatario nao mudam.
--
-- TRAVAS (qualquer uma aborta tudo): md5 do corpo atual; trecho uma vez;
-- desfazer a troca devolve o corpo original; ACL igual; md5 do corpo novo.

create function public.fn_nfe_endereco_transportador(p_endereco text, p_numero text, p_complemento text)
returns text
language plpgsql
immutable
set search_path = ''
as $funcao$
declare
  c_limite constant integer := 60;
  v_completo text := nullif(btrim(regexp_replace(concat_ws(', ', p_endereco, p_numero, p_complemento), '\s+', ' ', 'g')), '');
  v_rua text := btrim(regexp_replace(coalesce(p_endereco, ''), '\s+', ' ', 'g'), ' ,');
  v_numero text := btrim(regexp_replace(coalesce(p_numero, ''), '\s+', ' ', 'g'), ' ,');
  v_sufixo text;
  v_espaco integer;
  v_abreviaturas constant text[][] := array[
    ['avenida','Av'], ['rodovia','Rod'], ['travessa','Tv'], ['estrada','Estr'], ['alameda','Al'],
    ['praca','Pc'], ['praça','Pc'], ['doutora','Dra'], ['doutor','Dr'], ['professora','Profa'],
    ['professor','Prof'], ['engenheiro','Eng'], ['presidente','Pres'], ['governador','Gov'],
    ['senador','Sen'], ['deputado','Dep'], ['vereador','Ver'], ['prefeito','Pref'],
    ['desembargador','Des'], ['comendador','Com'], ['brigadeiro','Brig'], ['marechal','Mal'],
    ['general','Gal'], ['coronel','Cel'], ['capitao','Cap'], ['capitão','Cap']
  ];
begin
  if v_completo is null or char_length(v_completo) <= c_limite then
    return v_completo;
  end if;

  -- Sem rua no cadastro: resta encurtar o texto todo.
  if v_rua = '' then
    v_rua := btrim(v_completo, ' ,');
    v_numero := '';
  end if;
  v_sufixo := case when v_numero = '' then '' else ', ' || v_numero end;

  -- 1. Sem o complemento.
  if char_length(v_rua || v_sufixo) <= c_limite then
    return v_rua || v_sufixo;
  end if;

  -- 2. Abrevia.
  for i in 1 .. array_length(v_abreviaturas, 1) loop
    v_rua := regexp_replace(v_rua, '\m' || v_abreviaturas[i][1] || '\M', v_abreviaturas[i][2], 'gi');
  end loop;
  if char_length(v_rua || v_sufixo) <= c_limite then
    return v_rua || v_sufixo;
  end if;

  -- 3. Corta a rua sem partir palavra e mantem o numero. Numero descabido
  --    (mais de 28 caracteres) entra no corte junto com a rua.
  if char_length(v_sufixo) > 30 then
    v_rua := v_rua || v_sufixo;
    v_sufixo := '';
  end if;
  v_espaco := c_limite - char_length(v_sufixo);
  if substr(v_rua, v_espaco + 1, 1) <> ' ' then
    v_rua := regexp_replace(left(v_rua, v_espaco), '\s+\S*$', '');
  end if;
  return rtrim(left(v_rua, v_espaco), ' ,-') || v_sufixo;
end
$funcao$;

comment on function public.fn_nfe_endereco_transportador(text, text, text) is
  'Endereco da transportadora como sai na NF-e, em ate 60 caracteres. Usada so por fn_montar_payload_nfe.';

-- Quem chama e `fn_montar_payload_nfe` (security definer, dona postgres).
revoke all on function public.fn_nfe_endereco_transportador(text, text, text) from public, anon, authenticated;

do $migracao$
declare
  v_oid oid := 'public.fn_montar_payload_nfe(text)'::regprocedure;
  crlf constant text := chr(13) || chr(10);
  v_def text; v_src text; v_novo_src text; v_acl_antes text; v_acl_depois text;
  a1 text; b1 text;
begin
  select pg_get_functiondef(p.oid), p.prosrc, p.proacl::text
    into v_def, v_src, v_acl_antes from pg_proc p where p.oid = v_oid;

  if md5(v_src) <> 'd7baf430f24d1c1e38016e33d4c4adb4' then
    raise exception 'fn_montar_payload_nfe mudou (md5 %). Abortado.', md5(v_src);
  end if;

  a1 := '              nullif(' || crlf
     || '                trim(' || crlf
     || '                  concat_ws(' || crlf
     || '                    '', '',' || crlf
     || '                    et.endereco,' || crlf
     || '                    et.numero,' || crlf
     || '                    et.complemento' || crlf
     || '                  )' || crlf
     || '                ),' || crlf
     || '                ''''' || crlf
     || '              )' || crlf;
  b1 := '              public.fn_nfe_endereco_transportador(et.endereco, et.numero, et.complemento)' || crlf;

  if (length(v_src) - length(replace(v_src, a1, ''))) / length(a1) <> 1 then
    raise exception 'O trecho do endereco nao aparece uma vez. Abortado.';
  end if;

  execute replace(v_def, a1, b1);

  select p.prosrc, p.proacl::text into v_novo_src, v_acl_depois from pg_proc p where p.oid = v_oid;

  if md5(replace(v_novo_src, b1, a1)) <> md5(v_src) then
    raise exception 'O corpo novo difere alem do endereco da transportadora. Abortado.';
  end if;
  if v_acl_depois is distinct from v_acl_antes then
    raise exception 'ACL mudou: % -> %. Abortado.', v_acl_antes, v_acl_depois;
  end if;
  if md5(v_novo_src) <> '84773daada3ad065515953ad5825758d' then
    raise exception 'md5 do corpo novo % diferente do esperado. Abortado.', md5(v_novo_src);
  end if;
end
$migracao$;

-- ROLLBACK: o mesmo bloco `do` ao contrario (b1 -> a1); o corpo volta a
-- d7baf430f24d1c1e38016e33d4c4adb4. Depois:
--   drop function public.fn_nfe_endereco_transportador(text, text, text);
