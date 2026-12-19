"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { AuthShell, ErrorNote, InfoNote } from "./AuthForm";
import { Button, Field, inputCls } from "./ui";

const backToLogin = <p className="text-center text-sm"><Link className="text-accent underline" href="/login">साइन इनमा फर्कनुहोस् / Back to sign in</Link></p>;

export function VerifyEmail({ email }: { email: string }) {
  const [state, setState] = useState<"idle" | "busy" | "sent" | "error">("idle");
  async function resend() {
    setState("busy");
    const res = await authClient.sendVerificationEmail({ email, callbackURL: "/projects" });
    setState(res.error ? "error" : "sent");
  }
  return (
    <AuthShell title="इमेल हेर्नुहोस् / Check your email">
      <p className="text-sm text-zinc-700">
        {email ? <><b>{email}</b> मा</> : "तपाईंको इमेलमा"} पुष्टि गर्ने लिंक पठाइएको छ। लिंक खोलेपछि तपाईं सिधै साइन इन हुनुहुन्छ।
      </p>
      <p className="text-sm text-zinc-700">We sent a confirmation link{email ? <> to <b>{email}</b></> : ""}. Opening it signs you in.</p>
      {state === "sent" && <InfoNote>लिंक फेरि पठाइयो। / We sent the link again.</InfoNote>}
      {state === "error" && <ErrorNote>पठाउन सकिएन, केही बेरपछि प्रयास गर्नुहोस्। / Couldn&apos;t send it. Try again in a moment.</ErrorNote>}
      {email && state !== "sent" && <Button className="w-full" onClick={resend} disabled={state === "busy"}>लिंक फेरि पठाउनुहोस् / Send the link again</Button>}
      {backToLogin}
    </AuthShell>
  );
}

export function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("busy");
    // Same message whatever happens, so the page can't be used to find out who has an account.
    await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" }).catch(() => {});
    setState("done");
  }
  return (
    <AuthShell onSubmit={submit} title="पासवर्ड बिर्सनुभयो? / Forgot password?">
      {state === "done" ? (
        <InfoNote>यदि यो इमेलमा खाता छ भने, लिंक पठाइएको छ। / If an account exists for this email, we&apos;ve sent a link.</InfoNote>
      ) : (
        <>
          <Field label="इमेल / Email"><input className={inputCls} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></Field>
          <Button type="submit" variant="primary" className="w-full" disabled={state === "busy"}>लिंक पठाउनुहोस् / Send reset link</Button>
        </>
      )}
      {backToLogin}
    </AuthShell>
  );
}

export function ResetPassword({ token, invalid }: { token: string; invalid: boolean }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!token || invalid) {
    return (
      <AuthShell title="लिंक चलेन / Link expired">
        <ErrorNote>यो लिंक पुरानो भयो वा पहिल्यै प्रयोग भइसक्यो। / This link has expired or was already used.</ErrorNote>
        <p className="text-center text-sm"><Link className="text-accent underline" href="/forgot-password">नयाँ लिंक माग्नुहोस् / Ask for a new link</Link></p>
      </AuthShell>
    );
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    const res = await authClient.resetPassword({ newPassword: password, token });
    setBusy(false);
    if (res.error) setError(res.error.message ?? "That didn't work.");
    else router.push("/login?reset=1");
  }
  return (
    <AuthShell onSubmit={submit} title="नयाँ पासवर्ड / New password">
      <Field label="नयाँ पासवर्ड / New password" hint="कम्तीमा ८ अक्षर / At least 8 characters.">
        <input className={inputCls} type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
      </Field>
      {error && <ErrorNote>{error}</ErrorNote>}
      <Button type="submit" variant="primary" className="w-full" disabled={busy}>पासवर्ड बदल्नुहोस् / Change password</Button>
    </AuthShell>
  );
}
