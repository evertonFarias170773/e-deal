-- Desfaz 20261130e_nome_fiscal_produto. NAO aplicado.
-- Publicar antes o codigo sem nome_fiscal (o catalogo e a NFS-e leem a coluna).
-- As colunas levam embora os nomes digitados: guarde-os antes, se preciso.
SET LOCAL lock_timeout = '5s';
DROP TRIGGER trg_produtos_proposta_nome_fiscal ON public.produtos_proposta;
DROP FUNCTION public.tg_produtos_proposta_nome_fiscal();
ALTER TABLE public.produtos_proposta DROP COLUMN nome_fiscal;
ALTER TABLE public.produtos DROP COLUMN nome_fiscal;
