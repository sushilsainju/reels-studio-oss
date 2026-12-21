import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { SocialError } from "./http";
import { publish, timing } from "./publish";

const json = (b: unknown, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(b), { status, headers });
type Call = { url: string; method: string; headers: Record<string, string>; bytes: number };
let calls: Call[] = [];
const fake = (route: (c: Call) => Response | Promise<Response>) => vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
  const c = { url: String(url), method: init.method ?? "GET", headers: (init.headers ?? {}) as Record<string, string>, bytes: init.body instanceof Uint8Array ? init.body.length : 0 };
  calls.push(c);
  return route(c);
});
const video = Buffer.alloc(1234, 7);
const base = { externalId: "acct", token: "tok", video, title: "Pressure cooker", caption: "Why it whistles #science", privacy: "public" as const };

beforeEach(() => { calls = []; timing.pollMs = 0; timing.pollTries = 5; });
afterEach(() => vi.unstubAllGlobals());

test("Facebook Reel: start, upload the bytes to rupload, finish with the caption", async () => {
  fake((c) => {
    if (c.url.includes("upload_phase=start")) return json({ video_id: "v1", upload_url: "https://rupload.facebook.com/video-upload/v23.0/v1" });
    if (c.url.startsWith("https://rupload")) return json({ success: true });
    if (c.url.includes("upload_phase=finish")) return json({ success: true });
    if (c.url.includes("/v1?fields=status")) return json({ status: { video_status: "ready" } });
    throw new Error(c.url);
  });
  expect(await publish({ ...base, provider: "facebook" })).toEqual({ externalId: "v1", url: "https://www.facebook.com/reel/v1" });
  const up = calls.find((c) => c.url.startsWith("https://rupload"))!;
  expect(up.headers).toMatchObject({ authorization: "OAuth tok", offset: "0", file_size: "1234" });
  expect(up.bytes).toBe(1234);
  expect(calls.find((c) => c.url.includes("finish"))!.url).toContain("description=Why+it+whistles");
});

test("Instagram Reel: resumable container, waits for FINISHED, publishes, returns the permalink", async () => {
  let checks = 0;
  fake((c) => {
    if (c.url.includes("/acct/media?")) return json({ id: "c1", uri: "https://rupload.facebook.com/ig-api-upload/v23.0/c1" });
    if (c.url.startsWith("https://rupload")) return json({ success: true });
    if (c.url.includes("/c1?fields=status_code")) return json({ status_code: ++checks < 2 ? "IN_PROGRESS" : "FINISHED" });
    if (c.url.includes("media_publish")) return json({ id: "m1" });
    if (c.url.includes("/m1?fields=permalink")) return json({ permalink: "https://www.instagram.com/reel/abc/" });
    throw new Error(c.url);
  });
  expect(await publish({ ...base, provider: "instagram" })).toEqual({ externalId: "m1", url: "https://www.instagram.com/reel/abc/" });
  expect(calls.find((c) => c.url.includes("/acct/media?"))!.url).toMatch(/media_type=REELS.*upload_type=resumable/);
  expect(checks).toBe(2);
});

test("a lost answer to Instagram's publish call is ambiguous (never retried); a refused container is not", async () => {
  fake((c) => {
    if (c.url.includes("/acct/media?")) return json({ id: "c1", uri: "https://rupload.facebook.com/x" });
    if (c.url.startsWith("https://rupload")) return json({ success: true });
    if (c.url.includes("status_code")) return json({ status_code: "FINISHED" });
    if (c.url.includes("media_publish")) throw new TypeError("socket hang up");
    throw new Error(c.url);
  });
  const e = await publish({ ...base, provider: "instagram" }).catch((x) => x);
  expect(e).toBeInstanceOf(SocialError);
  expect(e.opts.ambiguous).toBe(true);

  fake(() => json({ error: { message: "Unsupported video", code: 352 } }, 400));
  const e2 = await publish({ ...base, provider: "instagram" }).catch((x) => x);
  expect(e2.opts).toMatchObject({ retry: false });
  expect(e2.opts.ambiguous).toBeFalsy();
});

test("YouTube Short: resumable session with metadata, then one PUT of the file", async () => {
  fake((c) => {
    if (c.url.includes("uploadType=resumable")) return json({}, 200, { location: "https://www.googleapis.com/upload/session/1" });
    if (c.url === "https://www.googleapis.com/upload/session/1" && c.method === "PUT") return json({ id: "yt1" });
    throw new Error(c.url);
  });
  expect(await publish({ ...base, provider: "youtube", privacy: "unlisted" })).toEqual({ externalId: "yt1", url: "https://www.youtube.com/shorts/yt1" });
  expect(calls[0].headers).toMatchObject({ authorization: "Bearer tok", "x-upload-content-length": "1234" });
  expect(calls[1].bytes).toBe(1234);
});
