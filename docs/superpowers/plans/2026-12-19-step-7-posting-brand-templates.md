# Step 7: Posting, brand kit and templates

> Outline. Status: NOT STARTED. Branch: `step/7-posting-brand-templates`. Expand into a full task-by-task plan (superpowers:writing-plans) when the step starts.

**Spec:** `docs/saas-plan.md`. **Depends on:** steps 3–4

**Goal:** Paid users post straight to social platforms, their reels carry their brand, and there are templates for each launch audience.

## Tasks

1. **Facebook Page Reels and Instagram** (Meta Graph API, the SupoClipper Meta app, Unified Login): connect account, post now (Creator), schedule (Pro), status and errors on the project page.
2. **YouTube Shorts** (Data API), then **TikTok** (Content Posting API; private until TikTok's audit).
3. **Scheduler:** a worker cron that publishes due posts, with retries and a failure email.
4. **Brand kit:** logo, colours, fonts, intro/outro card per kit (Creator 1, Pro 5), applied by every template.
5. **Templates:** 10–15 for the launch audiences (news bulletin, stock card, quote, festival greeting, how-to, listicle, before/after), each with a preview in a gallery.

**Done when:** a Creator user posts a reel to a Facebook Page and Instagram from the app, and a Pro user schedules one for tomorrow.
