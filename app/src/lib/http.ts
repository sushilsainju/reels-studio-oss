import { captureError } from "./analytics";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { auth } from "./auth";
import { env } from "./env";

import { HttpError } from "./http-error";
import { fmt } from "./i18n";
import { getT } from "./i18n/server";
export { HttpError };

export async function currentUser() {
  const s = await auth.api.getSession({ headers: await headers() });
  return s?.user ?? null;
}

export async function requireUser() {
  const u = await currentUser();
  if (!u) throw new HttpError(401, (await getT()).errors.signIn);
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
        const t = (await getT()).errors;
        return NextResponse.json({ error: first ? fmt(t.invalidInputAt, { path: first.path.join("."), msg: first.message }) : t.invalidInput }, { status: 400 });
      }
      console.error(e);
      const req = args[0] instanceof Request ? args[0] : undefined;
      captureError(e, { path: req ? new URL(req.url).pathname : undefined, method: req?.method });
      return NextResponse.json({ error: (await getT()).errors.generic }, { status: 500 });
    }
  };
}

/**
 * The visitor's IP for rate limits on public routes. Clients can put anything at the start of X-Forwarded-For,
 * so take the address our own proxies appended: the TRUSTED_PROXY_HOPS-th from the end.
 */
export function clientIp(req: Request, hops = env.proxyHops): string {
  if (hops === 0) return "unknown";
  const chain = (req.headers.get("x-forwarded-for") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  return chain[chain.length - hops] ?? "unknown";
}
