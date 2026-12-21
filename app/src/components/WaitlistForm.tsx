"use client";
import Link from "next/link";
import { useState } from "react";
import { AuthShell, ErrorNote, InfoNote } from "./AuthForm";
import { useT } from "./i18n";
import { Button, Field, inputCls } from "./ui";

export function WaitlistForm() {
  const t = useT();
  const w = t.auth.waitlist;
  const [form, setForm] = useState({ name: "", email: "", about: "", website: "" });
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    const r = await fetch("/api/waitlist", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(form) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (r.ok) setDone(true); else setError(j.error ?? t.common.error);
  }

  if (done) {
    return (
      <AuthShell title={w.thanksTitle}>
        <InfoNote>{w.thanks}</InfoNote>
        <p className="text-center text-sm"><Link className="text-accent underline" href="/">{w.home}</Link></p>
      </AuthShell>
    );
  }
  return (
    <AuthShell title={w.title} onSubmit={submit}>
      <p className="text-sm text-zinc-600">{w.intro}</p>
      {error && <ErrorNote>{error}</ErrorNote>}
      <Field label={t.auth.form.name}><input className={inputCls} value={form.name} onChange={set("name")} required maxLength={100} autoComplete="name" /></Field>
      <Field label={t.auth.form.email}><input className={inputCls} type="email" value={form.email} onChange={set("email")} required maxLength={200} autoComplete="email" /></Field>
      <Field label={w.about} hint={w.aboutHint}>
        <textarea className={inputCls} rows={3} value={form.about} onChange={set("about")} maxLength={1000} />
      </Field>
      <input type="text" name="website" value={form.website} onChange={set("website")} tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 opacity-0" />
      <Button type="submit" variant="primary" className="w-full" disabled={busy}>{busy ? w.sending : w.join}</Button>
      <p className="text-center text-sm text-zinc-600">{w.haveCode} <Link className="text-accent underline" href="/signup">{w.signUp}</Link></p>
    </AuthShell>
  );
}
