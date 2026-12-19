import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { render } from "@/lib/db/schema";
import { directorAllowedFor, env } from "@/lib/env";
import { handle, HttpError, requireUser } from "@/lib/http";
import { newId } from "@/lib/ids";
import { ownedProject, renderDto } from "@/lib/projects";
import { ScriptSchema, SettingsSchema } from "@/lib/script";
import { findStyle } from "@/lib/styles";
import { findVoice, providerAvailable } from "@/lib/voices";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handle(async (_req: Request, { params }: Ctx) => {
  const user = await requireUser();
  const { id } = await params;
  await ownedProject(id, user.id);
  const rows = await db.select().from(render).where(and(eq(render.projectId, id), eq(render.userId, user.id))).orderBy(desc(render.createdAt)).limit(20);
  return NextResponse.json({ renders: await Promise.all(rows.map(renderDto)) });
});

export const POST = handle(async (_req: Request, { params }: Ctx) => {
  const user = await requireUser();
  const { id } = await params;
  const p = await ownedProject(id, user.id);
  const script = ScriptSchema.parse(p.script);
  const settings = SettingsSchema.parse(p.settings);
  if (!script.scenes.some((s) => s.say.trim())) throw new HttpError(400, "Write some narration first.");

  const style = findStyle(settings.styleId, directorAllowedFor(user.email));
  if (!style) throw new HttpError(400, "Pick a video style.");
  if (!style.available) throw new HttpError(400, `${style.name} can't be used: ${style.reason}.`);
  if (!findVoice(settings.voice)) throw new HttpError(400, "Pick a voice.");
  const va = providerAvailable(settings.voice.provider);
  if (!va.ok) throw new HttpError(400, `That voice is not available: ${va.reason}.`);

  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(render)
    .where(and(eq(render.userId, user.id), inArray(render.status, ["queued", "running", "canceling"])));
  if (n >= env.render.maxActivePerUser) throw new HttpError(429, `You already have ${n} renders in progress. Wait for one to finish.`);

  const rid = newId();
  await db.insert(render).values({
    id: rid, projectId: id, userId: user.id, mode: style.kind, input: { script, settings, voice: settings.voice },
    stage: style.kind === "director" ? "Waiting for a Director slot" : "Waiting in the queue",
  });
  const [row] = await db.select().from(render).where(eq(render.id, rid));
  return NextResponse.json({ render: await renderDto(row) });
});
