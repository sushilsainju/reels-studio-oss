# Step 3: Credits, plans and quotas

> Outline. Status: NOT STARTED. Branch: `step/3-credits`. Expand into a full task-by-task plan (superpowers:writing-plans) when the step starts.

**Spec:** `docs/saas-plan.md`. **Depends on:** step 2

**Goal:** Every render and AI script is counted against a plan, stored in Postgres, and refunded when it fails.

## Tasks

1. **Plans as code:** `src/lib/plans.ts` with `free | creator | pro`, each with monthly credits, max reel seconds, resolution, watermark, AI-script allowance, features (posting, scheduling, brand kits, batch), matching the plans table in the spec.
2. **Tables (Drizzle):** `subscription` (user, plan, status, period start/end, provider ids), `credit_ledger` (user, delta, reason: grant | spend | refund | top-up | admin, render id, created). Balance = sum of the ledger; no mutable balance column.
3. **Monthly grant:** a worker job grants each user's plan credits at their period start (idempotent per user and period).
4. **Spend on queue, refund on failure:** reserve credits in the same transaction that queues a render (reject with a clear message when short); refund automatically when a render fails or is cancelled.
5. **Plan limits enforced server-side:** reel length, resolution, AI scripts per month, features, per-user concurrent renders.
6. **Rate limits in Postgres:** replace the in-memory `src/lib/limit.ts` with a table-backed limiter (works with several web servers); keep the same function signature.
7. **Usage in the UI:** credits left and renewal date in the header; an upgrade prompt when out of credits.
8. **Admin page:** list and search users, see balance and ledger, grant or refund credits, change plan, suspend a user (suspended users can sign in but not render).

**Done when:** a free user can render exactly 5 reels in a month, a failed render gives the credit back, and an admin can grant credits.
