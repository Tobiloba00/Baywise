// Looks for the layout faults the UI rules in DESIGN.md forbid, on every signed-in screen, at laptop and phone width.
// Needs a running server and SHOT_EMAIL / SHOT_PASSWORD. Usage: node scripts/check-layout.mjs [--shots dir]
import { chromium } from "playwright";
import { signIn } from "./sign-in.mjs";

const base = process.env.BASE_URL ?? "http://localhost:3000";
const shots = process.argv.includes("--shots") ? process.argv[process.argv.indexOf("--shots") + 1] : null;
const sizes = { laptop: { width: 1440, height: 900 }, phone: { width: 390, height: 844 } };

// Runs inside the page. Returns a list of plain-language problems.
const audit = (laptop) => {
  const out = [];
  const name = (el) => `${el.tagName.toLowerCase()}${el.className && typeof el.className === "string" ? "." + el.className.split(" ")[0] : ""} "${(el.innerText || el.getAttribute("aria-label") || "").trim().slice(0, 40)}"`;
  const visible = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden";
  const lines = (el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    // Rects whose tops are within 6px of each other are one line (an icon and its text, a child span).
    const tops = [...range.getClientRects()].filter((r) => r.width > 0).map((r) => r.top).sort((x, y) => x - y);
    return tops.reduce((n, t, i) => (i === 0 || t - tops[i - 1] > 6 ? n + 1 : n), 0);
  };
  if (/This page didn.t load|Something went wrong|could not be found/i.test(document.body.innerText)) out.push("the screen shows an error or not-found message");
  if (document.documentElement.scrollWidth > window.innerWidth + 1) out.push(`page scrolls sideways (${document.documentElement.scrollWidth}px wide)`);
  // Short labels, buttons and headers must be one line on a laptop.
  if (laptop) {
    for (const el of document.querySelectorAll("button, .btn, th, label > span:first-child, legend, dt, [class*='badge'], .plate")) {
      if (!visible(el) || el.closest("[hidden], dialog:not([open])")) continue;
      const text = (el.innerText || "").trim();
      if (!text || text.length > 46 || el.querySelector(".block, div, p")) continue;
      if (lines(el) > 1) out.push(`wraps onto two lines: ${name(el)}`);
    }
    // A sentence inside a card that wraps by a word or two.
    for (const el of document.querySelectorAll("p, .text-sm")) {
      if (!visible(el) || el.children.length > 0 || el.closest("dialog:not([open])")) continue;
      const text = (el.innerText || "").trim();
      if (text.length < 20 || text.length > 90) continue;
      if (lines(el) === 2) {
        const last = el.getClientRects();
        const range = document.createRange();
        range.selectNodeContents(el);
        const rects = [...range.getClientRects()].filter((r) => r.width > 0);
        const bottom = rects.filter((r) => Math.round(r.top / 6) === Math.max(...rects.map((x) => Math.round(x.top / 6))));
        const width = bottom.reduce((s, r) => s + r.width, 0);
        if (width < el.getBoundingClientRect().width * 0.25 && last) out.push(`leaves a word or two alone on a second line: ${name(el)}`);
      }
    }
  }
  // Dropdowns: custom chevron and room for it.
  for (const el of document.querySelectorAll("select")) {
    if (!visible(el)) continue;
    const css = getComputedStyle(el);
    if (css.appearance !== "none" || parseFloat(css.paddingRight) < 32) out.push(`dropdown arrow too close to the edge: ${name(el)}`);
  }
  // Controls that stick out of their card.
  for (const el of document.querySelectorAll(".panel button, .panel .btn, .panel select, .panel input")) {
    if (!visible(el)) continue;
    const card = el.closest(".panel");
    const a = el.getBoundingClientRect();
    const b = card.getBoundingClientRect();
    if (a.right > b.right + 1 || a.left < b.left - 1) out.push(`sticks out of its card: ${name(el)}`);
  }
  // Touch targets on a phone.
  if (!laptop) {
    for (const el of document.querySelectorAll("button, .btn, select, input:not([type=checkbox]):not([type=radio]), textarea")) {
      if (!visible(el) || el.closest("dialog:not([open])")) continue;
      const r = el.getBoundingClientRect();
      if (r.height < 40 && !el.closest("label")) out.push(`touch target under 40px (${Math.round(r.height)}): ${name(el)}`);
    }
  }
  return [...new Set(out)];
};

const browser = await chromium.launch();
let failures = 0;
for (const [device, viewport] of Object.entries(sizes)) {
  const context = await browser.newContext({ viewport });
  if (!(await signIn(context, base))) throw new Error("Set SHOT_EMAIL and SHOT_PASSWORD.");
  await context.addInitScript(() => localStorage.setItem("baywise-tour-day", new Date().toISOString().slice(0, 10)));
  const page = await context.newPage();
  const visit = async (path, label = path) => {
    await page.goto(base + path, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Skip tour" }).click({ timeout: 800 }).catch(() => {});
    const problems = await page.evaluate(audit, device === "laptop");
    if (shots) await page.screenshot({ path: `${shots}/${label.replace(/\W+/g, "-")}-${device}.png`, fullPage: true });
    failures += problems.length;
    console.log(`${problems.length ? "FAIL" : "ok  "} ${device.padEnd(6)} ${label}`);
    for (const p of problems) console.log(`       - ${p}`);
  };
  const first = async (list, pattern) => {
    await page.goto(base + list, { waitUntil: "networkidle" });
    return page.locator(`a[href^="${pattern}"]`).evaluateAll((a) => a.map((x) => x.getAttribute("href")).find((h) => /\/[0-9a-f-]{36}$/.test(h)) ?? null);
  };
  for (const path of ["/dashboard", "/board", "/orders", "/customers", "/appointments", "/due", "/inventory", "/reports", "/settings", "/profile"]) await visit(path);
  const order = await first("/orders", "/orders/");
  if (order) { await visit(order); await visit(`${order}/invoice`); }
  // An inspection, on the first order that has one.
  await page.goto(base + "/orders", { waitUntil: "networkidle" });
  for (const href of (await page.locator('a[href^="/orders/"]').evaluateAll((a) => [...new Set(a.map((x) => x.getAttribute("href")))])).filter((h) => /\/[0-9a-f-]{36}$/.test(h)).slice(0, 10)) {
    await page.goto(base + href, { waitUntil: "networkidle" });
    if (await page.locator('a[href$="/inspection"]').count()) { await visit(`${href}/inspection`); break; }
  }
  // The public booking page (it must be switched on in Settings).
  await visit(`/book/${process.env.BOOK_SLUG ?? "demo-auto"}`);
  const customer = await first("/customers", "/customers/");
  if (customer) await visit(customer);
  const vehicle = customer && (await page.goto(base + customer), await page.locator('a[href^="/vehicles/"]').first().getAttribute("href").catch(() => null));
  if (vehicle) await visit(vehicle);
  await context.close();
}
await browser.close();
console.log(failures ? `\n${failures} problem(s).` : "\nNo layout problems found.");
process.exit(failures ? 1 : 0);
