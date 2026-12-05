-- Area do cliente do site: "completar cadastro" logo depois do login (05/12/2026). Autorizacao do dono valida so para esta migration.
--   * So acrescenta colunas em public.site_cliente_contas (tabela do site, etapa 1). RLS, politicas e GRANTs continuam
--     os mesmos: RLS ligada, sem politica, so service_role.
--   * documento: o CPF/CNPJ informado no cadastro do site. Quando ele ja era de um cliente, nada e alterado no cliente:
--     o documento fica aqui e os pedidos da conta seguem para esse cliente com o aviso de e-mail nao confirmado.
--   * nome/telefone/entrega: o que a pessoa digitou (nome serve de saudacao para conta sem cliente ligado).
-- ROLLBACK:
--   ALTER TABLE public.site_cliente_contas DROP COLUMN cadastro_completo_em, DROP COLUMN entrega, DROP COLUMN telefone,
--     DROP COLUMN nome, DROP COLUMN documento;

BEGIN;

SET LOCAL lock_timeout = '5s';

ALTER TABLE public.site_cliente_contas
    ADD COLUMN documento text CHECK (documento IS NULL OR documento ~ '^([0-9]{11}|[0-9]{14})$'),
    ADD COLUMN nome text CHECK (nome IS NULL OR length(nome) BETWEEN 2 AND 150),
    ADD COLUMN telefone text CHECK (telefone IS NULL OR telefone ~ '^[0-9]{10,13}$'),
    ADD COLUMN entrega jsonb,
    ADD COLUMN cadastro_completo_em timestamptz;

COMMIT;
