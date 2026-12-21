import { env } from "../env";
import { call } from "./http";
import type { SocialProvider } from "../db/schema";

/** What a finished login gives us: one row per Page, Instagram account or channel. Tokens are plain here; accounts.ts seals them. */
export type ConnectedAccount = { provider: SocialProvider; externalId: string; name: string; accessToken: string; refreshToken?: string; expiresAt?: Date };
export type OAuthProvider = "meta" | "youtube";
export const STATE_COOKIE = "reels_oauth_state";

export const redirectUri = (p: OAuthProvider) => `${env.appUrl}/api/social/callback/${p}`;
const graph = (path: string) => `https://graph.facebook.com/${env.meta.graph}${path}`;

/** Without a Business Login configuration (development mode), the login asks for these directly. */
const META_SCOPES = "pages_show_list,pages_read_engagement,pages_manage_posts,business_management,instagram_basic,instagram_content_publish";
const YT_SCOPES = "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly";

export function authUrl(p: OAuthProvider, state: string): string {
  if (p === "meta") {
    const q = new URLSearchParams({ client_id: env.meta.appId, redirect_uri: redirectUri(p), state, response_type: "code" });
    if (env.meta.configId) q.set("config_id", env.meta.configId); else q.set("scope", META_SCOPES);
    return `https://www.facebook.com/${env.meta.graph}/dialog/oauth?${q}`;
  }
  const q = new URLSearchParams({ client_id: env.youtube.clientId, redirect_uri: redirectUri(p), state, response_type: "code", scope: YT_SCOPES, access_type: "offline", prompt: "consent", include_granted_scopes: "true" });
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
}

type PageRow = { id: string; name: string; access_token: string; instagram_business_account?: { id: string; username?: string } };

/** Meta: code → user token → long-lived user token → the user's Pages (Page tokens from a long-lived user token don't expire) and their Instagram accounts. */
async function meta(code: string): Promise<ConnectedAccount[]> {
  const base = { client_id: env.meta.appId, client_secret: env.meta.appSecret };
  const short = await call<{ access_token: string }>(graph(`/oauth/access_token?${new URLSearchParams({ ...base, redirect_uri: redirectUri("meta"), code })}`));
  // Business Login can return a token that never expires, which can't be exchanged: keep it then.
  const user = await call<{ access_token: string }>(graph(`/oauth/access_token?${new URLSearchParams({ ...base, grant_type: "fb_exchange_token", fb_exchange_token: short.access_token })}`))
    .catch(() => short);
  const pages: PageRow[] = [];
  let next: string | undefined = graph(`/me/accounts?${new URLSearchParams({ fields: "id,name,access_token,instagram_business_account{id,username}", limit: "100", access_token: user.access_token })}`);
  while (next && pages.length < 500) {
    const r: { data: PageRow[]; paging?: { next?: string } } = await call(next);
    pages.push(...r.data);
    next = r.paging?.next;
  }
  return pages.flatMap((p) => [
    { provider: "facebook" as const, externalId: p.id, name: p.name, accessToken: p.access_token },
    ...(p.instagram_business_account ? [{ provider: "instagram" as const, externalId: p.instagram_business_account.id, name: `@${p.instagram_business_account.username ?? p.name}`, accessToken: p.access_token }] : []),
  ]);
}

type GoogleToken = { access_token: string; refresh_token?: string; expires_in: number };
const googleToken = (params: Record<string, string>) => call<GoogleToken>("https://oauth2.googleapis.com/token", {
  method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({ client_id: env.youtube.clientId, client_secret: env.youtube.clientSecret, ...params }),
});

async function youtube(code: string): Promise<ConnectedAccount[]> {
  const t = await googleToken({ code, redirect_uri: redirectUri("youtube"), grant_type: "authorization_code" });
  const r = await call<{ items?: { id: string; snippet: { title: string } }[] }>("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", { headers: { authorization: `Bearer ${t.access_token}` } });
  return (r.items ?? []).map((c) => ({ provider: "youtube" as const, externalId: c.id, name: c.snippet.title, accessToken: t.access_token, refreshToken: t.refresh_token, expiresAt: new Date(Date.now() + t.expires_in * 1000) }));
}

export const exchange = (p: OAuthProvider, code: string) => (p === "meta" ? meta(code) : youtube(code));

/** A fresh YouTube access token; Google may leave out the refresh token, so callers keep the old one. */
export async function refreshYoutube(refreshToken: string) {
  const t = await googleToken({ refresh_token: refreshToken, grant_type: "refresh_token" });
  return { accessToken: t.access_token, refreshToken: t.refresh_token, expiresAt: new Date(Date.now() + t.expires_in * 1000) };
}
