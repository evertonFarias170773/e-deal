-- 20261210k_cp_baixas (autorizacao do Everton, 10/12/2026 - Contas a Pagar, etapa 1, P7)
--
--   1. cp_baixas: um pagamento (uma ou mais parcelas, de um ou mais titulos da mesma empresa): data,
--      conta bancaria (ativa, da empresa dos titulos), forma, comprovante (anexo COMPROVANTE,
--      obrigatorio), observacoes, autor; ESTORNADA com motivo. Complemento de pendencia aponta a
--      pendencia (pendencia_id).
--   2. cp_baixa_parcelas: cada parcela do pagamento: valor devido (valor - desconto + acrescimo da
--      parcela; no complemento, o que faltou), valor pago, juros e desconto informados, diferenca
--      (valor pago - valor devido).
--   3. cp_pendencias: diferenca entre o valor pago e o da parcela. Nada e cancelado: a parcela fica
--      PENDENTE_CONFERENCIA ate o ADM (contas_pagar.admin) aceitar a diferenca com motivo, registrar o
--      complemento (pagou a menos: exatamente o que falta, com comprovante) ou alguem estornar a baixa.
--      Situacao ABERTA / ACEITA / COMPLEMENTADA / ESTORNADA.
--   4. Regras da baixa (contas_pagar.baixar): comprovante obrigatorio; so titulo APROVADO; so parcela
--      ABERTA (paga, pendente ou cancelada recusa); fornecedor bloqueado ou com troca de dados
--      bancarios pendente recusa; data nao futura; valor pago > 0. Todas as parcelas do titulo pagas ->
--      titulo QUITADO. Parcela pendente nao conta como paga.
--   5. Estorno (contas_pagar.baixar, motivo obrigatorio): a baixa inteira. Parcela volta a ABERTA e o
--      titulo a APROVADO; pendencia da baixa fica ESTORNADA. Estornar o complemento volta a parcela
--      para PENDENTE_CONFERENCIA e reabre a pendencia. Baixa com complemento ativo: estornar o
--      complemento antes.
--   6. cp_anexo_registrar aceita contas_pagar.baixar para anexo COMPROVANTE; cp_anexo_remover recusa
--      comprovante de baixa ativa.
--   RLS so leitura (contas_pagar.view) nas tres tabelas, auditoria, RPCs sem anon/PUBLIC. Nada sai
--   para banco: a baixa so registra o pagamento feito no banco.

SET LOCAL lock_timeout = '5s';

-- 1. Tabelas ---------------------------------------------------------------------------------------

CREATE TABLE public.cp_baixas (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    empresa_id bigint NOT NULL REFERENCES public.empresas(id),
    data_pagamento date NOT NULL,
    conta_bancaria_id bigint NOT NULL REFERENCES public.cp_contas_bancarias(id),
    forma_pagamento text NOT NULL
        CHECK (forma_pagamento IN ('BOLETO', 'PIX', 'TRANSFERENCIA', 'DEBITO_AUTOMATICO', 'CARTAO_CREDITO', 'DINHEIRO')),
    valor_pago numeric(14, 2) NOT NULL CHECK (valor_pago > 0),
    comprovante_anexo_id bigint NOT NULL REFERENCES public.cp_anexos(id),
    pendencia_id bigint,
    observacoes text,
    situacao text NOT NULL DEFAULT 'ATIVA' CHECK (situacao IN ('ATIVA', 'ESTORNADA')),
    estorno_motivo text,
    estornado_por uuid,
    estornado_em timestamptz,
    criado_por uuid NOT NULL,
    criado_em timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT cp_baixas_estorno_com_motivo CHECK (situacao <> 'ESTORNADA' OR coalesce(btrim(estorno_motivo), '') <> '')
);

CREATE TABLE public.cp_baixa_parcelas (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    baixa_id bigint NOT NULL REFERENCES public.cp_baixas(id),
    parcela_id bigint NOT NULL REFERENCES public.cp_parcelas(id),
    titulo_id bigint NOT NULL REFERENCES public.cp_titulos(id),
    valor_devido numeric(14, 2) NOT NULL,
    valor_pago numeric(14, 2) NOT NULL CHECK (valor_pago > 0),
    juros numeric(14, 2) NOT NULL DEFAULT 0 CHECK (juros >= 0),
    desconto numeric(14, 2) NOT NULL DEFAULT 0 CHECK (desconto >= 0),
    diferenca numeric(14, 2) GENERATED ALWAYS AS (valor_pago - valor_devido) STORED,
    CONSTRAINT cp_baixa_parcelas_unica UNIQUE (baixa_id, parcela_id)
);

CREATE INDEX cp_baixa_parcelas_parcela ON public.cp_baixa_parcelas (parcela_id);
CREATE INDEX cp_baixa_parcelas_titulo ON public.cp_baixa_parcelas (titulo_id);

CREATE TABLE public.cp_pendencias (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    tipo text NOT NULL DEFAULT 'DIFERENCA_VALOR' CHECK (tipo IN ('DIFERENCA_VALOR')),
    parcela_id bigint NOT NULL REFERENCES public.cp_parcelas(id),
    titulo_id bigint NOT NULL REFERENCES public.cp_titulos(id),
    baixa_id bigint NOT NULL REFERENCES public.cp_baixas(id),
    valor_devido numeric(14, 2) NOT NULL,
    valor_pago numeric(14, 2) NOT NULL,
    diferenca numeric(14, 2) NOT NULL CHECK (diferenca <> 0),
    situacao text NOT NULL DEFAULT 'ABERTA' CHECK (situacao IN ('ABERTA', 'ACEITA', 'COMPLEMENTADA', 'ESTORNADA')),
    resolucao_motivo text,
    complemento_baixa_id bigint REFERENCES public.cp_baixas(id),
    resolvido_por uuid,
    resolvido_em timestamptz,
    criado_por uuid NOT NULL,
    criado_em timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT cp_pendencias_aceita_com_motivo CHECK (situacao <> 'ACEITA' OR coalesce(btrim(resolucao_motivo), '') <> '')
);

ALTER TABLE public.cp_baixas ADD CONSTRAINT cp_baixas_pendencia_fk FOREIGN KEY (pendencia_id) REFERENCES public.cp_pendencias(id);

CREATE INDEX cp_pendencias_parcela ON public.cp_pendencias (parcela_id);
CREATE INDEX cp_pendencias_aberta ON public.cp_pendencias (situacao) WHERE situacao = 'ABERTA';
-- Uma pendencia aberta por parcela.
CREATE UNIQUE INDEX cp_pendencias_uma_aberta ON public.cp_pendencias (parcela_id) WHERE situacao = 'ABERTA';

COMMENT ON TABLE public.cp_baixas IS 'Contas a Pagar: pagamentos registrados (baixa). Grava so pelas RPCs cp_baixa_registrar, cp_baixa_estornar e cp_pendencia_complementar.';
COMMENT ON TABLE public.cp_baixa_parcelas IS 'Contas a Pagar: parcelas de cada baixa, com valor devido, pago e diferenca.';
COMMENT ON TABLE public.cp_pendencias IS 'Contas a Pagar: diferenca entre valor pago e valor da parcela. Resolve: cp_pendencia_aceitar, cp_pendencia_complementar ou cp_baixa_estornar.';

ALTER TABLE public.cp_baixas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cp_baixa_parcelas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cp_pendencias ENABLE ROW LEVEL SECURITY;
CREATE POLICY cp_baixas_leitura ON public.cp_baixas
    FOR SELECT TO authenticated USING (public.cp__tem_permissao('contas_pagar.view'));
CREATE POLICY cp_baixa_parcelas_leitura ON public.cp_baixa_parcelas
    FOR SELECT TO authenticated USING (public.cp__tem_permissao('contas_pagar.view'));
CREATE POLICY cp_pendencias_leitura ON public.cp_pendencias
    FOR SELECT TO authenticated USING (public.cp__tem_permissao('contas_pagar.view'));

INSERT INTO audit.config_v2 (schema_name, table_name, enabled, ignored_columns) VALUES
    ('public', 'cp_baixas', true, ARRAY[]::text[]),
    ('public', 'cp_baixa_parcelas', true, ARRAY[]::text[]),
    ('public', 'cp_pendencias', true, ARRAY[]::text[]);
CREATE TRIGGER trg_audit_cp_baixas AFTER INSERT OR DELETE OR UPDATE ON public.cp_baixas
    FOR EACH ROW EXECUTE FUNCTION audit.log_row_changes_v2();
CREATE TRIGGER trg_audit_cp_baixa_parcelas AFTER INSERT OR DELETE OR UPDATE ON public.cp_baixa_parcelas
    FOR EACH ROW EXECUTE FUNCTION audit.log_row_changes_v2();
CREATE TRIGGER trg_audit_cp_pendencias AFTER INSERT OR DELETE OR UPDATE ON public.cp_pendencias
    FOR EACH ROW EXECUTE FUNCTION audit.log_row_changes_v2();

-- 2. Auxiliares ----------------------------------------------------------------------------------

-- Titulo com todas as parcelas (nao canceladas) pagas -> QUITADO; com alguma nao paga e QUITADO -> APROVADO.
CREATE FUNCTION public.cp__atualizar_quitacao(p_titulo bigint)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_situacao text;
  v_todas_pagas boolean;
BEGIN
  SELECT t.situacao INTO v_situacao FROM public.cp_titulos t WHERE t.id = p_titulo;
  SELECT bool_and(p.situacao = 'PAGA') INTO v_todas_pagas
    FROM public.cp_parcelas p WHERE p.titulo_id = p_titulo AND p.situacao <> 'CANCELADA';
  IF v_situacao = 'APROVADO' AND coalesce(v_todas_pagas, false) THEN
    UPDATE public.cp_titulos SET situacao = 'QUITADO', atualizado_por = auth.uid(), atualizado_em = now() WHERE id = p_titulo;
  ELSIF v_situacao = 'QUITADO' AND NOT coalesce(v_todas_pagas, false) THEN
    UPDATE public.cp_titulos SET situacao = 'APROVADO', atualizado_por = auth.uid(), atualizado_em = now() WHERE id = p_titulo;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.cp__atualizar_quitacao(bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cp__atualizar_quitacao(bigint) TO service_role;

-- Registra uma baixa (sem conferir permissao: quem chama confere).
--   p_itens: [{parcela_id, valor_pago, juros, desconto}]
--   p_dados: {data_pagamento, conta_bancaria_id, forma_pagamento, observacoes,
--             comprovante: {caminho, nome, tipo_mime, tamanho}}
--   p_pendencia: complemento de uma pendencia (uma parcela, valor = o que faltou) ou null.
CREATE FUNCTION public.cp__registrar_baixa(p_itens jsonb, p_dados jsonb, p_pendencia bigint)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_hoje date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
  v_data date := nullif(btrim(coalesce(p_dados->>'data_pagamento', '')), '')::date;
  v_conta bigint := nullif(btrim(coalesce(p_dados->>'conta_bancaria_id', '')), '')::bigint;
  v_forma text := nullif(upper(btrim(coalesce(p_dados->>'forma_pagamento', ''))), '');
  v_caminho text := nullif(btrim(coalesce(p_dados->'comprovante'->>'caminho', '')), '');
  v_nome text := nullif(btrim(coalesce(p_dados->'comprovante'->>'nome', '')), '');
  v_empresa_conta bigint;
  v_item jsonb;
  v_n int := 0;
  v_p record;
  v_pend public.cp_pendencias;
  v_titulo_anexo bigint;
  v_anexo bigint;
  v_baixa bigint;
  v_total numeric(14, 2) := 0;
  v_pago numeric(14, 2);
  v_devido numeric(14, 2);
  v_titulos bigint[] := '{}';
  v_t bigint;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'AUTH: sessão expirada.' USING ERRCODE = '42501';
  END IF;
  IF jsonb_typeof(p_itens) IS DISTINCT FROM 'array' OR jsonb_array_length(p_itens) = 0 THEN
    RAISE EXCEPTION 'Escolha ao menos uma parcela para baixar.' USING ERRCODE = '22023';
  END IF;
  IF jsonb_array_length(p_itens) > 100 THEN
    RAISE EXCEPTION 'No máximo 100 parcelas por pagamento.' USING ERRCODE = '22023';
  END IF;
  IF (SELECT count(DISTINCT x->>'parcela_id') FROM jsonb_array_elements(p_itens) x) <> jsonb_array_length(p_itens) THEN
    RAISE EXCEPTION 'A mesma parcela foi informada duas vezes neste pagamento.' USING ERRCODE = '22023';
  END IF;
  IF v_caminho IS NULL OR v_nome IS NULL THEN
    RAISE EXCEPTION 'Anexe o comprovante do pagamento: sem comprovante não há baixa.' USING ERRCODE = '22023';
  END IF;
  IF v_data IS NULL THEN
    RAISE EXCEPTION 'Informe a data do pagamento.' USING ERRCODE = '22023';
  END IF;
  IF v_data > v_hoje THEN
    RAISE EXCEPTION 'A data do pagamento não pode ser futura.' USING ERRCODE = '22023';
  END IF;
  SELECT cb.empresa_id INTO v_empresa_conta FROM public.cp_contas_bancarias cb WHERE cb.id = v_conta AND cb.ativa;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Escolha a conta bancária de onde saiu o pagamento (conta ativa).' USING ERRCODE = '22023';
  END IF;
  IF v_forma IS NULL THEN
    RAISE EXCEPTION 'Escolha a forma de pagamento.' USING ERRCODE = '22023';
  END IF;

  IF p_pendencia IS NOT NULL THEN
    SELECT * INTO v_pend FROM public.cp_pendencias WHERE id = p_pendencia FOR UPDATE;
    IF NOT FOUND OR v_pend.situacao <> 'ABERTA' THEN
      RAISE EXCEPTION 'Pendência % não encontrada ou já resolvida.', p_pendencia USING ERRCODE = '22023';
    END IF;
    IF v_pend.diferenca > 0 THEN
      RAISE EXCEPTION 'Foi pago a mais (R$ %): não cabe complemento. Aceite a diferença ou estorne a baixa.',
        to_char(v_pend.diferenca, 'FM999G999G990D00') USING ERRCODE = '22023';
    END IF;
    IF jsonb_array_length(p_itens) <> 1 OR (p_itens->0->>'parcela_id')::bigint <> v_pend.parcela_id THEN
      RAISE EXCEPTION 'O complemento é só da parcela da pendência.' USING ERRCODE = '22023';
    END IF;
  END IF;

  -- Conferir cada parcela (travadas) antes de gravar qualquer coisa.
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_itens) LOOP
    v_n := v_n + 1;
    SELECT p.id, p.numero, p.situacao AS p_situacao, p.valor, p.desconto, p.acrescimo, p.titulo_id,
           t.situacao AS t_situacao, t.empresa_id, f.bloqueado, f.dados_bancarios_status,
           coalesce(nullif(c.fantasia, ''), c.nome) AS fornecedor
      INTO v_p
      FROM public.cp_parcelas p
      JOIN public.cp_titulos t ON t.id = p.titulo_id
      JOIN public.cp_fornecedores f ON f.cliente_id = t.fornecedor_id
      JOIN public.clientes c ON c.id = t.fornecedor_id
     WHERE p.id = nullif(btrim(coalesce(v_item->>'parcela_id', '')), '')::bigint
       FOR UPDATE OF p, t;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Item %: parcela não encontrada.', v_n USING ERRCODE = 'P0002';
    END IF;
    IF p_pendencia IS NULL AND v_p.p_situacao <> 'ABERTA' THEN
      RAISE EXCEPTION 'Título %, parcela %: %.', v_p.titulo_id, v_p.numero,
        CASE v_p.p_situacao WHEN 'PAGA' THEN 'já está paga'
                            WHEN 'PENDENTE_CONFERENCIA' THEN 'já tem pagamento com pendência de conferência; resolva a pendência'
                            ELSE 'está cancelada' END USING ERRCODE = '22023';
    END IF;
    IF p_pendencia IS NOT NULL AND v_p.p_situacao <> 'PENDENTE_CONFERENCIA' THEN
      RAISE EXCEPTION 'Título %, parcela %: não está pendente de conferência.', v_p.titulo_id, v_p.numero USING ERRCODE = '22023';
    END IF;
    IF v_p.t_situacao <> 'APROVADO' THEN
      RAISE EXCEPTION 'Título % está %: só título aprovado é baixado.', v_p.titulo_id, lower(replace(v_p.t_situacao, '_', ' '))
        USING ERRCODE = '22023';
    END IF;
    IF v_p.empresa_id <> v_empresa_conta THEN
      RAISE EXCEPTION 'Título % é de outra empresa: a conta do pagamento tem de ser da empresa do título.', v_p.titulo_id
        USING ERRCODE = '22023';
    END IF;
    IF v_p.bloqueado THEN
      RAISE EXCEPTION 'Título %: fornecedor % está bloqueado.', v_p.titulo_id, v_p.fornecedor USING ERRCODE = '22023';
    END IF;
    IF v_p.dados_bancarios_status = 'PENDENTE' THEN
      RAISE EXCEPTION 'Título %: o fornecedor % tem troca de dados bancários esperando o ADM confirmar.', v_p.titulo_id, v_p.fornecedor
        USING ERRCODE = '22023';
    END IF;
    v_pago := nullif(btrim(coalesce(v_item->>'valor_pago', '')), '')::numeric(14, 2);
    IF v_pago IS NULL OR v_pago <= 0 THEN
      RAISE EXCEPTION 'Título %, parcela %: informe o valor pago.', v_p.titulo_id, v_p.numero USING ERRCODE = '22023';
    END IF;
    IF coalesce(nullif(btrim(coalesce(v_item->>'juros', '')), '')::numeric, 0) < 0
       OR coalesce(nullif(btrim(coalesce(v_item->>'desconto', '')), '')::numeric, 0) < 0 THEN
      RAISE EXCEPTION 'Título %, parcela %: juros e desconto não podem ser negativos.', v_p.titulo_id, v_p.numero USING ERRCODE = '22023';
    END IF;
    IF p_pendencia IS NOT NULL AND v_pago <> -v_pend.diferenca THEN
      RAISE EXCEPTION 'O complemento tem de ser exatamente o que faltou: R$ %.', to_char(-v_pend.diferenca, 'FM999G999G990D00')
        USING ERRCODE = '22023';
    END IF;
    v_total := v_total + v_pago;
    IF NOT v_p.titulo_id = ANY (v_titulos) THEN v_titulos := v_titulos || v_p.titulo_id; END IF;
  END LOOP;

  -- Comprovante: tem de estar na pasta de um dos titulos do pagamento e existir no bucket.
  SELECT t INTO v_titulo_anexo FROM unnest(v_titulos) t WHERE v_caminho LIKE 'titulo/' || t || '/%' LIMIT 1;
  IF v_titulo_anexo IS NULL THEN
    RAISE EXCEPTION 'O comprovante tem de ser enviado para um dos títulos deste pagamento.' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM storage.objects o WHERE o.bucket_id = 'contas-pagar-anexos' AND o.name = v_caminho) THEN
    RAISE EXCEPTION 'Comprovante não encontrado no armazenamento. Envie de novo.' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.cp_anexos (titulo_id, tipo, caminho, nome_arquivo, tipo_mime, tamanho_bytes, descricao, enviado_por)
  VALUES (v_titulo_anexo, 'COMPROVANTE', v_caminho, v_nome,
          nullif(btrim(coalesce(p_dados->'comprovante'->>'tipo_mime', '')), ''),
          nullif(btrim(coalesce(p_dados->'comprovante'->>'tamanho', '')), '')::bigint,
          CASE WHEN p_pendencia IS NULL THEN 'Comprovante de pagamento' ELSE 'Comprovante do complemento' END, v_uid)
  RETURNING id INTO v_anexo;

  INSERT INTO public.cp_baixas (empresa_id, data_pagamento, conta_bancaria_id, forma_pagamento, valor_pago,
                                comprovante_anexo_id, pendencia_id, observacoes, criado_por)
  VALUES (v_empresa_conta, v_data, v_conta, v_forma, v_total, v_anexo, p_pendencia,
          nullif(btrim(coalesce(p_dados->>'observacoes', '')), ''), v_uid)
  RETURNING id INTO v_baixa;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_itens) LOOP
    SELECT p.id, p.titulo_id, p.valor, p.desconto, p.acrescimo INTO v_p
      FROM public.cp_parcelas p WHERE p.id = (v_item->>'parcela_id')::bigint;
    v_pago := (v_item->>'valor_pago')::numeric(14, 2);
    v_devido := CASE WHEN p_pendencia IS NULL THEN v_p.valor - v_p.desconto + v_p.acrescimo ELSE -v_pend.diferenca END;
    INSERT INTO public.cp_baixa_parcelas (baixa_id, parcela_id, titulo_id, valor_devido, valor_pago, juros, desconto)
    VALUES (v_baixa, v_p.id, v_p.titulo_id, v_devido, v_pago,
            coalesce(nullif(btrim(coalesce(v_item->>'juros', '')), '')::numeric(14, 2), 0),
            coalesce(nullif(btrim(coalesce(v_item->>'desconto', '')), '')::numeric(14, 2), 0));
    IF p_pendencia IS NOT NULL THEN
      UPDATE public.cp_pendencias SET situacao = 'COMPLEMENTADA', complemento_baixa_id = v_baixa,
             resolucao_motivo = 'Complemento registrado (baixa nº ' || v_baixa || ').', resolvido_por = v_uid, resolvido_em = now()
       WHERE id = p_pendencia;
      UPDATE public.cp_parcelas SET situacao = 'PAGA', atualizado_por = v_uid, atualizado_em = now() WHERE id = v_p.id;
    ELSIF v_pago = v_devido THEN
      UPDATE public.cp_parcelas SET situacao = 'PAGA', atualizado_por = v_uid, atualizado_em = now() WHERE id = v_p.id;
    ELSE
      UPDATE public.cp_parcelas SET situacao = 'PENDENTE_CONFERENCIA', atualizado_por = v_uid, atualizado_em = now() WHERE id = v_p.id;
      INSERT INTO public.cp_pendencias (parcela_id, titulo_id, baixa_id, valor_devido, valor_pago, diferenca, criado_por)
      VALUES (v_p.id, v_p.titulo_id, v_baixa, v_devido, v_pago, v_pago - v_devido, v_uid);
    END IF;
  END LOOP;

  FOREACH v_t IN ARRAY v_titulos LOOP
    PERFORM public.cp__atualizar_quitacao(v_t);
  END LOOP;
  RETURN v_baixa;
END;
$$;

REVOKE ALL ON FUNCTION public.cp__registrar_baixa(jsonb, jsonb, bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cp__registrar_baixa(jsonb, jsonb, bigint) TO service_role;

-- Resumo da baixa para a tela.
CREATE FUNCTION public.cp__baixa_json(p_baixa bigint)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  select jsonb_build_object(
    'baixa', to_jsonb(b),
    'parcelas', (select jsonb_agg(jsonb_build_object('parcela_id', bp.parcela_id, 'titulo_id', bp.titulo_id,
                   'valor_devido', bp.valor_devido, 'valor_pago', bp.valor_pago, 'diferenca', bp.diferenca,
                   'parcela_situacao', p.situacao) order by bp.id)
                   from public.cp_baixa_parcelas bp join public.cp_parcelas p on p.id = bp.parcela_id
                  where bp.baixa_id = b.id),
    'pendencias', coalesce((select jsonb_agg(to_jsonb(pd) order by pd.id) from public.cp_pendencias pd where pd.baixa_id = b.id), '[]'::jsonb),
    'titulos', (select jsonb_agg(jsonb_build_object('id', t.id, 'situacao', t.situacao) order by t.id)
                  from public.cp_titulos t where t.id in (select bp.titulo_id from public.cp_baixa_parcelas bp where bp.baixa_id = b.id)))
    from public.cp_baixas b where b.id = p_baixa
$$;

REVOKE ALL ON FUNCTION public.cp__baixa_json(bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cp__baixa_json(bigint) TO service_role;

-- 3. RPCs ---------------------------------------------------------------------------------------

CREATE FUNCTION public.cp_baixa_registrar(p_itens jsonb, p_dados jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM public.cp__exigir_permissao('contas_pagar.baixar');
  RETURN public.cp__baixa_json(public.cp__registrar_baixa(p_itens, p_dados, null));
END;
$$;

REVOKE ALL ON FUNCTION public.cp_baixa_registrar(jsonb, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cp_baixa_registrar(jsonb, jsonb) TO authenticated, service_role;

-- Estorna a baixa inteira, com motivo.
CREATE FUNCTION public.cp_baixa_estornar(p_baixa bigint, p_motivo text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_motivo text := nullif(btrim(coalesce(p_motivo, '')), '');
  v_b public.cp_baixas;
  v_it record;
  v_outra bigint;
  v_titulos bigint[] := '{}';
  v_t bigint;
BEGIN
  PERFORM public.cp__exigir_permissao('contas_pagar.baixar');
  IF v_motivo IS NULL THEN
    RAISE EXCEPTION 'Informe o motivo do estorno.' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO v_b FROM public.cp_baixas WHERE id = p_baixa FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Baixa % não encontrada.', p_baixa USING ERRCODE = 'P0002';
  END IF;
  IF v_b.situacao <> 'ATIVA' THEN
    RAISE EXCEPTION 'Baixa % já foi estornada.', p_baixa USING ERRCODE = '22023';
  END IF;

  FOR v_it IN SELECT bp.parcela_id, bp.titulo_id FROM public.cp_baixa_parcelas bp WHERE bp.baixa_id = p_baixa LOOP
    PERFORM 1 FROM public.cp_parcelas p WHERE p.id = v_it.parcela_id FOR UPDATE;
    SELECT b2.id INTO v_outra FROM public.cp_baixa_parcelas bp2 JOIN public.cp_baixas b2 ON b2.id = bp2.baixa_id
     WHERE bp2.parcela_id = v_it.parcela_id AND b2.situacao = 'ATIVA' AND b2.id > p_baixa LIMIT 1;
    IF v_outra IS NOT NULL THEN
      RAISE EXCEPTION 'A parcela do título % tem o complemento na baixa nº %: estorne o complemento antes.', v_it.titulo_id, v_outra
        USING ERRCODE = '22023';
    END IF;
    IF v_b.pendencia_id IS NOT NULL THEN
      -- Estorno do complemento: a parcela volta a pendente e a pendencia reabre.
      UPDATE public.cp_parcelas SET situacao = 'PENDENTE_CONFERENCIA', atualizado_por = v_uid, atualizado_em = now() WHERE id = v_it.parcela_id;
      UPDATE public.cp_pendencias SET situacao = 'ABERTA', complemento_baixa_id = null, resolucao_motivo = null,
             resolvido_por = null, resolvido_em = null
       WHERE id = v_b.pendencia_id;
    ELSE
      UPDATE public.cp_parcelas SET situacao = 'ABERTA', atualizado_por = v_uid, atualizado_em = now() WHERE id = v_it.parcela_id;
      UPDATE public.cp_pendencias SET situacao = 'ESTORNADA', resolucao_motivo = 'Baixa estornada: ' || v_motivo,
             resolvido_por = v_uid, resolvido_em = now()
       WHERE baixa_id = p_baixa AND parcela_id = v_it.parcela_id AND situacao IN ('ABERTA', 'ACEITA');
    END IF;
    IF NOT v_it.titulo_id = ANY (v_titulos) THEN v_titulos := v_titulos || v_it.titulo_id; END IF;
  END LOOP;

  UPDATE public.cp_baixas SET situacao = 'ESTORNADA', estorno_motivo = v_motivo, estornado_por = v_uid, estornado_em = now()
   WHERE id = p_baixa;
  FOREACH v_t IN ARRAY v_titulos LOOP
    PERFORM public.cp__atualizar_quitacao(v_t);
  END LOOP;
  RETURN public.cp__baixa_json(p_baixa);
END;
$$;

REVOKE ALL ON FUNCTION public.cp_baixa_estornar(bigint, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cp_baixa_estornar(bigint, text) TO authenticated, service_role;

-- ADM aceita a diferenca, com motivo: a parcela fica paga.
CREATE FUNCTION public.cp_pendencia_aceitar(p_pendencia bigint, p_motivo text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_motivo text := nullif(btrim(coalesce(p_motivo, '')), '');
  v_pd public.cp_pendencias;
BEGIN
  PERFORM public.cp__exigir_permissao('contas_pagar.admin');
  IF v_motivo IS NULL THEN
    RAISE EXCEPTION 'Informe o motivo para aceitar a diferença.' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO v_pd FROM public.cp_pendencias WHERE id = p_pendencia FOR UPDATE;
  IF NOT FOUND OR v_pd.situacao <> 'ABERTA' THEN
    RAISE EXCEPTION 'Pendência % não encontrada ou já resolvida.', p_pendencia USING ERRCODE = '22023';
  END IF;
  UPDATE public.cp_pendencias SET situacao = 'ACEITA', resolucao_motivo = v_motivo, resolvido_por = v_uid, resolvido_em = now()
   WHERE id = p_pendencia;
  UPDATE public.cp_parcelas SET situacao = 'PAGA', atualizado_por = v_uid, atualizado_em = now() WHERE id = v_pd.parcela_id;
  PERFORM public.cp__atualizar_quitacao(v_pd.titulo_id);
  RETURN public.cp__baixa_json(v_pd.baixa_id);
END;
$$;

REVOKE ALL ON FUNCTION public.cp_pendencia_aceitar(bigint, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cp_pendencia_aceitar(bigint, text) TO authenticated, service_role;

-- ADM registra o complemento (pagou a menos): nova baixa do que faltou, com comprovante.
CREATE FUNCTION public.cp_pendencia_complementar(p_pendencia bigint, p_dados jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_parcela bigint;
BEGIN
  PERFORM public.cp__exigir_permissao('contas_pagar.admin');
  PERFORM public.cp__exigir_permissao('contas_pagar.baixar');
  SELECT parcela_id INTO v_parcela FROM public.cp_pendencias WHERE id = p_pendencia;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pendência % não encontrada.', p_pendencia USING ERRCODE = 'P0002';
  END IF;
  RETURN public.cp__baixa_json(public.cp__registrar_baixa(
    jsonb_build_array(jsonb_build_object('parcela_id', v_parcela, 'valor_pago', p_dados->>'valor_pago')),
    p_dados, p_pendencia));
END;
$$;

REVOKE ALL ON FUNCTION public.cp_pendencia_complementar(bigint, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cp_pendencia_complementar(bigint, jsonb) TO authenticated, service_role;

-- 4. Anexos: comprovante por quem baixa; comprovante de baixa ativa nao sai ---------------------

CREATE OR REPLACE FUNCTION public.cp_anexo_registrar(p_titulo_id bigint, p_tipo text, p_caminho text, p_nome text,
                                                     p_tipo_mime text, p_tamanho bigint, p_descricao text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_situacao text;
  v_linha public.cp_anexos;
BEGIN
  IF upper(btrim(coalesce(p_tipo, ''))) = 'COMPROVANTE' AND public.cp__tem_permissao('contas_pagar.baixar') THEN
    PERFORM public.cp__exigir_permissao('contas_pagar.baixar');
  ELSE
    PERFORM public.cp__exigir_permissao('contas_pagar.lancar');
  END IF;

  SELECT t.situacao INTO v_situacao FROM public.cp_titulos t WHERE t.id = p_titulo_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Título % não encontrado.', p_titulo_id USING ERRCODE = 'P0002';
  END IF;
  IF v_situacao = 'CANCELADO' THEN
    RAISE EXCEPTION 'Título cancelado não recebe anexo.' USING ERRCODE = '22023';
  END IF;
  IF coalesce(p_caminho, '') NOT LIKE 'titulo/' || p_titulo_id || '/%' THEN
    RAISE EXCEPTION 'Caminho do anexo fora da pasta do título.' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM storage.objects o WHERE o.bucket_id = 'contas-pagar-anexos' AND o.name = p_caminho) THEN
    RAISE EXCEPTION 'Arquivo não encontrado no armazenamento. Envie de novo.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.cp_anexos (titulo_id, tipo, caminho, nome_arquivo, tipo_mime, tamanho_bytes, descricao, enviado_por)
  VALUES (p_titulo_id, upper(btrim(coalesce(p_tipo, ''))), p_caminho, btrim(coalesce(p_nome, '')),
          nullif(btrim(coalesce(p_tipo_mime, '')), ''), p_tamanho, nullif(btrim(coalesce(p_descricao, '')), ''), v_uid)
  RETURNING * INTO v_linha;
  RETURN to_jsonb(v_linha);
END;
$$;

CREATE OR REPLACE FUNCTION public.cp_anexo_remover(p_id bigint, p_motivo text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_linha public.cp_anexos;
  v_baixa bigint;
BEGIN
  PERFORM public.cp__exigir_permissao('contas_pagar.lancar');
  IF coalesce(btrim(p_motivo), '') = '' THEN
    RAISE EXCEPTION 'Informe o motivo da remoção.' USING ERRCODE = '22023';
  END IF;
  SELECT b.id INTO v_baixa FROM public.cp_baixas b WHERE b.comprovante_anexo_id = p_id AND b.situacao = 'ATIVA' LIMIT 1;
  IF v_baixa IS NOT NULL THEN
    RAISE EXCEPTION 'Este anexo é o comprovante da baixa nº %: para tirá-lo, estorne a baixa.', v_baixa USING ERRCODE = '22023';
  END IF;
  UPDATE public.cp_anexos SET ativo = false, removido_por = v_uid, removido_em = now(), removido_motivo = btrim(p_motivo)
   WHERE id = p_id AND ativo
  RETURNING * INTO v_linha;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Anexo não encontrado ou já removido.' USING ERRCODE = 'P0002';
  END IF;
  RETURN to_jsonb(v_linha);
END;
$$;

-- ROLLBACK:
-- reaplicar cp_anexo_registrar e cp_anexo_remover de 20261210e_cp_anexos;
-- DROP FUNCTION public.cp_pendencia_complementar(bigint, jsonb);
-- DROP FUNCTION public.cp_pendencia_aceitar(bigint, text);
-- DROP FUNCTION public.cp_baixa_estornar(bigint, text);
-- DROP FUNCTION public.cp_baixa_registrar(jsonb, jsonb);
-- DROP FUNCTION public.cp__baixa_json(bigint);
-- DROP FUNCTION public.cp__registrar_baixa(jsonb, jsonb, bigint);
-- DROP FUNCTION public.cp__atualizar_quitacao(bigint);
-- DROP TRIGGER trg_audit_cp_pendencias ON public.cp_pendencias;
-- DROP TRIGGER trg_audit_cp_baixa_parcelas ON public.cp_baixa_parcelas;
-- DROP TRIGGER trg_audit_cp_baixas ON public.cp_baixas;
-- DELETE FROM audit.config_v2 WHERE schema_name = 'public' AND table_name IN ('cp_baixas', 'cp_baixa_parcelas', 'cp_pendencias');
-- ALTER TABLE public.cp_baixas DROP CONSTRAINT cp_baixas_pendencia_fk;
-- DROP TABLE public.cp_pendencias; DROP TABLE public.cp_baixa_parcelas; DROP TABLE public.cp_baixas;
-- (parcelas PAGA/PENDENTE_CONFERENCIA e titulos QUITADO voltam a ABERTA/APROVADO antes)
