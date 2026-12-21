// Database part: see account.test.ts for the setup (TEST_DATABASE_URL).
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { estimateUsd } from "./costs";

test("estimates add TTS, LLM, compute and storage; free engines and local models cost nothing", () => {
  // 10,000 Azure characters at $15/1M = $0.15; 120 s at $0.15/h = $0.005; 50 MB for a month ≈ $0.00115
  expect(estimateUsd({ userId: "u", kind: "template", ttsEngine: "azure", ttsChars: 10_000, renderSeconds: 120, storageBytes: 50e6 })).toBeCloseTo(0.15615, 5);
  expect(estimateUsd({ userId: "u", kind: "template", ttsEngine: "edge", ttsChars: 10_000 })).toBe(0);
  // Sonnet at $3/$15 per 1M tokens: 2,000 in + 1,000 out = $0.021
  expect(estimateUsd({ userId: "u", kind: "script", llmProvider: "anthropic", llmModel: "claude-sonnet-5-5", llmInputTokens: 2000, llmOutputTokens: 1000 })).toBeCloseTo(0.021, 6);
  expect(estimateUsd({ userId: "u", kind: "script", llmProvider: "ollama", llmModel: "llama-sonnet", llmInputTokens: 2000, llmOutputTokens: 1000 })).toBe(0);
});

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("cost records", () => {
  let costs: typeof import("./costs");
  let db: typeof import("./db");
  let schema: typeof import("./db/schema");
  let eq: typeof import("drizzle-orm").eq;
  const U = `k${Date.now()}`;

  beforeAll(async () => {
    vi.stubEnv("DATABASE_URL", url!);
    db = await import("./db");
    schema = await import("./db/schema");
    costs = await import("./costs");
    eq = (await import("drizzle-orm")).eq;
    await db.db.insert(schema.user).values({ id: U, name: "Hari", email: `${U}@example.com`, emailVerified: true });
  });
  afterAll(async () => {
    await db.db.delete(schema.jobCost).where(eq(schema.jobCost.renderId, `${U}r`));
    await db.pool.end();
  });

  test("a render's cost is recorded with the plan, and kept without the user after account deletion", async () => {
    await costs.recordCost({ userId: U, kind: "template", renderId: `${U}r`, status: "done", ttsEngine: "azure", ttsChars: 1000, renderSeconds: 60 });
    const [row] = await db.db.select().from(schema.jobCost).where(eq(schema.jobCost.renderId, `${U}r`));
    expect(row).toMatchObject({ userId: U, plan: "free", kind: "template", ttsChars: 1000, status: "done" });
    expect(row.usd).toBeGreaterThan(0.015);

    await db.db.delete(schema.user).where(eq(schema.user.id, U));
    const [after] = await db.db.select().from(schema.jobCost).where(eq(schema.jobCost.renderId, `${U}r`));
    expect(after.userId).toBeNull();
  });

  test("a failing insert is logged, not thrown", async () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(costs.recordCost({ userId: "no-such-user", kind: "voice" })).resolves.toBeUndefined();
    expect(err).toHaveBeenCalled();
    err.mockRestore();
  });
});
