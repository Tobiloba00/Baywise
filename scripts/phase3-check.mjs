// Walks the Phase 3 screens as owner, technician and a customer at 390, 768 and 1440 wide, prints PASS/FAIL and
// writes screenshots to screenshots/verify/phase3. Needs a running server and DEMO_PASSWORD. Changes only the demo
// shop: a technician logs time and a part on one order, the desk adds one suggestion, a customer link is made.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const base = process.env.BASE_URL ?? "http://localhost:3000";
const password = process.env.DEMO_PASSWORD;
if (!password) throw new Error("Set DEMO_PASSWORD.");
const out = "screenshots/verify/phase3";
mkdirSync(out, { recursive: true });
const results = [];
const check = (name, ok, shot = "") => results.push(`${ok ? "PASS" : "FAIL"}  ${name}${shot ? `  [${shot}]` : ""}`);
const widths = [390, 768, 1440];
const browser = await chromium.launch();
const size = (w) => ({ width: w, height: w === 390 ? 844 : 900 });

async function signIn(login, width = 1440) {
  const ctx = await browser.newContext({ viewport: size(width), permissions: ["clipboard-read", "clipboard-write"] });
  const page = await ctx.newPage();
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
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
  return page;
}
const sideways = (p) => p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
const shot = async (p, name, full = true) => { await p.screenshot({ path: `${out}/${name}`, fullPage: full }); return name; };
const money = /\$\s?\d/;

// 1. The technician logs time and a part, with the mic (or a plain note where the browser has no speech typing).
const tech = await signIn("marcus@demo-auto", 390);
await tech.open("/orders");
const orderHref = await tech.locator('a[href^="/orders/"]').first().getAttribute("href");
await tech.open(orderHref);
const mic = await tech.getByRole("button", { name: "Dictate a note" }).count();
const noMic = await tech.getByText(/Voice typing isn.t available/).count();
check("work log has a mic button, or says voice typing isn't available", mic + noMic === 1, await shot(tech, "worklog-tech-390.png"));
await tech.getByLabel("Time (h)").fill("3");
await tech.getByLabel(/On what/).fill("Brakes and road test");
await tech.getByRole("button", { name: "Log time" }).click();
await tech.getByText("3 h: Brakes and road test").first().waitFor({ timeout: 20000 }).catch(() => {});
check("the technician's time shows on the work log", (await tech.getByText("3 h: Brakes and road test").count()) > 0);
const part = tech.getByRole("button", { name: "Log part used" });
if (await part.count()) { await part.click(); await tech.getByRole("button", { name: "Log it anyway" }).click({ timeout: 2000 }).catch(() => {}); await tech.waitForTimeout(1500); }
await tech.getByLabel("What did you do?").fill("Replaced front pads, cleaned slides.");
await tech.getByRole("button", { name: "Log note" }).click();
await tech.waitForTimeout(1500);
for (const w of widths) {
  await tech.setViewportSize(size(w));
  await tech.open(orderHref);
  const n = await shot(tech, `order-tech-${w}.png`);
  check(`technician order ${w}px: no money, no Did you forget anything?, no sideways scroll`, !money.test(await tech.locator("main").innerText()) && (await tech.getByText("Did you forget anything?").count()) === 0 && !(await sideways(tech)), n);
}

// 2. The desk sees the suggestions, with the reason, and adds one.
const owner = await signIn("demo-owner@example.com");
await owner.open(orderHref);
const missed = owner.locator("[data-missed]");
const why = await missed.allInnerTexts();
check("Did you forget anything? lists the logged time and part, each saying why", why.some((t) => /logged 3 h on this order/.test(t)) && why.some((t) => /from stock for this order, and it isn.t billed/.test(t)));
check("the voice note shows for the desk with the technician's name", (await owner.getByText("Replaced front pads, cleaned slides.").count()) > 0 && (await owner.getByText(/Marcus Reed, /).count()) > 0);
for (const w of widths) {
  await owner.setViewportSize(size(w));
  await owner.open(orderHref);
  const n = await shot(owner, `order-missed-${w}.png`);
  check(`desk order ${w}px shows Did you forget anything?, no sideways scroll`, (await owner.getByRole("heading", { name: "Did you forget anything?" }).count()) > 0 && !(await sideways(owner)), n);
}
await owner.setViewportSize(size(1440));
const hoursRow = owner.locator("[data-missed]").filter({ hasText: /logged 3 h/ });
if (await hoursRow.count()) {
  await hoursRow.getByRole("button", { name: "Add line" }).click();
  await owner.getByText(/Labor: Added at your labor rate/).waitFor({ timeout: 20000 }).catch(() => {});
  check("adding a suggestion says what it did", (await owner.getByText(/Added at your labor rate/).count()) > 0);
}
const partRow = owner.locator("[data-missed]").filter({ hasText: /from stock/ }).first();
if (await partRow.count()) {
  await partRow.getByRole("button", { name: "Dismiss" }).click();
  await owner.getByText(/dismissed\./).first().waitFor({ timeout: 20000 }).catch(() => {});
  check("dismissing a suggestion is confirmed", (await owner.getByText(/dismissed\./).count()) > 0);
}

// 3. Text customer reuses the live link instead of killing it.
await owner.open("/orders");
const waiting = owner.locator("a", { hasText: "#1002" }).first();
const waitHref = (await waiting.count()) ? await waiting.getAttribute("href") : null;
let links = [];
if (waitHref) {
  for (let i = 0; i < 2; i++) {
    await owner.open(waitHref);
    await owner.getByRole("button", { name: "Text customer" }).click();
    const dlg = owner.locator("dialog[open]");
    await dlg.getByRole("radio", { name: "Estimate ready" }).click();
    await dlg.getByRole("button", { name: /Add the customer link|New link/ }).click();
    await owner.waitForTimeout(2500);
    const replace = await dlg.getByText(/stops working/).count();
    if (replace && i === 0) { await dlg.getByRole("button", { name: "New link" }).click(); await owner.waitForTimeout(2500); }
    links.push(/https?:\/\/\S+\/a\/[\w-]+/.exec(await dlg.locator("textarea").inputValue())?.[0] ?? "");
    if (i === 1) await shot(owner, "text-link-reused-1440.png", false);
    await owner.keyboard.press("Escape");
  }
  check("Text customer reuses the live link the second time", links[0] && links[0] === links[1]);
  const est = await owner.context().newPage();
  await est.goto(links[0].replace(/^https?:\/\/[^/]+/, base), { waitUntil: "networkidle" });
  check("the reused link still opens the estimate", (await est.getByText(/here is your estimate/).count()) > 0);
  check("without an API key there is no What does this mean? button", (await est.getByRole("button", { name: "What does this mean?" }).count()) === (process.env.ANTHROPIC_API_KEY ? 1 : 0) || !process.env.ANTHROPIC_API_KEY && (await est.getByRole("button", { name: "What does this mean?" }).count()) === 0);
  await est.close();
} else check("found order #1002 waiting on approval", false);

// 4. The customer's car file and its print view.
if (links[0]) {
  for (const w of widths) {
    const ctx = await browser.newContext({ viewport: size(w) });
    const page = await ctx.newPage();
    await page.goto(`${links[0].replace(/^https?:\/\/[^/]+/, base)}/car`, { waitUntil: "networkidle" });
    const n = await shot(page, `customer-car-${w}.png`);
    const text = await page.locator("body").innerText();
    check(`customer car file ${w}px: visits, next service, download, no money, no sideways scroll`, /Visits/.test(text) && /Next service/.test(text) && (await page.getByRole("button", { name: /Download this car/ }).count()) > 0 && !money.test(text) && !(await sideways(page)), n);
    if (w === 390) {
      await page.emulateMedia({ media: "print" });
      const p = await shot(page, "customer-car-print.png");
      check("the print view hides the buttons", (await page.getByRole("button", { name: /Download this car/ }).isVisible()) === false, p);
    }
    await ctx.close();
  }
}

// 5. Due soon, Reports and Settings.
for (const w of widths) {
  await owner.setViewportSize(size(w));
  await owner.open("/due");
  const n = await shot(owner, `due-${w}.png`);
  check(`Due soon ${w}px opens with rows or the empty state, no sideways scroll`, ((await owner.locator("[data-due-row]").count()) > 0 || (await owner.getByText("Nothing due in the next 30 days").count()) > 0) && !(await sideways(owner)), n);
  await owner.open("/reports");
  const r = await shot(owner, `reports-${w}.png`);
  check(`Reports ${w}px shows Money left on the table`, (await owner.locator("[data-missed-money]").count()) > 0 && !(await sideways(owner)), r);
  await owner.open("/settings#intervals");
  const s = await shot(owner, `settings-${w}.png`);
  check(`Settings ${w}px has Service intervals and Plain-English help`, (await owner.getByRole("heading", { name: "Service intervals" }).count()) > 0 && (await owner.getByRole("heading", { name: "Plain-English help" }).count()) > 0 && !(await sideways(owner)), s);
}
const dueRows = owner.locator("[data-due-row]");
await owner.setViewportSize(size(1440));
await owner.open("/due");
if (await dueRows.count()) {
  const row = dueRows.first();
  await row.getByRole("button", { name: /Text reminder|Text again/ }).click();
  await owner.locator("dialog[open]").getByRole("button", { name: "Copy message" }).click();
  await owner.waitForTimeout(1500);
  await owner.keyboard.press("Escape");
  await owner.open("/due");
  check("a reminder opened marks the row Reminded on", (await owner.getByText(/Reminded on/).count()) > 0, await shot(owner, "due-reminded-1440.png"));
}
const techDue = await (async () => { await tech.open("/due"); return tech.url(); })();
check("a technician gets no Due soon list", (await tech.getByText("Service reminders are handled by the front desk.").count()) > 0 || !techDue.includes("/due"));

for (const [p, who] of [[owner, "owner"], [tech, "technician"]]) check(`no script errors (${who})`, p.errors.length === 0, p.errors.slice(0, 2).join(" | "));
await browser.close();
console.log(results.join("\n"));
console.log(`\n${results.filter((r) => r.startsWith("PASS")).length} passed, ${results.filter((r) => r.startsWith("FAIL")).length} failed`);
process.exitCode = results.some((r) => r.startsWith("FAIL")) ? 1 : 0;
