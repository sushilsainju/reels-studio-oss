import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { feedback } from "@/lib/db/schema";
import { env } from "@/lib/env";
import { handle, requireUser } from "@/lib/http";
import { rateLimit } from "@/lib/limit";
import { sendMail } from "@/lib/mail";
import { feedbackMail } from "@/lib/mail-templates";

/** Stores a user's feedback and emails it to the admins. */
export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  await rateLimit(user.id, "feedback", 10, 3600);
  const body = z.object({ message: z.string().trim().min(3).max(4000), page: z.string().max(300).regex(/^\//).optional() }).parse(await req.json());
  await db.insert(feedback).values({ userId: user.id, page: body.page ?? null, message: body.message });
  const page = `${env.appUrl}${body.page ?? "/"}`;
  // A mail that fails must not lose the feedback: it's stored already.
  await Promise.all(env.adminEmails.map((to) => sendMail(feedbackMail(to, user.email, page, body.message)).catch((e) => console.error("[feedback] mail failed", e))));
  return NextResponse.json({ ok: true });
});
