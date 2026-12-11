-- 20261211b_cp_nfe_recebidas (autorizacao do Everton, 11/12/2026 - Contas a Pagar, etapa 2:
-- notas de fornecedor recebidas pela Focus, automacao de hora em hora)
--
--   1. cp_nfe_automacao: liga e desliga por empresa (data de ligacao gravada ao ligar), cursor
--      versao_cursor (X-Max-Version da Focus) e controle da rodada. Nasce sem linha: tudo DESLIGADO.
--   2. cp_nfe_recebidas: estado de cada nota emitida contra a empresa (NOVA, CIENCIA_REGISTRADA,
--      IMPORTADA, NO_QUADRO, IGNORADA), motivo, ciencia (quando, quem, origem, protocolo), aceite e
--      ignorar da Edina, titulo ligado e anexo do XML.
--   3. Classificacao (cp__nfe_classificar, so leitura): ciencia automatica so para fornecedor
--      conhecido (um cadastro FORNECEDOR, ativo, nao bloqueado) e nota emitida a partir do dia da
--      ligacao; o resto vai para o quadro com o motivo. Nota ja lancada vira IMPORTADA ligada ao titulo
--      (sem erro). Cancelada/denegada pelo emitente: IGNORADA.
--   4. Automacao sem sessao (rota da rodada com a service role): cp__automacao_nfe() so e verdadeira
--      com papel service_role, sem usuario e com a marca de transacao cp.automacao_nfe, ligada apenas
--      pelas RPCs cp_nfe_titulo_automatico e cp_nfe_anexo_automatico (EXECUTE so para service_role).
--      Com ela, cp__exigir_permissao deixa passar e cp_titulo_salvar grava origem AUTOMATICA. O titulo
--      nasce AGUARDANDO_APROVACAO pelas mesmas regras e travas de duplicidade de cp_titulo_salvar.
--   5. Edina (contas_pagar.lancar): cp_nfe_recebida_aceitar (a ciencia e feita pela rota no clique,
--      uma nota) e cp_nfe_recebida_ignorar. Liga/desliga: cp_nfe_automacao_definir
--      (contas_pagar.admin). Simulacao: cp_nfe_simular (admin ou service_role), sem gravar nada.
--   RLS so leitura (contas_pagar.view) nas duas tabelas, auditoria, RPCs sem anon/PUBLIC.
--   Nenhuma chamada a Focus ou a Sefaz sai do banco: quem chama a Focus e a rota.

SET LOCAL lock_timeout = '5s';

-- 1. Tabelas ---------------------------------------------------------------------------------------

CREATE TABLE public.cp_nfe_automacao (
    empresa_id bigint PRIMARY KEY REFERENCES public.empresas(id),
    ativo boolean NOT NULL DEFAULT false,
    ligado_em timestamptz,
    ligado_por uuid,
    desligado_em timestamptz,
    desligado_por uuid,
    versao_cursor bigint NOT NULL DEFAULT 0,
    rodada_iniciada_em timestamptz,
    ultima_rodada_em timestamptz,
    ultima_rodada_resumo jsonb,
    atualizado_em timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT cp_nfe_automacao_ligada_com_data CHECK (NOT ativo OR ligado_em IS NOT NULL)
);

CREATE TABLE public.cp_nfe_recebidas (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    empresa_id bigint NOT NULL REFERENCES public.empresas(id),
    chave text NOT NULL CHECK (chave ~ '^[0-9]{44}$'),
    emitente_documento text,
    emitente_nome text,
    valor_total numeric(14, 2),
    data_emissao timestamptz,
    tipo_nfe text,
    situacao_focus text,
    manifestacao text,
    nfe_completa boolean NOT NULL DEFAULT false,
    versao_focus bigint,
    estado text NOT NULL DEFAULT 'NOVA'
        CHECK (estado IN ('NOVA', 'CIENCIA_REGISTRADA', 'IMPORTADA', 'NO_QUADRO', 'IGNORADA')),
    motivo text,
    fornecedor_id uuid,
    ciencia_em timestamptz,
    ciencia_por uuid,
    ciencia_origem text CHECK (ciencia_origem IN ('AUTOMATICA', 'ACEITE', 'JA_EXISTIA')),
    ciencia_protocolo text,
    aceita_por uuid,
    aceita_em timestamptz,
    ignorada_por uuid,
    ignorada_em timestamptz,
    titulo_id bigint REFERENCES public.cp_titulos(id),
    titulo_origem text CHECK (titulo_origem IN ('AUTOMATICA', 'MANUAL')),
    anexo_id bigint REFERENCES public.cp_anexos(id),
    tentativas int NOT NULL DEFAULT 0,
    ultimo_erro text,
    criado_em timestamptz NOT NULL DEFAULT now(),
    atualizado_em timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT cp_nfe_recebidas_chave_unica UNIQUE (empresa_id, chave),
    CONSTRAINT cp_nfe_recebidas_importada_com_titulo CHECK (estado <> 'IMPORTADA' OR titulo_id IS NOT NULL)
);

CREATE INDEX cp_nfe_recebidas_estado ON public.cp_nfe_recebidas (empresa_id, estado);
CREATE INDEX cp_nfe_recebidas_chave ON public.cp_nfe_recebidas (chave);

COMMENT ON TABLE public.cp_nfe_automacao IS 'Contas a Pagar: automacao das NF-e recebidas pela Focus por empresa (liga/desliga, data de ligacao, cursor versao). Grava so por cp_nfe_automacao_definir e pelas RPCs da rodada.';
COMMENT ON TABLE public.cp_nfe_recebidas IS 'Contas a Pagar: NF-e emitidas contra a empresa (Focus) e o que a automacao ou a Edina fez com cada uma. Grava so pelas RPCs cp_nfe_*.';

ALTER TABLE public.cp_nfe_automacao ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cp_nfe_recebidas ENABLE ROW LEVEL SECURITY;
CREATE POLICY cp_nfe_automacao_leitura ON public.cp_nfe_automacao
    FOR SELECT TO authenticated USING (public.cp__tem_permissao('contas_pagar.view'));
CREATE POLICY cp_nfe_recebidas_leitura ON public.cp_nfe_recebidas
    FOR SELECT TO authenticated USING (public.cp__tem_permissao('contas_pagar.view'));

INSERT INTO audit.config_v2 (schema_name, table_name, enabled, ignored_columns) VALUES
    ('public', 'cp_nfe_automacao', true, ARRAY[]::text[]),
    ('public', 'cp_nfe_recebidas', true, ARRAY[]::text[]);
CREATE TRIGGER trg_audit_cp_nfe_automacao AFTER INSERT OR DELETE OR UPDATE ON public.cp_nfe_automacao
    FOR EACH ROW EXECUTE FUNCTION audit.log_row_changes_v2();
CREATE TRIGGER trg_audit_cp_nfe_recebidas AFTER INSERT OR DELETE OR UPDATE ON public.cp_nfe_recebidas
    FOR EACH ROW EXECUTE FUNCTION audit.log_row_changes_v2();

-- Titulo criado pela automacao.
ALTER TABLE public.cp_titulos DROP CONSTRAINT cp_titulos_origem_check;
ALTER TABLE public.cp_titulos ADD CONSTRAINT cp_titulos_origem_check
    CHECK (origem IN ('MANUAL', 'XML', 'RECORRENCIA', 'AUTOMATICA'));

-- 2. Marca da automacao e permissao ----------------------------------------------------------------

-- Verdadeira so dentro das RPCs da automacao (service_role, sem usuario, marca de transacao).
CREATE FUNCTION public.cp__automacao_nfe()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  select auth.uid() is null
     and coalesce(auth.role(), '') = 'service_role'
     and coalesce(current_setting('cp.automacao_nfe', true), '') = 'on'
$$;

REVOKE ALL ON FUNCTION public.cp__automacao_nfe() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.cp__exigir_permissao(p_chave text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  -- 20261211b: rodada automatica das NF-e recebidas (sem usuario; ver cp__automacao_nfe).
  IF public.cp__automacao_nfe() THEN
    RETURN;
  END IF;
  PERFORM public.cc__assert_permissao(auth.uid(), p_chave);
  IF NOT public.cp__tem_permissao(p_chave) THEN
    RAISE EXCEPTION 'PERM: sem permissão %', p_chave USING ERRCODE = '42501';
  END IF;
END;
$$;

-- 3. cp_titulo_salvar: mesmo corpo de 20261210i, com origem AUTOMATICA so dentro da automacao ------

CREATE OR REPLACE FUNCTION public.cp_titulo_salvar(p_id bigint, p_dados jsonb, p_parcelas jsonb, p_motivo_semelhante text)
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
  -- 20261211b: AUTOMATICA so dentro da rodada automatica (cp__automacao_nfe).
  v_origem text := CASE
    WHEN upper(btrim(coalesce(p_dados->>'origem', ''))) = 'XML' THEN 'XML'
    WHEN upper(btrim(coalesce(p_dados->>'origem', ''))) = 'AUTOMATICA' AND public.cp__automacao_nfe() THEN 'AUTOMATICA'
    ELSE 'MANUAL' END;
  -- P6 (20261210i): titulo aprovado alterado.
  v_era_aprovado boolean := false;
  v_antes jsonb;
  v_mudancas text[] := '{}';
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
    IF v_atual.situacao NOT IN ('RASCUNHO', 'AGUARDANDO_APROVACAO', 'APROVADO') THEN
      RAISE EXCEPTION 'Título % já está % e não pode ser alterado aqui.', p_id, lower(replace(v_atual.situacao, '_', ' '))
        USING ERRCODE = '22023';
    END IF;
    IF v_atual.situacao = 'APROVADO' THEN
      IF EXISTS (SELECT 1 FROM public.cp_parcelas p WHERE p.titulo_id = p_id AND p.situacao NOT IN ('ABERTA', 'CANCELADA')) THEN
        RAISE EXCEPTION 'Título % tem parcela paga ou em conferência e não pode ser alterado aqui.', p_id USING ERRCODE = '22023';
      END IF;
      v_era_aprovado := true;
      v_antes := public.cp__dados_aprovados(p_id);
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
  IF v_chave IS NOT NULL AND NOT public.cp__chave_nfe_valida(v_chave) THEN
    RAISE EXCEPTION 'Chave de acesso inválida: o dígito verificador não confere.' USING ERRCODE = '22023';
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

  -- Duplicidade que bloqueia (ERRCODE CPDUP: 23505 seria engolido pelo EXCEPTION do fim).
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
    VALUES (v_empresa, v_forn, v_origem, v_tipo, v_uid, v_uid, v_total)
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
    -- Titulo aprovado fica aprovado aqui; a devolucao (se mudou o que a aprovacao cobre) vem abaixo.
    situacao = CASE WHEN v_era_aprovado THEN situacao ELSE v_situacao END,
    enviado_aprovacao_por = CASE WHEN v_era_aprovado THEN enviado_aprovacao_por
                                 WHEN v_situacao = 'AGUARDANDO_APROVACAO' AND situacao <> 'AGUARDANDO_APROVACAO' THEN v_uid
                                 WHEN v_situacao = 'RASCUNHO' THEN null ELSE enviado_aprovacao_por END,
    enviado_aprovacao_em = CASE WHEN v_era_aprovado THEN enviado_aprovacao_em
                                WHEN v_situacao = 'AGUARDANDO_APROVACAO' AND situacao <> 'AGUARDANDO_APROVACAO' THEN now()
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

  -- P6: aprovado e mudou o que a aprovacao cobre -> volta para aguardando aprovacao.
  IF v_era_aprovado THEN
    v_mudancas := public.cp__mudancas_aprovacao(v_antes, public.cp__dados_aprovados(v_id));
    IF cardinality(v_mudancas) > 0 THEN
      UPDATE public.cp_titulos SET
        situacao = 'AGUARDANDO_APROVACAO',
        aprovado_por = null,
        aprovado_em = null,
        valor_aprovado = null,
        enviado_aprovacao_por = v_uid,
        enviado_aprovacao_em = now()
      WHERE id = v_id;
      INSERT INTO public.cp_aprovacoes (titulo_id, acao, origem, motivo, autor)
      VALUES (v_id, 'DEVOLVIDO_POR_ALTERACAO', 'ALTERACAO_DO_TITULO',
              'Título aprovado alterado (' || array_to_string(v_mudancas, ', ') || '): precisa de nova aprovação.', v_uid);
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'gravado', true,
    'mudancas', to_jsonb(v_mudancas),
    'titulo', (SELECT to_jsonb(t) FROM public.cp_titulos t WHERE t.id = v_id),
    'parcelas', (SELECT jsonb_agg(to_jsonb(p) ORDER BY p.numero) FROM public.cp_parcelas p WHERE p.titulo_id = v_id));
EXCEPTION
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

-- 4. Classificacao (so leitura) ------------------------------------------------------------------

-- Titulo nao cancelado da empresa com a chave (ou null).
CREATE FUNCTION public.cp__nfe_titulo_da_chave(p_empresa bigint, p_chave text)
RETURNS bigint
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  select t.id from public.cp_titulos t
   where t.empresa_id = p_empresa and t.chave_acesso = p_chave and t.situacao <> 'CANCELADO'
   order by t.id limit 1
$$;

-- Fornecedor conhecido para a ciencia automatica: um cadastro so, categoria FORNECEDOR, ativo e nao
-- bloqueado no Contas a Pagar. Devolve {ok, motivo, fornecedor_id}.
CREATE FUNCTION public.cp__nfe_fornecedor_conhecido(p_documento text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_doc text := regexp_replace(coalesce(p_documento, ''), '[^0-9]', '', 'g');
  v_qtd int;
  v_c record;
  v_bloq boolean;
BEGIN
  IF v_doc = '' THEN
    RETURN jsonb_build_object('ok', false, 'motivo', 'Nota sem CPF/CNPJ do emitente.');
  END IF;
  SELECT count(*) INTO v_qtd FROM public.clientes c WHERE regexp_replace(coalesce(c.documento, ''), '[^0-9]', '', 'g') = v_doc;
  IF v_qtd = 0 THEN
    RETURN jsonb_build_object('ok', false, 'motivo', 'Fornecedor sem cadastro no Vibe.');
  END IF;
  IF v_qtd > 1 THEN
    RETURN jsonb_build_object('ok', false, 'motivo', 'O CPF/CNPJ do emitente tem ' || v_qtd || ' cadastros.');
  END IF;
  SELECT c.id, c.id_cliente, c.categoria, c.ativo INTO v_c FROM public.clientes c
   WHERE regexp_replace(coalesce(c.documento, ''), '[^0-9]', '', 'g') = v_doc;
  IF coalesce(v_c.categoria, '') <> 'FORNECEDOR' THEN
    RETURN jsonb_build_object('ok', false, 'fornecedor_id', v_c.id,
      'motivo', 'Emitente cadastrado como ' || coalesce(v_c.categoria, 'sem categoria') || ' (código ' || v_c.id_cliente || '), não como Fornecedor.');
  END IF;
  IF NOT coalesce(v_c.ativo, false) THEN
    RETURN jsonb_build_object('ok', false, 'fornecedor_id', v_c.id, 'motivo', 'Cadastro do fornecedor inativo (código ' || v_c.id_cliente || ').');
  END IF;
  SELECT f.bloqueado INTO v_bloq FROM public.cp_fornecedores f WHERE f.cliente_id = v_c.id;
  IF coalesce(v_bloq, false) THEN
    RETURN jsonb_build_object('ok', false, 'fornecedor_id', v_c.id, 'motivo', 'Fornecedor bloqueado no Contas a Pagar (código ' || v_c.id_cliente || ').');
  END IF;
  RETURN jsonb_build_object('ok', true, 'fornecedor_id', v_c.id, 'codigo', v_c.id_cliente);
END;
$$;

-- O que fazer com uma nota nova (resumo da Focus). Nao grava. p_nota: chave_nfe, documento_emitente,
-- situacao, tipo_nfe, data_emissao, manifestacao_destinatario, nfe_completa.
-- Devolve {estado, decisao, motivo, fornecedor_id, titulo_id}; decisao: CIENCIA (a rota registra),
-- JA_TEM_CIENCIA, JA_LANCADA, QUADRO, IGNORADA.
CREATE FUNCTION public.cp__nfe_classificar(p_empresa bigint, p_nota jsonb, p_ligado_em timestamptz)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_chave text := regexp_replace(coalesce(p_nota->>'chave_nfe', ''), '[^0-9]', '', 'g');
  v_situacao text := lower(coalesce(p_nota->>'situacao', ''));
  v_emissao timestamptz := nullif(p_nota->>'data_emissao', '')::timestamptz;
  v_titulo bigint;
  v_forn jsonb;
  v_manif text := nullif(p_nota->>'manifestacao_destinatario', '');
  v_completa boolean := coalesce(p_nota->>'nfe_completa', 'false') IN ('true', 't', '1');
BEGIN
  IF v_situacao <> 'autorizada' THEN
    RETURN jsonb_build_object('estado', 'IGNORADA', 'decisao', 'IGNORADA',
      'motivo', 'Nota ' || coalesce(nullif(v_situacao, ''), 'sem situação') || ' na Sefaz (cancelada ou denegada pelo emitente).');
  END IF;
  v_titulo := public.cp__nfe_titulo_da_chave(p_empresa, v_chave);
  IF v_titulo IS NOT NULL THEN
    RETURN jsonb_build_object('estado', 'IMPORTADA', 'decisao', 'JA_LANCADA', 'titulo_id', v_titulo,
      'motivo', 'Já lançada no título nº ' || v_titulo || '.');
  END IF;
  IF coalesce(p_nota->>'tipo_nfe', '1') = '0' THEN
    RETURN jsonb_build_object('estado', 'NO_QUADRO', 'decisao', 'QUADRO',
      'motivo', 'Nota de entrada emitida pelo próprio fornecedor (devolução ou retorno), não é compra.');
  END IF;
  IF v_emissao IS NULL OR (v_emissao AT TIME ZONE 'America/Sao_Paulo')::date < (p_ligado_em AT TIME ZONE 'America/Sao_Paulo')::date THEN
    RETURN jsonb_build_object('estado', 'NO_QUADRO', 'decisao', 'QUADRO',
      'motivo', 'Emitida antes de a automação ser ligada (' || to_char(p_ligado_em AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY') || ').');
  END IF;
  v_forn := public.cp__nfe_fornecedor_conhecido(p_nota->>'documento_emitente');
  IF NOT (v_forn->>'ok')::boolean THEN
    RETURN jsonb_build_object('estado', 'NO_QUADRO', 'decisao', 'QUADRO', 'motivo', v_forn->>'motivo',
      'fornecedor_id', v_forn->>'fornecedor_id');
  END IF;
  IF v_manif IS NOT NULL OR v_completa THEN
    RETURN jsonb_build_object('estado', 'CIENCIA_REGISTRADA', 'decisao', 'JA_TEM_CIENCIA', 'fornecedor_id', v_forn->>'fornecedor_id',
      'motivo', 'Fornecedor conhecido; a nota já tem manifestação (' || coalesce(v_manif, 'XML completo') || ').');
  END IF;
  RETURN jsonb_build_object('estado', 'NOVA', 'decisao', 'CIENCIA', 'fornecedor_id', v_forn->>'fornecedor_id',
    'motivo', 'Fornecedor conhecido, emitida depois da ligação: ciência automática.');
END;
$$;

-- 5. Liga e desliga (contas_pagar.admin) ---------------------------------------------------------

CREATE FUNCTION public.cp_nfe_automacao_definir(p_empresa bigint, p_ativo boolean)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_linha public.cp_nfe_automacao;
BEGIN
  PERFORM public.cp__exigir_permissao('contas_pagar.admin');
  IF NOT EXISTS (SELECT 1 FROM public.empresas e WHERE e.id = p_empresa) THEN
    RAISE EXCEPTION 'Empresa % não encontrada.', p_empresa USING ERRCODE = 'P0002';
  END IF;
  INSERT INTO public.cp_nfe_automacao (empresa_id) VALUES (p_empresa) ON CONFLICT (empresa_id) DO NOTHING;
  IF coalesce(p_ativo, false) THEN
    UPDATE public.cp_nfe_automacao SET ativo = true, ligado_em = now(), ligado_por = v_uid, atualizado_em = now()
     WHERE empresa_id = p_empresa AND NOT ativo;
  ELSE
    UPDATE public.cp_nfe_automacao SET ativo = false, desligado_em = now(), desligado_por = v_uid, atualizado_em = now()
     WHERE empresa_id = p_empresa AND ativo;
  END IF;
  SELECT * INTO v_linha FROM public.cp_nfe_automacao WHERE empresa_id = p_empresa;
  RETURN to_jsonb(v_linha);
END;
$$;

-- 6. Simulacao (admin ou service_role; nao grava) ------------------------------------------------

CREATE FUNCTION public.cp_nfe_simular(p_empresa bigint, p_notas jsonb, p_ligado_em timestamptz)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_saida jsonb := '[]'::jsonb;
  v_nota jsonb;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN
    PERFORM public.cp__exigir_permissao('contas_pagar.admin');
  END IF;
  IF jsonb_typeof(p_notas) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Lista de notas inválida.' USING ERRCODE = '22023';
  END IF;
  FOR v_nota IN SELECT * FROM jsonb_array_elements(p_notas) LOOP
    v_saida := v_saida || (jsonb_build_object('chave', v_nota->>'chave_nfe')
                           || public.cp__nfe_classificar(p_empresa, v_nota, p_ligado_em));
  END LOOP;
  RETURN v_saida;
END;
$$;

-- 7. Rodada (service_role) -----------------------------------------------------------------------

-- Empresas ligadas e trava da rodada (uma por vez por empresa; trava vencida em 20 min).
CREATE FUNCTION public.cp_nfe_rodada_iniciar(p_empresa bigint)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_linha public.cp_nfe_automacao;
BEGIN
  UPDATE public.cp_nfe_automacao SET rodada_iniciada_em = now()
   WHERE empresa_id = p_empresa AND ativo
     AND (rodada_iniciada_em IS NULL OR rodada_iniciada_em < now() - interval '20 minutes')
  RETURNING * INTO v_linha;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('pode', false);
  END IF;
  RETURN jsonb_build_object('pode', true, 'versao_cursor', v_linha.versao_cursor, 'ligado_em', v_linha.ligado_em);
END;
$$;

CREATE FUNCTION public.cp_nfe_rodada_concluir(p_empresa bigint, p_resumo jsonb)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  update public.cp_nfe_automacao
     set rodada_iniciada_em = null, ultima_rodada_em = now(), ultima_rodada_resumo = p_resumo
   where empresa_id = p_empresa
$$;

-- Grava as notas listadas (novas e atualizadas) e avanca o cursor. Devolve contagem por decisao.
CREATE FUNCTION public.cp_nfe_rodada_registrar(p_empresa bigint, p_notas jsonb, p_max_versao bigint)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_auto public.cp_nfe_automacao;
  v_nota jsonb;
  v_chave text;
  v_atual public.cp_nfe_recebidas;
  v_class jsonb;
  v_cont jsonb := '{}'::jsonb;
  v_dec text;
  v_situacao text;
BEGIN
  SELECT * INTO v_auto FROM public.cp_nfe_automacao WHERE empresa_id = p_empresa;
  IF NOT FOUND OR NOT v_auto.ativo THEN
    RAISE EXCEPTION 'Automação desligada para a empresa %.', p_empresa USING ERRCODE = '22023';
  END IF;

  -- Nota lancada a mao depois de entrar aqui: liga ao titulo e sai das pendencias, sem erro.
  UPDATE public.cp_nfe_recebidas r SET estado = 'IMPORTADA', titulo_id = t.id, titulo_origem = 'MANUAL',
         motivo = 'Lançada à mão no título nº ' || t.id || '.', atualizado_em = now()
    FROM public.cp_titulos t
   WHERE r.empresa_id = p_empresa AND r.estado IN ('NOVA', 'CIENCIA_REGISTRADA', 'NO_QUADRO')
     AND t.empresa_id = r.empresa_id AND t.chave_acesso = r.chave AND t.situacao <> 'CANCELADO';

  FOR v_nota IN SELECT * FROM jsonb_array_elements(coalesce(p_notas, '[]'::jsonb)) LOOP
    v_chave := regexp_replace(coalesce(v_nota->>'chave_nfe', ''), '[^0-9]', '', 'g');
    CONTINUE WHEN v_chave !~ '^[0-9]{44}$';
    v_situacao := lower(coalesce(v_nota->>'situacao', ''));
    SELECT * INTO v_atual FROM public.cp_nfe_recebidas WHERE empresa_id = p_empresa AND chave = v_chave FOR UPDATE;
    IF NOT FOUND THEN
      v_class := public.cp__nfe_classificar(p_empresa, v_nota, v_auto.ligado_em);
      INSERT INTO public.cp_nfe_recebidas (empresa_id, chave, emitente_documento, emitente_nome, valor_total, data_emissao,
          tipo_nfe, situacao_focus, manifestacao, nfe_completa, versao_focus, estado, motivo, fornecedor_id, titulo_id,
          titulo_origem, ciencia_origem, ciencia_em)
      VALUES (p_empresa, v_chave, regexp_replace(coalesce(v_nota->>'documento_emitente', ''), '[^0-9]', '', 'g'),
          v_nota->>'nome_emitente', nullif(v_nota->>'valor_total', '')::numeric(14, 2), nullif(v_nota->>'data_emissao', '')::timestamptz,
          v_nota->>'tipo_nfe', v_situacao, nullif(v_nota->>'manifestacao_destinatario', ''),
          coalesce(v_nota->>'nfe_completa', 'false') IN ('true', 't', '1'), nullif(v_nota->>'versao', '')::bigint,
          v_class->>'estado', v_class->>'motivo', nullif(v_class->>'fornecedor_id', '')::uuid, nullif(v_class->>'titulo_id', '')::bigint,
          CASE WHEN v_class->>'decisao' = 'JA_LANCADA' THEN 'MANUAL' END,
          CASE WHEN v_class->>'decisao' = 'JA_TEM_CIENCIA' THEN 'JA_EXISTIA' END,
          CASE WHEN v_class->>'decisao' = 'JA_TEM_CIENCIA' THEN now() END);
      v_dec := v_class->>'decisao';
    ELSE
      UPDATE public.cp_nfe_recebidas SET
        situacao_focus = v_situacao,
        manifestacao = coalesce(nullif(v_nota->>'manifestacao_destinatario', ''), manifestacao),
        nfe_completa = nfe_completa OR coalesce(v_nota->>'nfe_completa', 'false') IN ('true', 't', '1'),
        versao_focus = greatest(coalesce(versao_focus, 0), coalesce(nullif(v_nota->>'versao', '')::bigint, 0)),
        valor_total = coalesce(nullif(v_nota->>'valor_total', '')::numeric(14, 2), valor_total),
        atualizado_em = now()
      WHERE id = v_atual.id;
      v_dec := 'ATUALIZADA';
      IF v_situacao <> 'autorizada' THEN
        IF v_atual.estado = 'IMPORTADA' THEN
          UPDATE public.cp_nfe_recebidas SET estado = 'NO_QUADRO',
                 motivo = 'Cancelada pelo emitente depois do lançamento: confira o título nº ' || v_atual.titulo_id || '.'
           WHERE id = v_atual.id;
          v_dec := 'CANCELADA_DEPOIS_DO_TITULO';
        ELSIF v_atual.estado IN ('NOVA', 'CIENCIA_REGISTRADA', 'NO_QUADRO') THEN
          UPDATE public.cp_nfe_recebidas SET estado = 'IGNORADA',
                 motivo = 'Nota ' || v_situacao || ' na Sefaz (cancelada ou denegada pelo emitente).'
           WHERE id = v_atual.id;
          v_dec := 'IGNORADA';
        END IF;
      END IF;
    END IF;
    v_cont := jsonb_set(v_cont, ARRAY[v_dec], to_jsonb(coalesce((v_cont->>v_dec)::int, 0) + 1));
  END LOOP;

  UPDATE public.cp_nfe_automacao SET versao_cursor = greatest(versao_cursor, coalesce(p_max_versao, 0)), atualizado_em = now()
   WHERE empresa_id = p_empresa;
  RETURN v_cont;
END;
$$;

-- Trabalho pendente da empresa: ciencias a registrar, notas a importar, XML a anexar.
CREATE FUNCTION public.cp_nfe_pendentes(p_empresa bigint)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  select jsonb_build_object(
    'ciencia', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'chave', r.chave) order by r.id)
                           from (select * from public.cp_nfe_recebidas
                                  where empresa_id = p_empresa and estado = 'NOVA' and tentativas < 5
                                  order by id limit 30) r), '[]'::jsonb),
    'importar', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'chave', r.chave, 'nfe_completa', r.nfe_completa,
                                                              'aceita', r.aceita_por is not null) order by r.id)
                            from (select * from public.cp_nfe_recebidas
                                   where empresa_id = p_empresa and estado = 'CIENCIA_REGISTRADA' and tentativas < 5
                                   order by id limit 30) r), '[]'::jsonb),
    'anexar', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'chave', r.chave, 'titulo_id', r.titulo_id) order by r.id)
                          from (select * from public.cp_nfe_recebidas
                                 where empresa_id = p_empresa and estado = 'IMPORTADA' and titulo_origem = 'AUTOMATICA'
                                   and anexo_id is null and tentativas < 5
                                 order by id limit 30) r), '[]'::jsonb))
$$;

-- Resultado da ciencia automatica de uma nota (a rota fez o POST na Focus).
CREATE FUNCTION public.cp_nfe_ciencia_resultado(p_nota bigint, p_ok boolean, p_protocolo text, p_erro text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF coalesce(p_ok, false) THEN
    UPDATE public.cp_nfe_recebidas SET estado = 'CIENCIA_REGISTRADA', ciencia_em = now(), ciencia_origem = 'AUTOMATICA',
           ciencia_protocolo = nullif(btrim(coalesce(p_protocolo, '')), ''), manifestacao = 'ciencia', ultimo_erro = null,
           tentativas = 0, atualizado_em = now()
     WHERE id = p_nota AND estado = 'NOVA';
  ELSE
    UPDATE public.cp_nfe_recebidas SET tentativas = tentativas + 1, ultimo_erro = left(coalesce(p_erro, 'erro'), 500),
           estado = CASE WHEN tentativas + 1 >= 5 THEN 'NO_QUADRO' ELSE estado END,
           motivo = CASE WHEN tentativas + 1 >= 5 THEN 'Ciência automática recusada 5 vezes: ' || left(coalesce(p_erro, 'erro'), 300) ELSE motivo END,
           atualizado_em = now()
     WHERE id = p_nota AND estado = 'NOVA';
  END IF;
END;
$$;

-- Nota completa que nao vira titulo automatico (sem duplicata, nao e compra, XML com problema).
CREATE FUNCTION public.cp_nfe_para_quadro(p_nota bigint, p_motivo text, p_nfe_completa boolean)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  update public.cp_nfe_recebidas
     set estado = 'NO_QUADRO', motivo = left(coalesce(p_motivo, 'Conferir à mão.'), 500),
         nfe_completa = nfe_completa or coalesce(p_nfe_completa, false), atualizado_em = now()
   where id = p_nota and estado in ('NOVA', 'CIENCIA_REGISTRADA')
$$;

-- Erro passageiro numa nota (Focus fora, XML ainda resumo): conta tentativa, nao muda o estado.
CREATE FUNCTION public.cp_nfe_registrar_erro(p_nota bigint, p_erro text, p_contar boolean)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  update public.cp_nfe_recebidas
     set ultimo_erro = left(coalesce(p_erro, 'erro'), 500),
         tentativas = tentativas + case when coalesce(p_contar, true) then 1 else 0 end,
         atualizado_em = now()
   where id = p_nota
$$;

-- Cria o titulo da nota completa pela regra da P5 (AGUARDANDO_APROVACAO, origem AUTOMATICA).
-- p_emitente: dados do emitente lidos do XML (para cp_fornecedor_garantir); p_dados/p_parcelas: como
-- a tela manda para cp_titulo_salvar. Ja lancada: liga ao titulo sem erro. Semelhante ou erro: quadro.
CREATE FUNCTION public.cp_nfe_titulo_automatico(p_nota bigint, p_emitente jsonb, p_dados jsonb, p_parcelas jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_n public.cp_nfe_recebidas;
  v_titulo bigint;
  v_forn jsonb;
  v_garantido jsonb;
  v_salvo jsonb;
  v_msg text;
  v_estado text;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' OR auth.uid() IS NOT NULL THEN
    RAISE EXCEPTION 'Só a rodada automática cria título por aqui.' USING ERRCODE = '42501';
  END IF;
  PERFORM set_config('cp.automacao_nfe', 'on', true);

  SELECT * INTO v_n FROM public.cp_nfe_recebidas WHERE id = p_nota FOR UPDATE;
  IF NOT FOUND OR v_n.estado <> 'CIENCIA_REGISTRADA' THEN
    RETURN jsonb_build_object('resultado', 'IGNORADO', 'motivo', 'Nota fora do estado de importação.');
  END IF;

  v_titulo := public.cp__nfe_titulo_da_chave(v_n.empresa_id, v_n.chave);
  IF v_titulo IS NOT NULL THEN
    UPDATE public.cp_nfe_recebidas SET estado = 'IMPORTADA', titulo_id = v_titulo, titulo_origem = 'MANUAL', nfe_completa = true,
           motivo = 'Lançada à mão no título nº ' || v_titulo || '.', atualizado_em = now() WHERE id = p_nota;
    RETURN jsonb_build_object('resultado', 'JA_LANCADA', 'titulo_id', v_titulo);
  END IF;

  -- Sem aceite da Edina, so fornecedor conhecido (pode ter mudado desde a ciencia).
  IF v_n.aceita_por IS NULL THEN
    v_forn := public.cp__nfe_fornecedor_conhecido(v_n.emitente_documento);
    IF NOT (v_forn->>'ok')::boolean THEN
      UPDATE public.cp_nfe_recebidas SET estado = 'NO_QUADRO', motivo = v_forn->>'motivo', nfe_completa = true, atualizado_em = now()
       WHERE id = p_nota;
      RETURN jsonb_build_object('resultado', 'QUADRO', 'motivo', v_forn->>'motivo');
    END IF;
  END IF;

  BEGIN
    v_garantido := public.cp_fornecedor_garantir(p_emitente || jsonb_build_object('chave', v_n.chave));
    v_salvo := public.cp_titulo_salvar(null,
      p_dados || jsonb_build_object('empresa_id', v_n.empresa_id, 'fornecedor_id', v_garantido->>'cliente_id',
                                    'chave_acesso', v_n.chave, 'situacao', 'AGUARDANDO_APROVACAO', 'origem', 'AUTOMATICA'),
      p_parcelas, null);
    IF NOT coalesce((v_salvo->>'gravado')::boolean, false) THEN
      RAISE EXCEPTION 'SEMELHANTE:%', (SELECT string_agg(DISTINCT s->>'titulo_id', ', ') FROM jsonb_array_elements(v_salvo->'semelhantes') s);
    END IF;
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_msg = MESSAGE_TEXT;
    v_titulo := public.cp__nfe_titulo_da_chave(v_n.empresa_id, v_n.chave);
    IF v_titulo IS NOT NULL THEN
      v_estado := 'IMPORTADA';
    ELSE
      v_estado := 'NO_QUADRO';
    END IF;
    UPDATE public.cp_nfe_recebidas SET
      estado = v_estado,
      titulo_id = v_titulo,
      titulo_origem = CASE WHEN v_titulo IS NOT NULL THEN 'MANUAL' END,
      nfe_completa = true,
      ultimo_erro = left(v_msg, 500),
      motivo = CASE
        WHEN v_titulo IS NOT NULL THEN 'Lançada à mão no título nº ' || v_titulo || '.'
        WHEN v_msg LIKE 'SEMELHANTE:%' THEN 'Parecida com o título nº ' || substr(v_msg, 12) || ' (mesmo fornecedor e valor, vencimento a até 3 dias): conferir à mão.'
        ELSE 'Não foi possível criar o título: ' || left(v_msg, 300)
      END,
      atualizado_em = now()
    WHERE id = p_nota;
    RETURN jsonb_build_object('resultado', CASE WHEN v_titulo IS NOT NULL THEN 'JA_LANCADA' ELSE 'QUADRO' END,
                              'titulo_id', v_titulo, 'motivo', v_msg);
  END;

  v_titulo := (v_salvo->'titulo'->>'id')::bigint;
  UPDATE public.cp_nfe_recebidas SET estado = 'IMPORTADA', titulo_id = v_titulo, titulo_origem = 'AUTOMATICA', nfe_completa = true,
         fornecedor_id = (v_garantido->>'cliente_id')::uuid, motivo = 'Título nº ' || v_titulo || ' criado pela automação.',
         ultimo_erro = null, tentativas = 0, atualizado_em = now()
   WHERE id = p_nota;
  RETURN jsonb_build_object('resultado', 'CRIADO', 'titulo_id', v_titulo, 'fornecedor', v_garantido->>'acao');
END;
$$;

-- Registra o XML (ja enviado ao bucket pela rota, na pasta do titulo) como anexo XML do titulo.
CREATE FUNCTION public.cp_nfe_anexo_automatico(p_nota bigint, p_caminho text, p_nome text, p_tamanho bigint)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_n public.cp_nfe_recebidas;
  v_anexo jsonb;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' OR auth.uid() IS NOT NULL THEN
    RAISE EXCEPTION 'Só a rodada automática anexa por aqui.' USING ERRCODE = '42501';
  END IF;
  PERFORM set_config('cp.automacao_nfe', 'on', true);
  SELECT * INTO v_n FROM public.cp_nfe_recebidas WHERE id = p_nota FOR UPDATE;
  IF NOT FOUND OR v_n.titulo_id IS NULL OR v_n.anexo_id IS NOT NULL THEN
    RETURN jsonb_build_object('resultado', 'IGNORADO');
  END IF;
  v_anexo := public.cp_anexo_registrar(v_n.titulo_id, 'XML', p_caminho, p_nome, 'application/xml', p_tamanho,
                                       'XML da NF-e baixado da Focus pela automação');
  UPDATE public.cp_nfe_recebidas SET anexo_id = (v_anexo->>'id')::bigint, ultimo_erro = null, atualizado_em = now() WHERE id = p_nota;
  RETURN jsonb_build_object('resultado', 'ANEXADO', 'anexo_id', (v_anexo->>'id')::bigint);
END;
$$;

-- 8. Edina (contas_pagar.lancar) -----------------------------------------------------------------

-- Aceitar uma nota do quadro. A rota ja registrou a ciencia na Focus (p_protocolo) quando precisava.
-- XML ainda nao completo: CIENCIA_REGISTRADA (a rodada importa quando chegar). XML completo: segue no
-- quadro marcada como aceita e a tela abre a importacao para conferir.
CREATE FUNCTION public.cp_nfe_recebida_aceitar(p_nota bigint, p_protocolo text, p_ciencia_feita boolean)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_n public.cp_nfe_recebidas;
BEGIN
  PERFORM public.cp__exigir_permissao('contas_pagar.lancar');
  SELECT * INTO v_n FROM public.cp_nfe_recebidas WHERE id = p_nota FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Nota recebida % não encontrada.', p_nota USING ERRCODE = 'P0002';
  END IF;
  IF v_n.estado NOT IN ('NO_QUADRO', 'NOVA') THEN
    RAISE EXCEPTION 'Esta nota está % e não pode ser aceita.', lower(replace(v_n.estado, '_', ' ')) USING ERRCODE = '22023';
  END IF;
  UPDATE public.cp_nfe_recebidas SET
    aceita_por = v_uid,
    aceita_em = now(),
    estado = CASE WHEN nfe_completa THEN 'NO_QUADRO' ELSE 'CIENCIA_REGISTRADA' END,
    motivo = CASE WHEN nfe_completa THEN 'Aceita: conferir na importação.' ELSE 'Aceita: a importação acontece quando o XML completo chegar.' END,
    manifestacao = CASE WHEN coalesce(p_ciencia_feita, false) THEN 'ciencia' ELSE manifestacao END,
    ciencia_em = CASE WHEN coalesce(p_ciencia_feita, false) THEN now() ELSE ciencia_em END,
    ciencia_por = CASE WHEN coalesce(p_ciencia_feita, false) THEN v_uid ELSE ciencia_por END,
    ciencia_origem = CASE WHEN coalesce(p_ciencia_feita, false) THEN 'ACEITE' ELSE coalesce(ciencia_origem, 'JA_EXISTIA') END,
    ciencia_protocolo = CASE WHEN coalesce(p_ciencia_feita, false) THEN nullif(btrim(coalesce(p_protocolo, '')), '') ELSE ciencia_protocolo END,
    tentativas = 0,
    ultimo_erro = null,
    atualizado_em = now()
  WHERE id = p_nota
  RETURNING * INTO v_n;
  RETURN to_jsonb(v_n);
END;
$$;

CREATE FUNCTION public.cp_nfe_recebida_ignorar(p_nota bigint, p_motivo text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_n public.cp_nfe_recebidas;
BEGIN
  PERFORM public.cp__exigir_permissao('contas_pagar.lancar');
  SELECT * INTO v_n FROM public.cp_nfe_recebidas WHERE id = p_nota FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Nota recebida % não encontrada.', p_nota USING ERRCODE = 'P0002';
  END IF;
  IF v_n.estado NOT IN ('NO_QUADRO', 'NOVA', 'CIENCIA_REGISTRADA') THEN
    RAISE EXCEPTION 'Esta nota está % e não pode ser ignorada.', lower(replace(v_n.estado, '_', ' ')) USING ERRCODE = '22023';
  END IF;
  UPDATE public.cp_nfe_recebidas SET estado = 'IGNORADA', ignorada_por = v_uid, ignorada_em = now(),
         motivo = coalesce('Ignorada: ' || nullif(btrim(coalesce(p_motivo, '')), ''), 'Ignorada pela conferência.'), atualizado_em = now()
   WHERE id = p_nota
  RETURNING * INTO v_n;
  RETURN to_jsonb(v_n);
END;
$$;

-- 9. Permissoes de execucao ----------------------------------------------------------------------

REVOKE ALL ON FUNCTION public.cp__nfe_titulo_da_chave(bigint, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cp__nfe_fornecedor_conhecido(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cp__nfe_classificar(bigint, jsonb, timestamptz) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.cp_nfe_automacao_definir(bigint, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.cp_nfe_simular(bigint, jsonb, timestamptz) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.cp_nfe_recebida_aceitar(bigint, text, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.cp_nfe_recebida_ignorar(bigint, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cp_nfe_automacao_definir(bigint, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cp_nfe_simular(bigint, jsonb, timestamptz) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.cp_nfe_recebida_aceitar(bigint, text, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cp_nfe_recebida_ignorar(bigint, text) TO authenticated;

-- Rodada: so service_role.
REVOKE ALL ON FUNCTION public.cp_nfe_rodada_iniciar(bigint) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cp_nfe_rodada_concluir(bigint, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cp_nfe_rodada_registrar(bigint, jsonb, bigint) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cp_nfe_pendentes(bigint) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cp_nfe_ciencia_resultado(bigint, boolean, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cp_nfe_para_quadro(bigint, text, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cp_nfe_registrar_erro(bigint, text, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cp_nfe_titulo_automatico(bigint, jsonb, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cp_nfe_anexo_automatico(bigint, text, text, bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cp_nfe_rodada_iniciar(bigint) TO service_role;
GRANT EXECUTE ON FUNCTION public.cp_nfe_rodada_concluir(bigint, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.cp_nfe_rodada_registrar(bigint, jsonb, bigint) TO service_role;
GRANT EXECUTE ON FUNCTION public.cp_nfe_pendentes(bigint) TO service_role;
GRANT EXECUTE ON FUNCTION public.cp_nfe_ciencia_resultado(bigint, boolean, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.cp_nfe_para_quadro(bigint, text, boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.cp_nfe_registrar_erro(bigint, text, boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.cp_nfe_titulo_automatico(bigint, jsonb, jsonb, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.cp_nfe_anexo_automatico(bigint, text, text, bigint) TO service_role;

-- ROLLBACK:
-- reaplicar cp_titulo_salvar de 20261210i_cp_aprovacao e cp__exigir_permissao sem o desvio da automacao;
-- ALTER TABLE public.cp_titulos DROP CONSTRAINT cp_titulos_origem_check;
-- ALTER TABLE public.cp_titulos ADD CONSTRAINT cp_titulos_origem_check CHECK (origem IN ('MANUAL', 'XML', 'RECORRENCIA'));
--   (antes, nenhum titulo AUTOMATICA pode existir)
-- DROP FUNCTION das RPCs cp_nfe_* e cp__nfe_*; DROP FUNCTION public.cp__automacao_nfe();
-- DROP TRIGGER trg_audit_cp_nfe_recebidas ON public.cp_nfe_recebidas; DROP TRIGGER trg_audit_cp_nfe_automacao ON public.cp_nfe_automacao;
-- DELETE FROM audit.config_v2 WHERE schema_name = 'public' AND table_name IN ('cp_nfe_recebidas', 'cp_nfe_automacao');
-- DROP TABLE public.cp_nfe_recebidas; DROP TABLE public.cp_nfe_automacao;
