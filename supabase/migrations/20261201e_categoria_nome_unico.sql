-- Nome unico de categoria e exclusao so de categoria sem produto (autorizacao nominal do dono, 01/12/2026).
--   * Nome igual sem diferenciar maiuscula, acento e espaco e recusado por indice unico.
--     Espaco no comeco ou no fim ja e recusado por site_categorias_nome_sem_espaco.
--     site_categorias_nome_key fica: e o alvo da chave estrangeira de produtos.
--   * DELETE so para logado que nao e consulta (o mesmo que ja altera), so de categoria sem
--     produto e nunca a ADM. A chave estrangeira de produtos tambem recusa.
--   * Nao muda linha nenhuma, nem produtos, variacoes, nome da ADM ou as permissoes existentes.
-- Aborta se ja houver nome repetido pela regra.
-- ROLLBACK: DROP INDEX public.site_categorias_nome_unico;
--           DROP POLICY site_categorias_apaga ON public.site_categorias;
--           DROP POLICY consulta_nao_apaga ON public.site_categorias;
--           REVOKE DELETE ON public.site_categorias FROM authenticated;

SET LOCAL lock_timeout = '5s';

CREATE UNIQUE INDEX site_categorias_nome_unico ON public.site_categorias (
    (lower(btrim(regexp_replace(regexp_replace(normalize(nome, NFD), '[\u0300-\u036f]', '', 'g'), '[\s\u00a0]+', ' ', 'g'))))
);

GRANT DELETE ON public.site_categorias TO authenticated;
CREATE POLICY site_categorias_apaga ON public.site_categorias FOR DELETE TO authenticated
    USING (auth.uid() IS NOT NULL
           AND slug <> 'adm'
           AND NOT EXISTS (SELECT 1 FROM public.produtos p WHERE p.categoria = site_categorias.nome));
CREATE POLICY consulta_nao_apaga ON public.site_categorias AS RESTRICTIVE FOR DELETE TO authenticated
    USING (NOT usuario_eh_perfil_consulta());
