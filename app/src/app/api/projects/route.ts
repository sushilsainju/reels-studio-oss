import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { project } from "@/lib/db/schema";
import { EXAMPLES, exampleProject } from "@/lib/examples";
import { handle, HttpError, requireUser } from "@/lib/http";
import { newId, sceneId } from "@/lib/ids";
import { defaultSettings, emptyScript, ScriptSchema } from "@/lib/script";
import { getT } from "@/lib/i18n/server";

export const GET = handle(async () => {
  const user = await requireUser();
  const rows = await db.select({ id: project.id, title: project.title, updatedAt: project.updatedAt, settings: project.settings })
    .from(project).where(eq(project.userId, user.id)).orderBy(desc(project.updatedAt)).limit(200);
  return NextResponse.json({ projects: rows });
});

export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const body = z.object({
    title: z.string().max(160).optional(),
    example: z.object({ id: z.string().max(40), language: z.enum(["ne", "en"]) }).optional(),
  }).parse(await req.json().catch(() => ({})));
  const ex = body.example && EXAMPLES.find((e) => e.id === body.example!.id);
  if (body.example && !ex) throw new HttpError(400, (await getT()).errors.unknownExample);
  const { script, settings } = ex ? exampleProject(ex, body.example!.language, sceneId) : { script: emptyScript(sceneId()), settings: defaultSettings() };
  if (body.title) script.title = body.title;
  const id = newId();
  await db.insert(project).values({ id, userId: user.id, title: script.title, script: ScriptSchema.parse(script), settings });
  return NextResponse.json({ id });
});
