-- 20261217a_desconectar_todos_usuarios
-- Pedido do Everton (17/12/2026): o Super Admin desconecta todos os usuários do
-- Vibe e obriga todos a entrar de novo (Configurações -> Usuários e Perfis).
--
-- O QUE CRIA
--   1. public.sessoes_corte_atual (uma linha, id = 1): a hora de corte e a sessão
--      preservada (a de quem clicou). Toda aba logada lê esta linha (1 leitura
--      pela chave) e assina as mudanças pelo Realtime; sessão iniciada antes do
--      corte sai na hora para o login. Leitura: authenticated. Escrita: só a função.
--   2. public.usuarios_desconexao_historico: auditoria (quem, quando, quantas
--      sessões e quantos usuários). Leitura: só Super Admin. Escrita: só a função.
--   3. public.desconectar_todos_usuarios(...): numa transação, grava a auditoria,
--      move o corte e apaga as sessões do Auth (auth.sessions; os refresh tokens
--      caem junto pela FK ON DELETE CASCADE), menos a sessão preservada.
--      EXECUTE só para service_role (a rota confere o Super Admin antes).
--
-- O QUE NÃO MEXE
--   Login, senha provisória, perfis e permissões. Agentes de impressão, n8n,
--   portal e rotas de parceiros entram com chave (anon/service), sem sessão de
--   usuário no Auth: a função não os alcança.
--
-- ROLLBACK
--   ALTER PUBLICATION supabase_realtime DROP TABLE public.sessoes_corte_atual;
--   DROP FUNCTION public.desconectar_todos_usuarios(uuid, text, text, uuid);
--   DROP TABLE public.usuarios_desconexao_historico;
--   DROP TABLE public.sessoes_corte_atual;

CREATE TABLE public.sessoes_corte_atual (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  corte_em timestamptz,
  sessao_preservada uuid,
  atualizado_em timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.sessoes_corte_atual (id, corte_em, sessao_preservada) VALUES (1, NULL, NULL);

ALTER TABLE public.sessoes_corte_atual ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.sessoes_corte_atual FROM anon, authenticated;
GRANT SELECT ON public.sessoes_corte_atual TO authenticated;
CREATE POLICY sessoes_corte_atual_leitura ON public.sessoes_corte_atual
  FOR SELECT TO authenticated USING (true);

CREATE TABLE public.usuarios_desconexao_historico (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  executada_em timestamptz NOT NULL DEFAULT now(),
  autor_uid uuid NOT NULL,
  autor_email text,
  autor_nome text,
  sessao_preservada uuid,
  sessoes_encerradas integer NOT NULL,
  usuarios_afetados integer NOT NULL
);
CREATE INDEX usuarios_desconexao_historico_executada_em_idx
  ON public.usuarios_desconexao_historico (executada_em DESC);

ALTER TABLE public.usuarios_desconexao_historico ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.usuarios_desconexao_historico FROM anon, authenticated;
GRANT SELECT ON public.usuarios_desconexao_historico TO authenticated;
CREATE POLICY usuarios_desconexao_historico_leitura ON public.usuarios_desconexao_historico
  FOR SELECT TO authenticated USING (public.usuario_eh_super_administrador());

CREATE FUNCTION public.desconectar_todos_usuarios(
  p_autor_uid uuid,
  p_autor_email text,
  p_autor_nome text,
  p_sessao_preservada uuid
)
RETURNS TABLE (historico_id bigint, corte_em timestamptz, sessoes_encerradas integer, usuarios_afetados integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_agora timestamptz := now();
  v_sessoes integer;
  v_usuarios integer;
  v_id bigint;
BEGIN
  IF p_autor_uid IS NULL THEN
    RAISE EXCEPTION 'autor obrigatorio';
  END IF;

  WITH apagadas AS (
    DELETE FROM auth.sessions s
     WHERE p_sessao_preservada IS NULL OR s.id <> p_sessao_preservada
    RETURNING s.user_id
  )
  SELECT count(*)::integer, count(DISTINCT user_id)::integer INTO v_sessoes, v_usuarios FROM apagadas;

  UPDATE public.sessoes_corte_atual
     SET corte_em = v_agora, sessao_preservada = p_sessao_preservada, atualizado_em = v_agora
   WHERE id = 1;

  INSERT INTO public.usuarios_desconexao_historico
    (executada_em, autor_uid, autor_email, autor_nome, sessao_preservada, sessoes_encerradas, usuarios_afetados)
  VALUES (v_agora, p_autor_uid, p_autor_email, p_autor_nome, p_sessao_preservada, v_sessoes, v_usuarios)
  RETURNING id INTO v_id;

  RETURN QUERY SELECT v_id, v_agora, v_sessoes, v_usuarios;
END;
$$;

REVOKE ALL ON FUNCTION public.desconectar_todos_usuarios(uuid, text, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.desconectar_todos_usuarios(uuid, text, text, uuid) TO service_role;

ALTER PUBLICATION supabase_realtime ADD TABLE public.sessoes_corte_atual;
