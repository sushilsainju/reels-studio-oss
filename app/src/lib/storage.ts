import { createReadStream, createWriteStream } from "node:fs";
import { copyFile, mkdir, readFile, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { env } from "./env";

/**
 * File storage: local disk (development, single server) or any S3-compatible bucket (hosted).
 * Keys look like u/<userId>/renders/<renderId>/reel.mp4 or cache/tts/<hash>.wav.
 */
export interface Storage {
  exists(key: string): Promise<boolean>;
  putFile(key: string, file: string, contentType: string): Promise<void>;
  getToFile(key: string, file: string): Promise<void>;
  /** A URL the browser can load. Local storage goes through the authenticated /api/files route. */
  url(key: string): Promise<string>;
  remove(key: string): Promise<void>;
}

/** Storage keys are plain relative paths: no "..", ".", empty segments, backslashes or NUL. */
export const isSafeKey = (key: string) =>
  key.length > 0 && key.length < 512 && !key.includes("\\") && !key.includes("\0") && key.split("/").every((seg) => seg !== "" && seg !== "." && seg !== "..");
const safe = (key: string) => {
  if (!isSafeKey(key)) throw new Error("bad storage key");
  return key;
};

class LocalStorage implements Storage {
  constructor(private dir: string) {}
  file(key: string) {
    return path.join(this.dir, safe(key));
  }
  async exists(key: string) {
    return stat(this.file(key)).then(() => true, () => false);
  }
  async putFile(key: string, file: string) {
    await mkdir(path.dirname(this.file(key)), { recursive: true });
    await copyFile(file, this.file(key));
  }
  async getToFile(key: string, file: string) {
    await mkdir(path.dirname(file), { recursive: true });
    await copyFile(this.file(key), file);
  }
  async url(key: string) {
    return `/api/files/${safe(key)}`;
  }
  async remove(key: string) {
    // Already gone counts as removed; anything else (permissions, disk) must reach the caller.
    await unlink(this.file(key)).catch((e: NodeJS.ErrnoException) => { if (e.code !== "ENOENT") throw e; });
  }
}

class S3Storage implements Storage {
  private clientP = import("@aws-sdk/client-s3").then((m) => ({ m, c: new m.S3Client({ region: env.s3.region, endpoint: env.s3.endpoint, forcePathStyle: !!env.s3.endpoint }) }));
  private k(key: string) {
    return env.s3.prefix + safe(key);
  }
  async exists(key: string) {
    const { m, c } = await this.clientP;
    return c.send(new m.HeadObjectCommand({ Bucket: env.s3.bucket, Key: this.k(key) })).then(() => true, () => false);
  }
  async putFile(key: string, file: string, contentType: string) {
    const { m, c } = await this.clientP;
    await c.send(new m.PutObjectCommand({ Bucket: env.s3.bucket, Key: this.k(key), Body: await readFile(file), ContentType: contentType }));
  }
  async getToFile(key: string, file: string) {
    const { m, c } = await this.clientP;
    const r = await c.send(new m.GetObjectCommand({ Bucket: env.s3.bucket, Key: this.k(key) }));
    await mkdir(path.dirname(file), { recursive: true });
    await pipeline(r.Body as NodeJS.ReadableStream, createWriteStream(file));
  }
  async url(key: string) {
    const { m, c } = await this.clientP;
    const { getSignedUrl } = await import("@aws-sdk/s3-request-presigner");
    return getSignedUrl(c, new m.GetObjectCommand({ Bucket: env.s3.bucket, Key: this.k(key) }), { expiresIn: 3600 });
  }
  async remove(key: string) {
    const { m, c } = await this.clientP;
    // S3 deletes of a missing key succeed, so any error here is real.
    await c.send(new m.DeleteObjectCommand({ Bucket: env.s3.bucket, Key: this.k(key) }));
  }
}

export const storage: Storage = env.storageDriver === "s3" ? new S3Storage() : new LocalStorage(env.storageDir);
export const localStorageFile = (key: string) => (storage instanceof LocalStorage ? storage.file(key) : null);
export { createReadStream, writeFile };

export const CONTENT_TYPES: Record<string, string> = {
  ".mp4": "video/mp4",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".srt": "application/x-subrip",
  ".json": "application/json",
};
export const contentTypeOf = (key: string) => CONTENT_TYPES[path.extname(key).toLowerCase()] ?? "application/octet-stream";
