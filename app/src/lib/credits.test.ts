// Database test: see account.test.ts for the setup (TEST_DATABASE_URL).
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { addMonth } from "./credits";

test("addMonth keeps the day of the month where it can", () => {
  expect(addMonth(new Date("2026-01-15T10:00:00Z")).toISOString()).toBe("2026-02-15T10:00:00.000Z");
  expect(addMonth(new Date("2026-01-31T10:00:00Z")).toISOString()).toBe("2026-02-28T10:00:00.000Z");
  expect(addMonth(new Date("2026-12-31T00:00:00Z")).toISOString()).toBe("2027-01-31T00:00:00.000Z");
});

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("credits ledger", () => {
  let credits: typeof import("./credits");
  let db: typeof import("./db");
  let schema: typeof import("./db/schema");
  let eq: typeof import("drizzle-orm").eq;
  const U = `c${Date.now()}`;
  let n = 0;

  /** Queues a render the way the route does: render row and spend in one locked transaction. */
  const queue = () => credits.withUser(U, async (tx, sub) => {
    const id = `${U}r${++n}`;
    await tx.insert(schema.render).values({ id, projectId: `${U}p`, userId: U, mode: "template", input: {} as never });
    await credits.spend(tx, sub, id, 1);
    return id;
  });
  const usage = () => credits.usageFor(U);
  const setStatus = (id: string, status: "failed" | "canceled" | "done") =>
    db.db.update(schema.render).set({ status }).where(eq(schema.render.id, id));

  beforeAll(async () => {
    vi.stubEnv("DATABASE_URL", url!);
    db = await import("./db");
    schema = await import("./db/schema");
    credits = await import("./credits");
    eq = (await import("drizzle-orm")).eq;
    await db.db.insert(schema.user).values({ id: U, name: "Gita", email: `${U}@example.com`, emailVerified: true });
    await db.db.insert(schema.project).values({ id: `${U}p`, userId: U, title: "t", script: {} as never, settings: {} as never });
  });

  afterAll(async () => {
    await db.db.delete(schema.user).where(eq(schema.user.id, U));
    await db.pool.end();
  });

  const ids: string[] = [];

  test("a free user gets 5 credits and can queue exactly 5 renders", async () => {
    expect((await usage()).balance).toBe(5);
    for (let i = 0; i < 5; i++) ids.push(await queue());
    await expect(queue()).rejects.toMatchObject({ status: 402 });
    expect((await usage()).balance).toBe(0);
  });

  test("failed and canceled renders are refunded once; done renders are not", async () => {
    await setStatus(ids[0], "failed");
    await setStatus(ids[1], "canceled");
    await setStatus(ids[2], "done");
    expect((await credits.refundRenders()).filter((r) => r.startsWith(U)).sort()).toEqual([ids[0], ids[1]].sort());
    expect(await credits.refundRenders()).not.toContain(ids[0]);
    expect(await credits.refundRenders(ids[0])).toEqual([]);
    expect((await usage()).balance).toBe(2);
  });

  test("admins can add credits but not take the balance below zero", async () => {
    await credits.adminGrant(U, U, 3, "test");
    expect((await usage()).balance).toBe(5);
    await expect(credits.adminGrant(U, U, -6, "too much")).rejects.toMatchObject({ status: 400 });
  });

  test("at renewal unused plan credits expire, admin credits stay, and the new grant arrives once", async () => {
    // Back-date the period so it has ended.
    const past = new Date(Date.now() - 40 * 86400_000);
    await db.db.update(schema.subscription).set({ periodStart: past, periodEnd: addMonth(past) }).where(eq(schema.subscription.userId, U));
    await db.db.update(schema.creditLedger).set({ periodStart: past }).where(eq(schema.creditLedger.userId, U));
    // Plan: 5 granted, 5 spent, 2 refunded → 2 unused plan credits expire. Admin's 3 stay. New grant 5.
    const [a, b] = await Promise.all([usage(), usage()]);
    expect(a.balance).toBe(8);
    expect(b.balance).toBe(8);
    expect(new Date(a.renewsAt).getTime()).toBeGreaterThan(Date.now());
  });

  test("AI scripts stop at the plan's allowance and a failed one is given back", async () => {
    let period: Date | undefined;
    for (let i = 0; i < 10; i++) period = await credits.useAllowance(U, "ai-script", (p) => p.aiScripts);
    await expect(credits.useAllowance(U, "ai-script", (p) => p.aiScripts)).rejects.toMatchObject({ status: 402 });
    await credits.releaseAllowance(U, "ai-script", period!);
    expect((await usage()).aiScripts).toEqual({ used: 9, max: 10 });
  });

  test("allows max calls per window, then 429, and a new window starts over", async () => {
    const { rateLimit } = await import("./limit");
    const who = `rl${Date.now()}`;
    for (let i = 0; i < 3; i++) await rateLimit(who, "x", 3, 60);
    await expect(rateLimit(who, "x", 3, 60)).rejects.toMatchObject({ status: 429 });
    await db.pool.query(`UPDATE rate_limit SET window_start = now() - interval '61 seconds' WHERE key = $1`, [`${who}:x`]);
    await rateLimit(who, "x", 3, 60);
    await db.pool.query(`DELETE FROM rate_limit WHERE key = $1`, [`${who}:x`]);
  });

  test("changePlan: Free → paid restarts the period; upgrades add the difference once; downgrades wait", async () => {
    const V = `${U}v`;
    await db.db.insert(schema.user).values({ id: V, name: "Hari", email: `${V}@example.com`, emailVerified: true });
    try {
      const bal = () => credits.usageFor(V).then((u) => u.balance);
      const to = (plan: "free" | "creator" | "pro") => credits.withUser(V, (tx, sub) => credits.changePlan(tx, sub, plan));
      expect(await bal()).toBe(5);
      await credits.adminGrant(V, V, 2, "kept");               // admin credits never expire
      const first = await to("creator");                        // 5 unused Free credits expire, 40 arrive
      expect(first.plan).toBe("creator");
      expect(await bal()).toBe(42);
      await to("pro");                                          // +110
      expect(await bal()).toBe(152);
      await to("creator");                                      // nothing now
      await to("pro");                                          // already granted 150 this period: nothing
      expect(await bal()).toBe(152);
      expect((await credits.usageFor(V)).plan.id).toBe("pro");
      await to("free");
      expect((await credits.usageFor(V)).plan.id).toBe("free");
      expect(await bal()).toBe(152);
    } finally {
      await db.db.delete(schema.user).where(eq(schema.user.id, V));
    }
  });
});
