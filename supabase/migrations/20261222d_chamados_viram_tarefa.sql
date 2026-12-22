-- 20261222d_chamados_viram_tarefa
-- Cada chamado novo de "Reportar problema" vira uma tarefa do gestor (pedido do
-- Everton, 22/12/2026). Quem cria e o banco, na mesma transacao do chamado: a IA
-- continua sem gravar nada fora de chamados*.
--
-- O QUE CRIA
--   1. Coluna public.chamados.tarefa_id (a tarefa atual do chamado) e o indice unico dela.
--   2. Funcao interna chamados__criar_tarefa.
--   3. Dois gatilhos em chamados: cria a tarefa e leva o status para ela.
--   4. Dois gatilhos em tarefas_equipe: trava a situacao e leva a situacao para o
--      chamado. So agem quando a situacao muda E a tarefa esta ligada a um chamado.
--
-- REGRAS
--   - Tarefa para os GESTORes de chamados_acesso, criada em nome de quem relatou,
--     com o titulo do chamado. O relato NAO vai: os administradores veem todas as tarefas.
--   - Em andamento = assumida; Resolvido = concluida, nos dois sentidos.
--   - So o gestor assume, conclui ou cancela tarefa de chamado.
--   - Cancelar a tarefa nao mexe no chamado.
--   - Chamado com tarefa nao volta para Novo. Resolvido que volta para Em andamento
--     ganha tarefa nova, porque tarefa concluida nao reabre.
--   - Se a tarefa nao puder ser criada, o chamado fica salvo com tarefa_id nulo.
--
-- O QUE NAO MEXE
--   Nenhuma linha existente: os chamados 1 e 2 ficam sem tarefa, e nunca ganham uma.
--   Nenhuma tarefa, politica, permissao ou funcao que ja existe. A trava
--   tarefas_equipe__guarda continua igual e vale tambem para estas tarefas.
--
-- ORDEM: aplicar ANTES de publicar o codigo, que le chamados.tarefa_id.
--
-- ROLLBACK (publicar antes o codigo anterior; as tarefas ja criadas ficam, como tarefas comuns)
--   DROP TRIGGER tarefas_equipe_chamado_trava ON public.tarefas_equipe;
--   DROP TRIGGER tarefas_equipe_chamado_status ON public.tarefas_equipe;
--   DROP TRIGGER chamados_tarefa_cria ON public.chamados;
--   DROP TRIGGER chamados_tarefa_status ON public.chamados;
--   DROP FUNCTION public.tarefas_equipe__chamado_trava();
--   DROP FUNCTION public.tarefas_equipe__chamado_status();
--   DROP FUNCTION public.chamados__tarefa_cria();
--   DROP FUNCTION public.chamados__tarefa_status();
--   DROP FUNCTION public.chamados__criar_tarefa(public.chamados, boolean);
--   ALTER TABLE public.chamados DROP COLUMN tarefa_id;

-- Tabela em uso: se nao conseguir a trava em 5 s, desiste em vez de enfileirar todo mundo.
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.chamados
  ADD COLUMN tarefa_id bigint REFERENCES public.tarefas_equipe(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX chamados_tarefa_idx ON public.chamados (tarefa_id);
COMMENT ON COLUMN public.chamados.tarefa_id IS
  'Tarefa atual deste chamado em tarefas_equipe. So os gatilhos gravam. Nulo: chamado anterior a 20261222d ou tarefa que nao pode ser criada.';

-- 1. Cria a tarefa e devolve o id; nulo se nao deu (o motivo vai para o log do banco).
CREATE FUNCTION public.chamados__criar_tarefa(c public.chamados, p_reaberto boolean)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  RETURN public.tarefas_equipe_criar(
    p_tipo          => 'TAREFA',
    p_titulo        => c.titulo,
    p_descricao     => concat_ws(E'\n',
                         'Chamado nº ' || c.id || ', de Reportar problema.',
                         CASE WHEN p_reaberto THEN 'O chamado foi reaberto.' END,
                         'Sessão responsável: ' || c.sessao,
                         'Urgência: ' || CASE c.urgencia WHEN 'ALTA' THEN 'alta' WHEN 'MEDIA' THEN 'média' ELSE 'baixa' END,
                         'Relatado por: ' || coalesce(nullif(btrim(c.criado_por_nome), ''), 'não informado')),
    p_prioridade    => CASE WHEN c.urgencia = 'ALTA' THEN 'ALTA' ELSE 'NORMAL' END,
    p_destinatarios => ARRAY(SELECT a.user_id FROM public.chamados_acesso a
                              WHERE a.papel = 'GESTOR' AND public.tarefas_equipe__eh_da_equipe(a.user_id)),
    p_para_todos    => false,
    -- O primeiro pedido citado que existe mesmo.
    p_id_int        => (SELECT p.id_int
                          FROM unnest(c.pedidos) WITH ORDINALITY AS n(numero, ordem)
                          JOIN public.propostas p
                            ON p.id_int = CASE WHEN n.numero ~ '^[0-9]{1,15}$' THEN n.numero::bigint END
                         ORDER BY n.ordem LIMIT 1),
    p_id_cliente    => NULL,
    p_data_limite   => NULL);
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'chamado %: tarefa nao criada: % (%)', c.id, SQLERRM, SQLSTATE;
  RETURN NULL;
END;
$$;

-- 2. chamados -> tarefas_equipe ------------------------------------------------
CREATE FUNCTION public.chamados__tarefa_cria()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    -- O que vier de fora nesta coluna e descartado: ninguem liga um chamado a tarefa alheia.
    NEW.tarefa_id := public.chamados__criar_tarefa(NEW, false);
  ELSIF NEW.status IS DISTINCT FROM OLD.status AND OLD.tarefa_id IS NOT NULL THEN
    IF NEW.status = 'NOVO' THEN
      RAISE EXCEPTION 'Este chamado já tem tarefa e não volta para Novo.' USING ERRCODE = 'P0001';
    END IF;
    IF OLD.status = 'RESOLVIDO' THEN
      NEW.tarefa_id := public.chamados__criar_tarefa(NEW, true);
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER chamados_tarefa_cria BEFORE INSERT OR UPDATE ON public.chamados
  FOR EACH ROW EXECUTE FUNCTION public.chamados__tarefa_cria();

CREATE FUNCTION public.chamados__tarefa_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  -- Tarefa ja encerrada (concluida por la, ou cancelada) nao e tocada.
  UPDATE public.tarefas_equipe t
     SET status = CASE NEW.status WHEN 'EM_ANDAMENTO' THEN 'EM_ANDAMENTO' ELSE 'CONCLUIDA' END
   WHERE t.id = NEW.tarefa_id
     AND ((NEW.status = 'EM_ANDAMENTO' AND t.status = 'ABERTA')
       OR (NEW.status = 'RESOLVIDO' AND t.status IN ('ABERTA', 'EM_ANDAMENTO')));
  RETURN NULL;
END;
$$;
CREATE TRIGGER chamados_tarefa_status AFTER UPDATE ON public.chamados
  FOR EACH ROW WHEN (NEW.status IS DISTINCT FROM OLD.status AND NEW.tarefa_id IS NOT NULL)
  EXECUTE FUNCTION public.chamados__tarefa_status();

-- 3. tarefas_equipe -> chamados ------------------------------------------------
-- SECURITY DEFINER para achar o chamado mesmo quando quem mexe na tarefa nao o ve.
CREATE FUNCTION public.tarefas_equipe__chamado_trava()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  -- Sem usuario (service_role, SQL do painel): passa, como em tarefas_equipe__guarda.
  IF auth.uid() IS NOT NULL
     AND EXISTS (SELECT 1 FROM public.chamados c WHERE c.tarefa_id = OLD.id)
     AND public.chamados_meu_acesso() IS DISTINCT FROM 'GESTOR' THEN
    RAISE EXCEPTION 'Esta tarefa veio de um chamado: só quem cuida dos chamados muda a situação dela.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER tarefas_equipe_chamado_trava BEFORE UPDATE ON public.tarefas_equipe
  FOR EACH ROW WHEN (NEW.status IS DISTINCT FROM OLD.status)
  EXECUTE FUNCTION public.tarefas_equipe__chamado_trava();

CREATE FUNCTION public.tarefas_equipe__chamado_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  UPDATE public.chamados c
     SET status = CASE NEW.status WHEN 'EM_ANDAMENTO' THEN 'EM_ANDAMENTO' ELSE 'RESOLVIDO' END
   WHERE c.tarefa_id = NEW.id
     AND ((NEW.status = 'EM_ANDAMENTO' AND c.status = 'NOVO')
       OR (NEW.status = 'CONCLUIDA' AND c.status <> 'RESOLVIDO'));
  RETURN NULL;
END;
$$;
CREATE TRIGGER tarefas_equipe_chamado_status AFTER UPDATE ON public.tarefas_equipe
  FOR EACH ROW WHEN (NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('EM_ANDAMENTO', 'CONCLUIDA'))
  EXECUTE FUNCTION public.tarefas_equipe__chamado_status();

-- 4. Nenhuma destas funcoes e chamada de fora ----------------------------------
REVOKE ALL ON FUNCTION public.chamados__criar_tarefa(public.chamados, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.chamados__tarefa_cria() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.chamados__tarefa_status() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.tarefas_equipe__chamado_trava() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.tarefas_equipe__chamado_status() FROM PUBLIC, anon, authenticated;

NOTIFY pgrst, 'reload schema';
