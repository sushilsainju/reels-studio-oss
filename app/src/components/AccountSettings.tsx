"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import type { Usage } from "@/lib/credits";
import { fmt } from "@/lib/i18n";
import { ErrorNote, InfoNote } from "./AuthForm";
import { useLocale, useT } from "./i18n";
import { Button, Card, Field, inputCls } from "./ui";

export function AccountSettings({ email, hasPassword, usage, billing }: { email: string; hasPassword: boolean; usage: Usage; billing?: string }) {
  const router = useRouter();
  const t = useT();
  const a = t.settings.account;
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ready = hasPassword ? confirm.length >= 8 : confirm.trim().toLowerCase() === email.toLowerCase();

  async function remove(e: React.FormEvent) {
    e.preventDefault();
    if (!ready) return;
    setBusy(true); setError(null);
    const res = await authClient.deleteUser(hasPassword ? { password: confirm } : {});
    setBusy(false);
    if (res.error?.code === "SESSION_EXPIRED") setError(a.sessionExpired);
    else if (res.error) setError(res.error.message ?? a.failed);
    else { router.push("/"); router.refresh(); }
  }

  return (
    <main className="mx-auto max-w-2xl space-y-6 p-6">
      <h1 className="text-3xl font-semibold sm:text-4xl">{a.title}</h1>
      {billing === "subscribed" && <InfoNote>{a.subscribed}</InfoNote>}
      {billing === "topped-up" && <InfoNote>{a.toppedUp}</InfoNote>}
      <PlanCard usage={usage} />
      <Card title={a.brandTitle}>
        <p className="mb-3 text-sm text-zinc-700">{a.brandText}</p>
        <a href="/settings/brand" className="inline-flex rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50">{a.brandLink}</a>
      </Card>
      <Card title={a.connTitle}>
        <p className="mb-3 text-sm text-zinc-700">{a.connText}</p>
        <a href="/settings/connections" className="inline-flex rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50">{a.connLink}</a>
      </Card>
      <Card title={a.dataTitle}>
        <p className="mb-3 text-sm text-zinc-700">{a.dataText}</p>
        <a href="/api/account/export" className="inline-flex rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50">
          {a.dataLink}
        </a>
      </Card>
      <Card title={a.deleteTitle} className="border-red-200">
        <form onSubmit={remove} className="space-y-3">
          <p className="text-sm text-zinc-700">{a.deleteText}</p>
          {hasPassword ? (
            <Field label={a.confirmPassword}>
              <input className={inputCls} type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="current-password" />
            </Field>
          ) : (
            <Field label={fmt(a.confirmEmail, { email })}>
              <input className={inputCls} value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" />
            </Field>
          )}
          {error && <ErrorNote>{error}</ErrorNote>}
          <Button type="submit" variant="danger" className="border border-red-300" disabled={!ready || busy}>
            {busy ? a.deleting : a.deleteButton}
          </Button>
        </form>
      </Card>
    </main>
  );
}

function PlanCard({ usage: u }: { usage: Usage }) {
  const t = useT();
  const p = t.settings.plan;
  const renews = new Date(u.renewsAt).toLocaleDateString(useLocale() === "ne" ? "ne-NP" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return (
    <Card title={p.title}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-head text-2xl font-semibold">{u.plan.name}</p>
        <p className="text-sm text-zinc-600" suppressHydrationWarning>{fmt(p.renews, { date: renews })}</p>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-lg bg-zinc-50 p-3">
          <dt className="text-zinc-600">{p.creditsLeft}</dt>
          <dd className={`font-head text-3xl font-semibold tabular-nums ${u.balance <= 0 ? "text-red-700" : ""}`}>{u.balance}</dd>
        </div>
        <div className="rounded-lg bg-zinc-50 p-3">
          <dt className="text-zinc-600">{p.aiScripts}</dt>
          <dd className="font-head text-3xl font-semibold tabular-nums">{u.aiScripts.max - u.aiScripts.used}<span className="text-sm font-normal text-zinc-500"> / {u.aiScripts.max}</span></dd>
        </div>
      </dl>
      <p className="mt-3 text-sm text-zinc-700">{fmt(p.perReel, { s: u.maxSeconds })}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <a href="/pricing" className="inline-flex min-h-10 items-center rounded-md bg-accent px-3.5 text-sm font-medium text-white shadow-[0_4px_12px_-6px_rgba(201,58,27,0.7)] hover:bg-accent-dark">{u.plan.id === "free" ? p.upgrade : p.plans}</a>
        {u.billing && <ManageBilling />}
      </div>
      {u.cancelAtPeriodEnd && <p className="mt-3 text-sm text-amber-800" suppressHydrationWarning>{fmt(p.canceled, { date: renews })}</p>}
      {u.suspended && <div className="mt-3"><ErrorNote>{p.suspended}</ErrorNote></div>}
    </Card>
  );
}

function ManageBilling() {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <button className="inline-flex min-h-10 items-center rounded-lg border border-zinc-300 bg-white px-3 text-sm font-medium hover:bg-zinc-50 disabled:opacity-50" disabled={busy} onClick={async () => {
        setBusy(true); setError(null);
        const r = await fetch("/api/billing/portal", { method: "POST" });
        const j = await r.json().catch(() => ({}));
        if (r.ok && j.url) window.location.href = j.url;
        else { setBusy(false); setError(j.error ?? t.settings.account.failed); }
      }}>{busy ? t.settings.plan.opening : t.settings.plan.manageBilling}</button>
      {error && <div className="w-full"><ErrorNote>{error}</ErrorNote></div>}
    </>
  );
}
