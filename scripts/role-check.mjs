// Signs in as owner, service writer and technician at 390, 768 and 1440 wide, opens every screen,
// checks what each role may see, saves a screenshot of each, and prints one PASS/FAIL list.
// Needs a running server (BASE_URL) and the demo shop (npm run seed:demo). Password from DEMO_PASSWORD.
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";

const base = process.env.BASE_URL ?? "http://localhost:3000";
const password = process.env.DEMO_PASSWORD;
if (!password) throw new Error("Set DEMO_PASSWORD to the demo shop's password.");
const out = "screenshots/verify";
mkdirSync(out, { recursive: true });
const results = [];
const check = (name, ok, shot = "") => results.push(`${ok ? "PASS" : "FAIL"}  ${name}${shot ? `  [${shot}]` : ""}`);

const roles = [
  { role: "owner", login: "demo-owner@example.com", allowed: ["/dashboard", "/board", "/orders", "/customers", "/appointments", "/due", "/inventory", "/reports", "/settings", "/profile"], denied: [] },
  { role: "writer", login: "jordan@demo-auto", allowed: ["/dashboard", "/board", "/orders", "/customers", "/appointments", "/due", "/inventory", "/profile"], denied: ["/reports", "/settings"] },
  { role: "technician", login: "marcus@demo-auto", allowed: ["/dashboard", "/board", "/orders", "/profile"], denied: ["/reports", "/settings"], deskOnly: ["/customers", "/appointments", "/due", "/inventory"] },
];
const browser = await chromium.launch();
for (const { role, login, allowed, denied, deskOnly = [] } of roles) {
  for (const width of [390, 768, 1440]) {
    const ctx = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : width === 768 ? 1024 : 900 } });
    await ctx.addInitScript(() => localStorage.setItem("baywise-tour-day", new Date().toISOString().slice(0, 10)));
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`${base}/sign-in`);
    await page.getByLabel(/Email/).fill(login);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: /sign in/i }).click();
    await page.waitForURL("**/dashboard", { timeout: 90000 });
    const open = async (path) => {
      await page.goto(base + path, { waitUntil: "domcontentloaded", timeout: 90000 });
      await page.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => {});
      await page.getByRole("button", { name: "Skip tour" }).click({ timeout: 500 }).catch(() => {});
      await page.waitForTimeout(400);
    };
    for (const path of allowed) {
      await open(path);
      const name = `${role}-${path.slice(1)}-${width}.png`;
      await page.screenshot({ path: `${out}/${name}`, fullPage: true });
      const body = await page.locator("body").innerText();
      const broken = /This page didn.t load|Something went wrong|could not be found/i.test(body);
      const sideways = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      check(`${role} ${width}px ${path} opens with no error and no sideways scroll`, !broken && !sideways && page.url().includes(path), name);
    }
    for (const path of denied) {
      await open(path);
      check(`${role} ${width}px ${path} is refused (sent back to Today)`, page.url().endsWith("/dashboard"));
    }
    for (const path of deskOnly) {
      await open(path);
      const body = await page.locator("main").innerText();
      check(`${role} ${width}px ${path} shows no front desk data`, /handled by the front desk/i.test(body) || page.url().endsWith("/dashboard"));
    }
    if (role === "technician") {
      // No money anywhere on the technician's screens: board, orders, an order, its car's file.
      await open("/orders");
      const href = await page.locator('a[href^="/orders/"]').first().getAttribute("href").catch(() => null);
      const pages = ["/board", "/orders", "/dashboard", ...(href ? [href] : [])];
      for (const path of pages) {
        await open(path);
        const text = await page.locator("main").innerText();
        check(`technician ${width}px ${path} shows no dollar amounts`, !/\$\s?\d/.test(text));
      }
      // The technician sees each line of approved work, its description and quantity, and never a price or total.
      await open("/orders");
      const links = await page.locator('a[href^="/orders/"]').evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute("href")))].slice(0, 8)).catch(() => []);
      let lined = null;
      for (const link of links) {
        await open(link);
        if ((await page.locator("[data-work-line]").count()) > 0) { lined = link; break; }
      }
      if (lined) {
        const rows = await page.locator("[data-work-line]").allInnerTexts();
        const name = `technician-lines-${width}.png`;
        await page.locator("[data-work-line]").first().scrollIntoViewIfNeeded();
        await page.screenshot({ path: `${out}/${name}` });
        check(`technician ${width}px sees ${rows.length} work lines with description and quantity, no price or total`, rows.every((r) => /[a-z]{3}/i.test(r) && /\d/.test(r) && !/\$|total/i.test(r)), name);
      } else check(`technician ${width}px sees work lines on an approved job`, false, "no order with work lines found");
      if (href) {
        await open(href);
        const name = `technician-order-${width}.png`;
        await page.screenshot({ path: `${out}/${name}`, fullPage: true });
        const veh = await page.locator('a[href^="/vehicles/"]').first().getAttribute("href").catch(() => null);
        if (veh) { await open(veh); const t = await page.locator("main").innerText(); check(`technician ${width}px car file shows no dollar amounts`, !/\$\s?\d/.test(t), name); }
      }
    }
    if (role !== "technician") {
      await open("/orders");
      const href = await page.locator('a[href^="/orders/"]').first().getAttribute("href");
      await open(href);
      const name = `${role}-order-${width}.png`;
      await page.screenshot({ path: `${out}/${name}`, fullPage: true });
      check(`${role} ${width}px order shows prices and profit`, /\$\s?\d/.test(await page.locator("main").innerText()) && (await page.getByText("Profit").count()) > 0, name);
      const veh = await page.locator('a[href^="/vehicles/"]').first().getAttribute("href");
      await open(veh);
      const vname = `${role}-vehicle-${width}.png`;
      await page.screenshot({ path: `${out}/${vname}`, fullPage: true });
      check(`${role} ${width}px car file has a photo credit`, (await page.getByText(/Photo: |Photo via Wikimedia/).count()) > 0, vname);
    }
    check(`${role} ${width}px no script errors`, errors.length === 0, errors.slice(0, 2).join(" | "));
    await ctx.close();
  }
}
await browser.close();
console.log(results.join("\n"));
console.log(`\n${results.filter((r) => r.startsWith("PASS")).length} passed, ${results.filter((r) => r.startsWith("FAIL")).length} failed`);
