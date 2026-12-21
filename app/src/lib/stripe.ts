import Stripe from "stripe";
import type { PriceSet } from "./billing";
import { env } from "./env";
import { HttpError } from "./http-error";

let client: Stripe | null = null;

export function stripe(): Stripe {
  if (!env.stripe.secretKey) throw new HttpError(503, "Payments aren't set up on this server.");
  return (client ??= new Stripe(env.stripe.secretKey));
}

/** Test seam. */
export function setStripe(s: Stripe | null) {
  client = s;
}

const TTL = 10 * 60_000;
const prices = new Map<string, { id: string; at: number }>();

/** The active price with this lookup key (made by `npm run stripe:setup`). */
export async function priceId(lookupKey: string): Promise<string> {
  const hit = prices.get(lookupKey);
  if (hit && Date.now() - hit.at < TTL) return hit.id;
  const r = await stripe().prices.list({ lookup_keys: [lookupKey], active: true, limit: 1 });
  const id = r.data[0]?.id;
  if (!id) throw new HttpError(503, `Price ${lookupKey} is missing in Stripe. Run npm run stripe:setup.`);
  prices.set(lookupKey, { id, at: Date.now() });
  return id;
}

/** The customer portal configuration for a price set, so users can only switch to prices in their own set. */
export async function portalConfigId(set: PriceSet): Promise<string | undefined> {
  const r = await stripe().billingPortal.configurations.list({ active: true, limit: 100 });
  return r.data.find((c) => c.metadata?.reels_price_set === set)?.id;
}
