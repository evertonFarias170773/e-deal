-- 20261210h_rls_tabelas_public_sem_rls (autorizacao do Everton, 10/12/2026; alerta rls_disabled_in_public)
--
-- Liga RLS nas 3 tabelas de public que estavam sem: sem politica nova e sem FORCE.
--   clientes_faturamento_portal (so service_role): lida/gravada por link_cliente_pedido e
--     link_cliente_salvar_faturamento, SECURITY DEFINER com dono postgres (dono da tabela,
--     BYPASSRLS) -> seguem lendo e gravando. service_role tambem tem BYPASSRLS.
--   etiquetas_entrega e sudeste_capa: authenticated tinha leitura e escrita total; sem politica,
--     authenticated passa a ver 0 linhas e nao grava. Nada no codigo usa essas tabelas.
-- Tabelas e dados ficam; gerar_sudeste_capa fica.

SET LOCAL lock_timeout = '5s';

ALTER TABLE public.clientes_faturamento_portal ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.etiquetas_entrega ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sudeste_capa ENABLE ROW LEVEL SECURITY;

-- ROLLBACK:
-- ALTER TABLE public.clientes_faturamento_portal DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE public.etiquetas_entrega DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE public.sudeste_capa DISABLE ROW LEVEL SECURITY;
