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
3. Webhook: in the dashboard, add an endpoint `<BETTER_AUTH_URL>/api/billing/webhook` with the events `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`, `charge.refunded`, `charge.dispute.created`; put its signing secret in `STRIPE_WEBHOOK_SECRET`. Locally: `stripe listen --forward-to localhost:3000/api/billing/webhook` prints a secret to use.
4. Buy Creator with card 4242 4242 4242 4242; cancel in Manage billing; buy a 10-credit pack. Check the plan and balance in `/admin`.
5. Optional: a Radar rule to block South Asia prices paid with cards from elsewhere (Checkout can't restrict billing countries). Mismatches are logged as `[billing] … pays South Asia prices with a billing address in …`.
6. Tax before going live: prices are tax-exclusive and the products carry tax code `txcd_10103000` (SaaS, personal use). Register where you must collect (Dashboard → Tax → Registrations; threshold monitoring shows where), then set `STRIPE_TAX=true`: checkout then adds tax and collects tax ids. Off by default.
7. Refunds and disputes: refunding a credit pack (fully or partly) in the dashboard takes back that share of its credits, never more than the user has left. To refund a plan, cancel its subscription too; the subscription events end the plan. A dispute emails `ADMIN_EMAILS` a link to answer it in the dashboard. Subscriptions use flexible billing mode, the default on this API version.
8. Dashboard settings before live: Smart Retries and "cancel the subscription after the last retry", the card updater, and Link. Leave Stripe's own receipt and failed-payment emails off; the app sends its own.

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

## Step 7: posting, brand kits, templates (done 21 Dec, branch `step/7-posting-brand-templates`, from `main`)

- **Posting**: connect Facebook Pages + Instagram (one Meta login) and YouTube at `/settings/connections`; "Post…" next to a finished render. Creator posts now; Pro also schedules (up to 60 days). The worker publishes, retries up to 3 times, emails on failure and asks for a new login when a token dies. Tokens are encrypted in the database.
- **Brand kits**: `/settings/brand` (Creator 1, Pro 5): logo, two colours, heading font, outro card. Picked per project in the Style panel.
- **Templates**: 7 new ones (News Bulletin, Market Card, Quote Card, Festival Greeting, Top List, Before / After, Product Promo), 10 in all, with previews. Please read their Nepali demo text (`templates/*/demo.js`) and the script hints in their `style.json`.
- **Not tested for real**: posting has run only against faked APIs, plus the real Graph API turning down a dummy token. The first real post on each platform needs the keys below. Only News Bulletin was rendered end to end; the other six were checked as stills at all three aspects.

To turn on Facebook and Instagram (SupoClipper's Meta app):
1. In the app at developers.facebook.com, open **Facebook Login for Business → Configurations** and create a new configuration (leave SupoClipper's own one alone). Use a user access token, the assets Pages and Instagram accounts, and these permissions: `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `business_management`, `instagram_basic`, `instagram_content_publish`. Put its id in `META_CONFIG_ID`, and the app's id and secret in `META_APP_ID` / `META_APP_SECRET`.
2. Under **Valid OAuth Redirect URIs** add `https://<your domain>/api/social/callback/meta` (and `http://localhost:3000/api/social/callback/meta` for local tests).
3. Until **App Review** passes, only people with a role on the app (admins, developers, testers) can connect. Add the beta testers as testers, or submit those permissions for review: Meta asks for a screencast of the posting flow, the privacy policy URL (`/privacy`) and business verification.
4. Instagram accounts must be business or creator accounts linked to a Facebook Page. Facebook Page Reels must be vertical and 3 to 90 seconds long, which our reels are.

To turn on YouTube:
1. In Google Cloud, enable the **YouTube Data API v3**, make a web OAuth client with the redirect URI `https://<your domain>/api/social/callback/youtube`, add the scopes `youtube.upload` and `youtube.readonly` to the consent screen, and set `YOUTUBE_OAUTH_CLIENT_ID` / `_SECRET` (or reuse `GOOGLE_CLIENT_ID`).
2. While the consent screen is in Testing, only listed test users can connect. Google has to verify the app for the upload scope before others can.
3. Videos uploaded from an API project that has not passed YouTube's API audit are locked to **private**, whatever visibility the user picks. Apply for the audit before launch. The default quota (10,000 units a day) allows only a handful of uploads a day across all users; the audit is also where to ask for more.

## Step 8: public launch (21 Dec, branch `step/8-launch`, from `main`)

- **Name**: still "Reels Studio" (`BRAND_NAME`). Choosing a name, the domain, SES on it and Google OAuth on it wait for hosting (step 1).
- **Nepali / English interface**: everything except `/admin` and the legal pages. Please read the Nepali in `src/lib/i18n/ne/*.ts`: it was written quickly, and a few words (e.g. "क्याप्सन" for both subtitles and post captions) may want a native speaker's choice.
- **Landing page** at `/` with example reels, how it works, templates, regional pricing and FAQ.
- **Share pages** `/r/<id>` with "make one like this" (works through sign-up) and a report link.
- **Open sign-up with a cap**: `SIGNUP_ENABLED=1` and `SIGNUP_MONTHLY_CAP=500`; beyond the cap, newcomers get the invite gate and the waitlist. `/admin/beta` shows this month's count.
- **Launch reels**: the three English example reels in `public/examples/` use the free Kokoro voice. The Nepali ones need the Azure key (Edge isn't licensed for marketing use): once `AZURE_SPEECH_KEY` is set, run `npm run examples -- ne azure ne-NP-HemkalaNeural` and the landing page shows them to Nepali visitors. Posting them on the product's own pages waits for those pages to exist.

## Backlog, in order

1. Step 1 hosting (AWS) and the domain, then switch on the launch.
2. TikTok posting (Content Posting API: posts stay private until the app passes TikTok's audit).
3. Measured word timings (forced alignment of the known script) instead of the length-weighted spread in `spreadWords()`.
4. Build and run the Docker image (`Dockerfile`, `docker-compose.yml`): written but never built.
5. One real Director-mode film (`DIRECTOR_ENABLED=1`, `ANTHROPIC_API_KEY`): only tested with a stand-in for Claude Code.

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

## Security hardening before the repo goes public (22 Dec, branch `fix/security`)

Director mode's Claude Code child gets only an allowlisted environment; 500 responses and `/api/health` no longer return internal error text; security headers (CSP, HSTS, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy) on every response; public IP rate limits read the proxy-appended X-Forwarded-For hop (`TRUSTED_PROXY_HOPS`); Better Auth's sign-in, sign-up, reset and verification limits live in Postgres (`auth_rate_limit`) with stricter rules; production refuses to start without `DATABASE_URL`, `BETTER_AUTH_URL` and a 32+ character `BETTER_AUTH_SECRET`; the frame browser can't load anything outside the templates.

Before deploying: run `npm run db:push` (new `auth_rate_limit` table) and set `TRUSTED_PROXY_HOPS` / `TRUSTED_PROXIES` for the load balancers. Still to decide before making the repo public: the commit author email, the Edge-voice WAVs in `films/pressure-cooker/`, a LICENSE and `docs/saas-plan.md`.
