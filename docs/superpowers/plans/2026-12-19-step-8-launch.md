# Step 8: Public launch

> Status: IN PROGRESS (started 21 Dec). Branch: `step/8-launch` (from `main` after step 7).

**Spec:** the SaaS plan (not in this repository). **Depends on:** steps 2–7. Hosting (step 1) comes after this step.

**Goal:** Anyone can find, understand, try and pay for the product.

## Decisions (21 Dec)

- **Name:** keep "Reels Studio" for now; renaming later is `BRAND_NAME` plus the domain. No domain, SES or Google OAuth domain work in this step.
- **Interface language:** the whole app switches between Nepali and English. Emails already carry both languages and stay as they are. Admin pages (`/admin`) stay in English (staff only). The legal pages stay in English as the binding text.
- **Free sign-ups:** open, capped at 500 new accounts per calendar month (`SIGNUP_MONTHLY_CAP`); beyond the cap new people get the waitlist. Basis: a Free user at their limits costs about $0.05–0.10 a month in voice and AI.
- **Hosting:** build and test everything locally now; step 1 (AWS) and the domain come next.

## Design

- **i18n:** typed dictionaries per area, `src/lib/i18n/{en,ne}/<area>.ts`; `ne` must have every key `en` has (the type checker enforces it). The locale comes from the `reels_lang` cookie, else the browser's Accept-Language (ne or hi → Nepali), else English. Server code calls `getT()`, client code `useT()` (the root layout passes one dictionary down). A switch in the header and on the landing page sets the cookie.
- **Share pages:** the owner turns sharing on per render; `/r/<renderId>` shows the video, title and a "make one like this" button that copies the script into a new project (after sign-up). Open Graph tags use the poster. The video is served only while sharing is on. A report link emails the admins (rate-limited).
- **Open sign-ups:** `SIGNUP_ENABLED=1` plus the monthly cap, checked in the sign-up page and in the Better Auth `user.create` hook.
- **Landing:** `/` in both languages: hero with real reels made with the product, how it works, templates, regional pricing, FAQ, sign-up.

## Tasks

- [x] **1. i18n infrastructure:** dictionaries, locale resolution, `getT()`/`useT()`, language switch, `<html lang>`.
- [x] **2. Translate the app:** auth, header, projects, editor, settings (account, connections, brand), pricing, feedback, waitlist; user-facing API errors in `src/lib`.
- [x] **3. Landing page** with example reels, pricing, FAQ.
- [x] **4. Share pages** with remix and report.
- [x] **5. Open sign-ups** with the monthly cap.
- [~] **6. Launch content (English done; Nepali waits for the Azure key):** reels made with the product for the landing page and the product's own pages.
- [x] **7. Docs and checks.**

**Done when:** a stranger can arrive, read the landing page in their language, sign up, make a reel, share it and upgrade without help.
