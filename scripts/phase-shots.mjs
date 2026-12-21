// Screenshots the demo shop at 390, 768 and 1440 wide. Usage: node scripts/phase-shots.mjs <label>
// Needs a running server (BASE_URL) and SHOT_EMAIL / SHOT_PASSWORD for the demo owner (see npm run seed:demo).
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { sql } from "./sb.mjs";
import { signIn } from "./sign-in.mjs";

const label = process.argv[2] ?? "now";
const base = process.env.BASE_URL ?? "http://localhost:3200";
const out = `screenshots/phase1/${label}`;
mkdirSync(out, { recursive: true });
const sizes = [390, 768, 1440];

// A fresh customer link for the order that is waiting on approval.
const [{ id: ownerId }] = await sql("select id from auth.users where email = 'demo-owner@example.com'");
const [{ token }] = await sql(`begin; set local role authenticated; select set_config('request.jwt.claims', '{"sub":"${ownerId}","role":"authenticated"}', true); select public.create_approval_link((select o.id from public.repair_orders o join public.shops s on s.id = o.shop_id where s.name = 'Demo Auto' and o.number = 1002)) as token; commit;`);

const ids = Object.fromEntries((await sql("select o.number, o.id from public.repair_orders o join public.shops s on s.id = o.shop_id where s.name = 'Demo Auto'")).map((r) => [r.number, r.id]));
const orderPath = (n) => `/orders/${ids[n]}`;

const browser = await chromium.launch();
for (const width of sizes) {
  const context = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : width === 768 ? 1024 : 900 } });
  await context.addInitScript(() => localStorage.setItem("baywise-tour-day", new Date().toISOString().slice(0, 10)));
  await signIn(context, base);
  const page = await context.newPage();
  const shot = async (name, path) => {
    await page.goto(base + path, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Skip tour" }).click({ timeout: 700 }).catch(() => {});
    await page.screenshot({ path: `${out}/${name}-${width}.png`, fullPage: true });
  };
  await shot("today", "/dashboard");
  await shot("board", "/board");
  await shot("orders", "/orders");
  const o2 = orderPath(1002), o7 = orderPath(1007), o13 = orderPath(1013);
  await shot("order-estimate", o2);
  await shot("order-invoiced", o7);
  await shot("invoice-draft", `${o7}/invoice`);
  await shot("invoice-supplement", `${o13}/invoice?n=2008`);
  await shot("customers", "/customers");
  await shot("appointments", "/appointments");
  await shot("inventory", "/inventory");
  await shot("reports", "/reports");
  await shot("settings", "/settings");
  const anon = await browser.newContext({ viewport: { width, height: 900 } });
  const p = await anon.newPage();
  await p.goto(`${base}/a/${token}`, { waitUntil: "networkidle" });
  await p.screenshot({ path: `${out}/customer-link-${width}.png`, fullPage: true });
  await anon.close();
  await context.close();
}
await browser.close();
console.log("Saved to", out);
