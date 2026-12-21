import { and, eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { render } from "@/lib/db/schema";
import { refundRenders } from "@/lib/credits";
import { handle, requireUser } from "@/lib/http";

export const POST = handle(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  const id = (await params).id;
  // queued: cancel at once; running: the worker stops at its next progress report
  await db.update(render).set({ status: "canceled", stage: "Canceled", finishedAt: new Date() })
    .where(and(eq(render.id, id), eq(render.userId, user.id), eq(render.status, "queued")));
  await db.update(render).set({ status: "canceling", stage: "Canceling…" })
    .where(and(eq(render.id, id), eq(render.userId, user.id), inArray(render.status, ["running"])));
  await refundRenders(id);
  return NextResponse.json({ ok: true });
});
