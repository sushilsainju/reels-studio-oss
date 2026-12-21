import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { adminGrant, changePlan, withUser } from "@/lib/credits";
import { db } from "@/lib/db";
import { subscription, user } from "@/lib/db/schema";
import { handle, HttpError, requireAdmin } from "@/lib/http";
import { PLAN_IDS, type PlanId } from "@/lib/plans";

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("credit"), amount: z.number().int().min(-1000).max(1000).refine((n) => n !== 0, "can't be 0"), note: z.string().trim().min(3).max(300) }),
  z.object({ action: z.literal("plan"), plan: z.enum(PLAN_IDS as [string, ...string[]]) }),
  z.object({ action: z.literal("suspend"), suspended: z.boolean() }),
]);

export const POST = handle(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const admin = await requireAdmin();
  const id = (await params).id;
  const body = Body.parse(await req.json());
  const [u] = await db.select({ id: user.id }).from(user).where(eq(user.id, id));
  if (!u) throw new HttpError(404, "No such user.");

  if (body.action === "credit") {
    await adminGrant(admin.id, id, body.amount, body.note);
  } else {
    // withUser makes the subscription row if the user has never used the app.
    await withUser(id, async (tx, sub) => {
      // An admin's choice replaces a running beta (else the beta would end it later).
      if (body.action === "plan") await changePlan(tx, sub, body.plan as PlanId, sub.provider === "beta" ? { provider: null, betaEndsAt: null } : {});
      else await tx.update(subscription).set({ suspendedAt: body.suspended ? new Date() : null, updatedAt: new Date() }).where(eq(subscription.userId, id));
    });
  }
  console.log(`[admin] ${admin.email} ${body.action} ${id} ${JSON.stringify(body)}`);
  return NextResponse.json({ ok: true });
});
