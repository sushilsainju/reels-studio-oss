import { and, eq, sql } from "drizzle-orm";
import type Stripe from "stripe";
import { parsePlanLookupKey, SOUTH_ASIA, TOP_UPS, usd, type TopUpPack } from "./billing";
import { balance, changePlan, ensurePeriod, type Tx } from "./credits";
import { db } from "./db";
import { env } from "./env";
import { billingEvent, creditLedger, subscription, user } from "./db/schema";
import type { Mail } from "./mail";
import { disputeMail, paymentFailedMail, receiptMail } from "./mail-templates";
import type { PlanId } from "./plans";
import { stripe } from "./stripe";

const LIVE = ["active", "trialing", "past_due"]; // past_due: Stripe is still retrying, keep the plan (the grace period)

const idOf = (x: string | { id: string } | null | undefined) => (typeof x === "string" ? x : x?.id ?? null);

async function userByCustomer(tx: Tx, customerId: string | null) {
  if (!customerId) return null;
  const [s] = await tx.select({ userId: subscription.userId }).from(subscription).where(eq(subscription.providerCustomerId, customerId));
  return s?.userId ?? null;
}

async function contact(tx: Tx, userId: string) {
  const [u] = await tx.select({ email: user.email, name: user.name }).from(user).where(eq(user.id, userId));
  return u ?? null;
}

/** Makes our subscription row match Stripe's current state of this subscription (never the event payload, which may be stale). */
async function syncSubscription(tx: Tx, subscriptionId: string, hintUserId?: string) {
  const s = await stripe().subscriptions.retrieve(subscriptionId, { expand: ["customer"] });
  const customer = typeof s.customer === "string" ? null : (s.customer as Stripe.Customer);
  const customerId = idOf(s.customer);
  const userId = s.metadata?.userId || hintUserId || (await userByCustomer(tx, customerId));
  const parsed = parsePlanLookupKey(s.items.data[0]?.price?.lookup_key);
  if (!userId || !parsed) return; // not one of ours
  const [exists] = await tx.select({ id: user.id }).from(user).where(eq(user.id, userId));
  if (!exists) return; // the account was deleted

  const sub = await ensurePeriod(tx, userId);
  const live = LIVE.includes(s.status);
  // An older subscription ending must not undo the one the user has now.
  if (!live && sub.providerSubscriptionId && sub.providerSubscriptionId !== s.id) return;

  const country = customer && !("deleted" in customer && customer.deleted) ? customer.address?.country ?? null : null;
  if (parsed.set === "south-asia" && country && !SOUTH_ASIA.includes(country)) {
    console.warn(`[billing] ${userId} pays South Asia prices with a billing address in ${country}`);
  }
  const target: PlanId = live ? parsed.plan : "free";
  const fields = {
    provider: "stripe", betaEndsAt: null, providerCustomerId: customerId, providerSubscriptionId: live ? s.id : null, status: s.status,
    priceSet: parsed.set, billingCountry: country, cancelAtPeriodEnd: live && s.cancel_at_period_end,
  };
  if (sub.plan !== target) await changePlan(tx, sub, target, fields);
  else await tx.update(subscription).set({ ...fields, updatedAt: new Date() }).where(eq(subscription.userId, userId));
}

async function topUp(tx: Tx, session: Stripe.Checkout.Session, mails: Mail[]) {
  const userId = session.metadata?.userId;
  const pack = TOP_UPS[session.metadata?.pack as TopUpPack];
  if (!userId || !pack || session.payment_status !== "paid") return;
  const sub = await ensurePeriod(tx, userId);
  await tx.insert(creditLedger).values({ userId, delta: pack.credits, reason: "top-up", periodStart: sub.periodStart, note: `checkout ${session.id}` });
  const who = await contact(tx, userId);
  if (who) mails.push(receiptMail(who.email, who.name, `${pack.credits} credits`, usd(session.amount_total ?? 0), await receiptUrl(session)));
}

/** One-time payments have no hosted invoice (invoice_creation is off): link Stripe's receipt for the charge, else the account page. */
async function receiptUrl(session: Stripe.Checkout.Session): Promise<string> {
  const pi = idOf(session.payment_intent);
  try {
    if (pi) {
      const intent = await stripe().paymentIntents.retrieve(pi, { expand: ["latest_charge"] });
      const charge = intent.latest_charge;
      if (charge && typeof charge !== "string" && charge.receipt_url) return charge.receipt_url;
    }
  } catch (e) {
    console.warn(`[billing] no receipt link for ${session.id}`, e);
  }
  return `${env.appUrl}/settings/account`;
}

/**
 * A refunded top-up takes back its credits in proportion to the amount refunded, never more than the user has left.
 * Partial refunds arrive as separate events with a growing amount_refunded, so take only what earlier ones didn't.
 * Subscription refunds change nothing here: cancel the subscription in Stripe and its events end the plan.
 */
async function refundTopUp(tx: Tx, charge: Stripe.Charge) {
  const pi = idOf(charge.payment_intent);
  if (!pi || !charge.amount_refunded || !charge.amount) return;
  const { userId, kind, pack: p } = (await stripe().paymentIntents.retrieve(pi)).metadata ?? {};
  const pack = TOP_UPS[p as TopUpPack];
  if (kind !== "topup" || !userId || !pack) return;
  const [exists] = await tx.select({ id: user.id }).from(user).where(eq(user.id, userId));
  if (!exists) return;
  const note = `refund ${charge.id}`;
  const [prev] = await tx.select({ taken: sql<number>`coalesce(-sum(${creditLedger.delta}), 0)::int` }).from(creditLedger)
    .where(and(eq(creditLedger.userId, userId), eq(creditLedger.note, note)));
  const sub = await ensurePeriod(tx, userId);
  const due = Math.floor((pack.credits * Math.min(charge.amount_refunded, charge.amount)) / charge.amount) - (prev?.taken ?? 0);
  const take = Math.min(due, await balance(tx, userId));
  if (take > 0) await tx.insert(creditLedger).values({ userId, delta: -take, reason: "top-up-refund", periodStart: sub.periodStart, note });
}

/** Disputes need a human answer in the Stripe dashboard before the deadline: tell the admins. */
function disputeAlert(d: Stripe.Dispute, livemode: boolean, mails: Mail[]) {
  const url = `https://dashboard.stripe.com/${livemode ? "" : "test/"}disputes/${d.id}`;
  for (const to of env.adminEmails) mails.push(disputeMail(to, usd(d.amount), d.reason, url));
}

async function invoiceMail(tx: Tx, invoice: Stripe.Invoice, failed: boolean, mails: Mail[]) {
  const userId = await userByCustomer(tx, idOf(invoice.customer));
  if (!userId || !invoice.hosted_invoice_url) return;
  if (!failed && !invoice.amount_paid) return; // free invoices (e.g. 100% coupons): nothing to confirm
  const who = await contact(tx, userId);
  if (!who) return;
  if (failed) { mails.push(paymentFailedMail(who.email, who.name, invoice.hosted_invoice_url)); return; }
  const what = invoice.lines?.data?.[0]?.description?.replace(/^\d+ × /, "") || "Reels Studio";
  mails.push(receiptMail(who.email, who.name, what, usd(invoice.amount_paid), invoice.hosted_invoice_url));
}

/**
 * Applies one verified Stripe event. The event id is stored in the same transaction as its effects,
 * so a repeat is skipped and a failure rolls both back (Stripe then retries). Returns the emails to send after commit.
 */
export async function handleStripeEvent(event: Stripe.Event): Promise<{ result: "done" | "duplicate"; mails: Mail[] }> {
  const mails: Mail[] = [];
  const result = await db.transaction(async (tx) => {
    const fresh = await tx.insert(billingEvent).values({ id: event.id, type: event.type }).onConflictDoNothing().returning();
    if (!fresh.length) return "duplicate" as const;
    switch (event.type) {
      case "checkout.session.completed": {
        const s = event.data.object;
        if (s.mode === "payment" && s.metadata?.kind === "topup") await topUp(tx, s, mails);
        else if (s.mode === "subscription" && s.subscription) {
          const uid = s.metadata?.userId;
          if (uid && s.customer) {
            await ensurePeriod(tx, uid);
            await tx.update(subscription).set({ provider: "stripe", providerCustomerId: idOf(s.customer), updatedAt: new Date() }).where(eq(subscription.userId, uid));
          }
          await syncSubscription(tx, idOf(s.subscription)!, uid);
        }
        break;
      }
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
        await syncSubscription(tx, event.data.object.id);
        break;
      case "invoice.paid":
        await invoiceMail(tx, event.data.object, false, mails);
        break;
      case "invoice.payment_failed":
        await invoiceMail(tx, event.data.object, true, mails);
        break;
      case "charge.refunded":
        await refundTopUp(tx, event.data.object);
        break;
      case "charge.dispute.created":
        disputeAlert(event.data.object, event.livemode, mails);
        break;
    }
    return "done" as const;
  });
  return { result, mails };
}
