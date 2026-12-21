import { NextResponse } from "next/server";
import { z } from "zod";
import { env } from "@/lib/env";
import { clientIp, handle, HttpError } from "@/lib/http";
import { INVITE_COOKIE, inviteValid, normalizeCode } from "@/lib/invites";
import { rateLimit } from "@/lib/limit";
import { getT } from "@/lib/i18n/server";

/** Public (no account yet): checks an invite code and remembers it for the sign-up that follows, email or Google. */
export const POST = handle(async (req: Request) => {
  await rateLimit(`ip:${clientIp(req)}`, "invite-check", 10, 600);
  const { code } = z.object({ code: z.string().min(4).max(40) }).parse(await req.json());
  if (!(await inviteValid(code))) throw new HttpError(404, (await getT()).errors.inviteInvalid);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(INVITE_COOKIE, normalizeCode(code), { httpOnly: true, sameSite: "lax", secure: env.appUrl.startsWith("https://"), maxAge: 86_400, path: "/" });
  return res;
});
