import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { env, metaEnabled, youtubeEnabled } from "@/lib/env";
import { handle, HttpError, requireUser } from "@/lib/http";
import { authUrl, STATE_COOKIE, type OAuthProvider } from "@/lib/social/oauth";
import { getT } from "@/lib/i18n/server";

/** Starts a Meta (Pages + Instagram) or YouTube login; the state cookie ties the callback to this browser. */
export const GET = handle(async (_req: Request, { params }: { params: Promise<{ provider: string }> }) => {
  await requireUser();
  const p = (await params).provider as OAuthProvider;
  if (p === "meta" ? !metaEnabled() : p === "youtube" ? !youtubeEnabled() : true) throw new HttpError(404, (await getT()).errors.platformNotSetUp);
  const state = randomBytes(24).toString("base64url");
  const res = NextResponse.redirect(authUrl(p, state));
  res.cookies.set(STATE_COOKIE, `${p}:${state}`, { httpOnly: true, sameSite: "lax", secure: env.appUrl.startsWith("https://"), maxAge: 600, path: "/api/social" });
  return res;
});
