import { and, eq, isNull, lt, sql } from "drizzle-orm";
import { db } from "./db";
import { invite, waitlist } from "./db/schema";
import { env } from "./env";
import { inviteCode } from "./ids";
import { sendMail } from "./mail";
import { inviteMail } from "./mail-templates";

/** Set by /api/invites/check after a valid code, read by the sign-up hook (email or Google). */
export const INVITE_COOKIE = "reels_invite";
export const normalizeCode = (s: string) => s.trim().toLowerCase().replace(/[^a-z0-9]/g, "");

export async function inviteValid(code: string): Promise<boolean> {
  const [row] = await db.select({ code: invite.code }).from(invite).where(and(eq(invite.code, normalizeCode(code)), lt(invite.uses, invite.maxUses)));
  return !!row;
}

/** Uses up one use of the code, atomically. False if it doesn't exist or is used up. */
export async function consumeInvite(code: string): Promise<boolean> {
  const r = await db.update(invite).set({ uses: sql`${invite.uses} + 1` })
    .where(and(eq(invite.code, normalizeCode(code)), lt(invite.uses, invite.maxUses))).returning({ code: invite.code });
  return r.length === 1;
}

export async function createInvite(opts: { label?: string; maxUses?: number; createdBy: string }): Promise<string> {
  const code = inviteCode();
  await db.insert(invite).values({ code, label: opts.label ?? null, maxUses: opts.maxUses ?? 1, createdBy: opts.createdBy });
  return code;
}

/** Makes a single-use code for a waitlist entry and emails it. Does nothing for someone already invited. */
export async function inviteFromWaitlist(id: number, createdBy: string): Promise<string | null> {
  const [w] = await db.select().from(waitlist).where(and(eq(waitlist.id, id), isNull(waitlist.invitedAt)));
  if (!w) return null;
  const code = await createInvite({ label: `waitlist: ${w.email}`, createdBy });
  await db.update(waitlist).set({ inviteCode: code, invitedAt: new Date() }).where(eq(waitlist.id, id));
  await sendMail(inviteMail(w.email, w.name, `${env.appUrl}/signup?invite=${code}`, code, env.betaDays));
  return code;
}
