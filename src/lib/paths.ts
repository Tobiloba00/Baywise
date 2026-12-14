/** Only paths on this site, so a link cannot send someone elsewhere after sign in. */
export function safeNext(value: unknown, fallback = "/dashboard") {
  return typeof value === "string" && /^\/(?![\/\\])[\w\-./]*$/.test(value) ? value : fallback;
}
