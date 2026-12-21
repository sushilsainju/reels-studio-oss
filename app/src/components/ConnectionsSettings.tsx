"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { fmt } from "@/lib/i18n";
import { useT } from "./i18n";
import { Card } from "./ui";

type Account = { id: string; provider: "facebook" | "instagram" | "youtube"; name: string; status: "ok" | "reauth"; createdAt: string };
type Props = { accounts: Account[]; canPost: boolean; meta: boolean; youtube: boolean; connected?: string; error?: string };

/** Connected Facebook Pages, Instagram accounts and YouTube channels; posting itself happens from a finished render. */
export function ConnectionsSettings({ accounts, canPost, meta, youtube, connected, error }: Props) {
  const router = useRouter();
  const t = useT();
  const c = t.settings.conn;
  const LABEL = { facebook: c.facebookPage, instagram: "Instagram", youtube: "YouTube" };
  const [busy, setBusy] = useState<string | null>(null);
  async function remove(id: string) {
    setBusy(id);
    await fetch(`/api/social/accounts/${id}`, { method: "DELETE" });
    setBusy(null);
    router.refresh();
  }
  const connect = (p: "meta" | "youtube", label: string, on: boolean) => (
    on ? <a href={`/api/social/connect/${p}`} className="inline-flex min-h-11 items-center rounded-lg bg-zinc-900 px-4 text-sm font-semibold text-white hover:bg-zinc-700">{label}</a>
      : <span className="inline-flex min-h-11 items-center rounded-lg border border-dashed border-zinc-300 px-4 text-sm text-zinc-500" title={c.notSetUpTitle}>{label} · {c.notSetUp}</span>
  );

  return (
    <main className="mx-auto max-w-2xl space-y-6 p-6">
      <h1 className="text-2xl font-semibold">{c.title}</h1>
      {connected && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{connected === "1" ? c.connectedOne : fmt(c.connectedMany, { n: connected })}</p>}
      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {!canPost && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{c.needsPlan} <a href="/pricing" className="font-medium underline">{t.common.seePlans}</a></p>}

      <Card title={c.connect}>
        <div className="flex flex-wrap gap-3 p-4">
          {connect("meta", "Facebook + Instagram", meta)}
          {connect("youtube", "YouTube", youtube)}
        </div>
        <p className="px-4 pb-4 text-sm text-zinc-600">{c.help}</p>
      </Card>

      <Card title={fmt(c.connected, { n: accounts.length })}>
        <ul className="divide-y divide-zinc-100">
          {accounts.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate font-medium">{a.name}</p>
                <p className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">{LABEL[a.provider]}{a.status === "reauth" && <span className="ml-2 text-red-700">· {c.reauth}</span>}</p>
              </div>
              <button onClick={() => remove(a.id)} disabled={busy === a.id} className="min-h-9 rounded-md border border-zinc-300 px-3 text-sm text-zinc-700 hover:bg-zinc-50 disabled:opacity-50">
                {busy === a.id ? "…" : c.disconnect}
              </button>
            </li>
          ))}
          {!accounts.length && <li className="px-4 py-6 text-center text-sm text-zinc-500">{c.none}</li>}
        </ul>
      </Card>
    </main>
  );
}
