-- 20261222g_chamados_relato
-- O agente de "Reportar problema" deixa de montar bloco para a sessao da IDE e passa
-- a entregar um RELATO (pedido do Everton, 22/12/2026).
--
-- O QUE MUDA
--   1. chamados: colunas novas tipo (ERRO ou MELHORIA), relato (as partes do relato) e
--      atualizado_em (ultima vez em que algo foi juntado). sessao deixa de ser obrigatoria.
--   2. Funcao nova chamados_juntar_relato: junta em relato ABERTO, do proprio autor ou
--      pelo gestor. Nunca em chamado do formato antigo (tipo nulo) nem em resolvido.
--   3. chamados_fechar_turno: grava as colunas novas e, quando vem juntar_em, junta em
--      vez de criar. O que o codigo atual manda continua valendo igual.
--   4. chamados__criar_tarefa: a tarefa diz o tipo e so diz a sessao se houver.
--
-- O QUE NAO MEXE
--   Nenhum chamado ja registrado, nenhuma tarefa, politica, permissao de coluna ou gatilho.
--
-- ORDEM: aplicar ANTES de publicar o codigo, que le chamados.tipo.
--
-- ROLLBACK: publicar antes o codigo anterior; recriar chamados_fechar_turno como na
--   20261222c e chamados__criar_tarefa como na 20261222d; depois:
--   DROP FUNCTION public.chamados_juntar_relato(bigint, jsonb);
--   ALTER TABLE public.chamados DROP CONSTRAINT chamados_formato_check;
--   UPDATE public.chamados SET sessao = 'Relato' WHERE sessao IS NULL;
--   ALTER TABLE public.chamados ALTER COLUMN sessao SET NOT NULL;
--   ALTER TABLE public.chamados DROP COLUMN tipo, DROP COLUMN relato, DROP COLUMN atualizado_em;

SET LOCAL lock_timeout = '5s';

ALTER TABLE public.chamados
  ALTER COLUMN sessao DROP NOT NULL,
  ADD COLUMN tipo text CHECK (tipo IN ('ERRO', 'MELHORIA')),
  ADD COLUMN relato jsonb,
  ADD COLUMN atualizado_em timestamptz,
  -- Formato antigo tem sessao; formato novo tem tipo e relato.
  ADD CONSTRAINT chamados_formato_check CHECK (
    (tipo IS NULL AND relato IS NULL AND sessao IS NOT NULL) OR (tipo IS NOT NULL AND relato IS NOT NULL)
  );
COMMENT ON COLUMN public.chamados.tipo IS 'ERRO ou MELHORIA. Nulo: chamado do formato antigo, anterior a 20261222g, que nunca recebe acrescimo.';

-- 1. Junta num relato aberto ----------------------------------------------------
-- SECURITY DEFINER porque authenticated so tem UPDATE (status). A regra esta no WHERE.
CREATE FUNCTION public.chamados_juntar_relato(p_id bigint, p_chamado jsonb)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_papel text := public.chamados_meu_acesso();
BEGIN
  UPDATE public.chamados c
     SET titulo            = p_chamado ->> 'titulo',
         tipo              = p_chamado ->> 'tipo',
         urgencia          = p_chamado ->> 'urgencia',
         cliente_esperando = p_chamado ->> 'cliente_esperando',
         pedidos           = ARRAY(SELECT jsonb_array_elements_text(p_chamado -> 'pedidos')),
         cobrancas         = ARRAY(SELECT jsonb_array_elements_text(p_chamado -> 'cobrancas')),
         notas             = ARRAY(SELECT jsonb_array_elements_text(p_chamado -> 'notas')),
         nao_conferidos    = ARRAY(SELECT jsonb_array_elements_text(p_chamado -> 'nao_conferidos')),
         errado            = p_chamado ->> 'errado',
         esperado          = p_chamado ->> 'esperado',
         dados_lidos       = p_chamado -> 'dados_lidos',
         relato            = p_chamado -> 'relato',
         texto_pronto      = p_chamado ->> 'texto_pronto',
         atualizado_em     = now()
   WHERE c.id = p_id
     AND c.tipo IS NOT NULL
     AND c.status <> 'RESOLVIDO'
     -- Ninguem juntou nada desde que o servidor leu o relato.
     AND c.atualizado_em IS NOT DISTINCT FROM (p_chamado ->> 'base')::timestamptz
     AND (v_papel = 'GESTOR' OR (v_papel IS NOT NULL AND c.criado_por_user_id = auth.uid()));
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Relato % nao esta aberto para juntar.', p_id USING ERRCODE = '42501';
  END IF;
  RETURN p_id;
END;
$$;
REVOKE ALL ON FUNCTION public.chamados_juntar_relato(bigint, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.chamados_juntar_relato(bigint, jsonb) TO authenticated;

-- 2. Fecha o turno: igual a 20261222c, mais as colunas novas e o juntar_em ---------
CREATE OR REPLACE FUNCTION public.chamados_fechar_turno(p_conversa bigint, p_mensagens jsonb, p_chamados jsonb, p_uso jsonb)
RETURNS SETOF bigint
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  UPDATE public.chamados_conversas
     SET processando_desde     = NULL,
         atualizado_em         = now(),
         tokens_entrada        = tokens_entrada        + coalesce((p_uso ->> 'entrada')::bigint, 0),
         tokens_saida          = tokens_saida          + coalesce((p_uso ->> 'saida')::bigint, 0),
         tokens_cache_lidos    = tokens_cache_lidos    + coalesce((p_uso ->> 'cache_lidos')::bigint, 0),
         tokens_cache_gravados = tokens_cache_gravados + coalesce((p_uso ->> 'cache_gravados')::bigint, 0),
         custo_usd = CASE WHEN p_uso ->> 'custo_usd' IS NULL THEN custo_usd
                          ELSE coalesce(custo_usd, 0) + (p_uso ->> 'custo_usd')::numeric END
   WHERE id = p_conversa AND user_id = auth.uid();
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Conversa nao encontrada ou sem acesso.' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.chamados_mensagens (conversa_id, origem, papel_api, texto, conteudo)
  SELECT p_conversa, m.v ->> 'origem', m.v ->> 'papel_api', m.v ->> 'texto', m.v ->> 'conteudo'
    FROM jsonb_array_elements(coalesce(p_mensagens, '[]'::jsonb)) WITH ORDINALITY AS m(v, ordem)
   ORDER BY m.ordem;

  RETURN QUERY
  SELECT public.chamados_juntar_relato((c.v ->> 'juntar_em')::bigint, c.v)
    FROM jsonb_array_elements(coalesce(p_chamados, '[]'::jsonb)) WITH ORDINALITY AS c(v, ordem)
   WHERE c.v ->> 'juntar_em' IS NOT NULL
   ORDER BY c.ordem;

  RETURN QUERY
  INSERT INTO public.chamados (conversa_id, criado_por_nome, sessao, titulo, urgencia, cliente_esperando, pedidos,
                               cobrancas, notas, nao_conferidos, errado, esperado, dados_lidos, texto_pronto, tipo, relato)
  SELECT p_conversa, c.v ->> 'criado_por_nome', c.v ->> 'sessao', c.v ->> 'titulo', c.v ->> 'urgencia', c.v ->> 'cliente_esperando',
         ARRAY(SELECT jsonb_array_elements_text(c.v -> 'pedidos')),
         ARRAY(SELECT jsonb_array_elements_text(c.v -> 'cobrancas')),
         ARRAY(SELECT jsonb_array_elements_text(c.v -> 'notas')),
         ARRAY(SELECT jsonb_array_elements_text(c.v -> 'nao_conferidos')),
         c.v ->> 'errado', c.v ->> 'esperado', c.v -> 'dados_lidos', c.v ->> 'texto_pronto', c.v ->> 'tipo', c.v -> 'relato'
    FROM jsonb_array_elements(coalesce(p_chamados, '[]'::jsonb)) WITH ORDINALITY AS c(v, ordem)
   WHERE c.v ->> 'juntar_em' IS NULL
   ORDER BY c.ordem
  RETURNING id;
END;
$$;

-- 3. A tarefa: igual a 20261222d, trocando a linha da sessao ------------------------
CREATE OR REPLACE FUNCTION public.chamados__criar_tarefa(c public.chamados, p_reaberto boolean)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  RETURN public.tarefas_equipe_criar(
    p_tipo          => 'TAREFA',
    p_titulo        => c.titulo,
    p_descricao     => concat_ws(E'\n',
                         'Chamado nº ' || c.id || ', de Reportar problema.',
                         CASE WHEN p_reaberto THEN 'O chamado foi reaberto.' END,
                         'Sessão responsável: ' || c.sessao,
                         'Tipo: ' || CASE c.tipo WHEN 'ERRO' THEN 'erro' WHEN 'MELHORIA' THEN 'melhoria' END,
                         'Urgência: ' || CASE c.urgencia WHEN 'ALTA' THEN 'alta' WHEN 'MEDIA' THEN 'média' ELSE 'baixa' END,
                         'Relatado por: ' || coalesce(nullif(btrim(c.criado_por_nome), ''), 'não informado')),
    p_prioridade    => CASE WHEN c.urgencia = 'ALTA' THEN 'ALTA' ELSE 'NORMAL' END,
    p_destinatarios => ARRAY(SELECT a.user_id FROM public.chamados_acesso a
                              WHERE a.papel = 'GESTOR' AND public.tarefas_equipe__eh_da_equipe(a.user_id)),
    p_para_todos    => false,
    -- O primeiro pedido citado que existe mesmo.
    p_id_int        => (SELECT p.id_int
                          FROM unnest(c.pedidos) WITH ORDINALITY AS n(numero, ordem)
                          JOIN public.propostas p
                            ON p.id_int = CASE WHEN n.numero ~ '^[0-9]{1,15}$' THEN n.numero::bigint END
                         ORDER BY n.ordem LIMIT 1),
    p_id_cliente    => NULL,
    p_data_limite   => NULL);
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'chamado %: tarefa nao criada: % (%)', c.id, SQLERRM, SQLSTATE;
  RETURN NULL;
END;
$$;

NOTIFY pgrst, 'reload schema';
