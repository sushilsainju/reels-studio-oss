import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { env } from "../env";

/** AES-256-GCM, stored as v1:nonce:tag:ciphertext (base64url), the same layout SupoClipper uses. */
const key = () => {
  if (!env.socialKey) throw new Error("Set SOCIAL_ENCRYPTION_KEY (or BETTER_AUTH_SECRET) to store social tokens.");
  return createHash("sha256").update(env.socialKey).digest();
};

export function seal(plain: string): string {
  const nonce = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), nonce);
  const ct = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return ["v1", nonce, c.getAuthTag(), ct].map((p) => (typeof p === "string" ? p : p.toString("base64url"))).join(":");
}

export function open(sealed: string): string {
  const [v, nonce, tag, ct] = sealed.split(":");
  if (v !== "v1" || !nonce || !tag || ct === undefined) throw new Error("Unreadable stored token.");
  const d = createDecipheriv("aes-256-gcm", key(), Buffer.from(nonce, "base64url"));
  d.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([d.update(Buffer.from(ct, "base64url")), d.final()]).toString("utf8");
}
