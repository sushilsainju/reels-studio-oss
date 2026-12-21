"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import type { Usage } from "@/lib/credits";
import { ErrorNote, InfoNote } from "./AuthForm";
import { Button, Card, Field, inputCls } from "./ui";

export function AccountSettings({ email, hasPassword, usage, billing }: { email: string; hasPassword: boolean; usage: Usage; billing?: string }) {
  const router = useRouter();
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
    if (res.error?.code === "SESSION_EXPIRED") setError("सुरक्षाका लागि फेरि साइन इन गरेर प्रयास गर्नुहोस्। / For safety, sign out, sign in again and retry.");
    else if (res.error) setError(res.error.message ?? "That didn't work.");
    else { router.push("/"); router.refresh(); }
  }

  return (
    <main className="mx-auto max-w-2xl space-y-6 p-6">
      <h1 className="text-2xl font-semibold">खाता / Account</h1>
      {billing === "subscribed" && <InfoNote>धन्यवाद! भुक्तानी भयो। योजना देखिन केही सेकेन्ड लाग्न सक्छ; नदेखिए पेज रिफ्रेस गर्नुहोस्। / Thank you, payment received. Your plan can take a few seconds to show; refresh if it hasn't.</InfoNote>}
      {billing === "topped-up" && <InfoNote>धन्यवाद! क्रेडिट थपियो। / Thank you, your credits are on their way; refresh in a few seconds if they haven&apos;t appeared.</InfoNote>}
      <PlanCard usage={usage} />
      <Card title="ब्रान्ड किट / Brand kits">
        <p className="mb-3 text-sm text-zinc-700">Your logo, colours, heading font and outro on every template.</p>
        <a href="/settings/brand" className="inline-flex rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50">Manage brand kits</a>
      </Card>
      <Card title="सामाजिक खाता / Connected accounts">
        <p className="mb-3 text-sm text-zinc-700">Facebook Pages, Instagram and YouTube to post your reels to.</p>
        <a href="/settings/connections" className="inline-flex rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50">Manage connections</a>
      </Card>
      <Card title="तपाईंको डाटा / Your data">
        <p className="mb-3 text-sm text-zinc-700">तपाईंका सबै प्रोजेक्ट, स्क्रिप्ट र भिडियो लिंक एउटा फाइलमा। / All your projects, scripts and video links in one file.</p>
        <a href="/api/account/export" className="inline-flex rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50">
          मेरो डाटा डाउनलोड / Download my data
        </a>
      </Card>
      <Card title="खाता मेटाउनुहोस् / Delete account" className="border-red-200">
        <form onSubmit={remove} className="space-y-3">
          <p className="text-sm text-zinc-700">तपाईंको खाता, प्रोजेक्ट र सबै भिडियो सधैंका लागि मेटिन्छन्। यो फर्काउन सकिँदैन।</p>
          <p className="text-sm text-zinc-700">Your account, projects and every video are deleted for good. This can&apos;t be undone.</p>
          {hasPassword ? (
            <Field label="पुष्टि गर्न पासवर्ड / Your password, to confirm">
              <input className={inputCls} type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="current-password" />
            </Field>
          ) : (
            <Field label={`पुष्टि गर्न आफ्नो इमेल लेख्नुहोस् / Type ${email} to confirm`}>
              <input className={inputCls} value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" />
            </Field>
          )}
          {error && <ErrorNote>{error}</ErrorNote>}
          <Button type="submit" variant="danger" className="border border-red-300" disabled={!ready || busy}>
            {busy ? "मेटाउँदै… / Deleting…" : "मेरो खाता मेटाउनुहोस् / Delete my account"}
          </Button>
        </form>
      </Card>
    </main>
  );
}

function PlanCard({ usage: u }: { usage: Usage }) {
  const renews = new Date(u.renewsAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return (
    <Card title="योजना / Plan">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-lg font-semibold">{u.plan.name}</p>
        <p className="text-sm text-zinc-600">नवीकरण / Renews {renews}</p>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-lg bg-zinc-50 p-3">
          <dt className="text-zinc-600">बाँकी क्रेडिट / Credits left</dt>
          <dd className={`text-2xl font-semibold tabular-nums ${u.balance <= 0 ? "text-red-700" : ""}`}>{u.balance}</dd>
        </div>
        <div className="rounded-lg bg-zinc-50 p-3">
          <dt className="text-zinc-600">AI स्क्रिप्ट / AI scripts</dt>
          <dd className="text-2xl font-semibold tabular-nums">{u.aiScripts.max - u.aiScripts.used}<span className="text-sm font-normal text-zinc-500"> / {u.aiScripts.max}</span></dd>
        </div>
      </dl>
      <p className="mt-3 text-sm text-zinc-700">एउटा रिल = १ क्रेडिट, {u.maxSeconds} सेकेन्डसम्म। / One reel = 1 credit, up to {u.maxSeconds} seconds. Failed or canceled renders give the credit back.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <a href="/pricing" className="inline-flex min-h-10 items-center rounded-lg bg-zinc-900 px-3 text-sm font-medium text-white hover:bg-zinc-700">{u.plan.id === "free" ? "योजना बढाउनुहोस् / Upgrade" : "योजनाहरू / Plans and credits"}</a>
        {u.billing && <ManageBilling />}
      </div>
      {u.cancelAtPeriodEnd && <p className="mt-3 text-sm text-amber-800">Your plan is canceled and ends on {renews}. Resume it in Manage billing.</p>}
      {u.suspended && <div className="mt-3"><ErrorNote>यो खाता निलम्बित छ। / This account is suspended: you can&apos;t render or write scripts. Contact support.</ErrorNote></div>}
    </Card>
  );
}

function ManageBilling() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <button className="inline-flex min-h-10 items-center rounded-lg border border-zinc-300 bg-white px-3 text-sm font-medium hover:bg-zinc-50 disabled:opacity-50" disabled={busy} onClick={async () => {
        setBusy(true); setError(null);
        const r = await fetch("/api/billing/portal", { method: "POST" });
        const j = await r.json().catch(() => ({}));
        if (r.ok && j.url) window.location.href = j.url;
        else { setBusy(false); setError(j.error ?? "That didn't work."); }
      }}>{busy ? "Opening…" : "बिलिङ / Manage billing"}</button>
      {error && <div className="w-full"><ErrorNote>{error}</ErrorNote></div>}
    </>
  );
}
