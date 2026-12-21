import { NextResponse } from "next/server";
import { withUser } from "@/lib/credits";
import { billingEnabled, env } from "@/lib/env";
import { handle, HttpError, requireUser } from "@/lib/http";
import { portalConfigId, stripe } from "@/lib/stripe";
import { getT } from "@/lib/i18n/server";

/** Stripe's customer portal: change plan or interval, cancel at period end, update the card, invoices. */
export const POST = handle(async () => {
  const user = await requireUser();
  if (!billingEnabled()) throw new HttpError(503, (await getT()).errors.paymentsNotSetUp);
  const sub = await withUser(user.id, async (_tx, s) => s);
  if (!sub.providerCustomerId) throw new HttpError(400, (await getT()).errors.notPaidYet);
  const session = await stripe().billingPortal.sessions.create({
    customer: sub.providerCustomerId,
    return_url: `${env.appUrl}/settings/account`,
    configuration: await portalConfigId(sub.priceSet === "south-asia" ? "south-asia" : "standard"),
  });
  return NextResponse.json({ url: session.url });
});
