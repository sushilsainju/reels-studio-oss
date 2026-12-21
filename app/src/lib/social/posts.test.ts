// Database test: see account.test.ts for the setup (TEST_DATABASE_URL).
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";

const url = process.env.TEST_DATABASE_URL;
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status });

describe.skipIf(!url)("social posts", () => {
  let db: typeof import("../db");
  let schema: typeof import("../db/schema");
  let posts: typeof import("./posts");
  let eq: typeof import("drizzle-orm").eq;
  const U = `s${Date.now()}`, P = `${U}p`, R = `${U}r`;
  const mails: { subject: string }[] = [];
  let pageId = "";

  beforeAll(async () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), "posts-"));
    mkdirSync(path.join(dir, "u", U), { recursive: true });
    writeFileSync(path.join(dir, "u", U, "reel.mp4"), Buffer.alloc(2048, 1));
    vi.stubEnv("DATABASE_URL", url!);
    vi.stubEnv("STORAGE_DIR", dir);
    vi.stubEnv("SOCIAL_ENCRYPTION_KEY", "test");
    db = await import("../db");
    schema = await import("../db/schema");
    posts = await import("./posts");
    eq = (await import("drizzle-orm")).eq;
    (await import("../mail")).setMailTransport(async (m) => { mails.push(m); });
    (await import("./publish")).timing.pollMs = 0;
    await db.db.insert(schema.user).values({ id: U, name: "Ram", email: `${U}@example.com`, emailVerified: true });
    await db.db.insert(schema.project).values({ id: P, userId: U, title: "T", script: { title: "T", language: "ne", scenes: [] }, settings: { aspect: "9:16", styleId: "paper-steps", voice: { provider: "edge", id: "x", rate: 1 }, music: 0.5 } });
    await db.db.insert(schema.render).values({ id: R, projectId: P, userId: U, mode: "template", status: "done", outputKey: `u/${U}/reel.mp4`, input: {} as never });
    await (await import("./accounts")).saveAccounts(U, [{ provider: "facebook", externalId: "page1", name: "My Page", accessToken: "pt" }]);
    pageId = (await db.db.select().from(schema.socialAccount).where(eq(schema.socialAccount.userId, U)))[0].id;
  });
  afterAll(async () => {
    vi.unstubAllGlobals();
    await db.db.delete(schema.user).where(eq(schema.user.id, U));
    await db.pool.end();
  });

  const post = (id: string) => db.db.select().from(schema.socialPost).where(eq(schema.socialPost.id, id)).then((r) => r[0]);

  test("a due post is claimed once, published, and keeps the reel's link", async () => {
    vi.stubGlobal("fetch", async (u: string) => {
      if (u.includes("upload_phase=start")) return json({ video_id: "v9", upload_url: "https://rupload.facebook.com/v9" });
      if (u.includes("fields=status")) return json({ status: { video_status: "ready" } });
      return json({ success: true });
    });
    const [id] = await posts.createPosts(U, { renderId: R, accountIds: [pageId], title: "", caption: "hi", privacy: "public" });
    const claimed = await Promise.all([posts.claimDue(), posts.claimDue()]);
    expect(claimed.filter(Boolean)).toEqual([id]);
    expect(await posts.runPost(id)).toBe("published");
    expect(await post(id)).toMatchObject({ status: "published", url: "https://www.facebook.com/reel/v9", attempts: 1 });
  });

  test("a server error is retried later; an expired login fails, emails the user and flags the account", async () => {
    vi.stubGlobal("fetch", async () => json({ error: { message: "Service unavailable" } }, 503));
    const [id] = await posts.createPosts(U, { renderId: R, accountIds: [pageId], title: "", caption: "", privacy: "public" });
    await posts.claimDue();
    expect(await posts.runPost(id)).toBe("retry");
    const p = await post(id);
    expect(p.status).toBe("scheduled");
    expect(p.scheduledAt.getTime()).toBeGreaterThan(Date.now() + 60_000);
    expect(await posts.claimDue()).toBeNull(); // not due yet

    await db.db.update(schema.socialPost).set({ scheduledAt: new Date() }).where(eq(schema.socialPost.id, id));
    vi.stubGlobal("fetch", async () => json({ error: { message: "Session has expired", code: 190 } }, 400));
    expect(await posts.claimDue()).toBe(id);
    expect(await posts.runPost(id)).toBe("failed");
    expect((await post(id)).error).toMatch(/Connect My Page again/);
    expect(mails.at(-1)?.subject).toBe("Your reel wasn't posted to My Page");
    const [acct] = await db.db.select().from(schema.socialAccount).where(eq(schema.socialAccount.id, pageId));
    expect(acct.status).toBe("reauth");
    await expect(posts.createPosts(U, { renderId: R, accountIds: [pageId], title: "", caption: "", privacy: "public" })).rejects.toThrow(/Connect My Page again/);
  });

  test("only a post that hasn't started can be canceled, and only by its owner", async () => {
    await db.db.update(schema.socialAccount).set({ status: "ok" }).where(eq(schema.socialAccount.id, pageId));
    const [id] = await posts.createPosts(U, { renderId: R, accountIds: [pageId], title: "", caption: "", privacy: "public", scheduledAt: new Date(Date.now() + 86_400_000) });
    expect(await posts.cancelPost("someone-else", id)).toBe(false);
    expect(await posts.cancelPost(U, id)).toBe(true);
    expect(await posts.cancelPost(U, id)).toBe(false);
  });
});
