"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AuthForm, AuthShell, ErrorNote } from "./AuthForm";
import { useT } from "./i18n";
import { Button, Field, inputCls } from "./ui";

/** Private beta: asks for an invite code before the normal sign-up form (the code rides in a cookie to the sign-up hook). */
export function InviteGate({ initialCode, googleEnabled, full = false }: { initialCode?: string; googleEnabled: boolean; full?: boolean }) {
  const t = useT();
  const g = t.auth.invite;
  const [code, setCode] = useState(initialCode ?? "");
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function check(c: string) {
    setBusy(true); setError(null);
    const r = await fetch("/api/invites/check", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code: c }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (r.ok) setOk(true); else setError(j.error ?? t.common.error);
  }
  // The emailed link carries the code: check it straight away.
  useEffect(() => { if (initialCode) void check(initialCode); }, [initialCode]);

  if (ok) return <AuthForm mode="signup" googleEnabled={googleEnabled} />;
  return (
    <AuthShell title={g.title} onSubmit={(e) => { e.preventDefault(); void check(code); }}>
      <p className="text-sm text-zinc-600">{full ? g.fullIntro : g.intro}</p>
      {error && <ErrorNote>{error}</ErrorNote>}
      <Field label={g.code}>
        <input className={`${inputCls} font-mono tracking-wider`} value={code} onChange={(e) => setCode(e.target.value)} required minLength={4} autoComplete="off" autoCapitalize="none" spellCheck={false} />
      </Field>
      <Button type="submit" variant="primary" className="w-full" disabled={busy}>{busy ? g.checking : g.continue}</Button>
      <p className="text-center text-sm text-zinc-600">
        {g.noCode} <Link className="text-accent underline" href="/waitlist">{g.joinWaitlist}</Link>
      </p>
      <p className="text-center text-sm text-zinc-600">{t.auth.form.haveAccount} <Link className="text-accent underline" href="/login">{t.common.signIn}</Link></p>
    </AuthShell>
  );
}
