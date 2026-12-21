"use client";
import Link from "next/link";
import { useState } from "react";
import { PLAN_PRICES, TOP_UPS, usd, type Interval, type PaidPlan, type PriceSet, type TopUpPack } from "@/lib/billing";
import type { Usage } from "@/lib/credits";
import { PLANS, type PlanId } from "@/lib/plans";
import { trackClient } from "@/lib/analytics-client";
import { ErrorNote } from "./AuthForm";

type Props = { set: PriceSet; signedIn: boolean; usage: Usage | null; billingOn: boolean };

const btn = "inline-flex min-h-11 w-full items-center justify-center rounded-lg px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50";
const primary = `${btn} bg-zinc-900 text-white hover:bg-zinc-700`;
const secondary = `${btn} border border-zinc-300 bg-white text-zinc-900 hover:bg-zinc-50`;

function features(id: PlanId): string[] {
  const p = PLANS[id];
  return [
    `${p.credits} रिल / reels a month`,
    `${p.maxSeconds} सेकेन्डसम्म / up to ${p.maxSeconds} s`,
    `${p.height}p${p.watermark ? " · “Made with Reels Studio” end card" : " · no watermark"}`,
    `${p.aiScripts} AI स्क्रिप्ट / AI scripts a month`,
    ...(p.concurrentRenders > 1 ? [`${p.concurrentRenders} renders at once`] : []),
  ];
}

export function PricingTable({ set, signedIn, usage, billingOn }: Props) {
  const [interval, setInterval] = useState<Interval>("month");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const current = usage?.plan.id as PlanId | undefined;
  const paid = current && current !== "free";

  async function go(path: string, body?: object, key = path) {
    trackClient("upgrade_click", { from: "pricing", target: path.endsWith("portal") ? "portal" : (body as { plan?: string; pack?: string } | undefined)?.plan ?? `topup_${(body as { pack?: string } | undefined)?.pack}`, interval });
    setBusy(key); setError(null);
    const r = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.url) { window.location.href = j.url; return; }
    setBusy(null); setError(j.error ?? "That didn't work. Try again.");
  }

  function action(id: PlanId) {
    if (!signedIn) return <Link href="/signup" className={id === "creator" ? primary : secondary}>{id === "free" ? "निःशुल्क सुरु / Start free" : "सुरु गर्नुहोस् / Get started"}</Link>;
    if (current === id) {
      return usage?.billing && paid
        ? <button className={secondary} disabled={!!busy} onClick={() => go("/api/billing/portal")}>{busy === "/api/billing/portal" ? "Opening…" : "बिलिङ / Manage billing"}</button>
        : <button className={secondary} disabled>तपाईंको योजना / Your plan</button>;
    }
    if (id === "free") return paid ? <button className={secondary} disabled={!!busy} onClick={() => go("/api/billing/portal")}>Cancel in Manage billing</button> : null;
    if (!billingOn) return <button className={secondary} disabled>Payments aren&apos;t set up yet</button>;
    if (paid) return <button className={id === "creator" ? primary : secondary} disabled={!!busy} onClick={() => go("/api/billing/portal")}>Switch in Manage billing</button>;
    return (
      <button className={id === "creator" ? primary : secondary} disabled={!!busy} onClick={() => go("/api/billing/checkout", { kind: "plan", plan: id, interval }, id)}>
        {busy === id ? "Opening checkout…" : `${PLANS[id].name} लिनुहोस् / Choose ${PLANS[id].name}`}
      </button>
    );
  }

  return (
    <>
      <div className="mt-8 flex flex-wrap items-center gap-3">
        <div role="group" aria-label="Billing period" className="inline-flex rounded-lg border border-zinc-300 bg-white p-1">
          {(["month", "year"] as const).map((i) => (
            <button key={i} aria-pressed={interval === i} onClick={() => setInterval(i)}
              className={`min-h-9 rounded-md px-4 text-sm font-medium transition-colors ${interval === i ? "bg-zinc-900 text-white" : "text-zinc-700 hover:bg-zinc-100"}`}>
              {i === "month" ? "मासिक / Monthly" : "वार्षिक / Yearly"}
            </button>
          ))}
        </div>
        <span className="text-sm text-zinc-600">वार्षिकमा २ महिना निःशुल्क / Yearly: 2 months free</span>
        {set === "south-asia" && <span className="rounded-full bg-orange-50 px-3 py-1 text-xs font-medium text-orange-800">दक्षिण एसियाली मूल्य / South Asia prices</span>}
      </div>

      {error && <div className="mt-4"><ErrorNote>{error}</ErrorNote></div>}
      {usage?.cancelAtPeriodEnd && <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">Your {usage.plan.name} plan ends on {new Date(usage.renewsAt).toLocaleDateString("en-GB", { timeZone: "UTC" })}; you can resume it in Manage billing.</p>}

      <div className="mt-6 grid gap-5 md:grid-cols-3">
        {(["free", "creator", "pro"] as const).map((id) => {
          const p = id === "free" ? null : PLAN_PRICES[id as PaidPlan][set];
          const highlight = id === "creator";
          return (
            <section key={id} aria-labelledby={`plan-${id}`}
              className={`relative flex flex-col rounded-xl border bg-white p-6 ${highlight ? "border-accent shadow-[0_8px_30px_-12px_rgba(255,77,26,0.35)]" : "border-zinc-200"}`}>
              {highlight && <span className="absolute -top-3 left-6 rounded-full bg-accent px-3 py-0.5 font-mono text-[11px] uppercase tracking-wider text-white">Recommended</span>}
              <h2 id={`plan-${id}`} className="font-mono text-xs uppercase tracking-widest text-zinc-500">{PLANS[id].name}</h2>
              <p className="mt-3 flex items-baseline gap-1">
                <span className="text-4xl font-semibold tabular-nums">{p ? usd(interval === "month" ? p.month : p.year) : "$0"}</span>
                <span className="text-sm text-zinc-600">{p ? (interval === "month" ? "/ month" : "/ year") : "forever"}</span>
              </p>
              <p className="mt-1 h-5 text-sm text-zinc-600">{p && interval === "year" ? `${usd(Math.round(p.year / 12))} a month · save ${usd(p.month * 12 - p.year)}` : p ? `or ${usd(p.year)} a year` : ""}</p>
              <ul className="mt-5 flex-1 space-y-2 text-sm text-zinc-800">
                {features(id).map((f) => (
                  <li key={f} className="flex gap-2"><span aria-hidden className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />{f}</li>
                ))}
              </ul>
              <div className="mt-6">{action(id)}</div>
            </section>
          );
        })}
      </div>

      <section aria-labelledby="topups" className="mt-12 rounded-xl border border-zinc-200 bg-white p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="topups" className="text-lg font-semibold">थप क्रेडिट / More credits</h2>
          <p className="text-sm text-zinc-600">कहिल्यै सकिँदैनन्, जुनसुकै योजनामा / Never expire, on any plan</p>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {(Object.keys(TOP_UPS) as TopUpPack[]).map((pack) => {
            const t = TOP_UPS[pack];
            return (
              <div key={pack} className="flex items-center justify-between gap-4 rounded-lg border border-zinc-200 p-4">
                <div>
                  <p className="font-semibold tabular-nums">{t.credits} credits</p>
                  <p className="text-sm tabular-nums text-zinc-700">{usd(t.price[set])} <span className="text-xs text-zinc-500">· {usd(Math.round(t.price[set] / t.credits))} each</span></p>
                </div>
                <div className="w-32 shrink-0">
                  {!signedIn ? <Link href="/signup" className={secondary}>Sign up</Link>
                    : !billingOn ? <button className={secondary} disabled>Not set up</button>
                    : <button className={secondary} disabled={!!busy} onClick={() => go("/api/billing/checkout", { kind: "topup", pack }, `topup-${pack}`)}>{busy === `topup-${pack}` ? "Opening…" : "किन्नुहोस् / Buy"}</button>}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}
