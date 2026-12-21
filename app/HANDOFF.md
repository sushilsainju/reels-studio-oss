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
