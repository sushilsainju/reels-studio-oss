import { NextResponse } from "next/server";
import { handle, HttpError, requireUser } from "@/lib/http";
import { removeAccount } from "@/lib/social/accounts";

/** Forgets a connected account and its tokens (the user can also remove the app in Meta's or Google's settings). */
export const DELETE = handle(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  if (!(await removeAccount(user.id, (await params).id))) throw new HttpError(404, "Account not found.");
  return NextResponse.json({ ok: true });
});
