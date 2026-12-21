import { NextResponse } from "next/server";
import { track } from "@/lib/analytics";
import { handle, requireUser } from "@/lib/http";
import { rateLimit } from "@/lib/limit";
import { remix } from "@/lib/share";

/** "Make one like this": copies a shared reel's script into a new project of the signed-in user. */
export const POST = handle(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  await rateLimit(user.id, "remix", 30, 3600);
  const id = await remix(user.id, (await params).id);
  track(user.id, "reel_remixed");
  return NextResponse.json({ id });
});
