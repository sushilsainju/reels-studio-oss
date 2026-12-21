"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { AuthShell, ErrorNote, InfoNote } from "./AuthForm";
import { useT } from "./i18n";
import { Button, Field, inputCls } from "./ui";

function BackToLogin() {
  const t = useT();
  return <p className="text-center text-sm"><Link className="text-accent underline" href="/login">{t.auth.verify.backToLogin}</Link></p>;
}

export function VerifyEmail({ email }: { email: string }) {
  const t = useT();
  const v = t.auth.verify;
  const [pre, post] = v.sentTo.split("{email}");
  const [state, setState] = useState<"idle" | "busy" | "sent" | "error">("idle");
  async function resend() {
    setState("busy");
    const res = await authClient.sendVerificationEmail({ email, callbackURL: "/projects" });
    setState(res.error ? "error" : "sent");
  }
  return (
    <AuthShell title={v.title}>
      <p className="text-sm text-zinc-700">{email ? <>{pre}<b>{email}</b>{post}</> : v.sent}</p>
      {state === "sent" && <InfoNote>{t.auth.form.resent}</InfoNote>}
      {state === "error" && <ErrorNote>{v.sendFailed}</ErrorNote>}
      {email && state !== "sent" && <Button className="w-full" onClick={resend} disabled={state === "busy"}>{t.auth.form.resend}</Button>}
      <BackToLogin />
    </AuthShell>
  );
}

export function ForgotPassword() {
  const t = useT();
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
    <AuthShell onSubmit={submit} title={t.auth.forgot.title}>
      {state === "done" ? (
        <InfoNote>{t.auth.forgot.done}</InfoNote>
      ) : (
        <>
          <Field label={t.auth.form.email}><input className={inputCls} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></Field>
          <Button type="submit" variant="primary" className="w-full" disabled={state === "busy"}>{t.auth.forgot.send}</Button>
        </>
      )}
      <BackToLogin />
    </AuthShell>
  );
}

export function ResetPassword({ token, invalid }: { token: string; invalid: boolean }) {
  const router = useRouter();
  const t = useT();
  const r = t.auth.reset;
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!token || invalid) {
    return (
      <AuthShell title={r.expiredTitle}>
        <ErrorNote>{r.expired}</ErrorNote>
        <p className="text-center text-sm"><Link className="text-accent underline" href="/forgot-password">{r.askNew}</Link></p>
      </AuthShell>
    );
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    const res = await authClient.resetPassword({ newPassword: password, token });
    setBusy(false);
    if (res.error) setError(res.error.message ?? t.common.error);
    else router.push("/login?reset=1");
  }
  return (
    <AuthShell onSubmit={submit} title={r.title}>
      <Field label={r.newPassword} hint={t.auth.form.passwordHint}>
        <input className={inputCls} type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
      </Field>
      {error && <ErrorNote>{error}</ErrorNote>}
      <Button type="submit" variant="primary" className="w-full" disabled={busy}>{r.change}</Button>
    </AuthShell>
  );
}
