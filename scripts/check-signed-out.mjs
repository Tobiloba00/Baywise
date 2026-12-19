// What a visitor without an account can and cannot do. Needs a running server.
import { chromium } from "playwright";
import { ref } from "./sb.mjs";

const base = process.env.BASE_URL ?? "http://localhost:3000";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
let failed = 0;
const ok = (label, value) => {
  if (!value) failed++;
  console.log(value ? "PASS" : "FAIL", label);
};

for (const path of ["/dashboard", "/board", "/orders/ro-1048", "/customers/c1", "/vehicles/v1", "/reports", "/settings", "/onboarding"]) {
  await page.goto(base + path, { waitUntil: "networkidle" });
  ok(`${path} asks for sign in`, new URL(page.url()).pathname === "/sign-in");
}

// A forged session cookie must not get through.
await page.context().addCookies([{ name: `sb-${ref}-auth-token`, value: "base64-eyJhY2Nlc3NfdG9rZW4iOiJ4In0", url: base }]);
await page.goto(`${base}/settings`, { waitUntil: "networkidle" });
ok("forged session is refused", new URL(page.url()).pathname === "/sign-in");
await page.context().clearCookies();

await page.goto(`${base}/sign-in?next=https://example.com`, { waitUntil: "networkidle" });
await page.getByLabel("Email").fill("nobody@example.invalid");
await page.getByLabel("Password").fill("not-the-password");
await page.getByRole("button", { name: "Sign in" }).click();
ok("wrong password is explained", await page.getByText("don't match").waitFor({ timeout: 15000 }).then(() => true, () => false));
ok("typed email is kept after an error", (await page.getByLabel("Email").inputValue()) === "nobody@example.invalid");

await page.goto(`${base}/invite/not-a-real-token`, { waitUntil: "networkidle" });
ok("bad invite is explained", await page.getByText("no longer valid").isVisible());

await page.goto(`${base}/a/${"0".repeat(64)}`, { waitUntil: "networkidle" });
ok("a wrong customer link says so, with no sign-in and no shop details", (await page.getByText("This link no longer works").isVisible()) && !page.url().includes("sign-in"));

await browser.close();
process.exit(failed ? 1 : 0);
