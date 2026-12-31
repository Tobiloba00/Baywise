// Reads, and with --apply sets, the Baywise project's sign-in rules through the Supabase Management API:
// passwords of at least 8 characters. Email confirmation is left as it is (see "Before launch" in CLAUDE.md).
//   node scripts/auth-config.mjs           shows the current rules
//   node scripts/auth-config.mjs --apply   sets the minimum to 8
import { management } from "./sb.mjs";

const MIN = 8;
const show = (c) => console.log(`password_min_length: ${c.password_min_length}\nmailer_autoconfirm (confirmation off): ${c.mailer_autoconfirm}\nsite_url: ${c.site_url}`);

const now = await management("/config/auth");
show(now);
if (process.argv.includes("--apply") && !(now.password_min_length >= MIN)) {
  const after = await management("/config/auth", { method: "PATCH", body: JSON.stringify({ password_min_length: MIN }) });
  console.log("\nUpdated:");
  show(after);
}
