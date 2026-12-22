# Step 2: Accounts Safe to Open — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Users can verify their email, reset a forgotten password, sign in with Google, export their data and delete their account, and the app has Terms and Privacy pages.

**Architecture:** Better Auth already handles sessions (`app/src/lib/auth.ts`). This step turns on its email verification, password reset, Google provider and delete-user features, and adds one mail module (`src/lib/mail.ts`) with three drivers: `resend` (Resend's HTTP API with plain `fetch`; the default sender for now), `ses` (Amazon SES v2) and `log` (prints the email, for development). New pages sit beside `/login` and `/signup` and reuse `AuthForm`'s styles (`src/components/ui.tsx`).

**Tech Stack:** Next.js 16, Better Auth 1.7, Drizzle + Postgres, `@aws-sdk/client-sesv2` (new), Vitest (new, dev only).

**Spec:** the SaaS plan (not in this repository) (Phase 1, item 2; decisions table). Branch: `step/2-accounts`.

## Global Constraints

- Every page and email is bilingual: Nepali first, then English (launch audience: everyone at once).
- Product name is undecided: write "Reels Studio" through one constant, `BRAND_NAME` in `src/lib/brand.ts`, so the rename is one line.
- No new runtime dependency except `@aws-sdk/client-sesv2`. Dev dependency: `vitest`.
- Secrets only from environment variables; `.env.example` lists every new variable with an empty value.
- Self-hosting keeps working with no email set up: with `MAIL_DRIVER` unset, mail goes to Resend when `RESEND_API_KEY` is set and to the log otherwise.
- `npm run typecheck` and `npm test` pass at the end of every task.

## Review Focus

1. **Existing users get locked out** when `requireEmailVerification` turns on (the current account has `email_verified = false`). Task 3 marks every user created before the change as verified.
2. **A Google sign-in with an email that already has a password account** should link to that account, not fail or create a second user. Task 4 tests the linking config.
3. **Deleting an account leaves files in storage.** Rows cascade, but rendered videos, posters and voice lines stay in S3/local disk. Task 5 removes every stored key before the user row goes.
4. **Reset and verification links pointing at the wrong host** behind a proxy. Every link is built from `env.appUrl` (`BETTER_AUTH_URL`); Task 2 tests that the email body contains exactly the URL Better Auth passes in.
5. **Account enumeration through "forgot password"**: the page shows the same message whether or not the email exists. Task 4 tests the copy is identical for both cases.

---

### Task 1: Test runner and mail module

**Files:**
- Modify: `app/package.json` (add `"test": "vitest run"`, devDependency `vitest`, dependency `@aws-sdk/client-sesv2`)
- Create: `app/vitest.config.ts` (node environment, `@` alias to `src`)
- Create: `app/src/lib/brand.ts`
- Create: `app/src/lib/mail.ts`
- Modify: `app/src/lib/env.ts` (add `mail: { driver: "log" | "ses", from: string }` from `MAIL_DRIVER` (default `"log"`) and `MAIL_FROM` (default `"Reels Studio <no-reply@localhost>"`))
- Modify: `app/.env.example`
- Test: `app/src/lib/mail.test.ts`

**Interfaces:**
- Produces: `export const BRAND_NAME = "Reels Studio"`; `export type Mail = { to: string; subject: string; text: string; html: string }`; `export async function sendMail(mail: Mail): Promise<void>`; `export function setMailTransport(t: (m: Mail) => Promise<void>): void` (test seam).

- [x] **Step 1: Write the failing tests**

```ts
test("log driver prints the recipient, subject and text", async () => {
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  await sendMail({ to: "a@example.com", subject: "Hi", text: "Link: https://x/y", html: "<p>x</p>" });
  expect(log.mock.calls.flat().join(" ")).toMatch(/a@example\.com.*Hi[\s\S]*https:\/\/x\/y/);
});
test("a transport set for tests receives the mail unchanged", async () => {
  const sent: Mail[] = [];
  setMailTransport(async (m) => { sent.push(m); });
  await sendMail({ to: "b@example.com", subject: "S", text: "T", html: "H" });
  expect(sent).toEqual([{ to: "b@example.com", subject: "S", text: "T", html: "H" }]);
});
```

- [x] **Step 2: Run** `cd app && npx vitest run src/lib/mail.test.ts` — Expected: FAIL (module not found).
- [x] **Step 3: Implement `sendMail`**: the `ses` driver sends with `SendEmailCommand` (`Content.Simple`, Text and Html parts, `FromEmailAddress: env.mail.from`, region from `env.s3.region`'s source `AWS_REGION`); the `log` driver prints `to`, `subject` and `text`. A transport set with `setMailTransport` replaces both.
- [x] **Step 4: Run** `npm test && npm run typecheck` — Expected: PASS.
- [x] **Step 5: Commit** `feat(mail): add mail module with log and SES drivers`

### Task 2: Email templates

**Files:**
- Create: `app/src/lib/mail-templates.ts`
- Test: `app/src/lib/mail-templates.test.ts`

**Interfaces:**
- Consumes: `Mail` (Task 1), `BRAND_NAME`.
- Produces: `verifyEmailMail(to: string, name: string, url: string): Mail`; `resetPasswordMail(to: string, name: string, url: string): Mail`.

- [x] **Step 1: Write the failing tests**: for each template, `text` and `html` contain the exact `url`, the Nepali line first and the English line after it, the user's name, and `BRAND_NAME`; `html` escapes the name (`name = "<b>x</b>"` appears as `&lt;b&gt;x&lt;/b&gt;`). Subjects: `"इमेल पुष्टि गर्नुहोस् / Confirm your email"` and `"पासवर्ड रिसेट / Reset your password"`. Reset mail says the link expires in 1 hour (`एक घण्टा` / `1 hour`).
- [x] **Step 2: Run** `npx vitest run src/lib/mail-templates.test.ts` — Expected: FAIL.
- [x] **Step 3: Implement** both functions: plain HTML (one button-style link, inline styles only), text version with the bare URL.
- [x] **Step 4: Run** `npm test` — Expected: PASS.
- [x] **Step 5: Commit** `feat(mail): bilingual verification and reset emails`

### Task 3: Email verification and password reset in Better Auth

**Files:**
- Modify: `app/src/lib/auth.ts`
- Create: `app/scripts/mark-existing-users-verified.ts` (+ `"db:verify-existing": "tsx scripts/mark-existing-users-verified.ts"` in package.json)
- Create: `app/src/app/verify-email/page.tsx`, `app/src/app/forgot-password/page.tsx`, `app/src/app/reset-password/page.tsx`
- Modify: `app/src/components/AuthForm.tsx` (sign-up goes to `/verify-email?email=…`; "Forgot password?" link on login; an "email not verified" error offers "Send the link again")
- Test: `app/src/lib/auth-config.test.ts`

**Interfaces:**
- Consumes: `sendMail`, `verifyEmailMail`, `resetPasswordMail`.
- Produces: `auth.options.emailVerification` and `auth.options.emailAndPassword.sendResetPassword` set; routes `/verify-email`, `/forgot-password`, `/reset-password?token=…`.

- [x] **Step 1: Write the failing tests** (import `auth`, set a capturing transport): `auth.options.emailAndPassword.requireEmailVerification === true`; `auth.options.emailVerification.sendOnSignUp === true`; `autoSignInAfterVerification === true`; calling `auth.options.emailVerification.sendVerificationEmail({ user: { email: "u@example.com", name: "U" }, url: "https://app.example.com/v?t=1", token: "1" })` sends one mail to `u@example.com` whose text contains that exact URL; same for `sendResetPassword` with the reset template; `resetPasswordTokenExpiresIn === 3600`.
- [x] **Step 2: Run** `npx vitest run src/lib/auth-config.test.ts` — Expected: FAIL.
- [x] **Step 3: Implement** the config: `emailAndPassword: { …, requireEmailVerification: true, resetPasswordTokenExpiresIn: 3600, sendResetPassword }`, `emailVerification: { sendOnSignUp: true, autoSignInAfterVerification: true, sendVerificationEmail }`, `rateLimit: { enabled: true }`. Pages use `authClient.sendVerificationEmail({ email, callbackURL: "/projects" })`, `authClient.requestPasswordReset({ email, redirectTo: "/reset-password" })` and `authClient.resetPassword({ newPassword, token })` (check names against the installed Better Auth 1.7 docs). Forgot-password shows one message for every email: "यदि यो इमेलमा खाता छ भने, लिंक पठाइएको छ। / If an account exists for this email, we've sent a link."
- [x] **Step 4: Implement the script**: `update "user" set email_verified = true where created_at < $1` with the date passed as an argument; prints the number of rows changed. Run it once on every existing install **before** deploying this branch.
- [x] **Step 5: Run** `npm test && npm run typecheck`, then by hand with `MAIL_DRIVER=log`: sign up → link printed in the server log → open it → lands signed in on `/projects`; forgot password → printed link → new password → sign in works, old password fails. Expected: all pass.
- [x] **Step 6: Commit** `feat(auth): email verification and password reset`

### Task 4: Google sign-in

**Files:**
- Modify: `app/src/lib/auth.ts`, `app/src/lib/env.ts` (`google: { clientId, clientSecret }` from `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`), `app/.env.example`
- Modify: `app/src/components/AuthForm.tsx` (a "Continue with Google" button, shown only when the server says Google is configured: pass `googleEnabled` from the page)
- Test: `app/src/lib/auth-config.test.ts` (add)

**Interfaces:**
- Produces: `auth.options.socialProviders.google` present only when both env values are set; `auth.options.account.accountLinking = { enabled: true, trustedProviders: ["google"] }`.

- [x] **Step 1: Write the failing tests**: with both env values set (re-import the module after `vi.stubEnv`), `socialProviders.google.clientId` equals the stub; with them unset, `socialProviders` has no `google`; `account.accountLinking.trustedProviders` equals `["google"]`.
- [x] **Step 2: Run** — Expected: FAIL.
- [x] **Step 3: Implement**; button calls `authClient.signIn.social({ provider: "google", callbackURL: "/projects" })`. Google-created users count as verified (Google confirms the address).
- [x] **Step 4: Run** tests and typecheck — Expected: PASS. By hand (needs a Google OAuth client with redirect `<BETTER_AUTH_URL>/api/auth/callback/google`): new Google user lands on `/projects`; a Google sign-in with the email of an existing password account opens that same account (same project list).
- [x] **Step 5: Commit** `feat(auth): sign in with Google`

### Task 5: Export my data and delete my account

**Files:**
- Create: `app/src/lib/account.ts`
- Create: `app/src/app/api/account/export/route.ts`
- Create: `app/src/app/settings/account/page.tsx` (link from `src/components/Header.tsx`)
- Modify: `app/src/lib/auth.ts` (`user: { deleteUser: { enabled: true, beforeDelete } }`)
- Test: `app/src/lib/account.test.ts`

**Interfaces:**
- Consumes: `storage.remove(key)` (`src/lib/storage.ts`), `db`, `project`, `render` tables, `requireUser()` (`src/lib/http.ts`).
- Produces: `storedKeysFor(userId: string): Promise<string[]>` (every storage key referenced by the user's projects and renders: video, poster, voice lines, uploads); `removeUserFiles(userId: string): Promise<{ removed: number; failed: string[] }>`; `exportUserData(userId: string): Promise<AccountExport>` where `AccountExport = { user: { id, name, email, createdAt }, projects: Array<{ id, title, script: unknown, createdAt, renders: Array<{ id, status, createdAt, videoUrl: string | null }> }> }`.

- [x] **Step 1: Write the failing tests** (Postgres from `TEST_DATABASE_URL`, skipped when unset; insert a user with one project and two renders): `storedKeysFor` returns exactly the keys inserted, with no duplicates and none from another user; `removeUserFiles` calls `storage.remove` once per key (spy) and reports a key whose removal throws in `failed` without stopping; `exportUserData` contains the project's script and both renders, and never the password hash or session tokens.
- [x] **Step 2: Run** `npx vitest run src/lib/account.test.ts` — Expected: FAIL.
- [x] **Step 3: Implement** the three functions (read the key columns from `src/lib/db/schema.ts`; collect keys before any row is deleted). `beforeDelete` calls `removeUserFiles` and logs `failed`. The export route returns JSON with `Content-Disposition: attachment; filename="reels-studio-export.json"`. The settings page: "Download my data" and "Delete my account" (asks for the password, calls `authClient.deleteUser({ password })`, then goes to `/`; a Google-only user confirms by typing their email instead, using Better Auth's fresh-session rule).
- [x] **Step 4: Run** tests and typecheck — Expected: PASS. By hand: delete a test account; its files are gone from storage and it can no longer sign in.
- [x] **Step 5: Commit** `feat(account): export data and delete account`

### Task 6: Terms and Privacy pages

**Files:**
- Create: `app/src/app/terms/page.tsx`, `app/src/app/privacy/page.tsx`
- Modify: `app/src/components/AuthForm.tsx` (sign-up line: "By creating an account you agree to the Terms and Privacy Policy", both linked)

- [x] **Step 1: Write the pages**: bilingual drafts covering what the app stores (account, scripts, generated audio and video), third parties it sends data to (AI providers chosen by the user, voice provider, AWS), retention and deletion (Task 5), acceptable use (no hate, harassment, impersonation, or financial claims presented as advice), and a contact address placeholder. Mark the top of each page "Draft, not yet reviewed by a lawyer" until it is.
- [x] **Step 2: Run** `npm run typecheck && npm run build` — Expected: PASS; `/terms` and `/privacy` render without signing in.
- [x] **Step 3: Commit** `docs(legal): draft terms and privacy pages`

---

## Before this goes live

- Resend (chosen 19 Dec): verify the sending domain in Resend (needs the product name and domain, still undecided), set `RESEND_API_KEY` and `MAIL_FROM`. Until then Resend only delivers to the account owner's address from `onboarding@resend.dev`. SES stays available (`MAIL_DRIVER=ses`) if volume makes it cheaper.
- Google OAuth client: create it in Google Cloud for the production URL.
- Run `npm run db:verify-existing -- <deploy date>` on each existing install before deploying.
