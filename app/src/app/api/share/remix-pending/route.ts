import { NextResponse } from "next/server";
import { track } from "@/lib/analytics";
import { REMIX_COOKIE } from "@/lib/share";
import { handle, requireUser } from "@/lib/http";
import { remix } from "@/lib/share";

/** Finishes a "make one like this" started before sign-in (the share page stored the reel id in a cookie). */
export const GET = handle(async (req: Request) => {
  const user = await requireUser();
  const id = req.headers.get("cookie")?.match(new RegExp(`(?:^|; )${REMIX_COOKIE}=([a-z0-9]{1,40})`))?.[1];
  // A reel no longer shared just lands on the project list.
  const projectId = id ? await remix(user.id, id).catch(() => null) : null;
  if (projectId) track(user.id, "reel_remixed", { afterSignup: true });
  const res = NextResponse.redirect(new URL(projectId ? `/projects/${projectId}` : "/projects", req.url));
  res.cookies.delete(REMIX_COOKIE);
  return res;
});
