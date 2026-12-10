-- 20261209d_cp_fornecedores (autorizacao nominal do Everton, 09/12/2026 - Contas a Pagar, etapa 1, P1)
--
-- Fornecedor = cadastro de public.clientes com categoria FORNECEDOR (mesma tela e mesma lista
-- de Cadastros). Os dados de pagamento ficam em public.cp_fornecedores, uma linha por cadastro.
--
--   1. Permissao: cp__tem_permissao repete a regra da tela (hasPermissao em
--      src/features/auth/usuarios.service.ts): perfil ativo com permissoes -> '*' ou a chave;
--      sem permissoes -> is_super_adm ou is_admin. cp__exigir_permissao chama
--      cc__assert_permissao E cp__tem_permissao: so cc__assert_permissao deixaria passar quem
--      tem usuarios.is_admin = true num perfil sem a chave (Administrador), e a decisao e que
--      as chaves contas_pagar.* sejam so do Super Administrador por enquanto.
--   2. clientes: indice unico parcial do documento (so digitos) SO entre categoria FORNECEDOR.
--      Clientes, transportadoras e orgaos publicos nao passam a recusar nada (ha 12 CNPJs
--      repetidos em 24 linhas de clientes). Hoje ha 0 fornecedores.
--   3. cp_fornecedores: forma de pagamento padrao, condicoes, produtos, dados bancarios e PIX,
--      situacao dos dados bancarios (SEM_DADOS / PENDENTE / CONFIRMADO), bloqueio.
--      Troca de dados bancarios por quem nao tem contas_pagar.admin fica PENDENTE ate o ADM
--      confirmar (ou recusar, o que devolve os dados anteriores). Troca feita pelo ADM ja nasce
--      CONFIRMADO. Decisao da Edina (09/12): a baixa do titulo fica bloqueada enquanto estiver
--      PENDENTE - a baixa nasce na P7 e le esta coluna.
--   4. RLS ligado; leitura so com contas_pagar.view; nenhuma politica de escrita (grava so por RPC).
--   5. Auditoria em audit.logs_v2 (como clientes).
--   6. RPCs SECURITY DEFINER: obter, salvar, confirmar, recusar, bloquear. EXECUTE so para
--      authenticated e service_role (sem anon nem PUBLIC).
-- Nenhum perfil de usuario e nenhuma categoria de cadastro existente sao alterados.

SET LOCAL lock_timeout = '5s';

-- 1. Permissao ---------------------------------------------------------------------------

CREATE FUNCTION public.cp__tem_permissao(p_chave text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  select case
    when u.user_id is null then false
    when p.id is not null
         and jsonb_typeof(p.permissoes) = 'array'
         and jsonb_array_length(p.permissoes) > 0
      then (p.permissoes ? '*') or (p.permissoes ? p_chave)
    else coalesce(u.is_super_adm, false) or coalesce(u.is_admin, false)
  end
  from (select auth.uid() as uid) a
  left join public.usuarios u on u.user_id = a.uid
  left join public.perfis p on p.id = u.id_perfil and p.ativo = true;
$$;

REVOKE ALL ON FUNCTION public.cp__tem_permissao(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cp__tem_permissao(text) TO authenticated, service_role;

CREATE FUNCTION public.cp__exigir_permissao(p_chave text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM public.cc__assert_permissao(auth.uid(), p_chave);
  IF NOT public.cp__tem_permissao(p_chave) THEN
    RAISE EXCEPTION 'PERM: sem permissão %', p_chave USING ERRCODE = '42501';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.cp__exigir_permissao(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cp__exigir_permissao(text) TO service_role;

-- 2. CPF/CNPJ unico so entre fornecedores ----------------------------------------------------

CREATE UNIQUE INDEX clientes_fornecedor_documento_unico
    ON public.clientes ((regexp_replace(documento, '[^0-9]', '', 'g')))
    WHERE categoria = 'FORNECEDOR'
      AND regexp_replace(coalesce(documento, ''), '[^0-9]', '', 'g') <> '';

-- 3. Tabela -------------------------------------------------------------------------------

CREATE TABLE public.cp_fornecedores (
    cliente_id uuid PRIMARY KEY REFERENCES public.clientes(id) ON DELETE RESTRICT,

    forma_pagamento_padrao text
        CHECK (forma_pagamento_padrao IN ('BOLETO', 'PIX', 'TRANSFERENCIA', 'DEBITO_AUTOMATICO', 'CARTAO_CREDITO', 'DINHEIRO')),
    condicoes_comerciais text,
    produtos_fornecidos text,
    observacoes text,

    banco_codigo text,
    banco_nome text,
    agencia text,
    conta text,
    conta_tipo text CHECK (conta_tipo IN ('CORRENTE', 'POUPANCA', 'PAGAMENTO')),
    titular_nome text,
    titular_documento text,
    pix_tipo text CHECK (pix_tipo IN ('CNPJ', 'CPF', 'EMAIL', 'TELEFONE', 'ALEATORIA')),
    pix_chave text,

    dados_bancarios_status text NOT NULL DEFAULT 'SEM_DADOS'
        CHECK (dados_bancarios_status IN ('SEM_DADOS', 'PENDENTE', 'CONFIRMADO')),
    -- Ultimos dados confirmados, guardados enquanto a troca esta PENDENTE (o ADM ve antes e depois).
    dados_bancarios_anteriores jsonb,
    dados_bancarios_alterado_por uuid,
    dados_bancarios_alterado_em timestamptz,
    dados_bancarios_confirmado_por uuid,
    dados_bancarios_confirmado_em timestamptz,
    dados_bancarios_recusado_por uuid,
    dados_bancarios_recusado_em timestamptz,
    dados_bancarios_recusa_motivo text,

    bloqueado boolean NOT NULL DEFAULT false,
    bloqueio_motivo text,
    bloqueado_por uuid,
    bloqueado_em timestamptz,

    criado_por uuid,
    criado_em timestamptz NOT NULL DEFAULT now(),
    atualizado_por uuid,
    atualizado_em timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT cp_fornecedores_bloqueio_com_motivo
        CHECK (NOT bloqueado OR coalesce(btrim(bloqueio_motivo), '') <> ''),
    CONSTRAINT cp_fornecedores_pix_completo
        CHECK ((pix_tipo IS NULL) = (pix_chave IS NULL))
);

COMMENT ON TABLE public.cp_fornecedores IS
  'Contas a Pagar: dados de pagamento do cadastro com categoria FORNECEDOR (1 linha por clientes.id). Grava so pelas RPCs cp_fornecedor_*.';

-- 4. RLS ----------------------------------------------------------------------------------

ALTER TABLE public.cp_fornecedores ENABLE ROW LEVEL SECURITY;

CREATE POLICY cp_fornecedores_leitura ON public.cp_fornecedores
    FOR SELECT TO authenticated
    USING (public.cp__tem_permissao('contas_pagar.view'));

-- 5. Auditoria ------------------------------------------------------------------------------

INSERT INTO audit.config_v2 (schema_name, table_name, enabled, ignored_columns)
VALUES ('public', 'cp_fornecedores', true, ARRAY[]::text[]);

CREATE TRIGGER trg_audit_cp_fornecedores
    AFTER INSERT OR DELETE OR UPDATE ON public.cp_fornecedores
    FOR EACH ROW EXECUTE FUNCTION audit.log_row_changes_v2();

-- 6. RPCs -----------------------------------------------------------------------------------

-- Os 9 campos bancarios como jsonb (null = vazio). Usado para comparar e para guardar o anterior.
CREATE FUNCTION public.cp__fornecedor_dados_bancarios(f public.cp_fornecedores)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  select jsonb_build_object(
    'banco_codigo', f.banco_codigo,
    'banco_nome', f.banco_nome,
    'agencia', f.agencia,
    'conta', f.conta,
    'conta_tipo', f.conta_tipo,
    'titular_nome', f.titular_nome,
    'titular_documento', f.titular_documento,
    'pix_tipo', f.pix_tipo,
    'pix_chave', f.pix_chave
  );
$$;

REVOKE ALL ON FUNCTION public.cp__fornecedor_dados_bancarios(public.cp_fornecedores) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cp__fornecedor_dados_bancarios(public.cp_fornecedores) TO service_role;

CREATE FUNCTION public.cp_fornecedor_obter(p_id_cliente integer)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_cliente_id uuid;
  v_categoria text;
  v_f public.cp_fornecedores;
BEGIN
  PERFORM public.cp__exigir_permissao('contas_pagar.view');

  SELECT c.id, c.categoria INTO v_cliente_id, v_categoria
    FROM public.clientes c WHERE c.id_cliente = p_id_cliente;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cadastro % não encontrado.', p_id_cliente USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_f FROM public.cp_fornecedores WHERE cliente_id = v_cliente_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('cliente_id', v_cliente_id, 'categoria', v_categoria, 'fornecedor', null);
  END IF;

  RETURN jsonb_build_object(
    'cliente_id', v_cliente_id,
    'categoria', v_categoria,
    'fornecedor', to_jsonb(v_f),
    'alterado_por_nome', (SELECT u.nome_usuario FROM public.usuarios u WHERE u.user_id = v_f.dados_bancarios_alterado_por),
    'confirmado_por_nome', (SELECT u.nome_usuario FROM public.usuarios u WHERE u.user_id = v_f.dados_bancarios_confirmado_por),
    'recusado_por_nome', (SELECT u.nome_usuario FROM public.usuarios u WHERE u.user_id = v_f.dados_bancarios_recusado_por),
    'bloqueado_por_nome', (SELECT u.nome_usuario FROM public.usuarios u WHERE u.user_id = v_f.bloqueado_por)
  );
END;
$$;

CREATE FUNCTION public.cp_fornecedor_salvar(p_id_cliente integer, p_dados jsonb)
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
  IF v_categoria IS DISTINCT FROM 'FORNECEDOR' THEN
    RAISE EXCEPTION 'Os dados de pagamento só valem para cadastro com a categoria Fornecedor. Salve o cadastro com a categoria Fornecedor antes.'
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
      -- Numa troca em cima de outra ainda pendente, o "anterior" continua o ultimo confirmado.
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

CREATE FUNCTION public.cp_fornecedor_confirmar_dados_bancarios(p_id_cliente integer)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_f public.cp_fornecedores;
  v_vazio boolean;
BEGIN
  PERFORM public.cp__exigir_permissao('contas_pagar.admin');

  SELECT f.* INTO v_f
    FROM public.cp_fornecedores f JOIN public.clientes c ON c.id = f.cliente_id
   WHERE c.id_cliente = p_id_cliente
   FOR UPDATE OF f;
  IF NOT FOUND OR v_f.dados_bancarios_status <> 'PENDENTE' THEN
    RAISE EXCEPTION 'Não há troca de dados bancários pendente neste fornecedor.' USING ERRCODE = '22023';
  END IF;

  SELECT NOT EXISTS (
    SELECT 1 FROM jsonb_each(public.cp__fornecedor_dados_bancarios(v_f)) e WHERE e.value <> 'null'::jsonb
  ) INTO v_vazio;

  UPDATE public.cp_fornecedores SET
    dados_bancarios_status = CASE WHEN v_vazio THEN 'SEM_DADOS' ELSE 'CONFIRMADO' END,
    dados_bancarios_anteriores = null,
    dados_bancarios_confirmado_por = v_uid,
    dados_bancarios_confirmado_em = now(),
    atualizado_por = v_uid,
    atualizado_em = now()
  WHERE cliente_id = v_f.cliente_id;

  RETURN public.cp_fornecedor_obter(p_id_cliente);
END;
$$;

CREATE FUNCTION public.cp_fornecedor_recusar_dados_bancarios(p_id_cliente integer, p_motivo text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_f public.cp_fornecedores;
  v_ant jsonb;
  v_vazio boolean;
BEGIN
  PERFORM public.cp__exigir_permissao('contas_pagar.admin');

  IF coalesce(btrim(p_motivo), '') = '' THEN
    RAISE EXCEPTION 'Informe o motivo da recusa.' USING ERRCODE = '22023';
  END IF;

  SELECT f.* INTO v_f
    FROM public.cp_fornecedores f JOIN public.clientes c ON c.id = f.cliente_id
   WHERE c.id_cliente = p_id_cliente
   FOR UPDATE OF f;
  IF NOT FOUND OR v_f.dados_bancarios_status <> 'PENDENTE' THEN
    RAISE EXCEPTION 'Não há troca de dados bancários pendente neste fornecedor.' USING ERRCODE = '22023';
  END IF;

  v_ant := coalesce(v_f.dados_bancarios_anteriores, '{}'::jsonb);
  SELECT NOT EXISTS (SELECT 1 FROM jsonb_each(v_ant) e WHERE e.value <> 'null'::jsonb) INTO v_vazio;

  UPDATE public.cp_fornecedores SET
    banco_codigo = v_ant->>'banco_codigo',
    banco_nome = v_ant->>'banco_nome',
    agencia = v_ant->>'agencia',
    conta = v_ant->>'conta',
    conta_tipo = v_ant->>'conta_tipo',
    titular_nome = v_ant->>'titular_nome',
    titular_documento = v_ant->>'titular_documento',
    pix_tipo = v_ant->>'pix_tipo',
    pix_chave = v_ant->>'pix_chave',
    dados_bancarios_status = CASE WHEN v_vazio THEN 'SEM_DADOS' ELSE 'CONFIRMADO' END,
    dados_bancarios_anteriores = null,
    dados_bancarios_recusado_por = v_uid,
    dados_bancarios_recusado_em = now(),
    dados_bancarios_recusa_motivo = btrim(p_motivo),
    atualizado_por = v_uid,
    atualizado_em = now()
  WHERE cliente_id = v_f.cliente_id;

  RETURN public.cp_fornecedor_obter(p_id_cliente);
END;
$$;

CREATE FUNCTION public.cp_fornecedor_bloquear(p_id_cliente integer, p_bloquear boolean, p_motivo text)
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
  IF v_categoria IS DISTINCT FROM 'FORNECEDOR' THEN
    RAISE EXCEPTION 'Só cadastro com a categoria Fornecedor pode ser bloqueado aqui.' USING ERRCODE = '22023';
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

REVOKE ALL ON FUNCTION public.cp_fornecedor_obter(integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.cp_fornecedor_salvar(integer, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.cp_fornecedor_confirmar_dados_bancarios(integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.cp_fornecedor_recusar_dados_bancarios(integer, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.cp_fornecedor_bloquear(integer, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cp_fornecedor_obter(integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.cp_fornecedor_salvar(integer, jsonb) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.cp_fornecedor_confirmar_dados_bancarios(integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.cp_fornecedor_recusar_dados_bancarios(integer, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.cp_fornecedor_bloquear(integer, boolean, text) TO authenticated, service_role;

-- ROLLBACK:
-- DROP FUNCTION public.cp_fornecedor_bloquear(integer, boolean, text);
-- DROP FUNCTION public.cp_fornecedor_recusar_dados_bancarios(integer, text);
-- DROP FUNCTION public.cp_fornecedor_confirmar_dados_bancarios(integer);
-- DROP FUNCTION public.cp_fornecedor_salvar(integer, jsonb);
-- DROP FUNCTION public.cp_fornecedor_obter(integer);
-- DROP TRIGGER trg_audit_cp_fornecedores ON public.cp_fornecedores;
-- DELETE FROM audit.config_v2 WHERE schema_name = 'public' AND table_name = 'cp_fornecedores';
-- DROP TABLE public.cp_fornecedores;  -- depois de DROP FUNCTION cp__fornecedor_dados_bancarios
-- DROP FUNCTION public.cp__fornecedor_dados_bancarios(public.cp_fornecedores);
-- DROP INDEX public.clientes_fornecedor_documento_unico;
-- DROP FUNCTION public.cp__exigir_permissao(text);
-- DROP FUNCTION public.cp__tem_permissao(text);
