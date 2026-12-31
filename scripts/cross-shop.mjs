// Real shop separation between two live shops, both ways: every member of shop X (one per role) tries to
// read, insert, change and delete shop Y's rows in every table that has shop_id, and to read Y's car and inspection photos.
//   node scripts/cross-shop.mjs "Demo Auto" "Best Way"
// Nothing is kept: the whole run is one block that always ends by raising, so Postgres rolls everything back,
// even if a check were to slip through. Shops are found by exact name; no emails are used.
import { sql } from "./sb.mjs";

const [a, b] = process.argv.slice(2);
if (!a || !b) throw new Error('Usage: node scripts/cross-shop.mjs "Shop A" "Shop B"');
const q = (s) => `'${String(s).replaceAll("'", "''")}'`;

// Database functions a member of X tries on Y's records; every one must refuse (or show nothing). $1 to $5 are one of Y's
// orders, inspection items, inspection templates, jobs and vehicles; $6 is one of Y's booking requests.
const calls = [
  "select * from public.job_lines_for_work($1)",
  "select public.log_message_opened($1, 'x')",
  "select public.set_vehicle_photo($5, null)",
  "select public.start_inspection($1, $3)",
  "select public.set_inspection_item($2, 'good', '')",
  "select public.set_inspection_photos($2, '{}')",
  "select public.link_inspection_job($2, $4)",
  "select public.save_inspection_template($3, 'x', '[{\"name\": \"x\", \"items\": [\"x\"]}]')",
  "select public.remove_inspection_template($3)",
  "select public.create_derived_link($1, gen_random_uuid(), sha256('x'::bytea))",
  // A function that answers with rows passes only if it shows nothing: an empty answer is turned into an error here.
  "select case when count(*) = 0 then 1 / 0 end from public.live_link($1)",
  "select public.log_hours($1, 100, 'x')",
  "select public.add_missed_charge($1, $4, 'fee', 'x', 100, 'other', 'usual_line', null)",
  "select public.dismiss_missed_charge($1, 'other', 'usual_line', 'x', null)",
  "select public.mark_reminded($5, 'x', current_date)",
  "select public.confirm_booking($6, null)",
  "select public.decline_booking($6)",
  "select public.suggest_booking_time($6, now()::timestamp)",
];

const block = `
do $run$
declare
  shop_a uuid := (select id from public.shops where name = ${q(a)});
  shop_b uuid := (select id from public.shops where name = ${q(b)});
  pair record; actor record; t record;
  n bigint; col text; row_j jsonb; call text; ids uuid[]; passed int := 0; skipped int := 0; failed jsonb := '[]';
begin
  if shop_a is null or shop_b is null or (select count(*) from public.shops where name in (${q(a)}, ${q(b)})) <> 2 then
    raise exception 'RESULT:{"error":"each shop name must match exactly one shop"}';
  end if;
  for pair in select * from (values (shop_a, shop_b), (shop_b, shop_a)) as p(mine, theirs) loop
    for actor in select distinct on (m.role) m.user_id, m.role, s.name as shop from public.memberships m join public.shops s on s.id = m.shop_id where m.shop_id = pair.mine order by m.role, m.created_at loop
      for t in select c.table_name from information_schema.columns c join information_schema.tables x using (table_schema, table_name)
               where c.table_schema = 'public' and c.column_name = 'shop_id' and x.table_type = 'BASE TABLE' order by 1 loop
        perform set_config('request.jwt.claims', json_build_object('sub', actor.user_id, 'role', 'authenticated')::text, true);
        set local role authenticated;
        -- read
        begin
          execute format('select count(*) from public.%I where shop_id = $1', t.table_name) into n using pair.theirs;
          if n = 0 then passed := passed + 1; else failed := failed || jsonb_build_object('who', actor.shop || ' ' || actor.role, 'table', t.table_name, 'what', 'read ' || n); end if;
        exception when insufficient_privilege then passed := passed + 1; end;
        -- change (shops.shop_id is generated, so touch the name there)
        col := case when t.table_name = 'shops' then 'name' else 'shop_id' end;
        begin
          execute format('update public.%I set %I = %I where shop_id = $1', t.table_name, col, col) using pair.theirs;
          get diagnostics n = row_count;
          if n = 0 then passed := passed + 1; else failed := failed || jsonb_build_object('who', actor.shop || ' ' || actor.role, 'table', t.table_name, 'what', 'changed ' || n); end if;
        exception when others then passed := passed + 1; end;
        -- delete
        begin
          execute format('delete from public.%I where shop_id = $1', t.table_name) using pair.theirs;
          get diagnostics n = row_count;
          if n = 0 then passed := passed + 1; else failed := failed || jsonb_build_object('who', actor.shop || ' ' || actor.role, 'table', t.table_name, 'what', 'deleted ' || n); end if;
        exception when others then passed := passed + 1; end;
        -- insert: a copy of one of their rows with a new id, written as this member (the database must refuse it)
        reset role;
        execute format('select to_jsonb(r) from public.%I r where shop_id = $1 limit 1', t.table_name) into row_j using pair.theirs;
        if row_j is null then skipped := skipped + 1;
        else
          if row_j ? 'id' and t.table_name <> 'shops' then row_j := row_j || jsonb_build_object('id', gen_random_uuid()); end if;
          set local role authenticated;
          begin
            execute format('insert into public.%I select * from jsonb_populate_record(null::public.%I, $1)', t.table_name, t.table_name) using row_j;
            failed := failed || jsonb_build_object('who', actor.shop || ' ' || actor.role, 'table', t.table_name, 'what', 'inserted');
          exception when others then passed := passed + 1; end;
        end if;
        reset role;
      end loop;
      -- their records through the database functions
      reset role;
      ids := array[
        coalesce((select id from public.repair_orders where shop_id = pair.theirs limit 1), gen_random_uuid()),
        coalesce((select id from public.inspection_items where shop_id = pair.theirs limit 1), gen_random_uuid()),
        coalesce((select id from public.inspection_templates where shop_id = pair.theirs limit 1), gen_random_uuid()),
        coalesce((select id from public.jobs where shop_id = pair.theirs limit 1), gen_random_uuid()),
        coalesce((select id from public.vehicles where shop_id = pair.theirs limit 1), gen_random_uuid()),
        coalesce((select id from public.booking_requests where shop_id = pair.theirs limit 1), gen_random_uuid())
      ];
      foreach call in array ${'array[' + calls.map(q).join(", ") + ']'}::text[] loop
        perform set_config('request.jwt.claims', json_build_object('sub', actor.user_id, 'role', 'authenticated')::text, true);
        set local role authenticated;
        begin
          execute call using ids[1], ids[2], ids[3], ids[4], ids[5], ids[6];
          failed := failed || jsonb_build_object('who', actor.shop || ' ' || actor.role, 'table', call, 'what', 'was allowed');
        exception when others then passed := passed + 1; end;
        reset role;
      end loop;
      -- their uploaded car photos
      perform set_config('request.jwt.claims', json_build_object('sub', actor.user_id, 'role', 'authenticated')::text, true);
      set local role authenticated;
      begin
        select count(*) into n from storage.objects o where o.bucket_id in ('vehicle-photos', 'inspection-photos') and o.name like pair.theirs::text || '/%';
        if n = 0 then passed := passed + 1; else failed := failed || jsonb_build_object('who', actor.shop || ' ' || actor.role, 'table', 'storage photos', 'what', 'read ' || n); end if;
      exception when insufficient_privilege then passed := passed + 1; end;
      reset role;
    end loop;
  end loop;
  raise exception 'RESULT:%', jsonb_build_object('passed', passed, 'skipped', skipped, 'failed', failed);
end
$run$;`;

let result;
try {
  await sql(block);
  throw new Error("The block did not end as expected.");
} catch (error) {
  const m = /RESULT:(\{.*?\})(?:\\n|")/s.exec(error.message);
  if (!m) throw error;
  result = JSON.parse(m[1].replaceAll('\\"', '"'));
}
if (result.error) throw new Error(result.error);
for (const f of result.failed) console.log(`FAIL  ${f.who}: ${f.table} ${f.what}`);
console.log(`${a} <-> ${b}: ${result.passed} passed, ${result.failed.length} failed, ${result.skipped} inserts skipped (no row to copy); all rolled back`);
process.exitCode = result.failed.length ? 1 : 0;
