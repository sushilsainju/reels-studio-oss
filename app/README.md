# Reels Studio

A web app for making short narrated videos (reels, shorts) in Nepali, Hindi or English.

- **Script:** type it scene by scene, or generate it with Claude, OpenAI, Gemini or a local Ollama model. Every scene has narration, an on-screen heading, a highlight word, up to 4 labels and optional subtitle text.
- **Timeline:** see each scene on the clock, voice scenes one by one or all at once, and play the whole voice-over.
- **Voices:** Microsoft neural voices (Nepali Sagar and Hemkala, Hindi, English) through Azure AI Speech, or the free Edge service when self-hosting; Kokoro (English, offline); premium Gemini TTS and OpenAI TTS (+1 credit a render, paid plans). Every voice has a sample button.
- **Styles:** three built-in templates that render in 1–3 minutes (Paper Steps, Bold Captions, Diya Glow), and Director mode: Claude Code directs a custom film in any of the 100 Lemo-Opuscar styles (30–60 minutes).
- **Output:** 9:16, 1:1 or 16:9 MP4 at 30 fps with music, loudness set to −14 LUFS, burned-in captions, an `.srt` file and a poster image.
- **Accounts:** email and password sign-in; every user sees only their own reels.

## Run it on the Mac

The app expects the Lemo-Opuscar library next to it (`../lemo-opuscar`, already set up by the Reels folder's `setup-mac.sh`), because the free voices run through its voice tools.

```sh
sh ~/Documents/Work/Stock/Reels/app/scripts/setup-mac.sh   # once: Postgres, packages, browser, database tables
cd ~/Documents/Work/Stock/Reels/app && npm run dev:all      # web app + render worker
```

Open http://localhost:3000, create an account, and press **New reel**. To offer AI script writing, put one or more keys in `.env.local` (`ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `GEMINI_API_KEY`, or `OLLAMA_BASE_URL=http://localhost:11434`) and restart.

## How it works

```
browser ── Next.js (pages + API routes) ── Postgres (users, projects, renders = the job queue)
                                    │
                                    └── storage (local disk or S3): videos, posters, subtitles, cached voice takes
render worker (npm run worker) ── claims queued renders (FOR UPDATE SKIP LOCKED)
   template mode: voice each scene (cached) → timeline → headless Chrome draws templates/<style> frame by frame
                  → ffmpeg H.264 → original music bed ducked under the voice → −14 LUFS → MP4 + SRT + poster
   director mode: voice each scene → BRIEF.md → `claude -p` with Lemo-Opuscar → upload the film
```

**Plans and credits.** `src/lib/plans.ts` holds the plans (Free, Creator, Pro). A template reel costs 1 credit, taken when the render is queued and given back if it fails or is canceled. The balance is the sum of `credit_ledger`; plan credits arrive at the start of each monthly period and the unused ones expire at its end, while credits an admin adds never expire. A plan also sets the longest reel, the resolution (Free renders at 720p), AI scripts per month and renders at once. Admins (`ADMIN_EMAILS`) get Pro when they sign up and manage users at `/admin`, which also shows what each kind of job costs (estimates recorded per job in `job_cost`, prices in `src/lib/costs.ts`).

**Billing.** Stripe, with prices in `src/lib/billing.ts`: Creator and Pro monthly or yearly, and credit packs, in a Standard and a cheaper South Asia set chosen from the visitor's country (the CDN's country header). `/pricing` shows them; checkout and the Stripe customer portal handle paying, switching and cancelling; the webhook (`/api/billing/webhook`) keeps each user's plan in step with Stripe, adds bought credits, takes them back when a pack is refunded, and emails the admins about disputes. Stripe Tax stays off until `STRIPE_TAX=true`. Free renders end with a short "Made with Reels Studio" card. Without Stripe keys, payments are simply off.

**Posting.** Creator and Pro connect Facebook Pages, Instagram business accounts (through one Meta login) and YouTube channels at `/settings/connections`, then post a finished reel from the editor: now, or scheduled up to 60 days ahead on Pro. The worker publishes due posts every 15 seconds (`social_post` is the queue), retries up to 3 times, never retries after an upload whose answer was lost (it could post twice), and emails the user when a post fails. Tokens are stored encrypted (`SOCIAL_ENCRYPTION_KEY`). Without the Meta or Google keys the Connect buttons say "not set up".

**Languages.** The whole interface (except `/admin`) switches between Nepali and English: the header and auth pages have a नेपाली | English switch, stored in the `reels_lang` cookie; without it the browser's language decides (Nepali or Hindi → Nepali). Every string lives in `src/lib/i18n/{en,ne}/<area>.ts`; the Nepali file must have every key the English one has, or typecheck fails. Server code uses `getT()` (`src/lib/i18n/server.ts`), client components `useT()` (`src/components/i18n.tsx`).

**Sharing.** A finished render can be shared from the editor: its public page `/r/<id>` plays the video and has a "make one like this" button that copies the script, style and voice into a new project (through sign-up for visitors). Turning sharing off makes the page and its video 404 again. Visitors can report a shared reel; the report goes to `ADMIN_EMAILS`.

**Landing page.** `/` is the public home page in both languages. Its example reels are whatever `public/examples/<exampleId>-<ne|en>.mp4` holds, made with `npm run examples -- <ne|en> <provider> <voiceId>` from the first-run example scripts (never with Edge voices: these are marketing).

**Look.** The interface uses the "Kagaz" theme: warm paper, ink text, one vermilion accent and deep indigo, with Fraunces and Tiro Devanagari Hindi for headings and Mukta for text, all self-hosted. The tokens are in `src/app/globals.css` (the Tailwind `zinc` scale is remapped to the paper tones), the shared pieces in `src/components/ui.tsx`.

**Brand kits.** Creator gets 1 kit, Pro 5 (`/settings/brand`): a logo (PNG, JPEG or WebP), two colours, a heading font from a bundled list and an optional outro card. A project picks its kit in the Style panel; every template then uses the kit's colours and font, draws the logo, and the outro is joined after the reel.

| Folder | What is in it |
| --- | --- |
| `src/app` | Pages (`/projects`, `/projects/[id]` editor) and API routes |
| `src/components/editor` | Script, timeline, voice, style and render panels |
| `src/lib` | Database schema (Drizzle), auth (Better Auth), LLM and TTS providers, storage, timeline, brand kits |
| `src/lib/i18n` | Interface texts, one file per area and language |
| `src/lib/social` | OAuth for Meta and Google, token encryption, publishing to Facebook Reels, Instagram Reels and YouTube, the post queue |
| `src/worker` | Job queue, template renderer, music synthesis, Director mode |
| `templates/<id>` | One canvas template per style (10): `style.json`, `index.html`, `main.js`, optional `demo.js` |

### Adding a template

Copy a folder in `templates/`, change `style.json` (`id`, `name`, `description`, `music`: `plucks`, `pulse` or `drone`, `scriptHint`), `demo.js` (the scenes it shows when opened without a reel) and `main.js`. The page gets `window.REEL` (size, duration, scenes with their times and word timings) and calls `Reel.start(draw, fonts)`; `draw(t)` must always draw the same frame for the same `t`. Preview it with `npm run stills -- <id> 2 5 8`, which writes frames to `/tmp/t/`; add `SIZE=1080x1080` or `SIZE=1920x1080` for the other aspects and `KIT=1 KIT_LOGO=logo.png` for a demo brand kit. For captions use `Reel.chunkAt(scene, t, maxChars)`: it breaks at sentence ends like the SRT does (`npm run check:captions`). Keep captions out of `Reel.SAFE` (the bottom 400 px and right 140 px of a vertical reel). Take colours through `Reel.accent(own)` / `Reel.accentOn(background, own)` and heading fonts through `Reel.head(...)` so brand kits apply; the runtime draws the kit's logo top right (move it with `Reel.start(draw, fonts, { logo: {...} })`). Add a 360×640 preview at `public/styles/<id>.jpg`.

## Hosting it for other people

`docker compose up -d --build` runs Postgres, the web app and the worker on one server (copy `.env.example` to `.env` first and set `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` and your keys). For more than one server:

- Use a managed Postgres and `STORAGE_DRIVER=s3` so the web app and workers share files.
- Run as many template workers as you need (`RENDER_CONCURRENCY` per worker); each render takes about one CPU core for 20–60 seconds.
- Run Director workers separately, each in its own container with no host mounts: Claude Code gets shell access there, and every film costs Anthropic API credits. Limit who can use it with `DIRECTOR_ALLOWED_EMAILS`.
- Put the app behind HTTPS. `SIGNUP_ENABLED=invite` runs a private beta: people join the waitlist at `/waitlist`, admins invite them from `/admin/beta` (or make a shared code there), and invited users get Creator free for `BETA_DAYS` days, then drop to Free. `SIGNUP_ENABLED=0` closes sign-up. With open sign-up, `SIGNUP_MONTHLY_CAP` (default 500) limits new accounts per calendar month; after that the sign-up page asks for an invite code and points to the waitlist, until the next month.
- Product analytics and error tracking: set `NEXT_PUBLIC_POSTHOG_KEY` (and `NEXT_PUBLIC_POSTHOG_HOST` for the US cloud) before `npm run build`. Off when empty. Users are identified by id only; inputs are masked in session recordings.

## Not done yet

- Card payments only (Stripe); eSewa and Khalti wait for a Nepali business entity.
- Word timings are spread by word length, not measured; forced alignment (WhisperX) would sync captions exactly.
- Without `AZURE_SPEECH_KEY`, Microsoft's voices need `ALLOW_EDGE_VOICES=true` and go through edge-tts, an unofficial client that is not licensed for commercial use: fine for your own reels, not for a hosted product.
- Posting needs Meta App Review and Google's OAuth verification before strangers can use it (HANDOFF.md, step 7). TikTok is not built yet.
