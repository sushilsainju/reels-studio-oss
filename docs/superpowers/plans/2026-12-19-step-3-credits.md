# Step 3: Credits, plans and quotas

> Status: DONE (20 Dec). Branch: `step/3-credits` (stacked on `step/2-accounts`, PR #1).

**Spec:** the SaaS plan (not in this repository). **Depends on:** step 2

**Goal:** Every render and AI script is counted against a plan, stored in Postgres, and refunded when it fails.

**Done when:** a free user can render exactly 5 reels in a month, a failed render gives the credit back, and an admin can grant credits.

## Decisions

- **Balance = sum of `credit_ledger.delta`.** No mutable balance column. Every row carries the `period_start` it belongs to, so a refund lands in the same period as its spend.
- **Periods roll lazily, no cron.** `ensurePeriod()` runs inside every spend and every usage read, under `pg_advisory_xact_lock` on the user. A free user gets a `subscription` row on first use (period = that moment + 1 month). When the period has ended it moves forward, expires the unused part of the old grant, and writes the new grant. A partial unique index (one grant per user and period) backs the lock up. This replaces the outline's "worker job", because a job would only repeat what the lazy path already does.
- **Plan credits expire at renewal; admin grants and top-ups never do.** Expired = min(balance, old grant − net spent in the old period), written as reason `expire` (a reason added to the outline's list).
- **Spend on queue, refund on failure.** The render row and its `spend` row are inserted in one transaction under the user lock, which also makes the concurrent-render check race-free. `refundRenders()` refunds every failed or canceled render that has a spend and no refund (unique index per render). It runs after a worker failure, in the cancel route, and every minute in the worker alongside `failStale`, which catches every path.
- **Limits are snapshotted into the job.** The route writes `input.limits = { maxSeconds, height }` from the plan. The worker scales the frame size to the plan's height and fails a reel longer than `maxSeconds` (which refunds it). Changing a plan never changes a render that is already queued.
- **Costs:** template reel 1 credit. Director film 20 credits, a placeholder until real films are measured (spec). The premium-voice surcharge waits for premium voices (step 5).
- **AI scripts** use `usage_counter (user, kind, period_start)`, incremented atomically up to the plan's allowance and given back if generation fails.
- **Rate limits** use a fixed window in the `rate_limit` table (one row per key). `rateLimit()` becomes async, so its 3 callers now `await` it.
- **Admins** come from `ADMIN_EMAILS` and must have a verified email. Anyone else gets 404 from admin pages and routes.
- **Suspended** users (`subscription.suspended_at`) can sign in, but cannot render or generate scripts.
- **Not enforced yet:** watermark (needs the end card, step 4/6), and posting, scheduling, brand kits and batch (those features don't exist yet). `plans.ts` carries their values.

## Tasks

- [x] **1. Plans as code:** `src/lib/plans.ts` (`free | creator | pro`, values from the spec table, render costs).
- [x] **2. Tables:** `subscription`, `credit_ledger`, `usage_counter`, `rate_limit` in `schema.ts`; `db:push`.
- [x] **3. Ledger logic:** `src/lib/credits.ts` (`ensurePeriod`, `balance`, `spend`, `refundRenders`, `grant`, `useAllowance`, `usageFor`) with DB tests: 5 free renders then a 402, refund restores and is idempotent, renewal expires plan credits and keeps admin grants.
- [x] **4. Wire into rendering:** render POST (lock, suspended, concurrency per plan, spend, limits snapshot); cancel route and worker refund; worker enforces length and resolution.
- [x] **5. AI scripts and rate limits:** allowance in the generate route; `limit.ts` on Postgres, test.
- [x] **6. Usage in the UI:** `GET /api/usage`; credits and renewal date in the header; plan box in Settings › Account; out-of-credits message names the renewal date.
- [x] **7. Admin:** `/admin` (search users, plan, balance), `/admin/users/[id]` (ledger, grant or remove credits with a note, change plan, suspend), `POST /api/admin/users/[id]`.
- [x] **8. Docs and checks:** README, CLAUDE.md, HANDOFF.md, `.env.example` (`ADMIN_EMAILS`); `db:push` note for existing installs; typecheck, build, tests; done-when checked against the dev server.
