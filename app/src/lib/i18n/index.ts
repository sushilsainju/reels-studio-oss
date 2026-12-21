import { en, type Dict } from "./en";
import { ne } from "./ne";

export type { Dict };
export type Locale = "ne" | "en";
export const LOCALES: Locale[] = ["ne", "en"];
export const LOCALE_COOKIE = "reels_lang";

export function dictFor(locale: Locale): Dict {
  return locale === "ne" ? ne : en;
}

/** The cookie wins; else the browser's languages (Nepali or Hindi first → Nepali); else English. */
export function pickLocale(cookie: string | undefined, acceptLanguage: string | null): Locale {
  if (cookie === "ne" || cookie === "en") return cookie;
  const first = (acceptLanguage ?? "").split(",").map((s) => s.trim().slice(0, 2).toLowerCase()).find((s) => s && s !== "*");
  return first === "ne" || first === "hi" ? "ne" : "en";
}

/** Fills {name} placeholders: fmt("{n} credits", { n: 5 }). */
export function fmt(s: string, vars: Record<string, string | number>): string {
  return s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}
