import { HttpError } from "./http-error";

/** A small in-memory rate limit per user and action (one web server). Use Redis or the database when running several. */
const hits = new Map<string, number[]>();
export function rateLimit(userId: string, action: string, max: number, windowSec: number) {
  const key = `${userId}:${action}`;
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t) => now - t < windowSec * 1000);
  if (list.length >= max) throw new HttpError(429, `Too many requests. Try again in a few minutes.`);
  list.push(now);
  hits.set(key, list);
}
