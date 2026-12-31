// Applies one migration file to the Baywise project through the Management API, in one transaction,
// and records it in supabase_migrations.schema_migrations. For when `supabase db push` cannot reach the database.
//   node scripts/apply-migration.mjs 20261231000013_approved_lines_and_messages
import { readFileSync } from "node:fs";
import { sql } from "./sb.mjs";

const name = (process.argv[2] ?? "").replace(/\.sql$/, "");
const m = /^(\d{14})_([a-z0-9_]+)$/.exec(name);
if (!m) throw new Error("Usage: node scripts/apply-migration.mjs <version>_<name>");
const [, version, title] = m;
if ((await sql(`select 1 from supabase_migrations.schema_migrations where version = '${version}'`)).length) {
  console.log(`${name} is already applied.`);
  process.exit(0);
}
const body = readFileSync(new URL(`../supabase/migrations/${name}.sql`, import.meta.url), "utf8");
await sql(`begin;\n${body}\ninsert into supabase_migrations.schema_migrations (version, name, statements) values ('${version}', '${title}', array[]::text[]);\ncommit;`);
console.log(`Applied ${name}.`);
