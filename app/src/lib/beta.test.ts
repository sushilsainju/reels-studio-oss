// Database test: see account.test.ts for the setup (TEST_DATABASE_URL).
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { normalizeCode, signupGate } from "./invites";

test("invite codes are matched however they're typed", () => {
  expect(normalizeCode("  AB3-k9 xz ")).toBe("ab3k9xz");
});

test("open sign-up needs an invite once the monthly cap is reached", () => {
  expect(signupGate("open", 500, 499)).toBe("open");
  expect(signupGate("open", 500, 500)).toBe("invite");
  expect(signupGate("open", 0, 10_000)).toBe("open"); // 0 = no cap
  expect(signupGate("invite", 500, 0)).toBe("invite");
  expect(signupGate("closed", 500, 0)).toBe("closed");
});

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("private beta", () => {
  let db: typeof import("./db");
  let schema: typeof import("./db/schema");
  let credits: typeof import("./credits");
  let invites: typeof import("./invites");
  let eq: typeof import("drizzle-orm").eq;
  const U = `b${Date.now()}`;
  const codes: string[] = [];

  beforeAll(async () => {
    vi.stubEnv("DATABASE_URL", url!);
    db = await import("./db");
    schema = await import("./db/schema");
    credits = await import("./credits");
    invites = await import("./invites");
    eq = (await import("drizzle-orm")).eq;
    await db.db.insert(schema.user).values({ id: U, name: "Sita", email: `${U}@example.com`, emailVerified: true });
  });
  afterAll(async () => {
    await db.db.delete(schema.user).where(eq(schema.user.id, U));
    for (const c of codes) await db.db.delete(schema.invite).where(eq(schema.invite.code, c));
    await db.pool.end();
  });

  test("a code is used up exactly max-uses times, even when redeemed at once", async () => {
    const single = await invites.createInvite({ createdBy: "test" });
    const group = await invites.createInvite({ createdBy: "test", maxUses: 3, label: "group" });
    codes.push(single, group);
    expect(await invites.inviteValid(single.toUpperCase())).toBe(true);
    const singles = await Promise.all([1, 2, 3].map(() => invites.consumeInvite(single)));
    expect(singles.filter(Boolean)).toHaveLength(1);
    expect(await invites.inviteValid(single)).toBe(false);
    const groups = await Promise.all([1, 2, 3, 4, 5].map(() => invites.consumeInvite(group)));
    expect(groups.filter(Boolean)).toHaveLength(3);
    expect(await invites.consumeInvite("nosuchcode")).toBe(false);
  });

  test("the beta gives Creator with its credits, then Free once it ends", async () => {
    const sub = await credits.grantBeta(U, 28);
    expect(sub).toMatchObject({ plan: "creator", provider: "beta" });
    expect(sub.betaEndsAt!.getTime() - Date.now()).toBeGreaterThan(27.9 * 86_400_000);
    expect((await credits.usageFor(U)).balance).toBe(40);

    await db.db.update(schema.subscription).set({ betaEndsAt: new Date(Date.now() - 1000) }).where(eq(schema.subscription.userId, U));
    const after = await credits.withUser(U, async (_tx, s, plan) => ({ s, plan }));
    expect(after.plan.id).toBe("free");
    expect(after.s).toMatchObject({ provider: null, betaEndsAt: null });
    // Like any downgrade, the Creator credits left run to the end of the month.
    expect((await credits.usageFor(U)).balance).toBe(40);
  });
});
