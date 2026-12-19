import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { project } from "@/lib/db/schema";
import { handle, requireUser } from "@/lib/http";
import { ownedProject } from "@/lib/projects";
import { ScriptSchema, SettingsSchema } from "@/lib/script";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handle(async (_req: Request, { params }: Ctx) => {
  const user = await requireUser();
  return NextResponse.json({ project: await ownedProject((await params).id, user.id) });
});

const Patch = z.object({ title: z.string().min(1).max(160).optional(), script: ScriptSchema.optional(), settings: SettingsSchema.optional() });

export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const user = await requireUser();
  const { id } = await params;
  await ownedProject(id, user.id);
  const body = Patch.parse(await req.json());
  const title = body.title ?? body.script?.title;
  const script = body.script ? { ...body.script, title: title ?? body.script.title } : undefined;
  await db.update(project).set({ ...(title ? { title } : {}), ...(script ? { script } : {}), ...(body.settings ? { settings: body.settings } : {}), updatedAt: new Date() })
    .where(and(eq(project.id, id), eq(project.userId, user.id)));
  return NextResponse.json({ ok: true });
});

export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  const user = await requireUser();
  const { id } = await params;
  await ownedProject(id, user.id);
  await db.delete(project).where(and(eq(project.id, id), eq(project.userId, user.id)));
  return NextResponse.json({ ok: true });
});
