"use client";
import Link from "next/link";
import { useState } from "react";
import { PLAN_PRICES, TOP_UPS, usd, type Interval, type PaidPlan, type PriceSet, type TopUpPack } from "@/lib/billing";
import type { Usage } from "@/lib/credits";
import { PLANS, type PlanId } from "@/lib/plans";
import { trackClient } from "@/lib/analytics-client";
import { BRAND_NAME } from "@/lib/brand";
import { fmt, type Dict } from "@/lib/i18n";
import { useT } from "./i18n";
import { ErrorNote } from "./AuthForm";

type Props = { set: PriceSet; signedIn: boolean; usage: Usage | null; billingOn: boolean };

const btn = "inline-flex min-h-11 w-full items-center justify-center rounded-md px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50";
const primary = `${btn} bg-accent text-white shadow-[0_4px_12px_-6px_rgba(201,58,27,0.7)] hover:bg-accent-dark`;
const secondary = `${btn} border border-zinc-300 bg-white text-zinc-900 hover:bg-zinc-50`;

function features(id: PlanId, t: Dict["pricing"]): string[] {
  const p = PLANS[id];
  return [
    fmt(t.reelsMonth, { n: p.credits }),
    fmt(t.upToSeconds, { n: p.maxSeconds }),
    p.watermark ? fmt(t.endCard, { height: p.height, brand: BRAND_NAME }) : fmt(t.noWatermark, { height: p.height }),
    fmt(t.aiScripts, { n: p.aiScripts }),
    ...(p.concurrentRenders > 1 ? [fmt(t.concurrent, { n: p.concurrentRenders })] : []),
  ];
}

export function PricingTable({ set, signedIn, usage, billingOn }: Props) {
  const all = useT();
  const t = all.pricing;
  const [interval, setInterval] = useState<Interval>("month");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const current = usage?.plan.id as PlanId | undefined;
  const paid = current && current !== "free";
  // A paid plan given by an admin or the beta has no subscription to manage: no portal buttons, which would only fail.
  const granted = paid && !usage?.subscribed;

  async function go(path: string, body?: object, key = path) {
    trackClient("upgrade_click", { from: "pricing", target: path.endsWith("portal") ? "portal" : (body as { plan?: string; pack?: string } | undefined)?.plan ?? `topup_${(body as { pack?: string } | undefined)?.pack}`, interval });
    setBusy(key); setError(null);
    const r = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.url) { window.location.href = j.url; return; }
    setBusy(null); setError(j.error ?? t.failed);
  }

  function action(id: PlanId) {
    if (!signedIn) return <Link href="/signup" className={id === "creator" ? primary : secondary}>{id === "free" ? t.startFree : t.getStarted}</Link>;
    if (current === id) {
      return usage?.subscribed && paid
        ? <button className={secondary} disabled={!!busy} onClick={() => go("/api/billing/portal")}>{busy === "/api/billing/portal" ? t.opening : t.manageBilling}</button>
        : <button className={secondary} disabled>{t.yourPlan}</button>;
    }
    if (granted) return null;
    if (id === "free") return paid ? <button className={secondary} disabled={!!busy} onClick={() => go("/api/billing/portal")}>{t.cancelInBilling}</button> : null;
    if (!billingOn) return <button className={secondary} disabled>{t.paymentsNotSetUp}</button>;
    if (paid) return <button className={id === "creator" ? primary : secondary} disabled={!!busy} onClick={() => go("/api/billing/portal")}>{t.switchInBilling}</button>;
    return (
      <button className={id === "creator" ? primary : secondary} disabled={!!busy} onClick={() => go("/api/billing/checkout", { kind: "plan", plan: id, interval }, id)}>
        {busy === id ? t.openingCheckout : fmt(t.choosePlan, { plan: PLANS[id].name })}
      </button>
    );
  }

  return (
    <>
      <div className="mt-8 flex flex-wrap items-center gap-3">
        <div role="group" aria-label={t.billingPeriod} className="inline-flex rounded-lg border border-zinc-300 bg-white p-1">
          {(["month", "year"] as const).map((i) => (
            <button key={i} aria-pressed={interval === i} onClick={() => setInterval(i)}
              className={`min-h-9 rounded-md px-4 text-sm font-medium transition-colors ${interval === i ? "bg-zinc-900 text-white" : "text-zinc-700 hover:bg-zinc-100"}`}>
              {i === "month" ? t.monthly : t.yearly}
            </button>
          ))}
        </div>
        <span className="text-sm text-zinc-600">{t.yearlyDeal}</span>
        {set === "south-asia" && <span className="rounded-full bg-orange-50 px-3 py-1 text-xs font-medium text-orange-800">{t.southAsia}</span>}
      </div>

      {error && <div className="mt-4"><ErrorNote>{error}</ErrorNote></div>}
      {usage?.cancelAtPeriodEnd && <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{fmt(t.planEnds, { plan: usage.plan.name, date: new Date(usage.renewsAt).toLocaleDateString("en-GB", { timeZone: "UTC" }) })}</p>}

      <div className="mt-6 grid gap-5 md:grid-cols-3">
        {(["free", "creator", "pro"] as const).map((id) => {
          const p = id === "free" ? null : PLAN_PRICES[id as PaidPlan][set];
          const highlight = id === "creator";
          return (
            <section key={id} aria-labelledby={`plan-${id}`}
              className={`relative flex flex-col rounded-xl border bg-white p-6 ${highlight ? "border-accent shadow-[0_8px_30px_-12px_rgba(201,58,27,0.35)]" : "border-zinc-200"}`}>
              {highlight && <span className="absolute -top-3 left-6 eyebrow rounded-full bg-accent px-3 py-0.5 text-white">{t.recommended}</span>}
              <h2 id={`plan-${id}`} className="font-head text-2xl font-semibold text-zinc-900">{PLANS[id].name}</h2>
              <p className="mt-3 flex items-baseline gap-1">
                <span className="font-head text-5xl font-semibold tabular-nums">{p ? usd(interval === "month" ? p.month : p.year) : "$0"}</span>
                <span className="text-sm text-zinc-600">{p ? (interval === "month" ? t.perMonth : t.perYear) : t.forever}</span>
              </p>
              <p className="mt-1 h-5 text-sm text-zinc-600">{p && interval === "year" ? fmt(t.yearMonthly, { price: usd(Math.round(p.year / 12)), save: usd(p.month * 12 - p.year) }) : p ? fmt(t.orYearly, { price: usd(p.year) }) : ""}</p>
              <ul className="mt-5 flex-1 space-y-2 text-sm text-zinc-800">
                {features(id, t).map((f) => (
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
          <h2 id="topups" className="text-lg font-semibold">{t.moreCredits}</h2>
          <p className="text-sm text-zinc-600">{t.neverExpire}</p>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {(Object.keys(TOP_UPS) as TopUpPack[]).map((pack) => {
            const tp = TOP_UPS[pack];
            return (
              <div key={pack} className="flex items-center justify-between gap-4 rounded-lg border border-zinc-200 p-4">
                <div>
                  <p className="font-semibold tabular-nums">{fmt(all.common.credits, { n: tp.credits })}</p>
                  <p className="text-sm tabular-nums text-zinc-700">{usd(tp.price[set])} <span className="text-xs text-zinc-500">· {fmt(t.each, { price: usd(Math.round(tp.price[set] / tp.credits)) })}</span></p>
                </div>
                <div className="w-32 shrink-0">
                  {!signedIn ? <Link href="/signup" className={secondary}>{t.signUp}</Link>
                    : !billingOn ? <button className={secondary} disabled>{t.notSetUp}</button>
                    : <button className={secondary} disabled={!!busy} onClick={() => go("/api/billing/checkout", { kind: "topup", pack }, `topup-${pack}`)}>{busy === `topup-${pack}` ? t.opening : t.buy}</button>}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}
