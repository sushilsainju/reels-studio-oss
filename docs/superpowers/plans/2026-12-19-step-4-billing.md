# Step 4: Billing

> Outline. Status: NOT STARTED. Branch: `step/4-billing`. Expand into a full task-by-task plan (superpowers:writing-plans) when the step starts.

**Spec:** `docs/saas-plan.md`. **Depends on:** step 3

**Goal:** Users upgrade, downgrade and cancel with a card, at regional prices, and the plan they pay for is what the app enforces.

## Tasks

1. **Stripe products and prices:** Creator and Pro, monthly and yearly (two months free), a standard price set and a South Asia price set; credit top-up packs as one-time prices. Lookup keys in config, not hard-coded ids.
2. **Regional price choice:** pick the price set from the visitor's country (request header from the proxy/CDN, fallback to the billing address at checkout); Stripe Checkout restricted to matching billing countries for the South Asia set.
3. **Checkout and customer portal** routes; the pricing page shows the right prices before sign-in.
4. **Webhooks** (signature-checked, idempotent): subscription created/updated/deleted, invoice paid (grant the period's credits), payment failed (grace period, then Free), checkout completed for top-ups.
5. **Plan effects in the render worker:** watermark end card on Free, 720p cap on Free, 1080p on paid.
6. **Emails:** receipt and payment-failed notices through the step 2 mail module.
7. **Reuse from SupoClipper:** its Stripe webhook handling and billing patterns (same author, adapt rather than copy blindly).

**Done when:** a test-mode card can buy Creator, the user's limits change at once, cancelling returns them to Free at period end, and a top-up adds credits.
