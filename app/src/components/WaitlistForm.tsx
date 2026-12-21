"use client";
import Link from "next/link";
import { useState } from "react";
import { AuthShell, ErrorNote, InfoNote } from "./AuthForm";
import { Button, Field, inputCls } from "./ui";

export function WaitlistForm() {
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
    if (r.ok) setDone(true); else setError(j.error ?? "That didn't work. Try again.");
  }

  if (done) {
    return (
      <AuthShell title="धन्यवाद! / Thank you!">
        <InfoNote>तपाईंको नाम सूचीमा छ। निम्तो इमेलमा आउनेछ। / You&apos;re on the list. Your invite will come by email.</InfoNote>
        <p className="text-center text-sm"><Link className="text-accent underline" href="/">गृहपृष्ठ / Home</Link></p>
      </AuthShell>
    );
  }
  return (
    <AuthShell title="प्रतीक्षा सूची / Join the waitlist" onSubmit={submit}>
      <p className="text-sm text-zinc-600">हामी थोरै सर्जकहरूसँग बिटा चलाउँदैछौं। निम्तो पाउनेले पहिलो केही हप्ता Creator योजना निःशुल्क पाउँछन्। / We&apos;re running a small beta with creators; invited people get the Creator plan free for their first weeks.</p>
      {error && <ErrorNote>{error}</ErrorNote>}
      <Field label="नाम / Name"><input className={inputCls} value={form.name} onChange={set("name")} required maxLength={100} autoComplete="name" /></Field>
      <Field label="इमेल / Email"><input className={inputCls} type="email" value={form.email} onChange={set("email")} required maxLength={200} autoComplete="email" /></Field>
      <Field label="तपाईं के बनाउनुहुन्छ? / What do you make?" hint="पेज वा च्यानलको लिंक भए राख्नुहोस्। / A link to your page or channel helps.">
        <textarea className={inputCls} rows={3} value={form.about} onChange={set("about")} maxLength={1000} />
      </Field>
      <input type="text" name="website" value={form.website} onChange={set("website")} tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 opacity-0" />
      <Button type="submit" variant="primary" className="w-full" disabled={busy}>{busy ? "पठाउँदै… / Sending…" : "नाम लेखाउनुहोस् / Join"}</Button>
      <p className="text-center text-sm text-zinc-600">निम्तो कोड छ? / Have a code? <Link className="text-accent underline" href="/signup">खाता खोल्नुहोस् / Sign up</Link></p>
    </AuthShell>
  );
}
