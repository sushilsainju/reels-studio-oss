import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { countryFrom, planLookupKey, priceSetForCountry, topUpLookupKey } from "@/lib/billing";
import { withUser } from "@/lib/credits";
import { subscription } from "@/lib/db/schema";
import { billingEnabled, env } from "@/lib/env";
import { handle, HttpError, requireUser } from "@/lib/http";
import { rateLimit } from "@/lib/limit";
import { priceId, stripe } from "@/lib/stripe";
import { getT } from "@/lib/i18n/server";

const Body = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("plan"), plan: z.enum(["creator", "pro"]), interval: z.enum(["month", "year"]) }),
  z.object({ kind: z.literal("topup"), pack: z.enum(["10", "50"]) }),
]);

export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  if (!billingEnabled()) throw new HttpError(503, (await getT()).errors.paymentsNotSetUp);
  await rateLimit(user.id, "checkout", 10, 600);
  const body = Body.parse(await req.json());
  const set = priceSetForCountry(countryFrom(req.headers));
  const lookup = body.kind === "plan" ? planLookupKey(body.plan, body.interval, set) : topUpLookupKey(body.pack, set);
  const price = await priceId(lookup);

  const customer = await withUser(user.id, async (tx, sub) => {
    if (body.kind === "plan" && sub.providerSubscriptionId && sub.plan !== "free") {
      throw new HttpError(409, (await getT()).errors.alreadyPaid);
    }
    if (sub.providerCustomerId) return sub.providerCustomerId;
    const c = await stripe().customers.create({ email: user.email, name: user.name, metadata: { userId: user.id } });
    await tx.update(subscription).set({ provider: "stripe", providerCustomerId: c.id, updatedAt: new Date() }).where(eq(subscription.userId, user.id));
    return c.id;
  });

  const metadata = { userId: user.id, priceSet: set, kind: body.kind, ...(body.kind === "topup" ? { pack: body.pack } : {}) };
  const session = await stripe().checkout.sessions.create({
    mode: body.kind === "plan" ? "subscription" : "payment",
    customer,
    client_reference_id: user.id,
    line_items: [{ price, quantity: 1 }],
    metadata,
    ...(body.kind === "plan" ? { subscription_data: { metadata }, allow_promotion_codes: true } : { payment_intent_data: { metadata } }),
    billing_address_collection: "required",
    ...(env.stripe.tax ? { automatic_tax: { enabled: true }, tax_id_collection: { enabled: true } } : {}),
    customer_update: { address: "auto", name: "auto" },
    success_url: `${env.appUrl}/settings/account?billing=${body.kind === "plan" ? "subscribed" : "topped-up"}`,
    cancel_url: `${env.appUrl}/pricing`,
  });
  if (!session.url) throw new HttpError(502, (await getT()).errors.noCheckout);
  return NextResponse.json({ url: session.url });
});
