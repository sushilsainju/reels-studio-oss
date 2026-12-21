import { env } from "../env";
import type { SocialProvider } from "../db/schema";
import { call, SocialError } from "./http";

export type PublishInput = { provider: SocialProvider; externalId: string; token: string; video: Buffer; title: string; caption: string; privacy: "public" | "unlisted" | "private" };
export type Published = { externalId: string; url: string };

const graph = (path: string, q: Record<string, string> = {}) => `https://graph.facebook.com/${env.meta.graph}${path}?${new URLSearchParams(q)}`;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Test hook: polling waits this long between checks. */
export const timing = { pollMs: 5000, pollTries: 120 };

/** Once the call that makes a post live has been sent, a lost answer may still mean it went live: never retry from there. */
async function committing<T>(p: Promise<T>): Promise<T> {
  try { return await p; }
  catch (e) {
    if (e instanceof SocialError && !e.opts.retry) throw e; // a clear refusal: nothing was posted
    throw new SocialError(`${e instanceof Error ? e.message : e} (the post may or may not be live: check the platform before posting again)`, { ambiguous: true });
  }
}

/** Meta's resumable upload host: the whole file in one request (reels are well under its limits). */
const rupload = (url: string, token: string, video: Buffer) => call(url, {
  method: "POST", headers: { authorization: `OAuth ${token}`, offset: "0", file_size: String(video.length), "content-type": "application/octet-stream" }, body: new Uint8Array(video),
});

/** Facebook Page Reel: start → upload → finish (publishes), then wait for processing for the link. */
async function facebook(i: PublishInput): Promise<Published> {
  const start = await call<{ video_id: string; upload_url: string }>(graph(`/${i.externalId}/video_reels`, { upload_phase: "start", access_token: i.token }), { method: "POST" });
  await rupload(start.upload_url, i.token, i.video);
  await committing(call(graph(`/${i.externalId}/video_reels`, { upload_phase: "finish", video_id: start.video_id, video_state: "PUBLISHED", description: i.caption, access_token: i.token }), { method: "POST" }));
  for (let n = 0; n < timing.pollTries; n++) {
    const s = await call<{ status?: { video_status?: string; processing_phase?: { error?: { message?: string } } } }>(graph(`/${start.video_id}`, { fields: "status", access_token: i.token })).catch(() => null);
    const vs = s?.status?.video_status;
    if (vs === "error") throw new SocialError(`Facebook couldn't process the video: ${s?.status?.processing_phase?.error?.message ?? "unknown error"}`);
    if (vs === "ready" || vs === "published") break;
    await sleep(timing.pollMs);
  }
  return { externalId: start.video_id, url: `https://www.facebook.com/reel/${start.video_id}` };
}

/** Instagram Reel: resumable container → upload → wait until FINISHED → publish. */
async function instagram(i: PublishInput): Promise<Published> {
  const c = await call<{ id: string; uri: string }>(graph(`/${i.externalId}/media`, { media_type: "REELS", upload_type: "resumable", caption: i.caption, share_to_feed: "true", access_token: i.token }), { method: "POST" });
  await rupload(c.uri, i.token, i.video);
  for (let n = 0; ; n++) {
    const s = await call<{ status_code?: string; status?: string }>(graph(`/${c.id}`, { fields: "status_code,status", access_token: i.token }));
    if (s.status_code === "FINISHED") break;
    if (s.status_code === "ERROR" || s.status_code === "EXPIRED") throw new SocialError(`Instagram couldn't process the video: ${s.status ?? s.status_code}`);
    if (n >= timing.pollTries) throw new SocialError("Instagram is still processing the video after 10 minutes.", { retry: true });
    await sleep(timing.pollMs);
  }
  const m = await committing(call<{ id: string }>(graph(`/${i.externalId}/media_publish`, { creation_id: c.id, access_token: i.token }), { method: "POST" }));
  const link = await call<{ permalink?: string }>(graph(`/${m.id}`, { fields: "permalink", access_token: i.token })).catch(() => ({ permalink: undefined }));
  return { externalId: m.id, url: link.permalink ?? "https://www.instagram.com/" };
}

/** YouTube Short: resumable session, then one PUT of the file (which publishes it). */
async function youtube(i: PublishInput): Promise<Published> {
  const meta = {
    snippet: { title: (i.title || i.caption.split("\n")[0] || "Reel").slice(0, 100), description: i.caption.slice(0, 5000), categoryId: "22" },
    status: { privacyStatus: i.privacy, selfDeclaredMadeForKids: false },
  };
  let res: Response;
  try {
    res = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
      method: "POST", body: JSON.stringify(meta),
      headers: { authorization: `Bearer ${i.token}`, "content-type": "application/json; charset=UTF-8", "x-upload-content-type": "video/mp4", "x-upload-content-length": String(i.video.length) },
    });
  } catch (e) { throw new SocialError(`Network error: ${e instanceof Error ? e.message : e}`, { retry: true }); }
  const session = res.headers.get("location");
  if (!res.ok || !session) {
    const body = await res.text();
    throw new SocialError(`YouTube refused the upload: ${body.slice(0, 300)}`, { retry: res.status >= 500 || res.status === 429, reauth: res.status === 401 });
  }
  const v = await committing(call<{ id: string }>(session, { method: "PUT", headers: { "content-type": "video/mp4" }, body: new Uint8Array(i.video) }));
  return { externalId: v.id, url: `https://www.youtube.com/shorts/${v.id}` };
}

export const publish = (i: PublishInput) => (i.provider === "facebook" ? facebook(i) : i.provider === "instagram" ? instagram(i) : youtube(i));
