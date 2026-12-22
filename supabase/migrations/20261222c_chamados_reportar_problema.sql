-- 20261222c_chamados_reportar_problema
-- Aba "Reportar problema" (pedido do Everton, 22/12/2026).
-- Design: docs/superpowers/specs/2026-12-22-reportar-problema-design.md
--
-- O QUE CRIA
--   1. public.chamados_acesso: quem usa a aba (USUARIO) e quem tambem ve a lista
--      de chamados (GESTOR). Nasce so com o Everton. Sem politica de escrita:
--      incluir pessoa e decisao do dono, por SQL.
--   2. public.chamados_conversas, chamados_mensagens, chamados_anexos, chamados.
--   3. Bucket privado chamados-anexos (prints), sem politica em storage.objects:
--      so a service role, dentro das rotas /api/chamados.
--   4. Funcoes: chamados_meu_acesso(), chamados_travar_conversa(), chamados_fechar_turno()
--      e o gatilho que carimba a mudanca de status.
--
-- REGRA DE ACESSO
--   Super Administrador E estar em chamados_acesso. Os Super Admins sao 5; so a
--   lista separa quem usa. Administrador comum nao entra.
--
-- O QUE NAO MEXE
--   Nenhuma tabela, politica ou funcao que ja existe.
--
-- ROLLBACK (apaga conversas e chamados; o bucket precisa estar vazio)
--   DROP FUNCTION public.chamados_fechar_turno(bigint, jsonb, jsonb, jsonb);
--   DROP FUNCTION public.chamados_travar_conversa(bigint);
--   DROP TABLE public.chamados, public.chamados_anexos, public.chamados_mensagens, public.chamados_conversas;
--   DROP FUNCTION public.chamados__carimba_status();
--   DROP FUNCTION public.chamados_meu_acesso();
--   DROP TABLE public.chamados_acesso;
--   DELETE FROM storage.buckets WHERE id = 'chamados-anexos';

-- 1. Quem acessa ------------------------------------------------------------
CREATE TABLE public.chamados_acesso (
  user_id   uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  papel     text NOT NULL CHECK (papel IN ('USUARIO', 'GESTOR')),
  criado_em timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.chamados_acesso ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.chamados_acesso FROM anon, authenticated;

-- Everton Farias
INSERT INTO public.chamados_acesso (user_id, papel) VALUES ('97f2cc7b-b0b7-4cda-bf43-93d7d2235d7c', 'GESTOR');

-- Papel de quem chama, ou NULL. SECURITY DEFINER: a tabela nao e lida direto por ninguem.
CREATE FUNCTION public.chamados_meu_acesso()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT a.papel
    FROM public.chamados_acesso a
   WHERE a.user_id = auth.uid()
     AND public.usuario_eh_super_administrador();
$$;
REVOKE ALL ON FUNCTION public.chamados_meu_acesso() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.chamados_meu_acesso() TO authenticated, service_role;

-- 2. Tabelas ----------------------------------------------------------------
CREATE TABLE public.chamados_conversas (
  id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id             uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id),
  titulo              text NOT NULL CHECK (char_length(titulo) BETWEEN 1 AND 200),
  -- Prompt, ferramentas e modelo desta conversa, em JSON. TEXTO de proposito: a
  -- API recusa o historico se um byte disso mudar, e jsonb reordena as chaves.
  congelado           text NOT NULL,
  modelo              text NOT NULL,
  processando_desde   timestamptz,
  tokens_entrada      bigint NOT NULL DEFAULT 0,
  tokens_saida        bigint NOT NULL DEFAULT 0,
  tokens_cache_lidos  bigint NOT NULL DEFAULT 0,
  tokens_cache_gravados bigint NOT NULL DEFAULT 0,
  custo_usd           numeric(12, 6),
  created_at          timestamptz NOT NULL DEFAULT now(),
  atualizado_em       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX chamados_conversas_user_idx ON public.chamados_conversas (user_id, atualizado_em DESC);

CREATE TABLE public.chamados_mensagens (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  conversa_id bigint NOT NULL REFERENCES public.chamados_conversas(id) ON DELETE CASCADE,
  -- PESSOA e IA aparecem na tela; FERRAMENTA e o passo interno (consulta e resultado).
  origem      text NOT NULL CHECK (origem IN ('PESSOA', 'IA', 'FERRAMENTA')),
  papel_api   text NOT NULL CHECK (papel_api IN ('user', 'assistant')),
  texto       text,
  -- Conteudo exato enviado a API, em JSON. TEXTO pelo mesmo motivo de `congelado`.
  conteudo    text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX chamados_mensagens_conversa_idx ON public.chamados_mensagens (conversa_id, id);

CREATE TABLE public.chamados_anexos (
  id            uuid PRIMARY KEY,
  conversa_id   bigint NOT NULL REFERENCES public.chamados_conversas(id) ON DELETE CASCADE,
  mensagem_id   bigint NOT NULL REFERENCES public.chamados_mensagens(id) ON DELETE CASCADE,
  caminho       text NOT NULL UNIQUE,
  tipo_mime     text NOT NULL CHECK (tipo_mime IN ('image/png', 'image/jpeg', 'image/webp')),
  tamanho_bytes integer NOT NULL CHECK (tamanho_bytes BETWEEN 1 AND 1048576),
  created_at    timestamptz NOT NULL DEFAULT now(),
  CHECK (caminho LIKE 'conversa/' || conversa_id::text || '/%')
);
CREATE INDEX chamados_anexos_conversa_idx ON public.chamados_anexos (conversa_id);
CREATE INDEX chamados_anexos_mensagem_idx ON public.chamados_anexos (mensagem_id);

CREATE TABLE public.chamados (
  id                 bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  conversa_id        bigint NOT NULL REFERENCES public.chamados_conversas(id),
  criado_por_user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id),
  criado_por_nome    text,
  sessao             text NOT NULL CHECK (char_length(sessao) BETWEEN 1 AND 60),
  titulo             text NOT NULL CHECK (char_length(titulo) BETWEEN 1 AND 200),
  urgencia           text NOT NULL CHECK (urgencia IN ('ALTA', 'MEDIA', 'BAIXA')),
  cliente_esperando  text NOT NULL CHECK (cliente_esperando IN ('SIM', 'NAO', 'NAO_INFORMADO')),
  pedidos            text[] NOT NULL DEFAULT '{}',
  cobrancas          text[] NOT NULL DEFAULT '{}',
  notas              text[] NOT NULL DEFAULT '{}',
  nao_conferidos     text[] NOT NULL DEFAULT '{}',
  errado             text NOT NULL,
  esperado           text NOT NULL,
  dados_lidos        jsonb NOT NULL DEFAULT '[]'::jsonb,
  texto_pronto       text NOT NULL,
  status             text NOT NULL DEFAULT 'NOVO' CHECK (status IN ('NOVO', 'EM_ANDAMENTO', 'RESOLVIDO')),
  status_em          timestamptz NOT NULL DEFAULT now(),
  status_por_user_id uuid REFERENCES auth.users(id),
  created_at         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX chamados_status_idx ON public.chamados (status, created_at DESC);
CREATE INDEX chamados_conversa_idx ON public.chamados (conversa_id);

CREATE FUNCTION public.chamados__carimba_status()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    NEW.status_em := now();
    NEW.status_por_user_id := auth.uid();
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.chamados__carimba_status() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER chamados_carimba_status BEFORE UPDATE ON public.chamados
  FOR EACH ROW EXECUTE FUNCTION public.chamados__carimba_status();

-- 3. RLS --------------------------------------------------------------------
-- Dono da conversa le e escreve a propria; o gestor le todas. Ninguem apaga.
ALTER TABLE public.chamados_conversas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chamados_mensagens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chamados_anexos    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chamados           ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.chamados_conversas, public.chamados_mensagens, public.chamados_anexos, public.chamados
  FROM anon, authenticated;
GRANT SELECT, INSERT ON public.chamados_conversas, public.chamados_mensagens, public.chamados_anexos, public.chamados
  TO authenticated;
GRANT UPDATE (processando_desde, tokens_entrada, tokens_saida, tokens_cache_lidos, tokens_cache_gravados, custo_usd, atualizado_em)
  ON public.chamados_conversas TO authenticated;
GRANT UPDATE (status) ON public.chamados TO authenticated;

CREATE POLICY chamados_conversas_leitura ON public.chamados_conversas FOR SELECT TO authenticated
  USING ((SELECT public.chamados_meu_acesso()) = 'GESTOR'
      OR (user_id = (SELECT auth.uid()) AND (SELECT public.chamados_meu_acesso()) IS NOT NULL));
CREATE POLICY chamados_conversas_cria ON public.chamados_conversas FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()) AND (SELECT public.chamados_meu_acesso()) IS NOT NULL);
CREATE POLICY chamados_conversas_altera ON public.chamados_conversas FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()) AND (SELECT public.chamados_meu_acesso()) IS NOT NULL)
  WITH CHECK (user_id = (SELECT auth.uid()) AND (SELECT public.chamados_meu_acesso()) IS NOT NULL);

-- O EXISTS passa pela RLS de chamados_conversas: ver a conversa e ver o que ha nela.
CREATE POLICY chamados_mensagens_leitura ON public.chamados_mensagens FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.chamados_conversas c WHERE c.id = conversa_id));
CREATE POLICY chamados_mensagens_cria ON public.chamados_mensagens FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.chamados_conversas c WHERE c.id = conversa_id AND c.user_id = (SELECT auth.uid())));

CREATE POLICY chamados_anexos_leitura ON public.chamados_anexos FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.chamados_conversas c WHERE c.id = conversa_id));
CREATE POLICY chamados_anexos_cria ON public.chamados_anexos FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.chamados_mensagens m
                        JOIN public.chamados_conversas c ON c.id = m.conversa_id
                       WHERE m.id = mensagem_id AND c.id = chamados_anexos.conversa_id AND c.user_id = (SELECT auth.uid())));

CREATE POLICY chamados_leitura ON public.chamados FOR SELECT TO authenticated
  USING ((SELECT public.chamados_meu_acesso()) = 'GESTOR'
      OR (criado_por_user_id = (SELECT auth.uid()) AND (SELECT public.chamados_meu_acesso()) IS NOT NULL));
CREATE POLICY chamados_cria ON public.chamados FOR INSERT TO authenticated
  WITH CHECK (criado_por_user_id = (SELECT auth.uid()) AND status = 'NOVO'
          AND EXISTS (SELECT 1 FROM public.chamados_conversas c WHERE c.id = conversa_id AND c.user_id = (SELECT auth.uid())));
CREATE POLICY chamados_muda_status ON public.chamados FOR UPDATE TO authenticated
  USING ((SELECT public.chamados_meu_acesso()) = 'GESTOR')
  WITH CHECK ((SELECT public.chamados_meu_acesso()) = 'GESTOR');

-- 4. Funcoes do turno (SECURITY INVOKER: valem a RLS e os GRANTs de quem chama) --
-- Uma mensagem por vez. A trava vence sozinha em 2 minutos (a rota morre em 60 s).
CREATE FUNCTION public.chamados_travar_conversa(p_conversa bigint)
RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  UPDATE public.chamados_conversas
     SET processando_desde = now()
   WHERE id = p_conversa
     AND user_id = auth.uid()
     AND (processando_desde IS NULL OR processando_desde < now() - interval '2 minutes');
  RETURN FOUND;
END;
$$;

-- Fecha o turno numa transacao so: mensagens, chamados, tokens e a trava.
-- `conteudo` chega como string JSON e e gravado sem reinterpretar.
CREATE FUNCTION public.chamados_fechar_turno(p_conversa bigint, p_mensagens jsonb, p_chamados jsonb, p_uso jsonb)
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
  INSERT INTO public.chamados (conversa_id, criado_por_nome, sessao, titulo, urgencia, cliente_esperando, pedidos,
                               cobrancas, notas, nao_conferidos, errado, esperado, dados_lidos, texto_pronto)
  SELECT p_conversa, c.v ->> 'criado_por_nome', c.v ->> 'sessao', c.v ->> 'titulo', c.v ->> 'urgencia', c.v ->> 'cliente_esperando',
         ARRAY(SELECT jsonb_array_elements_text(c.v -> 'pedidos')),
         ARRAY(SELECT jsonb_array_elements_text(c.v -> 'cobrancas')),
         ARRAY(SELECT jsonb_array_elements_text(c.v -> 'notas')),
         ARRAY(SELECT jsonb_array_elements_text(c.v -> 'nao_conferidos')),
         c.v ->> 'errado', c.v ->> 'esperado', c.v -> 'dados_lidos', c.v ->> 'texto_pronto'
    FROM jsonb_array_elements(coalesce(p_chamados, '[]'::jsonb)) WITH ORDINALITY AS c(v, ordem)
   ORDER BY c.ordem
  RETURNING id;
END;
$$;
REVOKE ALL ON FUNCTION public.chamados_travar_conversa(bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.chamados_fechar_turno(bigint, jsonb, jsonb, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.chamados_travar_conversa(bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION public.chamados_fechar_turno(bigint, jsonb, jsonb, jsonb) TO authenticated;

-- 5. Bucket dos prints --------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('chamados-anexos', 'chamados-anexos', false, 1048576, ARRAY['image/png', 'image/jpeg', 'image/webp']);
