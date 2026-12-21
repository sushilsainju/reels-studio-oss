import { desc, eq, sql } from "drizzle-orm";
import { db } from "./db";
import { creditLedger, render, user } from "./db/schema";

export type AdminUserRow = {
  id: string; name: string; email: string; createdAt: Date; plan: string | null; suspended: boolean; balance: number; renders: number;
};

/** Users matching q (email or name), newest first, with plan, balance and render count. */
export async function listUsers(q: string): Promise<AdminUserRow[]> {
  const like = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const r = await db.execute<AdminUserRow>(sql`
    SELECT u.id, u.name, u.email, u.created_at AS "createdAt", s.plan, (s.suspended_at IS NOT NULL) AS suspended,
      coalesce((SELECT sum(delta) FROM credit_ledger l WHERE l.user_id = u.id), 0)::int AS balance,
      (SELECT count(*) FROM render r WHERE r.user_id = u.id)::int AS renders
    FROM "user" u LEFT JOIN subscription s ON s.user_id = u.id
    ${q ? sql`WHERE u.email ILIKE ${like} OR u.name ILIKE ${like}` : sql``}
    ORDER BY u.created_at DESC LIMIT 100`);
  return r.rows;
}

export async function userDetail(id: string) {
  const [u] = await db.select({ id: user.id, name: user.name, email: user.email, emailVerified: user.emailVerified, createdAt: user.createdAt })
    .from(user).where(eq(user.id, id));
  if (!u) return null;
  const ledger = await db.select().from(creditLedger).where(eq(creditLedger.userId, id)).orderBy(desc(creditLedger.id)).limit(100);
  const recent = await db.select({ id: render.id, status: render.status, mode: render.mode, createdAt: render.createdAt, error: render.error })
    .from(render).where(eq(render.userId, id)).orderBy(desc(render.createdAt)).limit(20);
  return { user: u, ledger, renders: recent };
}

export type CostRow = {
  kind: string; plan: string; engine: string | null; jobs: number; failed: number;
  avgUsd: number; totalUsd: number; avgChars: number; avgTokens: number; avgSeconds: number;
};

/** Estimated cost per job over the last `days` days, by kind, plan and voice engine (for pricing credits). */
export async function costReport(days = 30): Promise<CostRow[]> {
  const r = await db.execute<CostRow>(sql`
    SELECT kind, plan, tts_engine AS engine, count(*)::int AS jobs,
      count(*) FILTER (WHERE status IN ('failed', 'canceled'))::int AS failed,
      avg(usd)::float AS "avgUsd", sum(usd)::float AS "totalUsd",
      avg(tts_chars)::float AS "avgChars", avg(llm_input_tokens + llm_output_tokens)::float AS "avgTokens",
      avg(render_seconds)::float AS "avgSeconds"
    FROM job_cost WHERE created_at > now() - make_interval(days => ${days})
    GROUP BY kind, plan, tts_engine
    ORDER BY array_position(ARRAY['template','director','script','voice'], kind), plan, tts_engine`);
  return r.rows;
}
