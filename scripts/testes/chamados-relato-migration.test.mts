/**
 * Prova a migration 20261222g num Postgres local em memória (PGlite): os chamados antigos
 * não mudam, o relato novo entra, e só se junta em relato aberto e por quem pode.
 * Não toca o banco de produção. As Tarefas aqui são um resumo; a integração real está em
 * chamados-viram-tarefa.test.mts.
 *
 *   PGLITE=/pasta/node_modules/@electric-sql/pglite/dist/index.js \
 *   node --experimental-strip-types scripts/testes/chamados-relato-migration.test.mts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

type Linha = Record<string, unknown>;
type Banco = {
  exec: (sql: string) => Promise<unknown>;
  query: <T = Linha>(sql: string, valores?: unknown[]) => Promise<{ rows: T[]; affectedRows?: number }>;
};
const EVERTON = "97f2cc7b-b0b7-4cda-bf43-93d7d2235d7c";
const EDINA = "00000000-0000-0000-0000-000000000001";
const OUTRA = "00000000-0000-0000-0000-000000000002"; // também USUARIO
const FORA = "00000000-0000-0000-0000-000000000003"; // Super Admin fora da lista
const migration = (nome: string) => readFileSync(`supabase/migrations/${nome}.sql`, "utf8");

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
  const db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth; CREATE SCHEMA storage;
    CREATE TABLE auth.users (id uuid PRIMARY KEY);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('app.uid', true), '')::uuid $$;
    GRANT USAGE ON SCHEMA auth, public TO anon, authenticated, service_role;
    CREATE TABLE storage.buckets (id text PRIMARY KEY, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    CREATE FUNCTION public.usuario_eh_super_administrador() RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT auth.uid() IS NOT NULL $$;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
    CREATE TABLE public.propostas (id_int bigint PRIMARY KEY);
    CREATE TABLE public.tarefas_equipe (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, titulo text, descricao text, status text NOT NULL DEFAULT 'ABERTA');
    CREATE FUNCTION public.tarefas_equipe__eh_da_equipe(u uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT true $$;
    CREATE FUNCTION public.tarefas_equipe_criar(p_tipo text, p_titulo text, p_descricao text, p_prioridade text, p_destinatarios uuid[], p_para_todos boolean,
      p_id_int bigint, p_id_cliente integer, p_data_limite date) RETURNS bigint LANGUAGE sql AS
      $$ INSERT INTO public.tarefas_equipe (titulo, descricao) VALUES (p_titulo, p_descricao) RETURNING id $$;
    INSERT INTO auth.users VALUES ('${EVERTON}'), ('${EDINA}'), ('${OUTRA}'), ('${FORA}');
  `);
  await db.exec(migration("20261222c_chamados_reportar_problema"));
  await db.exec(migration("20261222d_chamados_viram_tarefa"));
  await db.exec(`INSERT INTO public.chamados_acesso VALUES ('${EDINA}', 'USUARIO'), ('${OUTRA}', 'USUARIO')`);

  const como = async <T = Linha>(uid: string | null, sql: string, valores: unknown[] = []) => {
    await db.exec(`SET app.uid = '${uid ?? ""}'; SET ROLE ${uid ? "authenticated" : "anon"};`);
    try {
      return await db.query<T>(sql, valores);
    } finally {
      await db.exec("RESET ROLE; RESET app.uid;");
    }
  };
  const ANTIGO = {
    criado_por_nome: "E", sessao: "Financeiro", titulo: "Antigo", urgencia: "ALTA", cliente_esperando: "SIM", pedidos: ["1"], cobrancas: [], notas: [],
    nao_conferidos: [], errado: "a", esperado: "b", dados_lidos: [], texto_pronto: "[Faça]"
  };
  const NOVO: Linha = { ...ANTIGO, sessao: undefined, titulo: "Novo", tipo: "ERRO", relato: { fez: "x" }, texto_pronto: "Quem pediu: E", juntar_em: null, base: null };
  const fechar = async (uid: string, chamados: Linha[]) => {
    const { rows } = await como<{ id: number }>(uid, "INSERT INTO public.chamados_conversas (user_id, titulo, congelado, modelo) VALUES ($1, 't', '{}', 'm') RETURNING id", [uid]);
    const r = await como<{ id: number }>(uid, "SELECT public.chamados_fechar_turno($1, $2::jsonb, $3::jsonb, '{}') AS id", [
      rows[0].id, JSON.stringify([{ origem: "IA", papel_api: "assistant", texto: "oi", conteudo: "[]" }]), JSON.stringify(chamados)
    ]);
    return r.rows.map((x) => x.id);
  };
  const ler = async (id: number) => (await db.query<Linha>("SELECT * FROM public.chamados WHERE id = $1", [id])).rows[0];
  const negado = (p: Promise<unknown>) => assert.rejects(p, (e: { code?: string }) => (assert.equal(e.code, "42501", String(e)), true));

  const antigos = await fechar(EVERTON, [ANTIGO, ANTIGO]);
  await como(EVERTON, "UPDATE public.chamados SET status = 'EM_ANDAMENTO' WHERE id = $1", [antigos[1]]);
  const foto = async () => (await db.query("SELECT id, conversa_id, sessao, titulo, texto_pronto, status, status_em, tarefa_id, created_at FROM public.chamados WHERE id = ANY($1) ORDER BY id", [antigos])).rows;
  const fotoAntes = await foto();
  const politicas = async () => (await db.query("SELECT polname, polcmd, pg_get_expr(polqual, polrelid) q, pg_get_expr(polwithcheck, polrelid) w FROM pg_policy ORDER BY 1")).rows;
  const politicasAntes = await politicas();
  await db.exec(migration("20261222g_chamados_relato"));

  await teste("os chamados já registrados não mudam, e nenhuma política muda", async () => {
    assert.deepEqual(await foto(), fotoAntes);
    assert.deepEqual(await politicas(), politicasAntes);
  });
  await teste("o código de hoje continua gravando enquanto o novo não sobe", async () => {
    const [id] = await fechar(EDINA, [ANTIGO]);
    assert.deepEqual([(await ler(id)).sessao, (await ler(id)).tipo], ["Financeiro", null]);
  });
  await teste("relato novo entra sem sessão, e a tarefa diz o tipo", async () => {
    const [id] = await fechar(EDINA, [NOVO]);
    const c = await ler(id);
    assert.deepEqual([c.sessao, c.tipo, c.relato, c.atualizado_em], [null, "ERRO", { fez: "x" }, null]);
    const t = (await db.query<{ descricao: string }>("SELECT descricao FROM public.tarefas_equipe WHERE id = $1", [c.tarefa_id])).rows[0];
    assert.equal(t.descricao, `Chamado nº ${id}, de Reportar problema.\nTipo: erro\nUrgência: alta\nRelatado por: E`);
  });
  await teste("juntar atualiza o relato, mantém número, dono, status e tarefa, e não cria outro", async () => {
    const [id] = await fechar(EDINA, [NOVO]);
    await como(EVERTON, "UPDATE public.chamados SET status = 'EM_ANDAMENTO' WHERE id = $1", [id]);
    const antes = await ler(id);
    const total = (await db.query("SELECT 1 FROM public.chamados")).rows.length;
    assert.deepEqual(await fechar(EDINA, [{ ...NOVO, juntar_em: id, titulo: "Junto", pedidos: ["1", "2"], relato: { fez: "y" } }]), [id]);
    const depois = await ler(id);
    assert.deepEqual([depois.titulo, depois.pedidos, depois.relato], ["Junto", ["1", "2"], { fez: "y" }]);
    assert.ok(depois.atualizado_em);
    for (const campo of ["conversa_id", "criado_por_user_id", "status", "status_em", "tarefa_id", "created_at"]) assert.deepEqual(depois[campo], antes[campo], campo);
    assert.equal((await db.query("SELECT 1 FROM public.chamados")).rows.length, total);
    // Base velha: alguém juntou no meio. Base certa (como o PostgREST devolve): passa.
    await negado(fechar(EDINA, [{ ...NOVO, juntar_em: id }]));
    const base = (await db.query<{ b: string }>("SELECT to_json(atualizado_em) AS b FROM public.chamados WHERE id = $1", [id])).rows[0].b;
    assert.deepEqual(await fechar(EVERTON, [{ ...NOVO, juntar_em: id, base }]), [id]);
  });
  await teste("não junta em chamado antigo, em resolvido, nem em relato de outra pessoa; e o turno inteiro volta", async () => {
    const [id] = await fechar(EDINA, [NOVO]);
    const mensagens = async () => (await db.query("SELECT 1 FROM public.chamados_mensagens")).rows.length;
    const antes = await mensagens();
    await negado(fechar(EVERTON, [{ ...NOVO, juntar_em: antigos[0] }]));
    await negado(fechar(OUTRA, [NOVO, { ...NOVO, juntar_em: id }]));
    await negado(como(FORA, "SELECT public.chamados_juntar_relato($1, $2::jsonb)", [id, JSON.stringify(NOVO)]));
    await negado(como(null, "SELECT public.chamados_juntar_relato($1, $2::jsonb)", [id, JSON.stringify(NOVO)]));
    await como(EVERTON, "UPDATE public.chamados SET status = 'RESOLVIDO' WHERE id = $1", [id]);
    await negado(fechar(EDINA, [{ ...NOVO, juntar_em: id }]));
    assert.equal(await mensagens(), antes);
    assert.deepEqual(await foto(), fotoAntes);
  });
  await teste("fora da função, ninguém altera o texto nem mistura os formatos", async () => {
    await negado(como(EVERTON, "UPDATE public.chamados SET relato = '{}'"));
    await assert.rejects(fechar(EDINA, [{ ...NOVO, tipo: "OUTRO" }]));
    await assert.rejects(fechar(EDINA, [{ ...NOVO, tipo: null }]));
  });
  await teste("o rollback do cabeçalho funciona: chamados antigos iguais e o código anterior volta a gravar", async () => {
    const funcao = (arquivo: string, nome: string) => {
      const achada = migration(arquivo).match(new RegExp(`CREATE (?:OR REPLACE )?FUNCTION public\\.${nome}\\([\\s\\S]*?\\n\\$\\$;`));
      assert.ok(achada, nome);
      return achada[0].replace(/^CREATE (OR REPLACE )?/, "CREATE OR REPLACE ");
    };
    await db.exec(funcao("20261222c_chamados_reportar_problema", "chamados_fechar_turno"));
    await db.exec(funcao("20261222d_chamados_viram_tarefa", "chamados__criar_tarefa"));
    const passos = migration("20261222g_chamados_relato").split("\n").filter((l) => /^-- {3}(DROP|ALTER|UPDATE) /.test(l));
    assert.equal(passos.length, 5);
    await db.exec(passos.map((l) => l.slice(5)).join("\n"));
    assert.deepEqual(await foto(), fotoAntes);
    assert.equal((await fechar(EDINA, [ANTIGO])).length, 1);
  });
}

if (process.env.PGLITE) await principal(process.env.PGLITE);
else {
  falhas++;
  console.error("PGLITE não informado: nada foi testado (veja o cabeçalho).");
}
console.log(falhas ? `\n${falhas} FALHA(S)` : "\nTudo passou");
process.exitCode = falhas ? 1 : 0;
