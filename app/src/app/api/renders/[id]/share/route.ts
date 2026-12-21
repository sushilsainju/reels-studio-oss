import { NextResponse } from "next/server";
import { z } from "zod";
import { track } from "@/lib/analytics";
import { handle, requireUser } from "@/lib/http";
import { setShared } from "@/lib/share";

/** Turns the public page /r/<id> of a finished render on or off. */
export const POST = handle(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  const { on } = z.object({ on: z.boolean() }).parse(await req.json());
  const out = await setShared(user.id, (await params).id, on);
  if (on) track(user.id, "reel_shared");
  return NextResponse.json(out);
});
