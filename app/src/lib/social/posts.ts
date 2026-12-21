import { readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { and, eq, inArray, sql } from "drizzle-orm";
import { track } from "../analytics";
import { db } from "../db";
import { render, socialAccount, socialPost, user } from "../db/schema";
import { env } from "../env";
import { HttpError } from "../http-error";
import { newId } from "../ids";
import { sendMail } from "../mail";
import { postFailedMail } from "../mail-templates";
import { localStorageFile, storage } from "../storage";
import { accessToken, markReauth } from "./accounts";
import { SocialError } from "./http";
import { publish } from "./publish";
import { fmt } from "../i18n";
import { getT } from "../i18n/server";

export const MAX_ATTEMPTS = 3;
export const MAX_SCHEDULE_DAYS = 60;
const RETRY_MINUTES = 5;

export type NewPosts = { renderId: string; accountIds: string[]; title: string; caption: string; privacy: "public" | "unlisted" | "private"; scheduledAt?: Date };

/** One post per account, for a finished render the user owns. Plan rules are checked by the caller. */
export async function createPosts(userId: string, p: NewPosts) {
  const [r] = await db.select({ status: render.status, outputKey: render.outputKey }).from(render).where(and(eq(render.id, p.renderId), eq(render.userId, userId)));
  if (!r) throw new HttpError(404, (await getT()).errors.renderNotFound);
  if (r.status !== "done" || !r.outputKey) throw new HttpError(409, (await getT()).errors.onlyFinishedRender);
  const accounts = await db.select({ id: socialAccount.id, status: socialAccount.status, name: socialAccount.name })
    .from(socialAccount).where(and(eq(socialAccount.userId, userId), inArray(socialAccount.id, p.accountIds)));
  if (accounts.length !== new Set(p.accountIds).size) throw new HttpError(404, (await getT()).errors.accountNotFound);
  const stale = accounts.find((a) => a.status !== "ok");
  if (stale) throw new HttpError(409, fmt((await getT()).errors.reconnectAccount, { name: stale.name }));
  const rows = accounts.map((a) => ({
    id: newId(), userId, renderId: p.renderId, accountId: a.id, title: p.title, caption: p.caption, privacy: p.privacy, scheduledAt: p.scheduledAt ?? new Date(),
  }));
  await db.insert(socialPost).values(rows);
  return rows.map((r) => r.id);
}

export const listPosts = (userId: string, renderIds: string[]) => renderIds.length === 0 ? Promise.resolve([]) : db.select({
  id: socialPost.id, renderId: socialPost.renderId, status: socialPost.status, scheduledAt: socialPost.scheduledAt, publishedAt: socialPost.publishedAt,
  url: socialPost.url, error: socialPost.error, account: socialAccount.name, provider: socialAccount.provider,
}).from(socialPost).innerJoin(socialAccount, eq(socialAccount.id, socialPost.accountId))
  .where(and(eq(socialPost.userId, userId), inArray(socialPost.renderId, renderIds))).orderBy(socialPost.createdAt);

/** Only a post that hasn't started can be canceled. */
export async function cancelPost(userId: string, id: string) {
  const r = await db.update(socialPost).set({ status: "canceled" })
    .where(and(eq(socialPost.id, id), eq(socialPost.userId, userId), eq(socialPost.status, "scheduled"))).returning({ id: socialPost.id });
  return r.length > 0;
}

// ---- worker side ----

/** Claims the next due post (or a retry that is due); concurrent workers never get the same one. */
export async function claimDue() {
  const r = await db.execute<{ id: string }>(sql`
    UPDATE social_post SET status = 'publishing', attempts = attempts + 1, started_at = now()
    WHERE id = (SELECT id FROM social_post WHERE status = 'scheduled' AND scheduled_at <= now() ORDER BY scheduled_at FOR UPDATE SKIP LOCKED LIMIT 1)
    RETURNING id`);
  return r.rows[0]?.id ?? null;
}

async function videoBytes(key: string): Promise<Buffer> {
  const local = localStorageFile(key);
  if (local) return readFile(local);
  // shortcut: the whole reel is held in memory (reels are tens of MB); stream it if files grow past ~200 MB.
  const tmp = path.join(os.tmpdir(), `post-${newId()}.mp4`);
  await storage.getToFile(key, tmp);
  try { return await readFile(tmp); } finally { await rm(tmp, { force: true }); }
}

/** Publishes one claimed post and records the outcome: published, retried later, or failed with an email. */
export async function runPost(id: string): Promise<"published" | "retry" | "failed"> {
  const [p] = await db.select({ post: socialPost, account: socialAccount, outputKey: render.outputKey, email: user.email, projectId: render.projectId })
    .from(socialPost)
    .innerJoin(socialAccount, eq(socialAccount.id, socialPost.accountId))
    .innerJoin(render, eq(render.id, socialPost.renderId))
    .innerJoin(user, eq(user.id, socialPost.userId))
    .where(eq(socialPost.id, id));
  if (!p) return "failed";
  try {
    if (!p.outputKey) throw new SocialError("The render's video is gone.");
    const token = await accessToken(p.account);
    const out = await publish({ provider: p.account.provider, externalId: p.account.externalId, token, video: await videoBytes(p.outputKey), title: p.post.title, caption: p.post.caption, privacy: p.post.privacy });
    await db.update(socialPost).set({ status: "published", publishedAt: new Date(), externalId: out.externalId, url: out.url, error: null }).where(eq(socialPost.id, id));
    track(p.post.userId, "post_published", { post_id: id, provider: p.account.provider, attempts: p.post.attempts });
    return "published";
  } catch (e) {
    const se = e instanceof SocialError ? e : new SocialError(e instanceof Error ? e.message : String(e));
    if (se.opts.reauth) await markReauth(p.account.id);
    if (se.opts.retry && !se.opts.ambiguous && p.post.attempts < MAX_ATTEMPTS) {
      await db.update(socialPost).set({ status: "scheduled", error: se.message, scheduledAt: new Date(Date.now() + RETRY_MINUTES * p.post.attempts * 60_000) }).where(eq(socialPost.id, id));
      return "retry";
    }
    const error = se.opts.reauth ? `${se.message.replace(/([^.!?])$/, "$1.")} Connect ${p.account.name} again in Settings → Connected accounts.` : se.message;
    await db.update(socialPost).set({ status: "failed", error }).where(eq(socialPost.id, id));
    track(p.post.userId, "post_failed", { post_id: id, provider: p.account.provider, ambiguous: !!se.opts.ambiguous, reauth: !!se.opts.reauth });
    await sendMail(postFailedMail(p.email, p.account.name, `${env.appUrl}/projects/${p.projectId}`, error)).catch((x) => console.error("[social] failure mail", x));
    return "failed";
  }
}

/** A worker that died mid-upload leaves a post "publishing": after 30 minutes call it failed, without retrying (it may be live). */
export async function failStalePosts(minutes = 30) {
  await db.execute(sql`UPDATE social_post SET status = 'failed', error = 'The upload stopped part-way. Check the platform before posting again.'
    WHERE status = 'publishing' AND started_at < now() - make_interval(mins => ${minutes})`);
}
