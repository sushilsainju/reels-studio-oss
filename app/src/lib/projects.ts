import { and, eq } from "drizzle-orm";
import { db } from "./db";
import { project, type RenderRow } from "./db/schema";
import { HttpError } from "./http-error";
import { storage } from "./storage";
import { getT } from "./i18n/server";
import { shareUrl } from "./share";

export async function ownedProject(id: string, userId: string) {
  const [p] = await db.select().from(project).where(and(eq(project.id, id), eq(project.userId, userId)));
  if (!p) throw new HttpError(404, (await getT()).errors.reelNotFound);
  return p;
}

export async function renderDto(r: RenderRow) {
  const url = async (k: string | null) => (k ? storage.url(k) : null);
  return {
    id: r.id,
    mode: r.mode,
    status: r.status,
    stage: r.stage,
    progress: r.progress,
    styleId: r.input.settings.styleId,
    aspect: r.input.settings.aspect,
    voice: r.input.settings.voice,
    duration: r.timeline?.duration ?? null,
    error: r.error,
    log: r.log.split("\n").slice(-40).join("\n"),
    createdAt: r.createdAt,
    finishedAt: r.finishedAt,
    videoUrl: await url(r.outputKey),
    posterUrl: await url(r.posterKey),
    srtUrl: await url(r.srtKey),
    shareUrl: r.sharedAt ? shareUrl(r.id) : null,
  };
}
export type RenderDto = Awaited<ReturnType<typeof renderDto>>;
