import { and, eq, sql } from "drizzle-orm";
import { db } from "./db";
import { creditLedger, subscription, usageCounter } from "./db/schema";
import { HttpError } from "./http-error";
import { planFor, type Plan, type PlanId } from "./plans";
import { fmt } from "./i18n";
import { getT } from "./i18n/server";

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type Subscription = typeof subscription.$inferSelect;

/** One month later, on the same day of the month where it exists (31 Jan → 28 Feb). */
export function addMonth(d: Date): Date {
  const r = new Date(d);
  r.setUTCDate(1);
  r.setUTCMonth(r.getUTCMonth() + 1);
  const last = new Date(Date.UTC(r.getUTCFullYear(), r.getUTCMonth() + 1, 0)).getUTCDate();
  r.setUTCDate(Math.min(d.getUTCDate(), last));
  return r;
}

export const formatDate = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

async function grantPlan(tx: Tx, sub: Subscription) {
  const credits = planFor(sub.plan).credits;
  if (credits > 0) {
    await tx.insert(creditLedger).values({ userId: sub.userId, delta: credits, reason: "grant", periodStart: sub.periodStart }).onConflictDoNothing();
  }
}

/** Takes back the part of the period's grant that was not spent. Admin grants and top-ups stay. */
async function expireUnused(tx: Tx, sub: Subscription) {
  const r = await tx.execute<{ granted: number; spent: number; balance: number }>(sql`
    SELECT coalesce(sum(delta) FILTER (WHERE reason IN ('grant', 'upgrade') AND period_start = ${sub.periodStart}), 0)::int AS granted,
           coalesce(-sum(delta) FILTER (WHERE reason IN ('spend', 'refund') AND period_start = ${sub.periodStart}), 0)::int AS spent,
           coalesce(sum(delta), 0)::int AS balance
    FROM credit_ledger WHERE user_id = ${sub.userId}`);
  const { granted, spent, balance } = r.rows[0];
  const expire = Math.min(balance, Math.max(0, granted - spent));
  if (expire > 0) {
    await tx.insert(creditLedger).values({ userId: sub.userId, delta: -expire, reason: "expire", periodStart: sub.periodStart });
  }
}

/**
 * Locks the user for the rest of the transaction and makes sure their subscription row and the current period's grant exist.
 * Free users get a row on first use; an ended period moves forward and its unused plan credits expire.
 */
export async function ensurePeriod(tx: Tx, userId: string): Promise<Subscription> {
  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${userId}))`);
  const now = new Date();
  const [found] = await tx.select().from(subscription).where(eq(subscription.userId, userId));
  if (!found) {
    const [sub] = await tx.insert(subscription).values({ userId, periodStart: now, periodEnd: addMonth(now) }).returning();
    await grantPlan(tx, sub);
    return sub;
  }
  if (found.periodEnd > now) return found;
  await expireUnused(tx, found);
  let start = found.periodEnd;
  let end = addMonth(start);
  while (end <= now) [start, end] = [end, addMonth(end)];
  const [sub] = await tx.update(subscription).set({ periodStart: start, periodEnd: end, updatedAt: now })
    .where(eq(subscription.userId, userId)).returning();
  await grantPlan(tx, sub);
  return sub;
}

/**
 * Moves the user to another plan (call inside withUser). Limits follow at once; credits:
 * - from Free to a paid plan: the period restarts now, unused Free credits expire and the new plan's credits arrive;
 * - to a bigger plan: the difference arrives now, capped by what this period already granted (switching back and forth earns nothing);
 * - to a smaller plan or Free: credits follow at the next renewal.
 */
export async function changePlan(tx: Tx, sub: Subscription, to: PlanId, fields: Partial<Subscription> = {}): Promise<Subscription> {
  const from = planFor(sub.plan);
  const next = planFor(to);
  const now = new Date();
  if (from.id === "free" && next.id !== "free") {
    await expireUnused(tx, sub);
    const [s] = await tx.update(subscription).set({ ...fields, plan: next.id, periodStart: now, periodEnd: addMonth(now), updatedAt: now })
      .where(eq(subscription.userId, sub.userId)).returning();
    await grantPlan(tx, s);
    return s;
  }
  const [s] = await tx.update(subscription).set({ ...fields, plan: next.id, updatedAt: now }).where(eq(subscription.userId, sub.userId)).returning();
  if (next.credits > from.credits) {
    const r = await tx.execute<{ granted: number }>(sql`
      SELECT coalesce(sum(delta), 0)::int AS granted FROM credit_ledger
      WHERE user_id = ${sub.userId} AND period_start = ${sub.periodStart} AND reason IN ('grant', 'upgrade')`);
    const extra = next.credits - r.rows[0].granted;
    if (extra > 0) await tx.insert(creditLedger).values({ userId: sub.userId, delta: extra, reason: "upgrade", periodStart: sub.periodStart, note: `${from.id} → ${next.id}` });
  }
  return s;
}

/** Runs fn in a transaction that holds the user's lock, with their current subscription and plan. */
export function withUser<T>(userId: string, fn: (tx: Tx, sub: Subscription, plan: Plan) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    let sub = await ensurePeriod(tx, userId);
    // A private beta ends lazily, like a period: the next time the user does anything.
    if (sub.provider === "beta" && sub.betaEndsAt && sub.betaEndsAt <= new Date()) sub = await changePlan(tx, sub, "free", { provider: null, betaEndsAt: null });
    return fn(tx, sub, planFor(sub.plan));
  });
}

/** Admins (ADMIN_EMAILS) get Pro, the plan with every feature, through the normal plan rules. No-op if already Pro. */
export function grantAdminPlan(userId: string): Promise<Subscription> {
  return withUser(userId, async (tx, sub) => (sub.plan === "pro" ? sub : changePlan(tx, sub, "pro", { provider: null, betaEndsAt: null })));
}

/** Private beta: Creator for free for `days`, through the normal plan rules (fresh period, Creator credits). */
export function grantBeta(userId: string, days: number): Promise<Subscription> {
  return withUser(userId, (tx, sub) => changePlan(tx, sub, "creator", { provider: "beta", betaEndsAt: new Date(Date.now() + days * 86_400_000) }));
}

export async function balance(tx: Tx, userId: string): Promise<number> {
  const [{ n }] = await tx.select({ n: sql<number>`coalesce(sum(${creditLedger.delta}), 0)::int` }).from(creditLedger).where(eq(creditLedger.userId, userId));
  return n;
}

/** Takes cost credits for a render, or throws 402. Call inside withUser, in the transaction that inserts the render. */
export async function spend(tx: Tx, sub: Subscription, renderId: string, cost: number) {
  const have = await balance(tx, sub.userId);
  if (have < cost) {
    throw new HttpError(402, fmt((await getT()).errors.notEnoughCredits, { cost, have, date: formatDate(sub.periodEnd) }));
  }
  await tx.insert(creditLedger).values({ userId: sub.userId, delta: -cost, reason: "spend", periodStart: sub.periodStart, renderId });
}

/** Gives the credits back for failed or canceled renders that have not been refunded yet (all of them, or one). */
export async function refundRenders(renderId?: string): Promise<string[]> {
  const r = await db.execute<{ render_id: string }>(sql`
    INSERT INTO credit_ledger (user_id, delta, reason, period_start, render_id, note)
    SELECT l.user_id, -l.delta, 'refund', l.period_start, l.render_id, r.status
    FROM credit_ledger l JOIN render r ON r.id = l.render_id
    WHERE l.reason = 'spend' AND r.status IN ('failed', 'canceled')
      ${renderId ? sql`AND l.render_id = ${renderId}` : sql``}
      AND NOT EXISTS (SELECT 1 FROM credit_ledger x WHERE x.reason = 'refund' AND x.render_id = l.render_id)
    ON CONFLICT DO NOTHING
    RETURNING render_id`);
  return r.rows.map((x) => x.render_id);
}

/** An admin adds (or with a negative amount, removes) credits. Never takes the balance below zero. */
export function adminGrant(actorId: string, userId: string, amount: number, note: string) {
  return withUser(userId, async (tx, sub) => {
    if (amount < 0 && (await balance(tx, userId)) + amount < 0) throw new HttpError(400, "That would take the balance below zero.");
    await tx.insert(creditLedger).values({ userId, delta: amount, reason: "admin", periodStart: sub.periodStart, note, actorId });
  });
}

/** Counts one use of a monthly allowance (e.g. AI scripts), or throws 402 when it is used up (403 when suspended). */
export function useAllowance(userId: string, kind: "ai-script", max: (p: Plan) => number) {
  return withUser(userId, async (tx, sub, plan) => {
    if (sub.suspendedAt) throw new HttpError(403, (await getT()).errors.suspended);
    const limit = max(plan);
    const r = limit <= 0 ? [] : await tx.insert(usageCounter).values({ userId, kind, periodStart: sub.periodStart, count: 1 })
      .onConflictDoUpdate({
        target: [usageCounter.userId, usageCounter.kind, usageCounter.periodStart],
        set: { count: sql`${usageCounter.count} + 1` },
        setWhere: sql`${usageCounter.count} < ${limit}`,
      }).returning({ count: usageCounter.count });
    if (!r.length) throw new HttpError(402, fmt((await getT()).errors.aiScriptsUsed, { n: limit, date: formatDate(sub.periodEnd) }));
    return sub.periodStart;
  });
}

/** Gives back one use (the generation failed). */
export async function releaseAllowance(userId: string, kind: "ai-script", periodStart: Date) {
  await db.update(usageCounter).set({ count: sql`greatest(${usageCounter.count} - 1, 0)` })
    .where(and(eq(usageCounter.userId, userId), eq(usageCounter.kind, kind), eq(usageCounter.periodStart, periodStart)));
}

export type Usage = {
  plan: { id: string; name: string };
  balance: number;
  renewsAt: string;
  suspended: boolean;
  aiScripts: { used: number; max: number };
  maxSeconds: number;
  /** Has a Stripe customer, so the billing portal can open. */
  billing: boolean;
  /** The plan is paid through a Stripe subscription (not given by an admin or the beta), so the portal can change it. */
  subscribed: boolean;
  cancelAtPeriodEnd: boolean;
  priceSet: string | null;
};

export function usageFor(userId: string): Promise<Usage> {
  return withUser(userId, async (tx, sub, plan) => {
    const [u] = await tx.select({ count: usageCounter.count }).from(usageCounter)
      .where(and(eq(usageCounter.userId, userId), eq(usageCounter.kind, "ai-script"), eq(usageCounter.periodStart, sub.periodStart)));
    return {
      plan: { id: plan.id, name: plan.name },
      balance: await balance(tx, userId),
      renewsAt: sub.periodEnd.toISOString(),
      suspended: !!sub.suspendedAt,
      aiScripts: { used: u?.count ?? 0, max: plan.aiScripts },
      maxSeconds: plan.maxSeconds,
      billing: !!sub.providerCustomerId,
      subscribed: !!sub.providerSubscriptionId,
      cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
      priceSet: sub.priceSet,
    };
  });
}
