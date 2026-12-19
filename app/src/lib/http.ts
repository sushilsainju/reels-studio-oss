import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { auth } from "./auth";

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
      return NextResponse.json({ error: e instanceof Error ? e.message : "Something went wrong." }, { status: 500 });
    }
  };
}
