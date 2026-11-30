-- Papel anon sem escrita em public.produtos e no bucket e-deal (autorizacao nominal do
-- dono, 30/11/2026). Leitura anon nao muda: portal do cliente e estacoes do NewProd leem
-- produtos como anon (select('*')), e a leitura das fotos continua publica.
--   1. produtos: sai todo privilegio do anon menos SELECT. A policy "geral" fica como esta.
--      As FKs ON DELETE SET NULL (formato, cor, gabarito) rodam como dono da tabela e nao
--      dependem deste GRANT.
--   2. e-deal: as policies de INSERT/UPDATE/DELETE do anon saem e as "geral" equivalentes
--      passam a valer so para authenticated. As _0 (SELECT) ficam intactas.
-- ANTES: produtos anon=arwdxtm; "e-deal 1ck4kic_1..3" TO anon; "geral 1ck4kic_1..3" TO public.
--
-- ROLLBACK:
--   GRANT INSERT, UPDATE, DELETE, REFERENCES, TRIGGER, MAINTAIN ON public.produtos TO anon;
--   ALTER POLICY "geral 1ck4kic_1" ON storage.objects TO public;
--   ALTER POLICY "geral 1ck4kic_2" ON storage.objects TO public;
--   ALTER POLICY "geral 1ck4kic_3" ON storage.objects TO public;
--   CREATE POLICY "e-deal 1ck4kic_1" ON storage.objects FOR INSERT TO anon WITH CHECK (bucket_id = 'e-deal');
--   CREATE POLICY "e-deal 1ck4kic_2" ON storage.objects FOR UPDATE TO anon USING (bucket_id = 'e-deal');
--   CREATE POLICY "e-deal 1ck4kic_3" ON storage.objects FOR DELETE TO anon USING (bucket_id = 'e-deal');

SET LOCAL lock_timeout = '5s';

DO $trava$
BEGIN
    IF (SELECT count(*) FROM pg_policies p
          JOIN (VALUES ('e-deal 1ck4kic_0','SELECT','{anon}'), ('e-deal 1ck4kic_1','INSERT','{anon}'),
                       ('e-deal 1ck4kic_2','UPDATE','{anon}'), ('e-deal 1ck4kic_3','DELETE','{anon}'),
                       ('geral 1ck4kic_0','SELECT','{public}'), ('geral 1ck4kic_1','INSERT','{public}'),
                       ('geral 1ck4kic_2','UPDATE','{public}'), ('geral 1ck4kic_3','DELETE','{public}')) AS e(nome, cmd, papeis)
            ON e.nome = p.policyname AND e.cmd = p.cmd AND e.papeis = p.roles::text
         WHERE p.schemaname = 'storage' AND p.tablename = 'objects'
           AND coalesce(p.qual, p.with_check) = '(bucket_id = ''e-deal''::text)') <> 8 THEN
        RAISE EXCEPTION 'policies do e-deal diferentes do levantamento de 30/11/2026; abortado';
    END IF;
END
$trava$;

REVOKE INSERT, UPDATE, DELETE, REFERENCES, TRIGGER, MAINTAIN ON public.produtos FROM anon;

DROP POLICY "e-deal 1ck4kic_1" ON storage.objects;
DROP POLICY "e-deal 1ck4kic_2" ON storage.objects;
DROP POLICY "e-deal 1ck4kic_3" ON storage.objects;
ALTER POLICY "geral 1ck4kic_1" ON storage.objects TO authenticated;
ALTER POLICY "geral 1ck4kic_2" ON storage.objects TO authenticated;
ALTER POLICY "geral 1ck4kic_3" ON storage.objects TO authenticated;
