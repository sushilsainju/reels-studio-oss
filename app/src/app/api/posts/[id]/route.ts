import { NextResponse } from "next/server";
import { handle, HttpError, requireUser } from "@/lib/http";
import { cancelPost } from "@/lib/social/posts";

/** Cancels a post that hasn't started publishing. */
export const DELETE = handle(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  if (!(await cancelPost(user.id, (await params).id))) throw new HttpError(409, "That post has already started or finished.");
  return NextResponse.json({ ok: true });
});
