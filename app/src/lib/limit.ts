import { pool } from "./db";
import { HttpError } from "./http-error";
import { getT } from "./i18n/server";

/** Fixed-window rate limit per user and action, kept in Postgres so it holds across several web servers. */
export async function rateLimit(userId: string, action: string, max: number, windowSec: number) {
  const r = await pool.query<{ count: number }>(
    `INSERT INTO rate_limit (key, window_start, count) VALUES ($1, now(), 1)
     ON CONFLICT (key) DO UPDATE SET
       count = CASE WHEN rate_limit.window_start <= now() - make_interval(secs => $2) THEN 1 ELSE rate_limit.count + 1 END,
       window_start = CASE WHEN rate_limit.window_start <= now() - make_interval(secs => $2) THEN now() ELSE rate_limit.window_start END
     RETURNING count`,
    [`${userId}:${action}`, windowSec],
  );
  if (r.rows[0].count > max) throw new HttpError(429, (await getT()).errors.tooManyRequests);
}
