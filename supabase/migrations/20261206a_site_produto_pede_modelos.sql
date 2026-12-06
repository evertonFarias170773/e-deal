-- 20261206a_site_produto_pede_modelos (06/12/2026, pedido do Everton)
--
-- site_produto(slug) passa a devolver 'pede_modelos': true quando o produto NÃO é de
-- prateleira (produtos.is_estoque). No fechamento do site, todo produto que pede modelos
-- é dividido em modelos (nome + quantidade, e a cor quando há escolha), como os lotes da
-- aba Pedido; produto de prateleira vai pronto, sem modelos.
-- As cores continuam em 'modelos_cores' (só quando a aba Site marca "tem modelo/cor").
--
-- Só ACRESCENTA a chave, logo antes de 'relacionados'. O resto do texto da função fica
-- igual: o bloco lê a definição atual, confere que é a esperada (md5 do corpo) e troca
-- uma linha. Quem lê site_produto (o site e o Vibe) lê campos por nome; a chave nova
-- não muda nada para eles. CREATE OR REPLACE mantém dono, SECURITY DEFINER e permissões.

BEGIN;

DO $$
DECLARE
  def text;
  novo text;
  corpo_md5 text;
BEGIN
  SELECT md5(p.prosrc) INTO corpo_md5 FROM pg_proc p WHERE p.oid = 'public.site_produto(text)'::regprocedure;
  def := pg_get_functiondef('public.site_produto(text)'::regprocedure);
  IF position('''pede_modelos''' IN def) > 0 THEN
    RAISE NOTICE 'site_produto ja devolve pede_modelos: nada a fazer';
    RETURN;
  END IF;
  IF corpo_md5 <> 'd38fb83dfc4aa56581d963b879d878f8' THEN
    RAISE EXCEPTION 'site_produto mudou desde a leitura de 06/12/2026 (md5 %): reveja antes de aplicar', corpo_md5;
  END IF;
  IF (length(def) - length(replace(def, '''relacionados'', coalesce((', ''))) / length('''relacionados'', coalesce((') <> 1 THEN
    RAISE EXCEPTION 'ancora ''relacionados'' nao achada uma unica vez';
  END IF;
  novo := replace(def, '''relacionados'', coalesce((',
                  '''pede_modelos'', p.is_estoque IS NOT TRUE,' || E'\n        ' || '''relacionados'', coalesce((');
  EXECUTE novo;
END
$$;

COMMIT;
