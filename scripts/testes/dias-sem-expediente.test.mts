/**
 * Prova a migration 20261222e (dias sem expediente) num Postgres local em memória
 * (PGlite), por cima das migrations originais de feriados e soma_dias_uteis: o
 * cálculo do prazo, quem consegue gravar e o histórico. Não toca a produção.
 *
 * O PGlite não é dependência do projeto. Instale-o numa pasta fora do repositório:
 *   PGLITE=/pasta/node_modules/@electric-sql/pglite/dist/index.js \
 *   node --experimental-strip-types scripts/testes/dias-sem-expediente.test.mts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

type Banco = {
  exec: (sql: string) => Promise<unknown>;
  query: <T = Record<string, unknown>>(sql: string, valores?: unknown[]) => Promise<{ rows: T[]; affectedRows?: number }>;
};

const SUPER = "00000000-0000-0000-0000-000000000001";
const ADMIN = "00000000-0000-0000-0000-000000000002";
const VENDEDOR = "00000000-0000-0000-0000-000000000003";
const SEM_CADASTRO = "00000000-0000-0000-0000-000000000004";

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

const ler = (nome: string) => readFileSync(`supabase/migrations/${nome}.sql`, "utf8");

async function principal(caminho: string) {
  const { PGlite } = (await import(pathToFileURL(caminho).href)) as { PGlite: new () => Banco };
  const db = new PGlite();
  // O que as migrations encontram pronto no Supabase, no mínimo necessário.
  // usuario_eh_super_administrador é o corpo que está no banco em 22/12/2026.
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('app.uid', true), '')::uuid $$;
    GRANT USAGE ON SCHEMA auth, public TO anon, authenticated, service_role;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
    CREATE TABLE public.perfis (id bigint PRIMARY KEY, slug text, permissoes jsonb, ativo boolean);
    CREATE TABLE public.usuarios (user_id uuid, nome_usuario text, id_perfil bigint, is_admin boolean, is_super_adm boolean);
    INSERT INTO public.perfis VALUES (1, 'super_admin', '["*"]', true), (2, 'admin', '["fretes.configurar"]', true), (4, 'vendedor', '["propostas.view_own"]', true);
    INSERT INTO public.usuarios VALUES ('${SUPER}', 'Diretoria', 1, false, true), ('${ADMIN}', 'Admin', 2, true, false), ('${VENDEDOR}', 'Vendas', 4, false, false);
    CREATE FUNCTION public.usuario_eh_super_administrador() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
      select case when u.user_id is null then false when p.id is not null then coalesce(p.permissoes ? '*', false) else coalesce(u.is_super_adm, false) end
      from (select auth.uid() as uid) a
      left join public.usuarios u on u.user_id = a.uid
      left join public.perfis p on p.id = u.id_perfil and p.ativo = true $$;
  `);
  await db.exec(ler("20260908_feriados"));
  await db.exec(ler("20260908_fn_soma_dias_uteis"));

  const soma = async (de: string, dias: number) =>
    (await db.query<{ d: string }>("SELECT to_char(public.soma_dias_uteis($1, $2), 'YYYY-MM-DD') AS d", [de, dias])).rows[0].d;
  await teste("antes da migration: 23/12 + 1 dia útil dá 24/12 (o defeito)", async () => {
    assert.equal(await soma("2026-12-23", 1), "2026-12-24");
  });

  // "Hoje" fixo em 22/12/2026, para o teste não vencer com o calendário.
  const HOJE = "(now() at time zone 'America/Sao_Paulo')::date";
  const sql = ler("20261222e_dias_sem_atividade");
  assert.equal(sql.split(HOJE).length - 1, 3, "as três funções de escrita usam a data de São Paulo");
  await db.exec("CREATE TABLE public.hoje_teste (d date); INSERT INTO public.hoje_teste VALUES ('2026-12-22');");
  await db.exec(sql.replaceAll(HOJE, "(select d from public.hoje_teste)"));

  const como = async <T = Record<string, unknown>>(uid: string | null, texto: string, valores: unknown[] = []) => {
    await db.exec(`SET app.uid = '${uid ?? ""}'; SET ROLE ${uid ? "authenticated" : "anon"};`);
    try {
      return await db.query<T>(texto, valores);
    } finally {
      await db.exec("RESET ROLE; RESET app.uid;");
    }
  };
  const recusa = (codigo: string, uid: string | null, texto: string, valores: unknown[] = []) =>
    assert.rejects(como(uid, texto, valores), (e: { code?: string }) => {
      assert.equal(e.code, codigo, String(e));
      return true;
    });
  const incluir = async (de: string, ate: string | null, motivo: string) =>
    (await como<{ r: { incluidos: string[]; fora: number } }>(SUPER, "SELECT public.dias_sem_expediente_incluir($1, $2, $3) AS r", [de, ate, motivo])).rows[0].r;
  const idDe = async (data: string) =>
    (await db.query<{ id: number }>("SELECT id FROM public.feriados WHERE data = $1 AND abrangencia = 'SEM_ATIVIDADE'", [data])).rows[0]?.id;
  const retrato = async () => JSON.stringify((await db.query("SELECT * FROM public.feriados ORDER BY id")).rows);

  await teste("as doze contas do pedido: nenhuma cai em 24/12 ou 31/12 nem conta esses dias", async () => {
    const esperado: Record<string, string[]> = {
      "2026-12-22": ["2026-12-23", "2026-12-28", "2027-01-04"],
      "2026-12-23": ["2026-12-28", "2026-12-29", "2027-01-05"],
      "2026-12-29": ["2026-12-30", "2027-01-04", "2027-01-07"],
      "2026-12-30": ["2027-01-04", "2027-01-05", "2027-01-08"]
    };
    for (const [de, datas] of Object.entries(esperado)) {
      assert.deepEqual([await soma(de, 1), await soma(de, 2), await soma(de, 5)], datas, de);
    }
  });
  await teste("30/12/2026 continua dia útil; 24/12/2027 e 31/12/2027 também", async () => {
    assert.equal(await soma("2026-12-29", 1), "2026-12-30");
    assert.equal(await soma("2027-12-23", 1), "2027-12-24");
    assert.equal(await soma("2027-12-30", 1), "2027-12-31");
  });
  await teste("a conferência automática (só NACIONAL) não vê 24/12 nem 31/12", async () => {
    const { rows } = await db.query<{ d: string }>("SELECT to_char(data, 'YYYY-MM-DD') d FROM public.feriados WHERE abrangencia = 'NACIONAL' AND data >= '2026-12-01' AND data < '2027-01-01'");
    assert.deepEqual(rows.map((r) => r.d), ["2026-12-25"]);
  });

  await teste("usuário comum, Administrador, sem cadastro e visitante não gravam nada", async () => {
    const antes = await retrato();
    const id = await idDe("2026-12-24");
    for (const uid of [VENDEDOR, ADMIN, SEM_CADASTRO, null]) {
      await recusa("42501", uid, "SELECT public.dias_sem_expediente_incluir('2027-03-01', null, 'teste')");
      await recusa("42501", uid, "SELECT public.dias_sem_expediente_editar($1, '2027-03-01', 'teste')", [id]);
      await recusa("42501", uid, "SELECT public.dias_sem_expediente_remover($1)", [id]);
    }
    assert.equal(await retrato(), antes);
  });
  await teste("escrita direta na tabela é negada a todos, inclusive ao Super Administrador", async () => {
    for (const uid of [SUPER, ADMIN, VENDEDOR]) {
      await recusa("42501", uid, "INSERT INTO public.feriados (data, descricao, abrangencia) VALUES ('2027-03-01', 'x', 'SEM_ATIVIDADE')");
      await recusa("42501", uid, "UPDATE public.feriados SET descricao = 'x'");
      await recusa("42501", uid, "DELETE FROM public.feriados");
      await recusa("42501", uid, "DELETE FROM public.feriados_historico");
    }
  });
  await teste("todos continuam lendo o calendário; o histórico só o Super Administrador lê", async () => {
    assert.equal((await como(VENDEDOR, "SELECT 1 FROM public.feriados")).rows.length, 28);
    assert.equal((await como(VENDEDOR, "SELECT 1 FROM public.feriados_historico")).rows.length, 0);
    assert.equal((await como(SUPER, "SELECT 1 FROM public.feriados_historico")).rows.length, 2);
    // A função roda como quem chama: o usuário comum calcula com o mesmo calendário.
    assert.equal((await como<{ d: string }>(VENDEDOR, "SELECT public.soma_dias_uteis('2026-12-23', 1)::text d")).rows[0].d, "2026-12-28");
  });

  await teste("um período incluído muda o cálculo, sem fim de semana nem feriado", async () => {
    // 08 e 09/02/2027 são Carnaval; 13 e 14/02, fim de semana.
    assert.equal(await soma("2027-02-05", 1), "2027-02-10");
    const r = await incluir("2027-02-08", "2027-02-15", "Férias coletivas");
    assert.deepEqual(r.incluidos, ["2027-02-10", "2027-02-11", "2027-02-12", "2027-02-15"]);
    assert.equal(r.fora, 4);
    assert.equal(await soma("2027-02-05", 1), "2027-02-16");
  });
  await teste("editar e remover também mudam o cálculo", async () => {
    const id = await idDe("2027-02-15");
    await como(SUPER, "SELECT public.dias_sem_expediente_editar($1, '2027-02-16', 'Inventário')", [id]);
    assert.equal(await soma("2027-02-05", 1), "2027-02-15");
    await como(SUPER, "SELECT public.dias_sem_expediente_editar($1, '2027-02-16', 'Só o motivo')", [id]);
    await como(SUPER, "SELECT public.dias_sem_expediente_remover($1)", [id]);
    assert.equal(await soma("2027-02-15", 1), "2027-02-16");
  });
  await teste("fica gravado quem, quando, antes e depois", async () => {
    const { rows } = await como<{ operacao: string; nome: string; uid: string; antes: string | null; depois: string | null; em: string }>(
      SUPER,
      "SELECT operacao, alterado_por_nome nome, alterado_por uid, antes->>'data' antes, depois->>'data' depois, alterado_em em FROM public.feriados_historico ORDER BY id DESC LIMIT 3"
    );
    assert.deepEqual(rows.map((r) => [r.operacao, r.nome, r.uid, r.antes, r.depois]), [
      ["DELETE", "Diretoria", SUPER, "2027-02-16", null],
      ["UPDATE", "Diretoria", SUPER, "2027-02-16", "2027-02-16"],
      ["UPDATE", "Diretoria", SUPER, "2027-02-15", "2027-02-16"]
    ]);
    assert.ok(rows.every((r) => r.em));
  });

  await teste("recusas: sem motivo, passado, hoje, período invertido, longo ou sem dia novo", async () => {
    const chamar = "SELECT public.dias_sem_expediente_incluir($1, $2, $3)";
    for (const v of [
      ["2027-03-01", null, "  "],
      ["2026-12-21", null, "ontem"],
      ["2026-12-22", null, "hoje"],
      ["2027-03-05", "2027-03-01", "invertido"],
      ["2027-03-01", "2027-06-01", "longo demais"],
      ["2027-02-13", "2027-02-14", "fim de semana"],
      ["2026-12-24", null, "repetido"],
      ["2026-12-25", null, "feriado"]
    ]) await recusa("22023", SUPER, chamar, v);
  });
  await teste("feriado nacional não é editado nem removido; edição não cai em feriado ou fim de semana", async () => {
    const natal = (await db.query<{ id: number }>("SELECT id FROM public.feriados WHERE data = '2026-12-25'")).rows[0].id;
    await recusa("P0002", SUPER, "SELECT public.dias_sem_expediente_editar($1, '2027-03-01', 'xxx')", [natal]);
    await recusa("P0002", SUPER, "SELECT public.dias_sem_expediente_remover($1)", [natal]);
    const id = await idDe("2026-12-24");
    for (const d of ["2026-12-25", "2026-12-26", "2026-12-31", "2026-12-22"]) {
      await recusa("22023", SUPER, "SELECT public.dias_sem_expediente_editar($1, $2, 'xxx')", [id, d]);
    }
  });
  await teste("dia que já passou (ou é hoje) não é editado nem removido", async () => {
    await db.exec("UPDATE public.hoje_teste SET d = '2026-12-24'");
    const id = await idDe("2026-12-24");
    await recusa("22023", SUPER, "SELECT public.dias_sem_expediente_editar($1, '2027-03-01', 'xxx')", [id]);
    await recusa("22023", SUPER, "SELECT public.dias_sem_expediente_remover($1)", [id]);
  });
}

const caminho = process.env.PGLITE;
if (!caminho) {
  console.error("Defina PGLITE com o caminho de @electric-sql/pglite/dist/index.js (ver o cabeçalho).");
  process.exit(1);
}
await principal(caminho);
console.log(falhas ? `${falhas} falha(s)` : "tudo ok");
process.exit(falhas ? 1 : 0);
