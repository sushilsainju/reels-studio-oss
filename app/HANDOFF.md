# Handoff

State on 16 Dec 2026: the app works end to end on this Mac. Two test reels rendered correctly: an English one (Bold Captions, Kokoro) and a 29 s Nepali one, "दियो किन बाल्छौं?" (Diya Glow, `ne-NP-HemkalaNeural`): 1080×1920, 30 fps, AAC stereo, −14.1 LUFS, Devanagari correct. No LLM keys are set in `.env.local` yet, so AI script writing is untested against real providers.

## Task 1 (done 16 Dec, two checks left for you): break captions at sentence ends

`chunkWords()` in `src/lib/timeline.ts` (SRT) and its mirror in `templates/_shared/reel.js` (burned-in captions): a sentence end always ends a chunk; a longer sentence is split into the fewest, most even pieces, preferring a break after a comma; a lone short word joins a neighbour. Bold Captions starts a new page at each sentence end and spreads a long sentence's lines evenly over its pages. `npm run check:captions` asserts both copies agree and the Nepali SRT cues are right. Smoke renders of all three styles with the Nepali script (`ne-` voices now pick it automatically) look right at 2.5/8/14/20/26 s.

Left: restart the worker (`dev:all`) and do one render through the web app.

## Step 2: accounts (done 19 Dec, branch `step/2-accounts`)

Email verification, password reset, Google sign-in, data export and account deletion (Settings › Account), and draft Terms and Privacy pages, all bilingual. Mail goes through Resend (`RESEND_API_KEY`, `MAIL_FROM`), or SES with `MAIL_DRIVER=ses`, or the server log when neither is set. Plan: `docs/superpowers/plans/2026-12-19-step-2-accounts.md`.

Before going live: verify the sending domain in Resend; create the Google OAuth client (redirect `<BETTER_AUTH_URL>/api/auth/callback/google`); replace `CONTACT_EMAIL` in `src/components/LegalPage.tsx`; have the legal drafts reviewed; run `npm run db:verify-existing -- <deploy date>` on every existing install before deploying.

## Step 3: credits (done 20 Dec, branch `step/3-credits`, stacked on step 2)

Plans as code (`src/lib/plans.ts`), a credit ledger in Postgres, spend when a render is queued and refund when it fails or is canceled, plan limits (reel length, 720p on Free, AI scripts, renders at once), rate limits in Postgres, credits in the header and Settings › Account, and an admin area at `/admin` (`ADMIN_EMAILS`). Checked on the dev server: a free account rendered exactly 5 reels at 720×1280, the 6th was refused, a 56 s reel failed against the 45 s limit and its credit came back, and an admin grant showed in the ledger. Plan: `docs/superpowers/plans/2026-12-19-step-3-credits.md`.

Before going live: run `npm run db:push` (four new tables); set `ADMIN_EMAILS`. Existing users get their Free subscription and 5 credits the first time they open the app.

## Step 4: billing (done 20 Dec, branch `step/4-billing`, stacked on step 3)

Stripe checkout for Creator and Pro (monthly, yearly) and credit packs, at Standard or South Asia prices (NP, IN, BD, PK, LK, BT: $3.99 / $9.99); the customer portal for switching and cancelling; a signature-checked webhook that keeps the plan in step with Stripe; receipt and payment-failed emails; `/pricing`; the "Made with Reels Studio" end card on Free renders. Proven with signed test events against a faked Stripe API (no Stripe account is connected yet). Plan: `docs/superpowers/plans/2026-12-19-step-4-billing.md`.

To turn it on (test mode first):
1. Make the Stripe account (separate from People Pets Places, as decided). Put its test secret key in `STRIPE_SECRET_KEY`.
2. `npm run stripe:setup`: creates the products, the 12 prices and the two portal configurations.
3. Webhook: in the dashboard, add an endpoint `<BETTER_AUTH_URL>/api/billing/webhook` with the events `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`; put its signing secret in `STRIPE_WEBHOOK_SECRET`. Locally: `stripe listen --forward-to localhost:3000/api/billing/webhook` prints a secret to use.
4. Buy Creator with card 4242 4242 4242 4242; cancel in Manage billing; buy a 10-credit pack. Check the plan and balance in `/admin`.
5. Optional: a Radar rule to block South Asia prices paid with cards from elsewhere (Checkout can't restrict billing countries). Mismatches are logged as `[billing] … pays South Asia prices with a billing address in …`.
6. Turn on Stripe Tax or decide on tax before going live; prices are set as tax-exclusive.

## Step 5: voices and costs (done 20 Dec, branch `step/5-voices`, stacked on step 4)

- Microsoft voices (same ids, so saved projects keep working) go through **Azure AI Speech** when `AZURE_SPEECH_KEY` and `AZURE_SPEECH_REGION` are set. Without Azure they use Edge only if `ALLOW_EDGE_VOICES=true` (this Mac has it in `.env.local`); a hosted server without either shows them as unavailable. Proven against a faked Azure; no Azure resource exists yet.
- **Premium voices** (OpenAI, Gemini): +1 credit a render, Creator or Pro only; Free users can play the sample. ElevenLabs waits for a key.
- **Costs:** every render (done, failed or canceled), AI script and voice sample/lines records an estimated cost in `job_cost` (TTS characters actually synthesized, LLM tokens, render seconds, stored bytes). `/admin` shows the last 30 days by job, plan and engine. Prices are estimates in `src/lib/costs.ts`; check them against the providers' pages before setting credit prices.
- Note: the OpenAI account behind `OPENAI_API_KEY` has no credits left (its TTS returned 429 during the check).

To turn Azure on:
1. Azure portal → create a **Speech** resource (F0 is free for 0.5M characters a month; S0 for production). Pick a region close to the server, e.g. Central India.
2. Put a key in `AZURE_SPEECH_KEY` and the region id (e.g. `centralindia`) in `AZURE_SPEECH_REGION`; remove `ALLOW_EDGE_VOICES` on the hosted server.
3. Render the Nepali smoke test (`npm run smoke -- diya-glow edge ne-NP-HemkalaNeural 9:16`) and listen: Azure and Edge voices should sound the same.

## Step 6: private beta (done 21 Dec, branch `step/6-beta`, stacked on step 5)

- `SIGNUP_ENABLED=invite`: sign-up needs a code. People join the waitlist at `/waitlist`; `/admin/beta` invites them in one click (emails a single-use code and a `/signup?invite=…` link) or makes a shared code with N uses. Admins can always sign up. Google sign-up goes through the same code check (not tested: no Google client here).
- Invited users get **Creator free for `BETA_DAYS` (28) days** from sign-up, then Free; credits left run to the end of that month. Buying a plan replaces the beta.
- In-app **feedback** (header button) is stored and emailed to the admins.
- **PostHog**: events sign_up, render_queued/done/failed, script_generated, download, upgrade_click, example_render, plus server errors and worker failures. Off until a key is set.
- **First run**: a user with no reels sees three example topics (Nepali or English) and renders one in one click. Please read the Nepali example scripts in `src/lib/examples.ts`.
- `/admin/beta` shows the weekly review: sign-ups, activation (a finished reel within 24 h), renders per active user, failure rate, cost per template reel, feedback.

To turn PostHog on:
1. Make a PostHog project (EU cloud), copy its project API key.
2. Set `NEXT_PUBLIC_POSTHOG_KEY` (and `NEXT_PUBLIC_POSTHOG_HOST` for the US cloud) on the server, then **rebuild**: the key is baked in at build time. Events go through `/ingest` on our own domain.

## Backlog, in order

1. Post to Facebook Page Reels and Instagram (Meta Graph API; reuse the SupoClipper Meta app), then YouTube Shorts (Data API), then TikTok (Content Posting API: posts stay private until the app passes TikTok's audit).
4. Measured word timings (forced alignment of the known script) instead of the length-weighted spread in `spreadWords()`.
5. Build and run the Docker image (`Dockerfile`, `docker-compose.yml`): written but never built.
6. One real Director-mode film (`DIRECTOR_ENABLED=1`, `ANTHROPIC_API_KEY`): only tested with a stand-in for Claude Code.

## Test script (Nepali, from the 16 Dec test)

```json
{ "title": "दियो किन बाल्छौं?", "language": "ne", "scenes": [
  { "id": "d1", "say": "साँझ पर्दा हरेक घरमा एउटा दियो बल्छ। तर हामी दियो किन बाल्छौं?", "heading": "दियो किन बाल्छौं?", "accent": "दियो" },
  { "id": "d2", "say": "दियोको उज्यालोले अन्धकार हटाउँछ, र अन्धकार भनेको अज्ञान पनि हो।", "heading": "उज्यालो र ज्ञान", "accent": "ज्ञान", "labels": ["उज्यालो", "ज्ञान"] },
  { "id": "d3", "say": "तेल हाम्रो मनको मैला हो, र बत्ती हाम्रो अहंकार। दियो बल्दा दुवै बिस्तारै जल्छन्।", "heading": "तेल र बत्ती", "accent": "बत्ती", "labels": ["मनको मैला", "अहंकार"] },
  { "id": "d4", "say": "त्यसैले पूजामा, तिहारमा र हरेक शुभ काममा पहिले दियो बालिन्छ।", "heading": "हरेक शुभ काममा", "accent": "शुभ", "labels": ["पूजा", "तिहार"] },
  { "id": "d5", "say": "आज साँझ एउटा दियो बाल्नुहोस्, र मनमा पनि उज्यालो ल्याउनुहोस्।", "heading": "मनमा उज्यालो", "accent": "उज्यालो" }
] }
```
