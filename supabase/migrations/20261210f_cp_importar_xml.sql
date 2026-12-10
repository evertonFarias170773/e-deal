-- 20261210f_cp_importar_xml (autorizacao do Everton, 10/12/2026 - Contas a Pagar, etapa 1, P5)
--
--   1. cp__chave_nfe_valida(chave): 44 digitos e digito verificador (modulo 11, pesos 2 a 9 da direita
--      para a esquerda; resto 0 ou 1 -> DV 0). Mesma regra de chaveNfeValida (lib/nfe-xml.ts).
--   2. cp_fornecedor_garantir(p_dados): o emitente do XML vira fornecedor do titulo.
--        - CPF/CNPJ com mais de um cadastro: recusa (resolver no cadastro antes);
--        - um cadastro com cp_fornecedores: usa;
--        - um cadastro FORNECEDOR ou TRANSPORTADORA sem cp_fornecedores: cria a linha;
--        - um cadastro de outra categoria (CLIENTE, ORGAO_PUBLICO): recusa; categoria nao se troca
--          (mesma regra da carga do DDA, 10/12);
--        - nenhum cadastro: cria o cadastro FORNECEDOR com os dados do XML (razao, fantasia, CPF/CNPJ,
--          IE, telefone, cidade) + endereco PRINCIPAL do emitente + linha em cp_fornecedores.
--      contas_pagar.lancar; auditoria pelas tabelas (clientes, enderecos e cp_fornecedores ja auditadas).
--   3. cp_titulo_salvar (mesmo corpo de 20261210d) com duas mudancas: confere o digito da chave de
--      acesso e grava origem XML quando p_dados.origem = 'XML' (so na criacao). ACL mantido.

SET LOCAL lock_timeout = '5s';

CREATE FUNCTION public.cp__chave_nfe_valida(p text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  select case
    when coalesce(p, '') !~ '^[0-9]{44}$' then false
    else (
      select case when 11 - (sum(substr(p, i, 1)::int * (2 + ((43 - i) % 8))) % 11) >= 10 then 0
                  else 11 - (sum(substr(p, i, 1)::int * (2 + ((43 - i) % 8))) % 11) end
        from generate_series(1, 43) i
    ) = substr(p, 44, 1)::int
  end
$$;

REVOKE ALL ON FUNCTION public.cp__chave_nfe_valida(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cp__chave_nfe_valida(text) TO authenticated, service_role;

CREATE FUNCTION public.cp_fornecedor_garantir(p_dados jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_doc text := regexp_replace(coalesce(p_dados->>'documento', ''), '[^0-9]', '', 'g');
  v_nome text := nullif(btrim(coalesce(p_dados->>'nome', '')), '');
  v_ie text := nullif(regexp_replace(upper(coalesce(p_dados->>'ie', '')), '[^0-9A-Z]', '', 'g'), '');
  v_qtd int;
  v_c record;
  v_id uuid;
  v_idc integer;
BEGIN
  PERFORM public.cp__exigir_permissao('contas_pagar.lancar');

  IF length(v_doc) NOT IN (11, 14) THEN
    RAISE EXCEPTION 'CPF/CNPJ do emitente inválido.' USING ERRCODE = '22023';
  END IF;
  IF v_ie = 'ISENTO' THEN v_ie := null; END IF;

  SELECT count(*) INTO v_qtd FROM public.clientes c
   WHERE regexp_replace(coalesce(c.documento, ''), '[^0-9]', '', 'g') = v_doc;

  IF v_qtd > 1 THEN
    RAISE EXCEPTION 'O CPF/CNPJ % tem % cadastros. Resolva a duplicidade no cadastro antes de importar.', v_doc, v_qtd
      USING ERRCODE = '22023';
  END IF;

  IF v_qtd = 1 THEN
    SELECT c.id, c.id_cliente, c.categoria, c.nome INTO v_c FROM public.clientes c
     WHERE regexp_replace(coalesce(c.documento, ''), '[^0-9]', '', 'g') = v_doc;
    IF EXISTS (SELECT 1 FROM public.cp_fornecedores f WHERE f.cliente_id = v_c.id) THEN
      RETURN jsonb_build_object('cliente_id', v_c.id, 'id_cliente', v_c.id_cliente, 'categoria', v_c.categoria,
                                'nome', v_c.nome, 'acao', 'EXISTENTE');
    END IF;
    IF v_c.categoria IS NULL OR v_c.categoria NOT IN ('FORNECEDOR', 'TRANSPORTADORA') THEN
      RAISE EXCEPTION 'O emitente (CPF/CNPJ %) já está cadastrado como % (código %). Cadastro de cliente não vira fornecedor pela importação: fale com o ADM.',
        v_doc, coalesce(v_c.categoria, 'sem categoria'), v_c.id_cliente USING ERRCODE = '22023';
    END IF;
    INSERT INTO public.cp_fornecedores (cliente_id, criado_por, atualizado_por) VALUES (v_c.id, v_uid, v_uid);
    RETURN jsonb_build_object('cliente_id', v_c.id, 'id_cliente', v_c.id_cliente, 'categoria', v_c.categoria,
                              'nome', v_c.nome, 'acao', 'DADOS_DE_PAGAMENTO_CRIADOS');
  END IF;

  IF v_nome IS NULL THEN
    RAISE EXCEPTION 'O XML não traz o nome do emitente.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.clientes (categoria, nome, fantasia, documento, tipo_pessoa, ins_estadual, tipo_contribuinte,
                               telefone_fixo, cidade_uf, ativo, data_cadastro, obs)
  VALUES ('FORNECEDOR', v_nome, coalesce(nullif(btrim(coalesce(p_dados->>'fantasia', '')), ''), v_nome), v_doc,
          CASE WHEN length(v_doc) = 14 THEN 'JURIDICA' ELSE 'FISICA' END, v_ie, CASE WHEN v_ie IS NOT NULL THEN '1' ELSE '9' END,
          nullif(regexp_replace(coalesce(p_dados->>'telefone', ''), '[^0-9]', '', 'g'), ''),
          nullif(btrim(coalesce(p_dados->>'cidade', '')) || CASE WHEN coalesce(p_dados->>'uf', '') <> '' THEN ' - ' || upper(btrim(p_dados->>'uf')) ELSE '' END, ''),
          true, current_date,
          'Fornecedor cadastrado pela importação do XML da NF-e ' || coalesce(p_dados->>'chave', '') || ' (Contas a Pagar).')
  RETURNING id, id_cliente INTO v_id, v_idc;

  INSERT INTO public.enderecos (id_cliente, cep, endereco, numero, complemento, bairro, cidade, uf, tipo_endereco, obs)
  VALUES (v_idc,
          nullif(regexp_replace(coalesce(p_dados->>'cep', ''), '[^0-9]', '', 'g'), ''),
          nullif(btrim(coalesce(p_dados->>'logradouro', '')), ''),
          nullif(btrim(coalesce(p_dados->>'numero', '')), ''),
          nullif(btrim(coalesce(p_dados->>'complemento', '')), ''),
          nullif(btrim(coalesce(p_dados->>'bairro', '')), ''),
          nullif(btrim(coalesce(p_dados->>'cidade', '')), ''),
          nullif(upper(btrim(coalesce(p_dados->>'uf', ''))), ''),
          'PRINCIPAL', 'Endereço importado do XML da NF-e');

  INSERT INTO public.cp_fornecedores (cliente_id, criado_por, atualizado_por) VALUES (v_id, v_uid, v_uid);

  RETURN jsonb_build_object('cliente_id', v_id, 'id_cliente', v_idc, 'categoria', 'FORNECEDOR', 'nome', v_nome,
                            'acao', 'CADASTRO_CRIADO');
END;
$$;

REVOKE ALL ON FUNCTION public.cp_fornecedor_garantir(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cp_fornecedor_garantir(jsonb) TO authenticated, service_role;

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
  -- P5 (20261210f): origem XML quando o titulo nasce da importacao do XML da NF-e.
  v_origem text := CASE WHEN upper(btrim(coalesce(p_dados->>'origem', ''))) = 'XML' THEN 'XML' ELSE 'MANUAL' END;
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

-- ROLLBACK:
-- reaplicar cp_titulo_salvar de 20261210d_cp_titulos_parcelas;
-- DROP FUNCTION public.cp_fornecedor_garantir(jsonb);
-- DROP FUNCTION public.cp__chave_nfe_valida(text);
