// Run once on each existing install BEFORE deploying email verification, or older accounts get locked out.
// Usage: npm run db:verify-existing -- 2026-12-20   (marks users created before that date as verified)
import "../src/worker/load-env";
import { pool } from "../src/lib/db";

const arg = process.argv[2];
const before = arg ? new Date(arg) : null;
if (!before || Number.isNaN(before.getTime())) {
  console.error("Usage: npm run db:verify-existing -- <date, e.g. 2026-12-20>");
  process.exit(1);
}
const res = await pool.query(`update "user" set email_verified = true where email_verified = false and created_at < $1`, [before]);
console.log(`Marked ${res.rowCount} user(s) created before ${before.toISOString()} as verified.`);
await pool.end();
