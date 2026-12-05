-- Area do cliente do site: excecao a regra "e-mail da equipe nunca liga a cliente" (05/12/2026).
-- Autorizacao do dono valida so para esta migration e para o par everton.prd@gmail.com x 8469.
--   * Par e-mail x cliente liberado mesmo sendo e-mail de quem trabalha no Vibe. Nao cria ligacao: so deixa valer
--     a ligacao normal (o e-mail tem de estar no cadastro do cliente) para AQUELE cliente.
--   * RLS ligada, sem politica, so service_role. Nao toca em nenhuma tabela, politica ou funcao existente.
-- ROLLBACK: DROP TABLE public.site_cliente_excecoes_equipe;

BEGIN;

SET LOCAL lock_timeout = '5s';

CREATE TABLE public.site_cliente_excecoes_equipe (
    email text NOT NULL CHECK (email = lower(btrim(email)) AND email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
    id_cliente integer NOT NULL,
    motivo text NOT NULL CHECK (length(btrim(motivo)) > 0),
    criado_em timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (email, id_cliente)
);

ALTER TABLE public.site_cliente_excecoes_equipe ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.site_cliente_excecoes_equipe FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.site_cliente_excecoes_equipe TO service_role;

INSERT INTO public.site_cliente_excecoes_equipe (email, id_cliente, motivo)
VALUES ('everton.prd@gmail.com', 8469, 'Teste da area do cliente do site pelo Everton na Lisiton (pedido de 05/12/2026).');

COMMIT;
