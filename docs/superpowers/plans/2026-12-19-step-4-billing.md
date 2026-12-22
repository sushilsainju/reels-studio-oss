# Step 4: Billing

> Status: DONE (20 Dec). Branch: `step/4-billing` (stacked on `step/3-credits`, PR #2).

**Spec:** the SaaS plan (not in this repository). **Depends on:** step 3

**Goal:** Users upgrade, downgrade and cancel with a card, at regional prices, and the plan they pay for is what the app enforces.

**Done when:** a test-mode card can buy Creator, the user's limits change at once, cancelling returns them to Free at period end, and a top-up adds credits. No Stripe account is connected yet (your choice, 20 Dec), so this is proven with signed test events and a mocked Stripe API. The live check waits for the account.

## Decisions (20 Dec)

- **Prices** (USD; yearly = 10 × monthly):

  | | Standard | South Asia |
  | --- | --- | --- |
  | Creator | $9 / $90 | $3.99 / $39.90 |
  | Pro | $24 / $240 | $9.99 / $99.90 |
  | 10 credits | $3 | $1.50 |
  | 50 credits | $12 | $6 |

  The South Asia set covers NP, IN, BD, PK, LK and BT.
- **One catalogue in code** (`src/lib/billing.ts`). The pricing page reads its amounts from there, and `npm run stripe:setup` creates the Stripe products and prices from the same file, with lookup keys like `reels_creator_month_sa`. No price ids are hard-coded; checkout finds a price by its lookup key.
- **Region:** taken from the CDN's country header (`cloudfront-viewer-country`, `cf-ipcountry`, `x-vercel-ip-country`), otherwise Standard. Checkout collects the billing address and records the price set and the billing country on the subscription; a South Asia price paid from another country is logged and shown in admin. Stripe Checkout can't restrict billing countries itself; a Radar rule can (see HANDOFF).
- **Stripe SDK** (`stripe` package) for the API and webhook signature checks. Patterns come from SupoClipper; its code does not, because it is tied to its account migration and affiliates. The patterns: user id in checkout metadata; every event id stored once; the subscription fetched fresh from Stripe rather than trusted from the payload.
- **Credits stay on our monthly cycle**, for yearly plans too, because the spec grants credits monthly. Stripe decides the plan; step 3's lazy periods keep granting its credits.
  - **Free → paid:** restart the credit period now. Unused Free credits expire, and the paid plan's credits are granted.
  - **Paid → higher paid:** grant the difference within the current period (reason `upgrade`). The grant is capped at what the period has already granted, so switching plans back and forth earns nothing.
  - **Downgrade or → Free:** limits change at once; credits follow at the next renewal.
- **Status:** `active`/`trialing` → the paid plan. `past_due` → keep it while Stripe retries (that is the grace period). `canceled`/`unpaid`/`incomplete_expired`, or the subscription deleted → Free. Cancelling in the portal sets `cancel_at_period_end`; the plan stays until Stripe deletes the subscription at period end.
- **Webhook idempotency:** the event id is inserted into `billing_event` in the same transaction as its effects. A failure rolls both back, and Stripe retries.
- **invoice.paid sends the receipt email; it does not grant credits** (the monthly cycle does). **invoice.payment_failed** sends a bilingual notice with Stripe's link to update the card.
- **Plan changes and cancelling go through the Stripe customer portal.** There is one portal configuration per price set, so a user can only switch to prices in their own set; `stripe:setup` creates both.
- **Watermark:** Free renders end with a 2 s "Made with Reels Studio" card. It is `templates/_endcard`, drawn by the same frame pipeline, while the music bed plays on under it. `limits.watermark` is copied into the job when it is queued.
- **Billing off** (no `STRIPE_SECRET_KEY`): the pricing page says payments aren't set up, and the billing routes return 503. Self-hosted installs keep working.

## Tasks

- [x] **1. Catalogue and region:** `src/lib/billing.ts` (prices, lookup keys, countries, `priceSetFor(headers)`), unit tests.
- [x] **2. Schema:** `subscription` gets `price_set`, `billing_country`, `cancel_at_period_end`; new table `billing_event`; ledger reason `upgrade`. `changePlan()` in `credits.ts` (and admin plan changes use it), with tests.
- [x] **3. Stripe client and setup script:** `src/lib/stripe.ts`, `scripts/stripe-setup.ts` (idempotent products, prices, portal configurations).
- [x] **4. Checkout and portal routes:** `POST /api/billing/checkout` (plan or top-up), `POST /api/billing/portal`.
- [x] **5. Webhook:** `POST /api/billing/webhook` (signature, idempotency, checkout completed, subscription created/updated/deleted, invoice paid and failed) with DB tests on signed events.
- [x] **6. Pricing page and upgrade prompts:** `/pricing` (regional prices, monthly/yearly, top-ups, current plan); links from the header when out of credits, the 402 messages and Settings › Account (Change plan, Manage billing).
- [x] **7. Watermark end card** on Free renders.
- [x] **8. Emails:** receipt and payment-failed templates.
- [x] **9. Docs and checks:** README, CLAUDE.md, HANDOFF (Stripe setup steps), `.env.example`; typecheck, build, tests; a render with the end card checked by eye.
