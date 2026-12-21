import { captureError } from "./analytics";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { auth } from "./auth";
import { env } from "./env";

import { HttpError } from "./http-error";
export { HttpError };

export async function currentUser() {
  const s = await auth.api.getSession({ headers: await headers() });
  return s?.user ?? null;
}

export async function requireUser() {
  const u = await currentUser();
  if (!u) throw new HttpError(401, "Sign in first.");
  return u;
}

type SessionUser = { email: string; emailVerified: boolean };
export const isAdmin = (u: SessionUser | null | undefined) => !!u && u.emailVerified && env.adminEmails.includes(u.email.toLowerCase());

/** Admin-only routes answer 404 to everyone else, so they don't show they exist. */
export async function requireAdmin() {
  const u = await currentUser();
  if (!u || !isAdmin(u)) throw new HttpError(404, "Not found.");
  return u;
}

/** Wraps a route handler: turns HttpError and validation errors into JSON responses. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (e) {
      if (e instanceof HttpError) return NextResponse.json({ error: e.message }, { status: e.status });
      if (e instanceof ZodError) {
        const first = e.issues[0];
        return NextResponse.json({ error: `Invalid input${first ? ` at ${first.path.join(".")}: ${first.message}` : ""}` }, { status: 400 });
      }
      console.error(e);
      const req = args[0] instanceof Request ? args[0] : undefined;
      captureError(e, { path: req ? new URL(req.url).pathname : undefined, method: req?.method });
      return NextResponse.json({ error: e instanceof Error ? e.message : "Something went wrong." }, { status: 500 });
    }
  };
}

/** The visitor's IP for rate limits on public routes (first X-Forwarded-For hop, set by the load balancer). */
export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
}
