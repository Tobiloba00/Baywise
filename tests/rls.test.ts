// Shop isolation and role tests, run against the real database.
// Everything happens in one transaction that always ends in an exception, so no
// account or row is ever left behind. Queries run as the same `authenticated`
// and `anon` roles the API uses.
import { before, test } from "node:test";
import assert from "node:assert/strict";
import { sql } from "../scripts/sb.mjs";

const users = {
  ownerA: "00000000-0000-4000-8000-00000000000a",
  ownerB: "00000000-0000-4000-8000-00000000000b",
  techA: "00000000-0000-4000-8000-00000000000c",
  outsider: "00000000-0000-4000-8000-00000000000d",
  writer: "00000000-0000-4000-8000-00000000000e",
};
const email = (who: string) => `rls-${who.toLowerCase()}@example.invalid`;
type Actor = keyof typeof users | "anon" | "admin";

/** `rows` is how many rows the statement must return or change; `error` is what it must fail with. */
type Case = { name: string; as: Actor; run: string; rows?: number; error?: string; save?: string };
const cases: Case[] = [];
const add = (name: string, as: Actor, run: string, expected: Omit<Case, "name" | "as" | "run">) => cases.push({ name, as, run, ...expected });

const denied = "permission denied|row-level security";
const shopA = "(select shop_id from public.memberships where user_id = '" + users.ownerA + "')";
const nil = "00000000-0000-0000-0000-000000000000";

// Setup, through the same functions the app calls. `:A` and `:B` are the shop ids.
add("owner A creates a shop", "ownerA", "select public.create_shop('Test Shop A', 'Owner A')", { rows: 1, save: "A" });
add("owner B creates a shop", "ownerB", "select public.create_shop('Test Shop B', 'Owner B')", { rows: 1, save: "B" });
add("owner A invites a technician", "ownerA", `select public.create_invite('${email("techA")}', 'technician')`, { rows: 1, save: "techToken" });
add("technician accepts", "techA", "select public.accept_invite(':techToken', 'Tech A')", { rows: 1 });
add("owner B has a pending invite", "ownerB", "select public.create_invite('pending@example.invalid', 'technician')", { rows: 1 });

// Reading
for (const table of ["shops", "memberships", "invites"]) {
  add(`A cannot read B's ${table}`, "ownerA", `select shop_id from public.${table} where shop_id = ':B'`, { rows: 0 });
  add(`B cannot read A's ${table}`, "ownerB", `select shop_id from public.${table} where shop_id = ':A'`, { rows: 0 });
  add(`a stranger sees no ${table}`, "outsider", `select shop_id from public.${table}`, { rows: 0 });
  add(`a signed-out visitor cannot read ${table}`, "anon", `select shop_id from public.${table}`, { error: denied });
}
add("A sees its own shop", "ownerA", "select id from public.shops", { rows: 1 });
add("A sees its own two members", "ownerA", "select user_id from public.memberships", { rows: 2 });

// Writing across shops
add("A cannot insert a shop directly", "ownerA", "insert into public.shops (name) values ('Sneaky')", { error: denied });
add("A cannot update B's shop", "ownerA", "update public.shops set name = 'Taken' where id = ':B'", { rows: 0 });
add("A cannot delete B's shop", "ownerA", "delete from public.shops where id = ':B'", { error: denied });
add("A cannot join B", "ownerA", `insert into public.memberships (shop_id, user_id, role, name, email) values (':B', '${users.outsider}', 'owner', 'x', 'x@x.co')`, { error: denied });
add("A cannot change B's staff", "ownerA", "update public.memberships set role = 'technician' where shop_id = ':B'", { rows: 0 });
add("A cannot remove B's staff", "ownerA", "delete from public.memberships where shop_id = ':B'", { rows: 0 });
add("A cannot move staff into B", "ownerA", `update public.memberships set shop_id = ':B' where user_id = '${users.techA}'`, { error: denied });
add("A cannot insert into B's invites", "ownerA", `insert into public.invites (shop_id, email, role, token_hash, created_by) values (':B', 'x@x.co', 'owner', '\\x00', '${users.ownerB}')`, { error: denied });
add("A cannot update B's invites", "ownerA", "update public.invites set role = 'owner' where shop_id = ':B'", { error: denied });
add("A cannot delete B's invites", "ownerA", "delete from public.invites where shop_id = ':B'", { rows: 0 });
add("B is unchanged", "admin", "select 1 from public.shops where id = ':B' and name = 'Test Shop B'", { rows: 1 });
add("B still has one owner", "admin", "select 1 from public.memberships where shop_id = ':B' and role = 'owner'", { rows: 1 });
add("B's invite survived", "admin", "select 1 from public.invites where shop_id = ':B' and role = 'technician'", { rows: 1 });

// Roles
add("technician cannot rename the shop", "techA", `update public.shops set name = 'Mine' where id = ${shopA}`, { rows: 0 });
add("technician cannot promote themselves", "techA", `update public.memberships set role = 'owner' where user_id = '${users.techA}'`, { rows: 0 });
add("technician cannot remove the owner", "techA", `delete from public.memberships where user_id = '${users.ownerA}'`, { rows: 0 });
add("technician cannot see invites", "techA", "select id from public.invites", { rows: 0 });
add("technician cannot invite", "techA", "select public.create_invite('y@example.invalid', 'owner')", { error: "Only an owner" });
add("technician cannot open a second shop", "techA", "select public.create_shop('Second', 'Tech')", { error: "already belongs" });
add("last owner cannot be demoted", "ownerA", `update public.memberships set role = 'technician' where user_id = '${users.ownerA}'`, { error: "at least one owner" });
add("last owner cannot be removed", "ownerA", `delete from public.memberships where user_id = '${users.ownerA}'`, { error: "at least one owner" });
add("token hashes are not readable", "ownerB", "select token_hash from public.invites", { error: denied });

// Invites
add("owner A invites a writer", "ownerA", `select public.create_invite('${email("writer")}', 'service_writer')`, { rows: 1, save: "writerToken" });
add("another email cannot use the invite", "outsider", "select public.accept_invite(':writerToken', 'Thief')", { error: "not valid" });
add("a wrong token fails", "writer", `select public.accept_invite('${nil}', 'Writer')`, { error: "not valid" });
add("the invited person can accept", "writer", "select public.accept_invite(':writerToken', 'Writer')", { rows: 1 });
add("an invite works only once", "writer", "select public.accept_invite(':writerToken', 'Again')", { error: "not valid" });
add("a used invite has no preview", "anon", "select * from public.invite_preview(':writerToken')", { rows: 0 });
add("a signed-out visitor cannot create a shop", "anon", "select public.create_shop('x', 'x')", { error: denied });
add("a signed-out visitor cannot create an invite", "anon", "select public.create_invite('z@example.invalid', 'owner')", { error: denied });

const quote = (value: string) => `'${value.replaceAll("'", "''")}'`;
const script = `
do $test$
declare
  item jsonb;
  results jsonb := '[]';
  vars jsonb := '{}';
  statement text;
  actor text;
  uid text;
  key text;
  n integer;
  captured text;
  failure text;
begin
  insert into auth.users (id, email) values
    ${Object.entries(users).map(([who, id]) => `('${id}', '${email(who)}')`).join(",\n    ")};

  for item in select * from jsonb_array_elements(${quote(JSON.stringify(cases))}::jsonb) loop
    statement := item->>'run';
    for key in select jsonb_object_keys(vars) loop
      statement := replace(statement, ':' || key, vars->>key);
    end loop;
    actor := item->>'as';
    uid := (${quote(JSON.stringify(users))}::jsonb)->>actor;
    failure := null;
    n := 0;
    begin
      if actor <> 'admin' then
        perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', case when uid is null then 'anon' else 'authenticated' end)::text, true);
        execute format('set local role %I', case when uid is null then 'anon' else 'authenticated' end);
      end if;
      if item ? 'save' then
        execute statement into captured;
        vars := vars || jsonb_build_object(item->>'save', captured);
        n := 1;
      else
        execute statement;
        get diagnostics n = row_count;
      end if;
    exception when others then
      failure := sqlerrm;
    end;
    reset role;
    results := results || jsonb_build_object('rows', n, 'error', failure);
  end loop;

  -- Always fail, so the whole transaction is thrown away.
  raise exception 'RLS_RESULTS%RLS_END', results::text;
end
$test$;`;

let results: { rows: number; error: string | null }[] = [];

before(async () => {
  const message = await sql(script).then(
    () => assert.fail("the test transaction must not commit"),
    (error: Error) => error.message,
  );
  // The API returns the database error as a JSON string inside the response body.
  const body = JSON.parse(message.slice(message.indexOf("{"))).message as string;
  const match = /RLS_RESULTS([\s\S]*)RLS_END/.exec(body);
  assert.ok(match, body.slice(0, 500));
  results = JSON.parse(match[1]);
});

test("every public table has shop_id and row level security", async () => {
  const tables: { name: string; rls: boolean; shop_id: boolean }[] = await sql(`
    select c.relname as name, c.relrowsecurity as rls,
      exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'shop_id' and not a.attisdropped) as shop_id
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' order by 1`);
  // A new table must be added to the cases above before this list may change.
  assert.deepEqual(tables, ["invites", "memberships", "shops"].map((name) => ({ name, rls: true, shop_id: true })));
});

cases.forEach((c, i) => {
  test(c.name, () => {
    const got = results[i];
    if (c.error) assert.match(got.error ?? "(no error)", new RegExp(c.error));
    else {
      assert.equal(got.error, null);
      assert.equal(got.rows, c.rows);
    }
  });
});

test("nothing was left in the database", async () => {
  const [left] = await sql(`select
    (select count(*)::int from auth.users where email like 'rls-%@example.invalid') as users,
    (select count(*)::int from public.shops where name like 'Test Shop %') as shops`);
  assert.deepEqual(left, { users: 0, shops: 0 });
});
