-- Catalogo do site: descricoes do 3003 (Tirante) e do 5002 (Impresso A3) como texto unico
-- por produto (autorizacao nominal do dono, 30/11/2026). So descricao e descricao_curta.
-- Aborta se o texto mudou desde a ultima rodada. ROLLBACK: textos antigos em audit.logs_v2.

DO $textos$
DECLARE
    n integer;
BEGIN
    UPDATE public.site_produtos
       SET descricao_curta = 'Caneca ou copo sempre à mão, com argola, gancho pêra ou silicone.',
           descricao = 'Tirante de 120 cm por 2 cm em poliéster, com a sua arte impressa por sublimação. Leva caneca, caldereta ou copo pendurado durante o evento, com argola, gancho pêra ou porta copo de silicone na ponta. O recipiente não acompanha o tirante.',
           updated_at = now()
     WHERE id_produto = 3003 AND updated_at = '2026-11-30 17:54:40.398799+00';
    GET DIAGNOSTICS n = ROW_COUNT;
    IF n <> 1 THEN RAISE EXCEPTION '3003 mudou; abortado'; END IF;

    UPDATE public.site_produtos
       SET descricao_curta = 'Cartazes e peças especiais em couchê, no formato A3.',
           descricao = 'Impresso digital A3 em papel couchê, só frente ou frente e verso. Serve para cartazes de divulgação, tags, cartões, bolachas de chopp e fichas retornáveis, com pedidos a partir de uma unidade. A arte é enviada por você.',
           updated_at = now()
     WHERE id_produto = 5002 AND updated_at = '2026-11-30 18:17:06.987258+00';
    GET DIAGNOSTICS n = ROW_COUNT;
    IF n <> 1 THEN RAISE EXCEPTION '5002 mudou; abortado'; END IF;
END
$textos$;
