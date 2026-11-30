-- Catalogo do site, decisoes da carga (autorizacao nominal do dono, 30/11/2026):
--   1. site_produtos.unidade_venda, devolvida por site_catalogo() e site_produto(slug);
--   2. anuncio do 2003 e galeria do 3003 ate 8 fotos (arquivos ja no bucket);
--   3. textos que prometiam o que o Vibe nao vende (801, 809, 912, 3001, 5001, 5002, 5003).
-- As funcoes sao reescritas a partir da definicao em vigor (trava por md5); grants ficam.
-- Cada texto so muda se ainda for o da carga. Qualquer diferenca aborta tudo.
-- ROLLBACK: recriar as 2 funcoes de 20261130c_site_produtos.sql (CREATE OR REPLACE) e
--           ALTER TABLE public.site_produtos DROP COLUMN unidade_venda; textos em audit.logs_v2.

SET LOCAL lock_timeout = '5s';

ALTER TABLE public.site_produtos
    ADD COLUMN unidade_venda text NOT NULL DEFAULT 'unidade' CHECK (btrim(unidade_venda) <> '');
COMMENT ON COLUMN public.site_produtos.unidade_venda IS
    'O que o preco unitario paga no site: unidade, rolo com 200 pulseiras etc.';

DO $funcoes$
DECLARE
    v_cat text := pg_get_functiondef('public.site_catalogo()'::regprocedure);
    v_prod text := pg_get_functiondef('public.site_produto(text)'::regprocedure);
    v_de text := $a$'quantidade_minima', p.quantidade_minima_venda,$a$;
    v_para text := $a$'quantidade_minima', p.quantidade_minima_venda,
        'unidade_venda', s.unidade_venda,$a$;
    v_de_rel text := $a$'quantidade_minima', pr.quantidade_minima_venda,$a$;
    v_para_rel text := $a$'quantidade_minima', pr.quantidade_minima_venda,
                       'unidade_venda', sr.unidade_venda,$a$;
BEGIN
    IF md5(v_cat) <> '2247ae74c8bb1aa2b33ffcc8dcc192af' OR md5(v_prod) <> 'e55067675408c0903a5b3927e6fb382a' THEN
        RAISE EXCEPTION 'funcoes do site diferentes do levantamento; abortado';
    END IF;
    EXECUTE replace(v_cat, v_de, v_para);
    EXECUTE replace(replace(v_prod, v_de, v_para), v_de_rel, v_para_rel);
    IF pg_get_functiondef('public.site_catalogo()'::regprocedure) NOT LIKE '%s.unidade_venda%'
       OR pg_get_functiondef('public.site_produto(text)'::regprocedure) NOT LIKE '%s.unidade_venda%sr.unidade_venda%' THEN
        RAISE EXCEPTION 'unidade_venda nao entrou nas funcoes; abortado';
    END IF;
END
$funcoes$;

DO $dados$
DECLARE
    r record;
    n integer;
BEGIN
    FOR r IN SELECT * FROM (VALUES
        (801, 'titulo', 'Crachá PVC com Mosquete', 'Crachá PVC'),
        (801, 'descricao_curta', 'Formato cartão, fosco, com cordão preto.', 'Formato cartão, fosco.'),
        (801, 'descricao', 'PVC de 0,7 mm com impressão fosca, frente colorida e verso preto. Acompanha cordão preto de 10 mm com mosquete plástico.', 'PVC de 0,7 mm com impressão fosca, frente colorida e verso preto.'),
        (809, 'descricao', 'Carteira em PVC fosco de 0,7 mm, frente colorida e verso preto. Pode receber numeração, código de barras e QR Code.', 'Carteira em PVC fosco, frente colorida e verso preto. Pode receber numeração, código de barras e QR Code.'),
        (809, 'material', 'PVC fosco 0,7 mm', 'PVC fosco'),
        (912, 'descricao', 'Papel couchê 150 g selado com Polaseal, à prova d''água. Acompanha cordão comum com ponteiras metálicas.', 'Papel couchê 150 g selado com Polaseal, à prova d''água.'),
        (3001, 'descricao', 'Cordão personalizado para credenciais ou chaveiros, com 85 cm aberto e 2,2 cm de largura. Fita 100% poliéster.', 'Cordão personalizado para credenciais ou chaveiros, com 85 cm aberto e 2 cm de largura. Fita 100% poliéster.'),
        (5001, 'titulo', 'Cartazete A4 couchê 115 g', 'Cartazete A4 couchê'),
        (5001, 'descricao', 'Cartazete em papel couchê fosco 115 g, com impressão digital.', 'Cartazete em papel couchê fosco, com impressão digital.'),
        (5001, 'material', 'Couchê fosco 115 g', 'Couchê fosco'),
        (5002, 'descricao_curta', 'O cartaz clássico para divulgar o evento. Cartaz encorpado, em impressão digital. Cartões, tags, fichas retornáveis e bolachas de chopp.', 'O cartaz clássico para divulgar o evento, em impressão digital. Cartões, tags, fichas retornáveis e bolachas de chopp.'),
        (5002, 'descricao', E'Cartazes em couchê 115 g com impressão digital. Boa opção para quem quer vários modelos em tiragens pequenas. Arte fornecida pelo cliente.\n\nCartazes em couchê 170 g com impressão digital. Boa opção para quem quer vários modelos em tiragens pequenas. Arte fornecida pelo cliente.\n\nImpressões especiais em papel couchê 300 g: cartões, tags, fichas retornáveis, bolachas de chopp e o que mais você precisar.', E'Cartazes em couchê com impressão digital. Boa opção para quem quer vários modelos em tiragens pequenas. Arte fornecida pelo cliente.\n\nImpressões especiais em papel couchê: cartões, tags, fichas retornáveis, bolachas de chopp e o que mais você precisar.'),
        (5002, 'material', 'Couchê 115 g, 170 g ou 300 g', 'Couchê'),
        (5003, 'descricao_curta', 'O panfleto de bolso, em três gramaturas.', 'O panfleto de bolso.'),
        (5003, 'material', 'Couchê 115, 150 ou 170 g', 'Couchê')
    ) AS t(id, campo, antes, depois) LOOP
        EXECUTE format('UPDATE public.site_produtos SET %1$I = $1, updated_at = now() WHERE id_produto = $2 AND %1$I = $3', r.campo)
            USING r.depois, r.id, r.antes;
        GET DIAGNOSTICS n = ROW_COUNT;
        IF n <> 1 THEN
            RAISE EXCEPTION 'texto de % (%) mudou desde a carga; abortado', r.id, r.campo;
        END IF;
    END LOOP;

    UPDATE public.site_produtos SET unidade_venda = 'rolo com 200 pulseiras', updated_at = now()
     WHERE id_produto IN (201, 202);
    GET DIAGNOSTICS n = ROW_COUNT;
    IF n <> 2 THEN
        RAISE EXCEPTION 'hospitalares: % linhas; abortado', n;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.produtos WHERE id_produto = 2003 AND ativo IS TRUE) THEN
        RAISE EXCEPTION '2003 nao esta ativo; abortado';
    END IF;
    INSERT INTO public.site_produtos (id_produto, visivel_site, destaque, ordem, categoria_site, slug, titulo, descricao_curta, descricao)
    VALUES (2003, true, false, 170, 'cordoes', 'cordao-preto-com-mosquete', 'Cordão Preto com Mosquete',
        'Cordão preto liso, com mosquete plástico.',
        'Cordão preto liso para credenciais e crachás, com 80 cm e 9 mm de largura. Acompanha mosquete plástico.');

    INSERT INTO public.site_produtos_fotos (id_produto, caminho, ordem) VALUES
        (2003, 'produtos/2003/site/cracha-pvc-1-1200.webp', 0),
        (2003, 'produtos/2003/site/cordao-credencial-1-1200.webp', 1),
        (2003, 'produtos/2003/site/cordao-credencial-8-1200.webp', 2),
        (3003, 'produtos/3003/site/tirante-argola-4-1200.webp', 3),
        (3003, 'produtos/3003/site/tirante-pera-2-1200.webp', 4),
        (3003, 'produtos/3003/site/tirante-silicone-4-1200.webp', 5),
        (3003, 'produtos/3003/site/tirante-argola-2-1200.webp', 6),
        (3003, 'produtos/3003/site/tirante-silicone-2-1200.webp', 7);
    IF (SELECT count(*) FROM public.site_produtos_fotos WHERE id_produto = 3003) <> 8 THEN
        RAISE EXCEPTION 'galeria do 3003 nao ficou com 8; abortado';
    END IF;
END
$dados$;
