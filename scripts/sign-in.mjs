// Signs a browser context in with SHOT_EMAIL and SHOT_PASSWORD, if both are set.
export async function signIn(context, base) {
  const { SHOT_EMAIL, SHOT_PASSWORD } = process.env;
  if (!SHOT_EMAIL || !SHOT_PASSWORD) return false;
  const page = await context.newPage();
  await page.goto(`${base}/sign-in`, { waitUntil: "networkidle" });
  await page.getByLabel("Email").fill(SHOT_EMAIL);
  await page.getByLabel("Password").fill(SHOT_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/dashboard");
  await page.close();
  return true;
}
