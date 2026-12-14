// Screenshots every screen at phone and laptop size. Needs a running server.
// Usage: npm run shots -- [name ...]
import { chromium } from "playwright";
import { signIn } from "./sign-in.mjs";

const base = process.env.BASE_URL ?? "http://localhost:3000";
const pages = {
  landing: "/",
  "sign-up": "/sign-up",
  "sign-in": "/sign-in",
  "invite-invalid": "/invite/not-a-real-token",
  dashboard: "/dashboard",
  board: "/board",
  orders: "/orders",
  order: ["/orders"], // a list: the first record on it is opened
  invoice: "/orders/ro-1045/invoice",
  approval: "/a/sample-9Qk2vXr7LmTd4HcNpA8sWfE1uYbJ6gZo",
  customers: "/customers",
  customer: ["/customers"],
  vehicle: ["/customers", "/customers/", "/vehicles/"],
  appointments: "/appointments",
  inventory: "/inventory",
  reports: "/reports",
  settings: "/settings",
  design: "/design",
};
const sizes = { phone: { width: 390, height: 844 }, laptop: { width: 1440, height: 900 } };
const only = process.argv.slice(2);

const browser = await chromium.launch();
for (const [device, viewport] of Object.entries(sizes)) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: device === "phone" ? 2 : 1 });
  const signedIn = await signIn(context, base);
  const page = await context.newPage();
  const problems = [];
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  page.on("pageerror", (e) => problems.push(e.message));
  for (let [name, path] of Object.entries(pages)) {
    if (only.length && !only.includes(name)) continue;
    problems.length = 0;
    if (Array.isArray(path)) {
      // Record ids differ in every shop, so follow the links.
      const [list, ...hops] = path;
      path = list;
      if (signedIn) {
        for (const prefix of hops.length ? hops : [`${list}/`]) {
          await page.goto(base + path, { waitUntil: "networkidle" });
          const link = page.locator(`main a[href^="${prefix}"]:visible`).first();
          if (!(await link.count())) break;
          path = await link.getAttribute("href");
        }
      }
    }
    const open = /^\/($|sign-|invite\/|a\/|design)/.test(path);
    if (!open && !signedIn) {
      console.log(name, device, "skipped: set SHOT_EMAIL and SHOT_PASSWORD");
      continue;
    }
    const response = await page.goto(base + path, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    // Grow the viewport instead of stitching, so fixed bars sit where a user sees them.
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.setViewportSize({ width: viewport.width, height: Math.max(height, viewport.height) });
    await page.screenshot({ path: `screenshots/${name}-${device}.png` });
    await page.setViewportSize(viewport);
    console.log(name, device, response.status(), overflow > 0 ? `OVERFLOW ${overflow}px` : "", problems.join(" | ").slice(0, 300));
  }
  await context.close();
}
await browser.close();
