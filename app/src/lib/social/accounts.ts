import { and, eq, sql } from "drizzle-orm";
import { db } from "../db";
import { socialAccount } from "../db/schema";
import { newId } from "../ids";
import { open, seal } from "./crypto";
import { SocialError } from "./http";
import { refreshYoutube, type ConnectedAccount } from "./oauth";

/** Saves a login's accounts; logging in again refreshes their tokens and clears "reauth". */
export async function saveAccounts(userId: string, rows: ConnectedAccount[]) {
  for (const a of rows) {
    const values = { name: a.name, accessToken: seal(a.accessToken), expiresAt: a.expiresAt ?? null, status: "ok" as const, updatedAt: new Date() };
    await db.insert(socialAccount)
      .values({ id: newId(), userId, provider: a.provider, externalId: a.externalId, ...values, refreshToken: a.refreshToken ? seal(a.refreshToken) : null })
      .onConflictDoUpdate({
        target: [socialAccount.userId, socialAccount.provider, socialAccount.externalId],
        set: { ...values, ...(a.refreshToken ? { refreshToken: seal(a.refreshToken) } : {}) },
      });
  }
}

export const listAccounts = (userId: string) => db.select({
  id: socialAccount.id, provider: socialAccount.provider, name: socialAccount.name, status: socialAccount.status, createdAt: socialAccount.createdAt,
}).from(socialAccount).where(eq(socialAccount.userId, userId)).orderBy(socialAccount.provider, socialAccount.name);

export type AccountRow = typeof socialAccount.$inferSelect;

export const markReauth = (id: string) => db.update(socialAccount).set({ status: "reauth", updatedAt: new Date() }).where(eq(socialAccount.id, id));

/** A usable access token, refreshing YouTube's when it is within 2 minutes of expiry. */
export async function accessToken(a: AccountRow): Promise<string> {
  if (a.provider !== "youtube" || !a.expiresAt || a.expiresAt.getTime() > Date.now() + 120_000) return open(a.accessToken);
  if (!a.refreshToken) { await markReauth(a.id); throw new SocialError("Connect this YouTube channel again.", { reauth: true }); }
  try {
    const t = await refreshYoutube(open(a.refreshToken));
    await db.update(socialAccount).set({
      accessToken: seal(t.accessToken), expiresAt: t.expiresAt, updatedAt: new Date(), ...(t.refreshToken ? { refreshToken: seal(t.refreshToken) } : {}),
    }).where(eq(socialAccount.id, a.id));
    return t.accessToken;
  } catch (e) {
    if (e instanceof SocialError && !e.opts.retry) await markReauth(a.id);
    throw e;
  }
}

export async function removeAccount(userId: string, id: string) {
  const r = await db.delete(socialAccount).where(and(eq(socialAccount.id, id), eq(socialAccount.userId, userId))).returning({ id: socialAccount.id });
  return r.length > 0;
}

export const countAccounts = (userId: string) => db.select({ n: sql<number>`count(*)::int` }).from(socialAccount).where(eq(socialAccount.userId, userId)).then((r) => r[0].n);
