-- 20261210i_cp_aprovacao (autorizacao do Everton, 10/12/2026 - Contas a Pagar, etapa 1, P6)
--
--   1. cp_titulos: situacao ganha REPROVADO; colunas da aprovacao vigente (aprovado_por, aprovado_em,
--      valor_aprovado) e do recebimento da mercadoria (mercadoria_recebida_por/em: a aprovacao ja
--      marca, decisao de 10/12).
--   2. cp_aprovacoes: historico, so acrescenta (sem UPDATE/DELETE por ninguem pela API). Acao
--      APROVADO / REPROVADO / CORRECAO_PEDIDA / DEVOLVIDO_POR_ALTERACAO; origem TELA / LOTE /
--      CARGA_INICIAL_SISTEMA_ANTIGO / ALTERACAO_DO_TITULO; motivo (obrigatorio em reprovar, pedir
--      correcao e devolucao); autor; data; valor aprovado; dados aprovados (empresa, fornecedor,
--      total, forma de pagamento e parcelas com vencimento, valor, desconto, acrescimo, codigo de
--      barras e PIX) para comparar depois.
--   3. cp_titulo_decidir(p_id, p_acao, p_motivo): aprovar, reprovar ou pedir correcao de UM titulo
--      em AGUARDANDO_APROVACAO. contas_pagar.aprovar. Quem lancou (criado_por) ou enviou para
--      aprovacao (enviado_aprovacao_por) nao aprova o proprio titulo, exceto quem tem
--      contas_pagar.admin. Sem alcada por valor.
--        - aprovar: APROVADO + mercadoria recebida;
--        - pedir correcao: volta a RASCUNHO para quem lancou corrigir e reenviar;
--        - reprovar: REPROVADO (nao segue para pagamento; quem lanca pode cancelar).
--   4. cp_titulos_aprovar_lote(p_ids): aprova varios; cada titulo passa pela mesma regra e o que for
--      recusado volta na lista "recusados" com o motivo, sem desfazer os aprovados.
--   5. cp_titulos_aprovar_carga_inicial(p_ids, p_referencia): carga dos titulos ja aprovados no
--      sistema antigo. contas_pagar.admin. Entra APROVADO com origem CARGA_INICIAL_SISTEMA_ANTIGO e o
--      autor da carga, sem a regra de quem lancou.
--   6. cp_titulo_salvar: passa a aceitar titulo APROVADO (todas as parcelas ABERTA). Mudou empresa,
--      fornecedor, valor, vencimento, desconto, acrescimo, quantidade de parcelas, forma de pagamento,
--      codigo de barras ou PIX -> volta para AGUARDANDO_APROVACAO, limpa a aprovacao vigente e
--      registra DEVOLVIDO_POR_ALTERACAO com o que mudou. Descricao, observacoes, categoria, conta
--      prevista, numero, serie, chave e datas do documento nao devolvem. Resto igual a 20261210f.
--   7. cp_titulo_cancelar: tambem cancela titulo REPROVADO (libera chave, documento e boleto).
--   RLS: cp_aprovacoes le com contas_pagar.view, sem politica de escrita. Auditoria. RPCs sem
--   anon/PUBLIC.

SET LOCAL lock_timeout = '5s';

-- 1. Titulos -------------------------------------------------------------------------------------

ALTER TABLE public.cp_titulos DROP CONSTRAINT cp_titulos_situacao_check;
ALTER TABLE public.cp_titulos ADD CONSTRAINT cp_titulos_situacao_check
    CHECK (situacao IN ('RASCUNHO', 'AGUARDANDO_APROVACAO', 'APROVADO', 'REPROVADO', 'QUITADO', 'CANCELADO'));

ALTER TABLE public.cp_titulos
    ADD COLUMN aprovado_por uuid,
    ADD COLUMN aprovado_em timestamptz,
    ADD COLUMN valor_aprovado numeric(14, 2),
    ADD COLUMN mercadoria_recebida_por uuid,
    ADD COLUMN mercadoria_recebida_em timestamptz;

-- 2. Historico de aprovacao ------------------------------------------------------------------

CREATE TABLE public.cp_aprovacoes (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    titulo_id bigint NOT NULL REFERENCES public.cp_titulos(id),
    acao text NOT NULL CHECK (acao IN ('APROVADO', 'REPROVADO', 'CORRECAO_PEDIDA', 'DEVOLVIDO_POR_ALTERACAO')),
    origem text NOT NULL DEFAULT 'TELA'
        CHECK (origem IN ('TELA', 'LOTE', 'CARGA_INICIAL_SISTEMA_ANTIGO', 'ALTERACAO_DO_TITULO')),
    motivo text,
    valor_aprovado numeric(14, 2),
    dados_aprovados jsonb,
    autor uuid NOT NULL,
    criado_em timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT cp_aprovacoes_motivo_obrigatorio
        CHECK (acao = 'APROVADO' OR coalesce(btrim(motivo), '') <> ''),
    CONSTRAINT cp_aprovacoes_aprovado_com_valor
        CHECK (acao <> 'APROVADO' OR (valor_aprovado IS NOT NULL AND dados_aprovados IS NOT NULL))
);

CREATE INDEX cp_aprovacoes_titulo ON public.cp_aprovacoes (titulo_id, criado_em);

COMMENT ON TABLE public.cp_aprovacoes IS
  'Contas a Pagar: historico de aprovacao do titulo (so acrescenta). Grava so pelas RPCs cp_titulo_decidir, cp_titulos_aprovar_lote, cp_titulos_aprovar_carga_inicial e cp_titulo_salvar.';

ALTER TABLE public.cp_aprovacoes ENABLE ROW LEVEL SECURITY;
CREATE POLICY cp_aprovacoes_leitura ON public.cp_aprovacoes
    FOR SELECT TO authenticated USING (public.cp__tem_permissao('contas_pagar.view'));

INSERT INTO audit.config_v2 (schema_name, table_name, enabled, ignored_columns) VALUES
    ('public', 'cp_aprovacoes', true, ARRAY[]::text[]);
CREATE TRIGGER trg_audit_cp_aprovacoes
    AFTER INSERT OR DELETE OR UPDATE ON public.cp_aprovacoes
    FOR EACH ROW EXECUTE FUNCTION audit.log_row_changes_v2();

-- 3. Funcoes auxiliares ------------------------------------------------------------------------

-- O que a aprovacao cobre: empresa, fornecedor, total, forma de pagamento e as parcelas nao
-- canceladas (vencimento, valor, desconto, acrescimo, codigo de barras, PIX).
CREATE FUNCTION public.cp__dados_aprovados(p_titulo bigint)
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  select jsonb_build_object(
    'empresa_id', t.empresa_id,
    'fornecedor_id', t.fornecedor_id,
    'valor_total', t.valor_total,
    'forma_pagamento', t.forma_pagamento,
    'parcelas', coalesce((
      select jsonb_agg(jsonb_build_object(
               'numero', p.numero, 'vencimento', p.vencimento, 'valor', p.valor, 'desconto', p.desconto,
               'acrescimo', p.acrescimo, 'codigo_barras', p.codigo_barras, 'pix_copia_cola', p.pix_copia_cola)
             order by p.numero)
        from public.cp_parcelas p
       where p.titulo_id = t.id and p.situacao <> 'CANCELADA'), '[]'::jsonb))
    from public.cp_titulos t
   where t.id = p_titulo
$$;

REVOKE ALL ON FUNCTION public.cp__dados_aprovados(bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cp__dados_aprovados(bigint) TO authenticated, service_role;

-- O que mudou entre dois retratos de cp__dados_aprovados, em palavras ("valor total", "vencimento"...).
CREATE FUNCTION public.cp__mudancas_aprovacao(a jsonb, b jsonb)
RETURNS text[]
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
  r text[] := '{}';
  v_campo record;
BEGIN
  IF a->'empresa_id' IS DISTINCT FROM b->'empresa_id' THEN r := r || 'empresa'; END IF;
  IF a->'fornecedor_id' IS DISTINCT FROM b->'fornecedor_id' THEN r := r || 'fornecedor'; END IF;
  IF (a->>'valor_total')::numeric IS DISTINCT FROM (b->>'valor_total')::numeric THEN r := r || 'valor total'; END IF;
  IF a->'forma_pagamento' IS DISTINCT FROM b->'forma_pagamento' THEN r := r || 'forma de pagamento'; END IF;
  IF jsonb_array_length(coalesce(a->'parcelas', '[]')) IS DISTINCT FROM jsonb_array_length(coalesce(b->'parcelas', '[]')) THEN
    r := r || 'quantidade de parcelas';
  END IF;
  FOR v_campo IN
    SELECT * FROM (VALUES ('vencimento', 'vencimento', false), ('valor', 'valor da parcela', true),
                          ('desconto', 'desconto', true), ('acrescimo', 'acréscimo', true),
                          ('codigo_barras', 'código de barras', false), ('pix_copia_cola', 'PIX', false)) AS c(chave, rotulo, numerico)
  LOOP
    IF EXISTS (
      SELECT 1
        FROM jsonb_array_elements(coalesce(a->'parcelas', '[]')) x
        JOIN jsonb_array_elements(coalesce(b->'parcelas', '[]')) y ON (x->>'numero') = (y->>'numero')
       WHERE CASE WHEN v_campo.numerico THEN (x->>v_campo.chave)::numeric IS DISTINCT FROM (y->>v_campo.chave)::numeric
                  ELSE (x->>v_campo.chave) IS DISTINCT FROM (y->>v_campo.chave) END
    ) THEN
      r := r || v_campo.rotulo;
    END IF;
  END LOOP;
  RETURN r;
END;
$$;

REVOKE ALL ON FUNCTION public.cp__mudancas_aprovacao(jsonb, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cp__mudancas_aprovacao(jsonb, jsonb) TO authenticated, service_role;

-- Aprova um titulo (sem conferir permissao: quem chama confere). p_conferir_autor = false so na carga
-- inicial do sistema antigo.
CREATE FUNCTION public.cp__aprovar(p_id bigint, p_origem text, p_motivo text, p_conferir_autor boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_t public.cp_titulos;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'AUTH: sessão expirada.' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_t FROM public.cp_titulos WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Título % não encontrado.', p_id USING ERRCODE = 'P0002';
  END IF;
  IF p_origem = 'CARGA_INICIAL_SISTEMA_ANTIGO' THEN
    IF v_t.situacao NOT IN ('RASCUNHO', 'AGUARDANDO_APROVACAO') THEN
      RAISE EXCEPTION 'Título % está % e não entra pela carga inicial.', p_id, lower(replace(v_t.situacao, '_', ' '))
        USING ERRCODE = '22023';
    END IF;
  ELSIF v_t.situacao <> 'AGUARDANDO_APROVACAO' THEN
    RAISE EXCEPTION 'Título % está % e não pode ser aprovado.', p_id, lower(replace(v_t.situacao, '_', ' '))
      USING ERRCODE = '22023';
  END IF;
  IF p_conferir_autor AND v_uid IN (v_t.criado_por, v_t.enviado_aprovacao_por)
     AND NOT public.cp__tem_permissao('contas_pagar.admin') THEN
    RAISE EXCEPTION 'Título %: quem lançou ou enviou o título para aprovação não pode aprová-lo.', p_id
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.cp_titulos SET
    situacao = 'APROVADO',
    aprovado_por = v_uid,
    aprovado_em = now(),
    valor_aprovado = v_t.valor_total,
    mercadoria_recebida_por = coalesce(mercadoria_recebida_por, v_uid),
    mercadoria_recebida_em = coalesce(mercadoria_recebida_em, now()),
    atualizado_por = v_uid,
    atualizado_em = now()
  WHERE id = p_id;

  INSERT INTO public.cp_aprovacoes (titulo_id, acao, origem, motivo, valor_aprovado, dados_aprovados, autor)
  VALUES (p_id, 'APROVADO', p_origem, nullif(btrim(coalesce(p_motivo, '')), ''), v_t.valor_total,
          public.cp__dados_aprovados(p_id), v_uid);
END;
$$;

REVOKE ALL ON FUNCTION public.cp__aprovar(bigint, text, text, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cp__aprovar(bigint, text, text, boolean) TO service_role;

-- 4. RPCs de aprovacao ---------------------------------------------------------------------------

-- Aprovar, reprovar ou pedir correcao de um titulo aguardando aprovacao.
CREATE FUNCTION public.cp_titulo_decidir(p_id bigint, p_acao text, p_motivo text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_acao text := upper(btrim(coalesce(p_acao, '')));
  v_motivo text := nullif(btrim(coalesce(p_motivo, '')), '');
  v_t public.cp_titulos;
BEGIN
  PERFORM public.cp__exigir_permissao('contas_pagar.aprovar');

  IF v_acao = 'APROVADO' THEN
    PERFORM public.cp__aprovar(p_id, 'TELA', v_motivo, true);
  ELSIF v_acao IN ('REPROVADO', 'CORRECAO_PEDIDA') THEN
    IF v_motivo IS NULL THEN
      RAISE EXCEPTION '%', CASE v_acao WHEN 'REPROVADO' THEN 'Informe o motivo da reprovação.'
                                       ELSE 'Informe o que precisa ser corrigido.' END USING ERRCODE = '22023';
    END IF;
    SELECT * INTO v_t FROM public.cp_titulos WHERE id = p_id FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Título % não encontrado.', p_id USING ERRCODE = 'P0002';
    END IF;
    IF v_t.situacao <> 'AGUARDANDO_APROVACAO' THEN
      RAISE EXCEPTION 'Título % está % e não está aguardando aprovação.', p_id, lower(replace(v_t.situacao, '_', ' '))
        USING ERRCODE = '22023';
    END IF;
    UPDATE public.cp_titulos SET
      situacao = CASE v_acao WHEN 'REPROVADO' THEN 'REPROVADO' ELSE 'RASCUNHO' END,
      enviado_aprovacao_por = CASE v_acao WHEN 'REPROVADO' THEN enviado_aprovacao_por END,
      enviado_aprovacao_em = CASE v_acao WHEN 'REPROVADO' THEN enviado_aprovacao_em END,
      atualizado_por = v_uid,
      atualizado_em = now()
    WHERE id = p_id;
    INSERT INTO public.cp_aprovacoes (titulo_id, acao, origem, motivo, autor)
    VALUES (p_id, v_acao, 'TELA', v_motivo, v_uid);
  ELSE
    RAISE EXCEPTION 'Ação inválida: %. Use APROVADO, REPROVADO ou CORRECAO_PEDIDA.', p_acao USING ERRCODE = '22023';
  END IF;

  RETURN (SELECT to_jsonb(t) FROM public.cp_titulos t WHERE t.id = p_id);
END;
$$;

REVOKE ALL ON FUNCTION public.cp_titulo_decidir(bigint, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cp_titulo_decidir(bigint, text, text) TO authenticated, service_role;

-- Aprovacao em lote: cada titulo com a mesma regra; recusado nao desfaz os outros.
CREATE FUNCTION public.cp_titulos_aprovar_lote(p_ids bigint[])
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_id bigint;
  v_aprovados bigint[] := '{}';
  v_recusados jsonb := '[]'::jsonb;
BEGIN
  PERFORM public.cp__exigir_permissao('contas_pagar.aprovar');
  IF p_ids IS NULL OR cardinality(p_ids) = 0 THEN
    RAISE EXCEPTION 'Escolha ao menos um título.' USING ERRCODE = '22023';
  END IF;
  IF cardinality(p_ids) > 500 THEN
    RAISE EXCEPTION 'No máximo 500 títulos por lote.' USING ERRCODE = '22023';
  END IF;
  FOR v_id IN SELECT DISTINCT x FROM unnest(p_ids) x ORDER BY 1 LOOP
    BEGIN
      PERFORM public.cp__aprovar(v_id, 'LOTE', null, true);
      v_aprovados := v_aprovados || v_id;
    EXCEPTION WHEN OTHERS THEN
      v_recusados := v_recusados || jsonb_build_object('titulo_id', v_id, 'motivo', SQLERRM);
    END;
  END LOOP;
  RETURN jsonb_build_object('aprovados', to_jsonb(v_aprovados), 'recusados', v_recusados);
END;
$$;

REVOKE ALL ON FUNCTION public.cp_titulos_aprovar_lote(bigint[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cp_titulos_aprovar_lote(bigint[]) TO authenticated, service_role;

-- Carga inicial: titulos ja aprovados no sistema antigo entram APROVADO, com o autor da carga.
-- Tudo ou nada: um titulo fora da regra desfaz a carga inteira.
CREATE FUNCTION public.cp_titulos_aprovar_carga_inicial(p_ids bigint[], p_referencia text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_id bigint;
  v_n int := 0;
  v_ref text := nullif(btrim(coalesce(p_referencia, '')), '');
BEGIN
  PERFORM public.cp__exigir_permissao('contas_pagar.admin');
  IF p_ids IS NULL OR cardinality(p_ids) = 0 THEN
    RAISE EXCEPTION 'Escolha ao menos um título.' USING ERRCODE = '22023';
  END IF;
  FOR v_id IN SELECT DISTINCT x FROM unnest(p_ids) x ORDER BY 1 LOOP
    PERFORM public.cp__aprovar(v_id, 'CARGA_INICIAL_SISTEMA_ANTIGO',
      'Carga inicial do sistema antigo' || coalesce(' (' || v_ref || ')', ''), false);
    v_n := v_n + 1;
  END LOOP;
  RETURN jsonb_build_object('aprovados', v_n);
END;
$$;

REVOKE ALL ON FUNCTION public.cp_titulos_aprovar_carga_inicial(bigint[], text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cp_titulos_aprovar_carga_inicial(bigint[], text) TO authenticated, service_role;

-- 5. Cancelar: tambem titulo reprovado ---------------------------------------------------------

CREATE OR REPLACE FUNCTION public.cp_titulo_cancelar(p_id bigint, p_motivo text)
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
  IF v_t.situacao NOT IN ('RASCUNHO', 'AGUARDANDO_APROVACAO', 'REPROVADO') THEN
    RAISE EXCEPTION 'Só título em rascunho, aguardando aprovação ou reprovado pode ser cancelado aqui.' USING ERRCODE = '22023';
  END IF;
  UPDATE public.cp_parcelas SET situacao = 'CANCELADA', atualizado_por = v_uid, atualizado_em = now()
   WHERE titulo_id = p_id AND situacao <> 'CANCELADA';
  UPDATE public.cp_titulos SET situacao = 'CANCELADO', cancelado_motivo = btrim(p_motivo), cancelado_por = v_uid,
         cancelado_em = now(), atualizado_por = v_uid, atualizado_em = now()
   WHERE id = p_id;
  RETURN (SELECT to_jsonb(t) FROM public.cp_titulos t WHERE t.id = p_id);
END;
$$;

-- 6. Salvar: titulo aprovado pode ser alterado; mudanca coberta pela aprovacao devolve ----------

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
  v_origem text := CASE WHEN upper(btrim(coalesce(p_dados->>'origem', ''))) = 'XML' THEN 'XML' ELSE 'MANUAL' END;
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

-- ROLLBACK:
-- reaplicar cp_titulo_salvar de 20261210f_cp_importar_xml e cp_titulo_cancelar de 20261210d_cp_titulos_parcelas;
-- DROP FUNCTION public.cp_titulos_aprovar_carga_inicial(bigint[], text);
-- DROP FUNCTION public.cp_titulos_aprovar_lote(bigint[]);
-- DROP FUNCTION public.cp_titulo_decidir(bigint, text, text);
-- DROP FUNCTION public.cp__aprovar(bigint, text, text, boolean);
-- DROP FUNCTION public.cp__mudancas_aprovacao(jsonb, jsonb);
-- DROP FUNCTION public.cp__dados_aprovados(bigint);
-- DROP TRIGGER trg_audit_cp_aprovacoes ON public.cp_aprovacoes;
-- DELETE FROM audit.config_v2 WHERE schema_name = 'public' AND table_name = 'cp_aprovacoes';
-- DROP TABLE public.cp_aprovacoes;
-- ALTER TABLE public.cp_titulos DROP COLUMN aprovado_por, DROP COLUMN aprovado_em, DROP COLUMN valor_aprovado,
--   DROP COLUMN mercadoria_recebida_por, DROP COLUMN mercadoria_recebida_em;
-- (com titulo REPROVADO gravado, cancelar antes) ALTER TABLE public.cp_titulos DROP CONSTRAINT cp_titulos_situacao_check;
-- ALTER TABLE public.cp_titulos ADD CONSTRAINT cp_titulos_situacao_check
--   CHECK (situacao IN ('RASCUNHO', 'AGUARDANDO_APROVACAO', 'APROVADO', 'QUITADO', 'CANCELADO'));
