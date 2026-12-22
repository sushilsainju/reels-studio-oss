# Reels Studio

Hosted, multi-user web app for narrated short videos (reels) in Nepali, Hindi and English. Users write or generate a script, edit scenes, check the timeline, pick a voice and a style, and render an MP4. Current tasks: `HANDOFF.md`. Plan and history: https://claude.ai/artifact/HqCZwQcs91B4tJc9Sk2o9u

## Stack

Next.js 16 (App Router, Turbopack), React 19, TypeScript (strict), Tailwind v4, Drizzle ORM + Postgres (`pg`), Better Auth (email + password), zod v4, playwright-core (headless Chrome for frames), ffmpeg. LLM and TTS providers are called with plain `fetch`, no SDKs.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev:all` | Web app (next dev) and render worker together |
| `npm run worker` | Worker alone. It does NOT hot-reload: restart it after changing anything under `src/worker` or `src/lib` |
| `npm run typecheck` / `npm run build` | Must both pass before you finish |
| `npm run db:push` | Apply `src/lib/db/schema.ts` to the database (no migration files yet) |
| `npm run smoke -- <style> <provider> <voiceId> [aspect]` | Renders a test reel through the real worker code, e.g. `npm run smoke -- diya-glow edge ne-NP-HemkalaNeural 9:16` (Nepali voices get the Nepali test script). Output under `data/storage/u/smoke-user/` |
| `npm run stills -- <style> 2 7 12` | Draws template frames at those times (the template's `demo.js`) into `/tmp/t/` for quick visual checks. `SIZE=1080x1080` or `SIZE=1920x1080` for other aspects, `KIT=1 KIT_LOGO=<png>` for a demo brand kit |
| `npm run examples -- <ne\|en> <provider> <voiceId>` | Renders the first-run example scripts into `public/examples/` (720p web copies) for the landing page. Never with Edge voices |
| `npm run check:captions` | Checks caption breaking: the SRT (`chunkWords` in `src/lib/timeline.ts`) and the templates (`templates/_shared/reel.js`) must cut identical chunks. Run it after touching either copy |
| `npm test` | Vitest unit tests (`src/**/*.test.ts`). Must pass before you finish. Database tests (`account.test.ts`) run only with `TEST_DATABASE_URL=postgres://localhost:5432/reels_test`; make that database once with `createdb reels_test && DATABASE_URL=postgres://localhost:5432/reels_test npx drizzle-kit push --force` (never point it at real data) |
| `npm run stripe:setup` | Creates (or finds) the Stripe products, prices (by lookup key) and portal configurations from `src/lib/billing.ts`. Needs `STRIPE_SECRET_KEY`; use a test key |
| `npm run db:verify-existing -- <date>` | Marks users created before `<date>` as email-verified. Run once on an existing install before deploying email verification, or older accounts are locked out |

Check video output with `ffprobe` and `ffmpeg -i reel.mp4 -af ebur128=peak=true -f null -` (target −14 LUFS). Look at frames (`ffmpeg -ss <t> -i reel.mp4 -frames:v 1 f.jpg`) before calling visual work done.

## Layout

- `src/app/api/*`: route handlers. Every handler is wrapped in `handle()` and starts with `requireUser()` (`requireAdmin()` under `api/admin`; `api/billing/webhook` has no session and trusts only the Stripe signature; the public `api/invites/check` and `api/waitlist` are rate-limited by IP; `api/social/callback/[provider]` is a plain GET that checks `currentUser()` and the state cookie itself; the public `api/share/[id]/[file]` serves a render only while it is shared, and `api/share/[id]/report` is rate-limited by IP); project and render queries always filter by `userId` (`ownedProject()`).
- `src/components/editor/*`: the editor (Editor holds state and autosaves; Script, Timeline, Voice, Style, Render panels).
- `src/app/page.tsx` is the public landing page; `src/app/r/[id]` the public page of a shared reel.
- `src/lib/`: `env.ts` (all config), `i18n/` (interface texts: `{en,ne}/<area>.ts`, `getT()` in `server.ts`; `useT()`/`LangSwitch` in `src/components/i18n.tsx`), `share.ts` (share on/off, the public lookup, "make one like this"), `serve-file.ts` (streams a stored file with Range support), `mail.ts` + `mail-templates.ts` (verification and reset emails; `resend` (default when `RESEND_API_KEY` is set) or `ses` sends them, `log` prints them), `brand.ts` (product name, one constant), `account.ts` (data export, and removing a user's stored files before their account is deleted), `plans.ts` (plans and render costs) + `credits.ts` (the credit ledger: balance = sum of `credit_ledger`; `withUser()` locks the user and rolls their monthly period; spend in the transaction that queues a render, `refundRenders()` for failed or canceled ones), `limit.ts` (rate limits in Postgres), `billing.ts` (prices, regional price sets, Stripe lookup keys) + `stripe.ts` (client, price lookup) + `billing-webhook.ts` (Stripe events → plan and credits, idempotent), `admin.ts` (queries for `/admin` and `/admin/beta`: cost report, waitlist, codes, feedback, weekly review), `invites.ts` (invite codes, the waitlist and the monthly sign-up cap `currentSignupGate()`; the code travels in the `reels_invite` cookie into the Better Auth `user.create` hook), `examples.ts` (first-run example scripts), `brand-kit.ts` (kit fields, fonts, logo check) + `brand-kits.ts` (kit storage, plan limit, the snapshot a render keeps, `reelKit()` for templates), `social/` (`oauth.ts` Meta and Google login, `crypto.ts` `seal()`/`open()` for tokens, `accounts.ts`, `publish.ts` Facebook Reels / Instagram Reels / YouTube uploads, `posts.ts` the post queue: create, claim, run, retry), `analytics.ts` (server PostHog: `track()`, `captureError()`; never throw) + `analytics-client.ts` (`trackClient()`), `db/schema.ts`, `auth.ts`, `llm.ts` (script generation + model lists), `tts.ts` + `voices.ts` (voices; Microsoft voices use Azure, or Edge only with `ALLOW_EDGE_VOICES=true`; cached per engine+voice+speed+text under `cache/tts/`), `costs.ts` (price estimates and `recordCost()` into `job_cost`), `timeline.ts` (scene timing, word spread, SRT), `storage.ts` (local or S3), `styles.ts`.
- `src/worker/`: `index.ts` (render loops, the post loop every 15 s, the stale sweep), `queue.ts` (the `render` table is the queue: claim with `FOR UPDATE SKIP LOCKED`, heartbeats, cancel), `render-template.ts` (voice → timeline → frames → brand outro + Free end card → music + ducking → mux), `frames.ts`, `music.ts` (original synthesized beds), `render-director.ts` (Claude Code + Lemo-Opuscar).
- `templates/<id>/`: one canvas template per style (`style.json`, `index.html`, `main.js`) on the shared runtime `templates/_shared/reel.js`. `templates/_fonts/` is generated by `postinstall`; don't edit it. `templates/_endcard/` is the Free plan's end card and `templates/_outro/` a brand kit's outro, not styles (folders starting with `_` are hidden). A template's `demo.js` sets `window.REEL_DEMO`, used only when no reel is given.

## Rules

- Templates must be deterministic: `render(t)` draws the same frame for the same `t` (no `Date.now()`, no unseeded random, no state carried between frames). Captions break at sentence ends through `Reel.chunks()`/`Reel.endsSentence()`; never cut captions by length alone. They get `window.REEL` (size, duration, scenes with `start`, `end`, `voiceStart`, `voiceEnd`, `words`).
- Templates take colours through `Reel.accent()`/`Reel.accentOn()` and heading fonts through `Reel.head()` so brand kits apply, and keep captions out of `Reel.SAFE`. Check new layouts at 9:16, 1:1 and 16:9 (`SIZE=` for `npm run stills`).
- Social tokens are stored only through `seal()` (`src/lib/social/crypto.ts`) and never sent to the browser or logged. A post whose upload answer was lost is never retried (it could post twice): it fails and the user checks.
- Storage keys go through `isSafeKey()`; user files live under `u/<userId>/…`. Never build a file path from user input without it.
- A user's plan changes only through `changePlan()` (Stripe webhook, admin, the beta grant, or `grantAdminPlan()`, which gives accounts in `ADMIN_EMAILS` Pro when they sign up), so credits follow the plan rules. The beta ends lazily in `withUser()`.
- Analytics identify users by id only; never send an email or script text to PostHog.
- A hosted server never calls the Edge voice service: it isn't licensed for commercial use. Microsoft voices go through Azure; Edge only with `ALLOW_EDGE_VOICES=true`.
- Premium voices (`PREMIUM_PROVIDERS` in `plans.ts`) cost +1 credit (`renderCost()`) and need a paid plan, except the sample.
- Anything that costs us money (TTS, LLM, render time) gets a `recordCost()` row.
- Anything that costs credits or uses a monthly allowance goes through `src/lib/credits.ts` inside `withUser()`; never write a balance anywhere else.
- New ids come from `src/lib/ids.ts` (lowercase letters and digits, safe in paths and command lines).
- Child processes go through `run()` in `src/lib/media.ts` (no shell).
- `../lemo-opuscar` is a pinned third-party library (MIT): never edit it. The app uses its Python venv for the Kokoro voices and, self-hosted only, the Edge voices, and its styles for Director mode.
- Devanagari text must render with the Noto fonts; check Nepali output visually, not only English.
- Every user-visible string goes through the dictionaries (`getT()` / `useT()`), with the same key in `en` and `ne` (typecheck enforces it). Don't letter-space Devanagari: small section labels use the `eyebrow` class (mono caps in English, plain Mukta in Nepali). `/admin` stays English.
- Look ("Kagaz"): tokens live in `src/app/globals.css`. The `zinc` scale is remapped to warm paper-to-ink tones and `white` is the card paper, so use `zinc-*`, `white`, `paper`, `accent` (vermilion), `accent-soft` and `indigo` classes, never raw hex. Headings use `font-head` (Fraunces, Tiro Devanagari Hindi for Nepali; one weight, never faux-bold), body Mukta, mono JetBrains Mono, all self-hosted with `@fontsource`. Use `Logo`, `Card`, `Button`, `Field` and `inputCls` from `src/components/ui.tsx`; no emoji as icons.
- Errors: `handle()` answers unexpected errors with the generic message only (details go to the log and PostHog); never put internal error text in a response. Public IP rate limits use `clientIp()` (trusted proxy hops), never the first X-Forwarded-For address.
- Director mode: the Claude Code child gets an allowlisted environment (`pick()` in `render-director.ts`); never pass it `process.env`.
- Keep `README.md` and this file current when you change commands, layout or behaviour.
