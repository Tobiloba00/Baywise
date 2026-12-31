import "server-only";
import { createHash, createHmac } from "node:crypto";

/**
 * Customer link tokens the server can rebuild: HMAC-SHA256 of the link's id with LINK_SECRET, as hex.
 * The database keeps only sha256(token), as before. Without LINK_SECRET this is off and every link is random.
 */
const secret = () => (process.env.LINK_SECRET && process.env.LINK_SECRET.length >= 32 ? process.env.LINK_SECRET : null);

export const canRebuild = () => secret() !== null;
export const tokenFor = (linkId: string) => createHmac("sha256", secret()!).update(`baywise-link:${linkId}`).digest("hex");
export const hashOf = (token: string) => `\\x${createHash("sha256").update(token, "utf8").digest("hex")}`;
