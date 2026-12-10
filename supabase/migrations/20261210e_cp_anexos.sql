-- 20261210e_cp_anexos (autorizacao do Everton, 10/12/2026 - Contas a Pagar, etapa 1, P4)
--
--   1. Bucket privado contas-pagar-anexos (15 MB; PDF, imagem e XML). Sem politica em
--      storage.objects: ninguem acessa direto; as rotas /api/contas-a-pagar conferem a permissao com
--      a sessao do usuario e so entao usam a service role para assinar envio (upload) e leitura (60 s).
--   2. cp_anexos: varios por titulo; tipos NOTA, XML, BOLETO, CONTRATO, RECIBO, COMPROVANTE.
--      Sem exclusao fisica: remover = ativo false, com quem, quando e motivo (auditado). O arquivo
--      continua no bucket.
--   3. RLS (leitura com contas_pagar.view, sem politica de escrita), auditoria.
--   4. RPCs cp_anexo_registrar (confere que o arquivo existe no bucket, na pasta do titulo) e
--      cp_anexo_remover, com contas_pagar.lancar, sem anon/PUBLIC.

SET LOCAL lock_timeout = '5s';

-- 1. Bucket ----------------------------------------------------------------------------------

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'contas-pagar-anexos',
  'contas-pagar-anexos',
  false,
  15728640,
  ARRAY['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'application/xml', 'text/xml']
);

-- 2. Tabela ---------------------------------------------------------------------------------

CREATE TABLE public.cp_anexos (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    titulo_id bigint NOT NULL REFERENCES public.cp_titulos(id),
    tipo text NOT NULL CHECK (tipo IN ('NOTA', 'XML', 'BOLETO', 'CONTRATO', 'RECIBO', 'COMPROVANTE')),
    caminho text NOT NULL UNIQUE,
    nome_arquivo text NOT NULL CHECK (btrim(nome_arquivo) <> ''),
    tipo_mime text,
    tamanho_bytes bigint CHECK (tamanho_bytes IS NULL OR tamanho_bytes >= 0),
    descricao text,
    ativo boolean NOT NULL DEFAULT true,
    enviado_por uuid,
    enviado_em timestamptz NOT NULL DEFAULT now(),
    removido_por uuid,
    removido_em timestamptz,
    removido_motivo text,
    CONSTRAINT cp_anexos_removido_com_motivo
        CHECK (ativo OR coalesce(btrim(removido_motivo), '') <> '')
);

CREATE INDEX cp_anexos_titulo ON public.cp_anexos (titulo_id);

COMMENT ON TABLE public.cp_anexos IS
  'Contas a Pagar: anexos do titulo (bucket contas-pagar-anexos). Grava so pelas RPCs cp_anexo_registrar e cp_anexo_remover; remover = inativar.';

-- 3. RLS e auditoria -------------------------------------------------------------------------

ALTER TABLE public.cp_anexos ENABLE ROW LEVEL SECURITY;

CREATE POLICY cp_anexos_leitura ON public.cp_anexos
    FOR SELECT TO authenticated USING (public.cp__tem_permissao('contas_pagar.view'));

INSERT INTO audit.config_v2 (schema_name, table_name, enabled, ignored_columns)
VALUES ('public', 'cp_anexos', true, ARRAY[]::text[]);

CREATE TRIGGER trg_audit_cp_anexos
    AFTER INSERT OR DELETE OR UPDATE ON public.cp_anexos
    FOR EACH ROW EXECUTE FUNCTION audit.log_row_changes_v2();

-- 4. RPCs -----------------------------------------------------------------------------------

-- Registra o anexo depois que o navegador subiu o arquivo pelo link assinado da rota
-- /api/contas-a-pagar/titulos/<id>/anexos/preparar. O caminho tem de estar na pasta do titulo
-- (titulo/<id>/) e o arquivo tem de existir no bucket.
CREATE FUNCTION public.cp_anexo_registrar(p_titulo_id bigint, p_tipo text, p_caminho text, p_nome text,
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
  PERFORM public.cp__exigir_permissao('contas_pagar.lancar');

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

CREATE FUNCTION public.cp_anexo_remover(p_id bigint, p_motivo text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_linha public.cp_anexos;
BEGIN
  PERFORM public.cp__exigir_permissao('contas_pagar.lancar');
  IF coalesce(btrim(p_motivo), '') = '' THEN
    RAISE EXCEPTION 'Informe o motivo da remoção.' USING ERRCODE = '22023';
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

REVOKE ALL ON FUNCTION public.cp_anexo_registrar(bigint, text, text, text, text, bigint, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.cp_anexo_remover(bigint, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cp_anexo_registrar(bigint, text, text, text, text, bigint, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.cp_anexo_remover(bigint, text) TO authenticated, service_role;

-- ROLLBACK:
-- DROP FUNCTION public.cp_anexo_remover(bigint, text);
-- DROP FUNCTION public.cp_anexo_registrar(bigint, text, text, text, text, bigint, text);
-- DROP TRIGGER trg_audit_cp_anexos ON public.cp_anexos;
-- DELETE FROM audit.config_v2 WHERE schema_name = 'public' AND table_name = 'cp_anexos';
-- DROP TABLE public.cp_anexos;
-- DELETE FROM storage.buckets WHERE id = 'contas-pagar-anexos';  -- so se o bucket estiver vazio
