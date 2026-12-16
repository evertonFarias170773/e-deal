-- 20261216a_usuarios_senha_provisoria_historico (pedido do Everton, 16/12/2026; caso expedicao3)
--
-- Registro de quem definiu senha provisoria para quem, e quando. NUNCA a senha.
--   A rota POST /api/admin/usuarios/senha-provisoria (so Super Administrador, conferido
--   no servidor) grava a senha no Auth pela service role e esta linha pela service role.
--   O audit.logs_v2 nao serve: a senha fica so no Auth, e a gravacao pela service role
--   nao diz qual pessoa fez.
--   - RLS ligada; leitura so para Super Administrador (usuario_eh_super_administrador(),
--     da 20261209a); nenhuma politica de escrita: so a service role grava.
--   - gerada = o Vibe gerou a senha (true) ou o Super Admin digitou (false).
-- Sem coluna de senha, hash ou trecho dela.

SET LOCAL lock_timeout = '5s';

CREATE TABLE public.usuarios_senha_provisoria_historico (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    definida_em timestamptz NOT NULL DEFAULT now(),
    autor_uid   uuid NOT NULL,
    autor_email text,
    autor_nome  text,
    alvo_uid    uuid NOT NULL,
    alvo_email  text,
    gerada      boolean NOT NULL
);

CREATE INDEX usuarios_senha_provisoria_historico_alvo_idx
    ON public.usuarios_senha_provisoria_historico (alvo_uid, definida_em DESC);

ALTER TABLE public.usuarios_senha_provisoria_historico ENABLE ROW LEVEL SECURITY;

CREATE POLICY senha_provisoria_historico_leitura ON public.usuarios_senha_provisoria_historico
    FOR SELECT TO authenticated USING (public.usuario_eh_super_administrador());

-- ROLLBACK:
-- DROP TABLE public.usuarios_senha_provisoria_historico;
