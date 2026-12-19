import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { project } from "@/lib/db/schema";
import { handle, requireUser } from "@/lib/http";
import { newId, sceneId } from "@/lib/ids";
import { defaultSettings, emptyScript } from "@/lib/script";

export const GET = handle(async () => {
  const user = await requireUser();
  const rows = await db.select({ id: project.id, title: project.title, updatedAt: project.updatedAt, settings: project.settings })
    .from(project).where(eq(project.userId, user.id)).orderBy(desc(project.updatedAt)).limit(200);
  return NextResponse.json({ projects: rows });
});

export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const body = z.object({ title: z.string().max(160).optional() }).parse(await req.json().catch(() => ({})));
  const script = emptyScript(sceneId());
  if (body.title) script.title = body.title;
  const id = newId();
  await db.insert(project).values({ id, userId: user.id, title: script.title, script, settings: defaultSettings() });
  return NextResponse.json({ id });
});
