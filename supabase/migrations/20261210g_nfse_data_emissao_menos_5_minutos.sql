-- 20261210g - NFS-e: data de emissao e competencia 5 minutos antes de agora
-- Aplicada em producao em 10/12/2026 (versao 20261210173845), autorizacao do Everton.
--
-- Por que: NFS-26331-001 (Biro, producao) foi recusada pelo Sistema Nacional com E0008
-- "A data de emissao da DPS nao pode ser posterior a data do seu processamento". A
-- fn_montar_payload_nfse gravava data_emissao = now() (Sao Paulo, "-03:00") no mesmo segundo
-- do envio (enviado 2026-12-10T12:39:03-03:00; Focus recebeu 15:39:04 UTC); com o relogio do
-- nacional um pouco atras, o dhEmi fica "no futuro". Em 18/11 o mesmo padrao autorizava.
--
-- O que muda: so as 2 ocorrencias de now() da funcao (as unicas), emissao e competencia,
-- passam a sair do mesmo instante now() - 5 minutos (a competencia nunca passa do dia da
-- emissao perto da meia-noite). Vale para todas as empresas (Ideal e Biro) e os dois ambientes.
-- O create or replace sai do proprio texto da funcao: SECURITY DEFINER, search_path e grants
-- ficam iguais. Trava: md5 da definicao antes.
--
-- Prova (10/12/2026): md5 antes 4d753fc70243744f8ec77272f82f2012, depois
-- f71e046ec753022d3a053c15df04f87f; trocando de volta as duas ocorrencias da 4d753fc7 (diff so
-- nelas); ACL {postgres=X, authenticated=X, service_role=X} igual antes e depois; payload do
-- NFS-26331-001 montado as 14:39:27 (SP) -> data_emissao 2026-12-10T14:34:27-03:00,
-- data_competencia 2026-12-10. Nenhuma nota reenviada.
do $$
declare
  v_def text := pg_get_functiondef('public.fn_montar_payload_nfse(text)'::regprocedure);
  v_novo text;
begin
  if md5(v_def) <> '4d753fc70243744f8ec77272f82f2012' then
    raise exception 'fn_montar_payload_nfse mudou desde a leitura (md5 %); parar', md5(v_def);
  end if;
  v_novo := replace(v_def,
    'now() at time zone ''America/Sao_Paulo''',
    '(now() - interval ''5 minutes'') at time zone ''America/Sao_Paulo''');
  if (length(v_novo) - length(v_def)) <> 2 * (length('(now() - interval ''5 minutes'')') - length('now()')) then
    raise exception 'troca inesperada; parar';
  end if;
  execute v_novo;
end $$;

-- DESFAZER (volta as 2 ocorrencias para now() puro; confere o md5 original):
-- do $$
-- declare
--   v_def text := pg_get_functiondef('public.fn_montar_payload_nfse(text)'::regprocedure);
--   v_velho text;
-- begin
--   v_velho := replace(v_def,
--     '(now() - interval ''5 minutes'') at time zone ''America/Sao_Paulo''',
--     'now() at time zone ''America/Sao_Paulo''');
--   if md5(v_velho) <> '4d753fc70243744f8ec77272f82f2012' then
--     raise exception 'desfazer nao reproduz a definicao original (md5 %); parar', md5(v_velho);
--   end if;
--   execute v_velho;
-- end $$;
