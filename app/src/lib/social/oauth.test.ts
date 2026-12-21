import { afterEach, expect, test, vi } from "vitest";

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.resetModules(); });

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status });

test("a Meta login yields every Page and each linked Instagram account, across pages of results", async () => {
  vi.stubEnv("META_APP_ID", "app"); vi.stubEnv("META_APP_SECRET", "secret");
  const urls: string[] = [];
  vi.stubGlobal("fetch", async (u: string) => {
    urls.push(u);
    if (u.includes("grant_type=fb_exchange_token")) return json({ error: { message: "cannot exchange", code: 100 } }, 400); // Business Login token
    if (u.includes("/oauth/access_token")) return json({ access_token: "short" });
    if (u.includes("after=2")) return json({ data: [{ id: "p2", name: "Shop", access_token: "pt2" }] });
    if (u.includes("/me/accounts")) return json({ data: [{ id: "p1", name: "News", access_token: "pt1", instagram_business_account: { id: "ig1", username: "news.np" } }], paging: { next: "https://graph.facebook.com/v23.0/me/accounts?after=2" } });
    throw new Error(`unexpected ${u}`);
  });
  const { exchange, authUrl } = await import("./oauth");
  expect(await exchange("meta", "code1")).toEqual([
    { provider: "facebook", externalId: "p1", name: "News", accessToken: "pt1" },
    { provider: "instagram", externalId: "ig1", name: "@news.np", accessToken: "pt1" },
    { provider: "facebook", externalId: "p2", name: "Shop", accessToken: "pt2" },
  ]);
  expect(urls.find((u) => u.includes("/me/accounts"))).toContain("access_token=short");
  expect(authUrl("meta", "s")).toContain("scope=pages_show_list"); // no config id: development-mode scopes
});

test("a platform error with code 190 asks for a new login and is not retried", async () => {
  vi.stubGlobal("fetch", async () => json({ error: { message: "Session expired", code: 190 } }, 400));
  const { call, SocialError } = await import("./http");
  const e = await call("https://graph.facebook.com/x").catch((x) => x);
  expect(e).toBeInstanceOf(SocialError);
  expect(e.opts).toMatchObject({ reauth: true, retry: false });
});
