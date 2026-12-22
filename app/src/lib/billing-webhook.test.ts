// Database test (TEST_DATABASE_URL, see account.test.ts). Events are signed for real; only Stripe's API calls are faked.
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("Stripe webhook", () => {
  const W = `w${Date.now()}`;
  const SECRET = "whsec_test_secret";
  const subs: Record<string, unknown> = {};
  const sent: { to: string; subject: string }[] = [];
  const bodies: string[] = [];
  let POST: (req: Request) => Promise<Response>;
  let signer: import("stripe").default;
  let db: typeof import("./db");
  let schema: typeof import("./db/schema");
  let credits: typeof import("./credits");
  let eq: typeof import("drizzle-orm").eq;
  let n = 0;

  const send = (type: string, object: object, opts: { id?: string; badSig?: boolean } = {}) => {
    const payload = JSON.stringify({ id: opts.id ?? `evt_${W}_${++n}`, object: "event", type, created: 1, data: { object } });
    const header = signer.webhooks.generateTestHeaderString({ payload, secret: opts.badSig ? "whsec_wrong" : SECRET });
    return POST(new Request("http://x/api/billing/webhook", { method: "POST", body: payload, headers: { "stripe-signature": header } }));
  };
  const subscription = (id: string, lookup: string, status = "active", extra: object = {}) => {
    subs[id] = { id, object: "subscription", status, cancel_at_period_end: false, metadata: { userId: W },
      customer: { id: `cus_${W}`, object: "customer", address: { country: "NP" } }, items: { data: [{ price: { lookup_key: lookup } }] }, ...extra };
  };
  const state = async () => {
    const [s] = await db.db.select().from(schema.subscription).where(eq(schema.subscription.userId, W));
    return { ...s, balance: (await credits.usageFor(W)).balance };
  };

  beforeAll(async () => {
    vi.stubEnv("DATABASE_URL", url!);
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_fake");
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", SECRET);
    vi.stubEnv("ADMIN_EMAILS", "admin@example.com");
    db = await import("./db");
    schema = await import("./db/schema");
    credits = await import("./credits");
    eq = (await import("drizzle-orm")).eq;
    const Stripe = (await import("stripe")).default;
    signer = new Stripe("sk_test_fake");
    const fake = new Stripe("sk_test_fake");
    fake.subscriptions.retrieve = (async (id: string) => subs[id]) as never;
    fake.paymentIntents.retrieve = (async () => ({ metadata: { userId: W, kind: "topup", pack: "10" }, latest_charge: { receipt_url: "https://pay.stripe.com/receipts/r_t" } })) as never;
    (await import("./stripe")).setStripe(fake);
    (await import("./mail")).setMailTransport(async (m) => { sent.push({ to: m.to, subject: m.subject }); bodies.push(m.text); });
    POST = (await import("../app/api/billing/webhook/route")).POST;
    await db.db.insert(schema.user).values({ id: W, name: "Maya", email: `${W}@example.com`, emailVerified: true });
  });

  afterAll(async () => {
    await db.db.delete(schema.user).where(eq(schema.user.id, W));
    await db.pool.end();
  });

  test("a bad signature is refused", async () => {
    expect((await send("invoice.paid", {}, { badSig: true })).status).toBe(400);
  });

  test("buying Creator: the plan changes at once and the period restarts with 40 credits", async () => {
    subscription("sub_1", "reels_creator_month_sa");
    const checkout = { id: "cs_1", object: "checkout.session", mode: "subscription", customer: `cus_${W}`, subscription: "sub_1", metadata: { userId: W } };
    const res = await send("checkout.session.completed", checkout, { id: `evt_${W}_checkout` });
    expect(res.status).toBe(200);
    const s = await state();
    expect(s).toMatchObject({ plan: "creator", priceSet: "south-asia", billingCountry: "NP", providerSubscriptionId: "sub_1", balance: 40 });
    // Stripe sends events more than once: the repeat changes nothing.
    expect(await (await send("checkout.session.completed", checkout, { id: `evt_${W}_checkout` })).json()).toMatchObject({ result: "duplicate" });
    expect((await state()).balance).toBe(40);
  });

  test("upgrading to Pro adds the difference; cancelling keeps Pro until Stripe ends the subscription", async () => {
    subscription("sub_1", "reels_pro_month_sa");
    await send("customer.subscription.updated", { id: "sub_1", object: "subscription" });
    expect(await state()).toMatchObject({ plan: "pro", balance: 150 });

    subscription("sub_1", "reels_pro_month_sa", "active", { cancel_at_period_end: true });
    await send("customer.subscription.updated", { id: "sub_1", object: "subscription" });
    expect(await state()).toMatchObject({ plan: "pro", cancelAtPeriodEnd: true });

    subscription("sub_1", "reels_pro_month_sa", "past_due");
    await send("customer.subscription.updated", { id: "sub_1", object: "subscription" });
    expect((await state()).plan).toBe("pro"); // grace while Stripe retries

    subscription("sub_1", "reels_pro_month_sa", "canceled");
    await send("customer.subscription.deleted", { id: "sub_1", object: "subscription" });
    expect(await state()).toMatchObject({ plan: "free", providerSubscriptionId: null, cancelAtPeriodEnd: false });
  });

  test("an old subscription ending does not undo the current one", async () => {
    subscription("sub_2", "reels_creator_year_std");
    await send("customer.subscription.created", { id: "sub_2", object: "subscription" });
    expect((await state()).plan).toBe("creator");
    subscription("sub_1", "reels_pro_month_sa", "canceled");
    await send("customer.subscription.deleted", { id: "sub_1", object: "subscription" });
    expect(await state()).toMatchObject({ plan: "creator", providerSubscriptionId: "sub_2" });
  });

  test("subscriptions that aren't ours are ignored", async () => {
    subs.sub_other = { id: "sub_other", status: "active", metadata: { userId: W }, customer: `cus_${W}`, cancel_at_period_end: false, items: { data: [{ price: { lookup_key: "supoclipper_pro" } }] } };
    await send("customer.subscription.updated", { id: "sub_other", object: "subscription" });
    expect((await state()).providerSubscriptionId).toBe("sub_2");
  });

  test("a top-up adds credits once and sends a receipt", async () => {
    const before = (await state()).balance;
    sent.length = 0;
    const session = { id: "cs_t", object: "checkout.session", mode: "payment", payment_status: "paid", amount_total: 150, payment_intent: "pi_t", metadata: { userId: W, kind: "topup", pack: "10" } };
    await send("checkout.session.completed", session, { id: `evt_${W}_topup` });
    await send("checkout.session.completed", session, { id: `evt_${W}_topup` });
    expect((await state()).balance).toBe(before + 10);
    expect(sent).toEqual([{ to: `${W}@example.com`, subject: "रसिद / Receipt: 10 credits" }]);
    expect(bodies.at(-1)).toContain("https://pay.stripe.com/receipts/r_t");
  });

  test("a refunded top-up takes its credits back, partial refunds only once each", async () => {
    const before = (await state()).balance;
    const charge = (refunded: number) => ({ id: "ch_t", object: "charge", payment_intent: "pi_t", amount: 150, amount_refunded: refunded });
    await send("charge.refunded", charge(75));
    expect((await state()).balance).toBe(before - 5);
    await send("charge.refunded", charge(150));
    await send("charge.refunded", charge(150));
    expect((await state()).balance).toBe(before - 10);
  });

  test("a dispute emails the admins a dashboard link", async () => {
    sent.length = 0;
    await send("charge.dispute.created", { id: "dp_1", object: "dispute", amount: 999, reason: "fraudulent", charge: "ch_t" });
    expect(sent).toEqual([{ to: "admin@example.com", subject: "Stripe dispute: $9.99" }]);
    expect(bodies.at(-1)).toContain("https://dashboard.stripe.com/test/disputes/dp_1");
  });

  test("a failed payment emails the card-update link", async () => {
    sent.length = 0;
    await send("invoice.payment_failed", { id: "in_1", object: "invoice", customer: `cus_${W}`, hosted_invoice_url: "https://invoice.stripe.com/i/x", amount_paid: 0 });
    expect(sent.map((m) => m.subject)).toEqual(["भुक्तानी भएन / Your payment didn't go through"]);
  });
});
