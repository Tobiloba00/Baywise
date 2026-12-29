// Captures the real app for the landing page. Needs a running server.
import { chromium } from "playwright";
import { sql } from "./sb.mjs";
import { signIn } from "./sign-in.mjs";

const base = process.env.BASE_URL ?? "http://localhost:3000";
const laptop = { width: 1280, height: 800 };
const phone = { width: 390, height: 760 };
// Real screens from the demo shop (npm run seed:demo), signed in as its owner.
const [{ id: ownerId }] = await sql("select id from auth.users where email = 'demo-owner@example.com'");
const [{ token }] = await sql(`begin; set local role authenticated; select set_config('request.jwt.claims', '{"sub":"${ownerId}","role":"authenticated"}', true); select public.create_approval_link((select o.id from public.repair_orders o join public.shops s on s.id = o.shop_id where s.name = 'Demo Auto' and o.number = 1002)) as token; commit;`);
const [{ id: invoiced }] = await sql("select o.id from public.repair_orders o join public.shops s on s.id = o.shop_id where s.name = 'Demo Auto' and o.number = 1007");
const shots = [
  ["today", "/dashboard", laptop],
  ["today-phone", "/dashboard", phone],
  ["approval", `/a/${token}`, phone],
  ["board", "/board", { width: 1440, height: 640 }],
  ["board-phone", "/board", phone],
  ["invoice", `/orders/${invoiced}/invoice`, laptop],
  ["invoice-phone", `/orders/${invoiced}/invoice`, phone],
];

const browser = await chromium.launch();
for (const [name, path, viewport] of shots) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 2 });
  // Without an account the app screens redirect, which would overwrite good images.
  if (!(await signIn(context, base))) throw new Error("Set SHOT_EMAIL and SHOT_PASSWORD for a sample shop account.");
  const page = await context.newPage();
  await page.addInitScript(() => localStorage.setItem("baywise-tour-day", new Date().toISOString().slice(0, 10)));
  await page.goto(base + path, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Skip tour" }).click({ timeout: 700 }).catch(() => {});
  // Leave out the sample-data banner and the development badge.
  await page.addStyleTag({ content: "main > p.no-print, nextjs-portal { display: none }" });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `public/shots/${name}.png` });
  await context.close();
}
await browser.close();
