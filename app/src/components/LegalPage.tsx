import Link from "next/link";
import type { ReactNode } from "react";
import { BRAND_NAME } from "@/lib/brand";

// shortcut: placeholder until the product name and domain are decided; replace before launch.
export const CONTACT_EMAIL = "contact@example.com";

export type LegalSection = { ne: { title: string; body: ReactNode }; en: { title: string; body: ReactNode } };

export function LegalPage({ title, updated, sections }: { title: { ne: string; en: string }; updated: string; sections: LegalSection[] }) {
  return (
    <main className="mx-auto max-w-2xl px-6 py-12">
      <p className="font-mono text-xs tracking-widest text-accent"><Link href="/">{BRAND_NAME.toUpperCase()}</Link></p>
      <h1 className="mt-2 text-3xl font-semibold">{title.ne}</h1>
      <p className="mt-1 text-xl text-zinc-600">{title.en}</p>
      <p role="note" className="mt-6 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        मस्यौदा: वकिलले अझै हेरेका छैनन्। / Draft, not yet reviewed by a lawyer.
        <span className="mt-1 block text-xs text-amber-800">अन्तिम परिवर्तन / Last updated: {updated}</span>
      </p>
      <div className="mt-10 space-y-10">
        {sections.map((s, i) => (
          <section key={s.en.title} aria-labelledby={`s${i}`} className="space-y-3">
            <h2 id={`s${i}`} className="text-lg font-semibold">{i + 1}. {s.ne.title} <span className="font-normal text-zinc-500">/ {s.en.title}</span></h2>
            <div className="space-y-2 text-[15px] leading-relaxed text-zinc-800">{s.ne.body}</div>
            <div className="space-y-2 border-l-2 border-zinc-200 pl-4 text-sm leading-relaxed text-zinc-600">{s.en.body}</div>
          </section>
        ))}
      </div>
      <p className="mt-12 text-sm text-zinc-600">
        <Link className="text-accent underline" href="/terms">सर्तहरू / Terms</Link> · <Link className="text-accent underline" href="/privacy">गोपनीयता / Privacy</Link>
      </p>
    </main>
  );
}
