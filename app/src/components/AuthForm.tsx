"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { BRAND_NAME } from "@/lib/brand";
import { LangSwitch, useT } from "./i18n";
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
      <LangSwitch className="fixed right-4 top-4" />
      {onSubmit ? <form onSubmit={onSubmit} className={cls}>{inner}</form> : <div className={cls}>{inner}</div>}
    </main>
  );
}

export const ErrorNote = ({ children }: { children: ReactNode }) => <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{children}</p>;
export const InfoNote = ({ children }: { children: ReactNode }) => <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{children}</p>;

function GoogleButton() {
  const t = useT();
  const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true);
    await authClient.signIn.social({ provider: "google", callbackURL: "/projects", errorCallbackURL: "/login" });
  }
  return (
    <>
      <Button className="w-full" onClick={go} disabled={busy}>
        <svg aria-hidden width="16" height="16" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
        {t.auth.form.google}
      </Button>
      <p className="flex items-center gap-3 text-xs text-zinc-400"><span className="h-px flex-1 bg-zinc-200" />{t.auth.form.or}<span className="h-px flex-1 bg-zinc-200" /></p>
    </>
  );
}

export function AuthForm({ mode, notice, error: initialError, googleEnabled = false }: { mode: "login" | "signup"; notice?: string; error?: string; googleEnabled?: boolean }) {
  const router = useRouter();
  const t = useT();
  const f = t.auth.form;
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [unverified, setUnverified] = useState(false);
  const [resent, setResent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null); setUnverified(false); setResent(false);
    if (mode === "signup") {
      const res = await authClient.signUp.email({ name: name || email.split("@")[0], email, password, callbackURL: "/projects" });
      setBusy(false);
      if (res.error) setError(res.error.message ?? t.common.error);
      else router.push(`/verify-email?email=${encodeURIComponent(email)}`);
      return;
    }
    const res = await authClient.signIn.email({ email, password });
    setBusy(false);
    if (res.error?.code === "EMAIL_NOT_VERIFIED") setUnverified(true);
    else if (res.error) setError(res.error.message ?? t.common.error);
    else { router.push("/projects"); router.refresh(); }
  }

  async function resend() {
    setBusy(true);
    const res = await authClient.sendVerificationEmail({ email, callbackURL: "/projects" });
    setBusy(false);
    if (res.error) setError(res.error.message ?? t.common.error);
    else setResent(true);
  }

  return (
    <AuthShell onSubmit={submit} title={mode === "signup" ? f.signupTitle : f.loginTitle}>
      {notice && <InfoNote>{notice}</InfoNote>}
      {googleEnabled && <GoogleButton />}
      {mode === "signup" && <Field label={f.name}><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></Field>}
      <Field label={f.email}><input className={inputCls} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></Field>
      <Field label={f.password} hint={mode === "signup" ? f.passwordHint : undefined}>
        <input className={inputCls} type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "signup" ? "new-password" : "current-password"} />
      </Field>
      {mode === "login" && <p className="-mt-2 text-right text-xs"><Link className="text-accent underline" href="/forgot-password">{f.forgot}</Link></p>}
      {error && <ErrorNote>{error}</ErrorNote>}
      {unverified && (
        <div className="space-y-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <p>{f.unverified}</p>
          {resent ? <p>{f.resent}</p> : <Button size="sm" onClick={resend} disabled={busy}>{f.resend}</Button>}
        </div>
      )}
      {mode === "signup" && (
        <p className="text-xs text-zinc-500">
          {f.agreePre}<Link className="underline" href="/terms">{f.terms}</Link>{f.agreeMid}<Link className="underline" href="/privacy">{f.privacy}</Link>{f.agreePost}
        </p>
      )}
      <Button type="submit" variant="primary" className="w-full" disabled={busy}>{busy ? f.wait : mode === "signup" ? f.createAccount : t.common.signIn}</Button>
      <p className="text-center text-sm text-zinc-600">
        {mode === "signup"
          ? <>{f.haveAccount} <Link className="text-accent underline" href="/login">{t.common.signIn}</Link></>
          : <>{f.newHere} <Link className="text-accent underline" href="/signup">{t.common.signUp}</Link></>}
      </p>
    </AuthShell>
  );
}
