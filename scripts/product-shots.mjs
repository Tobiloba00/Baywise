// Captures the real app for the landing page. Needs a running server.
import { chromium } from "playwright";
import { signIn } from "./sign-in.mjs";

const base = process.env.BASE_URL ?? "http://localhost:3000";
const laptop = { width: 1280, height: 800 };
const phone = { width: 390, height: 760 };
const shots = [
  ["today", "/dashboard", laptop],
  ["today-phone", "/dashboard", phone],
  ["order", "/orders/ro-1048", laptop],
  ["order-phone", "/orders/ro-1048", phone],
  ["approval", "/a/sample-9Qk2vXr7LmTd4HcNpA8sWfE1uYbJ6gZo", phone],
  ["board", "/board", { width: 1440, height: 640 }],
  ["board-phone", "/board", phone],
  ["invoice", "/orders/ro-1045/invoice", laptop],
  ["invoice-phone", "/orders/ro-1045/invoice", phone],
];

const browser = await chromium.launch();
for (const [name, path, viewport] of shots) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 2 });
  // Without an account the app screens redirect, which would overwrite good images.
  if (!(await signIn(context, base))) throw new Error("Set SHOT_EMAIL and SHOT_PASSWORD for a sample shop account.");
  const page = await context.newPage();
  await page.goto(base + path, { waitUntil: "networkidle" });
  // Leave out the sample-data banner and the development badge.
  await page.addStyleTag({ content: "main > p.no-print, nextjs-portal { display: none }" });
  await page.evaluate(() => document.fonts.ready);
  // Show the line items rather than the page header on the repair order.
  if (name.startsWith("order")) await page.evaluate(() => window.scrollTo(0, 150));
  await page.screenshot({ path: `public/shots/${name}.png` });
  await context.close();
}
await browser.close();
