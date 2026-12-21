"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AuthForm, AuthShell, ErrorNote } from "./AuthForm";
import { Button, Field, inputCls } from "./ui";

/** Private beta: asks for an invite code before the normal sign-up form (the code rides in a cookie to the sign-up hook). */
export function InviteGate({ initialCode, googleEnabled }: { initialCode?: string; googleEnabled: boolean }) {
  const [code, setCode] = useState(initialCode ?? "");
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function check(c: string) {
    setBusy(true); setError(null);
    const r = await fetch("/api/invites/check", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code: c }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (r.ok) setOk(true); else setError(j.error ?? "That didn't work. Try again.");
  }
  // The emailed link carries the code: check it straight away.
  useEffect(() => { if (initialCode) void check(initialCode); }, [initialCode]);

  if (ok) return <AuthForm mode="signup" googleEnabled={googleEnabled} />;
  return (
    <AuthShell title="निम्तो कोड / Invite code" onSubmit={(e) => { e.preventDefault(); void check(code); }}>
      <p className="text-sm text-zinc-600">हामी अहिले निम्तोमा मात्र खाता खोल्दैछौं। / We&apos;re in a private beta: sign-up needs an invite code.</p>
      {error && <ErrorNote>{error}</ErrorNote>}
      <Field label="कोड / Code">
        <input className={`${inputCls} font-mono tracking-wider`} value={code} onChange={(e) => setCode(e.target.value)} required minLength={4} autoComplete="off" autoCapitalize="none" spellCheck={false} />
      </Field>
      <Button type="submit" variant="primary" className="w-full" disabled={busy}>{busy ? "जाँच्दै… / Checking…" : "अगाडि बढ्नुहोस् / Continue"}</Button>
      <p className="text-center text-sm text-zinc-600">
        कोड छैन? / No code? <Link className="text-accent underline" href="/waitlist">प्रतीक्षा सूचीमा नाम लेखाउनुहोस् / Join the waitlist</Link>
      </p>
      <p className="text-center text-sm text-zinc-600">खाता छ? / Have an account? <Link className="text-accent underline" href="/login">साइन इन / Sign in</Link></p>
    </AuthShell>
  );
}
