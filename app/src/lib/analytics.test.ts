import { gunzipSync } from "node:zlib";
import { afterAll, beforeAll, expect, test, vi } from "vitest";

const sent: { url: string; body: string }[] = [];

beforeAll(() => {
  vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "phc_test");
  vi.stubEnv("NEXT_PUBLIC_POSTHOG_HOST", "https://eu.i.posthog.com");
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const raw = init.body instanceof Blob ? Buffer.from(await init.body.arrayBuffer()) : typeof init.body === "string" ? Buffer.from(init.body) : Buffer.from(init.body as Uint8Array);
    const bytes = raw[0] === 0x1f && raw[1] === 0x8b ? gunzipSync(raw) : raw; // the SDK gzips its batches
    sent.push({ url: String(url), body: bytes.toString("utf8") });
    return new Response("{}", { status: 200 });
  });
});
afterAll(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

test("server events and errors go to PostHog under the user id, without throwing", async () => {
  const { track, captureError } = await import("./analytics");
  track("user123", "render_done", { mode: "template" });
  captureError(new Error("boom"), { path: "/api/x" }, "user123");
  await vi.waitFor(() => expect(sent.length).toBeGreaterThanOrEqual(2), { timeout: 3000 });
  const all = sent.map((s) => s.url + " " + s.body).join("\n");
  expect(all).toContain("eu.i.posthog.com");
  expect(all).toContain("render_done");
  expect(all).toContain("user123");
  expect(all).toContain("$exception");
});
