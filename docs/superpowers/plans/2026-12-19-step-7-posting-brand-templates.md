# Step 7: Posting, brand kit and templates

> Status: IN PROGRESS. Branch: `step/7-posting-brand-templates` (from `main` after steps 2–6 merged).

**Spec:** the SaaS plan (not in this repository). **Done when:** a Creator user posts a reel to a Facebook Page and Instagram from the app, and a Pro user schedules one for tomorrow.

## Decisions (21 Dec)

- **Meta app:** reuse SupoClipper's Meta app (`META_APP_ID`, `META_APP_SECRET`, `META_CONFIG_ID`; the `INSTAGRAM_*` names also work so its keys can be copied as they are). Users see "SupoClipper" on Meta's consent screen. Its login configuration covers only Instagram today: Facebook Page Reels needs `pages_show_list`, `pages_read_engagement`, `pages_manage_posts` and `business_management` added (or a new configuration), and App Review for those before anyone outside the app's testers can connect.
- **Platforms:** Facebook Page Reels and Instagram, then YouTube Shorts. TikTok moves to a later step.
- **Templates:** 7 new, one per launch audience, 10 in total, each with a preview.
- **Brand kit:** logo, colours, a font pick from bundled fonts, outro card. No font uploads. Creator 1 kit, Pro 5.

## Design

- **Rewrite, not port.** SupoClipper's publishing is 4.9k lines of Python with no Facebook Page Reels and one Instagram account per login. Keep its patterns: tokens encrypted at rest (AES-256-GCM), conditional claim of a post, no retry after an ambiguous outcome (the upload was sent but the answer lost), a few retries for retryable errors.
- **Uploads are pushed, not pulled:** Facebook Reels and Instagram both take resumable uploads to `rupload.facebook.com`, so Meta never needs a public URL for our files (works from a laptop too). YouTube: resumable upload.
- **One Meta login, many accounts:** `/me/accounts` lists the user's Pages with Page tokens and each Page's linked Instagram business account. Every Page and every Instagram account becomes a `social_account` row; the post dialog picks among them.
- **Worker publishes.** The render worker also claims due posts (`FOR UPDATE SKIP LOCKED`) every 15 s. "Post now" is a post due now; scheduling (Pro) sets a later time. Up to 3 attempts; failure email to the user.
- **Brand kit reaches templates as `REEL.kit`** (colours, fonts, logo as a data URL, outro). The shared runtime gives templates `Reel.kit` helpers; the outro is a separate card rendered after the reel, like the Free end card.

## Tasks

- [x] **1. Social accounts:** env, `social_account` table, token crypto, Meta and Google OAuth connect/callback (state cookie), `/settings/connections` page, disconnect.
- [x] **2. Publishing:** `social_post` table, providers (Facebook Reels, Instagram Reels, YouTube), worker loop with claim, retries, ambiguous guard and failure email, post dialog on finished renders (Creator post now, Pro schedule), post status list. Tests against faked APIs.
- [x] **3. Brand kit:** `brand_kit` table, settings page (logo upload, colours, fonts, outro), plan limits, pick per project, applied by the runtime and all templates, outro card.
- [x] **4. Templates:** news-bulletin, stock-card (Market Card), quote-card, festival-greeting, top-list, before-after, product-promo; previews in the style picker; Nepali checked by eye.
- [x] **5. Docs and checks:** `.env.example`, README, CLAUDE.md, HANDOFF (Meta configuration steps), typecheck, build, tests, live check of everything that runs without real Meta keys.
