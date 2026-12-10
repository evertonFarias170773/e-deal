-- 20261210c_cp_contas_bancarias_categorias (autorizacao do Everton, 10/12/2026 - Contas a Pagar, etapa 1, P2)
--
-- (20261210b foi a migration de desempenho recusada em 10/12; nunca aplicada, o nome nao foi usado.)
--
--   1. cp_contas_bancarias: contas das empresas que PAGAM (nao confundir com empresas.banco/conta, que
--      e a conta de RECEBIMENTO e nao e tocada aqui). Empresa, banco, agencia, conta, apelido, usos,
--      ativa, saldo inicial com data (os dois juntos ou nenhum), observacoes.
--   2. cp_categorias: plano de contas simples, em arvore (pai_id), com tipo e ativa. Sem carga: a
--      lista vem da Edina.
--   3. RLS ligado nas duas; leitura com contas_pagar.view (o auxiliar consulta, C03-Q2); nenhuma
--      politica de escrita. Gravacao so pelas RPCs, com contas_pagar.admin (cp__exigir_permissao).
--   4. Auditoria em audit.logs_v2.
--   5. Sem DELETE: conta e categoria se inativam.

SET LOCAL lock_timeout = '5s';

-- 1. Contas bancarias -----------------------------------------------------------------------

CREATE TABLE public.cp_contas_bancarias (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    empresa_id bigint NOT NULL REFERENCES public.empresas(id),
    banco_codigo text,
    banco_nome text NOT NULL CHECK (btrim(banco_nome) <> ''),
    agencia text,
    conta text,
    apelido text NOT NULL CHECK (btrim(apelido) <> ''),
    usos text[] NOT NULL DEFAULT '{}'::text[]
        CHECK (usos <@ ARRAY['BOLETOS_DDA', 'FOLHA', 'CONTRATOS_SERVICOS', 'IMPOSTOS', 'TRANSFERENCIAS', 'OUTROS']::text[]),
    ativa boolean NOT NULL DEFAULT true,
    saldo_inicial numeric(14, 2),
    saldo_inicial_data date,
    observacoes text,
    criado_por uuid,
    criado_em timestamptz NOT NULL DEFAULT now(),
    atualizado_por uuid,
    atualizado_em timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT cp_contas_bancarias_saldo_com_data
        CHECK ((saldo_inicial IS NULL) = (saldo_inicial_data IS NULL))
);

-- A mesma conta nao entra duas vezes na mesma empresa (conta sem numero fica de fora da trava).
CREATE UNIQUE INDEX cp_contas_bancarias_conta_unica
    ON public.cp_contas_bancarias (empresa_id, coalesce(banco_codigo, ''), coalesce(agencia, ''), conta)
    WHERE conta IS NOT NULL;

COMMENT ON TABLE public.cp_contas_bancarias IS
  'Contas a Pagar: contas bancarias de onde as empresas pagam. Grava so pela RPC cp_conta_bancaria_salvar. Nao e a conta de recebimento de public.empresas.';

-- 2. Categorias ----------------------------------------------------------------------------

CREATE TABLE public.cp_categorias (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    pai_id bigint REFERENCES public.cp_categorias(id),
    codigo text,
    nome text NOT NULL CHECK (btrim(nome) <> ''),
    tipo text NOT NULL
        CHECK (tipo IN ('OPERACIONAL', 'IMPOSTOS_ENCARGOS', 'PESSOAL', 'INVESTIMENTO_IMOBILIZADO', 'FINANCEIRA', 'OUTRA')),
    ativa boolean NOT NULL DEFAULT true,
    observacoes text,
    criado_por uuid,
    criado_em timestamptz NOT NULL DEFAULT now(),
    atualizado_por uuid,
    atualizado_em timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT cp_categorias_nao_e_pai_de_si CHECK (pai_id IS DISTINCT FROM id)
);

CREATE UNIQUE INDEX cp_categorias_nome_unico_no_nivel
    ON public.cp_categorias (coalesce(pai_id, 0), lower(btrim(nome)));
CREATE UNIQUE INDEX cp_categorias_codigo_unico
    ON public.cp_categorias (codigo) WHERE codigo IS NOT NULL;

COMMENT ON TABLE public.cp_categorias IS
  'Contas a Pagar: plano de contas simples em arvore. Grava so pela RPC cp_categoria_salvar.';

-- 3. RLS ----------------------------------------------------------------------------------

ALTER TABLE public.cp_contas_bancarias ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cp_categorias ENABLE ROW LEVEL SECURITY;

CREATE POLICY cp_contas_bancarias_leitura ON public.cp_contas_bancarias
    FOR SELECT TO authenticated
    USING (public.cp__tem_permissao('contas_pagar.view'));

CREATE POLICY cp_categorias_leitura ON public.cp_categorias
    FOR SELECT TO authenticated
    USING (public.cp__tem_permissao('contas_pagar.view'));

-- 4. Auditoria ------------------------------------------------------------------------------

INSERT INTO audit.config_v2 (schema_name, table_name, enabled, ignored_columns) VALUES
    ('public', 'cp_contas_bancarias', true, ARRAY[]::text[]),
    ('public', 'cp_categorias', true, ARRAY[]::text[]);

CREATE TRIGGER trg_audit_cp_contas_bancarias
    AFTER INSERT OR DELETE OR UPDATE ON public.cp_contas_bancarias
    FOR EACH ROW EXECUTE FUNCTION audit.log_row_changes_v2();

CREATE TRIGGER trg_audit_cp_categorias
    AFTER INSERT OR DELETE OR UPDATE ON public.cp_categorias
    FOR EACH ROW EXECUTE FUNCTION audit.log_row_changes_v2();

-- 5. RPCs -----------------------------------------------------------------------------------

-- p_id null = nova conta. Devolve a linha gravada.
CREATE FUNCTION public.cp_conta_bancaria_salvar(p_id bigint, p_dados jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_id bigint;
  v_usos text[];
  v_saldo numeric(14, 2);
  v_saldo_data date;
  v_linha public.cp_contas_bancarias;
BEGIN
  PERFORM public.cp__exigir_permissao('contas_pagar.admin');

  IF NOT EXISTS (SELECT 1 FROM public.empresas e WHERE e.id = (p_dados->>'empresa_id')::bigint) THEN
    RAISE EXCEPTION 'Escolha a empresa da conta.' USING ERRCODE = '22023';
  END IF;
  IF coalesce(btrim(p_dados->>'banco_nome'), '') = '' THEN
    RAISE EXCEPTION 'Informe o banco.' USING ERRCODE = '22023';
  END IF;
  IF coalesce(btrim(p_dados->>'apelido'), '') = '' THEN
    RAISE EXCEPTION 'Informe o apelido da conta.' USING ERRCODE = '22023';
  END IF;

  SELECT coalesce(array_agg(DISTINCT upper(btrim(u))), '{}'::text[]) INTO v_usos
    FROM jsonb_array_elements_text(coalesce(p_dados->'usos', '[]'::jsonb)) u
   WHERE btrim(u) <> '';

  v_saldo := nullif(btrim(coalesce(p_dados->>'saldo_inicial', '')), '')::numeric(14, 2);
  v_saldo_data := nullif(btrim(coalesce(p_dados->>'saldo_inicial_data', '')), '')::date;
  IF (v_saldo IS NULL) <> (v_saldo_data IS NULL) THEN
    RAISE EXCEPTION 'Informe o saldo inicial e a data do saldo juntos (ou deixe os dois em branco).' USING ERRCODE = '22023';
  END IF;

  IF p_id IS NULL THEN
    INSERT INTO public.cp_contas_bancarias (empresa_id, banco_codigo, banco_nome, agencia, conta, apelido, usos, ativa,
                                            saldo_inicial, saldo_inicial_data, observacoes, criado_por, atualizado_por)
    VALUES ((p_dados->>'empresa_id')::bigint,
            nullif(btrim(p_dados->>'banco_codigo'), ''), btrim(p_dados->>'banco_nome'),
            nullif(btrim(p_dados->>'agencia'), ''), nullif(btrim(p_dados->>'conta'), ''),
            btrim(p_dados->>'apelido'), v_usos, coalesce((p_dados->>'ativa')::boolean, true),
            v_saldo, v_saldo_data, nullif(btrim(p_dados->>'observacoes'), ''), v_uid, v_uid)
    RETURNING id INTO v_id;
  ELSE
    UPDATE public.cp_contas_bancarias SET
      empresa_id = (p_dados->>'empresa_id')::bigint,
      banco_codigo = nullif(btrim(p_dados->>'banco_codigo'), ''),
      banco_nome = btrim(p_dados->>'banco_nome'),
      agencia = nullif(btrim(p_dados->>'agencia'), ''),
      conta = nullif(btrim(p_dados->>'conta'), ''),
      apelido = btrim(p_dados->>'apelido'),
      usos = v_usos,
      ativa = coalesce((p_dados->>'ativa')::boolean, true),
      saldo_inicial = v_saldo,
      saldo_inicial_data = v_saldo_data,
      observacoes = nullif(btrim(p_dados->>'observacoes'), ''),
      atualizado_por = v_uid,
      atualizado_em = now()
    WHERE id = p_id
    RETURNING id INTO v_id;
    IF v_id IS NULL THEN
      RAISE EXCEPTION 'Conta % não encontrada.', p_id USING ERRCODE = 'P0002';
    END IF;
  END IF;

  SELECT * INTO v_linha FROM public.cp_contas_bancarias WHERE id = v_id;
  RETURN to_jsonb(v_linha);
EXCEPTION
  WHEN unique_violation THEN
    RAISE EXCEPTION 'Esta conta já está cadastrada nesta empresa.' USING ERRCODE = '23505';
END;
$$;

-- p_id null = nova categoria. Recusa pai inexistente, ciclo e inativar com filha ativa.
CREATE FUNCTION public.cp_categoria_salvar(p_id bigint, p_dados jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_id bigint;
  v_pai bigint := nullif(btrim(coalesce(p_dados->>'pai_id', '')), '')::bigint;
  v_ativa boolean := coalesce((p_dados->>'ativa')::boolean, true);
  v_tipo text := upper(btrim(coalesce(p_dados->>'tipo', '')));
  v_linha public.cp_categorias;
BEGIN
  PERFORM public.cp__exigir_permissao('contas_pagar.admin');

  IF coalesce(btrim(p_dados->>'nome'), '') = '' THEN
    RAISE EXCEPTION 'Informe o nome da categoria.' USING ERRCODE = '22023';
  END IF;
  IF v_tipo = '' THEN
    RAISE EXCEPTION 'Escolha o tipo da categoria.' USING ERRCODE = '22023';
  END IF;

  IF v_pai IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM public.cp_categorias c WHERE c.id = v_pai) THEN
      RAISE EXCEPTION 'Categoria-mãe não encontrada.' USING ERRCODE = '22023';
    END IF;
    IF p_id IS NOT NULL AND (v_pai = p_id OR EXISTS (
         WITH RECURSIVE desc_ AS (
           SELECT c.id FROM public.cp_categorias c WHERE c.pai_id = p_id
           UNION ALL
           SELECT c.id FROM public.cp_categorias c JOIN desc_ d ON c.pai_id = d.id
         )
         SELECT 1 FROM desc_ WHERE desc_.id = v_pai)) THEN
      RAISE EXCEPTION 'A categoria não pode ficar dentro dela mesma nem de uma categoria filha dela.' USING ERRCODE = '22023';
    END IF;
  END IF;

  IF p_id IS NOT NULL AND NOT v_ativa
     AND EXISTS (SELECT 1 FROM public.cp_categorias c WHERE c.pai_id = p_id AND c.ativa) THEN
    RAISE EXCEPTION 'Inative antes as categorias filhas desta categoria.' USING ERRCODE = '22023';
  END IF;

  IF p_id IS NULL THEN
    INSERT INTO public.cp_categorias (pai_id, codigo, nome, tipo, ativa, observacoes, criado_por, atualizado_por)
    VALUES (v_pai, nullif(btrim(p_dados->>'codigo'), ''), btrim(p_dados->>'nome'), v_tipo, v_ativa,
            nullif(btrim(p_dados->>'observacoes'), ''), v_uid, v_uid)
    RETURNING id INTO v_id;
  ELSE
    UPDATE public.cp_categorias SET
      pai_id = v_pai,
      codigo = nullif(btrim(p_dados->>'codigo'), ''),
      nome = btrim(p_dados->>'nome'),
      tipo = v_tipo,
      ativa = v_ativa,
      observacoes = nullif(btrim(p_dados->>'observacoes'), ''),
      atualizado_por = v_uid,
      atualizado_em = now()
    WHERE id = p_id
    RETURNING id INTO v_id;
    IF v_id IS NULL THEN
      RAISE EXCEPTION 'Categoria % não encontrada.', p_id USING ERRCODE = 'P0002';
    END IF;
  END IF;

  SELECT * INTO v_linha FROM public.cp_categorias WHERE id = v_id;
  RETURN to_jsonb(v_linha);
EXCEPTION
  WHEN unique_violation THEN
    RAISE EXCEPTION 'Já existe uma categoria com este nome no mesmo nível, ou com este código.' USING ERRCODE = '23505';
END;
$$;

REVOKE ALL ON FUNCTION public.cp_conta_bancaria_salvar(bigint, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.cp_categoria_salvar(bigint, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cp_conta_bancaria_salvar(bigint, jsonb) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.cp_categoria_salvar(bigint, jsonb) TO authenticated, service_role;

-- ROLLBACK:
-- DROP FUNCTION public.cp_categoria_salvar(bigint, jsonb);
-- DROP FUNCTION public.cp_conta_bancaria_salvar(bigint, jsonb);
-- DROP TRIGGER trg_audit_cp_categorias ON public.cp_categorias;
-- DROP TRIGGER trg_audit_cp_contas_bancarias ON public.cp_contas_bancarias;
-- DELETE FROM audit.config_v2 WHERE schema_name = 'public' AND table_name IN ('cp_contas_bancarias', 'cp_categorias');
-- DROP TABLE public.cp_categorias;
-- DROP TABLE public.cp_contas_bancarias;
