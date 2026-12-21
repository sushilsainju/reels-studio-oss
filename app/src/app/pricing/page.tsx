import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { Header } from "@/components/Header";
import { PricingTable } from "@/components/PricingTable";
import { countryFrom, priceSetForCountry, type PriceSet } from "@/lib/billing";
import { BRAND_NAME } from "@/lib/brand";
import { usageFor } from "@/lib/credits";
import { billingEnabled } from "@/lib/env";
import { currentUser } from "@/lib/http";
import { getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  return { title: `${(await getT()).pricing.metaTitle} · ${BRAND_NAME}` };
}

export default async function PricingPage() {
  const user = await currentUser();
  const t = await getT();
  const usage = user ? await usageFor(user.id) : null;
  const set: PriceSet = usage?.priceSet === "south-asia" || (!usage?.priceSet && priceSetForCountry(countryFrom(await headers())) === "south-asia") ? "south-asia" : "standard";

  return (
    <>
      {user ? <Header email={user.email} /> : (
        <header className="border-b border-zinc-200">
          <div className="mx-auto flex max-w-[1400px] items-center justify-between px-4 py-3">
            <Link href="/" className="font-mono text-xs font-medium uppercase tracking-widest text-accent">{BRAND_NAME}</Link>
            <Link href="/login" className="text-sm text-zinc-700 underline">{t.common.signIn}</Link>
          </div>
        </header>
      )}
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <p className="font-mono text-xs uppercase tracking-widest text-zinc-500">{t.common.pricing}</p>
        <h1 className="mt-2 max-w-3xl text-3xl font-semibold leading-tight sm:text-4xl">{t.pricing.title}<br /><span className="text-zinc-600">{t.pricing.titleSub}</span></h1>
        <PricingTable set={set} signedIn={!!user} usage={usage} billingOn={billingEnabled()} />
        <section aria-labelledby="faq" className="mt-16 max-w-3xl">
          <h2 id="faq" className="text-xl font-semibold">{t.pricing.faqTitle}</h2>
          <dl className="mt-4 divide-y divide-zinc-200 border-y border-zinc-200">
            {Object.values(t.pricing.faq).map(({ q, a }) => (
              <div key={q} className="py-4">
                <dt className="font-medium">{q}</dt>
                <dd className="mt-1 text-sm leading-relaxed text-zinc-700">{a}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>
    </>
  );
}
