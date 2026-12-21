// Database test: see account.test.ts for the setup (TEST_DATABASE_URL).
import { mkdtempSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { KitInputSchema, logoType } from "./brand-kit";

const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");

test("logos are recognised by their bytes, and SVG or a renamed file is refused", () => {
  expect(logoType(PNG)).toBe("png");
  expect(logoType(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe("jpg");
  expect(logoType(Buffer.from("RIFF\0\0\0\0WEBPVP8 "))).toBe("webp");
  expect(logoType(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'))).toBeNull();
  expect(() => KitInputSchema.parse({ name: "x", primary: "red" })).toThrow(/#FF4D1A/);
});

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("brand kits", () => {
  let db: typeof import("./db");
  let schema: typeof import("./db/schema");
  let kits: typeof import("./brand-kits");
  let eq: typeof import("drizzle-orm").eq;
  const U = `k${Date.now()}`, OTHER = `${U}o`;
  const input = KitInputSchema.parse({ name: "Shop", primary: "#1D4ED8", font: "mukta", outro: { enabled: true, handle: "@shop" } });

  beforeAll(async () => {
    vi.stubEnv("DATABASE_URL", url!);
    vi.stubEnv("STORAGE_DIR", mkdtempSync(path.join(os.tmpdir(), "kits-")));
    db = await import("./db");
    schema = await import("./db/schema");
    kits = await import("./brand-kits");
    eq = (await import("drizzle-orm")).eq;
    for (const id of [U, OTHER]) await db.db.insert(schema.user).values({ id, name: "K", email: `${id}@example.com`, emailVerified: true });
  });
  afterAll(async () => {
    for (const id of [U, OTHER]) await db.db.delete(schema.user).where(eq(schema.user.id, id));
    await db.pool.end();
  });

  test("a plan's kit allowance holds even when two kits are made at once", async () => {
    const made = await Promise.allSettled([kits.createKit(U, input, 1), kits.createKit(U, input, 1)]);
    expect(made.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    await expect(kits.createKit(OTHER, input, 0)).rejects.toThrow(/Creator or Pro/);
  });

  test("a render gets the kit with its font family and logo, but never someone else's kit or one the plan doesn't include", async () => {
    const [k] = await kits.listKits(U);
    await kits.setLogo(U, k.id, PNG);
    await expect(kits.setLogo(OTHER, k.id, PNG)).rejects.toThrow(/not found/);
    await expect(kits.setLogo(U, k.id, Buffer.from("<svg/>"))).rejects.toThrow(/PNG, JPEG or WebP/);

    const snap = await kits.kitSnapshot(U, k.id, true);
    expect(snap).toMatchObject({ primary: "#1D4ED8", font: "Mukta", outro: { enabled: true, handle: "@shop" } });
    expect(snap!.logoKey).toMatch(new RegExp(`^u/${U}/brand/`));
    expect(await kits.kitSnapshot(OTHER, k.id, true)).toBeUndefined();
    expect(await kits.kitSnapshot(U, k.id, false)).toBeUndefined();
    expect((await kits.reelKit(snap))!.logo).toMatch(/^data:image\/png;base64,/);
  });
});
