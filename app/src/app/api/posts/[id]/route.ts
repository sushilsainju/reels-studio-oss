import { NextResponse } from "next/server";
import { handle, HttpError, requireUser } from "@/lib/http";
import { cancelPost } from "@/lib/social/posts";
import { getT } from "@/lib/i18n/server";

/** Cancels a post that hasn't started publishing. */
export const DELETE = handle(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  if (!(await cancelPost(user.id, (await params).id))) throw new HttpError(409, (await getT()).errors.postStarted);
  return NextResponse.json({ ok: true });
});
