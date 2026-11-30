-- Custo de produto so para usuario logado (Etapa B, rodada 1; autorizacao nominal do dono,
-- 30/11/2026). produtos continua legivel pelo anon (as estacoes do Imposition usam
-- select('*')), entao o custo passa a viver em public.produtos_custo.
-- A coluna produtos.valor_custo FICA nesta rodada; sai em outra, com autorizacao propria.
-- Trava: md5 de (id_produto, valor_custo) ordenado = f424bee3d890dcaea5a5726de07722aa,
-- igual em produtos e na tabela nova depois da copia (107 linhas, 13 nulas). Senao, aborta.
-- ROLLBACK: DROP TABLE public.produtos_custo;
--           DELETE FROM audit.config_v2 WHERE schema_name = 'public' AND table_name = 'produtos_custo';
--           (antes, voltar o codigo do Vibe e levar a produtos.valor_custo o que mudou na tabela nova)

SET LOCAL lock_timeout = '5s';

LOCK TABLE public.produtos IN SHARE ROW EXCLUSIVE MODE;

CREATE TABLE public.produtos_custo (
    id_produto smallint PRIMARY KEY
        REFERENCES public.produtos (id_produto) ON UPDATE CASCADE ON DELETE CASCADE,
    valor_custo numeric(12,2)
);
COMMENT ON TABLE public.produtos_custo IS
    'Custo do produto, fora de public.produtos porque o anon le produtos. So usuario logado.';

ALTER TABLE public.produtos_custo ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.produtos_custo FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.produtos_custo TO authenticated;

CREATE POLICY produtos_custo_select ON public.produtos_custo FOR SELECT TO authenticated
    USING (auth.uid() IS NOT NULL);
CREATE POLICY produtos_custo_insert ON public.produtos_custo FOR INSERT TO authenticated
    WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY produtos_custo_update ON public.produtos_custo FOR UPDATE TO authenticated
    USING (auth.uid() IS NOT NULL) WITH CHECK (auth.uid() IS NOT NULL);
-- Mesma trava de produtos: o perfil consulta le e nao grava.
CREATE POLICY consulta_nao_insere ON public.produtos_custo AS RESTRICTIVE FOR INSERT TO authenticated
    WITH CHECK (NOT usuario_eh_perfil_consulta());
CREATE POLICY consulta_nao_altera ON public.produtos_custo AS RESTRICTIVE FOR UPDATE TO authenticated
    USING (NOT usuario_eh_perfil_consulta()) WITH CHECK (NOT usuario_eh_perfil_consulta());

INSERT INTO public.produtos_custo (id_produto, valor_custo)
SELECT id_produto, valor_custo FROM public.produtos;

DO $trava$
DECLARE
    v_origem text;
    v_copia text;
BEGIN
    SELECT md5(string_agg(id_produto::text || '|' || coalesce(valor_custo::text, 'NULL'), E'\n' ORDER BY id_produto))
      INTO v_origem FROM public.produtos;
    SELECT md5(string_agg(id_produto::text || '|' || coalesce(valor_custo::text, 'NULL'), E'\n' ORDER BY id_produto))
      INTO v_copia FROM public.produtos_custo;
    IF v_origem IS DISTINCT FROM 'f424bee3d890dcaea5a5726de07722aa' OR v_copia IS DISTINCT FROM v_origem THEN
        RAISE EXCEPTION 'custo diferente do levantamento: produtos %, produtos_custo %; abortado', v_origem, v_copia;
    END IF;
    IF has_table_privilege('anon', 'public.produtos_custo', 'SELECT, INSERT, UPDATE, DELETE') THEN
        RAISE EXCEPTION 'anon ficou com acesso a produtos_custo; abortado';
    END IF;
END
$trava$;

-- Auditoria padrao, ligada depois da copia (a copia nao e edicao de custo).
INSERT INTO audit.config_v2 (schema_name, table_name)
SELECT 'public', 'produtos_custo'
 WHERE NOT EXISTS (SELECT 1 FROM audit.config_v2 WHERE schema_name = 'public' AND table_name = 'produtos_custo');
CREATE TRIGGER trg_audit_produtos_custo
    AFTER INSERT OR DELETE OR UPDATE ON public.produtos_custo
    FOR EACH ROW EXECUTE FUNCTION audit.log_row_changes_v2();
