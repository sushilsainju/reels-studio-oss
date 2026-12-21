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

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: `Pricing · ${BRAND_NAME}` };

const FAQ: [string, string][] = [
  ["क्रेडिट के हो? / What is a credit?", "एउटा रिल = १ क्रेडिट। रेन्डर असफल वा रद्द भए क्रेडिट फिर्ता हुन्छ। / One reel is one credit. A render that fails or is canceled gives its credit back."],
  ["नचलेका क्रेडिट? / Unused credits?", "योजनाका क्रेडिट हरेक महिना नयाँ आउँछन् र नचलेका सकिन्छन्। किनेका क्रेडिट कहिल्यै सकिँदैनन्। / Plan credits renew every month and unused ones don't roll over. Credits you buy never expire."],
  ["रद्द गर्न? / Cancelling?", "जुनसुकै बेला रद्द गर्न सकिन्छ; तिरेको अवधिको अन्त्यसम्म योजना चल्छ, अनि Free मा फर्किन्छ। / Cancel any time: your plan runs to the end of the period you paid for, then you're back on Free."],
  ["मूल्य किन फरक? / Why different prices?", "दक्षिण एसियाका लागि कम मूल्य छ, बिलिङ ठेगानाअनुसार। / South Asia gets lower prices, matched to your billing address."],
];

export default async function PricingPage() {
  const user = await currentUser();
  const usage = user ? await usageFor(user.id) : null;
  const set: PriceSet = usage?.priceSet === "south-asia" || (!usage?.priceSet && priceSetForCountry(countryFrom(await headers())) === "south-asia") ? "south-asia" : "standard";

  return (
    <>
      {user ? <Header email={user.email} /> : (
        <header className="border-b border-zinc-200">
          <div className="mx-auto flex max-w-[1400px] items-center justify-between px-4 py-3">
            <Link href="/" className="font-mono text-xs font-medium tracking-widest text-accent">REELS STUDIO</Link>
            <Link href="/login" className="text-sm text-zinc-700 underline">साइन इन / Sign in</Link>
          </div>
        </header>
      )}
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <p className="font-mono text-xs uppercase tracking-widest text-zinc-500">Pricing</p>
        <h1 className="mt-2 max-w-3xl text-3xl font-semibold leading-tight sm:text-4xl">नेपालीमा रिल बनाउनुहोस्। निःशुल्क सुरु गर्नुहोस्।<br /><span className="text-zinc-600">Make reels in Nepali. Start free.</span></h1>
        <PricingTable set={set} signedIn={!!user} usage={usage} billingOn={billingEnabled()} />
        <section aria-labelledby="faq" className="mt-16 max-w-3xl">
          <h2 id="faq" className="text-xl font-semibold">प्रश्नहरू / Questions</h2>
          <dl className="mt-4 divide-y divide-zinc-200 border-y border-zinc-200">
            {FAQ.map(([q, a]) => (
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
