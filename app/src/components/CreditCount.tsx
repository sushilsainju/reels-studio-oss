"use client";
import Link from "next/link";
import { trackClient } from "@/lib/analytics-client";
import { useEffect, useState } from "react";
import type { Usage } from "@/lib/credits";
import { fmt } from "@/lib/i18n";
import { useLocale, useT } from "./i18n";

const day = (iso: string, locale: string) => new Date(iso).toLocaleDateString(locale === "ne" ? "ne-NP" : "en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** Credits left, refreshed on focus and whenever a render is queued, fails or is canceled ("credits-changed"). */
export function CreditCount() {
  const t = useT();
  const locale = useLocale();
  const [u, setU] = useState<Usage | null>(null);
  useEffect(() => {
    const load = () => fetch("/api/usage").then((r) => (r.ok ? r.json() : null)).then(setU).catch(() => {});
    load();
    window.addEventListener("credits-changed", load);
    window.addEventListener("focus", load);
    return () => { window.removeEventListener("credits-changed", load); window.removeEventListener("focus", load); };
  }, []);
  if (!u) return null;
  const out = u.balance <= 0;
  return (
    <Link href={out ? "/pricing" : "/settings/account"} onClick={() => { if (out) trackClient("upgrade_click", { from: "credit_count" }); }} title={fmt(t.auth.creditCount.planTitle, { plan: u.plan.name, date: day(u.renewsAt, locale) })}
      className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs tabular-nums ${out ? "bg-red-50 text-red-700" : "bg-zinc-100 text-zinc-700"} hover:underline`}>
      {u.balance === 1 ? t.common.credit1 : fmt(t.common.credits, { n: u.balance })}{out && <span className="font-medium"> · {t.auth.creditCount.getMore}</span>}
      <span className="hidden text-zinc-500 md:inline"> · {fmt(t.common.renews, { date: day(u.renewsAt, locale) })}</span>
    </Link>
  );
}
