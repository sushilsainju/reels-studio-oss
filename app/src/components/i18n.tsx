"use client";
import { useRouter } from "next/navigation";
import { createContext, useContext, useTransition } from "react";
import { LOCALE_COOKIE, type Dict, type Locale } from "@/lib/i18n";

const Ctx = createContext<{ locale: Locale; t: Dict } | null>(null);

export function LangProvider({ locale, t, children }: { locale: Locale; t: Dict; children: React.ReactNode }) {
  return <Ctx.Provider value={{ locale, t }}>{children}</Ctx.Provider>;
}

function useLang() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useT() needs <LangProvider> (the root layout adds it).");
  return v;
}
export const useT = (): Dict => useLang().t;
export const useLocale = (): Locale => useLang().locale;

/** नेपाली | English: stores the choice for a year and redraws the page in it. */
export function LangSwitch({ className = "" }: { className?: string }) {
  const { locale } = useLang();
  const router = useRouter();
  const [pending, start] = useTransition();
  const set = (l: Locale) => {
    if (l === locale) return;
    document.cookie = `${LOCALE_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
    start(() => router.refresh());
  };
  const btn = (l: Locale, label: string) => (
    <button type="button" onClick={() => set(l)} aria-pressed={locale === l} lang={l}
      className={`rounded-full px-2.5 py-0.5 transition-colors ${locale === l ? "bg-zinc-900 text-white" : "text-zinc-600 hover:text-zinc-900"}`}>{label}</button>
  );
  return (
    <div role="group" aria-label="Language / भाषा" className={`inline-flex rounded-full border border-zinc-200 bg-white p-0.5 text-[13px] ${pending ? "opacity-60" : ""} ${className}`}>
      {btn("ne", "नेपाली")}{btn("en", "English")}
    </div>
  );
}
