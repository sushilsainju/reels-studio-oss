import { and, eq, isNotNull } from "drizzle-orm";
import { db } from "./db";
import { project, render } from "./db/schema";
import { env } from "./env";
import { HttpError } from "./http-error";
import { newId, sceneId } from "./ids";
import { SettingsSchema, ScriptSchema } from "./script";

/** Carries "make one like this" through sign-up; /projects finishes the copy. */
export const REMIX_COOKIE = "reels_remix";

export const shareUrl = (renderId: string) => `${env.appUrl.replace(/\/$/, "")}/r/${renderId}`;

/** A finished reel its owner is sharing, or undefined. */
export async function sharedRender(id: string) {
  const [r] = await db.select().from(render)
    .where(and(eq(render.id, id), eq(render.status, "done"), isNotNull(render.sharedAt), isNotNull(render.outputKey)));
  return r;
}

/** Turns sharing of one of the user's finished renders on or off. */
export async function setShared(userId: string, renderId: string, on: boolean) {
  const [r] = await db.update(render).set({ sharedAt: on ? new Date() : null })
    .where(and(eq(render.id, renderId), eq(render.userId, userId), eq(render.status, "done")))
    .returning({ id: render.id, sharedAt: render.sharedAt });
  if (!r) throw new HttpError(404, "Not found.");
  return { sharedAt: r.sharedAt, url: on ? shareUrl(r.id) : null };
}

/** "Make one like this": a new project for the user with the shared reel's script, style and voice (not its brand kit). */
export async function remix(userId: string, renderId: string): Promise<string> {
  const r = await sharedRender(renderId);
  if (!r) throw new HttpError(404, "Not found.");
  const { script, settings } = r.input;
  const copy = ScriptSchema.parse({ ...script, scenes: script.scenes.map((s) => ({ ...s, id: sceneId() })) });
  const id = newId();
  await db.insert(project).values({
    id, userId, title: copy.title, script: copy,
    settings: SettingsSchema.parse({ aspect: settings.aspect, styleId: settings.styleId, voice: settings.voice, music: settings.music, brandKitId: null }),
  });
  return id;
}
