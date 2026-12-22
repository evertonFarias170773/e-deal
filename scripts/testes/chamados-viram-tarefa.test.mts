/**
 * Prova a migration 20261222d num Postgres local em memória (PGlite), com as migrations
 * reais das Tarefas e dos chamados. Não toca o banco de produção.
 *
 *   1. Tarefa que NÃO vem de chamado: a mesma bateria roda num banco sem a migration e
 *      noutro com os gatilhos ligados e chamados já registrados. Os resultados têm de ser iguais.
 *   2. Chamado e tarefa andam juntos, nos dois sentidos, com as quatro regras do Everton.
 *
 * O PGlite não é dependência do projeto. Instale-o numa pasta fora do repositório:
 *   PGLITE=/pasta/node_modules/@electric-sql/pglite/dist/index.js \
 *   node --experimental-strip-types scripts/testes/chamados-viram-tarefa.test.mts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

type Linha = Record<string, unknown>;
type Banco = {
  exec: (sql: string) => Promise<unknown>;
  query: <T = Linha>(sql: string, valores?: unknown[]) => Promise<{ rows: T[]; affectedRows?: number }>;
};

const MIGRATION = "20261222d_chamados_viram_tarefa";
const MIGRATIONS_ANTES = [
  "20261001_tarefas_equipe",
  "20261001_tarefas_equipe_destinatarios",
  "20261001_tarefas_equipe_anexos",
  "20261001_tarefas_equipe_prioridade",
  "20261001_tarefas_equipe_vistos",
  "20261001_tarefas_equipe_participar",
  "20261002_tarefas_equipe_conversa",
  "20261002_tarefas_equipe_novidade",
  "20261002_tarefas_equipe_prazo_prioridade",
  "20261002_tarefas_equipe_prazo_prioridade_admin",
  "20261222c_chamados_reportar_problema"
];
const lerMigration = (nome: string) => readFileSync(`supabase/migrations/${nome}.sql`, "utf8");

const uid = (n: number) => `00000000-0000-0000-0000-00000000000${n}`;
const GESTOR = "97f2cc7b-b0b7-4cda-bf43-93d7d2235d7c"; // Everton: a 20261222c já o inclui
const RELATOR = uid(1); // Super Admin que só conversa (Edina)
const ADMIN = uid(2);
const CRIADOR = uid(3);
const DESTINO = uid(4);
const COLEGA = uid(5);
const SEM_TAREFAS = uid(6);
const CONSULTA = uid(7);
const PESSOAS: Record<string, string | null> = {
  GESTOR, RELATOR, ADMIN, CRIADOR, DESTINO, COLEGA, SEM_TAREFAS, CONSULTA, SISTEMA: null
};

let falhas = 0;
async function teste(nome: string, fn: () => unknown) {
  try {
    await fn();
    console.log(`ok   ${nome}`);
  } catch (e) {
    falhas++;
    console.error(`FALHOU ${nome}\n`, e);
  }
}

async function principal(caminho: string) {
  const { PGlite } = (await import(pathToFileURL(caminho).href)) as { PGlite: new () => Banco };

  /** Banco com as Tarefas e os chamados como estão hoje em produção. */
  async function montar() {
    const db = new PGlite();
    await db.exec(`
      CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
      CREATE SCHEMA auth; CREATE SCHEMA storage;
      CREATE TABLE auth.users (id uuid PRIMARY KEY);
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('app.uid', true), '')::uuid $$;
      GRANT USAGE ON SCHEMA auth, public TO anon, authenticated, service_role;
      CREATE TABLE storage.buckets (id text PRIMARY KEY, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
      CREATE PUBLICATION supabase_realtime;
      ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
      ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
      CREATE TABLE public.perfis (id integer PRIMARY KEY, slug text, permissoes jsonb, ativo boolean);
      CREATE TABLE public.usuarios (user_id uuid PRIMARY KEY, nome_usuario text, email text, id_perfil integer, is_admin boolean, is_super_adm boolean);
      CREATE TABLE public.propostas (id_int bigint PRIMARY KEY);
      CREATE TABLE public.clientes (id_cliente integer PRIMARY KEY);
      INSERT INTO public.propostas VALUES (26400), (26500);
      INSERT INTO public.clientes VALUES (10);
      INSERT INTO public.perfis VALUES (1, 'super', '["*"]', true), (2, 'admin', '["admin.usuarios.view","tarefas.participar"]', true),
        (3, 'vendedor', '["tarefas.participar"]', true), (4, 'sem', '[]', true), (5, 'consulta', '["tarefas.participar"]', true);
      -- Cópia do banco de produção (22/12/2026).
      CREATE FUNCTION public.usuario_eh_super_administrador() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
        select case when u.user_id is null then false
                    when p.id is not null then coalesce(p.permissoes ? '*', false)
                    else coalesce(u.is_super_adm, false) end
          from (select auth.uid() as uid) a
          left join public.usuarios u on u.user_id = a.uid
          left join public.perfis p on p.id = u.id_perfil and p.ativo = true $$;
      CREATE FUNCTION public.usuario_eh_perfil_consulta() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
        select exists (select 1 from public.usuarios u join public.perfis p on p.id = u.id_perfil where u.user_id = auth.uid() and p.slug = 'consulta') $$;
    `);
    const perfis: [string, number][] = [[GESTOR, 1], [RELATOR, 1], [ADMIN, 2], [CRIADOR, 3], [DESTINO, 3], [COLEGA, 3], [SEM_TAREFAS, 4], [CONSULTA, 5]];
    for (const [id, perfil] of perfis) {
      await db.query("INSERT INTO auth.users VALUES ($1)", [id]);
      await db.query("INSERT INTO public.usuarios VALUES ($1, 'Pessoa', 'p@empresa.com', $2, false, false)", [id, perfil]);
    }
    for (const m of MIGRATIONS_ANTES) await db.exec(lerMigration(m));
    await db.exec(`
      CREATE POLICY consulta_nao_insere ON public.tarefas_equipe AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (NOT public.usuario_eh_perfil_consulta());
      CREATE POLICY consulta_nao_altera ON public.tarefas_equipe AS RESTRICTIVE FOR UPDATE TO authenticated
        USING (NOT public.usuario_eh_perfil_consulta()) WITH CHECK (NOT public.usuario_eh_perfil_consulta());
      CREATE POLICY consulta_nao_insere ON public.tarefas_equipe_mensagens AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (NOT public.usuario_eh_perfil_consulta());
      INSERT INTO public.chamados_acesso VALUES ('${RELATOR}', 'USUARIO');
    `);
    return db;
  }

  const entrar = (db: Banco, quem: string | null) =>
    db.exec(`SELECT set_config('app.uid', '${quem ?? ""}', false); SET ROLE ${quem ? "authenticated" : "service_role"};`);
  const sair = (db: Banco) => db.exec("RESET ROLE; SELECT set_config('app.uid', '', false);");
  async function como<T = Linha>(db: Banco, quem: string | null, sql: string, valores: unknown[] = []) {
    await entrar(db, quem);
    try {
      return await db.query<T>(sql, valores);
    } finally {
      await sair(db);
    }
  }
  const criarTarefa = async (db: Banco, quem: string, tipo: string, titulo: string, destinos: string[], todos: boolean) =>
    (await como<{ id: number }>(db, quem, "SELECT public.tarefas_equipe_criar($1, $2, 'detalhe', 'NORMAL', $3::uuid[], $4, 26400, 10, NULL) AS id", [
      tipo, titulo, `{${destinos.join(",")}}`, todos
    ])).rows[0].id;

  const CHAMADO = {
    criado_por_nome: "Edina", sessao: "Financeiro", titulo: "Cobrança em dobro", urgencia: "ALTA", cliente_esperando: "SIM", pedidos: ["99999", "26400"],
    cobrancas: [], notas: [], nao_conferidos: [], errado: "RELATO-SIGILOSO", esperado: "ESPERADO-SIGILOSO", dados_lidos: [], texto_pronto: "TEXTO-SIGILOSO"
  };
  async function registrar(db: Banco, quem: string, dados: Linha = {}) {
    const conversa = (await como<{ id: number }>(db, quem, "INSERT INTO public.chamados_conversas (user_id, titulo, congelado, modelo) VALUES ($1, 't', '{}', 'm') RETURNING id", [quem])).rows[0].id;
    const r = await como<{ id: number }>(db, quem, "SELECT public.chamados_fechar_turno($1, '[]', $2::jsonb, '{}') AS id", [conversa, JSON.stringify([{ ...CHAMADO, ...dados }])]);
    return r.rows[0].id;
  }
  const chamado = async (db: Banco, id: number) => (await db.query<{ status: string; tarefa_id: number | null; por: string | null }>(
    "SELECT status, tarefa_id, status_por_user_id AS por FROM public.chamados WHERE id = $1", [id])).rows[0];
  const tarefa = async (db: Banco, id: number | null) => (await db.query<Linha>("SELECT * FROM public.tarefas_equipe WHERE id = $1", [id])).rows[0];
  const mudarChamado = (db: Banco, quem: string, id: number, status: string) => como(db, quem, "UPDATE public.chamados SET status = $2 WHERE id = $1 RETURNING id", [id, status]);
  const mudarTarefa = (db: Banco, quem: string | null, id: number | null, status: string) => como(db, quem, "UPDATE public.tarefas_equipe SET status = $2 WHERE id = $1 RETURNING id", [id, status]);

  // ---------------------------------------------------------------------------
  // 1. Tarefas comuns: a mesma bateria nos dois bancos
  // ---------------------------------------------------------------------------
  const ACOES: Record<string, string> = {
    assumir: "UPDATE public.tarefas_equipe SET status = 'EM_ANDAMENTO' WHERE id = $1",
    concluir: "UPDATE public.tarefas_equipe SET status = 'CONCLUIDA', observacao_conclusao = ' feito ' WHERE id = $1",
    cancelar: "UPDATE public.tarefas_equipe SET status = 'CANCELADA' WHERE id = $1",
    reabrir: "UPDATE public.tarefas_equipe SET status = 'ABERTA' WHERE id = $1",
    prazo: "UPDATE public.tarefas_equipe SET data_limite = '2027-01-15' WHERE id = $1",
    prioridade: "UPDATE public.tarefas_equipe SET prioridade = 'URGENTE' WHERE id = $1",
    "prazo com situação": "UPDATE public.tarefas_equipe SET data_limite = '2027-01-15', status = 'EM_ANDAMENTO' WHERE id = $1",
    título: "UPDATE public.tarefas_equipe SET titulo = 'outro' WHERE id = $1",
    responsável: `UPDATE public.tarefas_equipe SET responsavel_user_id = '${COLEGA}' WHERE id = $1`,
    mensagem: "INSERT INTO public.tarefas_equipe_mensagens (tarefa_id, mensagem) VALUES ($1, 'oi')",
    ver: "SELECT public.tarefas_equipe_marcar_vista($1)",
    apagar: "DELETE FROM public.tarefas_equipe WHERE id = $1"
  };

  /** Tira o que muda a cada execução (ids e horários), mantendo se está preenchido. */
  const limpar = (l: Linha | undefined) =>
    l && Object.fromEntries(
      Object.entries(l).map(([k, v]) => {
        if (k === "id") return [k, "id"];
        if (v instanceof Date && k !== "data_limite") return [k, "horário"];
        if (k === "alteracoes") return [k, (v as Linha[]).map((a) => ({ ...a, em: "horário" }))];
        return [k, v];
      })
    );

  async function bateria(db: Banco) {
    const saida: Record<string, unknown> = {};
    const bases: [string, number][] = [];
    const tipos: [string, () => Promise<number>, string][] = [
      ["pessoa", () => criarTarefa(db, CRIADOR, "TAREFA", "comum pessoa", [DESTINO], false), DESTINO],
      ["todos", () => criarTarefa(db, CRIADOR, "TAREFA", "comum todos", [], true), COLEGA],
      ["melhoria", () => criarTarefa(db, ADMIN, "MELHORIA", "comum melhoria", [], false), ADMIN],
      // Para o próprio gestor dos chamados, mas sem chamado: não pode ganhar trava.
      ["ao gestor", () => criarTarefa(db, CRIADOR, "TAREFA", "comum gestor", [GESTOR, DESTINO], false), DESTINO]
    ];
    for (const [tipo, criar, dono] of tipos) {
      for (const estado of ["ABERTA", "EM_ANDAMENTO", "CONCLUIDA", "CANCELADA"]) {
        const id = await criar();
        if (estado === "EM_ANDAMENTO" || estado === "CONCLUIDA") await mudarTarefa(db, dono, id, "EM_ANDAMENTO");
        if (estado === "CONCLUIDA") await mudarTarefa(db, dono, id, "CONCLUIDA");
        if (estado === "CANCELADA") await mudarTarefa(db, ADMIN, id, "CANCELADA");
        saida[`${tipo}/${estado}`] = limpar(await tarefa(db, id));
        bases.push([`${tipo}/${estado}`, id]);
      }
    }
    // O que cada um enxerga, conta e tem de novidade, só das tarefas comuns.
    const visao = async (quem: string) => ({
      ve: (await como(db, quem, "SELECT titulo, status FROM public.tarefas_equipe WHERE titulo LIKE 'comum%' ORDER BY id")).rows,
      novas: (await como(db, quem, "SELECT t.titulo, t.status, n.tipo FROM public.tarefas_equipe_novas() n JOIN public.tarefas_equipe t ON t.id = n.tarefa_id WHERE t.titulo LIKE 'comum%' ORDER BY t.id")).rows
    });
    for (const [nome, quem] of Object.entries(PESSOAS)) if (quem) saida[`visão de ${nome}`] = await visao(quem);

    // Cada pessoa tenta cada ação em cada tarefa; tudo é desfeito no fim de cada tentativa.
    for (const [base, id] of bases) {
      for (const [nome, quem] of Object.entries(PESSOAS)) {
        for (const [acao, sql] of Object.entries(ACOES)) {
          await db.exec("BEGIN");
          let r: unknown;
          try {
            await entrar(db, quem);
            const feito = await db.query(sql, [id]);
            await sair(db);
            const mensagens = await db.query("SELECT autor_user_id, mensagem FROM public.tarefas_equipe_mensagens WHERE tarefa_id = $1", [id]);
            const vistos = await db.query("SELECT user_id FROM public.tarefas_equipe_vistos WHERE tarefa_id = $1 ORDER BY user_id", [id]);
            r = { linhas: feito.affectedRows, tarefa: limpar(await tarefa(db, id)), mensagens: mensagens.rows, vistos: vistos.rows };
          } catch (e) {
            r = { recusa: (e as { code?: string }).code, motivo: (e as Error).message };
          }
          await db.exec("ROLLBACK");
          await sair(db);
          saida[`${base}: ${nome} tenta ${acao}`] = r;
        }
      }
    }
    // Criação: quem pode e o que é recusado.
    for (const [nome, quem] of Object.entries(PESSOAS)) {
      for (const [caso, tipo, destinos, todos] of [["a colega", "TAREFA", [COLEGA], false], ["sem destino", "TAREFA", [], false], ["a quem não participa", "TAREFA", [SEM_TAREFAS], false], ["melhoria", "MELHORIA", [], false]] as const) {
        await db.exec("BEGIN");
        try {
          const id = await criarTarefa(db, quem as string, tipo, "comum nova", [...destinos], todos);
          saida[`${nome} cria ${caso}`] = limpar(await tarefa(db, id));
        } catch (e) {
          saida[`${nome} cria ${caso}`] = { recusa: (e as { code?: string }).code, motivo: (e as Error).message };
        }
        await db.exec("ROLLBACK");
        await sair(db);
      }
    }
    return saida;
  }

  const antes = await montar();
  const db = await montar();
  // Os chamados de teste nº 1 e nº 2, de antes da migration.
  const [c1, c2] = [await registrar(db, GESTOR), await registrar(db, GESTOR)];
  await db.exec(lerMigration(MIGRATION));
  // Chamados com tarefa em cada situação, para os gatilhos terem o que confundir.
  const vivos: number[] = [];
  for (const s of ["NOVO", "EM_ANDAMENTO", "RESOLVIDO"]) {
    const id = await registrar(db, RELATOR);
    if (s !== "NOVO") await mudarChamado(db, GESTOR, id, s);
    vivos.push(id);
  }
  const foto = async () => (await db.query("SELECT * FROM public.chamados ORDER BY id")).rows;
  const fotoAntes = await foto();
  await teste("cenário: chamados nº 1 e nº 2 sem tarefa, e um com tarefa em cada situação", async () => {
    const { rows } = await db.query("SELECT c.id, c.status, t.status AS tarefa FROM public.chamados c LEFT JOIN public.tarefas_equipe t ON t.id = c.tarefa_id ORDER BY c.id");
    assert.deepEqual(rows.map((r) => [r.id, r.status, r.tarefa]), [
      [c1, "NOVO", null], [c2, "NOVO", null], [vivos[0], "NOVO", "ABERTA"], [vivos[1], "EM_ANDAMENTO", "EM_ANDAMENTO"], [vivos[2], "RESOLVIDO", "CONCLUIDA"]
    ]);
  });
  const [semGatilhos, comGatilhos] = [await bateria(antes), await bateria(db)];

  await teste("tarefa comum: a bateria exercita permissões, recusas e todas as situações", () => {
    const r = Object.values(semGatilhos) as { recusa?: string; linhas?: number }[];
    const conta = { feitas: r.filter((x) => x.linhas === 1).length, recusadas: r.filter((x) => x.recusa).length, invisiveis: r.filter((x) => x.linhas === 0).length };
    console.log(`     ${r.length} resultados comparados: ${conta.feitas} ações feitas, ${conta.recusadas} recusadas, ${conta.invisiveis} sem efeito`);
    assert.ok(conta.feitas > 200 && conta.recusadas > 200 && conta.invisiveis > 50, JSON.stringify(conta));
    assert.equal((semGatilhos["pessoa/ABERTA: DESTINO tenta assumir"] as { tarefa: Linha }).tarefa.status, "EM_ANDAMENTO");
    assert.equal((semGatilhos["pessoa/EM_ANDAMENTO: DESTINO tenta concluir"] as { tarefa: Linha }).tarefa.observacao_conclusao, "feito");
    assert.equal((semGatilhos["pessoa/ABERTA: CRIADOR tenta cancelar"] as { tarefa: Linha }).tarefa.status, "CANCELADA");
  });
  await teste("tarefa comum: com os gatilhos ligados, tudo igual ao banco sem a migration", () => {
    assert.deepEqual(Object.keys(comGatilhos), Object.keys(semGatilhos));
    const diferentes = Object.keys(semGatilhos).filter((k) => JSON.stringify(comGatilhos[k]) !== JSON.stringify(semGatilhos[k]));
    assert.deepEqual(diferentes, []);
    assert.deepEqual(comGatilhos, semGatilhos);
  });
  await teste("tarefa comum: nenhuma ação nela mexeu em chamado", async () => assert.deepEqual(await foto(), fotoAntes));

  // ---------------------------------------------------------------------------
  // 2. Chamado e tarefa juntos
  // ---------------------------------------------------------------------------
  const recusado = (p: Promise<unknown>, codigo: string, frase: RegExp) =>
    assert.rejects(p, (e: { code?: string; message: string }) => {
      assert.equal(e.code, codigo, e.message);
      assert.match(e.message, frase);
      return true;
    });
  const TRAVA = /só quem cuida dos chamados/;
  const situacao = async (id: number) => {
    const c = await chamado(db, id);
    return [c.status, (await tarefa(db, c.tarefa_id))?.status];
  };

  await teste("chamado novo vira tarefa do gestor, com título, urgência, sessão e pedido", async () => {
    const id = await registrar(db, RELATOR);
    const c = await chamado(db, id);
    const t = await tarefa(db, c.tarefa_id);
    assert.deepEqual([t.titulo, t.tipo, t.status, t.prioridade, Number(t.id_int), t.criado_por_user_id, t.para_todos], ["Cobrança em dobro", "TAREFA", "ABERTA", "ALTA", 26400, RELATOR, false]);
    assert.equal(t.descricao, `Chamado nº ${id}, de Reportar problema.\nSessão responsável: Financeiro\nUrgência: alta\nRelatado por: Edina`);
    assert.deepEqual((await db.query("SELECT user_id FROM public.tarefas_equipe_destinatarios WHERE tarefa_id = $1", [t.id])).rows, [{ user_id: GESTOR }]);
    assert.deepEqual((await como(db, GESTOR, "SELECT tipo FROM public.tarefas_equipe_novas() WHERE tarefa_id = $1", [t.id])).rows, [{ tipo: "CRIADA" }]);
  });
  await teste("regra 1: o relato não vai para a tarefa", async () => {
    const { rows } = await db.query("SELECT to_jsonb(t)::text AS tudo FROM public.tarefas_equipe t");
    assert.ok(rows.length > 10 && !rows.some((r) => /SIGILOSO/.test(String(r.tudo))));
  });
  await teste("urgência média vira prioridade normal; pedido que não existe fica fora", async () => {
    const t = await tarefa(db, (await chamado(db, await registrar(db, GESTOR, { urgencia: "MEDIA", pedidos: ["99999", "26400-D", "99999999999999999999"] }))).tarefa_id);
    assert.deepEqual([t.prioridade, t.id_int], ["NORMAL", null]);
    assert.match(String(t.descricao), /Urgência: média/);
  });
  await teste("status do chamado leva a tarefa junto", async () => {
    const id = await registrar(db, RELATOR);
    await mudarChamado(db, GESTOR, id, "EM_ANDAMENTO");
    assert.deepEqual(await situacao(id), ["EM_ANDAMENTO", "EM_ANDAMENTO"]);
    assert.equal((await tarefa(db, (await chamado(db, id)).tarefa_id)).responsavel_user_id, GESTOR);
    await mudarChamado(db, GESTOR, id, "RESOLVIDO");
    assert.deepEqual(await situacao(id), ["RESOLVIDO", "CONCLUIDA"]);
    const direto = await registrar(db, RELATOR);
    await mudarChamado(db, GESTOR, direto, "RESOLVIDO");
    assert.deepEqual(await situacao(direto), ["RESOLVIDO", "CONCLUIDA"]);
  });
  await teste("situação da tarefa leva o chamado junto, com carimbo de quem mudou", async () => {
    const id = await registrar(db, RELATOR);
    const { tarefa_id } = await chamado(db, id);
    await mudarTarefa(db, GESTOR, tarefa_id, "EM_ANDAMENTO");
    assert.deepEqual(await situacao(id), ["EM_ANDAMENTO", "EM_ANDAMENTO"]);
    await mudarTarefa(db, GESTOR, tarefa_id, "CONCLUIDA");
    assert.deepEqual(await situacao(id), ["RESOLVIDO", "CONCLUIDA"]);
    assert.equal((await chamado(db, id)).por, GESTOR);
    const direto = await registrar(db, RELATOR);
    await mudarTarefa(db, GESTOR, (await chamado(db, direto)).tarefa_id, "CONCLUIDA");
    assert.deepEqual(await situacao(direto), ["RESOLVIDO", "CONCLUIDA"]);
  });
  await teste("regra 2: só o gestor assume, conclui ou cancela; nem administrador, nem quem relatou", async () => {
    const id = await registrar(db, RELATOR);
    const { tarefa_id } = await chamado(db, id);
    assert.equal((await como(db, ADMIN, "SELECT 1 FROM public.tarefas_equipe WHERE id = $1", [tarefa_id])).rows.length, 1);
    for (const quem of [ADMIN, RELATOR]) for (const s of ["EM_ANDAMENTO", "CONCLUIDA", "CANCELADA"]) await recusado(mudarTarefa(db, quem, tarefa_id, s), "42501", TRAVA);
    for (const quem of [CRIADOR, COLEGA]) assert.equal((await mudarTarefa(db, quem, tarefa_id, "CONCLUIDA")).rows.length, 0);
    assert.equal((await mudarChamado(db, RELATOR, id, "RESOLVIDO")).rows.length, 0);
    assert.deepEqual(await situacao(id), ["NOVO", "ABERTA"]);
    // Conversar na tarefa continua valendo, e não mexe no status.
    await como(db, RELATOR, "INSERT INTO public.tarefas_equipe_mensagens (tarefa_id, mensagem) VALUES ($1, 'mais um dado')", [tarefa_id]);
    assert.deepEqual(await situacao(id), ["NOVO", "ABERTA"]);
  });
  await teste("regra 3: não volta para Novo; reabrir cria tarefa nova, já assumida", async () => {
    const id = await registrar(db, RELATOR);
    const primeira = (await chamado(db, id)).tarefa_id;
    await mudarChamado(db, GESTOR, id, "EM_ANDAMENTO");
    await recusado(mudarChamado(db, GESTOR, id, "NOVO"), "P0001", /não volta para Novo/);
    await mudarChamado(db, GESTOR, id, "RESOLVIDO");
    await recusado(mudarChamado(db, GESTOR, id, "NOVO"), "P0001", /não volta para Novo/);
    await mudarChamado(db, GESTOR, id, "EM_ANDAMENTO");
    const segunda = (await chamado(db, id)).tarefa_id;
    assert.notEqual(segunda, primeira);
    assert.deepEqual(await situacao(id), ["EM_ANDAMENTO", "EM_ANDAMENTO"]);
    assert.match(String((await tarefa(db, segunda)).descricao), /O chamado foi reaberto/);
    assert.equal((await tarefa(db, primeira)).status, "CONCLUIDA");
    await mudarTarefa(db, GESTOR, segunda, "CONCLUIDA");
    assert.deepEqual(await situacao(id), ["RESOLVIDO", "CONCLUIDA"]);
  });
  await teste("regra 4: cancelar a tarefa não mexe no chamado, que segue até o fim", async () => {
    const id = await registrar(db, RELATOR);
    await mudarTarefa(db, GESTOR, (await chamado(db, id)).tarefa_id, "CANCELADA");
    assert.deepEqual(await situacao(id), ["NOVO", "CANCELADA"]);
    await mudarChamado(db, GESTOR, id, "EM_ANDAMENTO");
    await mudarChamado(db, GESTOR, id, "RESOLVIDO");
    assert.deepEqual(await situacao(id), ["RESOLVIDO", "CANCELADA"]);
  });
  await teste("chamados nº 1 e nº 2: sem tarefa, mudam de status à vontade e nunca ganham uma", async () => {
    const total = async () => (await db.query("SELECT 1 FROM public.tarefas_equipe")).rows.length;
    const antesDeles = await total();
    assert.deepEqual([c1, c2], [1, 2]);
    for (const id of [c1, c2]) {
      for (const s of ["EM_ANDAMENTO", "RESOLVIDO", "EM_ANDAMENTO", "NOVO", "RESOLVIDO", "NOVO"]) await mudarChamado(db, GESTOR, id, s);
      assert.equal((await chamado(db, id)).tarefa_id, null);
    }
    assert.equal(await total(), antesDeles);
  });
  await teste("se a tarefa não puder ser criada, o chamado fica salvo mesmo assim", async () => {
    await db.exec(`UPDATE public.chamados_acesso SET papel = 'USUARIO' WHERE user_id = '${GESTOR}'`);
    const id = await registrar(db, RELATOR);
    await db.exec(`UPDATE public.chamados_acesso SET papel = 'GESTOR' WHERE user_id = '${GESTOR}'`);
    assert.deepEqual([(await chamado(db, id)).status, (await chamado(db, id)).tarefa_id], ["NOVO", null]);
  });
  await teste("ninguém liga um chamado a tarefa alheia, nem chama as funções por fora", async () => {
    const alheia = await criarTarefa(db, CRIADOR, "TAREFA", "alheia", [COLEGA], false);
    const conversa = (await db.query<{ id: number }>("SELECT id FROM public.chamados_conversas WHERE user_id = $1 LIMIT 1", [RELATOR])).rows[0].id;
    const r = await como<{ tarefa_id: number }>(db, RELATOR, "INSERT INTO public.chamados (conversa_id, sessao, titulo, urgencia, cliente_esperando, errado, esperado, texto_pronto, tarefa_id) VALUES ($1, 's', 't', 'BAIXA', 'NAO', 'a', 'b', 'c', $2) RETURNING tarefa_id", [conversa, alheia]);
    assert.notEqual(r.rows[0].tarefa_id, alheia);
    await recusado(como(db, GESTOR, "UPDATE public.chamados SET tarefa_id = $1", [alheia]), "42501", /permission denied/);
    await recusado(como(db, GESTOR, "SELECT public.chamados__criar_tarefa(c, false) FROM public.chamados c"), "42501", /permission denied/);
    await mudarTarefa(db, COLEGA, alheia, "CONCLUIDA");
  });
  await teste("o rollback do cabeçalho desfaz a migration e deixa as tarefas criadas como comuns", async () => {
    const id = await registrar(db, RELATOR);
    const { tarefa_id } = await chamado(db, id);
    const passos = [...lerMigration(MIGRATION).split("-- ROLLBACK")[1].split("\n\n")[0].matchAll(/^--\s+((?:DROP|ALTER) .*;)$/gm)].map((m) => m[1]);
    assert.equal(passos.length, 10);
    for (const p of passos) await db.exec(p);
    const objetos = "SELECT proname AS n FROM pg_proc WHERE pronamespace = 'public'::regnamespace UNION ALL SELECT tgname FROM pg_trigger WHERE NOT tgisinternal UNION ALL SELECT indexrelid::regclass::text FROM pg_index WHERE indrelid = 'public.chamados'::regclass UNION ALL SELECT attname FROM pg_attribute WHERE attrelid = 'public.chamados'::regclass AND attnum > 0 AND NOT attisdropped ORDER BY 1";
    assert.deepEqual((await db.query(objetos)).rows, (await antes.query(objetos)).rows);
    await mudarTarefa(db, ADMIN, tarefa_id, "CONCLUIDA");
    await mudarChamado(db, GESTOR, id, "RESOLVIDO");
  });
}

if (process.env.PGLITE) await principal(process.env.PGLITE);
else {
  falhas++;
  console.error("PGLITE não informado: nada foi testado (veja o cabeçalho).");
}
console.log(falhas ? `\n${falhas} FALHA(S)` : "\nTudo passou");
process.exitCode = falhas ? 1 : 0;
