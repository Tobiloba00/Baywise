// Supabase Management API helpers for local scripts and tests. The access token
// is read from .env.local and never printed. Not imported by the app.
import { existsSync, readFileSync } from "node:fs";

// .env.local on this machine; in CI there is no file and the public values come from the environment.
const file = new URL("../.env.local", import.meta.url);
export const env = {
  ...process.env,
  ...(existsSync(file)
    ? Object.fromEntries(
        readFileSync(file, "utf8")
          .split(/\r?\n/)
          .filter((l) => l && !l.startsWith("#") && l.includes("="))
          .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]),
      )
    : {}),
};
export const ref = new URL(env.NEXT_PUBLIC_SUPABASE_URL).hostname.split(".")[0];

export async function management(path, init = {}) {
  const response = await fetch(`https://api.supabase.com/v1/projects/${ref}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
  });
  if (!response.ok) throw new Error(`Supabase ${path}: ${response.status} ${await response.text()}`);
  return response.json();
}

export const sql = (query) => management("/database/query", { method: "POST", body: JSON.stringify({ query }) });
