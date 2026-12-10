-- 20261210a_cp_fornecedor_transportadora (autorizacao do Everton, 10/12/2026 - Contas a Pagar, etapa 1)
--
-- Decisao do Everton (10/12): no Contas a Pagar, "fornecedor" e qualquer cadastro com dados de
-- pagamento. Transportadora continua com a categoria TRANSPORTADORA (frete, Despachar e NF-e
-- dependem dela); nunca se troca a categoria nem se cria segundo cadastro para o mesmo CNPJ.
--   1. cp_fornecedor_salvar e cp_fornecedor_bloquear aceitam cadastro FORNECEDOR ou
--      TRANSPORTADORA. Cliente comum (CLIENTE, ORGAO_PUBLICO) continua recusado. Resto igual a
--      20261209d (CREATE OR REPLACE mantem o ACL: authenticated e service_role, sem anon/PUBLIC).
--   2. cp__cadastro_eh_fornecedor(id, categoria): categoria FORNECEDOR ou linha em
--      cp_fornecedores. SECURITY DEFINER porque a view da lista e security_invoker e a RLS de
--      cp_fornecedores esconderia a linha de quem nao tem contas_pagar.view; devolve so o booleano.
--   3. vw_cadastros_lista_completa ganha a coluna eh_fornecedor no fim (filtro "Fornecedores"
--      da lista de Cadastros). Demais colunas e security_invoker iguais.

SET LOCAL lock_timeout = '5s';

-- 1. RPCs ---------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.cp_fornecedor_salvar(p_id_cliente integer, p_dados jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_eh_adm boolean;
  v_cliente_id uuid;
  v_categoria text;
  v_atual public.cp_fornecedores;
  v_existe boolean;
  v_novo jsonb;
  v_antes jsonb;
  v_vazio boolean;
  v_status text;
  v_anteriores jsonb;
  v_forma text := upper(nullif(btrim(p_dados->>'forma_pagamento_padrao'), ''));
BEGIN
  PERFORM public.cp__exigir_permissao('contas_pagar.lancar');
  v_eh_adm := public.cp__tem_permissao('contas_pagar.admin');

  SELECT c.id, c.categoria INTO v_cliente_id, v_categoria
    FROM public.clientes c WHERE c.id_cliente = p_id_cliente;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cadastro % não encontrado.', p_id_cliente USING ERRCODE = 'P0002';
  END IF;
  IF v_categoria IS NULL OR v_categoria NOT IN ('FORNECEDOR', 'TRANSPORTADORA') THEN
    RAISE EXCEPTION 'Os dados de pagamento só valem para cadastro com a categoria Fornecedor ou Transportadora. Salve o cadastro com uma dessas categorias antes.'
      USING ERRCODE = '22023';
  END IF;

  v_novo := jsonb_build_object(
    'banco_codigo', nullif(btrim(p_dados->>'banco_codigo'), ''),
    'banco_nome', nullif(btrim(p_dados->>'banco_nome'), ''),
    'agencia', nullif(btrim(p_dados->>'agencia'), ''),
    'conta', nullif(btrim(p_dados->>'conta'), ''),
    'conta_tipo', upper(nullif(btrim(p_dados->>'conta_tipo'), '')),
    'titular_nome', nullif(btrim(p_dados->>'titular_nome'), ''),
    'titular_documento', nullif(regexp_replace(coalesce(p_dados->>'titular_documento', ''), '[^0-9]', '', 'g'), ''),
    'pix_tipo', upper(nullif(btrim(p_dados->>'pix_tipo'), '')),
    'pix_chave', nullif(btrim(p_dados->>'pix_chave'), '')
  );

  IF (v_novo->>'pix_tipo' IS NULL) <> (v_novo->>'pix_chave' IS NULL) THEN
    RAISE EXCEPTION 'Informe o tipo e a chave PIX juntos (ou deixe os dois em branco).' USING ERRCODE = '22023';
  END IF;

  SELECT NOT EXISTS (SELECT 1 FROM jsonb_each(v_novo) e WHERE e.value <> 'null'::jsonb) INTO v_vazio;

  SELECT * INTO v_atual FROM public.cp_fornecedores WHERE cliente_id = v_cliente_id FOR UPDATE;
  v_existe := FOUND;
  IF v_existe THEN
    v_antes := public.cp__fornecedor_dados_bancarios(v_atual);
  ELSE
    v_antes := jsonb_build_object(
      'banco_codigo', null, 'banco_nome', null, 'agencia', null, 'conta', null, 'conta_tipo', null,
      'titular_nome', null, 'titular_documento', null, 'pix_tipo', null, 'pix_chave', null);
  END IF;

  IF NOT v_existe THEN
    INSERT INTO public.cp_fornecedores (cliente_id, criado_por, atualizado_por)
    VALUES (v_cliente_id, v_uid, v_uid)
    RETURNING * INTO v_atual;
  END IF;

  UPDATE public.cp_fornecedores SET
    forma_pagamento_padrao = v_forma,
    condicoes_comerciais = nullif(btrim(p_dados->>'condicoes_comerciais'), ''),
    produtos_fornecidos = nullif(btrim(p_dados->>'produtos_fornecidos'), ''),
    observacoes = nullif(btrim(p_dados->>'observacoes'), ''),
    atualizado_por = v_uid,
    atualizado_em = now()
  WHERE cliente_id = v_cliente_id;

  IF v_novo IS DISTINCT FROM v_antes THEN
    IF v_eh_adm THEN
      v_status := CASE WHEN v_vazio THEN 'SEM_DADOS' ELSE 'CONFIRMADO' END;
      v_anteriores := null;
    ELSE
      v_status := 'PENDENTE';
      v_anteriores := CASE WHEN v_atual.dados_bancarios_status = 'PENDENTE'
                           THEN v_atual.dados_bancarios_anteriores
                           ELSE v_antes END;
    END IF;

    UPDATE public.cp_fornecedores SET
      banco_codigo = v_novo->>'banco_codigo',
      banco_nome = v_novo->>'banco_nome',
      agencia = v_novo->>'agencia',
      conta = v_novo->>'conta',
      conta_tipo = v_novo->>'conta_tipo',
      titular_nome = v_novo->>'titular_nome',
      titular_documento = v_novo->>'titular_documento',
      pix_tipo = v_novo->>'pix_tipo',
      pix_chave = v_novo->>'pix_chave',
      dados_bancarios_status = v_status,
      dados_bancarios_anteriores = v_anteriores,
      dados_bancarios_alterado_por = v_uid,
      dados_bancarios_alterado_em = now(),
      dados_bancarios_confirmado_por = CASE WHEN v_eh_adm THEN v_uid ELSE dados_bancarios_confirmado_por END,
      dados_bancarios_confirmado_em = CASE WHEN v_eh_adm THEN now() ELSE dados_bancarios_confirmado_em END
    WHERE cliente_id = v_cliente_id;
  END IF;

  RETURN public.cp_fornecedor_obter(p_id_cliente);
END;
$$;

CREATE OR REPLACE FUNCTION public.cp_fornecedor_bloquear(p_id_cliente integer, p_bloquear boolean, p_motivo text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_cliente_id uuid;
  v_categoria text;
BEGIN
  PERFORM public.cp__exigir_permissao('contas_pagar.admin');

  SELECT c.id, c.categoria INTO v_cliente_id, v_categoria
    FROM public.clientes c WHERE c.id_cliente = p_id_cliente;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cadastro % não encontrado.', p_id_cliente USING ERRCODE = 'P0002';
  END IF;
  IF v_categoria IS NULL OR v_categoria NOT IN ('FORNECEDOR', 'TRANSPORTADORA') THEN
    RAISE EXCEPTION 'Só cadastro com a categoria Fornecedor ou Transportadora pode ser bloqueado aqui.' USING ERRCODE = '22023';
  END IF;
  IF coalesce(p_bloquear, false) AND coalesce(btrim(p_motivo), '') = '' THEN
    RAISE EXCEPTION 'Informe o motivo do bloqueio.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.cp_fornecedores (cliente_id, criado_por, atualizado_por)
  VALUES (v_cliente_id, v_uid, v_uid)
  ON CONFLICT (cliente_id) DO NOTHING;

  UPDATE public.cp_fornecedores SET
    bloqueado = coalesce(p_bloquear, false),
    bloqueio_motivo = CASE WHEN coalesce(p_bloquear, false) THEN btrim(p_motivo) ELSE null END,
    bloqueado_por = v_uid,
    bloqueado_em = now(),
    atualizado_por = v_uid,
    atualizado_em = now()
  WHERE cliente_id = v_cliente_id;

  RETURN public.cp_fornecedor_obter(p_id_cliente);
END;
$$;

-- 2. Quem conta como fornecedor na lista ---------------------------------------------------

CREATE FUNCTION public.cp__cadastro_eh_fornecedor(p_cliente_id uuid, p_categoria text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  select coalesce(p_categoria = 'FORNECEDOR', false)
      or exists (select 1 from public.cp_fornecedores f where f.cliente_id = p_cliente_id);
$$;

REVOKE ALL ON FUNCTION public.cp__cadastro_eh_fornecedor(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cp__cadastro_eh_fornecedor(uuid, text) TO authenticated, service_role;

-- 3. View da lista de Cadastros: + eh_fornecedor no fim --------------------------------------

CREATE OR REPLACE VIEW public.vw_cadastros_lista_completa
WITH (security_invoker = true)
AS
 WITH pedidos_por_cliente AS (
         SELECT p.id_cliente,
            count(DISTINCT p.id_int) AS qtd_pedidos,
            max(p.created_at) AS ultimo_pedido_at
           FROM propostas p
          WHERE p.id_cliente IS NOT NULL AND p.status_interno = 'APROVADO'::text AND COALESCE(p.is_copia, false) = false
          GROUP BY p.id_cliente
        )
 SELECT c.id,
    c.id_cliente,
    c.id_cliente::text AS id_cliente_text,
    c.nome,
    c.fantasia,
    c.apelido,
    c.documento,
    regexp_replace(COALESCE(c.documento, ''::text), '\D'::text, ''::text, 'g'::text) AS documento_numeros,
    c.tipo_pessoa,
    c.categoria,
    c.ativo,
    c.restricao,
    c.cidade_uf,
    c.nome_vendedor,
    c.email,
    c.email_contato,
    c.email_financeiro,
    c.whatsapp_1,
    c.whatsapp_2,
    c.telefone_fixo,
    regexp_replace(COALESCE(c.whatsapp_1, ''::text), '\D'::text, ''::text, 'g'::text) AS whatsapp_1_numeros,
    regexp_replace(COALESCE(c.whatsapp_2, ''::text), '\D'::text, ''::text, 'g'::text) AS whatsapp_2_numeros,
    regexp_replace(COALESCE(c.telefone_fixo, ''::text), '\D'::text, ''::text, 'g'::text) AS telefone_fixo_numeros,
    c.credito,
    c.limite_credito,
    c.risco_credito,
    c.padrao_pagamento,
    c.data_fundacao,
    EXTRACT(day FROM c.data_fundacao)::integer AS dia_fundacao,
    EXTRACT(month FROM c.data_fundacao)::integer AS mes_fundacao,
    c.data_fundacao IS NOT NULL AND EXTRACT(day FROM c.data_fundacao) = EXTRACT(day FROM CURRENT_DATE) AND EXTRACT(month FROM c.data_fundacao) = EXTRACT(month FROM CURRENT_DATE) AS aniversariante_hoje,
    COALESCE(ppc.qtd_pedidos, 0::bigint) AS qtd_pedidos,
    ppc.ultimo_pedido_at::date AS data_ult_pedido,
    lower(concat_ws(' '::text, c.id_cliente::text, c.nome, c.fantasia, c.apelido, c.documento, regexp_replace(COALESCE(c.documento, ''::text), '\D'::text, ''::text, 'g'::text), c.cidade_uf, c.whatsapp_1, regexp_replace(COALESCE(c.whatsapp_1, ''::text), '\D'::text, ''::text, 'g'::text), c.whatsapp_2, regexp_replace(COALESCE(c.whatsapp_2, ''::text), '\D'::text, ''::text, 'g'::text), c.telefone_fixo, regexp_replace(COALESCE(c.telefone_fixo, ''::text), '\D'::text, ''::text, 'g'::text), c.email, c.email_contato)) AS busca_geral,
    public.cp__cadastro_eh_fornecedor(c.id, c.categoria) AS eh_fornecedor
   FROM clientes c
     LEFT JOIN pedidos_por_cliente ppc ON ppc.id_cliente = c.id_cliente;

-- ROLLBACK:
-- recriar a view com a definicao de 20260729_vw_cadastros_lista_completa (sem eh_fornecedor) - DROP COLUMN
--   em view nao existe: DROP VIEW + CREATE VIEW com o mesmo ACL;
-- DROP FUNCTION public.cp__cadastro_eh_fornecedor(uuid, text);
-- cp_fornecedor_salvar e cp_fornecedor_bloquear: voltar o teste para v_categoria IS DISTINCT FROM 'FORNECEDOR'
--   (corpo de 20261209d_cp_fornecedores).
