// Creates (or finds) the Reels Studio products, prices and customer-portal configurations in Stripe, from src/lib/billing.ts.
// Safe to run again: prices are matched by lookup key, products and portal configurations by metadata.
// Usage: STRIPE_SECRET_KEY=sk_test_… npm run stripe:setup     (use a test key first)
import "../src/worker/load-env";
import Stripe from "stripe";
import { PLAN_PRICES, planLookupKey, PRICE_SETS, TOP_UPS, topUpLookupKey, type PaidPlan, type PriceSet, type TopUpPack } from "../src/lib/billing";

const key = process.env.STRIPE_SECRET_KEY;
if (!key) { console.error("Set STRIPE_SECRET_KEY."); process.exit(1); }
const stripe = new Stripe(key);
console.log(`Stripe ${key.startsWith("sk_live") ? "LIVE" : "test"} mode`);

const TAX_CODE = "txcd_10103000"; // Software as a service (SaaS), personal use: what Stripe Tax uses when STRIPE_TAX=true

async function product(id: string, name: string, description: string) {
  const found = await stripe.products.search({ query: `metadata['reels_product']:'${id}'` });
  const f = found.data[0];
  if (f) {
    if (!f.tax_code) { await stripe.products.update(f.id, { tax_code: TAX_CODE }); console.log(`  tax code on ${name}`); }
    return f.id;
  }
  const p = await stripe.products.create({ name, description, tax_code: TAX_CODE, metadata: { reels_product: id } });
  console.log(`  product ${name}`);
  return p.id;
}

async function price(lookup: string, productId: string, cents: number, recurring?: Stripe.PriceCreateParams.Recurring) {
  const found = await stripe.prices.list({ lookup_keys: [lookup], active: true, limit: 1 });
  if (found.data[0]) {
    if (found.data[0].unit_amount !== cents) console.warn(`  ! ${lookup} is ${found.data[0].unit_amount} in Stripe, ${cents} in billing.ts: change one of them`);
    return found.data[0].id;
  }
  const p = await stripe.prices.create({ product: productId, currency: "usd", unit_amount: cents, lookup_key: lookup, recurring, tax_behavior: "exclusive" });
  console.log(`  price ${lookup} ${cents / 100} USD`);
  return p.id;
}

const products: Record<PaidPlan, string> = {
  creator: await product("creator", "Reels Studio Creator", "40 reels a month, up to 90 seconds, 1080p, no watermark"),
  pro: await product("pro", "Reels Studio Pro", "150 reels a month, up to 90 seconds, 1080p, priority queue"),
};
const portalPrices: Record<PriceSet, Record<PaidPlan, string[]>> = { standard: { creator: [], pro: [] }, "south-asia": { creator: [], pro: [] } };
for (const plan of Object.keys(PLAN_PRICES) as PaidPlan[]) {
  for (const set of PRICE_SETS) {
    for (const interval of ["month", "year"] as const) {
      portalPrices[set][plan].push(await price(planLookupKey(plan, interval, set), products[plan], PLAN_PRICES[plan][set][interval], { interval }));
    }
  }
}
for (const pack of Object.keys(TOP_UPS) as TopUpPack[]) {
  const pid = await product(`topup-${pack}`, `Reels Studio ${pack} credits`, `${TOP_UPS[pack].credits} credits that never expire`);
  for (const set of PRICE_SETS) await price(topUpLookupKey(pack, set), pid, TOP_UPS[pack].price[set]);
}

// One portal configuration per price set: switch plan or interval within the set, cancel at period end, update card.
const existing = await stripe.billingPortal.configurations.list({ active: true, limit: 100 });
for (const set of PRICE_SETS) {
  if (existing.data.some((c) => c.metadata?.reels_price_set === set)) continue;
  await stripe.billingPortal.configurations.create({
    metadata: { reels_price_set: set },
    business_profile: { headline: "Reels Studio" },
    features: {
      customer_update: { enabled: true, allowed_updates: ["email", "address"] },
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      subscription_cancel: { enabled: true, mode: "at_period_end" },
      subscription_update: {
        enabled: true, default_allowed_updates: ["price"], proration_behavior: "create_prorations",
        products: (Object.keys(products) as PaidPlan[]).map((p) => ({ product: products[p], prices: portalPrices[set][p] })),
      },
    },
  });
  console.log(`  portal configuration ${set}`);
}
console.log("Done. Next: add the webhook endpoint (see HANDOFF.md).");
