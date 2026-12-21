/** A failed call to a social platform. `retry` = worth trying again later; `ambiguous` = the post may already be live, so never retry. */
export class SocialError extends Error {
  constructor(message: string, readonly opts: { retry?: boolean; ambiguous?: boolean; reauth?: boolean } = {}) { super(message); }
}

/** fetch + JSON with the platform's error message, classed for retries (5xx and 429 retry; 401/190 need a new login). */
export async function call<T = Record<string, unknown>>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try { res = await fetch(url, init); }
  catch (e) { throw new SocialError(`Network error: ${e instanceof Error ? e.message : e}`, { retry: true }); }
  const text = await res.text();
  const body = (() => { try { return JSON.parse(text); } catch { return { raw: text }; } })();
  if (!res.ok || body?.error) {
    const err = body?.error;
    const msg = (typeof err === "object" ? err?.message ?? err?.error_user_msg : err) ?? body?.error_description ?? text.slice(0, 300) ?? res.statusText;
    const code = typeof err === "object" ? err?.code : undefined;
    throw new SocialError(String(msg), { retry: res.status >= 500 || res.status === 429 || code === 2 || code === 4, reauth: res.status === 401 || code === 190 });
  }
  return body as T;
}
