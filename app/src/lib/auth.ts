import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { db } from "./db";
import { account, session, user, verification } from "./db/schema";
import { removeUserFiles } from "./account";
import { env, googleEnabled } from "./env";
import { sendMail } from "./mail";
import { resetPasswordMail, verifyEmailMail } from "./mail-templates";

export const auth = betterAuth({
  baseURL: env.appUrl,
  secret: process.env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: "pg", schema: { user, session, account, verification } }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    disableSignUp: !env.signupEnabled,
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
  rateLimit: { enabled: true },
  plugins: [nextCookies()],
});
