-- 20261210d_cp_titulos_parcelas (autorizacao do Everton, 10/12/2026 - Contas a Pagar, etapa 1, P3)
--
--   1. cp_titulos: obrigacao a pagar (empresa, fornecedor = linha em cp_fornecedores, origem, tipo de
--      documento, numero, serie, chave de acesso, emissao, competencia, total, categoria, conta
--      prevista, forma de pagamento, situacao RASCUNHO -> AGUARDANDO_APROVACAO -> APROVADO ->
--      QUITADO, ou CANCELADO). Nesta parte o titulo para em AGUARDANDO_APROVACAO (aprovacao = P6,
--      baixa = P7).
--   2. cp_parcelas: vencimento, valor, desconto, acrescimo, codigo de barras (44 digitos, normalizado
--      da linha digitavel), linha digitavel como digitada, PIX, situacao ABERTA / PAGA /
--      PENDENTE_CONFERENCIA / CANCELADA. Soma das parcelas = total do titulo (conferida na RPC, unica
--      porta de escrita).
--   3. Duplicidade (bloqueia no banco, indices unicos):
--        - chave de acesso por empresa, em titulo nao cancelado;
--        - empresa + fornecedor + tipo + numero + serie (numero sem zeros a esquerda), em titulo nao
--          cancelado;
--        - codigo de barras em parcela nao cancelada.
--      Semelhante (avisa e exige motivo, que fica gravado): mesmo fornecedor, mesmo valor de parcela e
--      vencimento a ate 3 dias de uma parcela nao cancelada de outro titulo.
--   4. Categoria opcional por enquanto: cp__categoria_obrigatoria() devolve false. Para obrigar, basta
--      trocar o corpo para "select true" (a RPC e a tela leem essa funcao).
--   5. Fornecedor bloqueado nao recebe titulo novo. Cadastro inativo pode (Correios 663 e Expresso Sao
--      Miguel 120027 cobram pelo DDA).
--   6. RLS (leitura com contas_pagar.view, sem politica de escrita), auditoria, RPCs com
--      contas_pagar.lancar, sem anon/PUBLIC. vw_cp_parcelas (security_invoker) para a lista.

SET LOCAL lock_timeout = '5s';

-- Funcoes auxiliares --------------------------------------------------------------------------

CREATE FUNCTION public.cp__categoria_obrigatoria()
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$ select false $$;

REVOKE ALL ON FUNCTION public.cp__categoria_obrigatoria() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cp__categoria_obrigatoria() TO authenticated, service_role;

-- Numero do documento para comparar: so letras e digitos, maiusculo, sem zeros a esquerda.
CREATE FUNCTION public.cp__numero_normalizado(p text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  select nullif(ltrim(regexp_replace(upper(coalesce(p, '')), '[^0-9A-Z]', '', 'g'), '0'), '')
$$;

REVOKE ALL ON FUNCTION public.cp__numero_normalizado(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cp__numero_normalizado(text) TO authenticated, service_role;

-- Codigo de barras de 44 digitos a partir do que foi digitado: 44 (codigo de barras), 47 (linha
-- digitavel de boleto bancario) ou 48 (arrecadacao/convenio, 4 blocos de 11 + DV). Vazio = null.
CREATE FUNCTION public.cp__codigo_barras(p text)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE d text := regexp_replace(coalesce(p, ''), '[^0-9]', '', 'g');
BEGIN
  IF d = '' THEN RETURN null; END IF;
  IF length(d) = 44 THEN RETURN d; END IF;
  IF length(d) = 47 THEN
    RETURN substr(d, 1, 4) || substr(d, 33, 1) || substr(d, 34, 14) || substr(d, 5, 5) || substr(d, 11, 10) || substr(d, 22, 10);
  END IF;
  IF length(d) = 48 THEN
    RETURN substr(d, 1, 11) || substr(d, 13, 11) || substr(d, 25, 11) || substr(d, 37, 11);
  END IF;
  RAISE EXCEPTION 'Código de barras ou linha digitável inválido: precisa ter 44, 47 ou 48 dígitos (tem %).', length(d)
    USING ERRCODE = '22023';
END;
$$;

REVOKE ALL ON FUNCTION public.cp__codigo_barras(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cp__codigo_barras(text) TO authenticated, service_role;

-- 1. Titulos --------------------------------------------------------------------------------

CREATE TABLE public.cp_titulos (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    empresa_id bigint NOT NULL REFERENCES public.empresas(id),
    fornecedor_id uuid NOT NULL REFERENCES public.cp_fornecedores(cliente_id),
    origem text NOT NULL DEFAULT 'MANUAL' CHECK (origem IN ('MANUAL', 'XML', 'RECORRENCIA')),
    tipo_documento text NOT NULL
        CHECK (tipo_documento IN ('NFE', 'NFSE', 'BOLETO', 'FATURA', 'RECIBO', 'CONTRATO', 'SEM_DOCUMENTO')),
    numero_documento text,
    serie text,
    chave_acesso text CHECK (chave_acesso ~ '^[0-9]{44}$'),
    data_emissao date,
    competencia date CHECK (competencia IS NULL OR extract(day FROM competencia) = 1),
    valor_total numeric(14, 2) NOT NULL CHECK (valor_total > 0),
    categoria_id bigint REFERENCES public.cp_categorias(id),
    conta_prevista_id bigint REFERENCES public.cp_contas_bancarias(id),
    forma_pagamento text
        CHECK (forma_pagamento IN ('BOLETO', 'PIX', 'TRANSFERENCIA', 'DEBITO_AUTOMATICO', 'CARTAO_CREDITO', 'DINHEIRO')),
    descricao text,
    observacoes text,
    situacao text NOT NULL DEFAULT 'RASCUNHO'
        CHECK (situacao IN ('RASCUNHO', 'AGUARDANDO_APROVACAO', 'APROVADO', 'QUITADO', 'CANCELADO')),
    enviado_aprovacao_por uuid,
    enviado_aprovacao_em timestamptz,
    semelhante_motivo text,
    semelhante_titulos bigint[],
    semelhante_confirmado_por uuid,
    semelhante_confirmado_em timestamptz,
    cancelado_motivo text,
    cancelado_por uuid,
    cancelado_em timestamptz,
    criado_por uuid,
    criado_em timestamptz NOT NULL DEFAULT now(),
    atualizado_por uuid,
    atualizado_em timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT cp_titulos_cancelado_com_motivo
        CHECK (situacao <> 'CANCELADO' OR coalesce(btrim(cancelado_motivo), '') <> '')
);

CREATE UNIQUE INDEX cp_titulos_chave_unica
    ON public.cp_titulos (empresa_id, chave_acesso)
    WHERE chave_acesso IS NOT NULL AND situacao <> 'CANCELADO';

CREATE UNIQUE INDEX cp_titulos_documento_unico
    ON public.cp_titulos (empresa_id, fornecedor_id, tipo_documento,
                          public.cp__numero_normalizado(numero_documento), coalesce(public.cp__numero_normalizado(serie), ''))
    WHERE public.cp__numero_normalizado(numero_documento) IS NOT NULL AND situacao <> 'CANCELADO';

CREATE INDEX cp_titulos_fornecedor ON public.cp_titulos (fornecedor_id);

COMMENT ON TABLE public.cp_titulos IS
  'Contas a Pagar: titulos (obrigacoes). Grava so pelas RPCs cp_titulo_salvar e cp_titulo_cancelar.';

-- 2. Parcelas -------------------------------------------------------------------------------

CREATE TABLE public.cp_parcelas (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    titulo_id bigint NOT NULL REFERENCES public.cp_titulos(id),
    numero smallint NOT NULL CHECK (numero > 0),
    vencimento date NOT NULL,
    valor numeric(14, 2) NOT NULL CHECK (valor > 0),
    desconto numeric(14, 2) NOT NULL DEFAULT 0 CHECK (desconto >= 0),
    acrescimo numeric(14, 2) NOT NULL DEFAULT 0 CHECK (acrescimo >= 0),
    codigo_barras text CHECK (codigo_barras ~ '^[0-9]{44}$'),
    linha_digitavel text,
    pix_copia_cola text,
    situacao text NOT NULL DEFAULT 'ABERTA'
        CHECK (situacao IN ('ABERTA', 'PAGA', 'PENDENTE_CONFERENCIA', 'CANCELADA')),
    observacoes text,
    criado_por uuid,
    criado_em timestamptz NOT NULL DEFAULT now(),
    atualizado_por uuid,
    atualizado_em timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT cp_parcelas_numero_unico UNIQUE (titulo_id, numero)
);

CREATE UNIQUE INDEX cp_parcelas_codigo_barras_unico
    ON public.cp_parcelas (codigo_barras)
    WHERE codigo_barras IS NOT NULL AND situacao <> 'CANCELADA';

CREATE INDEX cp_parcelas_vencimento ON public.cp_parcelas (vencimento);

COMMENT ON TABLE public.cp_parcelas IS
  'Contas a Pagar: parcelas do titulo. Soma de valor = cp_titulos.valor_total (conferida em cp_titulo_salvar).';

-- 3. RLS e auditoria -------------------------------------------------------------------------

ALTER TABLE public.cp_titulos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cp_parcelas ENABLE ROW LEVEL SECURITY;

CREATE POLICY cp_titulos_leitura ON public.cp_titulos
    FOR SELECT TO authenticated USING (public.cp__tem_permissao('contas_pagar.view'));
CREATE POLICY cp_parcelas_leitura ON public.cp_parcelas
    FOR SELECT TO authenticated USING (public.cp__tem_permissao('contas_pagar.view'));

INSERT INTO audit.config_v2 (schema_name, table_name, enabled, ignored_columns) VALUES
    ('public', 'cp_titulos', true, ARRAY[]::text[]),
    ('public', 'cp_parcelas', true, ARRAY[]::text[]);

CREATE TRIGGER trg_audit_cp_titulos
    AFTER INSERT OR DELETE OR UPDATE ON public.cp_titulos
    FOR EACH ROW EXECUTE FUNCTION audit.log_row_changes_v2();
CREATE TRIGGER trg_audit_cp_parcelas
    AFTER INSERT OR DELETE OR UPDATE ON public.cp_parcelas
    FOR EACH ROW EXECUTE FUNCTION audit.log_row_changes_v2();

-- 4. View da lista (uma linha por parcela) ---------------------------------------------------

CREATE VIEW public.vw_cp_parcelas
WITH (security_invoker = true)
AS
SELECT p.id AS parcela_id,
       p.titulo_id,
       p.numero AS parcela_numero,
       (SELECT count(*) FROM public.cp_parcelas p2 WHERE p2.titulo_id = p.titulo_id) AS parcelas_total,
       p.vencimento,
       p.valor,
       p.desconto,
       p.acrescimo,
       (p.valor - p.desconto + p.acrescimo) AS valor_a_pagar,
       p.situacao AS parcela_situacao,
       p.codigo_barras IS NOT NULL AS tem_codigo_barras,
       p.pix_copia_cola IS NOT NULL AS tem_pix,
       t.situacao AS titulo_situacao,
       t.empresa_id,
       coalesce(e.nome_fantasia, e.empresa) AS empresa_nome,
       t.fornecedor_id,
       c.id_cliente AS fornecedor_codigo,
       coalesce(nullif(c.fantasia, ''), c.nome) AS fornecedor_nome,
       c.nome AS fornecedor_razao,
       c.documento AS fornecedor_documento,
       t.tipo_documento,
       t.numero_documento,
       t.serie,
       t.valor_total,
       t.categoria_id,
       cat.nome AS categoria_nome,
       t.forma_pagamento,
       t.conta_prevista_id,
       t.semelhante_motivo IS NOT NULL AS semelhante_confirmado,
       t.criado_em,
       lower(concat_ws(' ', c.id_cliente::text, c.nome, c.fantasia, c.documento, t.numero_documento, t.descricao)) AS busca
  FROM public.cp_parcelas p
  JOIN public.cp_titulos t ON t.id = p.titulo_id
  JOIN public.clientes c ON c.id = t.fornecedor_id
  LEFT JOIN public.empresas e ON e.id = t.empresa_id
  LEFT JOIN public.cp_categorias cat ON cat.id = t.categoria_id;

-- 5. RPCs -----------------------------------------------------------------------------------

-- Grava (novo ou edicao antes da aprovacao) o titulo e TODAS as parcelas.
-- p_dados.situacao: RASCUNHO ou AGUARDANDO_APROVACAO.
-- p_motivo_semelhante: obrigatorio quando ha titulo semelhante (mesmo fornecedor, mesmo valor de
-- parcela, vencimento a ate 3 dias). Sem ele, nada e gravado e a resposta traz os semelhantes.
CREATE FUNCTION public.cp_titulo_salvar(p_id bigint, p_dados jsonb, p_parcelas jsonb, p_motivo_semelhante text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_atual public.cp_titulos;
  v_id bigint;
  v_empresa bigint := nullif(btrim(coalesce(p_dados->>'empresa_id', '')), '')::bigint;
  v_forn uuid := nullif(btrim(coalesce(p_dados->>'fornecedor_id', '')), '')::uuid;
  v_tipo text := upper(btrim(coalesce(p_dados->>'tipo_documento', '')));
  v_numero text := nullif(btrim(coalesce(p_dados->>'numero_documento', '')), '');
  v_serie text := nullif(btrim(coalesce(p_dados->>'serie', '')), '');
  v_chave text := nullif(regexp_replace(coalesce(p_dados->>'chave_acesso', ''), '[^0-9]', '', 'g'), '');
  v_total numeric(14, 2) := nullif(btrim(coalesce(p_dados->>'valor_total', '')), '')::numeric(14, 2);
  v_categoria bigint := nullif(btrim(coalesce(p_dados->>'categoria_id', '')), '')::bigint;
  v_conta bigint := nullif(btrim(coalesce(p_dados->>'conta_prevista_id', '')), '')::bigint;
  v_situacao text := upper(btrim(coalesce(p_dados->>'situacao', 'RASCUNHO')));
  v_competencia date;
  v_forn_bloqueado boolean;
  v_soma numeric(14, 2) := 0;
  v_qtd int;
  v_parc jsonb;
  v_cb text;
  v_dup record;
  v_semelhantes jsonb := '[]'::jsonb;
  v_n int := 0;
  v_norm jsonb := '[]'::jsonb;
  v_restricao text;
BEGIN
  PERFORM public.cp__exigir_permissao('contas_pagar.lancar');

  IF v_situacao NOT IN ('RASCUNHO', 'AGUARDANDO_APROVACAO') THEN
    RAISE EXCEPTION 'Situação inválida para lançamento: %.', v_situacao USING ERRCODE = '22023';
  END IF;

  IF p_id IS NOT NULL THEN
    SELECT * INTO v_atual FROM public.cp_titulos WHERE id = p_id FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Título % não encontrado.', p_id USING ERRCODE = 'P0002';
    END IF;
    IF v_atual.situacao NOT IN ('RASCUNHO', 'AGUARDANDO_APROVACAO') THEN
      RAISE EXCEPTION 'Título % já está % e não pode ser alterado aqui.', p_id, lower(replace(v_atual.situacao, '_', ' '))
        USING ERRCODE = '22023';
    END IF;
  END IF;

  -- Cabecalho
  IF v_empresa IS NULL OR NOT EXISTS (SELECT 1 FROM public.empresas e WHERE e.id = v_empresa) THEN
    RAISE EXCEPTION 'Escolha a empresa do título.' USING ERRCODE = '22023';
  END IF;
  SELECT f.bloqueado INTO v_forn_bloqueado FROM public.cp_fornecedores f WHERE f.cliente_id = v_forn;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Escolha um fornecedor com dados de pagamento (cadastro Fornecedor ou Transportadora).' USING ERRCODE = '22023';
  END IF;
  IF v_forn_bloqueado AND (p_id IS NULL OR v_atual.fornecedor_id IS DISTINCT FROM v_forn) THEN
    RAISE EXCEPTION 'Fornecedor bloqueado: não recebe título novo.' USING ERRCODE = '22023';
  END IF;
  IF v_tipo = '' THEN
    RAISE EXCEPTION 'Escolha o tipo de documento.' USING ERRCODE = '22023';
  END IF;
  IF v_chave IS NOT NULL AND length(v_chave) <> 44 THEN
    RAISE EXCEPTION 'A chave de acesso precisa ter 44 dígitos.' USING ERRCODE = '22023';
  END IF;
  IF v_total IS NULL OR v_total <= 0 THEN
    RAISE EXCEPTION 'Informe o valor total do título.' USING ERRCODE = '22023';
  END IF;
  IF v_categoria IS NULL AND public.cp__categoria_obrigatoria() THEN
    RAISE EXCEPTION 'Escolha a categoria do título.' USING ERRCODE = '22023';
  END IF;
  IF v_categoria IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.cp_categorias c WHERE c.id = v_categoria AND c.ativa) THEN
    RAISE EXCEPTION 'Categoria inexistente ou inativa.' USING ERRCODE = '22023';
  END IF;
  IF v_conta IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM public.cp_contas_bancarias cb WHERE cb.id = v_conta AND cb.empresa_id = v_empresa AND cb.ativa) THEN
    RAISE EXCEPTION 'A conta prevista precisa ser uma conta ativa da mesma empresa.' USING ERRCODE = '22023';
  END IF;
  v_competencia := CASE WHEN nullif(btrim(coalesce(p_dados->>'competencia', '')), '') IS NULL THEN null
                        ELSE date_trunc('month', (left(btrim(p_dados->>'competencia'), 7) || '-01')::date)::date END;

  -- Parcelas: validar e somar
  IF jsonb_typeof(p_parcelas) IS DISTINCT FROM 'array' OR jsonb_array_length(p_parcelas) = 0 THEN
    RAISE EXCEPTION 'Informe ao menos uma parcela.' USING ERRCODE = '22023';
  END IF;
  v_qtd := jsonb_array_length(p_parcelas);
  -- As parcelas ja limpas ficam em v_norm (jsonb) e sao lidas com jsonb_to_recordset: sem tabela temporaria.
  FOR v_parc IN SELECT * FROM jsonb_array_elements(p_parcelas) LOOP
    v_n := v_n + 1;
    IF nullif(btrim(coalesce(v_parc->>'vencimento', '')), '') IS NULL THEN
      RAISE EXCEPTION 'Parcela %: informe o vencimento.', v_n USING ERRCODE = '22023';
    END IF;
    IF coalesce(nullif(btrim(coalesce(v_parc->>'valor', '')), '')::numeric, 0) <= 0 THEN
      RAISE EXCEPTION 'Parcela %: informe o valor.', v_n USING ERRCODE = '22023';
    END IF;
    v_cb := public.cp__codigo_barras(v_parc->>'codigo_barras');
    v_norm := v_norm || jsonb_build_object(
      'numero', v_n,
      'vencimento', (v_parc->>'vencimento')::date,
      'valor', (v_parc->>'valor')::numeric(14, 2),
      'desconto', coalesce(nullif(btrim(coalesce(v_parc->>'desconto', '')), '')::numeric(14, 2), 0),
      'acrescimo', coalesce(nullif(btrim(coalesce(v_parc->>'acrescimo', '')), '')::numeric(14, 2), 0),
      'codigo_barras', v_cb,
      'linha_digitavel', nullif(regexp_replace(coalesce(v_parc->>'codigo_barras', ''), '[^0-9]', '', 'g'), ''),
      'pix_copia_cola', nullif(btrim(coalesce(v_parc->>'pix_copia_cola', '')), ''),
      'observacoes', nullif(btrim(coalesce(v_parc->>'observacoes', '')), ''));
  END LOOP;

  SELECT coalesce(sum(n.valor), 0) INTO v_soma
    FROM jsonb_to_recordset(v_norm) AS n(numero int, vencimento date, valor numeric(14, 2));
  IF v_soma <> v_total THEN
    RAISE EXCEPTION 'A soma das parcelas (R$ %) é diferente do total do título (R$ %).',
      to_char(v_soma, 'FM999G999G990D00'), to_char(v_total, 'FM999G999G990D00') USING ERRCODE = '22023';
  END IF;

  -- Duplicidade que bloqueia (mensagem com o titulo existente; os indices unicos garantem o resto).
  -- ERRCODE proprio CPDUP: 23505 seria engolido pelo EXCEPTION WHEN unique_violation do fim.
  v_cb := null;
  SELECT n.codigo_barras INTO v_cb
    FROM jsonb_to_recordset(v_norm) AS n(codigo_barras text)
   WHERE n.codigo_barras IS NOT NULL
   GROUP BY n.codigo_barras HAVING count(*) > 1 LIMIT 1;
  IF v_cb IS NOT NULL THEN
    RAISE EXCEPTION 'O mesmo código de barras foi informado em duas parcelas deste título.' USING ERRCODE = 'CPDUP';
  END IF;
  SELECT t.id, p.numero INTO v_dup
    FROM jsonb_to_recordset(v_norm) AS n(codigo_barras text)
    JOIN public.cp_parcelas p ON p.codigo_barras = n.codigo_barras AND p.situacao <> 'CANCELADA'
    JOIN public.cp_titulos t ON t.id = p.titulo_id
   WHERE t.id IS DISTINCT FROM p_id
   LIMIT 1;
  IF FOUND THEN
    RAISE EXCEPTION 'Este boleto (código de barras) já está lançado no título nº %, parcela %.', v_dup.id, v_dup.numero
      USING ERRCODE = 'CPDUP';
  END IF;
  IF v_chave IS NOT NULL THEN
    SELECT t.id INTO v_dup FROM public.cp_titulos t
     WHERE t.empresa_id = v_empresa AND t.chave_acesso = v_chave AND t.situacao <> 'CANCELADO'
       AND t.id IS DISTINCT FROM p_id LIMIT 1;
    IF FOUND THEN
      RAISE EXCEPTION 'Esta chave de acesso já está lançada nesta empresa, no título nº %.', v_dup.id USING ERRCODE = 'CPDUP';
    END IF;
  END IF;
  IF public.cp__numero_normalizado(v_numero) IS NOT NULL THEN
    SELECT t.id INTO v_dup FROM public.cp_titulos t
     WHERE t.empresa_id = v_empresa AND t.fornecedor_id = v_forn AND t.tipo_documento = v_tipo
       AND public.cp__numero_normalizado(t.numero_documento) = public.cp__numero_normalizado(v_numero)
       AND coalesce(public.cp__numero_normalizado(t.serie), '') = coalesce(public.cp__numero_normalizado(v_serie), '')
       AND t.situacao <> 'CANCELADO' AND t.id IS DISTINCT FROM p_id LIMIT 1;
    IF FOUND THEN
      RAISE EXCEPTION 'Este documento (fornecedor, tipo, número e série) já está lançado nesta empresa, no título nº %.', v_dup.id
        USING ERRCODE = 'CPDUP';
    END IF;
  END IF;

  -- Semelhante: avisa e exige motivo
  SELECT coalesce(jsonb_agg(DISTINCT jsonb_build_object(
           'titulo_id', t.id, 'parcela', p.numero, 'vencimento', p.vencimento, 'valor', p.valor,
           'numero_documento', t.numero_documento, 'situacao', t.situacao)), '[]'::jsonb)
    INTO v_semelhantes
    FROM jsonb_to_recordset(v_norm) AS n(vencimento date, valor numeric(14, 2))
    JOIN public.cp_parcelas p ON p.valor = n.valor AND abs(p.vencimento - n.vencimento) <= 3 AND p.situacao <> 'CANCELADA'
    JOIN public.cp_titulos t ON t.id = p.titulo_id AND t.situacao <> 'CANCELADO'
   WHERE t.fornecedor_id = v_forn AND t.id IS DISTINCT FROM p_id;

  IF jsonb_array_length(v_semelhantes) > 0 AND coalesce(btrim(p_motivo_semelhante), '') = '' THEN
    RETURN jsonb_build_object('gravado', false, 'semelhantes', v_semelhantes);
  END IF;

  -- Gravar
  IF p_id IS NULL THEN
    INSERT INTO public.cp_titulos (empresa_id, fornecedor_id, origem, tipo_documento, criado_por, atualizado_por, valor_total)
    VALUES (v_empresa, v_forn, 'MANUAL', v_tipo, v_uid, v_uid, v_total)
    RETURNING id INTO v_id;
  ELSE
    v_id := p_id;
    DELETE FROM public.cp_parcelas WHERE titulo_id = v_id;
  END IF;

  UPDATE public.cp_titulos SET
    empresa_id = v_empresa,
    fornecedor_id = v_forn,
    tipo_documento = v_tipo,
    numero_documento = v_numero,
    serie = v_serie,
    chave_acesso = v_chave,
    data_emissao = nullif(btrim(coalesce(p_dados->>'data_emissao', '')), '')::date,
    competencia = v_competencia,
    valor_total = v_total,
    categoria_id = v_categoria,
    conta_prevista_id = v_conta,
    forma_pagamento = nullif(upper(btrim(coalesce(p_dados->>'forma_pagamento', ''))), ''),
    descricao = nullif(btrim(coalesce(p_dados->>'descricao', '')), ''),
    observacoes = nullif(btrim(coalesce(p_dados->>'observacoes', '')), ''),
    situacao = v_situacao,
    enviado_aprovacao_por = CASE WHEN v_situacao = 'AGUARDANDO_APROVACAO' AND situacao <> 'AGUARDANDO_APROVACAO' THEN v_uid
                                 WHEN v_situacao = 'RASCUNHO' THEN null ELSE enviado_aprovacao_por END,
    enviado_aprovacao_em = CASE WHEN v_situacao = 'AGUARDANDO_APROVACAO' AND situacao <> 'AGUARDANDO_APROVACAO' THEN now()
                                WHEN v_situacao = 'RASCUNHO' THEN null ELSE enviado_aprovacao_em END,
    semelhante_motivo = CASE WHEN jsonb_array_length(v_semelhantes) > 0 THEN btrim(p_motivo_semelhante) ELSE semelhante_motivo END,
    semelhante_titulos = CASE WHEN jsonb_array_length(v_semelhantes) > 0
                              THEN (SELECT array_agg(DISTINCT (s->>'titulo_id')::bigint) FROM jsonb_array_elements(v_semelhantes) s)
                              ELSE semelhante_titulos END,
    semelhante_confirmado_por = CASE WHEN jsonb_array_length(v_semelhantes) > 0 THEN v_uid ELSE semelhante_confirmado_por END,
    semelhante_confirmado_em = CASE WHEN jsonb_array_length(v_semelhantes) > 0 THEN now() ELSE semelhante_confirmado_em END,
    atualizado_por = v_uid,
    atualizado_em = now()
  WHERE id = v_id;

  INSERT INTO public.cp_parcelas (titulo_id, numero, vencimento, valor, desconto, acrescimo, codigo_barras, linha_digitavel,
                                  pix_copia_cola, observacoes, criado_por, atualizado_por)
  SELECT v_id, n.numero, n.vencimento, n.valor, n.desconto, n.acrescimo, n.codigo_barras, n.linha_digitavel,
         n.pix_copia_cola, n.observacoes, v_uid, v_uid
    FROM jsonb_to_recordset(v_norm) AS n(numero int, vencimento date, valor numeric(14, 2), desconto numeric(14, 2),
         acrescimo numeric(14, 2), codigo_barras text, linha_digitavel text, pix_copia_cola text, observacoes text)
   ORDER BY n.numero;

  RETURN jsonb_build_object(
    'gravado', true,
    'titulo', (SELECT to_jsonb(t) FROM public.cp_titulos t WHERE t.id = v_id),
    'parcelas', (SELECT jsonb_agg(to_jsonb(p) ORDER BY p.numero) FROM public.cp_parcelas p WHERE p.titulo_id = v_id));
EXCEPTION
  -- So chega aqui o que a checagem acima nao viu (duas gravacoes ao mesmo tempo): o indice unico barra.
  WHEN unique_violation THEN
    GET STACKED DIAGNOSTICS v_restricao = CONSTRAINT_NAME;
    RAISE EXCEPTION '%', CASE v_restricao
        WHEN 'cp_parcelas_codigo_barras_unico' THEN 'Este boleto (código de barras) já está lançado em outro título.'
        WHEN 'cp_titulos_chave_unica' THEN 'Esta chave de acesso já está lançada nesta empresa.'
        WHEN 'cp_titulos_documento_unico' THEN 'Este documento (fornecedor, tipo, número e série) já está lançado nesta empresa.'
        ELSE 'Lançamento em duplicidade.' END
      USING ERRCODE = 'CPDUP';
END;
$$;

-- Cancela titulo ainda nao aprovado (e as parcelas). Motivo obrigatorio.
CREATE FUNCTION public.cp_titulo_cancelar(p_id bigint, p_motivo text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_t public.cp_titulos;
BEGIN
  PERFORM public.cp__exigir_permissao('contas_pagar.lancar');
  IF coalesce(btrim(p_motivo), '') = '' THEN
    RAISE EXCEPTION 'Informe o motivo do cancelamento.' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO v_t FROM public.cp_titulos WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Título % não encontrado.', p_id USING ERRCODE = 'P0002';
  END IF;
  IF v_t.situacao NOT IN ('RASCUNHO', 'AGUARDANDO_APROVACAO') THEN
    RAISE EXCEPTION 'Só título em rascunho ou aguardando aprovação pode ser cancelado aqui.' USING ERRCODE = '22023';
  END IF;
  UPDATE public.cp_parcelas SET situacao = 'CANCELADA', atualizado_por = v_uid, atualizado_em = now()
   WHERE titulo_id = p_id AND situacao <> 'CANCELADA';
  UPDATE public.cp_titulos SET situacao = 'CANCELADO', cancelado_motivo = btrim(p_motivo), cancelado_por = v_uid,
         cancelado_em = now(), atualizado_por = v_uid, atualizado_em = now()
   WHERE id = p_id;
  RETURN (SELECT to_jsonb(t) FROM public.cp_titulos t WHERE t.id = p_id);
END;
$$;

REVOKE ALL ON FUNCTION public.cp_titulo_salvar(bigint, jsonb, jsonb, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.cp_titulo_cancelar(bigint, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cp_titulo_salvar(bigint, jsonb, jsonb, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.cp_titulo_cancelar(bigint, text) TO authenticated, service_role;

-- ROLLBACK:
-- DROP FUNCTION public.cp_titulo_cancelar(bigint, text);
-- DROP FUNCTION public.cp_titulo_salvar(bigint, jsonb, jsonb, text);
-- DROP VIEW public.vw_cp_parcelas;
-- DROP TRIGGER trg_audit_cp_parcelas ON public.cp_parcelas;
-- DROP TRIGGER trg_audit_cp_titulos ON public.cp_titulos;
-- DELETE FROM audit.config_v2 WHERE schema_name = 'public' AND table_name IN ('cp_titulos', 'cp_parcelas');
-- DROP TABLE public.cp_parcelas;
-- DROP TABLE public.cp_titulos;
-- DROP FUNCTION public.cp__codigo_barras(text);
-- DROP FUNCTION public.cp__numero_normalizado(text);
-- DROP FUNCTION public.cp__categoria_obrigatoria();
