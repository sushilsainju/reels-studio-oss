import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { db } from "./db";
import { account, authRateLimit, session, user, verification } from "./db/schema";
import { removeUserFiles } from "./account";
import { track } from "./analytics";
import { grantAdminPlan, grantBeta } from "./credits";
import { env, googleEnabled } from "./env";
import { consumeInvite, currentSignupGate, INVITE_COOKIE } from "./invites";
import { sendMail } from "./mail";
import { resetPasswordMail, verifyEmailMail } from "./mail-templates";

export const auth = betterAuth({
  baseURL: env.appUrl,
  secret: process.env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: "pg", schema: { user, session, account, verification, rateLimit: authRateLimit } }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    disableSignUp: env.signupMode === "closed",
    requireEmailVerification: true,
    resetPasswordTokenExpiresIn: 3600,
    sendResetPassword: ({ user, url }) => sendMail(resetPasswordMail(user.email, user.name, url)),
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: ({ user, url }) => sendMail(verifyEmailMail(user.email, user.name, url)),
  },
  socialProviders: googleEnabled() ? { google: { clientId: env.google.clientId, clientSecret: env.google.clientSecret } } : {},
  account: {
    // Google confirms the address, so its login joins an existing account with the same email,
    // but only once that account's email is verified (else a stranger could pre-register it).
    accountLinking: { enabled: true, trustedProviders: ["google"], requireLocalEmailVerified: true },
  },
  user: {
    deleteUser: {
      enabled: true,
      // Rows cascade with the user, but files in storage don't: remove them while their keys can still be read.
      beforeDelete: async (u) => {
        const { removed, failed } = await removeUserFiles(u.id);
        if (failed.length) console.error(`[account] deleting ${u.id}: ${failed.length} file(s) not removed`, failed);
        else console.info(`[account] deleting ${u.id}: removed ${removed} file(s)`);
      },
    },
  },
  databaseHooks: {
    user: {
      create: {
        // Covers email and Google sign-up alike. In the private beta an invite code (checked earlier by /api/invites/check) is used up here.
        before: async (u, ctx) => {
          // Admins can always sign up, so an invite-only server can get its first admin.
          if (env.adminEmails.includes(u.email.toLowerCase())) return;
          const gate = await currentSignupGate();
          if (gate === "closed") throw new APIError("FORBIDDEN", { message: "Sign-up is closed." });
          if (gate === "open") return;
          const code = ctx?.getCookie(INVITE_COOKIE);
          if (!code || !(await consumeInvite(code))) {
            throw new APIError("FORBIDDEN", { message: "निम्तो कोड चाहिन्छ / Sign-up needs an invite code. Join the waitlist at /waitlist." });
          }
        },
        after: async (u) => {
          const admin = env.adminEmails.includes(u.email.toLowerCase());
          if (admin) await grantAdminPlan(u.id);
          else if (env.signupMode === "invite") await grantBeta(u.id, env.betaDays);
          track(u.id, "sign_up", { invited: env.signupMode === "invite" });
        },
      },
    },
  },
  rateLimit: {
    enabled: true,
    storage: "database",
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/sign-up/email": { window: 3600, max: 10 },
      "/request-password-reset": { window: 3600, max: 5 },
      "/send-verification-email": { window: 3600, max: 5 },
    },
  },
  // Behind a load balancer, list its addresses so the client IP can be read from X-Forwarded-For.
  advanced: { ipAddress: { trustedProxies: env.trustedProxies.length ? env.trustedProxies : undefined } },
  plugins: [nextCookies()],
});
