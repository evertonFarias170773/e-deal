-- Ficha tecnica do site (autorizacao nominal do dono, 01/12/2026).
--   * site_produtos guarda so o que for editado na aba Site: medida, producao, quantidade minima e
--     linhas livres. Vazio = valor do cadastro. Material e "Venda por" ja eram do site.
--   * site_produto devolve 'ficha', pronta e na ordem do site. Os calculos que o site fazia vem para
--     ca: formato da medida, frase da Producao sem prazo e quantidade minima 1.
--   * Quantidade minima do site: nunca menor que a do cadastro (gatilho). Se o cadastro subir
--     depois, vale a maior das duas.
--   * site_catalogo usa a mesma medida (ja formatada) e a mesma quantidade minima.
--   * Nao muda linha nenhuma, nem produtos, orcamento, precos ou permissoes das duas funcoes.
-- Aborta se site_produto ou site_catalogo nao forem as versoes conferidas.
-- ROLLBACK: desfazer em site_produto e site_catalogo as trocas listadas em v_trocas;
--           DROP TRIGGER site_produtos_minima ON public.site_produtos; DROP FUNCTION public.site_produtos_confere_minima();
--           DROP FUNCTION public.site_formatar_medida(text);
--           ALTER TABLE public.site_produtos DROP COLUMN ficha_medida, DROP COLUMN ficha_producao,
--             DROP COLUMN quantidade_minima_site, DROP COLUMN ficha_linhas;

SET LOCAL lock_timeout = '5s';

ALTER TABLE public.site_produtos
    ADD COLUMN ficha_medida text,
    ADD COLUMN ficha_producao text,
    ADD COLUMN quantidade_minima_site integer CHECK (quantidade_minima_site >= 1),
    ADD COLUMN ficha_linhas jsonb NOT NULL DEFAULT '[]'::jsonb
        CHECK (CASE WHEN jsonb_typeof(ficha_linhas) = 'array' THEN jsonb_array_length(ficha_linhas) <= 30 ELSE false END);

-- "27.5x2,5cm", "86x54 mm" ou "35x2" viram "27,5 × 2,5 cm". Outro formato sai como veio.
CREATE FUNCTION public.site_formatar_medida(p_texto text) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path TO '' AS $medida$
    SELECT CASE WHEN m.partes IS NULL THEN p_texto ELSE (
        SELECT string_agg(replace(trim_scale(round(replace(l.lado, ',', '.')::numeric
                   / CASE WHEN lower(m.partes[2]) = 'mm' THEN 10 ELSE 1 END, 2))::text, '.', ','), ' × ' ORDER BY l.ordem) || ' cm'
          FROM regexp_split_to_table(m.partes[1], '[[:space:]]*[xX×][[:space:]]*') WITH ORDINALITY AS l(lado, ordem)) END
      FROM (SELECT regexp_match(btrim(p_texto),
          '^([0-9]+(?:[.,][0-9]+)?(?:[[:space:]]*[x×][[:space:]]*[0-9]+(?:[.,][0-9]+)?)*)[[:space:]]*(mm|cm)?$', 'i') AS partes) m
$medida$;
REVOKE ALL ON FUNCTION public.site_formatar_medida(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.site_formatar_medida(text) TO authenticated, service_role;

CREATE FUNCTION public.site_produtos_confere_minima() RETURNS trigger
LANGUAGE plpgsql SET search_path TO '' AS $minima$
DECLARE
    v_cadastro integer;
BEGIN
    IF NEW.quantidade_minima_site IS NULL THEN
        RETURN NEW;
    END IF;
    SELECT p.quantidade_minima_venda INTO v_cadastro FROM public.produtos p WHERE p.id_produto = NEW.id_produto;
    IF NEW.quantidade_minima_site < v_cadastro THEN
        RAISE EXCEPTION 'A quantidade mínima do site não pode ser menor que a do cadastro (%).', v_cadastro USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END
$minima$;
REVOKE ALL ON FUNCTION public.site_produtos_confere_minima() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER site_produtos_minima BEFORE INSERT OR UPDATE OF quantidade_minima_site, id_produto ON public.site_produtos
    FOR EACH ROW EXECUTE FUNCTION public.site_produtos_confere_minima();

DO $funcoes$
DECLARE
    v_func text;
    v_troca record;
    v_antes text;
    v_def text;
    v_volta text;
BEGIN
    IF (SELECT md5(prosrc) FROM pg_proc WHERE oid = 'public.site_produto(text)'::regprocedure) <> '177f2f32910723a571f6306a70936ef3'
       OR (SELECT md5(prosrc) FROM pg_proc WHERE oid = 'public.site_catalogo()'::regprocedure) <> 'b79fdb57357ec3c6d65a1db605d54313' THEN
        RAISE EXCEPTION 'site_produto ou site_catalogo mudou desde a conferencia; abortado';
    END IF;

    CREATE TEMP TABLE v_trocas ON COMMIT DROP AS
    SELECT t.ordem, t.func, replace(t.de, chr(13), '') AS de, replace(t.para, chr(13), '') AS para FROM (VALUES
        (1, 'site_produto(text)', $a$'medidas', nullif(btrim(p.formato), ''),$a$,
            $a$'medidas', coalesce(nullif(btrim(s.ficha_medida), ''), nullif(btrim(p.formato), '')),$a$),
        (2, 'site_produto(text)', $a$'quantidade_minima', p.quantidade_minima_venda,$a$,
            $a$'quantidade_minima', greatest(s.quantidade_minima_site, p.quantidade_minima_venda),$a$),
        (3, 'site_produto(text)', $a$'quantidade_minima', pr.quantidade_minima_venda,$a$,
            $a$'quantidade_minima', greatest(sr.quantidade_minima_site, pr.quantidade_minima_venda),$a$),
        (4, 'site_produto(text)', $a$'prazo', nullif(btrim(p.prazo), ''),$a$,
            $a$'prazo', coalesce(nullif(btrim(s.ficha_producao), ''), nullif(btrim(p.prazo), '')),$a$),
        (5, 'site_produto(text)', $a$'fotos', coalesce(($a$,
            $a$'ficha', (
            SELECT jsonb_agg(jsonb_build_object('nome', l.nome, 'valor', l.valor) ORDER BY l.ordem)
              FROM (VALUES
                       (1::bigint, 'Medida', coalesce(nullif(btrim(s.ficha_medida), ''), public.site_formatar_medida(nullif(btrim(p.formato), '')))),
                       (2, 'Material', nullif(btrim(s.material), '')),
                       (3, 'Produção', coalesce(nullif(btrim(s.ficha_producao), ''), nullif(btrim(p.prazo), ''), 'Confirmada no fechamento do pedido')),
                       (4, 'Venda por', nullif(btrim(s.unidade_venda), '')),
                       (5, 'Quantidade mínima', replace(to_char(greatest(s.quantidade_minima_site, p.quantidade_minima_venda, 1), 'FM999,999,999'), ',', '.'))
                   UNION ALL
                   SELECT 5 + e.ordem, btrim(e.linha->>'nome'), btrim(e.linha->>'valor')
                     FROM jsonb_array_elements(s.ficha_linhas) WITH ORDINALITY AS e(linha, ordem)) AS l(ordem, nome, valor)
             WHERE l.nome <> '' AND l.valor <> ''),
        'fotos', coalesce(($a$),
        (6, 'site_catalogo()', $a$'medidas', nullif(btrim(p.formato), ''),$a$,
            $a$'medidas', coalesce(nullif(btrim(s.ficha_medida), ''), public.site_formatar_medida(nullif(btrim(p.formato), ''))),$a$),
        (7, 'site_catalogo()', $a$'quantidade_minima', p.quantidade_minima_venda,$a$,
            $a$'quantidade_minima', greatest(s.quantidade_minima_site, p.quantidade_minima_venda),$a$)
    ) AS t(ordem, func, de, para);

    FOREACH v_func IN ARRAY ARRAY['site_produto(text)', 'site_catalogo()'] LOOP
        v_antes := pg_get_functiondef(('public.' || v_func)::regprocedure);
        v_def := v_antes;
        FOR v_troca IN SELECT * FROM v_trocas WHERE func = v_func ORDER BY ordem LOOP
            IF length(v_def) - length(replace(v_def, v_troca.de, '')) <> length(v_troca.de) THEN
                RAISE EXCEPTION 'Trecho % de % nao e unico; abortado', v_troca.ordem, v_func;
            END IF;
            v_def := replace(v_def, v_troca.de, v_troca.para);
        END LOOP;
        EXECUTE v_def;
        v_volta := pg_get_functiondef(('public.' || v_func)::regprocedure);
        FOR v_troca IN SELECT * FROM v_trocas WHERE func = v_func ORDER BY ordem DESC LOOP
            v_volta := replace(v_volta, v_troca.para, v_troca.de);
        END LOOP;
        IF v_volta <> v_antes THEN
            RAISE EXCEPTION '% mudou alem do esperado; abortado', v_func;
        END IF;
    END LOOP;
    DROP TABLE v_trocas;
END
$funcoes$;
