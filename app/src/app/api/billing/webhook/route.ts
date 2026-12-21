import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { handleStripeEvent } from "@/lib/billing-webhook";
import { billingEnabled, env } from "@/lib/env";
import { sendMail } from "@/lib/mail";
import { stripe } from "@/lib/stripe";

/** Stripe webhook. No session: the request is trusted only through its signature. */
export async function POST(req: Request) {
  if (!billingEnabled()) return NextResponse.json({ error: "Payments aren't set up on this server." }, { status: 503 });
  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(body, req.headers.get("stripe-signature") ?? "", env.stripe.webhookSecret);
  } catch {
    return NextResponse.json({ error: "Bad signature." }, { status: 400 });
  }
  try {
    const { result, mails } = await handleStripeEvent(event);
    for (const m of mails) await sendMail(m).catch((e) => console.error(`[billing] email to ${m.to} failed`, e));
    return NextResponse.json({ received: true, result });
  } catch (e) {
    console.error(`[billing] ${event.type} ${event.id} failed`, e);
    return NextResponse.json({ error: "Could not process the event." }, { status: 500 });
  }
}
