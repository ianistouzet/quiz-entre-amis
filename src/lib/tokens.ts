import "server-only";
import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

/** A new unguessable secret for edit links and reconnection (256 bits, URL-safe). */
export const newToken = () => randomBytes(32).toString("base64url");

/** Only this hash is stored in the database, never the token itself. */
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export function tokenMatches(token: string, storedHash: string): boolean {
  const a = Buffer.from(hashToken(token), "hex");
  const b = Buffer.from(storedHash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** A 6-digit game PIN (100000–999999), like the original app. */
export const newPin = () => String(randomInt(100000, 1000000));
