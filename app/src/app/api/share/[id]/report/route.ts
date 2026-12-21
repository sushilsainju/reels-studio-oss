import { NextResponse } from "next/server";
import { z } from "zod";
import { env } from "@/lib/env";
import { clientIp, handle, HttpError } from "@/lib/http";
import { rateLimit } from "@/lib/limit";
import { sendMail } from "@/lib/mail";
import { feedbackMail } from "@/lib/mail-templates";
import { sharedRender, shareUrl } from "@/lib/share";

/** Public: reports a shared reel to the admins by email. Rate-limited by IP. */
export const POST = handle(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  await rateLimit(`ip:${clientIp(req)}`, "report", 5, 3600);
  const { id } = await params;
  const { reason } = z.object({ reason: z.string().trim().min(3).max(1000) }).parse(await req.json());
  const r = await sharedRender(id);
  if (!r) throw new HttpError(404, "Not found.");
  const msg = `Reported shared reel ${id} (owner ${r.userId}):\n\n${reason}`;
  await Promise.all(env.adminEmails.map((to) => sendMail(feedbackMail(to, "a report on a shared reel", shareUrl(id), msg))));
  return NextResponse.json({ ok: true });
});
