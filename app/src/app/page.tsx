import { readdir } from "node:fs/promises";
import path from "node:path";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LangSwitch } from "@/components/i18n";
import { PricingTable } from "@/components/PricingTable";
import { countryFrom, priceSetForCountry } from "@/lib/billing";
import { BRAND_NAME } from "@/lib/brand";
import { billingEnabled } from "@/lib/env";
import { EXAMPLES } from "@/lib/examples";
import { currentUser } from "@/lib/http";
import { fmt, type Locale } from "@/lib/i18n";
import { getLocale, getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

const TEMPLATES = ["news-bulletin", "stock-card", "festival-greeting", "top-list", "product-promo", "before-after", "quote-card", "diya-glow", "bold-captions", "paper-steps"];

/** Example reels rendered by `npm run examples` into public/examples/<exampleId>-<lang>.mp4, the visitor's language first. */
async function exampleReels(locale: Locale) {
  const files = await readdir(path.resolve("public/examples")).catch(() => [] as string[]);
  const reels = files.filter((f) => f.endsWith(".mp4")).map((f) => {
    const [, id, lang] = /^(.+)-(ne|en)\.mp4$/.exec(f) ?? [];
    const ex = EXAMPLES.find((e) => e.id === id);
    return ex ? { src: `/examples/${f}`, poster: `/examples/${f.replace(/\.mp4$/, ".jpg")}`, title: ex[lang as Locale].title, lang: lang as Locale } : null;
  }).filter((r) => r !== null);
  const mine = reels.filter((r) => r.lang === locale);
  return (mine.length >= 3 ? mine : [...mine, ...reels.filter((r) => r.lang !== locale)]).slice(0, 3);
}

export default async function Home() {
  if (await currentUser()) redirect("/projects");
  const [locale, t] = [await getLocale(), await getT()];
  const l = t.landing;
  const reels = await exampleReels(locale);
  const set = priceSetForCountry(countryFrom(await headers()));
  const cta = (cls = "") => (
    <Link href="/signup" className={`inline-flex items-center justify-center rounded-xl bg-accent px-6 py-3.5 text-base font-semibold text-white shadow-[0_8px_24px_-8px_rgba(255,77,26,0.7)] transition hover:-translate-y-0.5 hover:bg-accent-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${cls}`}>{l.cta}</Link>
  );

  return (
    <div className="overflow-x-clip">
      <header className="sticky top-0 z-20 border-b border-zinc-200/70 bg-[#f6f5f0]/85 backdrop-blur">
        <nav aria-label="Main" className="mx-auto flex max-w-6xl items-center gap-5 px-4 py-3 sm:px-6">
          <Link href="/" className="font-mono text-xs font-medium uppercase tracking-widest text-accent">{BRAND_NAME}</Link>
          <div className="hidden gap-5 text-sm text-zinc-600 md:flex">
            <a href="#examples" className="hover:text-zinc-900">{l.nav.examples}</a>
            <a href="#how" className="hover:text-zinc-900">{l.nav.how}</a>
            <a href="#templates" className="hover:text-zinc-900">{l.nav.templates}</a>
            <Link href="/pricing" className="hover:text-zinc-900">{t.common.pricing}</Link>
          </div>
          <div className="ml-auto flex items-center gap-3">
            <LangSwitch />
            <Link href="/login" className="text-sm font-medium text-zinc-700 hover:text-zinc-900">{t.common.signIn}</Link>
          </div>
        </nav>
      </header>

      <main>
        {/* Hero: the promise on the left, real reels stacked on the right */}
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pt-12 pb-20 sm:px-6 md:grid-cols-[1.1fr_1fr] md:pt-20">
          <div>
            {/* Letter-spacing breaks Devanagari conjuncts: the mono label style is for Latin only. */}
            <p className={locale === "ne" ? "text-sm font-medium text-zinc-500" : "font-mono text-xs uppercase tracking-widest text-zinc-500"}>{l.eyebrow}</p>
            <h1 className="mt-4 text-[clamp(2.6rem,6vw,4.6rem)] font-semibold leading-[1.05] tracking-tight">
              {l.title}<br /><span className="text-accent">{l.titleAccent}</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-zinc-600">{l.lead}</p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              {cta()}
              <a href="#examples" className="text-sm font-medium text-zinc-700 underline underline-offset-4 hover:text-zinc-900">{l.seeExamples}</a>
            </div>
            <p className="mt-3 text-sm text-zinc-500">{l.ctaNote}</p>
          </div>
          {reels.length > 0 && (
            <div aria-hidden className="relative mx-auto h-[460px] w-full max-w-[420px] sm:h-[540px]">
              {reels.map((r, i) => (
                <video key={r.src} src={r.src} poster={r.poster} autoPlay muted loop playsInline preload={i === 0 ? "auto" : "metadata"}
                  className={`absolute top-0 aspect-[9/16] h-full rounded-[28px] border-[6px] border-zinc-900 bg-black object-cover shadow-2xl ${
                    ["left-1/2 z-10 -translate-x-1/2", "left-0 top-10 h-[85%] -rotate-6 opacity-90", "right-0 top-10 h-[85%] rotate-6 opacity-90"][i]}`} />
              ))}
            </div>
          )}
        </section>

        {reels.length > 0 && (
          <section id="examples" aria-labelledby="ex-h" className="scroll-mt-16 border-y border-zinc-200 bg-white py-16">
            <div className="mx-auto max-w-6xl px-4 sm:px-6">
              <h2 id="ex-h" className="text-3xl font-semibold">{fmt(l.examplesTitle, { brand: BRAND_NAME })}</h2>
              <p className="mt-2 text-zinc-600">{l.examplesLead}</p>
              <ul className="-mx-4 mt-8 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-6 sm:overflow-visible sm:px-0">
                {reels.map((r) => (
                  <li key={r.src} className="w-[68%] shrink-0 snap-start sm:w-auto">
                    <video src={r.src} poster={r.poster} controls playsInline preload="none" width={720} height={1280} lang={r.lang}
                      className="aspect-[9/16] h-auto w-full rounded-2xl bg-black shadow-md" />
                    <p lang={r.lang} className="mt-3 font-medium">{r.title}</p>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        <section id="how" aria-labelledby="how-h" className="mx-auto max-w-6xl scroll-mt-16 px-4 py-20 sm:px-6">
          <h2 id="how-h" className="max-w-2xl text-3xl font-semibold">{l.howTitle}</h2>
          <ol className="mt-10 grid gap-10 md:grid-cols-3">
            {l.steps.map((s, i) => (
              <li key={s.title} className="relative border-t-2 border-zinc-900 pt-5">
                <span className="font-mono text-5xl font-semibold text-accent/90">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="mt-3 text-xl font-semibold">{s.title}</h3>
                <p className="mt-2 leading-relaxed text-zinc-600">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="templates" aria-labelledby="tpl-h" className="scroll-mt-16 bg-zinc-900 py-20 text-white">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 id="tpl-h" className="text-3xl font-semibold">{l.templatesTitle}</h2>
            <p className="mt-2 max-w-2xl text-zinc-400">{l.templatesLead}</p>
          </div>
          <ul className="mt-10 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pb-4 sm:scroll-px-6 sm:px-6 lg:scroll-px-[max(1.5rem,calc((100vw-72rem)/2+1.5rem))] lg:px-[max(1.5rem,calc((100vw-72rem)/2+1.5rem))]">
            {TEMPLATES.map((id) => (
              // eslint-disable-next-line @next/next/no-img-element
              <li key={id} className="shrink-0 snap-start"><img src={`/styles/${id}.jpg`} alt="" width={180} height={320} loading="lazy" className="h-[320px] w-[180px] rounded-xl object-cover ring-1 ring-white/10 transition hover:-translate-y-1" /></li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="for-h" className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <h2 id="for-h" className="text-3xl font-semibold">{l.forTitle}</h2>
          <ul className="mt-8 grid gap-px overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-200 sm:grid-cols-2">
            {l.audiences.map((a) => (
              <li key={a.title} className="bg-white p-6">
                <h3 className="text-lg font-semibold">{a.title}</h3>
                <p className="mt-1.5 text-zinc-600">{a.body}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="price-h" className="border-t border-zinc-200 bg-white py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 id="price-h" className="text-3xl font-semibold">{l.pricingTitle}</h2>
            <p className="mt-2 text-zinc-600">{l.pricingLead}</p>
            <PricingTable set={set} signedIn={false} usage={null} billingOn={billingEnabled()} />
            <Link href="/pricing" className="mt-6 inline-block text-sm font-medium underline underline-offset-4">{l.allPricing}</Link>
          </div>
        </section>

        <section id="faq" aria-labelledby="faq-h" className="mx-auto max-w-3xl scroll-mt-16 px-4 py-20 sm:px-6">
          <h2 id="faq-h" className="text-3xl font-semibold">{l.faqTitle}</h2>
          <div className="mt-6 divide-y divide-zinc-200 border-y border-zinc-200">
            {l.faq.map((f) => (
              <details key={f.q} className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                  {f.q}<span aria-hidden className="text-xl text-zinc-400 transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-2 leading-relaxed text-zinc-600">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="bg-accent px-4 py-16 text-center text-white">
          <h2 className="text-3xl font-semibold">{l.finalTitle}</h2>
          <Link href="/signup" className="mt-6 inline-flex rounded-xl bg-white px-6 py-3.5 font-semibold text-accent-dark transition hover:-translate-y-0.5">{l.cta}</Link>
        </section>
      </main>

      <footer className="mx-auto flex max-w-6xl flex-wrap items-center gap-5 px-4 py-8 text-sm text-zinc-500 sm:px-6">
        <span className="font-mono text-xs uppercase tracking-widest">{BRAND_NAME}</span>
        <Link href="/privacy" className="hover:text-zinc-800">{l.footerPrivacy}</Link>
        <Link href="/terms" className="hover:text-zinc-800">{l.footerTerms}</Link>
        <Link href="/pricing" className="hover:text-zinc-800">{t.common.pricing}</Link>
      </footer>
    </div>
  );
}
