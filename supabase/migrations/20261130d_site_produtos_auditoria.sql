-- Auditoria padrao nas 3 tabelas do catalogo do site (autorizacao nominal do dono, 30/11/2026).
-- Autor, data e historico ficam em audit.logs_v2, como em produtos. Ligada antes da carga,
-- para a carga entrar no historico. RLS, grants e dados nao mudam.
-- ROLLBACK: DROP TRIGGER trg_audit_site_produtos ON public.site_produtos; (idem _fotos e _relacionados)
--           DELETE FROM audit.config_v2 WHERE schema_name = 'public' AND table_name LIKE 'site\_produtos%';

SET LOCAL lock_timeout = '5s';

INSERT INTO audit.config_v2 (schema_name, table_name, enabled, ignored_columns)
VALUES ('public', 'site_produtos', true, ARRAY['updated_at']::text[]),
       ('public', 'site_produtos_fotos', true, ARRAY['updated_at']::text[]),
       ('public', 'site_produtos_relacionados', true, ARRAY['updated_at']::text[]);

CREATE TRIGGER trg_audit_site_produtos
    AFTER INSERT OR DELETE OR UPDATE ON public.site_produtos
    FOR EACH ROW EXECUTE FUNCTION audit.log_row_changes_v2();
CREATE TRIGGER trg_audit_site_produtos_fotos
    AFTER INSERT OR DELETE OR UPDATE ON public.site_produtos_fotos
    FOR EACH ROW EXECUTE FUNCTION audit.log_row_changes_v2();
CREATE TRIGGER trg_audit_site_produtos_relacionados
    AFTER INSERT OR DELETE OR UPDATE ON public.site_produtos_relacionados
    FOR EACH ROW EXECUTE FUNCTION audit.log_row_changes_v2();
