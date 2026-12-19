import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { handle, HttpError, requireUser } from "@/lib/http";
import { contentTypeOf, isSafeKey, localStorageFile, storage } from "@/lib/storage";

/** Serves stored files to their owner, with Range support so videos can be scrubbed. TTS cache files are shared. */
export const GET = handle(async (req: Request, { params }: { params: Promise<{ key: string[] }> }) => {
  const user = await requireUser();
  const key = (await params).key.join("/");
  if (!isSafeKey(key)) throw new HttpError(404, "Not found.");
  const mine = key.startsWith(`u/${user.id}/`);
  if (!mine && !key.startsWith("cache/")) throw new HttpError(404, "Not found.");
  if (env.storageDriver === "s3") return NextResponse.redirect(await storage.url(key));
  const file = localStorageFile(key);
  const info = file ? await stat(file).catch(() => null) : null;
  if (!file || !info) throw new HttpError(404, "Not found.");

  const type = contentTypeOf(key);
  const range = req.headers.get("range");
  const base = { "content-type": type, "accept-ranges": "bytes", "cache-control": "private, max-age=3600" };
  if (range) {
    const m = /bytes=(\d*)-(\d*)/.exec(range);
    let start = m?.[1] ? Number(m[1]) : 0;
    let end = m?.[2] ? Number(m[2]) : info.size - 1;
    if (!m?.[1] && m?.[2]) { start = info.size - Number(m[2]); end = info.size - 1; }
    if (start >= info.size || end >= info.size || start > end) return new Response(null, { status: 416, headers: { "content-range": `bytes */${info.size}` } });
    const body = Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream;
    return new Response(body, { status: 206, headers: { ...base, "content-length": String(end - start + 1), "content-range": `bytes ${start}-${end}/${info.size}` } });
  }
  const download = new URL(req.url).searchParams.has("download");
  const body = Readable.toWeb(createReadStream(file)) as ReadableStream;
  return new Response(body, { headers: { ...base, "content-length": String(info.size), ...(download ? { "content-disposition": `attachment; filename="${key.split("/").pop()}"` } : {}) } });
});
