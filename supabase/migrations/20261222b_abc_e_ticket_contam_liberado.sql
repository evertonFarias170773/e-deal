-- Rankings de clientes e de cidades, quantidade de pedidos (e data do último) da
-- lista de clientes e ticket médio da análise de crédito contam LIBERADO junto com
-- APROVADO, que é o nome antigo do mesmo status (22/12/2026).
-- Autorizada pelo Everton e aplicada em 22/12/2026, antes da 20261222a.
--
-- Muda só o filtro de status de quatro views e uma função. Não muda limite,
-- utilizado, saldo, situação do crédito, o relatório Curva ABC de clientes nem
-- dado algum.
-- vw_cadastros_clientes_lista e vw_cadastros_lista_completa são security_invoker:
-- CREATE OR REPLACE VIEW sem a opção a apagaria, então ela é repetida e conferida.
-- Travas: md5 do que está vivo; trecho único; resultado conferido; dono,
-- permissões, comentário e opções iguais. Qualquer falha desfaz tudo.
DO $mig$
DECLARE
  c_view_de constant text := $t$(p.status_interno = 'APROVADO'::text)$t$;
  c_view_para constant text := $t$(p.status_interno = ANY (ARRAY['APROVADO'::text, 'LIBERADO'::text]))$t$;
  c_fn constant regprocedure := 'public.fn_analise_credito_cliente(bigint)'::regprocedure;
  c_fn_de constant text := $t$in ('APROVADO', 'APROVADA')$t$;
  c_fn_para constant text := $t$in ('APROVADO', 'APROVADA', 'LIBERADO')$t$;
  r record;
  v_oid oid;
  v_def text;
  v_coment text;
  v_classe pg_class%rowtype;
  v_antes pg_proc%rowtype;
  v_depois pg_proc%rowtype;
BEGIN
  -- Não segura a tela de Clientes se alguém estiver com a view presa.
  PERFORM set_config('lock_timeout', '5s', true);

  -- 1. As quatro views.
  FOR r IN
    SELECT * FROM (VALUES
      ('vw_cadastros_abc_clientes',   'b04f099088f54e7cd90a1e25e5f1fc40', NULL::text[]),
      ('vw_cadastros_abc_cidades',    'f581e14da5b041be0f1a0f8092312d76', NULL::text[]),
      ('vw_cadastros_clientes_lista', '563fbfe4a013af56bd9ca20b8efd2fab', ARRAY['security_invoker=true']),
      ('vw_cadastros_lista_completa', 'b8189aac9c057c1d1567ff31dc2e5fcd', ARRAY['security_invoker=true'])
    ) AS t(nome, md5_vivo, opcoes)
  LOOP
    v_oid := format('public.%I', r.nome)::regclass;
    v_def := pg_get_viewdef(v_oid);
    v_coment := obj_description(v_oid, 'pg_class');
    SELECT * INTO v_classe FROM pg_class WHERE oid = v_oid;
    IF md5(v_def) IS DISTINCT FROM r.md5_vivo THEN
      RAISE EXCEPTION '% mudou desde a leitura: md5 vivo %', r.nome, md5(v_def);
    END IF;
    IF v_classe.reloptions IS DISTINCT FROM r.opcoes THEN
      RAISE EXCEPTION '%: opções vivas % diferentes das lidas', r.nome, v_classe.reloptions;
    END IF;
    IF (length(v_def) - length(replace(v_def, c_view_de, ''))) / length(c_view_de) <> 1 THEN
      RAISE EXCEPTION '%: o filtro não aparece exatamente uma vez', r.nome;
    END IF;
    EXECUTE format('CREATE OR REPLACE VIEW public.%I %s AS ', r.nome,
                   CASE WHEN r.opcoes IS NULL THEN '' ELSE 'WITH (' || array_to_string(r.opcoes, ', ') || ')' END)
            || replace(v_def, c_view_de, c_view_para);
    IF pg_get_viewdef(v_oid) IS DISTINCT FROM replace(v_def, c_view_de, c_view_para) THEN
      RAISE EXCEPTION '%: a view gravada não é a viva com o filtro trocado', r.nome;
    END IF;
    IF obj_description(v_oid, 'pg_class') IS DISTINCT FROM v_coment
       OR NOT EXISTS (SELECT 1 FROM pg_class c WHERE c.oid = v_oid
                       AND c.relacl::text IS NOT DISTINCT FROM v_classe.relacl::text
                       AND c.reloptions IS NOT DISTINCT FROM v_classe.reloptions
                       AND c.relowner = v_classe.relowner) THEN
      RAISE EXCEPTION '%: dono, permissões, comentário ou opções mudaram', r.nome;
    END IF;
  END LOOP;

  -- 2. A análise de crédito: só o recorte de pedidos aprovados.
  SELECT * INTO v_antes FROM pg_proc WHERE oid = c_fn;
  IF md5(v_antes.prosrc) IS DISTINCT FROM '9fb80b7a3b15bbbbf5018d49c4b21828' THEN
    RAISE EXCEPTION 'fn_analise_credito_cliente mudou desde a leitura: md5 vivo %', md5(v_antes.prosrc);
  END IF;
  IF (length(v_antes.prosrc) - length(replace(v_antes.prosrc, c_fn_de, ''))) / length(c_fn_de) <> 1 THEN
    RAISE EXCEPTION 'fn_analise_credito_cliente: o filtro não aparece exatamente uma vez';
  END IF;
  EXECUTE replace(pg_get_functiondef(c_fn), c_fn_de, c_fn_para);
  SELECT * INTO v_depois FROM pg_proc WHERE oid = c_fn;
  IF v_depois.prosrc IS DISTINCT FROM replace(v_antes.prosrc, c_fn_de, c_fn_para)
     OR v_depois.proacl::text IS DISTINCT FROM v_antes.proacl::text
     OR v_depois.prosecdef IS DISTINCT FROM v_antes.prosecdef
     OR v_depois.proconfig IS DISTINCT FROM v_antes.proconfig
     OR v_depois.proowner IS DISTINCT FROM v_antes.proowner THEN
    RAISE EXCEPTION 'fn_analise_credito_cliente: corpo, dono, permissões ou configuração fora do esperado';
  END IF;
END
$mig$;
