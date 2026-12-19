import { afterEach, describe, expect, test } from "vitest";
import { auth } from "./auth";
import { type Mail, setMailTransport } from "./mail";

const capture = () => {
  const sent: Mail[] = [];
  setMailTransport(async (m) => { sent.push(m); });
  return sent;
};
afterEach(() => setMailTransport(null));

const user = { id: "u1", email: "u@example.com", name: "U", emailVerified: false, createdAt: new Date(), updatedAt: new Date() };

describe("email verification and password reset", () => {
  const o = auth.options;

  test("sign-in needs a verified email, and the link is sent on sign-up", () => {
    expect(o.emailAndPassword?.requireEmailVerification).toBe(true);
    expect(o.emailVerification?.sendOnSignUp).toBe(true);
    expect(o.emailVerification?.autoSignInAfterVerification).toBe(true);
  });

  test("reset links last one hour", () => {
    expect(o.emailAndPassword?.resetPasswordTokenExpiresIn).toBe(3600);
  });

  test("verification mail goes to the user with Better Auth's exact URL", async () => {
    const sent = capture();
    const url = "https://app.example.com/api/auth/verify-email?token=1&callbackURL=%2Fprojects";
    await o.emailVerification!.sendVerificationEmail!({ user, url, token: "1" });
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe("u@example.com");
    expect(sent[0].subject).toMatch(/Confirm your email/);
    expect(sent[0].text).toContain(url);
  });

  test("reset mail goes to the user with Better Auth's exact URL", async () => {
    const sent = capture();
    const url = "https://app.example.com/api/auth/reset-password/tok?callbackURL=%2Freset-password";
    await o.emailAndPassword!.sendResetPassword!({ user, url, token: "tok" });
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe("u@example.com");
    expect(sent[0].subject).toMatch(/Reset your password/);
    expect(sent[0].text).toContain(url);
  });
});
