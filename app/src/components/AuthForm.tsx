"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { BRAND_NAME } from "@/lib/brand";
import { Button, Field, inputCls } from "./ui";

/** Card layout shared by sign-in, sign-up and the email/password pages. */
export function AuthShell({ title, onSubmit, children }: { title: ReactNode; onSubmit?: (e: React.FormEvent) => void; children: ReactNode }) {
  const inner = (
    <>
      <div>
        <p className="font-mono text-xs tracking-widest text-accent">{BRAND_NAME.toUpperCase()}</p>
        <h1 className="mt-1 text-2xl font-semibold">{title}</h1>
      </div>
      {children}
    </>
  );
  const cls = "w-full max-w-sm space-y-4 rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm";
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      {onSubmit ? <form onSubmit={onSubmit} className={cls}>{inner}</form> : <div className={cls}>{inner}</div>}
    </main>
  );
}

export const ErrorNote = ({ children }: { children: ReactNode }) => <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{children}</p>;
export const InfoNote = ({ children }: { children: ReactNode }) => <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{children}</p>;

export function AuthForm({ mode, notice }: { mode: "login" | "signup"; notice?: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [unverified, setUnverified] = useState(false);
  const [resent, setResent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null); setUnverified(false); setResent(false);
    if (mode === "signup") {
      const res = await authClient.signUp.email({ name: name || email.split("@")[0], email, password, callbackURL: "/projects" });
      setBusy(false);
      if (res.error) setError(res.error.message ?? "That didn't work.");
      else router.push(`/verify-email?email=${encodeURIComponent(email)}`);
      return;
    }
    const res = await authClient.signIn.email({ email, password });
    setBusy(false);
    if (res.error?.code === "EMAIL_NOT_VERIFIED") setUnverified(true);
    else if (res.error) setError(res.error.message ?? "That didn't work.");
    else { router.push("/projects"); router.refresh(); }
  }

  async function resend() {
    setBusy(true);
    const res = await authClient.sendVerificationEmail({ email, callbackURL: "/projects" });
    setBusy(false);
    if (res.error) setError(res.error.message ?? "That didn't work.");
    else setResent(true);
  }

  return (
    <AuthShell onSubmit={submit} title={mode === "signup" ? "खाता खोल्नुहोस् / Create your account" : "साइन इन / Sign in"}>
      {notice && <InfoNote>{notice}</InfoNote>}
      {mode === "signup" && <Field label="नाम / Name"><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></Field>}
      <Field label="इमेल / Email"><input className={inputCls} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></Field>
      <Field label="पासवर्ड / Password" hint={mode === "signup" ? "कम्तीमा ८ अक्षर / At least 8 characters." : undefined}>
        <input className={inputCls} type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "signup" ? "new-password" : "current-password"} />
      </Field>
      {mode === "login" && <p className="-mt-2 text-right text-xs"><Link className="text-accent underline" href="/forgot-password">पासवर्ड बिर्सनुभयो? / Forgot password?</Link></p>}
      {error && <ErrorNote>{error}</ErrorNote>}
      {unverified && (
        <div className="space-y-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <p>तपाईंको इमेल अझै पुष्टि भएको छैन। / Your email isn&apos;t confirmed yet.</p>
          {resent ? <p>लिंक फेरि पठाइयो। / We sent the link again.</p> : <Button size="sm" onClick={resend} disabled={busy}>लिंक फेरि पठाउनुहोस् / Send the link again</Button>}
        </div>
      )}
      <Button type="submit" variant="primary" className="w-full" disabled={busy}>{busy ? "पर्खनुहोस्… / Please wait…" : mode === "signup" ? "खाता खोल्नुहोस् / Create account" : "साइन इन / Sign in"}</Button>
      <p className="text-center text-sm text-zinc-600">
        {mode === "signup"
          ? <>खाता छ? / Have an account? <Link className="text-accent underline" href="/login">साइन इन / Sign in</Link></>
          : <>नयाँ हो? / New here? <Link className="text-accent underline" href="/signup">खाता खोल्नुहोस् / Create an account</Link></>}
      </p>
    </AuthShell>
  );
}
