-- Categoria unica (autorizacao nominal do dono, 01/12/2026): site_categorias passa a ser a lista
-- de categorias do Vibe e do site.
--   * produtos.categoria continua texto e aponta para site_categorias.nome. Renomear na tela
--     atualiza os produtos junto (ON UPDATE CASCADE).
--   * Mapa dos 108 produtos conferido por md5 antes e depois. So categoria e apelidos mudam.
--   * Apelidos: acrescenta o nome da categoria antiga aos ativos que perderiam a busca por ele
--     (nome inteiro ou alguma palavra). Nada e tirado.
--   * ADM: oculta, com nome e visibilidade travados. Acessorios: nova, visivel.
--   * As tres funcoes do site tiram a categoria do produto; categoria oculta esconde os produtos.
--   * site_produtos.categoria_site e public.categorias ficam, sem uso; saem em outra rodada.
--     categoria_site deixa de ser obrigatoria porque a tela nova nao a grava.
--   * Nao mexe em variacoes, precos nem na limpeza 20261201c.
-- ROLLBACK: categoria e apelidos anteriores estao em audit.logs_v2 (txid desta migration).
--           ALTER TABLE public.produtos DROP CONSTRAINT produtos_categoria_fkey; devolver os textos;
--           recriar as tres funcoes com s.categoria_site e sem o JOIN de site_categorias.

SET LOCAL lock_timeout = '5s';

LOCK TABLE public.produtos, public.site_categorias, public.site_produtos IN SHARE ROW EXCLUSIVE MODE;

CREATE TEMP TABLE mapa_categoria ON COMMIT DROP AS
SELECT p.id_produto,
       btrim(p.categoria, E' \n\r\t') AS velha,
       CASE
           WHEN p.categoria = 'ADM' THEN 'ADM'
           WHEN p.categoria IN ('Pulseiras de Identificação para eventos', 'Pulseiras de Tecido',
                                'Pulseiras Hospitalares', 'Pulseiras', 'Tag') THEN 'Pulseiras'
           WHEN p.categoria = 'Ingressos de Segurança' THEN 'Ingressos'
           WHEN p.categoria = 'Fichas e Tickets' THEN 'Tickets'
           WHEN btrim(p.categoria, E' \n\r\t') IN ('Cordão Credencial', 'Cordão Chaveiro', 'Cordão Copo / Caneca')
                OR p.id_produto IN (2003, 2004) THEN 'Cordões e Tirantes'
           WHEN p.categoria IN ('Credencial PVC', 'Cartão PVC')
                OR p.id_produto IN (1501, 1502, 1503, 1504) THEN 'Credenciais'
           WHEN p.id_produto IN (5001, 5002, 5003) THEN 'Impressos'
           WHEN p.id_produto IN (2002, 2007) THEN 'Acessórios'
       END AS nova
  FROM public.produtos p;

CREATE TEMP TABLE mapa_esperado (nome text PRIMARY KEY, marca text) ON COMMIT DROP;
INSERT INTO mapa_esperado VALUES
    ('Pulseiras', 'f931be4b12169e6eca0b249c294b1eb7'),
    ('Ingressos', 'c03ae8eaf54ce8942830c35a4b2c6080'),
    ('Tickets', '5b69b9cb83065d403869739ae7f0995e'),
    ('Cordões e Tirantes', '68ead0853a107eaf3da02b3afb9c1fd4'),
    ('Credenciais', '1299898be8b97ac3f851e5f3c1f18fd6'),
    ('Impressos', '1e54792ecbb2a4262c35ba35f143ce9e'),
    ('Acessórios', '9cb3cd1bd2b8e1af71f62ca1bbe0af2f'),
    ('ADM', 'accdd175baefa78296ab06377461ef02');

-- Quem perderia a busca: ativo em que o nome antigo, ou uma palavra dele, nao esta em mais nada.
CREATE TEMP TABLE ganha_apelido ON COMMIT DROP AS
SELECT m.id_produto, m.velha, coalesce(p.apelidos, '') AS antes
  FROM mapa_categoria m
  JOIN public.produtos p ON p.id_produto = m.id_produto AND p.ativo IS TRUE
 CROSS JOIN LATERAL (SELECT concat_ws(chr(1), p."nomeReal", p.descricao, p.apelidos, m.nova) AS texto) t
 WHERE m.velha <> m.nova
   AND (t.texto NOT ILIKE '%' || m.velha || '%'
        OR EXISTS (SELECT 1 FROM regexp_split_to_table(m.velha, '[^[:alnum:]]+') w
                    WHERE length(w) > 2 AND t.texto NOT ILIKE '%' || w || '%'));

DO $migra$
DECLARE
    v_resto text;
    v_erro text;
    v_func text;
    v_def text;
    v_para text;
    v_troca record;
BEGIN
    -- Travas antes de gravar.
    IF (SELECT string_agg(slug || '=' || nome, ';' ORDER BY slug) FROM public.site_categorias)
       IS DISTINCT FROM 'cordoes=Cordões e Tirantes;credenciais=Credenciais;fichas=Tickets;impressos=Impressos;ingressos=Ingressos;pulseiras=Pulseiras' THEN
        RAISE EXCEPTION 'site_categorias diferente do levantamento; abortado';
    END IF;
    IF (SELECT count(*) FROM public.produtos) <> 108 THEN
        RAISE EXCEPTION 'Esperava 108 produtos; abortado';
    END IF;
    SELECT string_agg(coalesce(e.nome, m.nova, 'sem mapa'), ', ') INTO v_erro
      FROM mapa_esperado e
      FULL JOIN (SELECT nova, md5(string_agg(id_produto::text, ',' ORDER BY id_produto)) AS marca
                   FROM mapa_categoria GROUP BY nova) m ON m.nova = e.nome
     WHERE m.marca IS DISTINCT FROM e.marca;
    IF v_erro IS NOT NULL THEN
        RAISE EXCEPTION 'Antes de gravar, mapa diferente do aprovado: %; abortado', v_erro;
    END IF;
    IF (SELECT string_agg(id_produto::text, ',' ORDER BY id_produto) FROM ganha_apelido) IS DISTINCT FROM
       '101,102,103,104,105,110,201,202,301,302,303,304,319,320,401,402,403,404,406,501,801,808,1501,1502,1503,1504,2003,2004,3000,3001,3002,3003,3004,3010,3011,3012,3013,3014,5001,5002,5003,9000,9003,9004' THEN
        RAISE EXCEPTION 'Lista de apelidos diferente da conferida; abortado';
    END IF;
    IF (SELECT string_agg(oid::regprocedure::text || '=' || md5(prosrc), ';' ORDER BY proname) FROM pg_proc
         WHERE pronamespace = 'public'::regnamespace AND proname IN ('site_catalogo', 'site_categorias', 'site_produto'))
       IS DISTINCT FROM 'site_catalogo()=1ba9e7b595888d6134ec37b1d0f8d758;site_categorias()=5e562cdf7befe9ec87784689054c2a0b;site_produto(text)=8a9dea610e76a7c59c86efdb906d33d8' THEN
        RAISE EXCEPTION 'Funcoes do site diferentes do levantamento; abortado';
    END IF;
    SELECT md5(string_agg((to_jsonb(p) - 'categoria' - 'apelidos')::text, '|' ORDER BY p.id_produto)) INTO v_resto
      FROM public.produtos p;

    INSERT INTO public.site_categorias (slug, nome, frase, ordem, visivel) VALUES
        ('acessorios', 'Acessórios', 'Protetores para crachá e celular', 7, true),
        ('adm', 'ADM', 'Uso interno', 99, false);

    UPDATE public.produtos p
       SET categoria = m.nova,
           apelidos = CASE WHEN g.id_produto IS NULL THEN p.apelidos
                           WHEN btrim(g.antes) = '' THEN g.velha
                           ELSE p.apelidos || ', ' || g.velha END
      FROM mapa_categoria m
      LEFT JOIN ganha_apelido g ON g.id_produto = m.id_produto
     WHERE p.id_produto = m.id_produto
       AND (p.categoria IS DISTINCT FROM m.nova OR g.id_produto IS NOT NULL);

    -- Travas depois de gravar.
    SELECT string_agg(coalesce(e.nome, m.categoria, 'sem categoria'), ', ') INTO v_erro
      FROM mapa_esperado e
      FULL JOIN (SELECT categoria, md5(string_agg(id_produto::text, ',' ORDER BY id_produto)) AS marca
                   FROM public.produtos GROUP BY categoria) m ON m.categoria = e.nome
     WHERE m.marca IS DISTINCT FROM e.marca;
    IF v_erro IS NOT NULL THEN
        RAISE EXCEPTION 'Depois de gravar, mapa diferente do aprovado: %; abortado', v_erro;
    END IF;
    IF (SELECT count(*) FROM public.produtos) <> 108 THEN
        RAISE EXCEPTION 'A contagem de produtos mudou; abortado';
    END IF;
    IF (SELECT md5(string_agg((to_jsonb(p) - 'categoria' - 'apelidos')::text, '|' ORDER BY p.id_produto))
          FROM public.produtos p) IS DISTINCT FROM v_resto THEN
        RAISE EXCEPTION 'Mudou algo alem de categoria e apelidos; abortado';
    END IF;
    IF EXISTS (SELECT 1 FROM ganha_apelido g JOIN public.produtos p ON p.id_produto = g.id_produto
                WHERE left(p.apelidos, length(g.antes)) IS DISTINCT FROM g.antes) THEN
        RAISE EXCEPTION 'Apelido existente alterado; abortado';
    END IF;

    -- Funcoes do site: cada trecho tem de existir uma vez so.
    FOREACH v_func IN ARRAY ARRAY['site_catalogo()', 'site_produto(text)', 'site_categorias()'] LOOP
        v_def := pg_get_functiondef(('public.' || v_func)::regprocedure);
        FOR v_troca IN
            SELECT t.de, t.para, t.antes FROM (VALUES
                ('site_catalogo()', $a$'categoria', s.categoria_site,$a$, $a$'categoria', c.slug,$a$, false),
                ('site_catalogo()', '     WHERE s.visivel_site AND p.ativo IS TRUE;',
                    '      JOIN public.site_categorias c ON c.nome = p.categoria AND c.visivel', true),
                ('site_produto(text)', $a$'categoria', s.categoria_site,$a$, $a$'categoria', c.slug,$a$, false),
                ('site_produto(text)', $a$'categoria', sr.categoria_site,$a$, $a$'categoria', cr.slug,$a$, false),
                ('site_produto(text)', '             WHERE r.id_produto = s.id_produto)',
                    '              JOIN public.site_categorias cr ON cr.nome = pr.categoria AND cr.visivel', true),
                ('site_produto(text)', '     WHERE s.slug = lower(btrim(p_slug))',
                    '      JOIN public.site_categorias c ON c.nome = p.categoria AND c.visivel', true),
                ('site_categorias()', 'WHERE s.categoria_site = c.slug AND s.visivel_site',
                    'WHERE p.categoria = c.nome AND s.visivel_site', false)
            ) AS t(func, de, para, antes) WHERE t.func = v_func
        LOOP
            v_para := CASE WHEN v_troca.antes THEN v_troca.para || chr(10) || v_troca.de ELSE v_troca.para END;
            IF length(v_def) - length(replace(v_def, v_troca.de, '')) <> length(v_troca.de) THEN
                RAISE EXCEPTION '%: trecho nao achado uma unica vez: %', v_func, v_troca.de;
            END IF;
            v_def := replace(v_def, v_troca.de, v_para);
        END LOOP;
        IF position('categoria_site' IN v_def) > 0 THEN
            RAISE EXCEPTION '%: ainda le categoria_site; abortado', v_func;
        END IF;
        EXECUTE v_def;
    END LOOP;
END
$migra$;

ALTER TABLE public.site_categorias
    ADD CONSTRAINT site_categorias_nome_key UNIQUE (nome),
    ADD CONSTRAINT site_categorias_nome_sem_espaco CHECK (nome = btrim(nome, E' \n\r\t')),
    ADD CONSTRAINT site_categorias_adm_interna CHECK (slug <> 'adm' OR (nome = 'ADM' AND NOT visivel));
ALTER TABLE public.produtos ADD CONSTRAINT produtos_categoria_fkey
    FOREIGN KEY (categoria) REFERENCES public.site_categorias (nome) ON UPDATE CASCADE;
CREATE INDEX produtos_categoria_idx ON public.produtos (categoria);
ALTER TABLE public.site_produtos ALTER COLUMN categoria_site DROP NOT NULL;
