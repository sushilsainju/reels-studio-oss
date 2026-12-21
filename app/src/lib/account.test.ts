// Needs a disposable Postgres with the schema pushed:
//   createdb reels_test && DATABASE_URL=postgres://localhost:5432/reels_test npx drizzle-kit push --force
//   TEST_DATABASE_URL=postgres://localhost:5432/reels_test npm test
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from "vitest";

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("account data", () => {
  let account: typeof import("./account");
  let db: typeof import("./db");
  let schema: typeof import("./db/schema");
  let storage: typeof import("./storage").storage;
  const run = `t${Date.now()}`;
  const A = `${run}a`, B = `${run}b`;
  const key = (u: string, r: string, f: string) => `u/${u}/renders/${r}/${f}`;

  beforeAll(async () => {
    vi.stubEnv("DATABASE_URL", url!);
    db = await import("./db");
    schema = await import("./db/schema");
    account = await import("./account");
    storage = (await import("./storage")).storage;
    const { user, project, render, session, account: acct } = schema;
    const blank = {} as never;
    await db.db.insert(user).values([
      { id: A, name: "Sita", email: `${A}@example.com`, emailVerified: true },
      { id: B, name: "Ram", email: `${B}@example.com`, emailVerified: true },
    ]);
    await db.db.insert(acct).values({ id: `${A}acc`, userId: A, accountId: A, providerId: "credential", password: "HASHED-SECRET" });
    await db.db.insert(session).values({ id: `${A}s`, userId: A, token: "SESSION-TOKEN-SECRET", expiresAt: new Date(Date.now() + 3600_000) });
    await db.db.insert(project).values([
      { id: `${A}p`, userId: A, title: "दियो", script: { title: "दियो", scenes: [{ id: "d1", say: "नमस्ते" }] } as never, settings: blank },
      { id: `${B}p`, userId: B, title: "Other", script: blank, settings: blank },
    ]);
    await db.db.insert(render).values([
      { id: `${A}r1`, projectId: `${A}p`, userId: A, mode: "template", status: "done", input: blank,
        outputKey: key(A, "r1", "reel.mp4"), posterKey: key(A, "r1", "poster.jpg"), srtKey: key(A, "r1", "captions.srt") },
      // Shares r1's poster key: must come back once.
      { id: `${A}r2`, projectId: `${A}p`, userId: A, mode: "template", status: "failed", input: blank, posterKey: key(A, "r1", "poster.jpg") },
      { id: `${B}r1`, projectId: `${B}p`, userId: B, mode: "template", status: "done", input: blank, outputKey: key(B, "r1", "reel.mp4") },
    ]);
  });

  afterEach(() => vi.restoreAllMocks());

  afterAll(async () => {
    const { inArray } = await import("drizzle-orm");
    await db.db.delete(schema.user).where(inArray(schema.user.id, [A, B]));
    await db.pool.end();
  });

  test("storedKeysFor lists the user's keys once each, and none of another user's", async () => {
    const keys = await account.storedKeysFor(A);
    expect(keys.sort()).toEqual([key(A, "r1", "captions.srt"), key(A, "r1", "poster.jpg"), key(A, "r1", "reel.mp4")].sort());
  });

  test("removeUserFiles removes every key and reports failures without stopping", async () => {
    const bad = key(A, "r1", "poster.jpg");
    const remove = vi.spyOn(storage, "remove").mockImplementation(async (k) => { if (k === bad) throw new Error("denied"); });
    const res = await account.removeUserFiles(A);
    expect(remove).toHaveBeenCalledTimes(3);
    expect(res).toEqual({ removed: 2, failed: [bad] });
  });

  test("exportUserData has the scripts and renders, and no password hash or session token", async () => {
    const data = await account.exportUserData(A);
    expect(data.user).toMatchObject({ id: A, name: "Sita", email: `${A}@example.com` });
    expect(data.projects).toHaveLength(1);
    expect(data.projects[0].script).toEqual({ title: "दियो", scenes: [{ id: "d1", say: "नमस्ते" }] });
    expect(data.projects[0].renders.map((r) => r.id).sort()).toEqual([`${A}r1`, `${A}r2`]);
    expect(data.projects[0].renders.find((r) => r.id === `${A}r2`)?.videoUrl).toBeNull();
    const json = JSON.stringify(data);
    expect(json).not.toContain("HASHED-SECRET");
    expect(json).not.toContain("SESSION-TOKEN-SECRET");
    expect(json).not.toContain(B);
  });
});
