-- Nome na nota fiscal, por produto (30/11/2026). Pedido da Edina, regra do Everton.
--
-- produtos.nome_fiscal: texto livre e opcional, editado no catalogo.
-- produtos_proposta.nome_fiscal: copia feita quando o item ENTRA na proposta (como
--   ncm, cfop e is_estoque). A NF-e e a NFS-e usam a copia como descricao do item;
--   vazia, usam o nome de hoje. Mudar o cadastro depois nao muda item ja vendido.
--
-- A copia e por gatilho porque ha tres portas de entrada: o Salvar da proposta, a
-- copia de pedido (copiar_proposta_v2) e a API da Lisiton (lisiton_criar_pedido).
-- Item que ja existe so recebe nome quando TROCA DE PRODUTO: sem isso, ele sairia na
-- nota com o nome do produto anterior.
--
-- NAO preenche nada que ja existe. Nao altera nenhuma funcao existente, RLS ou grant.
-- ROLLBACK: supabase/manutencao/nome-fiscal-produto-rollback/rollback.sql

SET LOCAL lock_timeout = '5s';

ALTER TABLE public.produtos ADD COLUMN nome_fiscal text;
ALTER TABLE public.produtos_proposta ADD COLUMN nome_fiscal text;

COMMENT ON COLUMN public.produtos.nome_fiscal IS
  'Nome na nota fiscal (NF-e e NFS-e). Opcional: vazio = nome do produto.';
COMMENT ON COLUMN public.produtos_proposta.nome_fiscal IS
  'Copia de produtos.nome_fiscal quando o item entrou na proposta. Nulo = a nota usa nome_produto.';

-- SECURITY DEFINER: a copia nao depende de quem grava o item poder ler o catalogo.
CREATE FUNCTION public.tg_produtos_proposta_nome_fiscal()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.id_produto IS NOT DISTINCT FROM OLD.id_produto THEN
    RETURN NEW;
  END IF;

  NEW.nome_fiscal := (
    SELECT CASE WHEN btrim(p.nome_fiscal) <> '' THEN p.nome_fiscal END
      FROM public.produtos p
     WHERE p.id_produto = NEW.id_produto
     ORDER BY p.id
     LIMIT 1
  );
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.tg_produtos_proposta_nome_fiscal() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_produtos_proposta_nome_fiscal
  BEFORE INSERT OR UPDATE OF id_produto ON public.produtos_proposta
  FOR EACH ROW EXECUTE FUNCTION public.tg_produtos_proposta_nome_fiscal();
