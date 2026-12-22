/**
 * Prova a migration 20261222c num Postgres local em memória (PGlite): quem entra,
 * quem não entra e o que cada um consegue gravar. Não toca o banco de produção.
 *
 * O PGlite não é dependência do projeto. Instale-o numa pasta fora do repositório
 * e aponte para ela; sem isso o teste avisa e falha, para não passar em branco:
 *   PGLITE=/pasta/node_modules/@electric-sql/pglite/dist/index.js \
 *   node --experimental-strip-types scripts/testes/chamados-migration-rls.test.mts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

type Banco = {
  exec: (sql: string) => Promise<unknown>;
  query: <T = Record<string, unknown>>(sql: string, valores?: unknown[]) => Promise<{ rows: T[]; affectedRows?: number }>;
};

const EVERTON = "97f2cc7b-b0b7-4cda-bf43-93d7d2235d7c"; // na lista e Super Admin
const SUPER = "00000000-0000-0000-0000-000000000002"; // Super Admin fora da lista
const ADMIN = "00000000-0000-0000-0000-000000000003"; // Administrador
const VENDEDOR = "00000000-0000-0000-0000-000000000004";
const EX_SUPER = "00000000-0000-0000-0000-000000000005"; // na lista, mas perdeu o Super Admin
const USUARIO = "00000000-0000-0000-0000-000000000006"; // na lista como USUARIO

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
  // O que a migration encontra pronto no Supabase, no mínimo necessário.
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth; CREATE SCHEMA storage;
    CREATE TABLE auth.users (id uuid PRIMARY KEY);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('app.uid', true), '')::uuid $$;
    GRANT USAGE ON SCHEMA auth, public TO anon, authenticated, service_role;
    CREATE TABLE storage.buckets (id text PRIMARY KEY, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    CREATE TABLE public.super_admins (user_id uuid);
    CREATE FUNCTION public.usuario_eh_super_administrador() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
      AS $$ SELECT EXISTS (SELECT 1 FROM public.super_admins s WHERE s.user_id = auth.uid()) $$;
    -- O Supabase concede tudo por padrão às tabelas novas: a migration precisa revogar.
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
    INSERT INTO auth.users VALUES ('${EVERTON}'), ('${SUPER}'), ('${ADMIN}'), ('${VENDEDOR}'), ('${EX_SUPER}'), ('${USUARIO}');
    INSERT INTO public.super_admins VALUES ('${EVERTON}'), ('${SUPER}'), ('${USUARIO}');
  `);
  await db.exec(readFileSync("supabase/migrations/20261222c_chamados_reportar_problema.sql", "utf8"));
  const { rows: semente } = await db.query<{ user_id: string; papel: string }>("SELECT user_id, papel FROM public.chamados_acesso");

  const como = async <T = Record<string, unknown>>(uid: string | null, sql: string, valores: unknown[] = []) => {
    await db.exec(`SET app.uid = '${uid ?? ""}'; SET ROLE ${uid ? "authenticated" : "anon"};`);
    try {
      return await db.query<T>(sql, valores);
    } finally {
      await db.exec("RESET ROLE; RESET app.uid;");
    }
  };
  const negado = (uid: string | null, sql: string, valores: unknown[] = []) =>
    assert.rejects(como(uid, sql, valores), (e: { code?: string }) => {
      assert.equal(e.code, "42501", String(e));
      return true;
    });
  const criarConversa = (uid: string) =>
    como<{ id: number }>(uid, "INSERT INTO public.chamados_conversas (user_id, titulo, congelado, modelo) VALUES ($1, 't', '{}', 'm') RETURNING id", [uid]);
  const papel = async (uid: string) => (await como<{ p: string | null }>(uid, "SELECT public.chamados_meu_acesso() AS p")).rows[0].p;

  await teste("a migration libera só o Everton", async () => {
    assert.deepEqual(semente, [{ user_id: EVERTON, papel: "GESTOR" }]);
    assert.equal(await papel(EVERTON), "GESTOR");
  });
  await db.exec(`INSERT INTO public.chamados_acesso VALUES ('${EX_SUPER}', 'GESTOR'), ('${USUARIO}', 'USUARIO')`);

  const conversa = (await criarConversa(EVERTON)).rows[0].id;
  const CONTEUDO = '[{"z":1,"type":"thinking","a":"\\u00e7","signature":"=="}]';
  const chamado = {
    criado_por_nome: "E", sessao: "Financeiro", titulo: "T", urgencia: "ALTA", cliente_esperando: "SIM", pedidos: ["1"], cobrancas: [], notas: [],
    nao_conferidos: [], errado: "a", esperado: "b", dados_lidos: [], texto_pronto: "x"
  };
  const fechar = (uid: string, id: number) =>
    como<{ chamados_fechar_turno: number }>(uid, "SELECT public.chamados_fechar_turno($1, $2::jsonb, $3::jsonb, $4::jsonb)", [
      id,
      JSON.stringify([{ origem: "IA", papel_api: "assistant", texto: "oi", conteudo: CONTEUDO }]),
      JSON.stringify([chamado, { ...chamado, titulo: "T2" }]),
      JSON.stringify({ entrada: 10, saida: 5, cache_lidos: 1, cache_gravados: 2, custo_usd: 0.5 })
    ]);

  await teste("trava da conversa: a segunda mensagem espera a primeira", async () => {
    const travar = async (uid: string) => (await como<{ r: boolean }>(uid, "SELECT public.chamados_travar_conversa($1) AS r", [conversa])).rows[0].r;
    assert.deepEqual([await travar(EVERTON), await travar(EVERTON)], [true, false]);
    await db.exec("UPDATE public.chamados_conversas SET processando_desde = now() - interval '3 minutes'");
    assert.equal(await travar(EVERTON), true);
    assert.equal(await travar(USUARIO), false);
  });
  await teste("fechar o turno grava mensagem (texto intacto), chamados, tokens e solta a trava", async () => {
    assert.equal((await fechar(EVERTON, conversa)).rows.length, 2);
    await fechar(EVERTON, conversa);
    const m = await como<{ conteudo: string }>(EVERTON, "SELECT conteudo FROM public.chamados_mensagens LIMIT 1");
    assert.equal(m.rows[0].conteudo, CONTEUDO);
    const c = await como(EVERTON, "SELECT tokens_entrada::int AS e, custo_usd::float AS c, processando_desde AS p FROM public.chamados_conversas");
    assert.deepEqual(c.rows, [{ e: 20, c: 1, p: null }]);
  });

  for (const [nome, uid] of [["Super Admin fora da lista", SUPER], ["Administrador", ADMIN], ["Vendedor", VENDEDOR], ["quem deixou de ser Super Admin", EX_SUPER]] as const) {
    await teste(`${nome}: sem acesso, não lê e não grava nada`, async () => {
      assert.equal(await papel(uid), null);
      for (const t of ["chamados", "chamados_conversas", "chamados_mensagens", "chamados_anexos"]) {
        assert.equal((await como(uid, `SELECT 1 FROM public.${t}`)).rows.length, 0, t);
      }
      await negado(uid, "INSERT INTO public.chamados_conversas (user_id, titulo, congelado, modelo) VALUES ($1, 't', '{}', 'm')", [uid]);
      await negado(uid, "INSERT INTO public.chamados_mensagens (conversa_id, origem, papel_api, conteudo) VALUES ($1, 'PESSOA', 'user', '[]')", [conversa]);
      await assert.rejects(fechar(uid, conversa));
      assert.equal((await como(uid, "UPDATE public.chamados SET status = 'RESOLVIDO'")).affectedRows, 0);
    });
  }
  await teste("sem login: nem lê, nem chama as funções", async () => {
    for (const t of ["chamados", "chamados_conversas", "chamados_mensagens", "chamados_anexos", "chamados_acesso"]) await negado(null, `SELECT 1 FROM public.${t}`);
    await negado(null, "SELECT public.chamados_meu_acesso()");
    await negado(null, "SELECT public.chamados_travar_conversa(1)");
    await negado(null, "SELECT public.chamados_fechar_turno(1, '[]', '[]', '{}')");
  });
  await teste("a lista de acesso não é lida nem alterada por ninguém logado, nem pelo gestor", async () => {
    await negado(EVERTON, "SELECT * FROM public.chamados_acesso");
    await negado(SUPER, `INSERT INTO public.chamados_acesso VALUES ('${SUPER}', 'GESTOR')`);
    await negado(EVERTON, "DELETE FROM public.chamados_acesso");
  });
  await teste("USUARIO vê só o que é dele e não muda status; o gestor vê tudo", async () => {
    const minha = (await criarConversa(USUARIO)).rows[0].id;
    await fechar(USUARIO, minha);
    assert.equal((await como(USUARIO, "SELECT 1 FROM public.chamados")).rows.length, 2);
    assert.equal((await como(USUARIO, "SELECT 1 FROM public.chamados_mensagens")).rows.length, 1);
    assert.equal((await como(EVERTON, "SELECT 1 FROM public.chamados")).rows.length, 6);
    assert.equal((await como(USUARIO, "UPDATE public.chamados SET status = 'RESOLVIDO'")).affectedRows, 0);
    await negado(EVERTON, "INSERT INTO public.chamados_mensagens (conversa_id, origem, papel_api, conteudo) VALUES ($1, 'PESSOA', 'user', '[]')", [minha]);
    await negado(USUARIO, "INSERT INTO public.chamados_conversas (user_id, titulo, congelado, modelo) VALUES ($1, 't', '{}', 'm')", [EVERTON]);
  });
  await teste("gestor muda só o status, com carimbo de quem e quando; nada é apagado", async () => {
    const r = await como<{ status: string; por: string }>(EVERTON, "UPDATE public.chamados SET status = 'EM_ANDAMENTO' WHERE id = 1 RETURNING status, status_por_user_id AS por");
    assert.deepEqual(r.rows, [{ status: "EM_ANDAMENTO", por: EVERTON }]);
    await negado(EVERTON, "UPDATE public.chamados SET texto_pronto = 'x'");
    await negado(EVERTON, "UPDATE public.chamados_conversas SET congelado = 'x'");
    for (const t of ["chamados", "chamados_conversas", "chamados_mensagens", "chamados_anexos"]) await negado(EVERTON, `DELETE FROM public.${t}`);
    await assert.rejects(como(EVERTON, "UPDATE public.chamados SET status = 'QUALQUER' WHERE id = 1"));
  });
  await teste("anexo só entra na própria conversa e no caminho dela", async () => {
    const msg = (await db.query<{ id: number }>("SELECT id FROM public.chamados_mensagens WHERE conversa_id = $1 LIMIT 1", [conversa])).rows[0].id;
    const anexar = (uid: string, caminho: string) =>
      como(uid, "INSERT INTO public.chamados_anexos (id, conversa_id, mensagem_id, caminho, tipo_mime, tamanho_bytes) VALUES (gen_random_uuid(), $1, $2, $3, 'image/png', 10)", [conversa, msg, caminho]);
    await anexar(EVERTON, `conversa/${conversa}/a.png`);
    await assert.rejects(anexar(EVERTON, "conversa/999/a.png"));
    await assert.rejects(anexar(USUARIO, `conversa/${conversa}/b.png`));
  });
  await teste("o rollback escrito no cabeçalho desfaz tudo", async () => {
    const sql = readFileSync("supabase/migrations/20261222c_chamados_reportar_problema.sql", "utf8");
    const passos = [...sql.split("-- ROLLBACK")[1].split("\n\n")[0].matchAll(/^--\s+((?:DROP|DELETE) .*;)$/gm)].map((m) => m[1]);
    assert.equal(passos.length, 7);
    for (const p of passos) await db.exec(p);
    const { rows } = await db.query("SELECT relname FROM pg_class WHERE relname LIKE 'chamados%' UNION ALL SELECT proname FROM pg_proc WHERE proname LIKE 'chamados%'");
    assert.deepEqual(rows, []);
  });
}

if (process.env.PGLITE) await principal(process.env.PGLITE);
else {
  falhas++;
  console.error("PGLITE não informado: a RLS não foi testada (veja o cabeçalho).");
}
console.log(falhas ? `\n${falhas} FALHA(S)` : "\nTudo passou");
process.exitCode = falhas ? 1 : 0;
