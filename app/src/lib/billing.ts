/** What we sell, in one place: the pricing page reads it and scripts/stripe-setup.ts creates the Stripe prices from it. */
export type PriceSet = "standard" | "south-asia";
export type PaidPlan = "creator" | "pro";
export type Interval = "month" | "year";
export type TopUpPack = "10" | "50";

export const PRICE_SETS: PriceSet[] = ["standard", "south-asia"];
export const SOUTH_ASIA = ["NP", "IN", "BD", "PK", "LK", "BT"];

/** Amounts in US cents. Yearly is ten months (two months free). */
export const PLAN_PRICES: Record<PaidPlan, Record<PriceSet, Record<Interval, number>>> = {
  creator: { standard: { month: 900, year: 9000 }, "south-asia": { month: 399, year: 3990 } },
  pro: { standard: { month: 2400, year: 24000 }, "south-asia": { month: 999, year: 9990 } },
};

export const TOP_UPS: Record<TopUpPack, { credits: number; price: Record<PriceSet, number> }> = {
  "10": { credits: 10, price: { standard: 300, "south-asia": 150 } },
  "50": { credits: 50, price: { standard: 1200, "south-asia": 600 } },
};

const SET_KEY: Record<PriceSet, string> = { standard: "std", "south-asia": "sa" };

export const planLookupKey = (plan: PaidPlan, interval: Interval, set: PriceSet) => `reels_${plan}_${interval}_${SET_KEY[set]}`;
export const topUpLookupKey = (pack: TopUpPack, set: PriceSet) => `reels_topup_${pack}_${SET_KEY[set]}`;

/** The plan, interval and price set a Stripe lookup key stands for, or null for anything that isn't ours. */
export function parsePlanLookupKey(key: string | null | undefined): { plan: PaidPlan; interval: Interval; set: PriceSet } | null {
  const m = /^reels_(creator|pro)_(month|year)_(std|sa)$/.exec(key ?? "");
  if (!m) return null;
  return { plan: m[1] as PaidPlan, interval: m[2] as Interval, set: m[3] === "sa" ? "south-asia" : "standard" };
}

/** The visitor's country as the CDN reports it (CloudFront, Cloudflare or Vercel), or null. */
export function countryFrom(headers: Headers): string | null {
  for (const h of ["cloudfront-viewer-country", "cf-ipcountry", "x-vercel-ip-country"]) {
    const v = headers.get(h)?.trim().toUpperCase();
    if (v && /^[A-Z]{2}$/.test(v)) return v;
  }
  return null;
}

export const priceSetForCountry = (country: string | null | undefined): PriceSet =>
  country && SOUTH_ASIA.includes(country.toUpperCase()) ? "south-asia" : "standard";

export const usd = (cents: number) => `$${(cents / 100).toFixed(cents % 100 ? 2 : 0)}`;
