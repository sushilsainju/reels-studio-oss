import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { render } from "@/lib/db/schema";
import { handle, HttpError, requireUser } from "@/lib/http";
import { renderDto } from "@/lib/projects";
import { getT } from "@/lib/i18n/server";

export const GET = handle(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  const [row] = await db.select().from(render).where(and(eq(render.id, (await params).id), eq(render.userId, user.id)));
  if (!row) throw new HttpError(404, (await getT()).errors.renderNotFound);
  return NextResponse.json({ render: await renderDto(row) });
});
