import { cookies, headers } from "next/headers";
import { dictFor, LOCALE_COOKIE, pickLocale, type Dict, type Locale } from ".";

/** The visitor's interface language, for server components, route handlers and server-side messages. */
export async function getLocale(): Promise<Locale> {
  try {
    const [c, h] = await Promise.all([cookies(), headers()]);
    return pickLocale(c.get(LOCALE_COOKIE)?.value, h.get("accept-language"));
  } catch {
    return "en"; // outside a request (worker, scripts)
  }
}

export async function getT(): Promise<Dict> {
  return dictFor(await getLocale());
}
