import { timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { currentUser } from "@/lib/http";
import { saveAccounts } from "@/lib/social/accounts";
import { exchange, STATE_COOKIE, type OAuthProvider } from "@/lib/social/oauth";

const back = (q: Record<string, string>) => {
  const res = NextResponse.redirect(`${env.appUrl}/settings/connections?${new URLSearchParams(q)}`);
  res.cookies.delete({ name: STATE_COOKIE, path: "/api/social" });
  return res;
};
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** The platform sends the browser back here; every outcome returns to /settings/connections with a message. */
export async function GET(req: Request, { params }: { params: Promise<{ provider: string }> }) {
  const p = (await params).provider as OAuthProvider;
  const user = await currentUser();
  if (!user) return NextResponse.redirect(`${env.appUrl}/login`);
  const url = new URL(req.url);
  const expected = (await cookies()).get(STATE_COOKIE)?.value ?? "";
  if (!same(expected, `${p}:${url.searchParams.get("state") ?? ""}`)) return back({ error: "The login expired or came from another tab. Try again." });
  if (url.searchParams.get("error")) return back({ error: url.searchParams.get("error_description") || "The login was canceled." });
  const code = url.searchParams.get("code");
  if (!code) return back({ error: "The platform sent no login code." });
  try {
    const rows = await exchange(p, code);
    if (!rows.length) return back({ error: p === "meta" ? "No Facebook Pages came back. Pick at least one Page in Meta's dialog (Instagram accounts need a linked Page)." : "That Google account has no YouTube channel." });
    await saveAccounts(user.id, rows);
    return back({ connected: String(rows.length) });
  } catch (e) {
    console.error("[social] connect", p, e);
    return back({ error: e instanceof Error ? e.message : "Connecting failed." });
  }
}
