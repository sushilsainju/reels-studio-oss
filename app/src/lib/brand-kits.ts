import { readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { and, eq, sql } from "drizzle-orm";
import { KIT_FONTS, logoType, LOGO_MAX_BYTES, type KitInput, type ReelKit } from "./brand-kit";
import { db } from "./db";
import { brandKit, type RenderInput } from "./db/schema";
import { HttpError } from "./http-error";
import { newId } from "./ids";
import { localStorageFile, storage } from "./storage";

export type KitRow = typeof brandKit.$inferSelect;

export const listKits = (userId: string) => db.select().from(brandKit).where(eq(brandKit.userId, userId)).orderBy(brandKit.createdAt);

async function owned(userId: string, id: string) {
  const [k] = await db.select().from(brandKit).where(and(eq(brandKit.id, id), eq(brandKit.userId, userId)));
  if (!k) throw new HttpError(404, "Brand kit not found.");
  return k;
}

/** `max` is the plan's kit allowance; counted under a lock on the user's kits so two quick clicks can't pass it. */
export async function createKit(userId: string, input: KitInput, max: number) {
  if (max < 1) throw new HttpError(402, "Brand kits need Creator or Pro.");
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`kit:${userId}`}))`);
    const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(brandKit).where(eq(brandKit.userId, userId));
    if (n >= max) throw new HttpError(402, max === 1 ? "Your plan includes 1 brand kit: edit it, or move to Pro for 5." : `Your plan includes ${max} brand kits.`);
    const id = newId();
    await tx.insert(brandKit).values({ id, userId, ...input });
    return id;
  });
}

export async function updateKit(userId: string, id: string, input: KitInput) {
  await owned(userId, id);
  await db.update(brandKit).set({ ...input, updatedAt: new Date() }).where(eq(brandKit.id, id));
}

export async function deleteKit(userId: string, id: string) {
  const k = await owned(userId, id);
  await db.delete(brandKit).where(eq(brandKit.id, id));
  if (k.logoKey) await storage.remove(k.logoKey).catch((e) => console.error("[brand] logo remove", e));
}

/** Stores a PNG, JPEG or WebP logo under the user's folder, replacing the old one. */
export async function setLogo(userId: string, id: string, bytes: Buffer) {
  const k = await owned(userId, id);
  if (bytes.length > LOGO_MAX_BYTES) throw new HttpError(413, "The logo must be under 2 MB.");
  const type = logoType(bytes);
  if (!type) throw new HttpError(415, "Use a PNG, JPEG or WebP logo.");
  const key = `u/${userId}/brand/${id}-${newId().slice(0, 6)}.${type}`;
  const tmp = path.join(os.tmpdir(), `logo-${newId()}.${type}`);
  await writeFile(tmp, bytes);
  try { await storage.putFile(key, tmp, type === "jpg" ? "image/jpeg" : `image/${type}`); } finally { await rm(tmp, { force: true }); }
  await db.update(brandKit).set({ logoKey: key, updatedAt: new Date() }).where(eq(brandKit.id, id));
  if (k.logoKey) await storage.remove(k.logoKey).catch(() => {});
  return key;
}

/** The kit as stored on a render: a missing, foreign or unaffordable kit means none. */
export async function kitSnapshot(userId: string, id: string | null | undefined, allowed: boolean): Promise<RenderInput["kit"]> {
  if (!id || !allowed) return undefined;
  const [k] = await db.select().from(brandKit).where(and(eq(brandKit.id, id), eq(brandKit.userId, userId)));
  if (!k) return undefined;
  return { primary: k.primary, secondary: k.secondary, font: KIT_FONTS.find((f) => f.id === k.font)?.family ?? null, logoKey: k.logoKey, outro: k.outro };
}

/** Worker side: the snapshot with the logo inlined as a data URL, so the headless page loads nothing from the network. */
export async function reelKit(kit: RenderInput["kit"]): Promise<ReelKit | undefined> {
  if (!kit) return undefined;
  let logo: string | null = null;
  if (kit.logoKey) {
    try {
      const local = localStorageFile(kit.logoKey);
      let bytes: Buffer;
      if (local) bytes = await readFile(local);
      else {
        const tmp = path.join(os.tmpdir(), `logo-${newId()}`);
        await storage.getToFile(kit.logoKey, tmp);
        try { bytes = await readFile(tmp); } finally { await rm(tmp, { force: true }); }
      }
      const t = logoType(bytes);
      if (t) logo = `data:image/${t === "jpg" ? "jpeg" : t};base64,${bytes.toString("base64")}`;
    } catch (e) { console.error("[brand] logo unreadable, rendering without it", e); }
  }
  return { primary: kit.primary, secondary: kit.secondary, font: kit.font, logo, outro: kit.outro };
}
