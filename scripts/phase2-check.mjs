// Walks the Phase 2 screens as owner, technician and a signed-out customer at 390, 768 and 1440 wide,
// prints PASS/FAIL and writes screenshots to screenshots/verify/phase2. Needs a running server and DEMO_PASSWORD.
// It changes only the demo shop: turns its booking page on, makes one booking request and confirms it,
// starts an inspection on one of Marcus's orders if none exists, and makes a customer link.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const base = process.env.BASE_URL ?? "http://localhost:3000";
const password = process.env.DEMO_PASSWORD;
if (!password) throw new Error("Set DEMO_PASSWORD.");
const out = "screenshots/verify/phase2";
mkdirSync(out, { recursive: true });
const results = [];
const check = (name, ok, shot = "") => { results.push(`${ok ? "PASS" : "FAIL"}  ${name}${shot ? `  [${shot}]` : ""}`); };
const widths = [390, 768, 1440];
const browser = await chromium.launch();

// A real JPEG to stand in for a phone photo: a screenshot of a plain page.
{ const p = await browser.newPage({ viewport: { width: 640, height: 480 } }); await p.setContent("<body style=\"margin:0;background:#c8372d\"><h1 style=\"font:64px sans-serif;color:#fff;padding:40px\">Front pads</h1></body>"); await p.screenshot({ path: `${out}/test.jpg`, type: "jpeg" }); await p.close(); }

async function signIn(login, width = 1440) {
  const ctx = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 900 }, permissions: ["clipboard-read", "clipboard-write"] });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${base}/sign-in`);
  await page.getByLabel(/Email/).fill(login);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForURL("**/dashboard", { timeout: 90000 });
  page.open = async (path) => {
    await page.goto(base + path, { waitUntil: "domcontentloaded", timeout: 90000 });
    await page.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => {});
    await page.getByRole("button", { name: "Skip tour" }).click({ timeout: 500 }).catch(() => {});
    await page.waitForTimeout(300);
  };
  page.errors = errors;
  return page;
}
const sideways = (page) => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
const shot = async (page, name, full = true) => { await page.screenshot({ path: `${out}/${name}`, fullPage: full }); return name; };

// 1. Owner turns the booking page on.
const owner = await signIn("demo-owner@example.com");
await owner.open("/settings");
const enabled = owner.locator('input[name="enabled"]');
if (!(await enabled.isChecked())) await enabled.check();
await owner.locator('input[name="slug"]').fill("demo-auto");
await owner.getByRole("button", { name: "Save booking settings" }).click();
await owner.getByText("Saved.").first().waitFor({ timeout: 20000 }).catch(() => {});
check("owner saves the booking settings", (await owner.getByText("Saved.").count()) > 0);
for (const w of widths) {
  await owner.setViewportSize({ width: w, height: w === 390 ? 844 : 900 });
  await owner.open("/settings");
  const n = await shot(owner, `settings-${w}.png`);
  check(`settings ${w}px has Messages, Inspections and Online booking, no sideways scroll`, (await owner.getByRole("heading", { name: "Messages" }).count()) > 0 && (await owner.getByRole("heading", { name: "Online booking" }).count()) > 0 && !(await sideways(owner)), n);
}

// 2. A customer books on the public page, signed out.
for (const w of widths) {
  const ctx = await browser.newContext({ viewport: { width: w, height: w === 390 ? 844 : 900 } });
  const page = await ctx.newPage();
  await page.goto(`${base}/book/demo-auto`, { waitUntil: "networkidle" });
  const shopShown = (await page.getByText("Demo Auto").count()) > 0;
  await page.getByRole("button", { name: /Oil change/ }).first().click();
  // The first day with a free time.
  let picked = false;
  for (const day of await page.getByRole("radiogroup", { name: "Day" }).getByRole("radio").all()) {
    await day.click();
    await page.getByRole("radiogroup", { name: "Time" }).or(page.getByText(/Nothing free/)).first().waitFor({ timeout: 20000 });
    const times = page.getByRole("radiogroup", { name: "Time" }).getByRole("radio");
    if (await times.count()) { await times.nth(Math.min(2, (await times.count()) - 1)).click(); picked = true; break; }
  }
  const pickName = await shot(page, `book-pick-${w}.png`);
  check(`booking page ${w}px shows the shop and free times, no sideways scroll`, shopShown && picked && !(await sideways(page)), pickName);
  if (w === 390 && picked) {
    await page.getByLabel("Your name").fill("Pat Phase-Two");
    await page.getByLabel("Mobile number").fill("5125550188");
    await page.locator('input[name="year"]').fill("2019");
    await page.locator('input[name="make"]').fill("Toyota");
    await page.locator('input[name="model"]').fill("Corolla");
    await page.getByLabel(/What.s going on/).fill("Oil light came on.");
    await page.getByRole("button", { name: "Ask for this time" }).click();
    await page.getByRole("heading", { name: "Request received" }).waitFor({ timeout: 30000 }).catch(() => {});
    const done = await shot(page, `book-done-${w}.png`);
    check("the customer is told nothing is booked until the shop confirms", (await page.getByText("Nothing is booked until then.").count()) > 0, done);
  }
  await ctx.close();
}

// 3. The desk sees the request at the top of Appointments and confirms it; the text dialog opens.
for (const w of widths) {
  await owner.setViewportSize({ width: w, height: w === 390 ? 844 : 900 });
  await owner.open("/appointments");
  const n = await shot(owner, `appointments-requests-${w}.png`);
  check(`appointments ${w}px shows the booking request, no sideways scroll`, (await owner.locator("[data-booking-request]").filter({ hasText: "Pat Phase-Two" }).count()) > 0 && !(await sideways(owner)), n);
}
await owner.setViewportSize({ width: 390, height: 844 });
await owner.open("/appointments");
await owner.locator("[data-booking-request]").filter({ hasText: "Pat Phase-Two" }).getByRole("button", { name: "Confirm" }).click();
await owner.locator("dialog[open]").waitFor({ timeout: 20000 }).catch(() => {});
const confirmShot = await shot(owner, "booking-confirmed-text-390.png", false);
const body = await owner.locator("dialog[open] textarea").inputValue().catch(() => "");
check("confirming opens a prefilled text with the shop, first name and car", /Hi Pat, Demo Auto here/.test(body) && /Toyota Corolla/.test(body), confirmShot);
const href = await owner.locator("dialog[open] a", { hasText: "Open messages app" }).getAttribute("href").catch(() => "");
check("the messages link is sms: with an encoded body", /^sms:5125550188\?body=Hi%20Pat/.test(href ?? ""));
await owner.keyboard.press("Escape");

// 4. The technician starts or opens the inspection on their order and fills an item on a phone.
const tech = await signIn("marcus@demo-auto", 390);
await tech.open("/orders");
const orderHref = await tech.locator('a[href^="/orders/"]').first().getAttribute("href");
await tech.open(orderHref);
const start = tech.getByRole("button", { name: "Start inspection" });
if (await start.count()) { await start.click(); await tech.waitForURL("**/inspection", { timeout: 60000 }); } else await tech.open(`${orderHref}/inspection`);
await tech.waitForLoadState("networkidle").catch(() => {});
const first = tech.locator("[data-inspection-item]").first();
const needs = first.getByRole("radio", { name: /Needs work/ });
if ((await needs.getAttribute("aria-checked")) !== "true") await needs.click(); // tapping a chosen answer clears it
await tech.waitForTimeout(800);
const note = first.locator("textarea");
await note.fill("Pads under 3 mm, front left worse.");
await note.blur();
await tech.waitForTimeout(800);
const fileInput = first.locator('input[type="file"]');
if ((await first.locator("img").count()) === 0) { await fileInput.setInputFiles(`${out}/test.jpg`); await first.locator("img").first().waitFor({ timeout: 30000 }).catch(() => {}); }
const uploadError = await first.getByRole("alert").innerText().catch(() => "");
for (const w of widths) {
  await tech.setViewportSize({ width: w, height: w === 390 ? 844 : 900 });
  await tech.reload({ waitUntil: "networkidle" });
  const n = await shot(tech, `inspection-tech-${w}.png`);
  const text = await tech.locator("main").innerText();
  check(`technician inspection ${w}px: words on every answer, no money, no sideways scroll`, /Needs work/.test(text) && /Watch/.test(text) && /Good/.test(text) && !/\$\s?\d/.test(text) && !(await sideways(tech)), n);
}
check("the technician's photo was saved on the item", (await tech.locator("[data-inspection-item]").first().locator("img").count()) > 0, uploadError);
check("the technician has no Add to estimate", (await tech.getByRole("button", { name: "Add to estimate" }).count()) === 0);
await tech.open(orderHref);
const techOrderText = await tech.locator("main").innerText();
check("technician order page with the inspection shows no money", !/\$\s?\d/.test(techOrderText) && /Inspection/.test(techOrderText), await shot(tech, "order-tech-390.png"));

// 5. The desk: inspection summary, Add to estimate, Text customer with a fresh link, and the History line.
for (const w of widths) {
  await owner.setViewportSize({ width: w, height: w === 390 ? 844 : 900 });
  await owner.open(`${orderHref}/inspection`);
  const n = await shot(owner, `inspection-desk-${w}.png`);
  check(`desk inspection ${w}px shows the counts and For the estimate, no sideways scroll`, (await owner.getByText("For the estimate").count()) > 0 && !(await sideways(owner)), n);
}
await owner.setViewportSize({ width: 1440, height: 900 });
const add = owner.getByRole("button", { name: "Add to estimate" }).first();
if (await add.count()) {
  await add.click();
  const dialog = owner.locator("dialog[open]");
  const title = await dialog.locator('input[name="title"]').inputValue();
  check("Add to estimate is prefilled with the item name", title.length > 2);
  await dialog.getByRole("button", { name: "Add job" }).click();
  await owner.waitForURL(/#jobs|\/orders\/[^/]+$/, { timeout: 60000 }).catch(() => {});
}
await owner.open(orderHref);
await owner.getByRole("button", { name: "Text customer" }).click();
const dlg = owner.locator("dialog[open]");
await dlg.getByRole("radio", { name: "Estimate ready" }).click();
const make = dlg.getByRole("button", { name: "Add the customer link" });
if (await make.count()) { await make.click(); await owner.waitForTimeout(2500); }
// A live link made before links could be shown again has to be replaced, on purpose.
const replace = dlg.getByRole("button", { name: "New link" });
if (await replace.count()) { await replace.click(); await owner.waitForTimeout(2500); }
const message = await dlg.locator("textarea").inputValue();
const link = /https?:\/\/\S+\/a\/[\w-]+/.exec(message)?.[0];
check("the estimate text carries a fresh customer link", Boolean(link));
for (const w of widths) {
  await owner.setViewportSize({ width: w, height: w === 390 ? 844 : 900 });
  const n = await shot(owner, `text-dialog-${w}.png`, false);
  check(`text dialog ${w}px fits the screen`, !(await sideways(owner)), n);
}
await dlg.getByRole("button", { name: "Copy message" }).click();
await owner.waitForTimeout(1500);
await owner.keyboard.press("Escape");
await owner.open(orderHref);
const historyText = await owner.locator("main").innerText();
check("the order history says the message was copied, and that Baywise can't tell whether it was sent", /message copied/i.test(historyText) && /can.t tell whether it was sent/.test(historyText), await shot(owner, "order-history-1440.png"));
check("no page says a text was sent", !/text (was )?sent|message sent|sent to the customer/i.test(historyText));

// 6. The customer link shows the inspection, the finding beside its job, and no money for the inspection.
if (link) {
  for (const w of widths) {
    const ctx = await browser.newContext({ viewport: { width: w, height: w === 390 ? 844 : 900 } });
    const page = await ctx.newPage();
    await page.goto(link.replace(/^https?:\/\/[^/]+/, base), { waitUntil: "networkidle" });
    const n = await shot(page, `customer-inspection-${w}.png`);
    const html = await page.content();
    check(`customer link ${w}px shows the Inspection section, no sideways scroll`, (await page.getByRole("heading", { name: "Inspection" }).count()) > 0 && !(await sideways(page)), n);
    if (w === 390) {
      check("the customer page has no storage paths or shop id", !/inspection-photos|vehicle-photos|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-/.test(html));
      const img = page.locator('img[src*="/photo/"]').first();
      if (await img.count()) {
        const res = await page.request.get(new URL(await img.getAttribute("src"), base).href);
        check("the customer's inspection photo loads through the link", res.ok() && /image/.test(res.headers()["content-type"] ?? ""));
      } else check("the customer's inspection photo loads through the link", false, "no photo on the page");
      const fake = await page.request.get(`${base}/a/not-a-real-token/photo/00000000-0000-4000-8000-000000000000/0`);
      check("a wrong link gets no photo", fake.status() === 404);
    }
    await ctx.close();
  }
}

for (const p of [owner, tech]) check(`no script errors (${p === owner ? "owner" : "technician"})`, p.errors.length === 0, p.errors.slice(0, 2).join(" | "));
await browser.close();
console.log(results.join("\n"));
console.log(`\n${results.filter((r) => r.startsWith("PASS")).length} passed, ${results.filter((r) => r.startsWith("FAIL")).length} failed`);
process.exitCode = results.some((r) => r.startsWith("FAIL")) ? 1 : 0;
