import { NextResponse } from "next/server";
import { z } from "zod";
import { handle, HttpError, requireAdmin } from "@/lib/http";
import { createInvite, inviteFromWaitlist } from "@/lib/invites";

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("invite"), waitlistId: z.number().int().positive() }),
  z.object({ action: z.literal("code"), label: z.string().trim().min(1).max(100), maxUses: z.number().int().min(1).max(500) }),
]);

/** Admin: invite someone from the waitlist (emails a single-use code), or make a code to share. */
export const POST = handle(async (req: Request) => {
  const admin = await requireAdmin();
  const body = Body.parse(await req.json());
  console.info(`[admin] ${admin.email} beta ${JSON.stringify(body)}`);
  if (body.action === "invite") {
    const code = await inviteFromWaitlist(body.waitlistId, admin.email);
    if (!code) throw new HttpError(409, "Already invited, or not on the waitlist.");
    return NextResponse.json({ code });
  }
  return NextResponse.json({ code: await createInvite({ label: body.label, maxUses: body.maxUses, createdBy: admin.email }) });
});
