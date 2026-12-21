import { asc, eq } from "drizzle-orm";
import { db } from "./db";
import { project, render, user } from "./db/schema";
import { env } from "./env";
import { storage } from "./storage";

export type AccountExport = {
  exportedAt: string;
  user: { id: string; name: string; email: string; createdAt: Date };
  projects: Array<{
    id: string;
    title: string;
    script: unknown;
    createdAt: Date;
    renders: Array<{ id: string; status: string; createdAt: Date; videoUrl: string | null }>;
  }>;
};

const REMOVE_BATCH = 20;

/** Every storage key the user's renders point to (video, poster, captions), each once. */
export async function storedKeysFor(userId: string): Promise<string[]> {
  const rows = await db
    .select({ o: render.outputKey, p: render.posterKey, s: render.srtKey })
    .from(render)
    .where(eq(render.userId, userId));
  return [...new Set(rows.flatMap((r) => [r.o, r.p, r.s]).filter((k): k is string => !!k))];
}

/** Deletes the user's stored files. Call before the user row goes: the keys live on rows that cascade away. */
export async function removeUserFiles(userId: string): Promise<{ removed: number; failed: string[] }> {
  const keys = await storedKeysFor(userId);
  const failed: string[] = [];
  for (let i = 0; i < keys.length; i += REMOVE_BATCH) {
    const batch = keys.slice(i, i + REMOVE_BATCH);
    const results = await Promise.allSettled(batch.map((k) => storage.remove(k)));
    results.forEach((r, j) => { if (r.status === "rejected") failed.push(batch[j]); });
  }
  return { removed: keys.length - failed.length, failed };
}

const absolute = (u: string) => (u.startsWith("/") ? new URL(u, env.appUrl).toString() : u);

/** The user's own data, safe to hand over: no password hashes, sessions or tokens. */
export async function exportUserData(userId: string): Promise<AccountExport> {
  const [u] = await db
    .select({ id: user.id, name: user.name, email: user.email, createdAt: user.createdAt })
    .from(user)
    .where(eq(user.id, userId));
  if (!u) throw new Error("user not found");

  const projects = await db
    .select({ id: project.id, title: project.title, script: project.script, createdAt: project.createdAt })
    .from(project)
    .where(eq(project.userId, userId))
    .orderBy(asc(project.createdAt));
  const renders = await db
    .select({ id: render.id, projectId: render.projectId, status: render.status, createdAt: render.createdAt, outputKey: render.outputKey })
    .from(render)
    .where(eq(render.userId, userId))
    .orderBy(asc(render.createdAt));

  const withUrls = await Promise.all(
    renders.map(async ({ outputKey, ...r }) => ({ ...r, videoUrl: outputKey ? absolute(await storage.url(outputKey)) : null })),
  );
  return {
    exportedAt: new Date().toISOString(),
    user: u,
    projects: projects.map((p) => ({
      ...p,
      renders: withUrls.filter((r) => r.projectId === p.id).map(({ projectId: _, ...r }) => r),
    })),
  };
}
