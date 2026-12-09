-- 20261209a_preco_fixo_permissao (autorizacao nominal do Everton, 09/12/2026; caso do cliente 58810)
--
-- Decisao da diretoria (09/12/2026): preco fixo, "Usa Preco Fixo" e "Pode editar valor do frete"
-- sao SO do Super Administrador. Mesma regra do front (user.isSuperAdmin em CadastroFormPage):
-- perfil ativo com '*'; sem perfil ativo, usuarios.is_super_adm. Sem admin.usuarios.view,
-- sem cadastros.edit_credito, sem is_admin.
--   1. Auditoria em clientes_precos_fixos (audit.logs_v2, como clientes e produtos).
--   2. clientes_precos_fixos: leitura segue livre para authenticated; INSERT/UPDATE/DELETE so para Super Administrador.
--      As politicas restritivas do perfil Consulta ficam.
--   3. clientes: gatilho recusa mudar usa_preco_fixo ou pode_editar_frete sem ser Super Administrador.
--      null e false contam como iguais (o Salvar da tela manda false onde o banco tem null).
--      Vale so para chamadas como authenticated/anon; service_role, postgres e funcoes
--      SECURITY DEFINER (current_user = dono) nao sao barrados. Demais colunas sem mudanca de regra.
-- Precos existentes (inclusive os do 58810) nao mudam. Sem valor minimo.

SET LOCAL lock_timeout = '5s';

-- Permissao: so Super Administrador (mesma regra da tela)
CREATE FUNCTION public.usuario_eh_super_administrador()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  select case
    when u.user_id is null then false
    when p.id is not null then coalesce(p.permissoes ? '*', false)
    else coalesce(u.is_super_adm, false)
  end
  from (select auth.uid() as uid) a
  left join public.usuarios u on u.user_id = a.uid
  left join public.perfis p on p.id = u.id_perfil and p.ativo = true;
$$;

REVOKE ALL ON FUNCTION public.usuario_eh_super_administrador() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.usuario_eh_super_administrador() TO authenticated, service_role;

-- 1. Auditoria
INSERT INTO audit.config_v2 (schema_name, table_name, enabled, ignored_columns)
VALUES ('public', 'clientes_precos_fixos', true, ARRAY[]::text[]);

CREATE TRIGGER trg_audit_clientes_precos_fixos
    AFTER INSERT OR DELETE OR UPDATE ON public.clientes_precos_fixos
    FOR EACH ROW EXECUTE FUNCTION audit.log_row_changes_v2();

-- 2. Politicas de clientes_precos_fixos
DROP POLICY "Enable read/write for authenticated users only" ON public.clientes_precos_fixos;

CREATE POLICY precos_fixos_leitura ON public.clientes_precos_fixos
    FOR SELECT TO authenticated USING (true);
CREATE POLICY precos_fixos_insere ON public.clientes_precos_fixos
    FOR INSERT TO authenticated WITH CHECK (public.usuario_eh_super_administrador());
CREATE POLICY precos_fixos_altera ON public.clientes_precos_fixos
    FOR UPDATE TO authenticated USING (public.usuario_eh_super_administrador()) WITH CHECK (public.usuario_eh_super_administrador());
CREATE POLICY precos_fixos_apaga ON public.clientes_precos_fixos
    FOR DELETE TO authenticated USING (public.usuario_eh_super_administrador());

-- 3. Gatilho em clientes
CREATE FUNCTION public.clientes_trava_preco_fixo_frete()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF (coalesce(NEW.usa_preco_fixo, false) OR coalesce(NEW.pode_editar_frete, false))
       AND NOT public.usuario_eh_super_administrador() THEN
      RAISE EXCEPTION 'Sem permissão para ligar "Usa Preço Fixo" ou "Pode editar valor do frete" (só Super Administrador).'
        USING ERRCODE = '42501';
    END IF;
  ELSIF (coalesce(OLD.usa_preco_fixo, false) IS DISTINCT FROM coalesce(NEW.usa_preco_fixo, false)
         OR coalesce(OLD.pode_editar_frete, false) IS DISTINCT FROM coalesce(NEW.pode_editar_frete, false))
        AND NOT public.usuario_eh_super_administrador() THEN
    RAISE EXCEPTION 'Sem permissão para alterar "Usa Preço Fixo" ou "Pode editar valor do frete" (só Super Administrador).'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.clientes_trava_preco_fixo_frete() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_clientes_trava_preco_fixo_frete
    BEFORE INSERT OR UPDATE OF usa_preco_fixo, pode_editar_frete ON public.clientes
    FOR EACH ROW EXECUTE FUNCTION public.clientes_trava_preco_fixo_frete();

-- ROLLBACK:
-- DROP TRIGGER trg_clientes_trava_preco_fixo_frete ON public.clientes;
-- DROP FUNCTION public.clientes_trava_preco_fixo_frete();
-- DROP POLICY precos_fixos_leitura ON public.clientes_precos_fixos;
-- DROP POLICY precos_fixos_insere ON public.clientes_precos_fixos;
-- DROP POLICY precos_fixos_altera ON public.clientes_precos_fixos;
-- DROP POLICY precos_fixos_apaga ON public.clientes_precos_fixos;
-- CREATE POLICY "Enable read/write for authenticated users only" ON public.clientes_precos_fixos
--     AS PERMISSIVE FOR ALL TO authenticated USING (true) WITH CHECK (true);
-- DROP TRIGGER trg_audit_clientes_precos_fixos ON public.clientes_precos_fixos;
-- DELETE FROM audit.config_v2 WHERE schema_name = 'public' AND table_name = 'clientes_precos_fixos';
-- DROP FUNCTION public.usuario_eh_super_administrador();
